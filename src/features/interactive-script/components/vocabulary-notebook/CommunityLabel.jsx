import React from "react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { LANGUAGE_CONFIG } from "@/features/navigation/config/languages"

/** Flag + name of the community whose words are being shown. */
const CommunityLabel = ({ community, className = "" }) => {
  const { t } = useLanguage()
  const config = LANGUAGE_CONFIG.find((item) => item.code === community)
  if (!config) return null

  const languageName = t.header?.languages?.[community] || config.fallbackLabel
  const label = (
    t.vocabularyNotebook?.communityLabel || "{{language}}"
  ).replace("{{language}}", languageName)

  return (
    <span
      className={`inline-flex items-center gap-2 self-start rounded-full border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] py-1 pl-1 pr-3 text-sm font-medium text-gray-700 dark:text-neutral-200 ${className}`}
    >
      <img
        src={config.flag}
        alt=""
        className="h-5 w-5 rounded-full object-cover"
        draggable={false}
      />
      {label}
    </span>
  )
}

export default CommunityLabel
