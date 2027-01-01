import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Activity, AlertTriangle, ChevronDown, Cpu, PauseCircle, RefreshCw, Sparkles, X, Zap } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGlobalVideoCall as useVideoCallContext } from "@/features/video-call/context/GlobalVideoCallProvider"
import { useCallUplinkStats } from "../context/videoCallHotContexts"
import NetworkQualityBadge from "./NetworkQualityBadge"
import StatsForNerdsPanel from "./StatsForNerdsPanel"

const statusPillClass = (status) => {
  if (status === "lost") {
    return "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300"
  }
  if (status === "poor") {
    return "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
  }
  return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
}

/**
 * Clickable local network indicator button (>= 44px touch target) that opens
 * a compact Light/Dark popover showing RTT, uplink tier, downlink status,
 * CPU effect throttle notice, and 1-click recovery actions.
 *
 * Defaults to `placement="bottom"` (for RoomHeader top bar, opening downward).
 */
const NetworkStatusPopover = ({ placement = "bottom", className = "" }) => {
  const { t } = useLanguage()
  const net = t?.rooms?.videoCall?.network || {}
  const banners = t?.rooms?.videoCall?.banners || {}

  const {
    lkRoom,
    uplinkGuard,
    isDownlinkConstrained: contextDownlinkConstrained = false,
    tabHiddenPaused: contextTabHiddenPaused = false,
    disableVideoEffects,
    isDataSaver = false,
    toggleDataSaver,
    isLowPower = false,
    toggleLowPower,
    getLatestTelemetryStats,
  } = useVideoCallContext()

  const fallbackUplinkStats = useMemo(
    () => ({
      rttMs: uplinkGuard?.rttMs ?? null,
      tier: uplinkGuard?.tier ?? 0,
      uplinkStatus: uplinkGuard?.uplinkStatus || "good",
      downlinkStatus:
        uplinkGuard?.downlinkStatus ||
        (contextDownlinkConstrained ? "poor" : "good"),
      cpuConstrained: Boolean(uplinkGuard?.cpuConstrained),
      cameraAutoPaused: Boolean(uplinkGuard?.cameraAutoPaused),
      uplinkNotice: Boolean(uplinkGuard?.uplinkNotice),
      cpuNotice: Boolean(uplinkGuard?.cpuNotice),
      dismissCpuNotice: uplinkGuard?.dismissCpuNotice ?? (() => {}),
      reEnableCamera: uplinkGuard?.reEnableCamera ?? (async () => {}),
      segP95Ms: uplinkGuard?.segP95Ms ?? null,
      beautyAvgMs: uplinkGuard?.beautyAvgMs ?? null,
      isDownlinkConstrained: Boolean(contextDownlinkConstrained),
      tabHiddenPaused: Boolean(contextTabHiddenPaused),
    }),
    [uplinkGuard, contextDownlinkConstrained, contextTabHiddenPaused],
  )

  const {
    rttMs,
    tier,
    uplinkStatus,
    downlinkStatus,
    cpuConstrained,
    cameraAutoPaused,
    reEnableCamera,
    tabHiddenPaused,
    segP95Ms,
    beautyAvgMs,
  } = useCallUplinkStats(fallbackUplinkStats)

  const [open, setOpen] = useState(false)
  const [showStats, setShowStats] = useState(false)
  const containerRef = useRef(null)

  const closePopover = useCallback(() => {
    setOpen(false)
    setShowStats(false)
  }, [])
  const showVpnWarpHint = Boolean(
    tier >= 2 ||
      cameraAutoPaused ||
      uplinkStatus === "poor" ||
      uplinkStatus === "lost",
  )

  const overallQuality =
    uplinkStatus === "lost" || downlinkStatus === "lost"
      ? "lost"
      : uplinkStatus === "poor" || downlinkStatus === "poor" || tier >= 1
        ? "poor"
        : "good"

  useEffect(() => {
    if (!open) return undefined

    const handlePointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) {
        closePopover()
      }
    }

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        closePopover()
      }
    }

    document.addEventListener("pointerdown", handlePointerDown)
    window.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown)
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [open, closePopover])

  const formatStatusLabel = (status) => {
    if (status === "lost") return net.statusLost || "Lost"
    if (status === "poor") return net.statusPoor || "Weak"
    return net.statusGood || "Good"
  }

  const rttText =
    typeof rttMs === "number" && Number.isFinite(rttMs)
      ? `${Math.round(rttMs)} ms`
      : "—"

  const popoverPositionClass =
    placement === "top"
      ? "fixed inset-x-2 bottom-20 mx-auto sm:inset-x-auto sm:mx-0 sm:absolute sm:bottom-full sm:right-0 sm:mb-2"
      : "fixed inset-x-2 top-14 mx-auto sm:inset-x-auto sm:mx-0 sm:absolute sm:top-full sm:right-0 sm:mt-2"

  return (
    <div ref={containerRef} className={`relative shrink-0 ${className}`}>
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => {
            if (prev) setShowStats(false)
            return !prev
          })
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={net.buttonLabel || "Network status"}
        title={net.buttonLabel || "Network status"}
        data-testid="network-status-trigger"
        data-placement={placement}
        className={`inline-flex min-h-[44px] min-w-[44px] h-11 items-center justify-center gap-1.5 rounded-full px-2 transition-colors cursor-pointer touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-600 ${
          open
            ? "bg-neutral-200 dark:bg-[#3D3D3D] text-neutral-900 dark:text-white"
            : "bg-transparent hover:bg-neutral-200/80 dark:hover:bg-[#3D3D3D] text-gray-700 dark:text-[#AAAAAA]"
        }`}
      >
        <NetworkQualityBadge quality={overallQuality} />
        {typeof rttMs === "number" && Number.isFinite(rttMs) && (
          <span className="hidden sm:inline text-[11px] font-medium tabular-nums">
            {Math.round(rttMs)}ms
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={net.popoverTitle || "Connection & Media Status"}
          data-testid="network-status-popover"
          data-placement={placement}
          className={`${popoverPositionClass} sm:w-80 ${showStats ? "max-w-[calc(100vw-24px)]" : "max-w-[calc(100vw-1rem)]"} max-h-[80vh] overflow-y-auto z-50 rounded-2xl border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1E1E1E] text-foreground dark:text-white shadow-xl p-4 flex flex-col gap-3`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Activity size={16} className="shrink-0 text-cath-red-700 dark:text-red-400" />
              <span className="text-sm font-semibold truncate">
                {net.popoverTitle || "Connection & Media Status"}
              </span>
            </div>
            <button
              type="button"
              onClick={closePopover}
              aria-label={t?.common?.close || t?.close || "Close"}
              className="inline-flex min-h-[44px] min-w-[44px] -my-2 -mr-2 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-[#2F2F2F]"
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 text-xs">
            <div className="flex items-center justify-between rounded-xl bg-neutral-50 dark:bg-[#272727] px-3 py-2">
              <span className="text-neutral-600 dark:text-neutral-300">
                {net.rttLabel || "Latency (RTT)"}
              </span>
              <span className="font-semibold tabular-nums" data-testid="network-rtt-value">
                {rttText}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-neutral-50 dark:bg-[#272727] px-3 py-2">
              <span className="text-neutral-600 dark:text-neutral-300">
                {net.uplinkLabel || "Uplink"}
              </span>
              <div className="flex items-center gap-1.5">
                {tier > 0 && (
                  <span className="rounded-md bg-neutral-200 dark:bg-[#3A3A3A] px-1.5 py-0.5 text-[11px] font-medium">
                    {(net.tierBadge || "Tier {{tier}}").replace("{{tier}}", String(tier))}
                  </span>
                )}
                <span
                  data-testid="network-uplink-status"
                  className={`rounded-full px-2 py-0.5 font-semibold ${statusPillClass(uplinkStatus)}`}
                >
                  {formatStatusLabel(uplinkStatus)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-neutral-50 dark:bg-[#272727] px-3 py-2">
              <span className="text-neutral-600 dark:text-neutral-300">
                {net.downlinkLabel || "Downlink"}
              </span>
              <div className="flex items-center gap-1.5">
                {tabHiddenPaused && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-neutral-200 dark:bg-[#3A3A3A] px-1.5 py-0.5 text-[11px] font-medium">
                    <PauseCircle size={12} />
                    {net.tabPaused || "Tab paused"}
                  </span>
                )}
                <span
                  data-testid="network-downlink-status"
                  className={`rounded-full px-2 py-0.5 font-semibold ${statusPillClass(downlinkStatus)}`}
                >
                  {formatStatusLabel(downlinkStatus)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl bg-neutral-50 dark:bg-[#272727] px-3 py-2">
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-100">
                {net.dataSaverToggle || "Tiết kiệm dữ liệu"}
              </span>
              <span className="text-[11px] leading-snug text-neutral-500 dark:text-neutral-400">
                {net.dataSaverHint ||
                  "Tắt camera người khác để giữ âm thanh và chia sẻ màn hình mượt mà."}
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(isDataSaver)}
              aria-label={net.dataSaverToggle || "Tiết kiệm dữ liệu"}
              data-testid="network-data-saver-toggle"
              onClick={() => toggleDataSaver?.()}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full cursor-pointer touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-600"
            >
              <span
                aria-hidden="true"
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  isDataSaver
                    ? "bg-amber-600"
                    : "bg-neutral-300 dark:bg-[#4A4A4A]"
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    isDataSaver ? "translate-x-[22px]" : "translate-x-0.5"
                  }`}
                />
              </span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl bg-neutral-50 dark:bg-[#272727] px-3 py-2">
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-800 dark:text-neutral-100">
                <Zap
                  size={13}
                  className="shrink-0 text-sky-600 dark:text-sky-400"
                  aria-hidden="true"
                />
                {net.lowPowerToggle || "Low-Power Mode"}
              </span>
              <span className="text-[11px] leading-snug text-neutral-500 dark:text-neutral-400">
                {net.lowPowerHint ||
                  "Giảm hiệu ứng và tần suất cập nhật để tiết kiệm pin, không tắt camera của bạn."}
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(isLowPower)}
              aria-label={net.lowPowerToggle || "Low-Power Mode"}
              data-testid="network-low-power-toggle"
              onClick={() => toggleLowPower?.()}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full cursor-pointer touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-600"
            >
              <span
                aria-hidden="true"
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  isLowPower
                    ? "bg-sky-600"
                    : "bg-neutral-300 dark:bg-[#4A4A4A]"
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    isLowPower ? "translate-x-[22px]" : "translate-x-0.5"
                  }`}
                />
              </span>
            </button>
          </div>

          {showVpnWarpHint && (
            <div
              data-testid="network-vpn-warp-hint"
              className="rounded-xl border border-neutral-200 dark:border-[#3F3F3F] bg-neutral-50/80 dark:bg-[#272727] px-3 py-2 text-[11px] leading-snug text-neutral-600 dark:text-neutral-300"
            >
              {banners.vpnWarpHint ||
                "If you are using a VPN or WARP, try turning it off to reduce lag."}
            </div>
          )}

          {cpuConstrained && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/30 p-3 flex flex-col gap-2">
              <div className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                <Cpu size={15} className="shrink-0 mt-0.5" />
                <span>
                  {banners.cpuNotice ||
                    "High CPU load from background/beauty effects. Frame rate and resolution were lowered."}
                </span>
              </div>
              {typeof disableVideoEffects === "function" && (
                <button
                  type="button"
                  onClick={() => disableVideoEffects()}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-3 transition-colors cursor-pointer"
                >
                  <Sparkles size={14} />
                  <span>{banners.disableEffects || "Disable effects"}</span>
                </button>
              )}
            </div>
          )}

          {cameraAutoPaused && (
            <div className="rounded-xl border border-red-200 dark:border-red-800/60 bg-red-50/80 dark:bg-red-950/30 p-3 flex flex-col gap-2">
              <div className="flex items-start gap-2 text-xs text-red-900 dark:text-red-200">
                <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                <span>
                  {banners.cameraAutoPaused ||
                    "Camera was paused to keep your audio and screen share stable."}
                </span>
              </div>
              {typeof reEnableCamera === "function" && (
                <button
                  type="button"
                  onClick={() => reEnableCamera()}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-cath-red-700 hover:bg-cath-red-800 text-white text-xs font-semibold px-3 transition-colors cursor-pointer"
                >
                  <RefreshCw size={14} />
                  <span>{banners.reEnableCamera || "Re-enable camera"}</span>
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowStats((prev) => !prev)}
            aria-expanded={showStats}
            aria-controls="stats-for-nerds-panel"
            data-testid="stats-for-nerds-toggle"
            className="inline-flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-neutral-200 dark:border-[#3F3F3F] bg-neutral-100 hover:bg-neutral-200 dark:bg-[#272727] dark:hover:bg-[#323232] text-neutral-900 dark:text-neutral-100 text-xs font-semibold px-3 transition-colors cursor-pointer touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-600"
          >
            <span>{net.statsToggle || "Stats for Nerds"}</span>
            <ChevronDown
              size={15}
              className={`shrink-0 transition-transform ${showStats ? "rotate-180" : ""}`}
            />
          </button>

          {open && showStats && (
            <StatsForNerdsPanel
              id="stats-for-nerds-panel"
              room={lkRoom}
              uplinkStats={{
                segP95Ms,
                beautyAvgMs,
                tier,
                rttMs,
                uplinkStatus,
                downlinkStatus,
              }}
              labels={net}
              getLatestTelemetryStats={getLatestTelemetryStats}
              isLowPower={Boolean(isLowPower)}
              isDataSaver={Boolean(isDataSaver)}
            />
          )}
        </div>
      )}
    </div>
  )
}

export default NetworkStatusPopover
