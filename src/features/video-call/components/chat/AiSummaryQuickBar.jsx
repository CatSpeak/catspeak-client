import React, { useState } from "react"
import { Sparkles, X } from "lucide-react"

const LATE_JOIN_THRESHOLD_MS = 5 * 60 * 1000

const SUMMARY_CHIPS = [
  {
    mode: "catch_up",
    icon: "📝",
    labelKey: "chipCatchUp",
    fallback: "Tóm tắt từ đầu",
  },
  {
    mode: "recent_15m",
    icon: "⏱️",
    labelKey: "chipRecent15m",
    fallback: "15 phút gần nhất",
  },
  {
    mode: "action_items",
    icon: "✅",
    labelKey: "chipActionItems",
    fallback: "Quyết định & Việc cần làm",
  },
  {
    mode: "language_recap",
    icon: "📚",
    labelKey: "chipLanguageRecap",
    fallback: "Từ vựng & câu hay",
  },
]

const AiSummaryQuickBar = ({
  isAiSummaryEnabled = false,
  aiSummaryStartedAt = null,
  joinedAt = null,
  disabled = false,
  onTriggerSummary,
  t = {},
}) => {
  const [bannerDismissed, setBannerDismissed] = useState(false)

  if (!isAiSummaryEnabled) return null

  const copy = t?.rooms?.videoCall?.aiSummary || {}
  const elapsedBeforeJoinMs =
    aiSummaryStartedAt && joinedAt ? joinedAt - aiSummaryStartedAt : 0
  const showLateJoinerBanner =
    !bannerDismissed && elapsedBeforeJoinMs >= LATE_JOIN_THRESHOLD_MS
  const elapsedMinutes = Math.max(1, Math.round(elapsedBeforeJoinMs / 60_000))

  const lateJoinerTemplate =
    copy.lateJoinerBanner ||
    "Cuộc họp đã diễn ra {{minutes}} phút — Bấm để AI tóm tắt nhanh cho bạn."
  const lateJoinerText = lateJoinerTemplate.replace(
    "{{minutes}}",
    String(elapsedMinutes),
  )

  return (
    <div className="shrink-0 border-t border-border dark:border-[#3F3F3F] bg-neutral-50/90 dark:bg-[#1E1E1E] px-3 py-2 flex flex-col gap-2">
      {showLateJoinerBanner && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-red-200/80 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 px-2.5 py-1.5 text-xs text-neutral-800 dark:text-neutral-100">
          <button
            type="button"
            data-testid="late-joiner-catchup-btn"
            disabled={disabled}
            onClick={() => {
              setBannerDismissed(true)
              onTriggerSummary?.("catch_up")
            }}
            className="flex items-center gap-1.5 text-left font-medium hover:text-[#990011] dark:hover:text-red-300 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Sparkles size={14} className="shrink-0 text-[#990011] dark:text-red-400" />
            <span>{lateJoinerText}</span>
          </button>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label={t?.close || "Close"}
            className="shrink-0 rounded-full p-0.5 text-neutral-500 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X size={13} />
          </button>
        </div>
      )}

      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-500 dark:text-[#AAAAAA]">
        <Sparkles size={12} className="text-[#990011] dark:text-red-400 shrink-0" />
        <span>{copy.quickBarLabel || "AI Tóm tắt cuộc họp"}</span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {SUMMARY_CHIPS.map((chip) => (
          <button
            key={chip.mode}
            type="button"
            data-summary-mode={chip.mode}
            disabled={disabled}
            onClick={() => onTriggerSummary?.(chip.mode)}
            className="inline-flex items-center gap-1 rounded-full border border-neutral-200 dark:border-[#3F3F3F] bg-white dark:bg-[#272727] hover:border-[#990011]/50 dark:hover:border-red-400/50 hover:bg-red-50/50 dark:hover:bg-[#322224] px-2.5 py-1 text-xs font-medium text-neutral-800 dark:text-neutral-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <span aria-hidden="true">{chip.icon}</span>
            <span>{copy[chip.labelKey] || chip.fallback}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export default AiSummaryQuickBar
