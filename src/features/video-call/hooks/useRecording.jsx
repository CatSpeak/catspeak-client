import { useState, useCallback } from "react"
import { useDispatch, useSelector } from "react-redux"
import { toast } from "react-hot-toast"
import {
  useStartRecordingMutation,
  useStopRecordingMutation,
} from "@/store/api/recordingsApi"
import { setPiP } from "@/store/slices/videoCallSlice"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getNavigate } from "@/features/video-call/hooks/useNavigateRef"
import { useGlobalTask } from "@/shared/hooks/useGlobalTask.jsx"
import { usePlanFeatures } from "@/shared/hooks/usePlanFeatures"
import { PLAN_FEATURES } from "@/shared/constants/planFeatures"
import { isSpeakingTimeBalanceSupported } from "@/features/video-call/utils/roomTypeHelpers"
import {
  hasCoHostPermission,
  CO_HOST_PERMISSIONS,
} from "@/features/co-host/constants"
import PillButton from "@/shared/components/ui/buttons/PillButton"

/**
 * useRecording — manages recording state for a video call session.
 *
 * @param {object|null} lkRoom - LiveKit Room object from useRoomContext().
 *                                The room name is sent to the backend so it
 *                                can target the correct LiveKit Egress.
 * @returns recording state and toggle handler
 */
