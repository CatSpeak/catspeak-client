import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  VideoOff,
  Volume2,
  VolumeX,
  X,
} from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"
import { useAuthenticatedMediaUrl } from "@/shared/utils/authenticatedMedia"

const formatTime = (seconds) => {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00"
  const total = Math.floor(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = String(m).padStart(2, "0")
  const ss = String(s).padStart(2, "0")
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2]

const IntroVideoModal = ({ open, onClose, url, t }) => {
  const videoRef = useRef(null)
  const containerRef = useRef(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [volume, setVolume] = useState(1)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [needsManualPlay, setNeedsManualPlay] = useState(false)
  const [wasOpen, setWasOpen] = useState(open)
  const [failedKey, setFailedKey] = useState(null)
  const [retryNonce, setRetryNonce] = useState(0)

  const safeUrl = useMemo(() => getSafeMediaUrl(url), [url])
  const {
    url: resolvedUrl,
    isLoading: isMediaLoading,
    error: mediaAuthError,
  } = useAuthenticatedMediaUrl(open ? safeUrl : null)

  const activeKey = `${safeUrl || ""}:${retryNonce}`
  const hasPlaybackError = Boolean(safeUrl && failedKey === activeKey)
  const hasError = !safeUrl || Boolean(mediaAuthError) || hasPlaybackError

  // Reset the autoplay-failure flag as soon as the modal is reopened.
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setNeedsManualPlay(false)
  }

  const supportsPiP =
    typeof document !== "undefined" && Boolean(document.pictureInPictureEnabled)

  useEffect(() => {
    if (!open || !resolvedUrl || hasError) return

    const video = videoRef.current
    if (!video) return

    video.currentTime = 0
    video.playbackRate = 1
    const playPromise = video.play()
    if (playPromise?.catch) {
      playPromise.catch(() => setNeedsManualPlay(true))
    }
  }, [open, resolvedUrl, hasError])

  // Media-only teardown: safe to call from effect cleanup (no React state writes).
  const stopMedia = useCallback(() => {
    const video = videoRef.current
    if (video) {
      video.pause()
      video.currentTime = 0
      if (document.pictureInPictureElement === video) {
        document.exitPictureInPicture?.().catch(() => {})
      }
    }
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {})
    }
  }, [])

  const stopEverything = () => {
    stopMedia()
    setIsPlaying(false)
    setCurrentTime(0)
    setNeedsManualPlay(false)
    setSpeed(1)
  }

  // Closing (or unmounting) must stop playback, PiP and fullscreen without
  // waiting for the video element to be removed from the DOM.
  useEffect(() => {
    if (!open) {
      stopMedia()
      return undefined
    }
    return () => stopMedia()
  }, [open, stopMedia])

  const handleClose = () => {
    stopEverything()
    onClose?.()
  }

  useEffect(() => {
    if (!open) return undefined

    const handleKey = (event) => {
      if (event.key !== "Escape") return
      if (document.fullscreenElement) {
        event.stopImmediatePropagation()
        event.preventDefault()
        document.exitFullscreen?.().catch(() => {})
      }
    }

    document.addEventListener("keydown", handleKey, true)
    return () => document.removeEventListener("keydown", handleKey, true)
  }, [open])

  useEffect(() => {
    const onFullscreenChange = () =>
      setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener("fullscreenchange", onFullscreenChange)
    return () =>
      document.removeEventListener("fullscreenchange", onFullscreenChange)
  }, [])

  const togglePlay = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) video.play().catch(() => setNeedsManualPlay(true))
    else video.pause()
  }

  const toggleMute = () => {
    const video = videoRef.current
    if (!video) return
    video.muted = !video.muted
    setIsMuted(video.muted)
  }

  const toggleFullscreen = async () => {
    if (!containerRef.current) return
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await containerRef.current.requestFullscreen()
    } catch {
      /* Browser may reject fullscreen without user gesture context. */
    }
  }

  const togglePiP = async () => {
    const video = videoRef.current
    if (!video || !supportsPiP) return
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture()
      else await video.requestPictureInPicture()
    } catch {
      /* PiP can be blocked by browser policy. */
    }
  }

  const handleSpeed = (event) => {
    const nextSpeed = Number(event.target.value)
    setSpeed(nextSpeed)
    if (videoRef.current) videoRef.current.playbackRate = nextSpeed
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      ariaLabel={t?.profile?.teacherProfile?.introVideo || "Video giới thiệu"}
      showCloseButton={false}
      className="!max-w-5xl h-auto max-h-[90vh] !bg-transparent !p-0 !shadow-none"
      bodyClassName="!p-0 !overflow-visible"
      fullScreenOnMobile={false}
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={handleClose}
            aria-label={t?.profile?.teacherProfile?.close || "Đóng"}
            className="rounded-full bg-black/60 p-2 text-white transition hover:bg-black/80"
          >
            <X size={18} />
          </button>
        </div>

        <div
          ref={containerRef}
          className="relative overflow-hidden rounded-2xl bg-black shadow-2xl"
        >
          {isMediaLoading ? (
            <div
              role="status"
              className="flex min-h-[260px] flex-col items-center justify-center gap-2 bg-black text-white"
            >
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/80 border-t-transparent" />
            </div>
          ) : hasError || !resolvedUrl ? (
            <div
              role="alert"
              className="flex min-h-[260px] flex-col items-center justify-center gap-3 bg-black/90 p-6 text-center text-white"
            >
              <VideoOff size={32} />
              <p className="text-sm font-semibold">
                {t?.profile?.teacherProfile?.videoError || "Không thể phát video"}
              </p>
              {safeUrl && !mediaAuthError && (
                <button
                  type="button"
                  onClick={() => {
                    setFailedKey(null)
                    setRetryNonce((prev) => prev + 1)
                  }}
                  className="rounded-lg border border-white/40 px-3.5 py-1.5 text-xs font-bold hover:bg-white/10 cursor-pointer"
                >
                  {t?.profile?.teacherProfile?.retry || "Thử lại"}
                </button>
              )}
            </div>
          ) : (
            <>
              <video
                key={activeKey}
                ref={videoRef}
                src={resolvedUrl}
                className="h-auto max-h-[80vh] w-full bg-black object-contain"
                playsInline
                onError={() => setFailedKey(activeKey)}
                onClick={togglePlay}
                onPlay={() => {
                  setIsPlaying(true)
                  setNeedsManualPlay(false)
                }}
                onPause={() => setIsPlaying(false)}
                onTimeUpdate={(event) => setCurrentTime(event.target.currentTime)}
                onLoadedMetadata={(event) => setDuration(event.target.duration)}
                onVolumeChange={(event) => {
                  setIsMuted(event.target.muted)
                  setVolume(event.target.volume)
                }}
              />

              {needsManualPlay && !isPlaying && (
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={t?.profile?.teacherProfile?.play || "Phát"}
                  className="absolute inset-0 m-auto flex h-16 w-16 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-xl transition hover:scale-105"
                >
                  <Play size={28} className="ml-1" />
                </button>
              )}

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-3 pb-3 pt-8">
                <input
                  type="range"
                  min={0}
                  max={duration || 0}
                  step={0.1}
                  value={currentTime}
                  onChange={(event) => {
                    const next = Number(event.target.value)
                    setCurrentTime(next)
                    if (videoRef.current) videoRef.current.currentTime = next
                  }}
                  aria-label={t?.profile?.teacherProfile?.seek || "Tua video"}
                  className="w-full accent-[#FF6B6B]"
                />
                <div className="mt-1 flex flex-wrap items-center gap-2 text-white">
                  <button type="button" onClick={togglePlay} aria-label="Play/Pause">
                    {isPlaying ? <Pause size={18} /> : <Play size={18} />}
                  </button>
                  <button type="button" onClick={toggleMute} aria-label="Mute">
                    {isMuted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={isMuted ? 0 : volume}
                    onChange={(event) => {
                      const next = Number(event.target.value)
                      if (!videoRef.current) return
                      videoRef.current.muted = next === 0
                      videoRef.current.volume = next
                      setVolume(next)
                    }}
                    aria-label={t?.profile?.teacherProfile?.volume || "Âm lượng"}
                    className="w-20 accent-[#FF6B6B]"
                  />
                  <span className="text-[11px] font-semibold tabular-nums text-white/90">
                    {formatTime(currentTime)} / -{formatTime(Math.max(0, duration - currentTime))}
                  </span>

                  <div className="ml-auto flex items-center gap-2">
                    <select
                      value={speed}
                      onChange={handleSpeed}
                      aria-label={t?.profile?.teacherProfile?.speed || "Tốc độ phát"}
                      className="rounded-md bg-white/15 px-1.5 py-1 text-[11px] font-semibold text-white outline-none"
                    >
                      {SPEEDS.map((item) => (
                        <option key={item} value={item} className="text-slate-900">
                          {item}x
                        </option>
                      ))}
                    </select>

                    {supportsPiP && (
                      <button type="button" onClick={togglePiP} aria-label="Picture in Picture">
                        <PictureInPicture2 size={18} />
                      </button>
                    )}

                    <button type="button" onClick={toggleFullscreen} aria-label="Fullscreen">
                      {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}

export default IntroVideoModal
