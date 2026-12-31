import React, { useState, useEffect, useRef } from "react"
import {
  Eye,
  EyeOff,
  MonitorOff,
  MonitorUp,
  Maximize,
  Maximize2,
  Minimize,
  Volume2,
  VolumeX,
  Pencil,
  Film,
  Presentation,
} from "lucide-react"
import Slider from "@/shared/components/ui/Slider"

import { Track } from "livekit-client"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useMediaQuery } from "@/shared/hooks/useMediaQuery"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import { useMeetingMediaControls } from "@/features/video-call/hooks/useMeetingMediaControls"
import { parseMetadata } from "@/features/video-call/hooks/useParticipantList"
import { useParticipantConnectionQuality } from "@/features/video-call/hooks/useParticipantConnectionQualities"
import NetworkQualityBadge from "./NetworkQualityBadge"
import FullscreenMediaControls from "./FullscreenMediaControls"
import { CO_HOST_PERMISSIONS } from "@/features/co-host/constants"
import { useScreenAnnotation } from "@/features/video-call/hooks/useScreenAnnotation"
import { useDesktopOverlay } from "@/features/video-call/hooks/useDesktopOverlay"
import { shouldHideInAppCanvas } from "@/features/video-call/utils/desktopOverlay"
import { resolveAllowAnnotation } from "@/features/video-call/utils/annotationPolicy"
import {
  ANNOTATION_COLORS,
  ANNOTATION_WIDTHS,
} from "@/features/video-call/utils/annotationProtocol"
import AnnotationCanvas from "./annotation/AnnotationCanvas"
import AnnotationToolbar from "./annotation/AnnotationToolbar"

/**
 * Renders a shared screen using LiveKit track.attach().
 * Uses object-contain to preserve the screen's native aspect ratio.
 *
 * `readOnly` is the default so grid/sidebar/PiP copies can show annotations
 * but never take pointer input; the spotlight pass sets it to false.
 *
 * @param {{ trackRef: import('@livekit/components-react').TrackReferenceOrPlaceholder, presenterDisplayName: string, isLocal: boolean, readOnly?: boolean, onExpandFocus?: (() => void) | null }} props
 */
