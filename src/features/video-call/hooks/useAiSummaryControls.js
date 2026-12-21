import { useCallback, useEffect, useRef, useState } from "react"
import { RoomEvent } from "livekit-client"
import { toast } from "react-hot-toast"
import {
  useGetAiSummaryStatusQuery,
  useStartAiSummaryMutation,
  useStopAiSummaryMutation,
} from "@/store/api/aiSummaryApi"

export const SUMMARY_CONTROL_TOPIC = "summary-control"
export const SUMMARY_REQUEST_TOPIC = "summary-request"
const REQUEST_HOST_COOLDOWN_MS = 60_000

/**
 * Manages passive AI meeting summary listening state across the call:
 * - Hydrates initial status from Core API so late joiners see the badge & catch-up banner.
 * - Subscribes to LiveKit `summary-control` (Host ON/OFF broadcasts) & `summary-request` (member nudges).
 * - Exposes Host start/stop mutations (with optional `deleteAssets` wipe) and member request helper.
 */
export const useAiSummaryControls = ({
  sessionId,
  lkRoom,
  localParticipant,
  isHost = false,
  isCoHost = false,
  isAISession = false,
  user = null,
  t = {},
} = {}) => {
  const canManageAiSummary = Boolean(isHost || isCoHost)
  const [joinedAt] = useState(() => Date.now())
  const [localOverride, setLocalOverride] = useState(null)
  const [showStopAiSummaryModal, setShowStopAiSummaryModal] = useState(false)
  const lastRequestSentAtRef = useRef(0)

  const [startMutation, { isLoading: isStartingAiSummary }] =
    useStartAiSummaryMutation()
  const [stopMutation, { isLoading: isStoppingAiSummary }] =
    useStopAiSummaryMutation()

  const { data: initialStatus } = useGetAiSummaryStatusQuery(sessionId, {
    skip: !sessionId || isAISession,
  })

  const isAiSummaryEnabled = Boolean(
    localOverride !== null
      ? localOverride.enabled
      : initialStatus?.enabled ?? false,
  )
  const aiSummaryStartedAt =
    localOverride !== null
      ? localOverride.startedAt
      : initialStatus?.startedAt ?? null
  const aiSummaryLanguage =
    localOverride !== null
      ? localOverride.language
      : initialStatus?.language ?? "multi"

  const tRef = useRef(t)
  const canManageRef = useRef(canManageAiSummary)
  const userIdRef = useRef(user?.accountId)

  useEffect(() => {
    tRef.current = t
  }, [t])

  useEffect(() => {
    canManageRef.current = canManageAiSummary
  }, [canManageAiSummary])

  useEffect(() => {
    userIdRef.current = user?.accountId
  }, [user?.accountId])

  useEffect(() => {
    if (!lkRoom || isAISession) return undefined

    const handleData = (payload, participant, _kind, topic) => {
      if (
        topic !== SUMMARY_CONTROL_TOPIC &&
        topic !== SUMMARY_REQUEST_TOPIC
      ) {
        return
      }

      try {
        const decoded = new TextDecoder().decode(payload)
        const json = JSON.parse(decoded)
        const copy = tRef.current?.rooms?.videoCall?.aiSummary || {}

        if (topic === SUMMARY_CONTROL_TOPIC) {
          if (json.action === "enable_summary" || json.enabled === true) {
            setLocalOverride({
              enabled: true,
              startedAt: json.started_at ?? json.startedAt ?? Date.now(),
              language: json.language || "multi",
            })
            toast.info(
              copy.enabledToast ||
                "Host đã bật AI Ghi chú & Tóm tắt cho cuộc họp.",
              { id: "ai-summary-state" },
            )
          } else if (
            json.action === "disable_summary" ||
            json.enabled === false
          ) {
            const assetsDeleted = Boolean(
              json.assets_deleted ?? json.assetsDeleted,
            )
            setLocalOverride((prev) => ({
              enabled: false,
              startedAt: assetsDeleted ? null : prev?.startedAt ?? null,
              language: prev?.language || "multi",
            }))
            toast.info(
              assetsDeleted
                ? copy.disabledDeletedToast ||
                    "Host đã tắt AI Ghi chú và xóa dữ liệu đã nghe."
                : copy.disabledToast || "Host đã tắt AI Ghi chú.",
              { id: "ai-summary-state" },
            )
          }
          return
        }

        if (
          topic === SUMMARY_REQUEST_TOPIC &&
          canManageRef.current &&
          json.action === "request_enable_summary"
        ) {
          if (
            json.requester_id &&
            userIdRef.current &&
            String(json.requester_id) === String(userIdRef.current)
          ) {
            return
          }
          const requesterName =
            json.requester_name ||
            participant?.name ||
            participant?.identity ||
            copy.memberFallback ||
            "Thành viên"
          const template =
            copy.memberRequestToast ||
            "{{name}} đề xuất bật AI Ghi chú & Tóm tắt cuộc họp."
          toast.info(template.replace("{{name}}", requesterName), {
            id: `ai-summary-req-${json.requester_id || requesterName}`,
            duration: 5000,
          })
        }
      } catch (err) {
        console.warn("[useAiSummaryControls] Failed to parse packet:", err)
      }
    }

    lkRoom.on(RoomEvent.DataReceived, handleData)
    return () => {
      lkRoom.off(RoomEvent.DataReceived, handleData)
    }
  }, [lkRoom, isAISession])

  const startAiSummary = useCallback(
    async (language = "multi") => {
      if (!sessionId || !canManageAiSummary) return false
      const copy = tRef.current?.rooms?.videoCall?.aiSummary || {}
      try {
        const res = await startMutation({ sessionId, language }).unwrap()
        setLocalOverride({
          enabled: true,
          startedAt: res?.startedAt ?? Date.now(),
          language: res?.language || language,
        })
        toast.success(
          copy.startedSuccess || "Đã bật AI Ghi chú & Tóm tắt cuộc họp.",
          { id: "ai-summary-state" },
        )
        return true
      } catch (err) {
        console.error("[useAiSummaryControls] Failed to start AI summary:", err)
        toast.error(
          copy.startError || "Không thể bật AI Ghi chú. Vui lòng thử lại.",
        )
        return false
      }
    },
    [sessionId, canManageAiSummary, startMutation],
  )

  const stopAiSummary = useCallback(
    async (deleteAssets = false) => {
      if (!sessionId || !canManageAiSummary) return false
      const copy = tRef.current?.rooms?.videoCall?.aiSummary || {}
      try {
        await stopMutation({ sessionId, deleteAssets: Boolean(deleteAssets) }).unwrap()
        setLocalOverride((prev) => ({
          enabled: false,
          startedAt: deleteAssets ? null : prev?.startedAt ?? null,
          language: prev?.language || "multi",
        }))
        setShowStopAiSummaryModal(false)
        toast.success(
          deleteAssets
            ? copy.stoppedDeletedSuccess ||
                "Đã tắt AI Ghi chú và xóa dữ liệu đã nghe."
            : copy.stoppedSuccess || "Đã tắt AI Ghi chú.",
          { id: "ai-summary-state" },
        )
        return true
      } catch (err) {
        console.error("[useAiSummaryControls] Failed to stop AI summary:", err)
        toast.error(
          copy.stopError || "Không thể tắt AI Ghi chú. Vui lòng thử lại.",
        )
        return false
      }
    },
    [sessionId, canManageAiSummary, stopMutation],
  )

  const requestHostEnableAiSummary = useCallback(async () => {
    const copy = tRef.current?.rooms?.videoCall?.aiSummary || {}
    const now = Date.now()
    if (now - lastRequestSentAtRef.current < REQUEST_HOST_COOLDOWN_MS) {
      toast.info(
        copy.requestCooldownToast ||
          "Bạn vừa gửi đề xuất cho Host. Vui lòng đợi một lát.",
        { id: "ai-summary-request-cooldown" },
      )
      return false
    }
    if (!localParticipant?.publishData) {
      toast.error(
        copy.requestError || "Chưa kết nối phòng để gửi đề xuất cho Host.",
      )
      return false
    }

    try {
      const requesterName =
        user?.fullName || user?.username || localParticipant.name || "Member"
      const payload = JSON.stringify({
        action: "request_enable_summary",
        requester_id: user?.accountId ? String(user.accountId) : localParticipant.identity,
        requester_name: requesterName,
        timestamp: now,
      })
      const encoded = new TextEncoder().encode(payload)
      await localParticipant.publishData(encoded, {
        reliable: true,
        topic: SUMMARY_REQUEST_TOPIC,
      })
      lastRequestSentAtRef.current = now
      toast.success(
        copy.requestSentToast || "Đã gửi đề xuất bật AI Ghi chú đến Host.",
      )
      return true
    } catch (err) {
      console.error("[useAiSummaryControls] Failed to send summary request:", err)
      toast.error(
        copy.requestError || "Không thể gửi đề xuất cho Host. Vui lòng thử lại.",
      )
      return false
    }
  }, [localParticipant, user])

  return {
    isAiSummaryEnabled,
    aiSummaryStartedAt,
    aiSummaryLanguage,
    isStartingAiSummary,
    isStoppingAiSummary,
    canManageAiSummary,
    joinedAt,
    showStopAiSummaryModal,
    setShowStopAiSummaryModal,
    startAiSummary,
    stopAiSummary,
    requestHostEnableAiSummary,
  }
}
