import { useState, useEffect, useCallback, useRef, useMemo } from "react"
import { useSelector } from "react-redux"
import { RoomEvent } from "livekit-client"
import { useConversationThreads } from "./useConversationThreads"
import { flattenAiInteractions } from "../utils/flattenAiInteractions"
import { unwrapAiAnswerPayload } from "../utils/aiAnswerPayload"
import { isExternalAiAgent } from "../utils/participantIdentity"
import { extractParticipantAccountId } from "../utils/moderationAuth"
import {
  getInitialMeetingSuggestions,
  getMoreMeetingSuggestions,
} from "../utils/meetingSuggestionHelpers"

export const AI_CHAT_STORAGE_PREFIX = "catspeak_ai_chat:"
export const MAX_AI_CHAT_STORAGE_ENTRIES = 50

export const MAX_SUMMARY_CHARS = 8000
export const MAX_FOLLOW_UPS = 5
export const MAX_FOLLOW_UP_CHARS = 200

const AI_PREFIX_REGEX =
  /^((@(AIPublic|AIPrivate|public-ai|private-ai|AISystem))\s*)+/gi

const hasSessionStorage = () => {
  try {
    return typeof sessionStorage !== "undefined" && sessionStorage !== null
  } catch {
    return false
  }
}

// requestId -> expected external agent identity. Written by useAiSend before
// publishing a request so `external-agent-response` packets can be pinned to
// the agent that actually received the request.
const pendingExternalAgentTargets = new Map()

export const registerPendingExternalAgentTarget = (requestId, agentIdentity) => {
  if (requestId == null || agentIdentity == null) return
  const key = String(requestId)
  const value = String(agentIdentity)
  if (!key || !value) return
  pendingExternalAgentTargets.set(key, value)
}

export const getPendingExternalAgentTarget = (requestId) => {
  if (requestId == null) return null
  return pendingExternalAgentTargets.get(String(requestId)) ?? null
}

export const unregisterPendingExternalAgentTarget = (requestId) => {
  if (requestId == null) return
  pendingExternalAgentTargets.delete(String(requestId))
}

export const clearPendingExternalAgentTargets = () => {
  pendingExternalAgentTargets.clear()
}

// Room-scoped authorization snapshot for `external-agent-response`
// verification, synced by GlobalCallContent while the call is mounted.
const EMPTY_AUTH_CONTEXT = {
  connectedAgentIdentities: [],
  hasConnectedAgentList: false,
  authorizedSharerAccountIds: [],
  hostAccountId: null,
  coHostAccountId: null,
}
let externalAgentAuthContext = { ...EMPTY_AUTH_CONTEXT }

const toIdString = (value) => {
  if (value == null) return ""
  const text = String(value).trim()
  return text
}

const extractAgentIdentity = (item) => {
  if (item == null) return ""
  if (typeof item === "string") return toIdString(item)
  return toIdString(item.agentIdentity ?? item.identity ?? "")
}

export const setExternalAgentAuthContext = ({
  connectedExternalAgents,
  connectedAgentIdentities,
  authorizedSharerAccountIds,
  hostAccountId = null,
  coHostAccountId = null,
} = {}) => {
  const hasList =
    Array.isArray(connectedAgentIdentities) ||
    Array.isArray(connectedExternalAgents)
  const identities = (
    Array.isArray(connectedAgentIdentities)
      ? connectedAgentIdentities
      : Array.isArray(connectedExternalAgents)
        ? connectedExternalAgents
        : []
  )
    .map(extractAgentIdentity)
    .filter(Boolean)

  const sharerIds = (
    Array.isArray(authorizedSharerAccountIds)
      ? authorizedSharerAccountIds
      : [hostAccountId, coHostAccountId]
  )
    .map(toIdString)
    .filter(Boolean)
  if (hostAccountId != null && !sharerIds.includes(toIdString(hostAccountId))) {
    sharerIds.push(toIdString(hostAccountId))
  }
  if (
    coHostAccountId != null &&
    !sharerIds.includes(toIdString(coHostAccountId))
  ) {
    sharerIds.push(toIdString(coHostAccountId))
  }

  externalAgentAuthContext = {
    connectedAgentIdentities: identities,
    hasConnectedAgentList: hasList,
    authorizedSharerAccountIds: sharerIds,
    hostAccountId: hostAccountId != null ? toIdString(hostAccountId) : null,
    coHostAccountId: coHostAccountId != null ? toIdString(coHostAccountId) : null,
  }
}

