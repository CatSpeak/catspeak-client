import React, { useEffect, useRef, useState } from "react"
import { Check, Copy } from "lucide-react"
import {
  collectRoomStatsSnapshot,
  detectClientPlatform,
  sanitizeTelemetrySnapshot,
} from "../utils/callTelemetryUtils"

const POLL_INTERVAL_MS = 1500
const VIDEO_SOURCES = new Set(["camera", "cam", "screen_share", "screenshare", "screen"])

const iterateCollection = (coll) => {
  if (!coll) return []
  if (Array.isArray(coll)) return coll
  if (typeof coll.values === "function") return Array.from(coll.values())
  if (typeof coll.forEach === "function") {
    const items = []
    coll.forEach((value) => items.push(value))
    return items
  }
  return typeof coll === "object" ? Object.values(coll) : []
}

const isVideoPublication = (pub, fromVideoMap) => {
  if (!pub || typeof pub !== "object") return false
  const kind = pub.kind ?? pub.track?.kind
  if (kind === "audio") return false
  if (kind === "video") return true
  const rawSource = pub.source ?? pub.track?.source
  const source = typeof rawSource === "string" ? rawSource.trim().toLowerCase() : ""
  if (source === "microphone" || source === "screen_share_audio") return false
  if (VIDEO_SOURCES.has(source)) return true
  return fromVideoMap
}

const countPausedSubscribers = (room) => {
  let count = 0
  for (const participant of iterateCollection(room?.remoteParticipants)) {
    if (!participant || typeof participant !== "object") continue
    const seen = new Set()
    const sources = [
      [participant.videoTrackPublications, true],
      [participant.trackPublications, false],
    ]
    for (const [coll, fromVideoMap] of sources) {
      for (const pub of iterateCollection(coll)) {
        if (!pub || seen.has(pub)) continue
        seen.add(pub)
        if (
          isVideoPublication(pub, fromVideoMap) &&
          (pub.isSubscribed === false || pub.track?.isPaused === true)
        ) {
          count += 1
        }
      }
    }
  }
  return count
}

const formatMs = (value) =>
  typeof value === "number" && Number.isFinite(value)
    ? `${Math.round(value * 10) / 10} ms`
    : "—"

const formatStream = (w, h, fps, kbps) => {
  const parts = []
  if (typeof w === "number" && Number.isFinite(w) && w > 0) {
    parts.push(typeof h === "number" && Number.isFinite(h) && h > 0 ? `${w}×${h}` : `${w}px`)
  }
  if (typeof fps === "number" && Number.isFinite(fps)) {
    parts.push(`${Math.round(fps * 10) / 10} fps`)
  }
  if (typeof kbps === "number" && Number.isFinite(kbps)) {
    parts.push(`${Math.round(kbps)} kbps`)
  }
  return parts.length > 0 ? parts.join(" · ") : "—"
}

const isFiniteNumber = (value) =>
  typeof value === "number" && Number.isFinite(value)

const formatNumber = (value, digits = 0) => {
  if (!isFiniteNumber(value)) return "—"
  const factor = 10 ** digits
  return String(Math.round(value * factor) / factor)
}

const formatPercent = (value) =>
  isFiniteNumber(value) ? `${Math.round(value * 100) / 100}%` : "—"

const formatHw = (value) => {
  if (value === true) return "HW"
  if (value === false) return "SW"
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase()
    if (normalized === "hw" || normalized === "hardware" || normalized === "true") return "HW"
    if (normalized === "sw" || normalized === "software" || normalized === "false") return "SW"
  }
  return "—"
}

/**
 * On-demand WebRTC diagnostics drawer. Mounted strictly while the network
 * popover is open and the drawer is expanded; zero getStats() polling otherwise.
 */
