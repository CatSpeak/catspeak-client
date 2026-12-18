import React, { useState } from "react"
import { useLanguage } from "@/shared/context/LanguageContext"
import toast from "react-hot-toast"
import Modal from "@/shared/components/ui/Modal"
import PillButton from "@/shared/components/ui/buttons/PillButton"

const CONTENT_REPORT_REASON_KEYS = [
  "spam",
  "nudity",
  "hateSpeech",
  "violence",
  "illegalGoods",
  "bullying",
  "ipViolation",
  "eatingDisorders",
  "scam",
  "falseInfo",
]

export default function ContentReportModal({
  open = true,
  onClose,
  onSubmit,
  isLoading = false,
  title,
  question,
  duplicateErrorMessage,
  ownContentErrorMessage,
}) {
  const { t, language } = useLanguage()
  const lang = t?.catSpeak?.reels?.detail?.reportModal || {}
  const [reason, setReason] = useState("")
  const [description, setDescription] = useState("")

  const handleClose = () => {
    setReason("")
    setDescription("")
    onClose?.()
  }

  if (!open) return null

  const defaultDuplicateMsg =
    language === "vi"
      ? "Bạn đã báo cáo nội dung này trước đó rồi."
      : "You have already reported this content."
  const defaultOwnMsg =
    language === "vi"
      ? "Bạn không thể báo cáo nội dung của chính mình."
      : "You cannot report your own content."

  const handleSubmit = async (e) => {
    e?.preventDefault?.()
    if (!reason) {
      toast.error(lang.selectReasonError || "Please select a reason.")
      return
    }

    const category = lang.reasons?.[reason] || reason

    try {
      await onSubmit({
        category,
        reasonKey: reason,
        description: description.trim(),
      })
      toast.success(
        lang.success || "Thank you. We've received your report.",
      )
      handleClose()
    } catch (err) {
      const status = err?.status ?? err?.originalStatus
      if (status === 409) {
        toast.error(duplicateErrorMessage || defaultDuplicateMsg)
      } else if (status === 400) {
        toast.error(
          ownContentErrorMessage ||
            err?.data?.message ||
            defaultOwnMsg,
        )
      } else {
        toast.error(
          err?.data?.message ||
            lang.error ||
            "Failed to submit report. Please try again.",
        )
      }
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={title || lang.title || "Report"}
      fullScreenOnMobile={true}
      className="md:max-w-md w-full max-h-[100dvh]"
      bodyClassName="px-6 py-4 overflow-y-auto"
      footer={
        <div className="flex justify-end gap-3 px-2 pb-2">
          <PillButton
            onClick={handleClose}
            variant="secondary"
            className="!h-10 px-5"
          >
            {lang.cancel || "Cancel"}
          </PillButton>
          <PillButton
            onClick={handleSubmit}
            disabled={!reason || isLoading}
            loading={isLoading}
            loadingText={lang.submitting || "Submitting..."}
            className="!h-10 px-5"
          >
            {lang.submit || "Submit Report"}
          </PillButton>
        </div>
      }
    >
      <h3 className="font-medium mb-4 text-[15px] text-gray-900 dark:text-white">
        {question || lang.question || "Why are you reporting this content?"}
      </h3>
      <div className="space-y-1">
        {CONTENT_REPORT_REASON_KEYS.map((key) => {
          const reasonText = lang.reasons?.[key] || key
          return (
            <label
              key={key}
              className="flex items-center gap-3 p-2.5 hover:bg-gray-50 dark:hover:bg-[#272727] rounded-lg cursor-pointer transition-colors"
            >
              <input
                type="radio"
                name="content-report-reason"
                value={key}
                checked={reason === key}
                onChange={(e) => setReason(e.target.value)}
                className="w-4 h-4 text-cath-red-700 dark:text-red-400 focus:ring-cath-red-700 dark:focus:ring-red-400 accent-cath-red-700 dark:accent-red-400 cursor-pointer"
              />
              <span className="text-[14px] text-gray-800 dark:text-neutral-200">
                {reasonText}
              </span>
            </label>
          )
        })}
      </div>

      {reason && (
        <div className="mt-5 mb-2">
          <label className="block text-[14px] font-semibold mb-2 text-gray-900 dark:text-white">
            {lang.details || "Additional Details (Optional)"}
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#242424] text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-neutral-500 rounded-xl p-3 text-[14px] focus:outline-none focus:border-cath-red-500 dark:focus:border-red-400 transition-colors"
            rows={3}
            placeholder={
              lang.placeholder ||
              "Provide more context to help us understand..."
            }
          />
        </div>
      )}
    </Modal>
  )
}