export const clearExternalAgentAuthContext = () => {
  externalAgentAuthContext = {
    ...EMPTY_AUTH_CONTEXT,
    connectedAgentIdentities: [],
    authorizedSharerAccountIds: [],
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

// Surrogate-safe character cap: never leaves a dangling high surrogate.
const truncateSafe = (value, maxChars) => {
  if (value == null) return ""
  const text = String(value)
  if (!Number.isFinite(maxChars) || maxChars <= 0) return ""
  if (text.length <= maxChars) return text
  let cut = text.slice(0, maxChars)
  const lastCode = cut.charCodeAt(cut.length - 1)
  if (lastCode >= 0xd800 && lastCode <= 0xdbff) {
    cut = cut.slice(0, -1)
  }
  return cut
}

const normalizeFollowUps = (list) =>
  (Array.isArray(list) ? list : [])
    .map((question) =>
      truncateSafe(
        typeof question === "string" ? question : question == null ? "" : String(question),
        MAX_FOLLOW_UP_CHARS,
      ).trim(),
    )
    .filter(Boolean)
    .slice(0, MAX_FOLLOW_UPS)

const normalizeExternalAgentAuth = (input) => {
  if (!input) return {}
  if (Array.isArray(input)) {
    // Backwards compatibility: useChatManager passes the participant list as
    // the third argument. Keep it only as a fallback source of live agents.
    return { legacyParticipants: input }
  }
  if (typeof input !== "object") return {}
  const hasExplicitList =
    Array.isArray(input.connectedAgentIdentities) ||
    Array.isArray(input.connectedExternalAgents)
  const connectedAgentIdentities = (
    Array.isArray(input.connectedAgentIdentities)
      ? input.connectedAgentIdentities
      : Array.isArray(input.connectedExternalAgents)
        ? input.connectedExternalAgents
        : []
  )
    .map(extractAgentIdentity)
    .filter(Boolean)
  return {
    ...input,
    connectedAgentIdentities,
    hasConnectedAgentList: hasExplicitList,
    authorizedSharerAccountIds: Array.isArray(input.authorizedSharerAccountIds)
      ? input.authorizedSharerAccountIds.map(toIdString).filter(Boolean)
      : [],
    hostAccountId: input.hostAccountId != null ? toIdString(input.hostAccountId) : null,
    coHostAccountId:
      input.coHostAccountId != null ? toIdString(input.coHostAccountId) : null,
  }
}

const readStoreEntry = (store, requestId) => {
  if (!store || requestId == null) return null
  const key = String(requestId)
  const raw =
    typeof store.get === "function" ? store.get(key) : store[key]
  if (raw == null) return null
  if (typeof raw === "string") return raw || null
  const id = raw.targetAgentIdentity ?? raw.agentIdentity ?? raw.identity
  return id != null && String(id) !== "" ? String(id) : null
}

const resolveExpectedAgentTarget = (requestId, auth, aiInteractions) => {
  if (requestId == null) return null
  const key = String(requestId)
  const fromModule = getPendingExternalAgentTarget(key)
  if (fromModule) return fromModule
  const fromArg =
    readStoreEntry(auth?.pendingRequestsRef?.current ?? auth?.pendingRequestsRef, key) ||
    readStoreEntry(
      auth?.pendingExternalAgentTargetsRef?.current ??
        auth?.pendingExternalAgentTargetsRef,
      key,
    )
  if (fromArg) return fromArg
  const existing = (Array.isArray(aiInteractions) ? aiInteractions : []).find(
    (item) => item && item.requestId != null && String(item.requestId) === key,
  )
  if (!existing) return null
  const target = existing.targetAgentIdentity ?? existing.agentIdentity
  return target != null && String(target) !== "" ? String(target) : null
}

const collectConnectedAgentIdentities = (auth, lkRoom) => {
  const ids = new Set()
  let listProvided = false
  const addList = (list) => {
    if (!Array.isArray(list)) return
    list.map(extractAgentIdentity).filter(Boolean).forEach((id) => ids.add(id))
  }

  if (auth?.hasConnectedAgentList) {
    listProvided = true
    addList(auth.connectedAgentIdentities)
  } else if (auth?.connectedAgentIdentities?.length) {
    addList(auth.connectedAgentIdentities)
  }

  if (externalAgentAuthContext.hasConnectedAgentList) {
    listProvided = true
    addList(externalAgentAuthContext.connectedAgentIdentities)
  } else if (externalAgentAuthContext.connectedAgentIdentities.length) {
    addList(externalAgentAuthContext.connectedAgentIdentities)
  }

  const remoteParticipants = lkRoom?.remoteParticipants
  if (remoteParticipants) {
    const values =
      typeof remoteParticipants.values === "function"
        ? Array.from(remoteParticipants.values())
        : Object.values(remoteParticipants)
    values.filter(isExternalAiAgent).forEach((p) => {
      if (p?.identity != null && String(p.identity) !== "") {
        ids.add(String(p.identity))
      }
    })
  }

  if (Array.isArray(auth?.legacyParticipants)) {
    auth.legacyParticipants.filter(isExternalAiAgent).forEach((p) => {
      if (p?.identity != null && String(p.identity) !== "") {
        ids.add(String(p.identity))
      }
    })
  }

  return { ids, listProvided }
}

const collectAuthorizedSharerIds = (auth) => {
  const ids = new Set()
  const add = (value) => {
    const text = toIdString(value)
    if (text) ids.add(text)
  }
  ;(auth?.authorizedSharerAccountIds || []).forEach(add)
  add(auth?.hostAccountId)
  add(auth?.coHostAccountId)
  ;(externalAgentAuthContext.authorizedSharerAccountIds || []).forEach(add)
  add(externalAgentAuthContext.hostAccountId)
  add(externalAgentAuthContext.coHostAccountId)
  return ids
}

const verifyExternalAgentResponse = ({
  json,
  participant,
  requestId,
  isPublic,
  currentUserId,
  auth,
  lkRoom,
  aiInteractions,
}) => {
  const senderIdentity =
    participant?.identity != null ? String(participant.identity) : ""
  // Both public and private responses must come from an identified sender.
  if (!senderIdentity) return { ok: false }

  const senderIsExternalAgent = Boolean(participant) && isExternalAiAgent(participant)
  const { ids: connectedIds, listProvided } = collectConnectedAgentIdentities(
    auth,
    lkRoom,
  )

  if (!isPublic) {
    const questioner = json?.questioner != null ? String(json.questioner) : ""
    if (!questioner) return { ok: false }
    if (currentUserId == null || questioner !== String(currentUserId)) {
      return { ok: false }
    }
    const expectedTarget = resolveExpectedAgentTarget(
      requestId,
      auth,
      aiInteractions,
    )
    if (expectedTarget && senderIdentity !== String(expectedTarget)) {
      return { ok: false }
    }
    if (
      !senderIsExternalAgent ||
      (listProvided && !connectedIds.has(senderIdentity))
    ) {
      return { ok: false }
    }
    return { ok: true, isHumanSharer: false, sharerAccountId: null }
  }

  // Public response: must come from a verified connected external agent, or
  // from the verified Host / co-host holding the ai_summary permission.
  const isVerifiedAgent =
    senderIsExternalAgent &&
    (!listProvided || connectedIds.has(senderIdentity))
  if (isVerifiedAgent) {
    return { ok: true, isHumanSharer: false, sharerAccountId: null }
  }

  const authorizedIds = collectAuthorizedSharerIds(auth)
  // Derive the LiveKit-authenticated account ID (stripping any user-/_ prefix)
  // instead of trusting raw attributes/accountId before prefix normalization.
  const signedAccountId = toIdString(extractParticipantAccountId(participant))
  const matched =
    signedAccountId && authorizedIds.has(signedAccountId)
      ? signedAccountId
      : ""
  if (!matched) return { ok: false }

  return { ok: true, isHumanSharer: true, sharerAccountId: matched }
}

/**
 * Orchestrates AI interactions: optimistic messages, LiveKit data handling,
 * conversation threads, meeting starter greeting, flat message output, and
 * per-session persistence across an F5 refresh.
 */
export const useAiMessages = (
  lkRoom,
  currentUserId,
  externalAgentAuth = {},
) => {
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

  const aiInteractionsRef = useRef(aiInteractions)
  useEffect(() => {
    aiInteractionsRef.current = aiInteractions
  }, [aiInteractions])

  const normalizedAuth = useMemo(
    () => normalizeExternalAgentAuth(externalAgentAuth),
    [externalAgentAuth],
  )
  const externalAgentAuthRef = useRef(normalizedAuth)
  useEffect(() => {
    externalAgentAuthRef.current = normalizedAuth
  }, [normalizedAuth])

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
      prev.map((item) => {
        if (item.id !== id) return item
        const patch = typeof updates === "function" ? updates(item) : updates
        return patch ? { ...item, ...patch } : item
      }),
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

      // Process AI response topics (CatSpeak AI chat + BYO external AI agent summary responses)
      if (
        topic !== "public-ai" &&
        topic !== "private-ai" &&
        topic !== "external-agent-response"
      ) {
        return
      }

      try {
        if (payload?.byteLength > 64 * 1024) return
        const decoded = new TextDecoder().decode(payload)
        const json = JSON.parse(decoded)
        const isExternalAgentPacket = topic === "external-agent-response"
        const isPublicPacket = isExternalAgentPacket
          ? Boolean(json.is_public ?? json.isPublic)
          : topic === "public-ai"
        const effectiveTopic = isPublicPacket ? "public-ai" : "private-ai"

        const requestIdKey =
          json.request_id || json.requestId
            ? String(json.request_id || json.requestId)
            : ""

        const rawAnswerSource =
          json.summary || json.answer || json.message || ""
        const rawAnswerText = isExternalAgentPacket
          ? truncateSafe(
              typeof rawAnswerSource === "string"
                ? rawAnswerSource
                : String(rawAnswerSource),
              MAX_SUMMARY_CHARS,
            )
          : rawAnswerSource
        const initialFollowUps = isExternalAgentPacket
          ? normalizeFollowUps(
              Array.isArray(json.follow_up_questions)
                ? json.follow_up_questions
                : Array.isArray(json.followUpSuggestions)
                  ? json.followUpSuggestions
                  : [],
            )
          : Array.isArray(json.follow_up_questions)
            ? json.follow_up_questions
            : Array.isArray(json.followUpSuggestions)
              ? json.followUpSuggestions
              : []

        let isHumanSharer = false
        let sharerAccountId = null
        if (isExternalAgentPacket) {
          const verification = verifyExternalAgentResponse({
            json,
            participant,
            requestId: requestIdKey,
            isPublic: isPublicPacket,
            currentUserId: currentUserIdRef.current,
            auth: externalAgentAuthRef.current,
            lkRoom,
            aiInteractions: aiInteractionsRef.current,
          })
          if (!verification.ok) return
          isHumanSharer = Boolean(verification.isHumanSharer)
          sharerAccountId = verification.sharerAccountId
        }

        // Filter private messages not meant for the current user (legacy
        // CatSpeak AI topics; external packets were verified above).
        if (
          !isExternalAgentPacket &&
          !isPublicPacket &&
          json.questioner &&
          String(json.questioner) !== String(currentUserIdRef.current)
        ) {
          return
        }

        const externalAgentName =
          json.agent_name ||
          json.agentName ||
          participant?.name ||
          "AI Agent"
        const fromName = isExternalAgentPacket
          ? `🤖 ${externalAgentName}`
          : isPublicPacket
            ? "Public AI"
            : "Private AI"

        // Unwrap structured JSON inside the answer if an older packet sent it raw
        const { answer: unwrappedAnswer, followUps: unwrappedFollowUps } =
          unwrapAiAnswerPayload(rawAnswerText, initialFollowUps)
        const answerText = isExternalAgentPacket
          ? truncateSafe(unwrappedAnswer, MAX_SUMMARY_CHARS)
          : unwrappedAnswer
        const followUps = isExternalAgentPacket
          ? normalizeFollowUps(unwrappedFollowUps)
          : unwrappedFollowUps

        const explicitSharedByName =
          typeof json.shared_by_name === "string"
            ? json.shared_by_name.trim()
            : ""
        const participantName =
          typeof participant?.name === "string"
            ? participant.name.trim()
            : ""
        const sharedByName = isHumanSharer
          ? truncateSafe(explicitSharedByName || participantName, 120).trim()
          : ""
        const sharedByAccountId = isHumanSharer
          ? sharerAccountId != null
            ? String(sharerAccountId)
            : ""
          : ""
        const sharedAttribution =
          isHumanSharer && sharedByAccountId
            ? {
                sharedBy: sharedByName,
                sharedByAccountId,
              }
            : {}

        setAiInteractions((prev) => {
          const questionerKey =
            json.questioner == null ? "" : String(json.questioner)
          const answerKey = answerText == null ? "" : String(answerText)

          const alreadyStored = prev.some(
            (item) =>
              item.type === "interaction" &&
              item.status === "done" &&
              ((requestIdKey && item.requestId === requestIdKey) ||
                ((item.questioner == null ? "" : String(item.questioner)) ===
                  questionerKey &&
                  (item.response == null ? "" : String(item.response)) ===
                    answerKey)),
          )
          if (alreadyStored) return prev

          const newInteractions = [...prev]
          let found = false

          for (let i = newInteractions.length - 1; i >= 0; i--) {
            const matchesRequest =
              requestIdKey && newInteractions[i].requestId === requestIdKey
            const matchesQuestioner =
              !requestIdKey &&
              (newInteractions[i].questioner == null
                ? ""
                : String(newInteractions[i].questioner)) === questionerKey

            const isPendingOrTimedOut =
              newInteractions[i].status === "loading" ||
              (matchesRequest &&
                newInteractions[i].status === "error" &&
                newInteractions[i].errorCode === "EXTERNAL_AGENT_TIMEOUT")

            if ((matchesRequest || matchesQuestioner) && isPendingOrTimedOut) {
              newInteractions[i] = {
                ...newInteractions[i],
                response: answerText,
                errorCode: null,
                followUpSuggestions: followUps,
                isSummary: Boolean(
                  isExternalAgentPacket ||
                    json.is_summary ||
                    newInteractions[i].isSummary,
                ),
                summaryMode:
                  json.mode ?? json.summary_mode ?? newInteractions[i].summaryMode,
                windowLabel:
                  json.window_label ?? newInteractions[i].windowLabel,
                agentName: isExternalAgentPacket
                  ? externalAgentName
                  : newInteractions[i].agentName,
                agentIdentity:
                  json.agent_identity ||
                  participant?.identity ||
                  newInteractions[i].agentIdentity,
                ...sharedAttribution,
                status: "done",
                responseTimestamp: json.timestamp || Date.now(),
                aiFrom: { name: fromName, isSystem: false, isAi: true },
              }
              appendAssistantTurn(newInteractions[i].id, answerText)
              found = true
              break
            }
          }

          if (!found) {
            const isSummaryPacket = Boolean(
              isExternalAgentPacket || json.is_summary,
            )
            newInteractions.push({
              id: json.id || `ai-${Date.now()}-${Math.random()}`,
              requestId: requestIdKey || undefined,
              type: "interaction",
              timestamp: json.timestamp || Date.now(),
              prompt: isSummaryPacket
                ? `🤖 ${json.window_label || externalAgentName}`
                : "...",
              topic: effectiveTopic,
              questioner: json.questioner,
              response: answerText,
              followUpSuggestions: followUps,
              isSummary: isSummaryPacket,
              summaryMode: json.mode || json.summary_mode || null,
              windowLabel: json.window_label || null,
              agentName: isExternalAgentPacket ? externalAgentName : null,
              agentIdentity:
                json.agent_identity || participant?.identity || null,
              ...sharedAttribution,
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
