import React, { useEffect, useRef, useState } from "react"
import { Activity, AlertTriangle, Cpu, PauseCircle, RefreshCw, Sparkles, X } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGlobalVideoCall as useVideoCallContext } from "@/features/video-call/context/GlobalVideoCallProvider"
import NetworkQualityBadge from "./NetworkQualityBadge"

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
 */
const NetworkStatusPopover = ({ className = "" }) => {
  const { t } = useLanguage()
  const net = t?.rooms?.videoCall?.network || {}
  const banners = t?.rooms?.videoCall?.banners || {}

  const {
    uplinkGuard,
    isDownlinkConstrained = false,
    tabHiddenPaused = false,
    disableVideoEffects,
  } = useVideoCallContext()

  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)

  const tier = uplinkGuard?.tier ?? 0
  const rttMs = uplinkGuard?.rttMs ?? null
  const uplinkStatus = uplinkGuard?.uplinkStatus || "good"
  const downlinkStatus =
    uplinkGuard?.downlinkStatus ||
    (isDownlinkConstrained ? "poor" : "good")
  const cpuConstrained = Boolean(uplinkGuard?.cpuConstrained)
  const cameraAutoPaused = Boolean(uplinkGuard?.cameraAutoPaused)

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
        setOpen(false)
      }
    }

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpen(false)
      }
    }

    document.addEventListener("pointerdown", handlePointerDown)
    window.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown)
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [open])

  const formatStatusLabel = (status) => {
    if (status === "lost") return net.statusLost || "Lost"
    if (status === "poor") return net.statusPoor || "Weak"
    return net.statusGood || "Good"
  }

  const rttText =
    typeof rttMs === "number" && Number.isFinite(rttMs)
      ? `${Math.round(rttMs)} ms`
      : "—"

  return (
    <div ref={containerRef} className={`relative shrink-0 ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={net.buttonLabel || "Network status"}
        title={net.buttonLabel || "Network status"}
        data-testid="network-status-trigger"
        className={`inline-flex min-h-[44px] min-w-[44px] h-11 w-11 md:h-12 md:w-12 items-center justify-center rounded-full transition-colors cursor-pointer touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-600 ${
          open
            ? "bg-cath-red-600 text-white shadow-sm"
            : "bg-primaryBg hover:bg-[#E6E6E6] text-black dark:bg-[#272727] dark:hover:bg-[#3D3D3D] dark:text-white shadow-sm"
        }`}
      >
        <NetworkQualityBadge quality={overallQuality} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={net.popoverTitle || "Connection & Media Status"}
          data-testid="network-status-popover"
          className="fixed inset-x-3 bottom-20 md:inset-x-auto md:absolute md:bottom-full md:right-0 md:mb-2 md:w-80 z-50 rounded-2xl border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1E1E1E] text-foreground dark:text-white shadow-xl p-4 flex flex-col gap-3"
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
              onClick={() => setOpen(false)}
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
              {typeof uplinkGuard?.reEnableCamera === "function" && (
                <button
                  type="button"
                  onClick={() => uplinkGuard.reEnableCamera()}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-cath-red-700 hover:bg-cath-red-800 text-white text-xs font-semibold px-3 transition-colors cursor-pointer"
                >
                  <RefreshCw size={14} />
                  <span>{banners.reEnableCamera || "Re-enable camera"}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default NetworkStatusPopover
