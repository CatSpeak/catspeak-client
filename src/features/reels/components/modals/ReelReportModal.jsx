import React from "react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useReportReelMutation } from "@/store/api/reelsApi"
import ContentReportModal from "@/shared/components/modals/ContentReportModal"

export default function ReelReportModal({ reel, onClose }) {
  const { t } = useLanguage()
  const lang = t?.catSpeak?.reels?.detail?.reportModal || {}
  const [reportReel, { isLoading }] = useReportReelMutation()

  const handleSubmit = async ({ category, reasonKey, description }) => {
    await reportReel({
      reelId: reel.id,
      category,
      reasonKey,
      description,
    }).unwrap()
  }

  return (
    <ContentReportModal
      open={true}
      onClose={onClose}
      onSubmit={handleSubmit}
      isLoading={isLoading}
      title={lang.title}
      question={lang.question}
    />
  )
}
