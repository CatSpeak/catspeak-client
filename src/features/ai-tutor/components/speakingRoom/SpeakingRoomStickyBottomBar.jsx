import React, { useRef } from "react"
import { useSidebar } from "@/shared/context/SidebarContext"
import { useLanguage } from "@/shared/context/LanguageContext"
import useStickyFabOffset from "@/shared/hooks/useStickyFabOffset"

const fillTemplate = (template, values) =>
  Object.entries(values).reduce(
    (text, [key, value]) => text.replaceAll(`{{${key}}}`, String(value)),
    template,
  )

const SpeakingRoomStickyBottomBar = ({
  selectedTopic,
  onStartSpeaking,
  isQuotaExceeded = false,
}) => {
  const { isDesktopExpanded } = useSidebar()
  const { t } = useLanguage()
  const barRef = useRef(null)
  const stickyText = t?.aiTutor?.speakingRoom?.sticky || {}

  useStickyFabOffset(barRef, Boolean(selectedTopic))

  if (!selectedTopic) return null

  // Extract Chinese title
  const chineseSubtitle = selectedTopic.sub
    ? selectedTopic.sub.split("·")[0]?.trim()
    : ""
  const selectedLabel = fillTemplate(
    stickyText.selected || "Đã chọn: {{title}}",
    {
      title: `${selectedTopic.title}${
        chineseSubtitle ? ` (${chineseSubtitle})` : ""
      }`,
    },
  )

  return (
    <div ref={barRef} className={`pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 sm:px-6 sm:pt-4 lg:transition-[left] lg:duration-200 ${isDesktopExpanded ? "lg:left-[352px]" : "lg:left-[72px]"}`}>
      <div className="pointer-events-auto mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-2 rounded-2xl border border-slate-200 dark:border-[#3F3F3F] bg-white/95 dark:bg-[#1A1A1A]/95 p-2.5 shadow-xl sm:flex-row sm:gap-4 sm:p-4">
        {/* Left summary */}
        <div className="flex flex-col items-center sm:items-start text-center sm:text-left space-y-0.5">
          <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-slate-900 dark:text-white min-w-0 max-w-full">
            <span
              className={`w-2.5 h-2.5 shrink-0 rounded-full ${
                isQuotaExceeded ? "bg-amber-500" : "bg-[#990011] dark:bg-red-500"
              }`}
            />
            <span className={`line-clamp-1 sm:line-clamp-none ${isQuotaExceeded ? "text-amber-800 dark:text-amber-400" : "text-[#990011] dark:text-red-400"}`}>
              {selectedLabel} · {stickyText.turns || "4-6 câu"}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-neutral-400">
            {isQuotaExceeded
              ? stickyText.quotaExceededDetail ||
                "Bạn đã dùng hết hạn mức hôm nay (2/2 buổi). Nâng cấp để tiếp tục."
              : stickyText.quotaNote ||
                "Trừ 1 buổi vào hạn mức sau khi hoàn thành phiên luyện nói"}
          </p>
        </div>

        {/* Right CTA Button */}
        <button
          type="button"
          onClick={onStartSpeaking}
          disabled={isQuotaExceeded}
          className={`w-full sm:w-auto px-8 py-2.5 sm:py-3.5 rounded-xl font-bold text-sm sm:text-base tracking-wide uppercase transition-all whitespace-nowrap ${
            isQuotaExceeded
              ? "bg-slate-300 dark:bg-[#272727] text-slate-500 dark:text-neutral-400 cursor-not-allowed shadow-none active:scale-100"
              : "bg-[#990011] hover:bg-[#85000f] text-white shadow-lg shadow-rose-950/20 active:scale-95 cursor-pointer"
          }`}
          title={
            isQuotaExceeded
              ? stickyText.upgradeHint ||
                "Bạn đã dùng hết hạn mức hôm nay. Vui lòng nâng cấp gói."
              : stickyText.start || "Bắt đầu luyện nói ngay"
          }
        >
          {isQuotaExceeded
            ? stickyText.outOfQuota || "Hết hạn mức hôm nay"
            : stickyText.start || "Bắt đầu luyện nói ngay"}
        </button>
      </div>
    </div>
  )
}

export default SpeakingRoomStickyBottomBar
