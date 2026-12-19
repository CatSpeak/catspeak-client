import React from "react"
import { Gamepad } from "lucide-react"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { useLanguage } from "@/shared/context/LanguageContext"
import PageTitle from "@/shared/components/ui/PageTitle"
import { LANGUAGE_CONFIG } from "@/features/navigation/config/languages"

/** Flag + name of the community whose words the notebook is showing. */
const CommunityLabel = ({ community }) => {
  const { t } = useLanguage()
  const config = LANGUAGE_CONFIG.find((item) => item.code === community)
  if (!config) return null

  const languageName = t.header?.languages?.[community] || config.fallbackLabel
  const label = (
    t.vocabularyNotebook?.communityLabel || "{{language}}"
  ).replace("{{language}}", languageName)

  return (
    <span className="inline-flex items-center gap-2 self-start rounded-full border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] py-1 pl-1 pr-3 text-sm font-medium text-gray-700 dark:text-neutral-200">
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

export const VocabularyNotebookHeader = ({ totalWords, community, onReview }) => {
  const { t } = useLanguage()
  const v = t.vocabularyNotebook

  //tạm thời không còn dùng
  // const breadcrumbItems = [
  //   { label: t.nav?.home || "Trang chủ", href: "/" },
  //   { label: v?.title || "Sổ từ vựng", href: "/workspace/vocabulary" },
  // ]

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <CommunityLabel community={community} />
          <p className="text-sm text-gray-500 dark:text-neutral-400">
            {v?.subtitle}
          </p>
        </div>

        <PillButton variant="primary" startIcon={<Gamepad />} onClick={onReview}>
          {v?.reviewNow}{" "}
          <span className="rounded-full shadow-faq-card px-3 py-1 bg-cath-red-400">
            {v?.wordCount?.replace("{{count}}", totalWords) ||
              `${totalWords} từ`}
          </span>
        </PillButton>
      </div>
    </div>
  )
}
