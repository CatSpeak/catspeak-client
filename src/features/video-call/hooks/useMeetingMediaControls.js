import { useCallback } from "react"
import toast from "react-hot-toast"
import {
  useGetRoomCoHostQuery,
  useGetRoomStateQuery,
} from "@/store/api/roomsApi"
import { isRoomHost } from "@/features/video-call/utils/roomTypeHelpers"
import { resolveNumericRoomId } from "@/features/video-call/utils/roomId"
import {
  normalizeCoHost,
  hasCoHostPermission,
  CO_HOST_PERMISSIONS,
} from "@/features/co-host/constants"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import { useLanguage } from "@/shared/context/LanguageContext"

/**
 * Shared moderation-aware meeting media controls (mic & camera) for the
 * main ControlBar and fullscreen overlays (Screen Share & Watch Together).
 * Works across all meeting room types (Class, Custom, OneToOne, Group).
 */
export const useMeetingMediaControls = () => {
  const { t } = useLanguage()
  const {
    micOn = false,
    cameraOn = false,
    isTogglingMic = false,
    isTogglingCam = false,
    handleToggleMic: rawToggleMic,
    handleToggleCam: rawToggleCam,
    room,
    user,
    isHost: isHostFromContext = false,
    apiRoomId: contextApiRoomId,
    id: roomId,
    isVoiceRestricted = false,
  } = useGlobalVideoCall()

  const isHost = Boolean(isHostFromContext || isRoomHost(room, user?.accountId))

  // Canonical positive-integer apiRoomId so class rooms ("class-42") never
  // hit numeric room-governance endpoints or split the RTK Query cache.
  const apiRoomId =
    resolveNumericRoomId(contextApiRoomId, roomId) ??
    resolveNumericRoomId(room?.id)

  const { data: coHostData } = useGetRoomCoHostQuery(apiRoomId, {
    skip: !apiRoomId,
  })
  const { data: roomState } = useGetRoomStateQuery(apiRoomId, {
    skip: !apiRoomId,
  })

  const roomStatePayload = roomState?.data ?? roomState
  const allowSelfUnmute = roomStatePayload?.settings?.allowSelfUnmute ?? true
  const allowSelfCamera = roomStatePayload?.settings?.allowSelfCamera ?? true

  const coHost = normalizeCoHost(coHostData)
  const canSelfUnmute =
    isHost ||
    hasCoHostPermission(
      coHost,
      user?.accountId,
      CO_HOST_PERMISSIONS.ALLOW_SELF_UNMUTE,
    )
  const canSelfCamera =
    isHost ||
    hasCoHostPermission(
      coHost,
      user?.accountId,
      CO_HOST_PERMISSIONS.ALLOW_SELF_CAMERA,
    )

  // RC-06: the mic control is locked when the host disabled self-unmute (and
  // this user has no co-host grant) or when the user is voice-restricted.
  const isMicLocked =
    (!allowSelfUnmute && !canSelfUnmute) || Boolean(isVoiceRestricted)
  const isCamLocked = !allowSelfCamera && !canSelfCamera

  const voiceRestrictedText =
    t?.rooms?.videoCall?.participantList?.voiceRestrictedBlocked ||
    "Bạn đang bị hạn chế bật mic. Vui lòng chờ Host gỡ hạn chế."
  const selfUnmuteBlockedText =
    t?.rooms?.videoCall?.participantList?.selfUnmuteBlocked ||
    "Host đã tắt quyền tự bật mic. Vui lòng chờ host bật giùm."
  const selfCameraBlockedText =
    t?.rooms?.videoCall?.participantList?.selfCameraBlocked ||
    "Host đã tắt quyền tự bật camera. Vui lòng chờ host bật giùm."

  const handleToggleMic = useCallback(async () => {
    const tryingToUnmute = !micOn
    if (tryingToUnmute && isVoiceRestricted) {
      toast.error(voiceRestrictedText)
      return
    }
    if (tryingToUnmute && !allowSelfUnmute && !canSelfUnmute) {
      toast.error(selfUnmuteBlockedText)
      return
    }
    await rawToggleMic?.()
  }, [
    micOn,
    isVoiceRestricted,
    allowSelfUnmute,
    canSelfUnmute,
    rawToggleMic,
    voiceRestrictedText,
    selfUnmuteBlockedText,
  ])

  const handleToggleCam = useCallback(async () => {
    const tryingToEnable = !cameraOn
    if (tryingToEnable && !allowSelfCamera && !canSelfCamera) {
      toast.error(selfCameraBlockedText)
      return
    }
    await rawToggleCam?.()
  }, [
    cameraOn,
    allowSelfCamera,
    canSelfCamera,
    rawToggleCam,
    selfCameraBlockedText,
  ])

  const micLabel = isVoiceRestricted
    ? voiceRestrictedText
    : isMicLocked
      ? selfUnmuteBlockedText
      : micOn
        ? t?.rooms?.videoCall?.controls?.micOff || "Turn microphone off"
        : t?.rooms?.videoCall?.controls?.micOn || "Turn microphone on"

  const camLabel = isCamLocked
    ? selfCameraBlockedText
    : cameraOn
      ? t?.rooms?.videoCall?.controls?.camOff || "Turn camera off"
      : t?.rooms?.videoCall?.controls?.camOn || "Turn camera on"

  return {
    micOn: Boolean(micOn),
    cameraOn: Boolean(cameraOn),
    isTogglingMic: Boolean(isTogglingMic),
    isTogglingCam: Boolean(isTogglingCam),
    allowSelfUnmute,
    allowSelfCamera,
    canSelfUnmute,
    canSelfCamera,
    isVoiceRestricted: Boolean(isVoiceRestricted),
    isMicLocked,
    isCamLocked,
    isMicDisabled: Boolean(isTogglingMic || isMicLocked),
    isCamDisabled: Boolean(isTogglingCam),
    micLabel,
    camLabel,
    handleToggleMic,
    handleToggleCam,
    apiRoomId,
    isHost,
    coHostData,
    coHost,
    roomStateData: roomState,
  }
}
