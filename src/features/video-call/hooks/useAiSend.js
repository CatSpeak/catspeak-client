import { useCallback, useEffect, useRef } from "react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import { useGetRoomStateQuery } from "@/store/api/roomsApi"
import { buildRoomChatPayload } from "@/store/api/aiApi"
import {
  EXTERNAL_AGENT_REQUEST_TOPIC,
  EXTERNAL_AGENT_RESPONSE_TOPIC,
} from "@/features/video-call/hooks/useExternalAiAgents"
import {
  clearPendingExternalAgentTargets,
  registerPendingExternalAgentTarget,
} from "@/features/video-call/hooks/useAiMessages"
import { isRoomHost } from "@/features/video-call/utils/roomTypeHelpers"
import { unwrapAiAnswerPayload } from "@/features/video-call/utils/aiAnswerPayload"
import { parseApiError } from "@/shared/utils/apiError"
import { toast } from "react-hot-toast"
import {
  getRoomSetting,
  ROOM_SETTING_KEYS,
} from "@/features/video-call/utils/roomSettingHelpers"

const AI_PREFIX_REGEX =
  /^((@(AIPublic|AIPrivate|public-ai|private-ai|AISystem))\s*)+/gi

export const EXTERNAL_AGENT_RESPONSE_TIMEOUT_MS = 30000
// LiveKit reliable DataPacket limit is 15 KiB; stay safely below it.
export const MAX_DATA_PACKET_BYTES = 14336

// Truncates a string by UTF-8 byte length without splitting code points, and
// verifies the final serialized JSON payload stays under the byte cap.
const buildCappedSummaryPayload = (basePayload, encoder) => {
  const serialize = (payload) => JSON.stringify(payload)
  let payload = { ...basePayload }
  if (
    encoder.encode(serialize(payload)).byteLength <= MAX_DATA_PACKET_BYTES
  ) {
    return serialize(payload)
  }

  // Drop follow-up questions first — they are optional payload weight.
  if (payload.follow_up_questions != null) {
    delete payload.follow_up_questions
    if (
      encoder.encode(serialize(payload)).byteLength <= MAX_DATA_PACKET_BYTES
    ) {
      return serialize(payload)
    }
  }

  // Binary search the longest code-point prefix of `summary` whose serialized
  // UTF-8 bytes fit under the cap.
  const chars = Array.from(String(payload.summary ?? ""))
  let low = 0
  let high = chars.length
  let best = null
  while (low <= high) {
    const mid = Math.floor((low + high) / 2)
    const candidate = { ...payload, summary: chars.slice(0, mid).join("") }
    const serializedCandidate = serialize(candidate)
    if (
      encoder.encode(serializedCandidate).byteLength <= MAX_DATA_PACKET_BYTES
    ) {
      best = serializedCandidate
      low = mid + 1
    } else {
      high = mid - 1
    }
  }
  return best
}

/**
 * Resolves whether the current user may use Private AI chat.
 * Hosts/creators always keep access. Members are fail-closed as soon as the
 * server-authoritative room state reports `allowMemberPrivateAi === false`.
 * Until the room state arrives we fall back to the legacy in-session store.
 */
const resolvePrivateAiAllowed = ({
  isHost,
  allowMemberPrivateAi,
  fallbackAllowed = true,
}) => {
  if (isHost) return true
  if (allowMemberPrivateAi === false) return false
  if (allowMemberPrivateAi === true) return true
  return fallbackAllowed !== false
}

/**
 * Maps a failed AI request to a distinct, user-friendly message.
 * `422` must never be reported as a timeout, and quota/permission errors are
 * terminal (retrying cannot succeed).
 */
