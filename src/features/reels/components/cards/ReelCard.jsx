import React, { useEffect, useLayoutEffect, useState, useRef, useCallback } from "react"
import { Heart, Eye, Volume2, VolumeX } from "lucide-react"
import Avatar from "@/shared/components/ui/Avatar"
import Badge from "@/shared/components/ui/indicators/Badge"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import { formatCompactNumber } from "../../utils/formatters"
import colors from "@/shared/utils/colors"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"

/**
 * Single reel card in the Pinterest masonry grid - V2 Design
 *
 * Behavior:
 * - Hover → video auto-plays (muted by default) over the thumbnail
 * - Leave → video pauses, resets, and thumbnail returns
 *
 * Aspect Ratio Contract:
 * - Never forces 3:4, 9:16, or any fixed ratio on thumbnails or videos.
 * - Thumbnail <img> renders at width: 100%, height: auto so card height naturally
 *   follows 9:16 vertical, 16:9 horizontal, 1:1 square, or any source proportion.
 * - Fallback <video> (when thumbnail is missing/broken) sizes strictly to its
 *   intrinsic videoWidth / videoHeight without cropping or stretching.
 */
const ReelCardV2 = React.memo(function ReelCardV2({
  reel,
  onSelect,
  onAspectRatioDetected,
}) {
  const { language } = useLanguage()
  const { formatTimeAgo } = useTimezone()
  const videoRef = useRef(null)
  const capturedVideoElRef = useRef(null)
  const isMountedRef = useRef(true)
  const isHoveredRef = useRef(false)
  const playRequestIdRef = useRef(0)
  const hoverIntentRef = useRef(null)

  const [activePreviewUrl, setActivePreviewUrl] = useState("")
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(true)
  const [thumbnailErrorUrl, setThumbnailErrorUrl] = useState("")
  const [fallbackAspect, setFallbackAspect] = useState(null)

  const hasVideo = Boolean(reel.videoUrl)
  const showVideo = Boolean(hasVideo && activePreviewUrl === reel.videoUrl)
  const thumbError = Boolean(
    reel.thumbnailUrl && thumbnailErrorUrl === reel.thumbnailUrl,
  )

  const configuredAspectRatio =
    reel.aspectRatio ||
    (reel.videoWidth > 0 && reel.videoHeight > 0
      ? `${reel.videoWidth} / ${reel.videoHeight}`
      : null)

  const resolvedFallbackAspectRatio =
    fallbackAspect?.videoUrl === reel.videoUrl
      ? fallbackAspect.ratio
      : configuredAspectRatio

  const handleThumbnailLoad = useCallback(
    (event) => {
      const { naturalWidth, naturalHeight } = event.currentTarget
      if (naturalWidth > 0 && naturalHeight > 0 && onAspectRatioDetected) {
        onAspectRatioDetected(reel.id, naturalHeight / naturalWidth)
      }
    },
    [onAspectRatioDetected, reel.id],
  )

  const handleFallbackVideoMetadata = useCallback(
    (event) => {
      const { videoWidth, videoHeight } = event.currentTarget
      if (videoWidth > 0 && videoHeight > 0) {
        setFallbackAspect({
          videoUrl: reel.videoUrl,
          ratio: `${videoWidth} / ${videoHeight}`,
        })
        if (onAspectRatioDetected) {
          onAspectRatioDetected(reel.id, videoHeight / videoWidth)
        }
      }
    },
    [onAspectRatioDetected, reel.id, reel.videoUrl],
  )

  const stopPreview = useCallback((resetState = true) => {
    isHoveredRef.current = false
    playRequestIdRef.current += 1

    if (hoverIntentRef.current) {
      clearTimeout(hoverIntentRef.current)
      hoverIntentRef.current = null
    }

    const el = videoRef.current || capturedVideoElRef.current
    if (el) {
      try {
        el.pause()
        if (el.readyState > 0) {
          el.currentTime = 0
        }
      } catch {
        // Ignore media reset errors
      }
    }
    if (resetState) {
      setActivePreviewUrl("")
      setIsPlaying(false)
    }
  }, [])

  const handleCardClick = useCallback(() => {
    stopPreview(true)
    onSelect(reel)
  }, [onSelect, reel, stopPreview])

  useLayoutEffect(() => {
    isMountedRef.current = true
    if (videoRef.current) {
      capturedVideoElRef.current = videoRef.current
    }
  })

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isMuted
    }
  }, [isMuted])

  // Pause previous video source in cleanup if the card's videoUrl ever changes
  useEffect(() => {
    return () => {
      stopPreview(false)
    }
  }, [reel.videoUrl, stopPreview])

  // Pause & mute synchronously on cleanup (keeping `src` intact during StrictMode's
  // simulated remount), and fully unload the media decoder on real unmount.
  useLayoutEffect(() => {
    isMountedRef.current = true
    const initialVideoEl = videoRef.current
    if (initialVideoEl) {
      capturedVideoElRef.current = initialVideoEl
    }

    return () => {
      isMountedRef.current = false
      isHoveredRef.current = false
      playRequestIdRef.current += 1

      if (hoverIntentRef.current) {
        clearTimeout(hoverIntentRef.current)
        hoverIntentRef.current = null
      }

      const el = capturedVideoElRef.current || initialVideoEl
      if (!el) return
      try {
        el.muted = true
        el.pause()
      } catch {
        // Ignore media teardown errors
      }
      queueMicrotask(() => {
        if (!isMountedRef.current) {
          try {
            el.muted = true
            el.volume = 0
            el.pause()
            el.removeAttribute("src")
            el.srcObject = null
            el.load()
          } catch {
            // Ignore detached media teardown errors
          }
        }
      })
    }
  }, [])

  const handleMouseEnter = useCallback(() => {
    if (!hasVideo) return

    isHoveredRef.current = true
    if (hoverIntentRef.current) {
      clearTimeout(hoverIntentRef.current)
    }

    hoverIntentRef.current = setTimeout(() => {
      hoverIntentRef.current = null
      if (!isMountedRef.current || !isHoveredRef.current) return

      const el = videoRef.current
      if (!el) return
      capturedVideoElRef.current = el

      // Ensure source and mute properties are intact before playback
      if (!el.getAttribute("src") && reel.videoUrl) {
        el.src = reel.videoUrl
      }
      el.muted = isMuted

      if (el.readyState > 0) {
        try {
          el.currentTime = 0
        } catch {
          // Ignore seek reset before data is buffered
        }
      }

      const requestId = ++playRequestIdRef.current

      const startPlayback = () =>
        Promise.resolve(el.play()).catch((err) => {
          // If browser blocks unmuted hover autoplay, fall back to muted playback
          if (!el.muted && err?.name === "NotAllowedError") {
            el.muted = true
            if (isMountedRef.current) {
              setIsMuted(true)
            }
            return Promise.resolve(el.play())
          }
          throw err
        })

      startPlayback()
        .then(() => {
          if (
            !isMountedRef.current ||
            !isHoveredRef.current ||
            requestId !== playRequestIdRef.current
          ) {
            el.pause()
            return
          }
          setActivePreviewUrl(reel.videoUrl)
          setIsPlaying(true)
        })
        .catch(() => {
          if (isMountedRef.current && requestId === playRequestIdRef.current) {
            setActivePreviewUrl("")
            setIsPlaying(false)
          }
        })
    }, 200)
  }, [hasVideo, isMuted, reel.videoUrl])

  const handleMouseLeave = useCallback(() => {
    stopPreview(true)
  }, [stopPreview])

  const handleToggleMute = useCallback((e) => {
    e.stopPropagation()
    const el = videoRef.current
    if (!el) return
    el.muted = !el.muted
    setIsMuted(el.muted)
  }, [])

  return (
    <div
      className="w-full flex flex-col gap-2 cursor-pointer group"
      onClick={handleCardClick}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Media Container — height driven naturally by intrinsic media aspect ratio */}
      <div className="relative w-full rounded-xl overflow-hidden bg-gray-100 dark:bg-[#1A1A1A] shadow-sm transition-transform duration-300 isolate">
        {/* Thumbnail */}
        {reel.thumbnailUrl && !thumbError ? (
          <img
            src={reel.thumbnailUrl}
            alt={reel.title}
            style={
              configuredAspectRatio
                ? { aspectRatio: configuredAspectRatio }
                : undefined
            }
            className="w-full h-auto block rounded-xl transition-transform duration-500"
            loading="lazy"
            onLoad={handleThumbnailLoad}
            onError={() => setThumbnailErrorUrl(reel.thumbnailUrl)}
          />
        ) : hasVideo ? (
          <div
            className={`w-full flex items-center justify-center overflow-hidden ${
              resolvedFallbackAspectRatio ? "" : "min-h-[140px]"
            }`}
            style={{
              ...(resolvedFallbackAspectRatio
                ? { aspectRatio: resolvedFallbackAspectRatio }
                : {}),
              background: `linear-gradient(135deg, ${colors.primaryRed}, #1A1A1A)`,
            }}
          >
            <video
              src={`${reel.videoUrl}#t=0.1`}
              muted
              playsInline
              preload="metadata"
              onLoadedMetadata={handleFallbackVideoMetadata}
              className="w-full h-auto block object-contain rounded-xl"
            />
          </div>
        ) : (
          <div
            className="w-full min-h-[180px] flex items-center justify-center text-white text-3xl font-bold"
            style={{ background: colors.primaryRed }}
          >
            {(reel.title || "R").charAt(0)}
          </div>
        )}

        {/* Video hover overlay (object-contain prevents unintended cropping if custom cover ratio differs) */}
        {hasVideo && (
          <video
            ref={videoRef}
            src={reel.videoUrl}
            muted={isMuted}
            loop
            playsInline
            preload="none"
            className="absolute inset-0 w-full h-full object-contain bg-black rounded-xl z-10 pointer-events-none transition-opacity duration-300"
            style={{ opacity: showVideo ? 1 : 0 }}
          />
        )}

        {/* Mute toggle — only while video is visible and playing */}
        {showVideo && isPlaying && (
          <IconButton
            variant="overlay"
            onClick={handleToggleMute}
            aria-label={isMuted ? "Unmute" : "Mute"}
            title={isMuted ? "Unmute" : "Mute"}
            className="absolute bottom-1 right-1 z-40"
          >
            {isMuted ? <VolumeX /> : <Volume2 />}
          </IconButton>
        )}

        {/* Stats Overlay (Stacked Bottom-Left) */}
        <div className="absolute bottom-2 left-2 z-20 flex flex-col gap-2 text-white text-sm font-medium drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)] pointer-events-none select-none">
          <span className="flex items-center gap-2">
            <Eye size={20} className="shrink-0" />
            <span>{formatCompactNumber(reel.views, language)}</span>
          </span>
          <span className="flex items-center gap-2">
            <Heart size={20} className="shrink-0" />
            <span>{formatCompactNumber(reel.likes, language)}</span>
          </span>
        </div>
      </div>

      {/* Content Container */}
      <div className="flex flex-col">
        {/* Title */}
        <h3 className="text-base font-bold dark:text-white mb-2 line-clamp-2">
          {reel.title}
        </h3>

        {/* Tags */}
        {reel.tags && reel.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2">
            {reel.tags.slice(0, 3).map((tag, idx) => (
              <Badge key={idx} color="amber">
                {tag.startsWith("#") ? tag : `#${tag}`}
              </Badge>
            ))}
          </div>
        )}

        {/* Footer (Author) */}
        <div className="flex items-center gap-4 min-w-0">
          <Avatar
            size={40}
            src={reel.author.avatarUrl}
            name={reel.author.name}
            alt={reel.author.name}
            accountId={reel.author.id || reel.author.accountId}
          />

          <div className="flex flex-col min-w-0">
            <span className="text-base dark:text-white truncate flex items-center gap-1">
              <span className="truncate">{reel.author.name}</span>
              {reel.author.verified && (
                <svg
                  className="w-3.5 h-3.5 text-blue-500 shrink-0"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
                </svg>
              )}
            </span>

            <span className="text-sm text-secondary dark:text-neutral-400 truncate">
              {reel.createdAt ? formatTimeAgo(reel.createdAt) : ""}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
})

export default ReelCardV2
