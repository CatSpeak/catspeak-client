import React, { useState, useEffect } from "react"
import { LoadingSpinner } from "@/shared/components/ui/indicators"
import ProgressBar from "@/shared/components/ui/ProgressBar"
import { useLanguage } from "@/shared/context/LanguageContext"

// Preserve active indicator state across consecutive full-screen loading stages
// (LazyRoute -> AuthGuard -> RoomLauncherGate -> VideoCallProvider) so
// handoffs stay rock-solid instead of flashing blank for 200ms between mounts.
let activeLoaderCount = 0
let lastIndicatorHiddenAt = 0
const HANDOFF_GRACE_MS = 300

const shouldShowImmediately = (immediate) => {
  if (immediate) return true
  if (activeLoaderCount > 0) return true
  if (
    lastIndicatorHiddenAt > 0 &&
    Date.now() - lastIndicatorHiddenAt <= HANDOFF_GRACE_MS
  ) {
    return true
  }
  return false
}

/**
 * Full-screen loading overlay shown while the video call session is being prepared.
 *
 * Adheres to CatSpeak Wait Time Guidelines:
 * - Instant (< 200ms): No indicator (debounced to avoid jarring visual flashes on quick transitions)
 * - Short (200ms - 5s): Loading indicator (smooth 40x40 circular loader)
 * - Long (> 5s): Progress indicator (determinate progress track with reassuring status)
 */
const VideoCallLoading = ({ message, immediate = false }) => {
  const { t } = useLanguage()
  const resolvedMessage =
    message ?? t?.rooms?.waitingScreen?.loadingRoom ?? "Loading room..."
  const [showIndicator, setShowIndicator] = useState(() =>
    shouldShowImmediately(immediate),
  )
  const [isLongWait, setIsLongWait] = useState(false)
  const [progress, setProgress] = useState(25)

  useEffect(() => {
    activeLoaderCount += 1
    return () => {
      activeLoaderCount = Math.max(0, activeLoaderCount - 1)
    }
  }, [])

  useEffect(() => {
    if (!showIndicator) return undefined
    lastIndicatorHiddenAt = Date.now()
    return () => {
      lastIndicatorHiddenAt = Date.now()
    }
  }, [showIndicator])

  useEffect(() => {
    // Instant threshold (< 200ms): suppress indicator
    const instantTimer = showIndicator
      ? null
      : setTimeout(() => {
          setShowIndicator(true)
        }, 200)

    // Long threshold (> 5s): escalate to progress indicator
    const longTimer = setTimeout(() => {
      setIsLongWait(true)
    }, 5000)

    return () => {
      if (instantTimer) clearTimeout(instantTimer)
      clearTimeout(longTimer)
    }
  }, [showIndicator])

  // In long wait (> 5s), simulate visual progress feedback
  useEffect(() => {
    if (!isLongWait) return
    const interval = setInterval(() => {
      setProgress((prev) => (prev < 90 ? prev + (90 - prev) * 0.12 : prev))
    }, 600)
    return () => clearInterval(interval)
  }, [isLongWait])

  if (!showIndicator) {
    // Under 200ms: render empty background to prevent flicker on rapid completion
    return (
      <div className="fixed inset-0 z-[100] bg-primaryBg dark:bg-[#0F0F0F]" />
    )
  }

  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-primaryBg dark:bg-[#0F0F0F] text-foreground dark:text-white select-none transition-colors duration-200 px-6">
      {!isLongWait ? (
        // Short wait (200ms - 5s): Loading indicator
        <LoadingSpinner
          size="md"
          thickness={4}
          text={resolvedMessage}
          textClassName="mt-4 text-sm md:text-base font-medium tracking-wide text-neutral-600 dark:text-neutral-300 text-center px-4"
          iconClassName="text-cath-red-700 dark:text-red-500 drop-shadow-sm"
        />
      ) : (
        // Long wait (> 5s): Progress indicator (replaces spinner to avoid dual indicators)
        <div className="flex flex-col items-center justify-center w-full max-w-xs animate-fadeIn">
          <p className="text-sm md:text-base font-semibold text-neutral-800 dark:text-neutral-100 text-center">
            {resolvedMessage}
          </p>
          <div className="w-full mt-4">
            <ProgressBar
              progress={progress}
              heightClass="h-1.5"
              colorClass="bg-cath-red-700 dark:bg-red-500"
              trackColorClass="bg-neutral-200 dark:bg-neutral-800"
            />
          </div>
          <p className="mt-2.5 text-xs text-neutral-500 dark:text-neutral-400 text-center">
            {t?.rooms?.videoCall?.provider?.connectingLongWait ??
              "Đang thiết lập kết nối, vui lòng chờ trong giây lát..."}
          </p>
        </div>
      )}
    </div>
  )
}

export default VideoCallLoading
