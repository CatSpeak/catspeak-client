import { useState, useEffect, useRef } from "react"
import { useGetStorageQuery } from "@/store/api/recordingsApi"
import toast from "react-hot-toast"

// Live Egress encoding is 2500 kbps video + 128 kbps audio = 2628 kbps
// 2628 kbps = 328.5 KB/sec ≈ 0.3208 MB/sec (aligned with backend EgressService & RecordingLimitWorker)
const MB_PER_SECOND = 328.5 / 1024

export const useRecordingStatus = (
  isRecording,
  onStopRecording,
  sessionId,
  options = {},
) => {
  const { isRecordingStarter = true } = options
  const shouldMonitorQuota = Boolean(isRecording && isRecordingStarter)

  const { data: storage } = useGetStorageQuery(sessionId ?? undefined, {
    skip: !shouldMonitorQuota,
  })

  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [prevIsRecording, setPrevIsRecording] = useState(isRecording)
  const timerRef = useRef(null)
  const hasAutoStoppedRef = useRef(false)
  const onStopRecordingRef = useRef(onStopRecording)

  // Reset elapsed timer synchronously on recording toggle (avoids setState in effect)
  if (isRecording !== prevIsRecording) {
    setPrevIsRecording(isRecording)
    setElapsedSeconds(0)
  }

  useEffect(() => {
    onStopRecordingRef.current = onStopRecording
  }, [onStopRecording])

  // Timer logic
  useEffect(() => {
    hasAutoStoppedRef.current = false
    if (isRecording) {
      timerRef.current = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1)
      }, 1000)
    } else if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
    }
  }, [isRecording])

  // format time MM:SS
  const formatTime = (totalSecs) => {
    const mins = Math.floor(totalSecs / 60)
    const secs = totalSecs % 60
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
  }

  const baseUsedMb = storage?.usedMb ?? 0

  // limitMb = 0 means "no limit configured" — treat as unlimited.
  // limitMb = null means "API not loaded yet" — also skip enforcement.
  const rawLimitMb = storage?.limitMb
  const limitMb = rawLimitMb != null ? rawLimitMb : null

  // Calculate dynamic estimated usage
  const sessionMb = elapsedSeconds * MB_PER_SECOND
  const totalUsedMb =
    limitMb != null && limitMb > 0
      ? Math.min(baseUsedMb + sessionMb, limitMb)
      : baseUsedMb + sessionMb

  const usagePercent =
    limitMb != null && limitMb > 0
      ? Math.min((totalUsedMb / limitMb) * 100, 100)
      : 0

  const isDanger = usagePercent >= 90
  const isWarning = usagePercent >= 80 && usagePercent < 90

  // Quota auto-stop safety guard — only fire once on the recording starter when limit > 0
  useEffect(() => {
    if (
      shouldMonitorQuota &&
      !hasAutoStoppedRef.current &&
      limitMb != null &&
      limitMb > 0 &&
      totalUsedMb >= limitMb
    ) {
      hasAutoStoppedRef.current = true
      toast.error(
        `Recording stopped automatically. CatSpeak storage limit (${limitMb}MB) reached.`,
        { icon: "⚠️", duration: 5000 },
      )
      onStopRecordingRef.current?.()
    }
  }, [shouldMonitorQuota, totalUsedMb, limitMb])

  return {
    elapsedSeconds,
    formattedTime: formatTime(elapsedSeconds),
    totalUsedMb,
    limitMb,
    usagePercent,
    isDanger,
    isWarning,
  }
}
