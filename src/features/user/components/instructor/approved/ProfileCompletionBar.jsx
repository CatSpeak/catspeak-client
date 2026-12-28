import React from "react"
import { ArrowRight, CheckCircle2 } from "lucide-react"
import { SETTINGS_CARD_CLASS } from "@/shared/constants/settingsTokens"

/**
 * Compact profile completion card. Hidden automatically once every item is
 * completed (or when there are no items to display).
 */
const ProfileCompletionBar = ({ items, t }) => {
  const ins = t?.profile?.instructor || {}
  const list = Array.isArray(items) ? items : []
  const total = list.length
  const completedCount = list.filter((item) => item.completed).length

  if (total === 0 || completedCount === total) return null

  const percent = Math.round((completedCount / total) * 100)
  const title = ins.completionTitle || "Profile completion"
  const percentText = (ins.completionPercent || "{percent}% complete").replace(
    "{percent}",
    String(percent),
  )

  return (
    <section
      className={`${SETTINGS_CARD_CLASS} flex flex-col gap-3 p-4 sm:p-5`}
      aria-label={title}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
          {title}
        </h2>
        <span className="text-xs font-semibold text-[#475467] dark:text-neutral-200">
          {percentText}
        </span>
      </div>

      <div
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={title}
        className="h-2 w-full overflow-hidden rounded-full bg-[#F2F4F7] dark:bg-[#2A2A2A]"
      >
        <div
          className="h-full rounded-full bg-[#990011] transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {list.map((item) =>
          item.completed ? (
            <span
              key={item.key}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>{item.label}</span>
            </span>
          ) : (
            <button
              key={item.key}
              type="button"
              onClick={item.onAction}
              className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition-colors hover:border-[#990011] hover:text-[#990011] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/30 dark:border-[#3F3F3F] dark:bg-[#222222] dark:text-neutral-200 dark:hover:border-red-400 dark:hover:text-red-300"
            >
              <span>{item.label}</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          ),
        )}
      </div>
    </section>
  )
}

export default ProfileCompletionBar
