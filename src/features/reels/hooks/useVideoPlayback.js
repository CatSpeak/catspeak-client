import { useState, useCallback, useEffect, useLayoutEffect, useRef } from "react"

function hardUnloadMediaElement(el) {
  if (!el) return
  if (el._unmuteCleanup) {
    el._unmuteCleanup()
    el._unmuteCleanup = null
  }
  try {
    el.muted = true
    el.volume = 0
    el.pause()
    if (el.hasAttribute("src") || el.srcObject) {
      el.removeAttribute("src")
      el.srcObject = null
      el.load()
    }
  } catch {
    // Ignore teardown errors on detached media elements
  }
}

export const useVideoPlayback = ({
  reel,
  isActive,
  sharedMuted,
  setSharedMuted,
  sharedVolume,
  setSharedVolume,
  hasUserInteracted,
}) => {
  const videoRef = useRef(null)
  const capturedVideoElRef = useRef(null)
  const isMountedRef = useRef(true)
  const isActiveRef = useRef(isActive)
  const progressRef = useRef(null)
  const containerRef = useRef(null)
  const resetTimerRef = useRef(null)
  const seekCleanupRef = useRef(null)

  const [isPlaying, setIsPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [isSeeking, setIsSeeking] = useState(false)
  const [isPlaybackMuted, setIsPlaybackMuted] = useState(sharedMuted)

  const hasVideo = Boolean(reel?.videoUrl)
  const preferredMuted = sharedMuted || sharedVolume === 0
  const isEffectivelyMuted = preferredMuted || isPlaybackMuted

  const preferredMutedRef = useRef(preferredMuted)
  const sharedVolumeRef = useRef(sharedVolume)
  useLayoutEffect(() => {
    isActiveRef.current = isActive
    preferredMutedRef.current = preferredMuted
    sharedVolumeRef.current = sharedVolume
    if (videoRef.current) {
      capturedVideoElRef.current = videoRef.current
    }
  })

  /* ── Auto-play / pause based on active state ────── */
  useEffect(() => {
    const video = videoRef.current
    if (!video) return undefined
    capturedVideoElRef.current = video

    let cancelled = false

    if (isActive) {
      if (video._unmuteCleanup) {
        video._unmuteCleanup()
        video._unmuteCleanup = null
      }

      // Restore src if element was previously unloaded while keeping StrictMode intact
      if (!video.getAttribute("src") && reel?.videoUrl) {
        video.src = reel.videoUrl
      }

      const currentPreferredMuted = preferredMutedRef.current
      const userHasInteracted = hasUserInteracted?.current === true
      const shouldStartMuted = !userHasInteracted && !currentPreferredMuted
      video.volume = sharedVolumeRef.current
      video.muted = shouldStartMuted || currentPreferredMuted

      const attemptPlay = (muted) => {
        if (cancelled || !isMountedRef.current || !isActiveRef.current) return
        video.muted = muted
        setIsPlaybackMuted(muted)

        const playPromise = video.play()
        if (playPromise !== undefined) {
          playPromise
            .then(() => {
              if (
                cancelled ||
                !isMountedRef.current ||
                !isActiveRef.current ||
                !video.isConnected
              ) {
                video.muted = true
                video.pause()
                if (!isMountedRef.current || !video.isConnected) {
                  hardUnloadMediaElement(video)
                }
                return
              }
              setIsPlaying(true)
            })
            .catch(() => {
              if (!cancelled && isMountedRef.current) {
                setIsPlaying(false)
              }
            })
        }
      }

      if (shouldStartMuted) {
        attemptPlay(true)

        const unmuteOnInteraction = (event) => {
          if (
            cancelled ||
            !isMountedRef.current ||
            !isActiveRef.current ||
            !video.isConnected
          ) {
            return
          }
          const target = event?.target
          if (
            target instanceof Element &&
            target.closest(
              'a[href], nav, [data-reel-close="true"], [aria-label="Close"], [aria-label="Back"]',
            )
          ) {
            return
          }
          if (!preferredMutedRef.current) {
            video.muted = false
            setIsPlaybackMuted(false)
          }
        }
        window.addEventListener("pointerdown", unmuteOnInteraction, { once: true })
        video._unmuteCleanup = () =>
          window.removeEventListener("pointerdown", unmuteOnInteraction)
      } else {
        attemptPlay(currentPreferredMuted)
      }
    } else {
      if (video._unmuteCleanup) {
        video._unmuteCleanup()
        video._unmuteCleanup = null
      }

      video.pause()

      resetTimerRef.current = window.setTimeout(() => {
        if (cancelled || !isMountedRef.current) return
        const currentVideo = videoRef.current
        if (currentVideo?.readyState > 0) {
          currentVideo.currentTime = 0
        }
        setIsPlaying(false)
        setProgress(0)
        resetTimerRef.current = null
      }, 250)
    }

    return () => {
      cancelled = true
      if (resetTimerRef.current) {
        window.clearTimeout(resetTimerRef.current)
        resetTimerRef.current = null
      }
      if (video._unmuteCleanup) {
        video._unmuteCleanup()
        video._unmuteCleanup = null
      }
      // Critical: always pause when deactivating OR unmounting while active
      try {
        video.pause()
      } catch {
        // Ignore pause errors on detached media element
      }
    }
  }, [isActive, reel?.videoUrl, hasVideo, hasUserInteracted])

  /* ── Hard media teardown on real unmount (StrictMode-safe) ── */
  useLayoutEffect(() => {
    isMountedRef.current = true
    const initialVideoEl = videoRef.current
    if (initialVideoEl) {
      capturedVideoElRef.current = initialVideoEl
    }

    return () => {
      isMountedRef.current = false
      if (seekCleanupRef.current) {
        seekCleanupRef.current()
        seekCleanupRef.current = null
      }
      const el = capturedVideoElRef.current || initialVideoEl
      if (!el) return
      if (el._unmuteCleanup) {
        el._unmuteCleanup()
        el._unmuteCleanup = null
      }
      // 1. Synchronously mute and pause immediately before paint (safe for StrictMode remount)
      try {
        el.muted = true
        el.pause()
      } catch {
        // Ignore teardown errors
      }
      // 2. Right after React finishes its commit phase:
      // - Under <React.StrictMode> dev double-invoke, setup runs synchronously again so
      //   isMountedRef.current is already `true` -> `src` stays untouched!
      // - On a REAL unmount (exiting Reel), isMountedRef.current stays `false` -> strip `src`
      //   and call `el.load()` to destroy Chromium's C++ audio pipeline & HTTP stream completely!
      queueMicrotask(() => {
        if (!isMountedRef.current) {
          hardUnloadMediaElement(el)
        }
      })
    }
  }, [])

  /* ── Sync shared volume and mute preferences ────── */
  useEffect(() => {
    const video = videoRef.current
    if (!video || !isMountedRef.current) return

    video.volume = sharedVolume

    if (preferredMuted) {
      video.muted = true
    } else if (!isPlaybackMuted) {
      video.muted = false
    }
  }, [isPlaybackMuted, preferredMuted, sharedVolume])

  /* ── Playback control ───────────────────────────── */
  const handlePlayPause = useCallback(() => {
    const el = videoRef.current
    if (!el || !isMountedRef.current) return
    if (el.paused) {
      el.play()
        .then(() => {
          if (!isMountedRef.current || !isActiveRef.current || !el.isConnected) {
            el.muted = true
            el.pause()
            if (!isMountedRef.current || !el.isConnected) {
              hardUnloadMediaElement(el)
            }
            return
          }
          setIsPlaying(true)
        })
        .catch(() => {})
    } else {
      el.pause()
      setIsPlaying(false)
    }
  }, [])

  const handleToggleMute = useCallback(
    (e) => {
      e?.stopPropagation()
      const video = videoRef.current
      if (!isMountedRef.current) return

      if (isEffectivelyMuted) {
        const nextVolume = sharedVolume === 0 ? 1 : sharedVolume
        setSharedVolume(nextVolume)
        setSharedMuted(false)
        setIsPlaybackMuted(false)

        if (video) {
          video.volume = nextVolume
          video.muted = false

          if (video.paused) {
            video
              .play()
              .then(() => {
                if (
                  !isMountedRef.current ||
                  !isActiveRef.current ||
                  !video.isConnected
                ) {
                  video.muted = true
                  video.pause()
                  if (!isMountedRef.current || !video.isConnected) {
                    hardUnloadMediaElement(video)
                  }
                  return
                }
                setIsPlaying(true)
              })
              .catch(() => {
                if (!isMountedRef.current) return
                video.muted = true
                setIsPlaybackMuted(true)
                setIsPlaying(false)
              })
          }
        }
      } else {
        if (video) {
          video.muted = true
        }
        setIsPlaybackMuted(true)
        setSharedMuted(true)
      }
    },
    [isEffectivelyMuted, sharedVolume, setSharedMuted, setSharedVolume],
  )

  const handleVolumeChange = useCallback(
    (e) => {
      const newVol = parseFloat(e.target.value)
      const video = videoRef.current

      setSharedVolume(newVol)

      if (video) {
        video.volume = newVol
      }

      if (newVol > 0) {
        if (video) {
          video.muted = false
        }
        setIsPlaybackMuted(false)
        setSharedMuted(false)
      } else {
        if (video) {
          video.muted = true
        }
        setIsPlaybackMuted(true)
        setSharedMuted(true)
      }
    },
    [setSharedMuted, setSharedVolume],
  )

  /* ── Progress bar ───────────────────────────────── */
  const handleTimeUpdate = useCallback(() => {
    if (isSeeking) return
    const el = videoRef.current
    if (!el || !el.duration) return
    setProgress((el.currentTime / el.duration) * 100)
    setCurrentTime(el.currentTime)
    setDuration(el.duration)
  }, [isSeeking])

  const handleProgressClick = useCallback((e) => {
    const el = videoRef.current
    const bar = progressRef.current
    if (!el || !bar || !el.duration) return

    const rect = bar.getBoundingClientRect()
    const clientX =
      e.clientX ?? (e.touches && e.touches.length > 0 ? e.touches[0].clientX : 0)
    const percent = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    el.currentTime = percent * el.duration
    setProgress(percent * 100)
  }, [])

  const handleProgressMouseDown = useCallback(
    (e) => {
      setIsSeeking(true)
      handleProgressClick(e)

      const handlePointerMove = (ev) => handleProgressClick(ev)
      const cleanupSeekListeners = () => {
        window.removeEventListener("pointermove", handlePointerMove)
        window.removeEventListener("pointerup", handlePointerUp)
        window.removeEventListener("pointercancel", handlePointerUp)
        window.removeEventListener("touchmove", handlePointerMove)
        window.removeEventListener("touchend", handlePointerUp)
        seekCleanupRef.current = null
      }
      const handlePointerUp = () => {
        setIsSeeking(false)
        cleanupSeekListeners()
      }

      seekCleanupRef.current = cleanupSeekListeners
      window.addEventListener("pointermove", handlePointerMove)
      window.addEventListener("pointerup", handlePointerUp)
      window.addEventListener("pointercancel", handlePointerUp)
      window.addEventListener("touchmove", handlePointerMove, { passive: true })
      window.addEventListener("touchend", handlePointerUp)
    },
    [handleProgressClick],
  )

  return {
    videoRef,
    progressRef,
    containerRef,
    isPlaying,
    setIsPlaying,
    progress,
    currentTime,
    duration,
    isSeeking,
    isPlaybackMuted,
    hasVideo,
    isEffectivelyMuted,
    handlePlayPause,
    handleToggleMute,
    handleVolumeChange,
    handleTimeUpdate,
    handleProgressClick,
    handleProgressMouseDown,
  }
}