const StatsForNerdsPanel = ({
  id = "stats-for-nerds-panel",
  room,
  uplinkStats,
  labels = {},
  getLatestTelemetryStats = null,
  isLowPower = false,
  isDataSaver = false,
}) => {
  const [snapshot, setSnapshot] = useState(null)
  const [perf, setPerf] = useState(null)
  const [pausedSubs, setPausedSubs] = useState(() => countPausedSubscribers(room))
  const [copied, setCopied] = useState(false)
  const prevStateRef = useRef({})
  const mountedRef = useRef(true)
  const copyTimerRef = useRef(null)
  const perfGetterRef = useRef(getLatestTelemetryStats)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current)
        copyTimerRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    perfGetterRef.current = getLatestTelemetryStats
  }, [getLatestTelemetryStats])

  useEffect(() => {
    prevStateRef.current = {}
    if (!room) {
      setSnapshot(null)
      setPausedSubs(0)
    }

    let cancelled = false
    let inFlight = false
    const sample = async () => {
      if (cancelled || inFlight) return
      inFlight = true
      try {
        if (room) {
          const nextSnap = await collectRoomStatsSnapshot(room, prevStateRef.current)
          if (cancelled) return
          prevStateRef.current = nextSnap.nextState ?? prevStateRef.current
          setSnapshot(nextSnap)
          setPausedSubs(countPausedSubscribers(room))
        }
        const getter = perfGetterRef.current
        const nextPerf = typeof getter === "function" ? getter() : null
        if (cancelled) return
        setPerf(nextPerf ?? null)
      } catch {
        // Ignore transient getStats() failures while room is tearing down
      } finally {
        inFlight = false
      }
    }

    void sample()
    const timerId = setInterval(() => {
      void sample()
    }, POLL_INTERVAL_MS)
    return () => {
      cancelled = true
      clearInterval(timerId)
    }
  }, [room])

  const platform = detectClientPlatform()
  const segP95Ms = uplinkStats?.segP95Ms ?? null
  const beautyAvgMs = uplinkStats?.beautyAvgMs ?? null

  const handleCopy = async () => {
    const sanitized = sanitizeTelemetrySnapshot({
      ...(snapshot ?? {}),
      effectsSegP95Ms: segP95Ms,
      effectsBeautyAvgMs: beautyAvgMs,
      subscriberPausedCount: pausedSubs,
      uplinkTier: uplinkStats?.tier ?? 0,
    })
    const payload = {
      ...sanitized,
      platform,
      pubIceType: snapshot?.pubIceType ?? "unknown",
      subIceType: snapshot?.subIceType ?? "unknown",
      cameraCodec: snapshot?.cameraCodec ?? null,
      screenCodec: snapshot?.screenCodec ?? null,
      deviceTier: perf?.deviceTier ?? null,
      osFamily: perf?.osFamily ?? null,
      browserFamily: perf?.browserFamily ?? null,
      hwEncoder: perf?.hwEncoder ?? null,
      hwDecoder: perf?.hwDecoder ?? null,
      encodeMsPerFrame: perf?.encodeMsPerFrame ?? null,
      decodeMsPerFrame: perf?.decodeMsPerFrame ?? null,
      droppedVideoFrameRatio: perf?.droppedVideoFrameRatio ?? null,
      audioConcealmentRatio: perf?.audioConcealmentRatio ?? null,
      uiFps: perf?.uiFps ?? null,
      inpMs: perf?.inpMs ?? null,
      longTaskTimeMs: perf?.longTaskTimeMs ?? null,
      longTaskTimeRatio: perf?.longTaskTimeRatio ?? null,
      longTaskCount: perf?.longTaskCount ?? null,
      maxLongTaskMs: perf?.maxLongTaskMs ?? null,
      qLimitCpuMs: perf?.qLimitCpuMs ?? null,
      jsHeapMb: perf?.jsHeapMb ?? null,
      jsHeapPeakMb: perf?.jsHeapPeakMb ?? null,
      activeVideoElements: perf?.activeVideoElements ?? null,
      activeCanvasElements: perf?.activeCanvasElements ?? null,
      abnormalReloadCount: perf?.abnormalReloadCount ?? null,
      activeFeaturesMask: perf?.activeFeaturesMask ?? null,
      isLowPower: Boolean(isLowPower),
      isDataSaver: Boolean(isDataSaver),
    }
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(JSON.stringify(payload, null, 2))
        if (!mountedRef.current) return
        setCopied(true)
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
        copyTimerRef.current = setTimeout(() => {
          if (mountedRef.current) setCopied(false)
        }, 2000)
      }
    } catch {
      // Clipboard write may fail without user gesture or permissions
    }
  }

  const hasSnapshotOrPerf = Boolean(snapshot || perf)
  const baseRows = hasSnapshotOrPerf
    ? [
        ["platform", labels.statsPlatform || "Platform", platform],
        ["ice", labels.statsIce || "ICE", `pub ${snapshot?.pubIceType || "unknown"} / sub ${snapshot?.subIceType || "unknown"}`],
        ["codec", labels.statsCodec || "Codec", `${snapshot?.cameraCodec || "—"} / ${snapshot?.screenCodec || "—"}`],
        ["sentCam", labels.statsSentCam || "Cam sent", formatStream(snapshot?.camOutW, snapshot?.camOutH, snapshot?.camOutFps, snapshot?.camOutKbps)],
        ["recvCam", labels.statsRecvCam || "Cam recv", formatStream(snapshot?.camInW, null, snapshot?.camInFps, snapshot?.camInKbps)],
        ["sentScreen", labels.statsSentScreen || "Screen sent", formatStream(snapshot?.screenOutW, snapshot?.screenOutH, snapshot?.screenOutFps, snapshot?.screenOutKbps)],
        ["recvScreen", labels.statsRecvScreen || "Screen recv", formatStream(snapshot?.screenInW, snapshot?.screenInH, snapshot?.screenInFps, snapshot?.screenInKbps)],
        ["rttLoss", labels.statsRttLoss || "RTT / Loss", `${snapshot?.rttMs != null ? `${Math.round(snapshot.rttMs)} ms` : "—"} / ${snapshot?.lossPct != null ? `${snapshot.lossPct}%` : "—"}`],
        ["qLimit", labels.statsQLimit || "qLimit", snapshot?.qLimitReason || "none"],
        ["effects", labels.statsEffects || "Effects", `seg ${formatMs(segP95Ms)} / beauty ${formatMs(beautyAvgMs)}`],
        ["pausedSubs", labels.statsPausedSubs || "Paused subs", String(pausedSubs)],
      ]
    : []

  const perfRows = perf
    ? [
        [
          "deviceTier",
          labels.statsDeviceTier || "Device / Tier",
          `${perf.deviceTier || "unknown"} · ${perf.osFamily || "—"} / ${perf.browserFamily || "—"} · enc ${formatHw(perf.hwEncoder)} / dec ${formatHw(perf.hwDecoder)}`,
        ],
        [
          "mediaCompute",
          labels.statsMediaCompute || "Media compute",
          `enc ${formatMs(perf.encodeMsPerFrame)} / dec ${formatMs(perf.decodeMsPerFrame)}`,
        ],
        [
          "dropsGlitch",
          labels.statsDropsGlitch || "Drops / Glitch",
          `drop ${formatPercent(perf.droppedVideoFrameRatio)} / audio glitch ${formatPercent(perf.audioConcealmentRatio)}`,
        ],
        [
          "uiSmooth",
          labels.statsUiSmooth || "UI smoothness",
          `FPS ${formatNumber(perf.uiFps, 1)} / INP ${formatMs(perf.inpMs)} / LT ${formatMs(perf.maxLongTaskMs)}`,
        ],
        [
          "memoryDom",
          labels.statsMemoryDom || "Memory / DOM",
          `heap ${formatNumber(perf.jsHeapMb, 1)} MB (peak ${formatNumber(perf.jsHeapPeakMb, 1)}) / V:${formatNumber(perf.activeVideoElements)} C:${formatNumber(perf.activeCanvasElements)}`,
        ],
      ]
    : []

  const rows = [...baseRows, ...perfRows]

  return (
    <div
      id={id}
      data-testid="stats-for-nerds-panel"
      className="rounded-xl border border-neutral-200 dark:border-[#3F3F3F] bg-neutral-50 dark:bg-[#272727] p-3 flex flex-col gap-2.5 text-[11px]"
    >
      {hasSnapshotOrPerf ? (
        <dl className="grid grid-cols-1 gap-1.5">
          {rows.map(([key, label, value]) => (
            <div
              key={key}
              data-testid={`stats-row-${key}`}
              className="flex min-w-0 items-baseline justify-between gap-2 border-b border-neutral-200/70 dark:border-[#353535] pb-1 last:border-b-0 last:pb-0"
            >
              <dt className="min-w-0 shrink-0 font-medium text-neutral-600 dark:text-neutral-300 break-words">{label}</dt>
              <dd className="min-w-0 text-right font-semibold tabular-nums text-neutral-900 dark:text-neutral-100 break-words">{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p data-testid="stats-no-data" className="text-neutral-600 dark:text-neutral-300 text-center py-2">
          {labels.statsNoData || "Waiting for media stats..."}
        </p>
      )}

      <button
        type="button"
        onClick={handleCopy}
        data-testid="stats-copy-button"
        className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-neutral-300 dark:border-[#4A4A4A] bg-white hover:bg-neutral-100 dark:bg-[#1E1E1E] dark:hover:bg-[#323232] text-neutral-900 dark:text-neutral-100 text-xs font-semibold px-3 transition-colors cursor-pointer touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-600"
      >
        {copied ? <Check size={14} /> : <Copy size={14} />}
        <span>{copied ? labels.statsCopied || "Copied" : labels.statsCopy || "Copy diagnostics"}</span>
      </button>
    </div>
  )
}

export default StatsForNerdsPanel
