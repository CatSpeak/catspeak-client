import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { RoomEvent } from "livekit-client"
import { toast } from "react-hot-toast"
import {
  useGetSessionExternalAgentsQuery,
  useRefreshExternalAgentTokenMutation,
  useRegisterExternalAgentMutation,
  useRemoveExternalAgentMutation,
} from "@/store/api/externalAgentsApi"
import {
  isExternalAiAgent,
  parseParticipantMetadata,
} from "@/features/video-call/utils/participantIdentity"
import { parseApiError } from "@/shared/utils/apiError"

export const EXTERNAL_AGENT_CONTROL_TOPIC = "external-agent-control"
export const EXTERNAL_AGENT_REQUEST_TOPIC = "external-agent-request"
export const EXTERNAL_AGENT_RESPONSE_TOPIC = "external-agent-response"

const EMPTY_AGENTS = []

const mapExternalAgentError = (error, copy, fallbackMessage) => {
  const { errorCode, statusCode } = parseApiError(error)
  const code = typeof errorCode === "string" ? errorCode : ""
  const status = Number(statusCode)

  if (code === "EXTERNAL_AGENT_SERVICE_UNAVAILABLE" || status === 503) {
    return (
      copy.serviceUnavailableError ||
      "Dịch vụ AI Agent tạm thời không khả dụng. Vui lòng thử lại sau ít phút."
    )
  }
  if (code === "EXTERNAL_AGENT_ROOM_TYPE_UNSUPPORTED") {
    return (
      copy.roomTypeUnsupportedError ||
      "AI Agent bên ngoài chỉ được hỗ trợ trong phòng tùy chỉnh."
    )
  }
  if (code === "EXTERNAL_AGENT_BREAKOUT_UNSUPPORTED") {
    return (
      copy.breakoutUnsupportedError ||
      "AI Agent bên ngoài không khả dụng trong phòng chia nhóm."
    )
  }
  if (code === "EXTERNAL_AGENT_ROOM_LIMIT" || status === 429) {
    return (
      copy.roomLimitError ||
      "Phòng đã đạt giới hạn tối đa 1 AI Agent hoạt động cùng lúc."
    )
  }
  if (code === "EXTERNAL_AGENT_PARTICIPANT_LIMIT" || status === 409) {
    return (
      copy.participantLimitError ||
      "Mỗi thành viên chỉ được thêm tối đa 1 AI Agent trong phòng. Hãy gỡ Agent hiện tại trước."
    )
  }
  return fallbackMessage
}

/**
 * Manages Bring-Your-Own (BYO) External AI Agents in a LiveKit room:
 * - Host (or co-host holding the `ai_summary` permission) can register an
 *   external agent and receive a scoped short-lived LiveKit Bot Token (kept in
 *   memory only).
 * - Merges registered agents with live connected LiveKit external agent
 *   participants.
 * - Host can remove any agent in the room; co-host with `ai_summary` can only
 *   remove their own agent.
 */
