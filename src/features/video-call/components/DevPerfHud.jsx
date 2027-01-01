import React, { useCallback, useEffect, useRef, useState } from "react"
import { Check, Copy, X } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { evaluatePerfBudgets } from "@/features/video-call/utils/lowPowerSuggestion"

const POLL_MS = 1000

const METRIC_LABELS = {
  audioConcealmentRatio: {
    labelKey: "metricAudioConceal",
    fallback: "Audio concealment",
  },
  droppedVideoFrameRatio: {
    labelKey: "metricVideoDrop",
    fallback: "Dropped frames",
  },
  encodeMsPerFrame: {
    labelKey: "metricEncodeMs",
    fallback: "Encode / frame",
  },
  decodeMsPerFrame: {
    labelKey: "metricDecodeMs",
    fallback: "Decode / frame",
  },
  inpMs: { labelKey: "metricInp", fallback: "INP latency" },
  uiFps: { labelKey: "metricUiFps", fallback: "UI FPS" },
  maxLongTaskMs: {
    labelKey: "metricMaxLongTask",
    fallback: "Max long task",
  },
  longTaskTimeRatio: {
    labelKey: "metricLongTaskRatio",
    fallback: "Long task ratio",
  },
  jsHeapMb: { labelKey: "metricJsHeap", fallback: "JS heap used" },
}

const STATUS_META = {
  pass: {
    labelKey: "statusPass",
    fallback: "PASS",
    className:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  fail: {
    labelKey: "statusFail",
    fallback: "FAIL",
    className:
      "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300",
  },
  na: {
    labelKey: "statusNa",
    fallback: "N/A",
    className:
      "bg-neutral-200 text-neutral-700 dark:bg-[#3A3A3A] dark:text-neutral-300",
  },
}

const formatMetricValue = (value, unit) => {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—"
  const rounded = Math.round(value * 10) / 10
  return unit ? `${rounded} ${unit}` : String(rounded)
}

/**
 * Opt-in floating perf HUD (ADR-0026). Enable with `?perfHud=1` or toggle
 * with Ctrl+Shift+Alt+P in any build. Reads the latest telemetry sample via
 * `getLatestTelemetryStats` and shows pass/fail against the active budget tier.
 */
const DevPerfHud = ({
  getLatestTelemetryStats = null,
  isLowPower = false,
  isDataSaver = false,
  room = null,
}) => {
  const { t } = useLanguage()
  const hud = t?.rooms?.videoCall?.perfHud || {}
  const [open, setOpen] = useState(() => {
    if (typeof window === "undefined") return false
    return (
      new URLSearchParams(window.location.search).get("perfHud") === "1"
    )
  })
  const [stats, setStats] = useState(null)
  const [copied, setCopied] = useState(false)
  const copyTimerRef = useRef(null)

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.repeat) return
      if (
        event.ctrlKey &&
        event.shiftKey &&
        event.altKey &&
        (event.key === "P" || event.key === "p")
      ) {
        event.preventDefault()
        setOpen((prev) => !prev)
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [])

  useEffect(() => {
    if (!open) return undefined
    const read = () => {
      try {
        const getter = getLatestTelemetryStats
        const next = typeof getter === "function" ? getter() : null
        setStats(next ?? null)
      } catch {
        setStats(null)
      }
    }
    read()
    const timerId = setInterval(read, POLL_MS)
    return () => clearInterval(timerId)
  }, [open, getLatestTelemetryStats])

  useEffect(
    () => () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    },
    [],
  )

  const handleCopy = useCallback(async () => {
    const payload = {
      ...(stats && typeof stats === "object" ? stats : {}),
      isLowPower: Boolean(isLowPower),
      isDataSaver: Boolean(isDataSaver),
    }
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(JSON.stringify(payload, null, 2))
        setCopied(true)
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
        copyTimerRef.current = setTimeout(() => setCopied(false), 2000)
      }
    } catch {
      // Clipboard write may fail without user gesture or permissions
    }
  }, [stats, isLowPower, isDataSaver])

  if (!open) return null

  const tierOverride = isLowPower ? "low" : stats?.deviceTier ?? null
  const { tier, metrics } = evaluatePerfBudgets(stats, tierOverride)
  const copyLabel = hud.copy || "Copy JSON"
  const copiedLabel = hud.copied || "Copied"
  const closeLabel = hud.close || "Close performance HUD"
  const tierLabel = hud.tierLabel || "Tier"
  const waitingLabel = hud.waiting || "Waiting for first sample..."
  const hasNumericSample = metrics.some(
    (metric) => typeof metric.value === "number",
  )

  return (
    <div
      data-testid="dev-perf-hud"
      data-room={room ? "connected" : "disconnected"}
      className="fixed bottom-20 left-3 z-50 w-[min(360px,calc(100vw-24px))] rounded-2xl border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1E1E1E] shadow-xl text-xs text-neutral-900 dark:text-neutral-100"
    >
      <div className="flex items-center justify-between gap-2 border-b border-neutral-200 dark:border-[#3F3F3F] px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-semibold">
            {hud.title || "Perf HUD"}
          </span>
          <span className="shrink-0 text-[10px] font-semibold uppercase text-neutral-500 dark:text-neutral-400">
            {tierLabel}
          </span>
          <span
            data-testid="dev-perf-hud-tier"
            className="shrink-0 rounded-full bg-neutral-200 px-2 py-0.5 text-[10px] font-semibold uppercase tabular-nums text-neutral-800 dark:bg-[#3A3A3A] dark:text-neutral-200"
          >
            {stats?.deviceTier || tier}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={handleCopy}
            aria-label={copied ? copiedLabel : copyLabel}
            title={copied ? copiedLabel : copyLabel}
            data-testid="dev-perf-hud-copy"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-neutral-200 dark:border-[#3F3F3F] bg-white hover:bg-neutral-100 dark:bg-[#1E1E1E] dark:hover:bg-[#323232] font-semibold cursor-pointer touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-600"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={closeLabel}
            title={closeLabel}
            data-testid="dev-perf-hud-close"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-[#2F2F2F] cursor-pointer touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-600"
          >
            <X size={16} />
          </button>
        </div>
      </div>
      <div className="flex max-h-[60vh] flex-col gap-1.5 overflow-y-auto p-3">
        {!hasNumericSample && (
          <div
            data-testid="dev-perf-hud-waiting"
            className="rounded-lg bg-neutral-100 dark:bg-[#2A2A2A] px-2 py-1.5 text-[11px] text-neutral-600 dark:text-neutral-300"
          >
            {waitingLabel}
          </div>
        )}
        {metrics.map((metric) => {
          const meta = STATUS_META[metric.status] || STATUS_META.na
          const labelMeta = METRIC_LABELS[metric.key]
          const label =
            (labelMeta && hud[labelMeta.labelKey]) ||
            labelMeta?.fallback ||
            metric.key
          const statusText = hud[meta.labelKey] || meta.fallback
          return (
            <div
              key={metric.key}
              data-testid={`dev-perf-metric-${metric.key}`}
              data-metric-status={metric.status}
              className="flex min-w-0 items-center justify-between gap-2 text-[11px]"
            >
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{label}</span>
                <span className="text-[10px] tabular-nums text-neutral-500 dark:text-neutral-400">
                  {metric.op} {metric.budget} {metric.unit}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="font-semibold tabular-nums">
                  {formatMetricValue(metric.value, metric.unit)}
                </span>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${meta.className}`}
                >
                  {statusText}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default DevPerfHud
