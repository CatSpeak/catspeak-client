import { useState, useEffect, useRef } from "react"
import { useGetStorageQuery } from "@/store/api/recordingsApi"
import toast from "react-hot-toast"

// Live Egress encoding is 1500 kbps video + 128 kbps audio = 1628 kbps
// 1628 kbps = 203.5 KB/sec ≈ 0.1987 MB/sec (aligned with backend EgressService & RecordingLimitWorker)
const MB_PER_SECOND = 203.5 / 1024

export const parseRecordingStartTimeMs = (value) => {
  if (value == null) return null
  if (typeof value === "number") return Number.isFinite(value) ? value : null
  if (value instanceof Date) {
    const ms = value.getTime()
    return Number.isFinite(ms) ? ms : null
  }
  if (typeof value === "string") {
    const trimmed = value.trim()
    if (!trimmed) return null
    const parsed = Date.parse(trimmed)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

export const computeServerClockOffsetMs = (serverNow, localNowMs = Date.now()) => {
  const serverMs = parseRecordingStartTimeMs(serverNow)
  if (serverMs == null) return 0
  return serverMs - localNowMs
}

export const formatRecordingElapsed = (totalSecs) => {
  const safeSecs = Math.max(0, Math.floor(totalSecs || 0))
  const hours = Math.floor(safeSecs / 3600)
  const mins = Math.floor((safeSecs % 3600) / 60)
  const secs = safeSecs % 60
  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
}

export const useRecordingStatus = (
  isRecording,
  onStopRecording,
  sessionId,
  options = {},
) => {
  const {
    isRecordingStarter = true,
    recordingStartTime = null,
    serverClockOffsetMs = 0,
    isClassRoom = false,
    isHost = false,
    canSharedRecord = false,
  } = options
  const shouldMonitorQuota = Boolean(isRecording && isRecordingStarter)

  const { data: storage } = useGetStorageQuery(sessionId ?? undefined, {
    skip: !shouldMonitorQuota,
  })

  // Align client class-recording exemption strictly with server authority once
  // resolved; before storage resolves, only the owning class host or co-host
  // with Record permission is exempt (never user.accountType === "Teacher" alone).
  const fallbackClassExempt = Boolean(
    isClassRoom && (isHost || canSharedRecord),
  )
  const isClassExempt =
    storage !== undefined
      ? Boolean(storage?.isClassExempt || storage?.isUnlimited)
      : fallbackClassExempt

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

  // Timer logic anchored to server-calibrated recordingStartTime
  useEffect(() => {
    hasAutoStoppedRef.current = false
    let cancelled = false
    if (isRecording) {
      const safeOffsetMs = Number.isFinite(serverClockOffsetMs)
        ? serverClockOffsetMs
        : 0
      const anchorMs =
        parseRecordingStartTimeMs(recordingStartTime) ??
        Date.now() + safeOffsetMs
      const updateElapsed = () => {
        if (cancelled) return
        setElapsedSeconds(
          Math.max(
            0,
            Math.floor((Date.now() + safeOffsetMs - anchorMs) / 1000),
          ),
        )
      }
      Promise.resolve().then(updateElapsed)
      timerRef.current = setInterval(updateElapsed, 1000)
    } else if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }

    return () => {
      cancelled = true
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
    }
  }, [isRecording, recordingStartTime, serverClockOffsetMs])

  const baseUsedMb = isClassExempt ? 0 : (storage?.usedMb ?? 0)

  // limitMb = 0 means "no limit configured" — treat as unlimited.
  // limitMb = null means "API not loaded yet" — also skip enforcement.
  const rawLimitMb = isClassExempt ? null : storage?.limitMb
  const limitMb = rawLimitMb != null ? rawLimitMb : null

  // Calculate dynamic estimated usage (disabled when class-exempt)
  const sessionMb = isClassExempt ? 0 : elapsedSeconds * MB_PER_SECOND
  const totalUsedMb = isClassExempt
    ? 0
    : limitMb != null && limitMb > 0
      ? Math.min(baseUsedMb + sessionMb, limitMb)
      : baseUsedMb + sessionMb

  const usagePercent =
    !isClassExempt && limitMb != null && limitMb > 0
      ? Math.min((totalUsedMb / limitMb) * 100, 100)
      : 0

  const isDanger = !isClassExempt && usagePercent >= 90
  const isWarning = !isClassExempt && usagePercent >= 80 && usagePercent < 90

  // Quota auto-stop safety guard — disabled for class-exempt recordings
  useEffect(() => {
    if (
      shouldMonitorQuota &&
      !isClassExempt &&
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
  }, [shouldMonitorQuota, isClassExempt, totalUsedMb, limitMb])

  return {
    elapsedSeconds,
    formattedTime: formatRecordingElapsed(elapsedSeconds),
    totalUsedMb,
    limitMb,
    usagePercent,
    isDanger,
    isWarning,
    isClassExempt,
  }
}
