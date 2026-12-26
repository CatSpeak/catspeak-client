import React from "react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { normalizeConnectionQuality } from "@/features/video-call/utils/callPolicy"

/**
 * Compact 3-bar signal strength indicator for a participant.
 * Shows emerald bars on excellent/good, amber on poor, and red on lost,
 * with an accessible label naming the participant when degraded.
 */
const NetworkQualityBadge = ({
  quality = "unknown",
  participantName = "",
  className = "",
}) => {
  const { t } = useLanguage()
  const net = t?.rooms?.videoCall?.network || {}

  const normalized = normalizeConnectionQuality(quality) || "unknown"
  const isDegraded = normalized === "poor" || normalized === "lost"

  let activeBars = 0
  let activeBarClass = "bg-neutral-400/60 dark:bg-neutral-500/60"
  let statusText = net.statusUnknown || "Connection quality unknown"

  if (normalized === "excellent") {
    activeBars = 3
    activeBarClass = "bg-emerald-500 dark:bg-emerald-400"
    statusText = net.statusExcellent || "Excellent connection"
  } else if (normalized === "good") {
    activeBars = 2
    activeBarClass = "bg-emerald-500 dark:bg-emerald-400"
    statusText = net.statusGood || "Good connection"
  } else if (normalized === "poor") {
    activeBars = 1
    activeBarClass = "bg-amber-500 dark:bg-amber-400"
    statusText = net.statusPoor || "Weak connection"
  } else if (normalized === "lost") {
    activeBars = 1
    activeBarClass = "bg-red-500 dark:bg-red-400"
    statusText = net.statusLost || "Connection lost"
  }

  const label =
    isDegraded && participantName
      ? (
          net.participantDegraded || "{{name}}: {{status}}"
        )
          .replace("{{name}}", participantName)
          .replace("{{status}}", statusText)
      : statusText

  const inactiveBarClass = "bg-neutral-400/35 dark:bg-neutral-500/40"
  const barHeights = ["h-1.5", "h-2.5", "h-3.5"]

  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      data-quality={normalized}
      className={`inline-flex items-end gap-[2px] shrink-0 select-none ${className}`}
    >
      {barHeights.map((heightClass, index) => (
        <span
          key={heightClass}
          aria-hidden="true"
          className={`w-[3px] rounded-full transition-colors ${heightClass} ${
            index < activeBars ? activeBarClass : inactiveBarClass
          }`}
        />
      ))}
    </span>
  )
}

export default NetworkQualityBadge
