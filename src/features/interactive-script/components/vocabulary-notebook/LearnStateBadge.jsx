import React from "react"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  GALAXY_STATE_COLORS,
  GALAXY_STATE_LABELS,
} from "@/features/vocabulary-galaxy/core/galaxyState"

/**
 * Nhãn trạng thái học của 1 từ (Chưa học / Đang học / Đã thuộc / Nhớ lâu dài),
 * cùng màu với sao trên Ngân hà từ vựng.
 */
const LearnStateBadge = ({ state = 0, className = "" }) => {
  const { t } = useLanguage()
  const label = t?.vocabularyGalaxy?.states?.[state] || GALAXY_STATE_LABELS[state]

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded border border-border dark:border-[#3F3F3F] px-2 py-0.5 text-xs font-semibold text-[#4B5563] dark:text-neutral-300 ${className}`}
    >
      <span
        aria-hidden="true"
        className="h-2 w-2 rounded-full"
        style={{ background: GALAXY_STATE_COLORS[state] }}
      />
      {label}
    </span>
  )
}

export default LearnStateBadge