const describeAiError = (error, t) => {
  const { statusCode, errorCode } = parseApiError(error)
  const code = typeof errorCode === "string" ? errorCode : ""
  const status = Number(statusCode)
  const rawMessage = String(error?.message || error?.error || "")

  const isQuota =
    status === 429 ||
    code === "AI_DAILY_TOKEN_LIMIT_EXCEEDED" ||
    code === "AI_QUOTA_EXCEEDED"
  if (isQuota) {
    return {
      errorCode: code || "AI_DAILY_TOKEN_LIMIT_EXCEEDED",
      retryable: false,
      message:
        t?.rooms?.chatBox?.aiQuotaExceeded ||
        "Bạn đã đạt giới hạn sử dụng AI hôm nay. Vui lòng nâng cấp gói để tiếp tục!",
    }
  }

  const isForbidden =
    status === 403 ||
    code === "PRIVATE_AI_DISABLED_BY_HOST" ||
    code === "ROOM_ACCESS_DENIED"
  if (isForbidden) {
    const privateAiDisabled = code === "PRIVATE_AI_DISABLED_BY_HOST"
    return {
      errorCode:
        code || (privateAiDisabled ? "PRIVATE_AI_DISABLED_BY_HOST" : "ROOM_ACCESS_DENIED"),
      retryable: false,
      message: privateAiDisabled
        ? t?.rooms?.videoCall?.general?.privateAiDisabledByHost ||
          "Host đã tắt quyền sử dụng AI Chat riêng tư đối với thành viên."
        : t?.rooms?.chatBox?.aiAccessDenied ||
          "Bạn không có quyền sử dụng AI Chat trong phòng này.",
    }
  }

  if (status === 422) {
    return {
      errorCode: code || "AI_VALIDATION_ERROR",
      retryable: true,
      message:
        t?.rooms?.chatBox?.aiValidationError ||
        "Câu hỏi chưa hợp lệ. Vui lòng kiểm tra lại nội dung và thử lại.",
    }
  }

  if (status === 503 || code === "CORE_API_UNAVAILABLE") {
    return {
      errorCode: code || "CORE_API_UNAVAILABLE",
      retryable: true,
      message:
        t?.rooms?.chatBox?.aiServiceUnavailable ||
        "Trợ lý AI tạm thời không khả dụng. Vui lòng thử lại sau ít phút.",
    }
  }

  const isNetworkError =
    !status && /timeout|timed out|network|failed to fetch|abort/i.test(rawMessage)
  if (isNetworkError) {
    return {
      errorCode: code || "AI_NETWORK_ERROR",
      retryable: true,
      message:
        t?.rooms?.chatBox?.aiTimeout ||
        "Kết nối tới trợ lý AI bị gián đoạn. Vui lòng kiểm tra mạng và thử lại.",
    }
  }

  return {
    errorCode: code || "AI_SERVICE_ERROR",
    retryable: true,
    message:
      t?.rooms?.chatBox?.aiErrorResponse ||
      "All models are unavailable.",
  }
}

/**
 * Encapsulates the entire AI send flow:
 *  1. Guard against duplicate sends / concurrent prompts
 *  2. Enforce the private-AI room policy (fail-closed)
 *  3. Create an optimistic interaction
 *  4. Track conversation thread (new, continued, or channel-continued)
 *  5. Broadcast public prompts via LiveKit
 *  6. Call the backend API
 *  7. Handle errors
 *
 * Returns `sendAiMessage(text, { isPrivateAi, replyTarget })` and `isBlocked`.
 */
