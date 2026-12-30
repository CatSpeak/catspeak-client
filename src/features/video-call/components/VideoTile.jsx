import { MicOff, VideoOff, MonitorUp, Hand, Pin } from "lucide-react"
import Avatar from "@/shared/components/ui/Avatar"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import React, { useEffect, useRef, useReducer, useMemo, useContext } from "react"
import { useIsSpeaking } from "@livekit/components-react"
import { Track, ParticipantEvent, TrackEvent } from "livekit-client"
import { motion as Motion } from "framer-motion"

import { getParticipantTheme } from "@/features/video-call/utils/participantTheme"
import {
  getVideoTileRootClass,
  getVideoTileAvatarSize,
  getVideoTileAvatarClass,
  getVideoTileOverlayBarClass,
  getVideoTileOverlayPillClass,
  getVideoTileOverlayNameClass,
} from "@/features/video-call/utils/videoTileClass"
import { sanitizeAvatarUrl } from "@/features/video-call/utils/livekitMetadataUtils"
import { useLanguage } from "@/shared/context/LanguageContext"
import { VideoTilePinContext } from "@/features/video-call/context/videoCallContext"
import { useParticipantConnectionQuality } from "@/features/video-call/hooks/useParticipantConnectionQualities"
import NetworkQualityBadge from "./NetworkQualityBadge"

/**
 * Renders a single participant's video tile using LiveKit.
 *
 * Subscribes to participant track events so that when tracks are
 * renegotiated (e.g. during screen-share) the audio/video elements
 * are re-attached to the current, live track objects.
 *
 * Memoized and isolated from GlobalVideoCallContext so unrelated call state
 * updates never re-render every tile.
 */
