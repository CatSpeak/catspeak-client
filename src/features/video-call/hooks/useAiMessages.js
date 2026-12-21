import { useState, useEffect, useCallback, useRef, useMemo } from "react"
import { useSelector } from "react-redux"
import { RoomEvent } from "livekit-client"
import { useConversationThreads } from "./useConversationThreads"
import { flattenAiInteractions } from "../utils/flattenAiInteractions"
import { unwrapAiAnswerPayload } from "../utils/aiAnswerPayload"
import {
  getInitialMeetingSuggestions,
  getMoreMeetingSuggestions,
} from "../utils/meetingSuggestionHelpers"

export const AI_CHAT_STORAGE_PREFIX = "catspeak_ai_chat:"
export const MAX_AI_CHAT_STORAGE_ENTRIES = 50

const AI_PREFIX_REGEX =
  /^((@(AIPublic|AIPrivate|public-ai|private-ai|AISystem))\s*)+/gi

const hasSessionStorage = () => {
  try {
    return typeof sessionStorage !== "undefined" && sessionStorage !== null
  } catch {
    return false
  }
}

/**
 * Builds the per-call storage bucket: account + room + LiveKit session.
 */
export const buildAiChatStorageKey = ({
  accountId,
  roomId,
  sessionId,
} = {}) =>
  `${AI_CHAT_STORAGE_PREFIX}${accountId ?? "anon"}:${roomId ?? "room"}:${
    sessionId ?? "session"
  }`

const isStorableInteraction = (item) =>
  Boolean(item) &&
  typeof item === "object" &&
  typeof item.id === "string" &&
  (item.type === "interaction" || item.type === "starter-greeting")

/**
 * Reads persisted AI interactions. Fails closed on corrupt JSON, a non-array
 * payload, or storage access errors.
 */
export const readStoredAiInteractions = (storageKey) => {
  if (!storageKey || !hasSessionStorage()) return []
  try {
    const raw = sessionStorage.getItem(storageKey)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isStorableInteraction).slice(-MAX_AI_CHAT_STORAGE_ENTRIES)
  } catch {
    return []
  }
}

/**
 * Persists at most the newest 50 interactions. `QuotaExceededError` drops the
 * bucket instead of throwing into the render tree.
 */
export const persistAiChatInteractions = (storageKey, interactions) => {
  if (!storageKey || !hasSessionStorage()) return
  try {
    const entries = Array.isArray(interactions)
      ? interactions.filter(isStorableInteraction).slice(-MAX_AI_CHAT_STORAGE_ENTRIES)
      : []
    sessionStorage.setItem(storageKey, JSON.stringify(entries))
  } catch (error) {
    try {
      sessionStorage.removeItem(storageKey)
    } catch {
      /* ignore nested storage errors */
    }
    if (typeof console !== "undefined") {
      console.warn("[useAiMessages] Failed to persist AI chat history:", error)
    }
  }
}

/**
 * Removes every AI chat bucket. Called from the `logout` reducer so chat
 * history is wiped no matter which route triggered the logout.
 */
export const clearRoomAiChatStorage = () => {
  if (!hasSessionStorage()) return
  try {
    const keys = []
    for (let index = 0; index < sessionStorage.length; index += 1) {
      const key = sessionStorage.key(index)
      if (key && key.startsWith(AI_CHAT_STORAGE_PREFIX)) keys.push(key)
    }
    keys.forEach((key) => sessionStorage.removeItem(key))
  } catch {
    /* fail-closed: never block logout on storage errors */
  }
}

/**
 * Orchestrates AI interactions: optimistic messages, LiveKit data handling,
 * conversation threads, meeting starter greeting, flat message output, and
 * per-session persistence across an F5 refresh.
 */
