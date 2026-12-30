import { memo, forwardRef } from "react"
import { useLanguage } from "@/shared/context/LanguageContext"

/**
 * UnreadDivider — horizontal brand-red marker separating previously read messages
 * from newly arrived unread messages inside an opened conversation.
 */
const UnreadDivider = memo(
  forwardRef(({ count = 1, highlighted = false }, ref) => {
    const { t } = useLanguage()
    const safeCount = Math.max(1, Number(count) || 1)
    const label = (
      t?.chat?.unreadMessagesDivider || "{{count}} tin nhắn chưa đọc"
    ).replace("{{count}}", String(safeCount))

    return (
      <div
        ref={ref}
        data-unread-divider="true"
        role="separator"
        aria-label={label}
        className="flex items-center gap-3 my-3 px-1 scroll-mt-14 select-none"
      >
        <div className="flex-1 h-px bg-[#990011]/35 dark:bg-red-400/40" />
        <span
          className={`shrink-0 rounded-full px-3 py-0.5 text-[11px] font-semibold transition-all duration-300 ${
            highlighted
              ? "bg-[#990011] dark:bg-cath-red-700 text-white ring-4 ring-[#990011]/20 dark:ring-red-400/25 scale-105"
              : "bg-[#990011]/10 dark:bg-red-400/15 text-[#990011] dark:text-red-400"
          }`}
        >
          {label}
        </span>
        <div className="flex-1 h-px bg-[#990011]/35 dark:bg-red-400/40" />
      </div>
    )
  }),
)

UnreadDivider.displayName = "UnreadDivider"

export default UnreadDivider
