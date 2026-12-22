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

/**
 * Manages Bring-Your-Own (BYO) External AI Agents in a LiveKit room:
 * - Any active participant can register their own external agent and receive a
 *   scoped 10-minute least-privilege LiveKit Bot Token (kept in memory only).
 * - Merges registered agents with live connected LiveKit external agent participants.
 * - Owner can remove/refresh their own agent; Host/Co-host can kick any agent.
 */
export const useExternalAiAgents = ({
  sessionId,
  lkRoom,
  allParticipants = [],
  isHost = false,
  isCoHost = false,
  isAISession = false,
  user = null,
  t = {},
} = {}) => {
  const [showExternalAgentModal, setShowExternalAgentModal] = useState(false)
  // Credentials (botToken) stay strictly in React memory — never persisted to localStorage.
  const [lastIssuedCredentials, setLastIssuedCredentials] = useState(null)
  const [localAgentsOverride, setLocalAgentsOverride] = useState(null)

  const [registerMutation, { isLoading: isRegistering }] =
    useRegisterExternalAgentMutation()
  const [refreshMutation, { isLoading: isRefreshing }] =
    useRefreshExternalAgentTokenMutation()
  const [removeMutation, { isLoading: isRemoving }] =
    useRemoveExternalAgentMutation()

  const { data: serverAgents = [], refetch } = useGetSessionExternalAgentsQuery(
    sessionId,
    { skip: !sessionId || isAISession },
  )

  const tRef = useRef(t)
  const userIdRef = useRef(user?.accountId)
  useEffect(() => {
    tRef.current = t
  }, [t])
  useEffect(() => {
    userIdRef.current = user?.accountId
  }, [user?.accountId])

  useEffect(() => {
    if (!lkRoom || isAISession) return undefined

    const handleData = (payload, _participant, _kind, topic) => {
      if (topic !== EXTERNAL_AGENT_CONTROL_TOPIC) return
      try {
        const decoded = new TextDecoder().decode(payload)
        const json = JSON.parse(decoded)
        const copy = tRef.current?.rooms?.videoCall?.externalAiAgent || {}

        if (json.action === "agent_registered") {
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
  }, [lkRoom, isAISession, refetch])

  // Merge registered agents with live LiveKit participants classified as external AI agents.
  const externalAgents = useMemo(() => {
    const baseList = localAgentsOverride ?? serverAgents ?? []
    const liveParticipants = Array.isArray(allParticipants)
      ? allParticipants.filter(isExternalAiAgent)
      : []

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
  }, [localAgentsOverride, serverAgents, allParticipants])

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
      if (!agent) return false
      if (isHost || isCoHost) return true
      return (
        agent.ownerAccountId != null &&
        currentAccountId != null &&
        String(agent.ownerAccountId) === String(currentAccountId)
      )
    },
    [isHost, isCoHost, currentAccountId],
  )

  const registerAgent = useCallback(
    async (agentName) => {
      if (!sessionId) return null
      const trimmed = String(agentName || "").trim()
      const copy = tRef.current?.rooms?.videoCall?.externalAiAgent || {}
      if (!trimmed) {
        toast.error(copy.nameRequired || "Vui lòng nhập tên AI Agent.")
        return null
      }

      try {
        const creds = await registerMutation({
          sessionId,
          agentName: trimmed,
        }).unwrap()
        setLastIssuedCredentials(creds)
        setLocalAgentsOverride((prev) => {
          const base = prev ?? serverAgents ?? []
          const withoutDup = base.filter((a) => a.agentId !== creds.agentId)
          return [...withoutDup, creds]
        })
        toast.success(
          copy.registerSuccess ||
            "Đã tạo token kết nối cho AI Agent của bạn (hiệu lực 10 phút).",
        )
        return creds
      } catch (err) {
        console.error("[useExternalAiAgents] Failed to register agent:", err)
        const { errorCode, statusCode } = parseApiError(err)
        if (errorCode === "EXTERNAL_AGENT_PARTICIPANT_LIMIT" || statusCode === 409) {
          toast.error(
            copy.participantLimitError ||
              "Mỗi thành viên chỉ được thêm tối đa 1 AI Agent trong phòng. Hãy gỡ Agent hiện tại trước.",
          )
        } else if (errorCode === "EXTERNAL_AGENT_ROOM_LIMIT" || statusCode === 429) {
          toast.error(
            copy.roomLimitError ||
              "Phòng đã đạt giới hạn tối đa 5 AI Agent hoạt động cùng lúc.",
          )
        } else {
          toast.error(
            copy.registerError || "Không thể đăng ký AI Agent. Vui lòng thử lại.",
          )
        }
        return null
      }
    },
    [sessionId, registerMutation, serverAgents],
  )

  const refreshAgentToken = useCallback(
    async (agentId) => {
      if (!sessionId || !agentId) return null
      const copy = tRef.current?.rooms?.videoCall?.externalAiAgent || {}
      try {
        const creds = await refreshMutation({ sessionId, agentId }).unwrap()
        setLastIssuedCredentials(creds)
        toast.success(
          copy.refreshSuccess || "Đã làm mới token kết nối (hiệu lực 10 phút).",
        )
        return creds
      } catch (err) {
        console.error("[useExternalAiAgents] Failed to refresh token:", err)
        toast.error(
          copy.refreshError || "Không thể làm mới token. Vui lòng thử lại.",
        )
        return null
      }
    },
    [sessionId, refreshMutation],
  )

  const removeAgent = useCallback(
    async (agentId) => {
      if (!sessionId || !agentId) return false
      const copy = tRef.current?.rooms?.videoCall?.externalAiAgent || {}
      try {
        await removeMutation({ sessionId, agentId }).unwrap()
        setLocalAgentsOverride((prev) => {
          const base = prev ?? serverAgents ?? []
          return base.filter((a) => a.agentId !== agentId)
        })
        setLastIssuedCredentials((prev) =>
          prev?.agentId === agentId ? null : prev,
        )
        toast.success(copy.removeSuccess || "Đã gỡ AI Agent khỏi phòng.")
        return true
      } catch (err) {
        console.error("[useExternalAiAgents] Failed to remove agent:", err)
        toast.error(
          copy.removeError || "Không thể gỡ AI Agent. Vui lòng thử lại.",
        )
        return false
      }
    },
    [sessionId, removeMutation, serverAgents],
  )

  return {
    externalAgents,
    connectedExternalAgents,
    hasConnectedExternalAgent: connectedExternalAgents.length > 0,
    myExternalAgent,
    lastIssuedCredentials,
    showExternalAgentModal,
    setShowExternalAgentModal,
    isRegistering,
    isRefreshing,
    isRemoving,
    canRemoveAgent,
    registerAgent,
    refreshAgentToken,
    removeAgent,
  }
}