const ScreenShareTile = ({
  trackRef,
  presenterDisplayName,
  isLocal,
  onClick,
  readOnly = true,
  onExpandFocus = null,
}) => {
  const containerRef = useRef(null)
  const videoRef = useRef(null)
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false)
  const [isCssFullscreen, setIsCssFullscreen] = useState(false)
  const [showLocalPreview, setShowLocalPreview] = useState(false)
  const isFullscreen = isNativeFullscreen || isCssFullscreen
  const hideLocalPreview = Boolean(isLocal) && !showLocalPreview
  const effectiveReadOnly = readOnly && !isFullscreen
  const [isHovered, setIsHovered] = useState(false)
  const [isAdjustingVolume, setIsAdjustingVolume] = useState(false)
  const [isVolumePopoverOpen, setIsVolumePopoverOpen] = useState(false)
  const [isAnnotating, setIsAnnotating] = useState(false)
  const [tileWidth, setTileWidth] = useState(0)
  const skipAnnotation =
    effectiveReadOnly && tileWidth > 0 && tileWidth < 320
  const volumeControlRef = useRef(null)
  const isMobile = useMediaQuery("(max-width: 767px)")
  const hasRoomForSlider = tileWidth >= 460
  const hasRoomForLabelText = tileWidth === 0 || tileWidth >= 260
  const showVolumePopover = !hasRoomForSlider && isVolumePopoverOpen

  useEffect(() => {
    if (!showVolumePopover) return
    const handlePointerDown = (e) => {
      if (!volumeControlRef.current?.contains(e.target)) {
        setIsVolumePopoverOpen(false)
      }
    }
    document.addEventListener("pointerdown", handlePointerDown)
    return () => document.removeEventListener("pointerdown", handlePointerDown)
  }, [showVolumePopover])

  useEffect(() => {
    const el = containerRef.current
    if (!el || typeof ResizeObserver === "undefined") return
    setTileWidth(el.clientWidth)
    const observer = new ResizeObserver(([entry]) => {
      setTileWidth(entry.contentRect.width)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!isAdjustingVolume) return
    const stopAdjusting = () => setIsAdjustingVolume(false)
    window.addEventListener("pointerup", stopAdjusting)
    window.addEventListener("pointercancel", stopAdjusting)
    return () => {
      window.removeEventListener("pointerup", stopAdjusting)
      window.removeEventListener("pointercancel", stopAdjusting)
    }
  }, [isAdjustingVolume])
  const [annotationTool, setAnnotationTool] = useState("mouse")
  const [annotationColor, setAnnotationColor] = useState(ANNOTATION_COLORS[0])
  const [annotationWidth, setAnnotationWidth] = useState(ANNOTATION_WIDTHS[1])
  const idleTimerRef = useRef(null)
  const lastMouseMoveAtRef = useRef(0)

  const participant = trackRef?.participant
  const {
    room,
    lkRoom,
    user,
    isPiP,
    screenShareSelection,
    screenShareVideoMode = false,
    setScreenShareVideoMode,
    handleToggleScreenShare,
  } = useGlobalVideoCall()
  const mediaControls = useMeetingMediaControls()
  const { isHost, coHost, roomStateData } = mediaControls
  const presenterQuality = useParticipantConnectionQuality(participant)
  const isPresenterDegraded =
    presenterQuality === "poor" || presenterQuality === "lost"
  const screenTrackSid = trackRef?.publication?.trackSid ?? null
  const isPresenter = Boolean(participant?.isLocal)
  const allowAnnotation = resolveAllowAnnotation(roomStateData)
  const presenterAccountId = participant
    ? (parseMetadata(participant.metadata)?.accountId ?? participant.identity)
    : null
  const coHostCanManageShare = (coHost?.permissions ?? []).includes(
    CO_HOST_PERMISSIONS.MANAGE_STUDENT_SHARE,
  )
  const moderatorAccountIds = [
    room?.creatorId,
    presenterAccountId,
    coHostCanManageShare ? coHost?.coHostAccountId : null,
  ].filter((id) => id != null)
  const annotation = useScreenAnnotation({
    room: lkRoom,
    screenTrackSid,
    enabled: !skipAnnotation,
    isPrimary: !readOnly,
    isHost,
    isPresenter,
    coHost,
    accountId: user?.accountId,
    authorName: user?.fullName || user?.username || "Guest",
    allowAnnotation,
    moderatorAccountIds,
  })

  /*
   * Ticket 09: only the interactive (non-readOnly) local presenter tile owns
   * the OS overlay, so a second read-only copy can never start it twice.
   */
  const desktopOverlay = useDesktopOverlay({
    annotation,
    trackSid: screenTrackSid,
    isPresenter: isPresenter && !readOnly,
    isShareActive: isPresenter && !readOnly && Boolean(screenTrackSid),
    selection: screenShareSelection,
    tool: annotationTool,
    color: annotationColor,
    width: annotationWidth,
    onToolChange: setAnnotationTool,
    onColorChange: setAnnotationColor,
    onWidthChange: setAnnotationWidth,
  })

  /*
   * Double-stroke prevention belongs to every copy of the local presenter's
   * tile, not just the interactive spotlight one: a read-only sidebar/thumbnail
   * copy would otherwise bake the DataChannel strokes into the captured screen.
   * Hide the in-app canvas for the whole full-display share on the local
   * machine; viewers keep rendering the same vector items normally.
   */
  const hideLocalFullDisplayCanvas = shouldHideInAppCanvas({
    overlayActive: desktopOverlay.active,
    isLocalPresenter: isPresenter,
    isFullDisplay: screenShareSelection?.isFullDisplay === true,
    trackSid: screenTrackSid,
  })

  // Volume state (0 to 1)
  const [volume, setVolume] = useState(1)
  const [prevVolume, setPrevVolume] = useState(1)

  useEffect(() => {
    if (!participant || participant.isLocal) return
    // Initialize volume from the screen share audio track if it exists
    let initialVolume = 1
    participant.audioTrackPublications?.forEach((pub) => {
      if (pub.source === Track.Source.ScreenShareAudio && pub.track) {
        if (typeof pub.track.getVolume === "function") {
          initialVolume = pub.track.getVolume()
        }
      }
    })
    Promise.resolve().then(() => {
      setVolume(initialVolume)
      if (initialVolume > 0) setPrevVolume(initialVolume)
    })
  }, [participant])

  const applyVolume = (val) => {
    setVolume(val)
    if (participant && !participant.isLocal) {
      participant.audioTrackPublications?.forEach((pub) => {
        // Specifically target the screen share audio, not the user's microphone
        if (pub.source === Track.Source.ScreenShareAudio) {
          if (pub.track && typeof pub.track.setVolume === "function") {
            pub.track.setVolume(val)
          }
        }
      })
    }
  }

  const handleVolumeChange = (e) => {
    const val = parseFloat(e.target.value)
    applyVolume(val)
  }

  const handleToggleMute = (e) => {
    e.stopPropagation()
    if (volume <= 0.001) {
      applyVolume(prevVolume || 1)
    } else {
      setPrevVolume(volume)
      applyVolume(0)
    }
  }

  // Handle Fullscreen (with landscape lock attempt & CSS fallback for iOS Safari)
  const enterFullscreen = () => {
    const el = containerRef.current
    setIsHovered(true)
    scheduleAutoHide()

    if (el?.requestFullscreen) {
      el.requestFullscreen()
        .then(() => {
          if (isMobile) {
            window.screen?.orientation?.lock?.("landscape")?.catch(() => {})
          }
        })
        .catch(() => {
          setIsCssFullscreen(true)
        })
    } else {
      setIsCssFullscreen(true)
    }
  }

  const exitFullscreen = () => {
    window.screen?.orientation?.unlock?.()
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {})
    }
    setIsCssFullscreen(false)
    if (readOnly) {
      setIsAnnotating(false)
      setAnnotationTool("mouse")
    }
  }

  const toggleFullscreen = (e) => {
    e.stopPropagation()
    if (!isFullscreen) {
      enterFullscreen()
    } else {
      exitFullscreen()
    }
  }

  useEffect(() => {
    const handleFullscreenChange = () => {
      const active = document.fullscreenElement === containerRef.current
      setIsNativeFullscreen(active)
      if (!active) {
        window.screen?.orientation?.unlock?.()
        if (readOnly) {
          setIsAnnotating(false)
          setAnnotationTool("mouse")
        }
      }
    }
    document.addEventListener("fullscreenchange", handleFullscreenChange)
    return () =>
      document.removeEventListener("fullscreenchange", handleFullscreenChange)
  }, [readOnly])

  // Auto-hide controls logic
  const scheduleAutoHide = () => {
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current)
    }
    idleTimerRef.current = setTimeout(() => {
      setIsHovered(false)
    }, 2500)
  }

  const handleMouseMove = () => {
    if (isMobile) return
    const now = Date.now()
    if (now - lastMouseMoveAtRef.current < 150 && idleTimerRef.current) return
    lastMouseMoveAtRef.current = now
    setIsHovered(true)
    scheduleAutoHide()
  }

  const handleMouseLeave = () => {
    setIsHovered(false)
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current)
    }
  }

  const handleTileClick = (e) => {
    if (isMobile && !isPiP) {
      if (!isFullscreen) {
        e.stopPropagation()
        enterFullscreen()
        return
      }
      setIsHovered((prev) => {
        const next = !prev
        if (idleTimerRef.current) clearTimeout(idleTimerRef.current)
        if (next) scheduleAutoHide()
        return next
      })
      return
    }
    onClick?.(e)
  }

  useEffect(() => {
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current)
    }
  }, [])

  // Attach/detach the screen share track (skipped while local self-preview is hidden
  // to prevent infinite mirror and cursor trails).
  useEffect(() => {
    const el = videoRef.current
    const track = trackRef?.publication?.track

    if (!el || !track || hideLocalPreview) return

    track.attach(el)

    return () => {
      track.detach(el)
    }
  }, [trackRef?.publication?.track, hideLocalPreview])

  const { t } = useLanguage()

  const labelText = isLocal
    ? t.rooms.videoCall.screenShareLabelYou?.replaceAll(
        "{{name}}",
        () => presenterDisplayName,
      ) || `${presenterDisplayName}'s screen (You)`
    : t.rooms.videoCall.screenShareLabel?.replaceAll(
        "{{name}}",
        () => presenterDisplayName,
      ) || `${presenterDisplayName}'s screen`
  const annotationCopy = t.rooms?.videoCall?.annotation ?? {}
  const screenShareCopy = t.rooms?.videoCall?.screenShare ?? {}
  const expandFocusLabel =
    t?.rooms?.videoCall?.changeLayout?.expandScreenShare ||
    "Phóng to màn hình chia sẻ"
  const isCompactPlaceholder = tileWidth > 0 && tileWidth < 260

  const handleToggleLocalPreview = (event) => {
    event.stopPropagation()
    setShowLocalPreview((prev) => {
      const next = !prev
      if (!next && isFullscreen) {
        exitFullscreen()
      }
      return next
    })
  }

  const isMuted = volume <= 0.001

  const toggleAnnotation = (event) => {
    event.stopPropagation()
    const next = !isAnnotating
    setIsAnnotating(next)
    setAnnotationTool(next ? "pen" : "mouse")
  }

  const exitAnnotation = () => {
    setIsAnnotating(false)
    setAnnotationTool("mouse")
  }

  const canShowAnnotationButton =
    !effectiveReadOnly && !isPiP && annotation.canAnnotate

  return (
    <div
      ref={containerRef}
      onClick={handleTileClick}
      onMouseEnter={() => {
        if (!isMobile) setIsHovered(true)
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`flex items-center justify-center overflow-hidden bg-neutral-900 shadow-sm ${
        isCssFullscreen
          ? "fixed inset-0 z-50 h-screen w-screen"
          : "relative h-full w-full"
      } ${
        isFullscreen
          ? ""
          : "rounded-xl border border-border dark:border-darkBorder"
      } ${!isHovered && isFullscreen ? "cursor-none" : onClick ? "cursor-pointer" : ""}`}
    >
      {hideLocalPreview ? (
        <div
          data-testid="local-screen-share-placeholder"
          className="flex h-full w-full flex-col items-center justify-center gap-3 bg-neutral-900 px-4 text-center text-white"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-neutral-800 text-white">
            <MonitorUp size={22} aria-hidden="true" />
          </div>
          {!isCompactPlaceholder && (
            <div className="max-w-md space-y-1">
              <p className="text-sm font-semibold">
                {screenShareCopy.presentingTitle || "Bạn đang chia sẻ màn hình"}
              </p>
              <p className="text-xs text-neutral-400">
                {screenShareCopy.presentingHint ||
                  "Bản xem trước được ẩn để tránh lặp màn hình và vệt chuột."}
              </p>
            </div>
          )}
          <div
            className="flex flex-wrap items-center justify-center gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              data-testid="toggle-local-screen-preview"
              onClick={handleToggleLocalPreview}
              aria-pressed={showLocalPreview}
              aria-label={screenShareCopy.showPreview || "Hiện xem trước"}
              title={screenShareCopy.showPreview || "Hiện xem trước"}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-white/15 bg-neutral-800 px-3.5 text-xs font-medium text-white transition-colors hover:bg-neutral-700 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Eye size={15} aria-hidden="true" />
              {!isCompactPlaceholder && (
                <span>{screenShareCopy.showPreview || "Hiện xem trước"}</span>
              )}
            </button>
            {!isPiP && typeof handleToggleScreenShare === "function" && (
              <button
                type="button"
                data-testid="stop-local-screen-share"
                onClick={(e) => {
                  e.stopPropagation()
                  handleToggleScreenShare()
                }}
                aria-label={screenShareCopy.stopSharing || "Dừng chia sẻ"}
                title={screenShareCopy.stopSharing || "Dừng chia sẻ"}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-red-400/30 bg-cath-red-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-cath-red-700 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <MonitorOff size={15} aria-hidden="true" />
                {!isCompactPlaceholder && (
                  <span>{screenShareCopy.stopSharing || "Dừng chia sẻ"}</span>
                )}
              </button>
            )}
          </div>
        </div>
      ) : (
        <video
          autoPlay
          playsInline
          muted
          disablePictureInPicture
          ref={videoRef}
          className="h-full w-full object-contain"
        />
      )}

      {/*
       * Double-stroke prevention: while this machine presents a full display,
       * every local copy hides the in-app canvas. The overlay windows are
       * content-protected, so the captured screen contains neither the native
       * strokes nor a second baked-in copy of the DataChannel vector layer.
       */}
      {!hideLocalPreview && !hideLocalFullDisplayCanvas && !skipAnnotation && (
        <AnnotationCanvas
          containerRef={containerRef}
          videoRef={videoRef}
          items={annotation.items}
          liveStrokes={annotation.liveStrokes}
          draftShape={annotation.draftShape}
          lasers={annotation.lasers}
          readOnly={effectiveReadOnly}
          canAnnotate={annotation.canAnnotate}
          tool={annotationTool}
          color={annotationColor}
          width={annotationWidth}
          onStrokeStart={annotation.beginStroke}
          onStrokePoint={annotation.extendStroke}
          onStrokeEnd={annotation.endStroke}
          onShapeStart={annotation.beginShape}
          onShapePoint={annotation.extendShape}
          onShapeEnd={annotation.endShape}
          onTextCommit={annotation.commitText}
          onLaserMove={annotation.sendLaserMove}
          onErase={annotation.eraseAt}
          onToolChange={setAnnotationTool}
        />
      )}

      {isPresenterDegraded && !isPiP && (
        <div
          role="status"
          aria-live="polite"
          data-testid="presenter-weak-network-badge"
          className="pointer-events-none absolute left-2 top-2 z-20 flex items-center gap-1.5 rounded-full border border-white/15 bg-neutral-950/85 px-2.5 py-1 text-[11px] font-medium text-amber-200"
        >
          <NetworkQualityBadge
            quality={presenterQuality}
            participantName={presenterDisplayName}
          />
          <span>
            {(
              t.rooms?.videoCall?.network?.presenterWeak ||
              "{{name}}'s connection is weak"
            ).replace("{{name}}", presenterDisplayName)}
          </span>
        </div>
      )}

      {desktopOverlay.active && (
        <div
          role="status"
          aria-live="polite"
          className={`pointer-events-none absolute left-2 top-2 z-20 flex items-center gap-1.5 rounded-full border border-white/15 bg-neutral-950/85 px-2.5 py-1 text-[11px] font-semibold text-white ${
            isHovered ? "opacity-100" : "opacity-0"
          }`}
        >
          <MonitorUp size={13} />
          <span>
            {annotationCopy.overlayActive || "Full-screen overlay"} ·{" "}
            {desktopOverlay.mode === "draw"
              ? annotationCopy.overlayDrawMode || "Draw mode"
              : annotationCopy.overlayMouseMode || "Mouse mode"}
          </span>
        </div>
      )}

      {desktopOverlay.error && (
        <div
          role="alert"
          className="pointer-events-none absolute left-2 top-2 z-20 flex items-center gap-1.5 rounded-full bg-amber-500/90 px-2.5 py-1 text-[11px] font-semibold text-neutral-900"
        >
          {annotationCopy.overlayUnavailable ||
            "Could not open the full-screen overlay."}
        </div>
      )}

      {typeof onExpandFocus === "function" && !isPiP && !isFullscreen && (
        <button
          type="button"
          data-testid="screenshare-expand-focus"
          onClick={(e) => {
            e.stopPropagation()
            onExpandFocus()
          }}
          aria-label={expandFocusLabel}
          title={expandFocusLabel}
          className={`pointer-events-auto absolute right-2 top-2 z-20 inline-flex h-10 min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-full border border-white/15 bg-neutral-900/90 text-xs font-medium text-white shadow-sm transition-colors hover:bg-neutral-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
            hasRoomForLabelText ? "px-3" : "w-10 px-0"
          }`}
        >
          <Maximize2 size={15} aria-hidden="true" />
          {hasRoomForLabelText && <span>{expandFocusLabel}</span>}
        </button>
      )}

      {desktopOverlay.suppressed &&
        isPresenter &&
        screenShareSelection?.isFullDisplay === true && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              desktopOverlay.reopen()
            }}
            title={
              annotationCopy.reopenOverlay || "Reopen full-screen annotation"
            }
            className="pointer-events-auto absolute right-2 top-2 z-20 flex items-center gap-1.5 rounded-full border border-white/15 bg-neutral-950/85 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-neutral-900/95"
          >
            <MonitorUp size={13} />
            <span>
              {annotationCopy.reopenOverlay || "Reopen full-screen annotation"}
            </span>
          </button>
        )}

      {/* Control Overlay */}
      <div
        className={`absolute bottom-2 left-2 right-2 z-20 flex items-center justify-between gap-2 pointer-events-none focus-within:opacity-100 ${
          (!isMobile || isFullscreen) &&
          (isHovered || isAdjustingVolume || showVolumePopover)
            ? "opacity-100"
            : "opacity-0"
        }`}
      >
        <div
          className="flex min-w-0 flex-1 items-center gap-2 pointer-events-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className={`flex h-10 min-w-0 max-w-full items-center rounded-full border border-white/15 bg-neutral-950/85 text-white ${
              hasRoomForLabelText ? "gap-2 px-4" : "w-10 justify-center px-0"
            }`}
          >
            <div className="flex flex-shrink-0 items-center gap-1">
              <MonitorUp size={18} />
            </div>
            {hasRoomForLabelText && (
              <div className="min-w-0 truncate font-medium text-sm">
                {labelText}
              </div>
            )}
          </div>

          {isLocal &&
            !isPiP &&
            typeof setScreenShareVideoMode === "function" && (
              <button
                type="button"
                data-testid="screen-share-video-mode-toggle"
                aria-pressed={Boolean(screenShareVideoMode)}
                onClick={(e) => {
                  e.stopPropagation()
                  setScreenShareVideoMode(!screenShareVideoMode)
                }}
                title={
                  screenShareVideoMode
                    ? t.rooms?.videoCall?.screenShareMode?.videoTooltip ||
                      "Video mode (15 fps smooth motion)"
                    : t.rooms?.videoCall?.screenShareMode?.slidesTooltip ||
                      "Slides mode (8 fps crisp text)"
                }
                aria-label={
                  screenShareVideoMode
                    ? t.rooms?.videoCall?.screenShareMode?.videoLabel ||
                      "Video (15 fps)"
                    : t.rooms?.videoCall?.screenShareMode?.slidesLabel ||
                      "Slides (8 fps)"
                }
                className={`inline-flex h-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-full border border-white/15 px-3 text-xs font-medium text-white transition-colors cursor-pointer ${
                  screenShareVideoMode
                    ? "bg-cath-red-600/90 hover:bg-cath-red-700"
                    : "bg-neutral-950/85 hover:bg-neutral-900/95"
                }`}
              >
                {screenShareVideoMode ? (
                  <Film size={15} aria-hidden="true" />
                ) : (
                  <Presentation size={15} aria-hidden="true" />
                )}
                {hasRoomForLabelText && (
                  <span>
                    {screenShareVideoMode
                      ? t.rooms?.videoCall?.screenShareMode?.videoLabel ||
                        "Video (15 fps)"
                      : t.rooms?.videoCall?.screenShareMode?.slidesLabel ||
                        "Slides (8 fps)"}
                  </span>
                )}
              </button>
            )}

          {!isLocal && (
            <div ref={volumeControlRef} className="relative shrink-0">
              {showVolumePopover && (
                <div className="absolute bottom-full left-1/2 mb-2 flex w-10 -translate-x-1/2 flex-col items-center gap-3 rounded-full border border-white/15 bg-neutral-900/95 py-4 text-white">
                  <span className="text-xs font-medium tabular-nums">
                    {Math.round(volume * 100)}%
                  </span>
                  <div className="flex h-24 w-10 items-center justify-center">
                    <div className="w-24 shrink-0 -rotate-90">
                      <Slider
                        min={0}
                        max={1}
                        step={0.01}
                        value={volume}
                        onChange={handleVolumeChange}
                        onPointerDown={() => setIsAdjustingVolume(true)}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-label={isMuted ? "Unmute" : "Mute"}
                    className="shrink-0 hover:text-gray-300"
                  >
                    {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                  </button>
                </div>
              )}

              <div
                className={`flex h-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-neutral-950/85 text-white ${
                  hasRoomForSlider ? "gap-3 px-4" : "w-10 px-0"
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    if (hasRoomForSlider) {
                      handleToggleMute(e)
                    } else {
                      e.stopPropagation()
                      setIsVolumePopoverOpen((prev) => !prev)
                    }
                  }}
                  aria-label={
                    hasRoomForSlider
                      ? isMuted
                        ? "Unmute"
                        : "Mute"
                      : "Volume"
                  }
                  aria-expanded={
                    hasRoomForSlider ? undefined : isVolumePopoverOpen
                  }
                  className={`flex shrink-0 items-center justify-center hover:text-gray-300 ${
                    hasRoomForSlider ? "" : "h-full w-full"
                  }`}
                >
                  {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                </button>
                {hasRoomForSlider && (
                  <>
                    <div className="w-16 md:w-24">
                      <Slider
                        min={0}
                        max={1}
                        step={0.01}
                        value={volume}
                        onChange={handleVolumeChange}
                        onPointerDown={() => setIsAdjustingVolume(true)}
                      />
                    </div>
                    <span className="w-8 shrink-0 text-xs font-medium">
                      {Math.round(volume * 100)}%
                    </span>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        <div
          className="flex shrink-0 items-center gap-2 pointer-events-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {isFullscreen && !isPiP && (
            <FullscreenMediaControls
              mediaControls={mediaControls}
              variant="overlay"
            />
          )}

          {canShowAnnotationButton && (
            <button
              type="button"
              onClick={toggleAnnotation}
              aria-pressed={isAnnotating}
              title={annotationCopy.button || "Chú thích"}
              className={`pointer-events-auto flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-white/15 text-sm font-medium text-white ${
                hasRoomForSlider ? "px-4" : "w-10 px-0"
              } ${
                isAnnotating
                  ? "bg-cath-red-700 hover:bg-cath-red-800"
                  : "bg-neutral-950/85 hover:bg-neutral-900/95"
              }`}
            >
              <Pencil size={18} />
              {hasRoomForSlider && (
                <span>{annotationCopy.button || "Chú thích"}</span>
              )}
            </button>
          )}

          {isLocal && showLocalPreview && !isPiP && (
            <button
              type="button"
              data-testid="toggle-local-screen-preview"
              onClick={handleToggleLocalPreview}
              aria-pressed={showLocalPreview}
              aria-label={screenShareCopy.hidePreview || "Ẩn xem trước"}
              title={screenShareCopy.hidePreview || "Ẩn xem trước"}
              className={`inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full border border-white/15 bg-neutral-950/85 text-xs font-medium text-white transition-colors hover:bg-neutral-900/95 cursor-pointer ${
                hasRoomForSlider ? "px-3" : "w-10 px-0"
              }`}
            >
              <EyeOff size={15} aria-hidden="true" />
              {hasRoomForSlider && (
                <span>{screenShareCopy.hidePreview || "Ẩn xem trước"}</span>
              )}
            </button>
          )}

          {!isPiP && !hideLocalPreview && (
            <button
              type="button"
              onClick={toggleFullscreen}
              className="shrink-0 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-neutral-950/85 text-white hover:bg-neutral-900/95 pointer-events-auto"
              aria-label={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
              title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
            >
              {isFullscreen ? <Minimize /> : <Maximize />}
            </button>
          )}
        </div>
      </div>

      {isAnnotating && !effectiveReadOnly && !hideLocalFullDisplayCanvas && (
        <AnnotationToolbar
          tool={annotationTool}
          color={annotationColor}
          width={annotationWidth}
          canModerate={annotation.canModerateAnnotation}
          presenterLocked={annotation.presenterLocked}
          canToggleLock={annotation.canTogglePresenterLock}
          disabled={!annotation.canAnnotate}
          onTogglePresenterLock={() =>
            annotation.setPresenterLock(!annotation.presenterLocked)
          }
          onToolChange={setAnnotationTool}
          onColorChange={setAnnotationColor}
          onWidthChange={setAnnotationWidth}
          onUndo={annotation.undo}
          onRedo={annotation.redo}
          onClear={annotation.clearScope}
          onExit={exitAnnotation}
        />
      )}
    </div>
  )
}

export default React.memo(ScreenShareTile)
