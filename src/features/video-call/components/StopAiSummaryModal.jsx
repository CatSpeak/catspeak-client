import React, { useState } from "react"
import Modal from "@/shared/components/ui/Modal"
import { useLanguage } from "@/shared/context/LanguageContext"
import PillButton from "@/shared/components/ui/buttons/PillButton"

const StopAiSummaryModal = ({ open, onClose, onConfirm, isPending = false }) => {
  const { t } = useLanguage()
  const [deleteAssets, setDeleteAssets] = useState(false)
  const [wasOpen, setWasOpen] = useState(open)

  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setDeleteAssets(false)
    }
  }

  const copy = t?.rooms?.videoCall?.aiSummary || {}

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={copy.stopModalTitle || "Tắt AI Ghi chú & Tóm tắt?"}
      fullScreenOnMobile={false}
      className="rounded-3xl border border-border dark:border-[#3F3F3F]"
      footer={
        <div className="flex items-center justify-end gap-2">
          <PillButton
            onClick={onClose}
            variant="secondary"
            disabled={isPending}
          >
            {copy.stopModalCancel || "Tiếp tục bật"}
          </PillButton>
          <PillButton
            data-testid="confirm-stop-ai-summary"
            onClick={() => onConfirm?.(deleteAssets)}
            variant="primary"
            loading={isPending}
            className="!border-transparent !text-white"
          >
            {copy.stopModalConfirm || "Tắt AI Ghi chú"}
          </PillButton>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm leading-relaxed text-neutral-700 dark:text-neutral-200">
          {copy.stopModalDescription ||
            "AI sẽ ngừng lắng nghe hội thoại mới trong phòng. Dữ liệu phiên họp luôn tự động xóa khi phòng kết thúc."}
        </p>

        <label className="flex items-start gap-2.5 rounded-xl border border-neutral-200 dark:border-[#3F3F3F] bg-neutral-50 dark:bg-[#252525] px-3 py-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={deleteAssets}
            onChange={(e) => setDeleteAssets(e.target.checked)}
            disabled={isPending}
            className="mt-0.5 h-4 w-4 rounded border-neutral-300 text-[#990011] focus:ring-[#990011] accent-[#990011]"
          />
          <span className="text-sm text-neutral-800 dark:text-neutral-100">
            {copy.deleteAssetsLabel ||
              "Xóa toàn bộ nội dung AI đã nghe trước đó"}
          </span>
        </label>
      </div>
    </Modal>
  )
}

export default StopAiSummaryModal