export const useExternalAiAgents = ({
  sessionId,
  lkRoom,
  allParticipants = [],
  isHost = false,
  isAISession = false,
  isExternalAgentSupported = false,
  canManageExternalAgent = false,
  isCoHostWithAiSummary = false,
  user = null,
  t = {},
} = {}) => {
  const [showExternalAgentModal, setShowExternalAgentModal] = useState(false)
  // Credentials (botToken) stay strictly in React memory — never persisted to localStorage.
  const [lastIssuedCredentials, setLastIssuedCredentials] = useState(null)
  const [localAgentsOverride, setLocalAgentsOverride] = useState(null)
  const [modalError, setModalError] = useState(null)

  const [registerMutation, { isLoading: isRegistering }] =
    useRegisterExternalAgentMutation()
  const [refreshMutation, { isLoading: isRefreshing }] =
    useRefreshExternalAgentTokenMutation()
  const [removeMutation, { isLoading: isRemoving }] =
    useRemoveExternalAgentMutation()

  const { data: serverAgentsData = EMPTY_AGENTS, refetch } =
    useGetSessionExternalAgentsQuery(sessionId, {
      skip: !sessionId || !isExternalAgentSupported || isAISession,
    })
  const serverAgents = Array.isArray(serverAgentsData)
    ? serverAgentsData
    : EMPTY_AGENTS

  const tRef = useRef(t)
  const userIdRef = useRef(user?.accountId)
  const serverAgentsRef = useRef(serverAgents)
  const manageAllowedRef = useRef(
    Boolean(isExternalAgentSupported && canManageExternalAgent),
  )
  useEffect(() => {
    tRef.current = t
  }, [t])
  useEffect(() => {
    userIdRef.current = user?.accountId
  }, [user?.accountId])
  useEffect(() => {
    serverAgentsRef.current = serverAgents
  }, [serverAgents])
  useEffect(() => {
    manageAllowedRef.current = Boolean(
      isExternalAgentSupported && canManageExternalAgent,
    )
  }, [isExternalAgentSupported, canManageExternalAgent])

  // Never let credentials, optimistic overrides or modal errors from a prior
  // room bleed into the next session.
  useEffect(() => {
    setLastIssuedCredentials(null)
    setLocalAgentsOverride(null)
    setModalError(null)
  }, [sessionId])

  useEffect(() => {
    if (!lkRoom || isAISession || !isExternalAgentSupported) return undefined

    const handleData = (payload, participant, _kind, topic) => {
      if (topic !== EXTERNAL_AGENT_CONTROL_TOPIC) return
      // `external-agent-control` is server-originated only. Any participant
      // (member or bot) sending this topic is spoofing — drop silently.
      if (participant) return
      try {
        const decoded = new TextDecoder().decode(payload)
        const json = JSON.parse(decoded)
        const copy = tRef.current?.rooms?.videoCall?.externalAiAgent || {}

        if (
          json.action === "agent_added" ||
          json.action === "agent_registered"
        ) {
          setLocalAgentsOverride(null)
          refetch?.()
          if (
            json.owner_account_id &&
            userIdRef.current &&
            String(json.owner_account_id) !== String(userIdRef.current)
          ) {
            const tpl =
              copy.agentAddedToast ||
              "{{owner}} đã thêm AI Agent \"{{name}}\" vào phòng."
            toast.info(
              tpl
                .replace("{{owner}}", json.owner_name || copy.memberFallback || "Thành viên")
                .replace("{{name}}", json.agent_name || "AI Agent"),
              { id: `ext-agent-add-${json.agent_id}` },
            )
          }
        } else if (json.action === "agent_removed") {
          setLocalAgentsOverride(null)
          setLastIssuedCredentials((prev) =>
            prev?.agentId === json.agent_id ? null : prev,
          )
          refetch?.()
          const tpl =
            copy.agentRemovedToast ||
            "AI Agent \"{{name}}\" đã được gỡ khỏi phòng."
          toast.info(tpl.replace("{{name}}", json.agent_name || "AI Agent"), {
            id: `ext-agent-rm-${json.agent_id}`,
          })
        }
      } catch (err) {
        console.warn("[useExternalAiAgents] Failed to parse control packet:", err)
      }
    }

    lkRoom.on(RoomEvent.DataReceived, handleData)
    return () => {
      lkRoom.off(RoomEvent.DataReceived, handleData)
    }
  }, [lkRoom, isAISession, isExternalAgentSupported, refetch])

  // Primitive signature of live external agents only — speaking/timer/chat
  // participant churn must never invalidate the derived agent map.
  const liveAgentsSignature = useMemo(() => {
    if (!Array.isArray(allParticipants)) return ""
    return allParticipants
      .filter(isExternalAiAgent)
      .map((p) => {
        const meta = parseParticipantMetadata(p?.metadata)
        return [
          p?.identity ?? "",
          p?.name ?? "",
          meta?.agent_id ?? "",
          meta?.agent_name ?? "",
          meta?.owner_account_id ?? "",
          meta?.owner_name ?? "",
        ].join("::")
      })
      .sort()
      .join("|")
  }, [allParticipants])

  const liveParticipants = useMemo(
    () =>
      Array.isArray(allParticipants)
        ? allParticipants.filter(isExternalAiAgent)
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [liveAgentsSignature],
  )

  // Merge registered agents with live LiveKit participants classified as external AI agents.
  const externalAgents = useMemo(() => {
    const baseList = localAgentsOverride ?? serverAgents ?? EMPTY_AGENTS
    const liveByIdentity = new Map()
    liveParticipants.forEach((p) => {
      if (p?.identity) liveByIdentity.set(p.identity, p)
    })

    const merged = []
    const seenIdentities = new Set()

    baseList.forEach((reg) => {
      const liveP = liveByIdentity.get(reg.agentIdentity)
      seenIdentities.add(reg.agentIdentity)
      merged.push({
        ...reg,
        isConnected: Boolean(liveP),
      })
    })

    // Include any live external agent participant even before initial query hydrates
    liveParticipants.forEach((p) => {
      if (!p?.identity || seenIdentities.has(p.identity)) return
      const meta = parseParticipantMetadata(p.metadata)
      merged.push({
        agentId: meta.agent_id || p.identity,
        agentIdentity: p.identity,
        agentName: meta.agent_name || p.name || "AI Agent",
        ownerAccountId: meta.owner_account_id ?? null,
        ownerName: meta.owner_name || "",
        createdAt: null,
        tokenExpiresAt: null,
        isConnected: true,
      })
    })

    return merged
  }, [localAgentsOverride, serverAgents, liveParticipants])

  const connectedExternalAgents = useMemo(
    () => externalAgents.filter((a) => a.isConnected),
    [externalAgents],
  )

  const currentAccountId = user?.accountId ?? null

  const myExternalAgent = useMemo(
    () =>
      externalAgents.find(
        (a) =>
          a.ownerAccountId != null &&
          currentAccountId != null &&
          String(a.ownerAccountId) === String(currentAccountId),
      ) || null,
    [externalAgents, currentAccountId],
  )

  const canRemoveAgent = useCallback(
    (agent) => {
      if (!isExternalAgentSupported || !canManageExternalAgent) return false
      if (!agent) return false
      if (isHost) return true
      if (isCoHostWithAiSummary) {
        return (
          agent.ownerAccountId != null &&
          currentAccountId != null &&
          String(agent.ownerAccountId) === String(currentAccountId)
        )
      }
      return false
    },
    [
      isExternalAgentSupported,
      canManageExternalAgent,
      isHost,
      isCoHostWithAiSummary,
      currentAccountId,
    ],
  )

  const registerAgent = useCallback(
    async (agentName) => {
      if (
        !sessionId ||
        !isExternalAgentSupported ||
        !manageAllowedRef.current
      ) {
        setModalError(
          tRef.current?.rooms?.videoCall?.externalAiAgent?.readOnlyNotice ||
            "Bạn không có quyền quản lý AI Agent trong phòng này.",
        )
        return null
      }
      const trimmed = String(agentName || "").trim()
      const copy = tRef.current?.rooms?.videoCall?.externalAiAgent || {}
      if (!trimmed) {
        const msg = copy.nameRequired || "Vui lòng nhập tên AI Agent."
        setModalError(msg)
        toast.error(msg)
        return null
      }

      try {
        const creds = await registerMutation({
          sessionId,
          agentName: trimmed,
        }).unwrap()
        setLastIssuedCredentials(creds)
        setModalError(null)
        setLocalAgentsOverride((prev) => {
          const base = prev ?? serverAgentsRef.current ?? EMPTY_AGENTS
          const withoutDup = base.filter((a) => a.agentId !== creds.agentId)
          return [...withoutDup, creds]
        })
        toast.success(
          copy.registerSuccess ||
            "Đã tạo token kết nối cho AI Agent của bạn (hiệu lực 3 phút).",
        )
        return creds
      } catch (err) {
        console.error("[useExternalAiAgents] Failed to register agent:", err)
        const message = mapExternalAgentError(
          err,
          copy,
          copy.registerError || "Không thể đăng ký AI Agent. Vui lòng thử lại.",
        )
        setModalError(message)
        toast.error(message)
        return null
      }
    },
    [sessionId, registerMutation, isExternalAgentSupported],
  )

  const refreshAgentToken = useCallback(
    async (agentId) => {
      if (
        !sessionId ||
        !agentId ||
        !isExternalAgentSupported ||
        !manageAllowedRef.current
      ) {
        setModalError(
          tRef.current?.rooms?.videoCall?.externalAiAgent?.readOnlyNotice ||
            "Bạn không có quyền quản lý AI Agent trong phòng này.",
        )
        return null
      }
      const copy = tRef.current?.rooms?.videoCall?.externalAiAgent || {}
      try {
        const creds = await refreshMutation({ sessionId, agentId }).unwrap()
        setLastIssuedCredentials(creds)
        setModalError(null)
        toast.success(
          copy.refreshSuccess ||
            "Đã làm mới token kết nối (hiệu lực 3 phút).",
        )
        return creds
      } catch (err) {
        console.error("[useExternalAiAgents] Failed to refresh token:", err)
        const message = mapExternalAgentError(
          err,
          copy,
          copy.refreshError || "Không thể làm mới token. Vui lòng thử lại.",
        )
        setModalError(message)
        toast.error(message)
        return null
      }
    },
    [sessionId, refreshMutation, isExternalAgentSupported],
  )

  const removeAgent = useCallback(
    async (agentId) => {
      if (
        !sessionId ||
        !agentId ||
        !isExternalAgentSupported ||
        !manageAllowedRef.current
      ) {
        setModalError(
          tRef.current?.rooms?.videoCall?.externalAiAgent?.readOnlyNotice ||
            "Bạn không có quyền quản lý AI Agent trong phòng này.",
        )
        return false
      }
      const copy = tRef.current?.rooms?.videoCall?.externalAiAgent || {}
      try {
        await removeMutation({ sessionId, agentId }).unwrap()
        setModalError(null)
        setLocalAgentsOverride((prev) => {
          const base = prev ?? serverAgentsRef.current ?? EMPTY_AGENTS
          return base.filter((a) => a.agentId !== agentId)
        })
        setLastIssuedCredentials((prev) =>
          prev?.agentId === agentId ? null : prev,
        )
        toast.success(copy.removeSuccess || "Đã gỡ AI Agent khỏi phòng.")
        return true
      } catch (err) {
        console.error("[useExternalAiAgents] Failed to remove agent:", err)
        const message = mapExternalAgentError(
          err,
          copy,
          copy.removeError || "Không thể gỡ AI Agent. Vui lòng thử lại.",
        )
        setModalError(message)
        toast.error(message)
        return false
      }
    },
    [sessionId, removeMutation, isExternalAgentSupported],
  )

  return useMemo(
    () => ({
      externalAgents,
      connectedExternalAgents,
      hasConnectedExternalAgent: connectedExternalAgents.length > 0,
      myExternalAgent,
      lastIssuedCredentials,
      showExternalAgentModal,
      setShowExternalAgentModal,
      modalError,
      setModalError,
      isExternalAgentSupported,
      canManageExternalAgent,
      isRegistering,
      isRefreshing,
      isRemoving,
      canRemoveAgent,
      registerAgent,
      refreshAgentToken,
      removeAgent,
    }),
    [
      externalAgents,
      connectedExternalAgents,
      myExternalAgent,
      lastIssuedCredentials,
      showExternalAgentModal,
      modalError,
      isExternalAgentSupported,
      canManageExternalAgent,
      isRegistering,
      isRefreshing,
      isRemoving,
      canRemoveAgent,
      registerAgent,
      refreshAgentToken,
      removeAgent,
    ],
  )
}