export function useRecording(lkRoom = null, syncState = {}) {
  const dispatch = useDispatch()
  const { user } = useSelector((state) => state.auth)
  const { t } = useLanguage()
  const { startTask } = useGlobalTask()
  const {
    isRecording,
    setIsRecording,
    egressId,
    setEgressId,
    startedByAccountId,
    setStartedByAccountId,
    setRecordingStartTime,
    sessionId,
  } = syncState

  const [isTogglingRecording, setIsTogglingRecording] = useState(false)
  const [showStopModal, setShowStopModal] = useState(false)

  const [startRecording] = useStartRecordingMutation()
  const [stopRecording] = useStopRecordingMutation()
  const { hasFeature, isPro: isPlanPro, isLoading: isPlanLoading } =
    usePlanFeatures()

  const room = syncState?.room ?? null
  const isHost = Boolean(syncState?.isHost)
  const coHost = syncState?.coHost ?? null
  const localAccountId = syncState?.accountId ?? user?.accountId
  const isClassRoom =
    isSpeakingTimeBalanceSupported(room) ||
    String(room?.roomType || "").toLowerCase() === "class"
  const isPro =
    Boolean(user?.isPro || user?.tier?.toLowerCase() === "pro") ||
    Boolean(isPlanPro)
  const canCoHostRecord = hasCoHostPermission(
    coHost,
    localAccountId,
    CO_HOST_PERMISSIONS.RECORD,
  )
  const canSharedRecord = isHost || canCoHostRecord

  // Personal recording privilege (Pro / ALLOW_RECORDING).
  // Never granted from user.accountType === "Teacher" alone.
  const hasPersonalRecordPrivilege = isPlanLoading
    ? true
    : Boolean(isPro || hasFeature(PLAN_FEATURES.ALLOW_RECORDING))

  // Class rooms grant recording privilege to the owning host or a co-host with
  // Record permission even without a Pro plan; visiting non-owner teachers
  // without Record permission rely on personal Pro privilege.
  const hasRecordPrivilege = isPlanLoading
    ? true
    : Boolean(hasPersonalRecordPrivilege || (isClassRoom && canSharedRecord))

  const showProUpgradeToast = useCallback(() => {
    const message =
      t.recordings?.errors?.proRequired ||
      t.recordings?.planRequired ||
      "Recording is a Pro feature. Upgrade to Pro to record this call."
    const upgradeLabel =
      t.recordings?.upgradeToPro ||
      t.billing?.pricing?.upgradeToPro ||
      "Upgrade to Pro"
    toast(
      (tToast) => (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-gray-900 dark:text-white">
            {message}
          </span>
          <PillButton
            variant="snackbar"
            className="self-start"
            onClick={() => {
              window.open("/pricing", "_blank", "noopener,noreferrer")
              toast.dismiss(tToast.id)
            }}
          >
            {upgradeLabel}
          </PillButton>
        </div>
      ),
      { duration: 8000 },
    )
  }, [t])

  const handleToggleRecording = useCallback(async () => {
    const roomName = lkRoom?.name ?? null

    if (!roomName) {
      toast.error(
        t.recordings?.errors?.noRoom || "No active room — cannot record.",
      )
      return
    }

    // ISS-81: Free users (including Group/Temporary room hosts and visiting
    // teachers without Record permission) short-circuit with Pro upgrade prompt.
    if (!isRecording && !hasRecordPrivilege) {
      showProUpgradeToast()
      return
    }

    // Ticket 02: the member recording gate is read from the room-state cache
    // (passed in via syncState). Host or co-host with record always bypass
    // (shared recording); anyone else may record only while the gate is open.
    const allowMemberRecording = syncState?.allowMemberRecording ?? true

    if (!isRecording && !canSharedRecord && !allowMemberRecording) {
      toast.error(
        t.rooms?.videoCall?.participantList?.memberRecordingBlocked ||
          t.rooms?.videoCall?.recordingDisabledByHost ||
          "Chỉ Pro hoặc Giảng viên mới được phép ghi hình."
      )
      return
    }

    // Ticket 05: stop gate (UX nicety — the server re-checks creator /
    // starter / record on confirm). Block only when we positively know
    // this is someone else's recording; otherwise let the server decide.
    if (isRecording && !canSharedRecord && startedByAccountId != null && localAccountId != null) {
      if (String(startedByAccountId) !== String(localAccountId)) {
        toast.error(
          t.rooms?.videoCall?.participantList?.forbiddenRecord ||
            "Bạn không có quyền dừng ghi hình."
        )
        return
      }
    }

    setIsTogglingRecording(true)

    try {
      if (!isRecording) {
        // ── START recording ────────────────────────────────────────────
        let hasMedia = false
        if (lkRoom) {
          if (lkRoom.localParticipant?.trackPublications?.size > 0) {
            hasMedia = true
          } else if (lkRoom.remoteParticipants) {
            lkRoom.remoteParticipants.forEach((p) => {
              if (p.trackPublications?.size > 0) {
                hasMedia = true
              }
            })
          }
        }

        if (!hasMedia) {
          toast.error(
            t.recordings?.errors?.noMedia ||
              "Please turn on your camera, microphone, or share your screen before recording.",
          )
          setIsTogglingRecording(false)
          return
        }

        console.log(
          "[Recording Debug] Starting recording for room:",
          roomName,
          "sessionId:",
          sessionId,
        )
        const result = await startRecording({ roomName, sessionId }).unwrap()
        console.log(
          "[Recording Debug] Start response:",
          JSON.stringify(result),
        )
        console.log("[Recording Debug] egressId received:", result.egressId)

        if (!result.egressId) {
          console.error(
            "[Recording Debug] ⚠️ Backend returned no egressId! Full response:",
            result,
          )
          toast.error(
            t.recordings?.errors?.noEgress ||
              "Recording started but no egress ID received — stop may not work.",
          )
        }

        if (setEgressId) setEgressId(result.egressId)
        if (setIsRecording) setIsRecording(true)
        if (setStartedByAccountId)
          setStartedByAccountId(
            syncState?.accountId ?? lkRoom?.localParticipant?.identity,
          )
        if (setRecordingStartTime) {
          setRecordingStartTime(result?.createdAt ?? new Date().toISOString())
        }

        toast.success(
          t.recordings?.actions?.startSuccess || "Recording started",
          {
            icon: "🔴",
            duration: 3000,
          },
        )
      } else {
        // ── STOP recording ─────────────────────────────────────────────
        console.log(
          "[Recording Debug] Intent to stop recording. egressId:",
          egressId,
        )

        if (!egressId) {
          console.error(
            "[Recording Debug] ⚠️ egressId is null — stop call will NOT be sent to backend!",
          )
          if (setIsRecording) setIsRecording(false)
          return
        }

        setShowStopModal(true)
      }
    } catch (err) {
      const status = err?.status
      const errorCode = err?.data?.errorCode

      // ── 403 Forbidden — Pro/Teacher recording gate (ISS-81) ────────
      if (status === 403 || errorCode === "RECORDING_PRO_REQUIRED") {
        showProUpgradeToast()
        return
      }

      // ── 409 Conflict — storage quota exceeded ──────────────────────
      if (status === 409 || errorCode === "RECORDING_STORAGE_QUOTA_EXCEEDED") {
        const quotaMsg =
          err?.data?.message ||
          t.recordings?.storage?.quotaExceeded ||
          "Storage quota exceeded. Please delete some recordings to free up space."
        toast.error(quotaMsg, {
          icon: "⚠️",
          duration: 6000,
        })
        console.warn("[Recording] Quota exceeded:", quotaMsg)
        return
      }

      // ── 503 Service Unavailable — recording egress busy ────────────
      if (
        status === 503 ||
        errorCode === "EGRESS_UNAVAILABLE" ||
        errorCode === "RECORDING_EGRESS_BUSY"
      ) {
        const busyMsg =
          err?.data?.message ||
          t.recordings?.errors?.busy ||
          "Máy chủ ghi hình đang bận. Vui lòng thử lại sau ít phút."
        toast.error(busyMsg, {
          icon: "⚠️",
          duration: 6000,
        })
        console.warn("[Recording] Egress busy:", busyMsg)
        return
      }

      const fallbackMsg = isRecording
        ? t.recordings?.errors?.stopFailed ||
          "Không thể dừng ghi hình. Vui lòng thử lại."
        : t.recordings?.errors?.startFailed ||
          "Không thể bắt đầu ghi hình. Vui lòng thử lại."
      const msg =
        err?.data?.message ||
        (typeof err?.data === "string" ? err.data : null) ||
        fallbackMsg
      toast.error(msg)
      console.error("[Recording] toggle error:", err)
    } finally {
      setIsTogglingRecording(false)
    }
  }, [
    lkRoom,
    isRecording,
    startRecording,
    egressId,
    setIsRecording,
    setEgressId,
    setStartedByAccountId,
    sessionId,
    startedByAccountId,
    syncState,
    t,
    hasRecordPrivilege,
    canSharedRecord,
    localAccountId,
    setRecordingStartTime,
    showProUpgradeToast,
  ])
  const confirmStopRecording = useCallback(async () => {
    setShowStopModal(false)
    setIsTogglingRecording(true)
    try {
      if (egressId) {
        const targetEgressId = egressId
        startTask({
          id: targetEgressId,
          title: t?.uploadWidget?.recordingTitle || "Bản ghi hình cuộc họp",
          taskType: "VideoRecording",
          taskFn: async () => {
            return await stopRecording(targetEgressId).unwrap()
          },
        })
      }
      if (setEgressId) setEgressId(null)
      if (setIsRecording) setIsRecording(false)
      if (setStartedByAccountId) setStartedByAccountId(null)
      if (setRecordingStartTime) setRecordingStartTime(null)

      const resolvedClassId =
        room?.classId ??
        (typeof room?.id === "string" && room.id.startsWith("class-")
          ? room.id.replace("class-", "")
          : null)
      const isClassTarget = Boolean(
        resolvedClassId && (room?.classId || room?.isClassRoom),
      )
      const destination = isClassTarget
        ? `/workspace/courses/class/${resolvedClassId}?tab=recordings`
        : "/workspace/recordings"
      const stopMessage = isClassTarget
        ? t.recordings?.actions?.classStopSuccess ||
          "Đã dừng ghi hình — đang xử lý video bài giảng..."
        : t.recordings?.actions?.stopSuccess ||
          "Recording saved in My Workspace"
      const actionLabel = isClassTarget
        ? t.recordings?.actions?.viewClassRecordings || "Xem video bài giảng"
        : t.recordings?.actions?.viewRecordings || "View Recordings"

      toast(
        (tToast) => {
          const navigate = getNavigate()
          return (
            <div className="flex items-start gap-3">
              <span className="mt-0.5">⏹️</span>
              <div className="flex flex-col">
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  {stopMessage}
                </span>
                <PillButton
                  variant="snackbar"
                  onClick={() => {
                    dispatch(setPiP(true))
                    if (navigate) {
                      navigate(destination)
                    }
                    toast.dismiss(tToast.id)
                  }}
                  className="mt-1"
                >
                  {actionLabel}
                </PillButton>
              </div>
            </div>
          )
        },
        { duration: 6000 },
      )
    } catch (err) {
      const msg =
        err?.data?.message ||
        (typeof err?.data === "string" ? err.data : null) ||
        t.recordings?.errors?.stopFailed ||
        "Không thể dừng ghi hình. Vui lòng thử lại."
      toast.error(msg)
      console.error("[Recording] confirm stop error:", err)
    } finally {
      setIsTogglingRecording(false)
    }
  }, [
    egressId,
    startTask,
    stopRecording,
    setEgressId,
    setIsRecording,
    setStartedByAccountId,
    setRecordingStartTime,
    room,
    dispatch,
    t,
  ])

  const cancelStopRecording = () => {
    setShowStopModal(false)
  }

  return {
    isRecording,
    isTogglingRecording,
    hasPersonalRecordPrivilege,
    hasRecordPrivilege,
    canSharedRecord,
    isClassRoom,
    handleToggleRecording,
    showStopModal,
    confirmStopRecording,
    cancelStopRecording,
  }
}