export const useAiSend = () => {
  const sendingRef = useRef(false)
  // Last interaction used per channel so consecutive messages keep context.
  const activeThreadIdRef = useRef({ public: null, private: null })
  const pendingExternalTimersRef = useRef(new Map())

  useEffect(() => {
    const timers = pendingExternalTimersRef.current
    return () => {
      timers.forEach((timerId) => clearTimeout(timerId))
      timers.clear()
    }
  }, [])
  const { t, language: uiLanguage } = useLanguage()
  const {
    addOptimisticAiMessage,
    chatPublicAi,
    chatPrivateAi,
    currentUserId,
    sessionId,
    lkRoomName,
    localParticipant,
    isCurrentUserPrompting,
    updateAiInteraction,
    startNewThread,
    continueThread,
    getConversationThread,
    appendAssistantTurn,
    room,
    id: roomIdFromContext,
    user,
    isHost: isHostFromContext,
    canManageExternalAgent,
  } = useGlobalVideoCall()

  // A new room/session must never inherit timers or pending target bindings
  // from the previous room.
  useEffect(() => {
    const timers = pendingExternalTimersRef.current
    timers.forEach((timerId) => clearTimeout(timerId))
    timers.clear()
    clearPendingExternalAgentTargets()
  }, [sessionId])

  // Canonical numeric room id — must match the RTK Query cache key used by
  // every other room-state consumer (see technical spec §2.2 #1).
  const numericRoomId = Number(room?.id ?? roomIdFromContext)
  const apiRoomId =
    Number.isInteger(numericRoomId) && numericRoomId > 0 ? numericRoomId : null
  const { data: roomStateData } = useGetRoomStateQuery(apiRoomId, {
    skip: !apiRoomId,
  })
  const roomStateSettings = (roomStateData?.data ?? roomStateData)?.settings
  const allowMemberPrivateAi = roomStateSettings?.allowMemberPrivateAi

  /**
   * @param {string} text - The user's raw message (already trimmed)
   * @param {object} options
   * @param {boolean} options.isPrivateAi
   * @param {object|null} options.replyTarget - The AI message being replied to (or null)
   */
  const sendAiMessage = useCallback(
    async (text, { isPrivateAi, replyTarget, retryInteractionId } = {}) => {
      if (sendingRef.current || isCurrentUserPrompting) return
      sendingRef.current = true

      const currentRoomId = room?.id || roomIdFromContext
      const isHost = isHostFromContext || isRoomHost(room, user?.accountId)

      // Permanently strip any stacked AI mention prefixes
      const cleanText = (text || "").replace(AI_PREFIX_REGEX, "").trim()

      const hasExplicitPublic = /^@(AIPublic|public-ai)\b/i.test(text || "")
      const hasExplicitPrivate = /^@(AIPrivate|private-ai)\b/i.test(text || "")
      const effectiveIsPrivate = hasExplicitPublic
        ? false
        : hasExplicitPrivate
          ? true
          : isPrivateAi !== false
      const isPublic = !effectiveIsPrivate

      // Fail-closed private-AI policy check (server state first, session store
      // as the pre-load fallback).
      if (!isHost && effectiveIsPrivate) {
        const legacyAllowed = getRoomSetting(
          currentRoomId,
          ROOM_SETTING_KEYS.MEMBER_PRIVATE_AI,
        )
        if (
          !resolvePrivateAiAllowed({
            isHost,
            allowMemberPrivateAi,
            fallbackAllowed: legacyAllowed,
          })
        ) {
          toast.error(
            t.rooms?.videoCall?.general?.privateAiDisabledByHost ||
              "Host đã tắt quyền sử dụng AI Chat riêng tư đối với thành viên.",
          )
          sendingRef.current = false
          return
        }
      }

      if (!cleanText) {
        sendingRef.current = false
        return
      }

      const isRetry = Boolean(retryInteractionId)
      const interactionId = retryInteractionId || `ai-opt-${Date.now()}`
      const channel = isPublic ? "public" : "private"
      let formattedPrompt = ""

      try {
        const isSystemReply = replyTarget?.from?.isSystem
        const prefix = isSystemReply
          ? "@AISystem"
          : isPublic
            ? "@AIPublic"
            : "@AIPrivate"
        formattedPrompt = `${prefix} ${cleanText}`
        const roomName = lkRoomName || "General"

        if (isRetry) {
          // In-place retry: switch existing interaction to loading without creating duplicates
          updateAiInteraction(interactionId, {
            status: "loading",
            response: null,
            errorCode: null,

            prompt: formattedPrompt,
            promptRaw: cleanText,
          })
        } else {
          // 1. Optimistic UI update
          addOptimisticAiMessage({
            id: interactionId,
            type: "interaction",
            timestamp: Date.now(),

            prompt: formattedPrompt,
            promptRaw: cleanText,
            topic: isPublic ? "public-ai" : "private-ai",
            questioner: currentUserId,
            response: null,
            status: "loading",
            from: {
              name: t?.rooms?.chatBox?.you || "You",
              isLocal: true,
              isAi: false,
            },
            replyTo: replyTarget
              ? {
                  message: replyTarget.message,
                  name: replyTarget.from?.name || "Cat Speak",
                }
              : undefined,
          })

          // 2. Track conversation thread (reply parent → active channel → new)
          if (replyTarget) {
            const parentHistory = replyTarget.interactionId
              ? getConversationThread(replyTarget.interactionId)
              : []

            if (parentHistory.length > 0) {
              continueThread(replyTarget.interactionId, interactionId, cleanText)
            } else {
              // Reconstruct a minimal context from the replyTarget UI state
              const initialContext = []
              if (replyTarget.replyTo?.message) {
                initialContext.push({
                  role: "user",
                  content: replyTarget.replyTo.message,
                })
              }
              if (replyTarget.message) {
                initialContext.push({
                  role: "assistant",
                  content: replyTarget.message,
                })
              }
              startNewThread(interactionId, cleanText, initialContext)
            }
          } else {
            // Consecutive messages in the same channel keep the last thread so
            // follow-up context is never dropped between turns.
            const previousThreadId = activeThreadIdRef.current[channel]
            const previousHistory = previousThreadId
              ? getConversationThread(previousThreadId)
              : []

            if (previousHistory.length > 0) {
              continueThread(previousThreadId, interactionId, cleanText)
            } else {
              startNewThread(interactionId, cleanText)
            }
          }

          activeThreadIdRef.current[channel] = interactionId

          // 3. Broadcast public prompt via LiveKit
          if (isPublic && localParticipant) {
            try {
              const payload = JSON.stringify({
                message: formattedPrompt,
                questioner: currentUserId,
                replyTo: replyTarget
                  ? {
                      message: replyTarget.message,
                      name: replyTarget.from?.name || "Cat Speak",
                    }
                  : undefined,
              })
              const encoded = new TextEncoder().encode(payload)
              localParticipant.publishData(encoded, {
                reliable: true,
                topic: "public-ai-prompt",
              })
            } catch (e) {
              console.warn("Failed to broadcast public AI prompt", e)
            }
          }
        }

        // 4. Call the backend API
        const threadHistory = getConversationThread(interactionId)
        // Remove the last entry (current user prompt) — it goes as `message`
        const conversations = threadHistory.slice(0, -1)
        const roomLanguage = room?.languageType || room?.language || "en"
        const userTier = user?.tier || user?.Tier || "Free"

        const payload = buildRoomChatPayload({
          roomName,
          message: cleanText,
          conversations,
          language: roomLanguage,
          tier: userTier,
          roomTitle: room?.name || room?.title,
          topic:
            room?.topic ||
            (Array.isArray(room?.topics) ? room.topics[0] : undefined),
          description: room?.description,
          requiredLevel: room?.requiredLevel || room?.level,
        })

        let res
        if (isPublic) {
          res = await chatPublicAi(payload).unwrap()
        } else {
          res = await chatPrivateAi(payload).unwrap()
        }

        if (res) {
          const { answer: aiAnswer, followUps } = unwrapAiAnswerPayload(
            res.answer,
            res.follow_up_questions,
          )
          updateAiInteraction(interactionId, {
            status: "done",
            response: aiAnswer,
            followUpSuggestions: followUps,
            errorCode: null,

            prompt: formattedPrompt,
            promptRaw: cleanText,
            aiFrom: {
              name: isPublic ? "Public AI" : "Private AI",
              isSystem: false,
              isAi: true,
            },
          })

          // HTTP 200: record the assistant turn immediately so the next message
          // in this thread carries the full conversation, even before the
          // LiveKit data packet (if any) arrives. `appendAssistantTurn` is
          // idempotent, so a later packet cannot duplicate the turn.
          // Guarded so thread bookkeeping can never overwrite a completed 200 answer.
          if (typeof appendAssistantTurn === "function") {
            try {
              appendAssistantTurn(interactionId, aiAnswer)
            } catch (threadErr) {
              console.warn("Failed to record assistant turn", threadErr)
            }
          }
        }
      } catch (error) {
        console.error("AI chat error", error)
        const { errorCode, retryable, message: errorMsg } = describeAiError(
          error,
          t,
        )

        updateAiInteraction(interactionId, {
          status: "error",
          response: errorMsg,

          prompt: formattedPrompt,
          promptRaw: cleanText,
          errorCode,
          aiFrom: {
            name: "Cat Speak",
            isSystem: true,
            isAi: true,
            // Flattened view (`flattenAiInteractions`) copies `aiFrom` onto the
            // bubble, which is how `MessageBubble` decides whether to offer a
            // retry for terminal errors (429 / 403).
            errorCode,
            retryable,
          },
        })
      } finally {
        requestAnimationFrame(() => {
          sendingRef.current = false
        })
      }
    },
    [
      addOptimisticAiMessage,
      chatPublicAi,
      chatPrivateAi,
      currentUserId,
      t,
      isCurrentUserPrompting,
      lkRoomName,
      localParticipant,
      updateAiInteraction,
      startNewThread,
      continueThread,
      getConversationThread,
      appendAssistantTurn,
      room,
      roomIdFromContext,
      user,
      isHostFromContext,
      allowMemberPrivateAi,
    ],
  )

  /**
   * Sends a meeting summary / question request directly to a user's connected
   * External AI Agent over LiveKit DataChannel (zero calls to catspeak-ai).
   */
  const sendExternalAgentSummary = useCallback(
    async (
      mode = "catch_up",
      targetAgent = null,
      { question = null, isPublic = false } = {},
    ) => {
      const copy = t?.rooms?.videoCall?.externalAiAgent || {}
      if (!canManageExternalAgent) {
        toast.error(
          copy.permissionDeniedError ||
            copy.readOnlyNotice ||
            "Bạn không có quyền quản lý AI Agent trong phòng này.",
        )
        return false
      }
      if (sendingRef.current || isCurrentUserPrompting) return false

      if (!localParticipant?.publishData || !targetAgent?.agentIdentity) {
        toast.error(
          copy.agentNotConnectedError ||
            "Chưa có AI Agent nào đang kết nối trong phòng.",
        )
        return false
      }

      sendingRef.current = true
      const modeLabels = {
        catch_up: copy.chipCatchUp || "Tóm tắt từ đầu",
        recent_15m: copy.chipRecent15m || "15 phút gần nhất",
        action_items: copy.chipActionItems || "Quyết định & Việc cần làm",
        language_recap: copy.chipLanguageRecap || "Từ vựng & câu hay",
        custom_question: question || copy.modalTitle || "Hỏi AI Agent",
      }
      const displayPrompt = `${modeLabels[mode] || modeLabels.catch_up} (${targetAgent.agentName || "AI Agent"})`
      const requestId = `ext-req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      const interactionId = `ai-ext-${Date.now()}`
      const requesterName =
        user?.fullName || user?.username || localParticipant.name || "User"

      // Pin the request to the exact target agent so a response from any other
      // identity is rejected by useAiMessages.
      registerPendingExternalAgentTarget(requestId, targetAgent.agentIdentity)

      try {
        addOptimisticAiMessage({
          id: interactionId,
          requestId,
          type: "interaction",
          timestamp: Date.now(),
          prompt: displayPrompt,
          promptRaw: question || displayPrompt,
          topic: isPublic ? "public-ai" : "private-ai",
          questioner: currentUserId,
          isSummary: true,
          summaryMode: mode,
          agentName: targetAgent.agentName || "AI Agent",
          agentIdentity: targetAgent.agentIdentity,
          targetAgentIdentity: targetAgent.agentIdentity,
          isPublic: Boolean(isPublic),
          response: null,
          status: "loading",
          from: {
            name: t?.rooms?.chatBox?.you || "You",
            isLocal: true,
            isAi: false,
          },
        })

        const packetPayload = JSON.stringify({
          request_id: requestId,
          action: "summarize",
          mode,
          question: question || undefined,
          output_language: uiLanguage || "vi",
          requester_id: currentUserId != null ? String(currentUserId) : localParticipant.identity,
          requester_name: requesterName,
          is_public: Boolean(isPublic),
          timestamp: Date.now(),
        })
        const encoded = new TextEncoder().encode(packetPayload)
        await localParticipant.publishData(encoded, {
          reliable: true,
          topic: EXTERNAL_AGENT_REQUEST_TOPIC,
          destinationIdentities: [targetAgent.agentIdentity],
        })

        // Guard against external bots that crash or ignore requests so the
        // local user is never permanently stuck in `isCurrentUserPrompting`.
        const timeoutId = setTimeout(() => {
          pendingExternalTimersRef.current.delete(interactionId)
          updateAiInteraction(interactionId, (existing) => {
            if (existing?.status !== "loading") return null
            return {
              status: "error",
              errorCode: "EXTERNAL_AGENT_TIMEOUT",
              response:
                copy.responseTimeoutError ||
                "AI Agent không phản hồi sau 30 giây. Hãy kiểm tra bot của bạn đang lắng nghe topic external-agent-request và trả về external-agent-response.",
              isSummary: true,
              summaryMode: mode,
              agentName: targetAgent.agentName || "AI Agent",
              agentIdentity: targetAgent.agentIdentity,
              targetAgentIdentity: targetAgent.agentIdentity,
              isPublic: Boolean(isPublic),
              aiFrom: {
                name: targetAgent.agentName || "AI Agent",
                isSystem: true,
                isAi: true,
                isSummary: true,
                summaryMode: mode,
                agentName: targetAgent.agentName || "AI Agent",
                agentIdentity: targetAgent.agentIdentity,
                targetAgentIdentity: targetAgent.agentIdentity,
                isPublic: Boolean(isPublic),
                errorCode: "EXTERNAL_AGENT_TIMEOUT",
                retryable: true,
              },
            }
          })
        }, EXTERNAL_AGENT_RESPONSE_TIMEOUT_MS)
        pendingExternalTimersRef.current.set(interactionId, timeoutId)

        return true
      } catch (err) {
        console.error("[useAiSend] Failed to send external agent request:", err)
        updateAiInteraction(interactionId, {
          status: "error",
          response:
            copy.requestSendError ||
            "Không thể gửi yêu cầu tới AI Agent qua LiveKit. Vui lòng thử lại.",
          isSummary: true,
          summaryMode: mode,
          agentName: targetAgent.agentName || "AI Agent",
          agentIdentity: targetAgent.agentIdentity,
          targetAgentIdentity: targetAgent.agentIdentity,
          isPublic: Boolean(isPublic),
          aiFrom: {
            name: targetAgent.agentName || "AI Agent",
            isSystem: true,
            isAi: true,
            isSummary: true,
            summaryMode: mode,
            agentName: targetAgent.agentName || "AI Agent",
            agentIdentity: targetAgent.agentIdentity,
            targetAgentIdentity: targetAgent.agentIdentity,
            isPublic: Boolean(isPublic),
            retryable: true,
          },
        })
        return false
      } finally {
        requestAnimationFrame(() => {
          sendingRef.current = false
        })
      }
    },
    [
      canManageExternalAgent,
      isCurrentUserPrompting,
      t,
      localParticipant,
      user,
      addOptimisticAiMessage,
      currentUserId,
      uiLanguage,
      updateAiInteraction,
    ],
  )

  /**
   * Shares an already-received external AI summary directly to the whole room
   * over LiveKit DataChannel (zero server/LLM calls).
   */
  const shareSummaryMessage = useCallback(
    async (msg) => {
      const copy = t?.rooms?.videoCall?.externalAiAgent || {}
      if (!canManageExternalAgent) {
        toast.error(
          copy.permissionDeniedError ||
            copy.readOnlyNotice ||
            "Bạn không có quyền quản lý AI Agent trong phòng này.",
        )
        return false
      }
      if (!msg?.message || !localParticipant?.publishData) return false
      try {
        const rawFollowUps = Array.isArray(msg.followUpSuggestions)
          ? msg.followUpSuggestions
          : Array.isArray(msg.follow_up_questions)
            ? msg.follow_up_questions
            : []
        const followUps = rawFollowUps
          .slice(0, 5)
          .map((q) =>
            String(q ?? "")
              .slice(0, 200)
              .trim(),
          )
          .filter(Boolean)
        const sharerName =
          user?.fullName ||
          user?.username ||
          localParticipant?.name ||
          ""
        const sharerId =
          user?.accountId != null
            ? String(user.accountId)
            : currentUserId != null
              ? String(currentUserId)
              : undefined

        const encoder = new TextEncoder()
        const serialized = buildCappedSummaryPayload(
          {
            id: `ext-shared-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            agent_name: msg.agentName || "AI Agent",
            agent_identity: msg.agentIdentity || undefined,
            mode: msg.summaryMode || "catch_up",
            window_label: msg.windowLabel || msg.agentName || "AI Summary",
            summary: String(msg.message ?? ""),
            follow_up_questions: followUps.length ? followUps : undefined,
            questioner: currentUserId != null ? String(currentUserId) : undefined,
            shared_by_name: sharerName,
            shared_by_id: sharerId,
            is_public: true,
            timestamp: Date.now(),
          },
          encoder,
        )
        if (!serialized) {
          toast.error(
            copy.shareError || "Không thể chia sẻ bản tóm tắt vào phòng.",
          )
          return false
        }
        const encoded = encoder.encode(serialized)
        await localParticipant.publishData(encoded, {
          reliable: true,
          topic: EXTERNAL_AGENT_RESPONSE_TOPIC,
        })
        toast.success(
          copy.sharedSuccess || "Đã chia sẻ bản tóm tắt vào phòng.",
        )
        return true
      } catch (err) {
        console.error("[useAiSend] Failed to share external summary:", err)
        toast.error(
          copy.shareError || "Không thể chia sẻ bản tóm tắt vào phòng.",
        )
        return false
      }
    },
    [canManageExternalAgent, localParticipant, currentUserId, user, t],
  )

  return {
    sendAiMessage,
    sendExternalAgentSummary,
    shareSummaryMessage,
    /** True when the current user already has a pending AI prompt */
    isBlocked: isCurrentUserPrompting,
  }
}