const VideoTileInner = ({
  participant,
  onClick,
  compact = false,
  quality,
  isPinned: isPinnedProp,
  onTogglePin,
  isPausedForBandwidth,
}) => {
  const { t } = useLanguage()
  const isSpeaking = useIsSpeaking(participant)
  const effectiveQuality = useParticipantConnectionQuality(participant, quality)
  const pinContext = useContext(VideoTilePinContext)
  const pinnedParticipantId = pinContext?.pinnedParticipantId ?? null
  const setPinnedParticipantId = pinContext?.setPinnedParticipantId
  const togglePinParticipant = pinContext?.togglePinParticipant
  const pausedCameraIds = pinContext?.pausedCameraIds
  const pauseReason = pinContext?.pauseReason ?? null

  // Force re-render whenever tracks change on this participant so that
  // getTrackPublication() returns the latest track references.
  const [, forceUpdate] = useReducer((x) => x + 1, 0)

  // Also force update when the underlying LocalTrack's processor swaps
  // without changing the publication object identity (iPhone second toggle:
  // same LocalVideoTrack instance, new processedTrack). Without this the
  // VideoTile stays attached to the old ended track => black screen.
  const trackProcessorVersionRef = useRef(0)
  const [, forceProcessorUpdate] = useReducer((x) => x + 1, 0)

  useEffect(() => {
    if (!participant) return
    const events = [
      ParticipantEvent.TrackSubscribed,
      ParticipantEvent.TrackUnsubscribed,
      ParticipantEvent.TrackMuted,
      ParticipantEvent.TrackUnmuted,
      ParticipantEvent.TrackPublished,
      ParticipantEvent.TrackUnpublished,
      ParticipantEvent.LocalTrackPublished,
      ParticipantEvent.LocalTrackUnpublished,
      ParticipantEvent.MetadataChanged,
    ]

    events.forEach((evt) => participant.on?.(evt, forceUpdate))

    // Listen for processor swaps on every published video track (camera and
    // screen share). LiveKit fires TrackEvent.TrackProcessorUpdate when
    // setProcessor / stopProcessor completes, and TrackEvent.Restarted when
    // the camera hardware is reacquired after mute/unmute on iOS.
    const onProcessorUpdate = () => {
      trackProcessorVersionRef.current += 1
      forceProcessorUpdate()
      forceUpdate()
    }
    const onRestarted = () => {
      trackProcessorVersionRef.current += 1
      forceProcessorUpdate()
      forceUpdate()
    }

    // Every track we attach to is recorded so cleanup can detach ALL of them
    // (previously only the camera track was unbound, leaking listeners on
    // screen-share and later publications).
    const boundTracks = []
    const bindTrack = (track) => {
      if (!track || boundTracks.includes(track)) return
      if (track.kind != null && track.kind !== "video") return
      track.on?.(TrackEvent.TrackProcessorUpdate, onProcessorUpdate)
      track.on?.(TrackEvent.Restarted, onRestarted)
      track.on?.(TrackEvent.Ended, onProcessorUpdate)
      boundTracks.push(track)
    }
    const bindPublication = (pub) => bindTrack(pub?.track)
    participant.trackPublications?.forEach?.(bindPublication)

    const onTrackAdded = (pub) => {
      bindPublication(pub)
      forceUpdate()
    }
    participant.on?.(ParticipantEvent.TrackSubscribed, onTrackAdded)
    participant.on?.(ParticipantEvent.TrackPublished, onTrackAdded)
    participant.on?.(ParticipantEvent.LocalTrackPublished, onTrackAdded)

    return () => {
      events.forEach((evt) => participant.off?.(evt, forceUpdate))
      participant.off?.(ParticipantEvent.TrackSubscribed, onTrackAdded)
      participant.off?.(ParticipantEvent.TrackPublished, onTrackAdded)
      participant.off?.(ParticipantEvent.LocalTrackPublished, onTrackAdded)
      boundTracks.forEach((track) => {
        track.off?.(TrackEvent.TrackProcessorUpdate, onProcessorUpdate)
        track.off?.(TrackEvent.Restarted, onRestarted)
        track.off?.(TrackEvent.Ended, onProcessorUpdate)
      })
      boundTracks.length = 0
    }
  }, [participant])

  const displayName = participant.name || participant.identity || "?"
  const isLocal = participant.isLocal
  const micOn = participant.isMicrophoneEnabled
  const webcamOn = participant.isCameraEnabled
  const screenShareOn = participant.isScreenShareEnabled

  const parseMetadata = (metadata) => {
    if (!metadata) return {}
    try {
      return JSON.parse(metadata)
    } catch {
      return {}
    }
  }
  const meta = parseMetadata(participant.metadata)
  const isHandRaised = meta.handRaised === true
  const avatarUrl = sanitizeAvatarUrl(meta.avatarImageUrl)

  const theme = useMemo(
    () => getParticipantTheme(participant.identity),
    [participant.identity],
  )

  // Desktop tile pin: pinnedParticipantId drives the profile subscription cap
  // (useSubscriptionPolicy) and the spotlight order. Toggled on hover.
  const pinKey = participant.identity ?? meta?.accountId ?? null
  const isPinned =
    isPinnedProp !== undefined
      ? Boolean(isPinnedProp)
      : pinnedParticipantId != null &&
        pinKey != null &&
        String(pinnedParticipantId) === String(pinKey)
  const hasPinHandler = Boolean(
    typeof onTogglePin === "function" ||
      typeof togglePinParticipant === "function" ||
      typeof setPinnedParticipantId === "function",
  )
  const handleTogglePin = (event) => {
    event?.stopPropagation?.()
    if (typeof onTogglePin === "function") {
      onTogglePin(pinKey, isPinned)
    } else if (typeof togglePinParticipant === "function") {
      togglePinParticipant(pinKey)
    } else {
      setPinnedParticipantId?.(isPinned ? null : pinKey)
    }
  }
  const pinLabel = isPinned
    ? t?.rooms?.videoCall?.videoTile?.unpin || "Unpin"
    : t?.rooms?.videoCall?.videoTile?.pin || "Pin"

  // 3 clear states: camera-off | bandwidth-paused | camera-live
  const hasCameraEnabled = Boolean(webcamOn)
  const isBandwidthPaused =
    typeof isPausedForBandwidth === "boolean"
      ? isPausedForBandwidth
      : Boolean(
          !isLocal &&
            hasCameraEnabled &&
            pausedCameraIds?.has?.(participant?.identity),
        )
  const tileState = !hasCameraEnabled
    ? "camera-off"
    : isBandwidthPaused
      ? "bandwidth-paused"
      : "camera-live"

  const bandwidthPausedLabel =
    t?.rooms?.videoCall?.videoTile?.bandwidthPaused ||
    "Tạm dừng video để tối ưu mạng"
  const audioOnlyLabel =
    t?.rooms?.videoCall?.videoTile?.audioOnly || "Chỉ âm thanh"
  const pinToWatchLabel =
    t?.rooms?.videoCall?.videoTile?.pinToWatch || "Ghim để xem video"
  const canPinToWatch =
    tileState === "bandwidth-paused" &&
    !isLocal &&
    hasPinHandler &&
    pauseReason !== "data-saver" &&
    pauseReason !== "network" &&
    pauseReason !== "hidden-tab"

  // Get the camera track publication
  const cameraPub = participant.getTrackPublication(Track.Source.Camera)
  const cameraTrack = cameraPub?.track
  // Detect black-screen condition: track exists but its MediaStreamTrack is
  // ended or muted at the hardware level (iPhone after second toggle before
  // processor re-attaches). In that state we must NOT show the video element
  // as it would render black; fall back to avatar until the track is live.
  const isTrackLive = (() => {
    if (!cameraTrack) return false
    try {
      const mst = cameraTrack.mediaStreamTrack
      const raw = cameraTrack._mediaStreamTrack ?? mst
      // Check both the processed track and the underlying raw track
      if (mst?.readyState === "ended" || raw?.readyState === "ended")
        return false
      if (mst?.muted) return false
      if (cameraTrack.isMuted) return false
      return true
    } catch {
      return !!cameraTrack
    }
  })()
  const isVideoVisible =
    !isBandwidthPaused &&
    hasCameraEnabled &&
    !!cameraTrack &&
    (isLocal ? isTrackLive : true)

  const videoRef = useRef(null)

  // Attach / detach the camera track to the <video> element
  // Includes processorVersion so a same-object track with a new
  // processedTrack (LiveKit processor swap on iPhone second toggle)
  // is re-attached even though `cameraTrack` reference is unchanged.
  useEffect(() => {
    const el = videoRef.current
    if (!el) return

    let cancelled = false
    let retryPlayTimer
    let safariAttachTimer

    if (cameraTrack && isVideoVisible) {
      try {
        cameraTrack.attach(el)
        // iOS Safari requires explicit play() after srcObject change;
        // LiveKit's attachToElement does a setTimeout fix for Safari, but
        // when the track object is reused (mute/unmute) the internal
        // `existingTracks.includes(track)` check can skip the fix. Force
        // play here to ensure the video actually renders after second toggle.
        const playPromise = el.play?.()
        if (playPromise?.catch) {
          playPromise.catch(() => {
            if (cancelled) return
            // Autoplay may be blocked until user gesture; retry once after
            // a short delay — this is the iPhone toggle case where the
            // processor's video element was paused.
            retryPlayTimer = setTimeout(() => {
              if (!cancelled) el.play?.().catch(() => {})
            }, 100)
          })
        }
      } catch (e) {
        console.warn("[VideoTile] attach failed:", e)
      }
      // Safari 15/16 black-frame workaround: re-assign srcObject after a tick
      // (mirrors LiveKit's attachToElement Safari fix but ensures it runs
      // even when LiveKit thought the track was already attached).
      if (
        typeof navigator !== "undefined" &&
        /^((?!chrome|android).)*safari/i.test(navigator.userAgent)
      ) {
        const mst = cameraTrack.mediaStreamTrack
        if (mst) {
          safariAttachTimer = setTimeout(() => {
            if (cancelled) return
            try {
              if (el.srcObject instanceof MediaStream) {
                const hasTrack = el.srcObject.getVideoTracks().includes(mst)
                if (!hasTrack && isVideoVisible) {
                  cameraTrack.attach(el)
                  el.play?.().catch(() => {})
                }
              }
            } catch {
              /* ignore */
            }
          }, 50)
        }
      }
    }

    return () => {
      cancelled = true
      clearTimeout(retryPlayTimer)
      clearTimeout(safariAttachTimer)
      if (cameraTrack) {
        try {
          cameraTrack.detach(el)
        } catch {
          /* ignore */
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraTrack, isVideoVisible, trackProcessorVersionRef.current])

  return (
    <div
      onClick={onClick}
      data-tile-state={tileState}
      className={getVideoTileRootClass({
        compact,
        isVideoVisible,
        clickable: !!onClick,
      })}
    >
      {/* Desktop hover Pin */}
      {!isLocal && !compact && (
        <IconButton
          variant={isPinned ? "primary" : "overlay"}
          size="sm"
          onClick={handleTogglePin}
          title={pinLabel}
          aria-label={pinLabel}
          aria-pressed={isPinned}
          className={`absolute right-1 top-1 z-30 hidden md:inline-flex focus-visible:opacity-100 ${
            isPinned ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          }`}
        >
          <Pin className={isPinned ? "fill-current" : ""} aria-hidden="true" />
        </IconButton>
      )}

      {/* Raised Hand Icon */}
      {isHandRaised && (
        <div className="absolute left-2 top-2 z-20 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-neutral-950/85 border border-white/15 text-yellow-400 shadow-md pointer-events-none">
          <Motion.div
            animate={{ rotate: [0, 20, -10, 20, -10, 0] }}
            transition={{
              repeat: Infinity,
              duration: 1.5,
              ease: "easeInOut",
              repeatDelay: 1,
            }}
            style={{ originX: 0.7, originY: 0.7 }}
            className="flex flex-shrink-0 items-center justify-center"
          >
            <Hand />
          </Motion.div>
        </div>
      )}

      {/* Speaking Indicator Overlay */}
      <div
        className={`pointer-events-none absolute inset-0 z-10 rounded-xl transition-all duration-200 ${
          isSpeaking
            ? "border-2 border-solid border-[#3D9E60] ring-1 ring-inset ring-[#F5F5F7] dark:ring-[#0F0F0F]"
            : "border-2 border-solid border-transparent shadow-sm"
        }`}
      />

      {/* Video element for camera track */}
      {isVideoVisible ? (
        <video
          autoPlay
          playsInline
          muted={isLocal}
          ref={videoRef}
          className={`h-full w-full object-cover ${
            isVideoVisible ? "block" : "hidden"
          } ${isLocal ? "transform -scale-x-100" : ""}`}
        />
      ) : null}

      {/* Avatar fallback when no video or bandwidth-paused */}
      {!isVideoVisible && (
        <div
          className={`flex h-full w-full items-center justify-center ${avatarUrl ? "relative overflow-hidden" : ""}`}
          style={{ background: theme.bg }}
        >
          {avatarUrl && (
            <div
              className="absolute inset-0 z-0 bg-gradient-to-br from-neutral-800 via-neutral-900 to-neutral-950"
              aria-hidden="true"
            />
          )}
          {compact && tileState === "bandwidth-paused" && (
            <>
              <span
                data-testid="video-tile-bandwidth-paused"
                title={bandwidthPausedLabel}
                className="absolute left-1 top-1 z-20 inline-flex max-w-[calc(100%-2rem)] items-center gap-1 truncate rounded-full border border-white/15 bg-neutral-900/90 px-2 py-0.5 text-[10px] font-medium text-neutral-100 shadow-sm"
              >
                <span className="truncate">{audioOnlyLabel}</span>
              </span>
              {canPinToWatch && (
                <button
                  type="button"
                  onClick={handleTogglePin}
                  title={pinToWatchLabel}
                  aria-label={pinToWatchLabel}
                  className="absolute right-1 top-1 z-30 inline-flex h-5 w-5 items-center justify-center rounded-full border border-white/20 bg-neutral-900/95 text-white shadow-sm opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  <Pin size={10} aria-hidden="true" />
                </button>
              )}
            </>
          )}
          <div
            className={`${avatarUrl ? "relative z-10" : "z-10"} flex flex-col items-center justify-center gap-2 ${
              !compact && tileState === "bandwidth-paused" ? "px-3 pb-8" : ""
            }`}
          >
            <Avatar
              size={getVideoTileAvatarSize({ compact })}
              name={displayName || "?"}
              src={avatarUrl}
              speaking={false}
              clickable={false}
              className={`${getVideoTileAvatarClass({ compact })} ${
                avatarUrl ? "shadow-xl" : ""
              } ${theme.avatarClass}`}
            />
            {!compact && tileState === "bandwidth-paused" && (
              <div className="flex max-w-full flex-col items-center gap-1.5">
                <span
                  data-testid="video-tile-bandwidth-paused"
                  title={bandwidthPausedLabel}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/15 bg-neutral-900/90 px-3 py-1 text-xs font-medium text-neutral-100 shadow-sm"
                >
                  <VideoOff
                    size={13}
                    className="shrink-0 text-neutral-300"
                    aria-hidden="true"
                  />
                  <span className="truncate">{bandwidthPausedLabel}</span>
                </span>
                {canPinToWatch && (
                  <button
                    type="button"
                    onClick={handleTogglePin}
                    title={pinToWatchLabel}
                    className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-neutral-900/95 px-3 py-1 text-xs font-medium text-white shadow-sm transition-opacity hover:bg-neutral-800 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                  >
                    <Pin size={12} aria-hidden="true" />
                    <span>{pinToWatchLabel}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bottom Controls Overlay */}
      <div className={getVideoTileOverlayBarClass({ compact })}>
        {/* Status icons and Name */}
        <div className={getVideoTileOverlayPillClass({ compact })}>
          {(screenShareOn || !micOn || !webcamOn) && (
            <div className="flex flex-shrink-0 items-center gap-1">
              {screenShareOn && <MonitorUp size={18} />}
              {!micOn && <MicOff size={18} />}
              {!webcamOn && <VideoOff size={18} />}
            </div>
          )}

          <div className={getVideoTileOverlayNameClass({ compact })}>
            {displayName}{" "}
            {isLocal &&
              (t.rooms?.videoCall?.participantList?.youSuffix || "(You)")}
          </div>

          <NetworkQualityBadge
            quality={effectiveQuality}
            participantName={displayName}
            className="ml-0.5"
          />
        </div>
      </div>
    </div>
  )
}

const MemoizedVideoTileInner = React.memo(VideoTileInner)

const VideoTile = React.memo((props) => {
  if (!props?.participant) return null
  return <MemoizedVideoTileInner {...props} />
})

export default VideoTile
