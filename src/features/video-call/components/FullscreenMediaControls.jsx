import React from "react"
import { Lock, Mic, MicOff, Video, VideoOff } from "lucide-react"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import { useLanguage } from "@/shared/context/LanguageContext"

/**
 * Compact, accessible mic & camera toggle pair for fullscreen overlays
 * (Screen Share & Watch Together). Accepts either a `mediaControls` object
 * from `useMeetingMediaControls()`, individual props, or falls back cleanly
 * to `GlobalVideoCallContext` when rendered standalone.
 */
const FullscreenMediaControls = ({
  mediaControls = null,
  micOn: micOnProp,
  cameraOn: cameraOnProp,
  isTogglingMic: isTogglingMicProp,
  isTogglingCam: isTogglingCamProp,
  isMicLocked: isMicLockedProp,
  isCamLocked: isCamLockedProp,
  isMicDisabled: isMicDisabledProp,
  isCamDisabled: isCamDisabledProp,
  micLabel: micLabelProp,
  camLabel: camLabelProp,
  onToggleMic,
  onToggleCam,
  variant = "overlay", // "overlay" | "toolbar"
  className = "",
}) => {
  const ctx = useGlobalVideoCall()
  const { t } = useLanguage()

  const micOn = Boolean(micOnProp ?? mediaControls?.micOn ?? ctx?.micOn ?? false)
  const cameraOn = Boolean(
    cameraOnProp ?? mediaControls?.cameraOn ?? ctx?.cameraOn ?? false,
  )
  const isTogglingMic = Boolean(
    isTogglingMicProp ??
      mediaControls?.isTogglingMic ??
      ctx?.isTogglingMic ??
      false,
  )
  const isTogglingCam = Boolean(
    isTogglingCamProp ??
      mediaControls?.isTogglingCam ??
      ctx?.isTogglingCam ??
      false,
  )
  const isVoiceRestricted = Boolean(
    mediaControls?.isVoiceRestricted ?? ctx?.isVoiceRestricted ?? false,
  )
  const isMicLocked = Boolean(
    isMicLockedProp ?? mediaControls?.isMicLocked ?? isVoiceRestricted,
  )
  const isCamLocked = Boolean(isCamLockedProp ?? mediaControls?.isCamLocked ?? false)

  const isMicDisabled = Boolean(
    isMicDisabledProp ??
      mediaControls?.isMicDisabled ??
      (isTogglingMic || isMicLocked),
  )
  const isCamDisabled = Boolean(
    isCamDisabledProp ?? mediaControls?.isCamDisabled ?? isTogglingCam,
  )

  const toggleMicFn =
    onToggleMic ?? mediaControls?.handleToggleMic ?? ctx?.handleToggleMic
  const toggleCamFn =
    onToggleCam ?? mediaControls?.handleToggleCam ?? ctx?.handleToggleCam

  const micLabel =
    micLabelProp ??
    mediaControls?.micLabel ??
    (isVoiceRestricted
      ? t?.rooms?.videoCall?.participantList?.voiceRestrictedBlocked ||
        "Bạn đang bị hạn chế bật mic. Vui lòng chờ Host gỡ hạn chế."
      : isMicLocked
        ? t?.rooms?.videoCall?.participantList?.selfUnmuteBlocked ||
          "Host đã tắt quyền tự bật mic. Vui lòng chờ host bật giùm."
        : micOn
          ? t?.rooms?.videoCall?.controls?.micOff || "Turn microphone off"
          : t?.rooms?.videoCall?.controls?.micOn || "Turn microphone on")

  const camLabel =
    camLabelProp ??
    mediaControls?.camLabel ??
    (isCamLocked
      ? t?.rooms?.videoCall?.participantList?.selfCameraBlocked ||
        "Host đã tắt quyền tự bật camera. Vui lòng chờ host bật giùm."
      : cameraOn
        ? t?.rooms?.videoCall?.controls?.camOff || "Turn camera off"
        : t?.rooms?.videoCall?.controls?.camOn || "Turn camera on")

  const inactiveSurface =
    variant === "toolbar"
      ? "bg-neutral-900 hover:bg-neutral-800 active:bg-neutral-700 border-white/25 text-white"
      : "bg-neutral-950/90 hover:bg-neutral-900 active:bg-neutral-800 border-white/20 text-white"

  const activeSurface =
    "bg-cath-red-600 hover:bg-cath-red-700 active:bg-cath-red-800 border-white/25 text-white"

  const baseButtonClass =
    "relative inline-flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full border transition-colors touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-60"

  const handleMicClick = (e) => {
    e.stopPropagation()
    toggleMicFn?.()
  }

  const handleCamClick = (e) => {
    e.stopPropagation()
    toggleCamFn?.()
  }

  return (
    <div
      data-testid="fullscreen-media-controls"
      onClick={(e) => e.stopPropagation()}
      className={`inline-flex shrink-0 items-center gap-1.5 ${className}`}
    >
      <button
        type="button"
        data-testid="fullscreen-mic-toggle"
        data-locked={isMicLocked ? "true" : "false"}
        disabled={isMicDisabled}
        aria-pressed={micOn}
        aria-label={micLabel}
        title={micLabel}
        onClick={handleMicClick}
        className={`${baseButtonClass} ${
          micOn ? activeSurface : inactiveSurface
        }`}
      >
        {micOn ? (
          <Mic size={18} aria-hidden="true" />
        ) : (
          <MicOff size={18} aria-hidden="true" />
        )}
        {isMicLocked && (
          <span
            data-testid="fullscreen-mic-lock-indicator"
            className="pointer-events-none absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-white/30 bg-neutral-900 text-amber-300"
          >
            <Lock size={10} aria-hidden="true" />
          </span>
        )}
      </button>

      <button
        type="button"
        data-testid="fullscreen-cam-toggle"
        data-locked={isCamLocked ? "true" : "false"}
        disabled={isCamDisabled}
        aria-pressed={cameraOn}
        aria-label={camLabel}
        title={camLabel}
        onClick={handleCamClick}
        className={`${baseButtonClass} ${
          cameraOn ? activeSurface : inactiveSurface
        }`}
      >
        {cameraOn ? (
          <Video size={18} aria-hidden="true" />
        ) : (
          <VideoOff size={18} aria-hidden="true" />
        )}
        {isCamLocked && (
          <span
            data-testid="fullscreen-cam-lock-indicator"
            className="pointer-events-none absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-white/30 bg-neutral-900 text-amber-300"
          >
            <Lock size={10} aria-hidden="true" />
          </span>
        )}
      </button>
    </div>
  )
}

export default FullscreenMediaControls
