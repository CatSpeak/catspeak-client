import { useCallback, useEffect } from "react"
import { createPortal } from "react-dom"
import { Lock, Mic, MicOff } from "lucide-react"
import toast from "react-hot-toast"
import { useGetRoomCoHostQuery, useGetRoomStateQuery } from "@/store/api/roomsApi"
import {
  CO_HOST_PERMISSIONS,
  hasCoHostPermission,
  normalizeCoHost,
} from "@/features/co-host/constants"
import { useGlobalVideoCall as useVideoCallContext } from "@/features/video-call/context/GlobalVideoCallProvider"
import { isRoomHost } from "@/features/video-call/utils/roomTypeHelpers"
import { useLanguage } from "@/shared/context/LanguageContext"

function isEditableTarget(target) {
  if (!target || typeof target !== "object") return false
  const tag = target.tagName
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true
  if (target.isContentEditable) return true
  return false
}

/**
 * Compact FPS-style HUD pill for toggling the microphone with `M` while
 * exploring the 3D lobby on desktop (pointer: fine), without pressing Esc.
 */
export function VoiceHud() {
  const { t } = useLanguage()
  const {
    micOn,
    isTogglingMic,
    handleToggleMic,
    room,
    user,
    isHost: isHostFromContext,
    id: roomId,
    isVoiceRestricted,
  } = useVideoCallContext()

  const isHost = isHostFromContext || isRoomHost(room, user?.accountId)
  const { data: coHostData } = useGetRoomCoHostQuery(roomId, { skip: !roomId })
  const rawRoomId = roomId ?? room?.id
  const numericRoomId = Number(rawRoomId)
  const apiRoomId =
    Number.isInteger(numericRoomId) && numericRoomId > 0 ? numericRoomId : null
  const { data: roomState } = useGetRoomStateQuery(apiRoomId, {
    skip: !apiRoomId,
  })
  const roomStatePayload = roomState?.data ?? roomState
  const allowSelfUnmute = roomStatePayload?.settings?.allowSelfUnmute ?? true
  const coHost = normalizeCoHost(coHostData)
  const canSelfUnmute =
    isHost ||
    hasCoHostPermission(
      coHost,
      user?.accountId,
      CO_HOST_PERMISSIONS.ALLOW_SELF_UNMUTE,
    )
  const isMicLocked = (!allowSelfUnmute && !canSelfUnmute) || isVoiceRestricted

  const toggleMic = useCallback(async () => {
    if (isTogglingMic) return
    const tryingToUnmute = !micOn
    if (tryingToUnmute && isVoiceRestricted) {
      toast.error(
        t.rooms?.videoCall?.participantList?.voiceRestrictedBlocked ||
          "Bạn đang bị hạn chế bật mic. Vui lòng chờ Host gỡ hạn chế.",
      )
      return
    }
    if (tryingToUnmute && !allowSelfUnmute && !canSelfUnmute) {
      toast.error(
        t.rooms?.videoCall?.participantList?.selfUnmuteBlocked ||
          "Host đã tắt quyền tự bật mic. Vui lòng chờ host bật giùm.",
      )
      return
    }
    await handleToggleMic()
  }, [
    allowSelfUnmute,
    canSelfUnmute,
    handleToggleMic,
    isTogglingMic,
    isVoiceRestricted,
    micOn,
    t,
  ])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return
      if (isEditableTarget(event.target)) return
      if (event.code !== "KeyM") return
      event.preventDefault()
      toggleMic()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [toggleMic])

  if (typeof document === "undefined") return null

  const label = isMicLocked
    ? "Mic bị khóa"
    : micOn
      ? "Mic bật"
      : "Mic tắt"

  return createPortal(
    <div
      style={{
        position: "fixed",
        left: "50%",
        bottom: 18,
        transform: "translateX(-50%)",
        zIndex: 50,
        pointerEvents: "auto",
      }}
    >
      <button
        type="button"
        onClick={toggleMic}
        disabled={isTogglingMic}
        aria-pressed={micOn}
        title={`${label} (M)`}
        className={`flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-md transition-colors ${
          isMicLocked
            ? "border-amber-400/50 bg-amber-950/70 text-amber-200"
            : micOn
              ? "border-emerald-400/50 bg-emerald-950/70 text-emerald-100 hover:bg-emerald-900/80"
              : "border-white/20 bg-neutral-900/75 text-neutral-100 hover:bg-neutral-800/85"
        }`}
      >
        <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-white">
          M
        </kbd>
        {isMicLocked ? (
          <Lock size={15} aria-hidden="true" />
        ) : micOn ? (
          <Mic size={15} aria-hidden="true" />
        ) : (
          <MicOff size={15} aria-hidden="true" />
        )}
        <span>{label}</span>
      </button>
    </div>,
    document.body,
  )
}

export default VoiceHud