export const useAiMessages = (lkRoom, currentUserId) => {
  // Read the call identity from the Redux slice (same source GlobalCallContent
  // uses) instead of the video-call context: this module is also imported by the
  // auth slice for `clearRoomAiChatStorage`, and importing the provider here
  // would create a circular module graph (auth → hook → provider → heartbeat →
  // baseApi → auth).
  const callInfo = useSelector((state) => state.videoCall?.callInfo)
  const rawRoomId =
    callInfo?.apiRoomId ?? callInfo?.roomId ?? callInfo?.roomData?.id ?? null
  const numericRoomId = Number(rawRoomId)
  const roomIdForKey =
    Number.isInteger(numericRoomId) && numericRoomId > 0
      ? numericRoomId
      : rawRoomId

  const storageKey = useMemo(
    () =>
      buildAiChatStorageKey({
        accountId: currentUserId ?? callInfo?.user?.accountId,
        roomId: roomIdForKey,
        sessionId: callInfo?.sessionId,
      }),
    [currentUserId, callInfo?.user?.accountId, callInfo?.sessionId, roomIdForKey],
  )

  // Restore the previous session's transcript (F5). The derived greeting /
  // suggestion guards are computed here (not by mutating refs during render) so
  // the starter card is never appended a second time after a refresh.
  const [restoredChat] = useState(() => {
    const stored = readStoredAiInteractions(storageKey)
    const suggestionIds = []
    stored.forEach((item) => {
      if (item.type !== "starter-greeting") return
      ;(item.suggestions || []).forEach((suggestion) => {
        if (suggestion?.id) suggestionIds.push(suggestion.id)
      })
    })
    return {
      interactions: stored,
      hasGreeting: stored.some((item) => item.type === "starter-greeting"),
      chatCount: stored.filter((item) => item.type === "interaction").length,
      suggestionIds,
    }
  })

  const currentUserIdRef = useRef(currentUserId)
  const hasSentGreetingRef = useRef(restoredChat.hasGreeting)
  const usedSuggestionIdsRef = useRef(new Set(restoredChat.suggestionIds))
  const chatCountRef = useRef(restoredChat.chatCount)

  // ── Sub-hooks ──
  const {
    startNewThread,
    continueThread,
    appendAssistantTurn,
    getConversationThread,
  } = useConversationThreads()

  const [aiInteractions, setAiInteractions] = useState(
    restoredChat.interactions,
  )

  useEffect(() => {
    currentUserIdRef.current = currentUserId
  }, [currentUserId])

  useEffect(() => {
    persistAiChatInteractions(storageKey, aiInteractions)
  }, [storageKey, aiInteractions])

  // ── Interaction mutators ──

  const addOptimisticAiMessage = useCallback((msg) => {
    setAiInteractions((prev) => [...prev, msg])
  }, [])

  const updateAiInteraction = useCallback((id, updates) => {
    setAiInteractions((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...updates } : item)),
    )
  }, [])

  // ── Starter Greeting (FR-001, BR-004) ──
  const triggerStarterGreeting = useCallback(
    (roomTopic = null, targetLanguage = "en") => {
      if (hasSentGreetingRef.current) return

      try {
        const { topicKey, topicNameVi, topicNameEn, topicIcon, suggestions } =
          getInitialMeetingSuggestions({
            roomTopic,
            targetLanguage,
            usedIds: usedSuggestionIdsRef.current,
            chatCount: chatCountRef.current,
          })

        suggestions.forEach((s) => usedSuggestionIdsRef.current.add(s.id))
        hasSentGreetingRef.current = true

        setAiInteractions((prev) => [
          {
            id: "ai-starter-greeting",
            type: "starter-greeting",
            timestamp: Date.now(),
            topicInfo: {
              topicKey,
              topicNameVi,
              topicNameEn,
              topicIcon,
            },
            suggestions,
            status: "done",
            aiFrom: { name: "Cat Speak", isSystem: false, isAi: true },
          },
          ...prev,
        ])
      } catch (err) {
        console.warn("[useAiMessages] Failed to generate starter greeting:", err)
        // E-001: silent fail — do not block the chat flow
      }
    },
    [],
  )

  // ── Load More Meeting Suggestions (FR-007) ──
  const loadMoreMeetingSuggestions = useCallback(
    (roomTopic = null, targetLanguage = "en") => {
      try {
        const moreItems = getMoreMeetingSuggestions({
          roomTopic,
          targetLanguage,
          usedIds: usedSuggestionIdsRef.current,
          chatCount: chatCountRef.current,
          count: 3,
        })

        moreItems.forEach((s) => usedSuggestionIdsRef.current.add(s.id))

        setAiInteractions((prev) =>
          prev.map((item) => {
            if (item.type === "starter-greeting") {
              return {
                ...item,
                suggestions: [...(item.suggestions || []), ...moreItems],
              }
            }
            return item
          }),
        )
      } catch (err) {
        console.warn("[useAiMessages] Failed to load more suggestions:", err)
      }
    },
    [],
  )

  // ── LiveKit data handler ──

  useEffect(() => {
    if (!lkRoom) return

    const handleData = (payload, participant, kind, topic) => {
      // Handle incoming public AI prompt from another user
      if (topic === "public-ai-prompt") {
        try {
          const decoded = new TextDecoder().decode(payload)
          const json = JSON.parse(decoded)
          const questionerName =
            participant?.name || participant?.identity || "Someone"
          const promptRaw = (json.message || "")
            .replace(AI_PREFIX_REGEX, "")
            .trim()

          setAiInteractions((prev) => {
            // Replay/reconnect can deliver the same packet twice.
            const duplicate = prev.some(
              (item) =>
                item.type === "interaction" &&
                String(item.questioner ?? "") ===
                  String(json.questioner ?? "") &&
                item.promptRaw === promptRaw,
            )
            if (duplicate) return prev

            return [
              ...prev,
              {
                id: `ai-prompt-${Date.now()}-${Math.random()}`,
                type: "interaction",
                timestamp: Date.now(),
                prompt: json.message,
                promptRaw,
                topic: "public-ai",
                questioner: json.questioner,
                response: null,
                status: "loading",
                from: {
                  name: questionerName,
                  isLocal: false,
                  isAi: false,
                },
                replyTo: json.replyTo,
              },
            ]
          })
        } catch (e) {
          console.warn(
            "[LiveKit Debug] Failed to parse public-ai-prompt payload:",
            e,
          )
        }
        return
      }

      // Only process AI response topics
      if (topic !== "public-ai" && topic !== "private-ai") return

      try {
        const decoded = new TextDecoder().decode(payload)
        const json = JSON.parse(decoded)

        // Filter private messages not meant for the current user
        if (
          topic === "private-ai" &&
          json.questioner &&
          String(json.questioner) !== String(currentUserIdRef.current)
        ) {
          return
        }

        const fromName = topic === "public-ai" ? "Public AI" : "Private AI"

        const rawAnswerText = json.answer || json.message || ""
        const initialFollowUps = Array.isArray(json.follow_up_questions)
          ? json.follow_up_questions
          : Array.isArray(json.followUpSuggestions)
            ? json.followUpSuggestions
            : []

        // Unwrap structured JSON inside the answer if an older packet sent it raw
        const { answer: answerText, followUps } = unwrapAiAnswerPayload(
          rawAnswerText,
          initialFollowUps,
        )

        setAiInteractions((prev) => {
          const questionerKey =
            json.questioner == null ? "" : String(json.questioner)
          const answerKey = answerText == null ? "" : String(answerText)

          // This turn may already be stored: the sender appends on HTTP 200 and
          // then also receives the broadcast packet. Skipping here prevents a
          // duplicate bubble (previously rendered as "Unknown").
          const alreadyStored = prev.some(
            (item) =>
              item.type === "interaction" &&
              (item.questioner == null ? "" : String(item.questioner)) ===
                questionerKey &&
              item.status === "done" &&
              (item.response == null ? "" : String(item.response)) === answerKey,
          )
          if (alreadyStored) return prev

          const newInteractions = [...prev]
          let found = false

          for (let i = newInteractions.length - 1; i >= 0; i--) {
            if (
              (newInteractions[i].questioner == null
                ? ""
                : String(newInteractions[i].questioner)) === questionerKey &&
              newInteractions[i].status === "loading"
            ) {
              newInteractions[i] = {
                ...newInteractions[i],
                response: answerText,
                followUpSuggestions: followUps,
                isSummary: Boolean(json.is_summary ?? newInteractions[i].isSummary),
                summaryMode: json.summary_mode ?? newInteractions[i].summaryMode,
                windowLabel: json.window_label ?? newInteractions[i].windowLabel,
                speechCount: json.speech_count ?? newInteractions[i].speechCount,
                cached: Boolean(json.cached ?? newInteractions[i].cached),
                status: "done",
                responseTimestamp: json.timestamp || Date.now(),
                aiFrom: { name: fromName, isSystem: false, isAi: true },
              }
              // Append the assistant turn to the conversation thread
              appendAssistantTurn(newInteractions[i].id, answerText)
              found = true
              break
            }
          }

          if (!found) {
            const isSummaryPacket = Boolean(json.is_summary)
            newInteractions.push({
              id: json.id || `ai-${Date.now()}-${Math.random()}`,
              type: "interaction",
              timestamp: json.timestamp || Date.now(),
              prompt: isSummaryPacket
                ? `✨ ${json.window_label || "AI Tóm tắt cuộc họp"}`
                : "...",
              topic: topic,
              questioner: json.questioner,
              response: answerText,
              followUpSuggestions: followUps,
              isSummary: isSummaryPacket,
              summaryMode: json.summary_mode || null,
              windowLabel: json.window_label || null,
              speechCount: json.speech_count ?? null,
              cached: Boolean(json.cached),
              status: "done",
              from: isSummaryPacket
                ? { name: fromName, isLocal: false, isAi: true }
                : { name: "Unknown", isLocal: false, isAi: false },
              aiFrom: { name: fromName, isSystem: false, isAi: true },
            })
          }

          chatCountRef.current += 1
          return newInteractions
        })
      } catch (e) {
        console.warn("[LiveKit Debug] Failed to parse AI message payload:", e)
      }
    }

    lkRoom.on(RoomEvent.DataReceived, handleData)
    return () => {
      lkRoom.off(RoomEvent.DataReceived, handleData)
    }
  }, [lkRoom, appendAssistantTurn])

  // ── Derived state ──

  const isCurrentUserPrompting = aiInteractions.some(
    (interaction) =>
      String(interaction.questioner) === String(currentUserId) &&
      interaction.status === "loading",
  )

  const flatAiMessages = flattenAiInteractions(aiInteractions)

  return {
    aiMessages: flatAiMessages,
    addOptimisticAiMessage,
    updateAiInteraction,
    isCurrentUserPrompting,
    startNewThread,
    continueThread,
    appendAssistantTurn,
    getConversationThread,
    triggerStarterGreeting,
    loadMoreMeetingSuggestions,
  }
}
