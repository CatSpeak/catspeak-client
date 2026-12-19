import React, { memo } from "react"

const BASE_CLASSES =
  "flex min-h-[44px] flex-col items-start rounded-xl border bg-white p-4 text-left shadow-sm transition-colors motion-reduce:transition-none dark:bg-[#1A1A1A] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:focus-visible:ring-[#FF6B6B]"
const IDLE_CLASSES =
  "border-border dark:border-[#3F3F3F] hover:border-[#990011]/60 dark:hover:border-[#FF6B6B]/60"
const ACTIVE_CLASSES =
  "border-[#990011] ring-2 ring-[#990011]/40 bg-red-50/60 dark:border-[#FF6B6B] dark:ring-[#FF6B6B]/40 dark:bg-red-950/20"

/**
 * Workspace event KPI card. When `onClick` is supplied it renders a real
 * <button> so the card doubles as a status filter (aria-pressed + keyboard).
 */
const StatCard = memo(function StatCard({
  label,
  value,
  active = false,
  onClick,
  ariaLabel,
}) {
  const content = (
    <>
      <span
        className={`min-w-0 text-[10px] font-bold uppercase leading-snug tracking-wider ${
          active
            ? "text-[#990011] dark:text-[#FF7A8A]"
            : "text-gray-500 dark:text-neutral-400"
        }`}
      >
        {label}
      </span>
      <span className="text-xl font-extrabold text-gray-800 dark:text-white mt-1">
        {value}
      </span>
    </>
  )

  if (!onClick) {
    return (
      <div className={`${BASE_CLASSES} ${IDLE_CLASSES}`}>{content}</div>
    )
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={ariaLabel || label}
      className={`${BASE_CLASSES} cursor-pointer ${active ? ACTIVE_CLASSES : IDLE_CLASSES}`}
    >
      {content}
    </button>
  )
})

export default StatCard
