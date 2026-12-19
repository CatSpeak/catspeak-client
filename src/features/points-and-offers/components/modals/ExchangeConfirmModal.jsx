import React from "react"
import { Ticket, X } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import Modal from "@/shared/components/ui/Modal"

const ExchangeConfirmModal = ({
  isOpen,
  onClose,
  voucher,
  availablePoints = 0,
  onConfirm,
  isProcessing = false,
}) => {
  const { t } = useLanguage()
  const pt = t.pointsAndOffers || {}
  const cf = pt.modals?.confirm || {}

  if (!voucher) return null

  const cost = voucher.pointsRequired || 0
  const remaining = Math.max(0, availablePoints - cost)

  const promptText = cf.prompt
    ? cf.prompt.replace("{{points}}", cost.toLocaleString("vi-VN"))
    : `Bạn có chắc muốn dùng ${cost.toLocaleString("vi-VN")} điểm để đổi ưu đãi này không?`

  return (
    <Modal
      open={isOpen}
      onClose={isProcessing ? () => {} : onClose}
      ariaLabel={cf.title || "Xác nhận đổi Voucher"}
      showCloseButton={false}
      fullScreenOnMobile={false}
      bodyClassName="p-0 !mb-0"
      className="max-w-md w-full rounded-2xl border border-gray-100 dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between p-5 pb-3 border-b border-gray-100 dark:border-[#272727]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-rose-50 dark:bg-rose-950/40 flex items-center justify-center text-[#990011] dark:text-red-400">
            <Ticket size={18} />
          </div>
          <h3 className="text-base font-bold text-gray-900 dark:text-white">
            {cf.title || "Xác nhận đổi Voucher"}
          </h3>
        </div>
        {!isProcessing && (
          <button
            type="button"
            onClick={onClose}
            aria-label={cf.cancel || "Hủy"}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-white rounded-full p-1 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        )}
      </div>

      <div className="p-5 pt-3 space-y-4">
        <p className="text-xs text-gray-500 dark:text-neutral-400">
          {promptText}
        </p>

        {/* Details Box */}
        <div className="bg-gray-50/80 dark:bg-[#242424] rounded-xl p-4 border border-gray-100 dark:border-[#3F3F3F] text-xs sm:text-sm space-y-2.5">
          <div className="flex justify-between items-start gap-4">
            <span className="text-gray-500 dark:text-neutral-400 shrink-0">
              {cf.voucherLabel || "Voucher"}
            </span>
            <span className="font-semibold text-gray-900 dark:text-white text-right">
              {voucher.title || voucher.name}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-gray-500 dark:text-neutral-400">
              {cf.availablePoints || "Điểm hiện có"}
            </span>
            <span className="font-medium text-gray-800 dark:text-neutral-200">
              {availablePoints.toLocaleString("vi-VN")}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-gray-500 dark:text-neutral-400">
              {cf.deductPoints || "Điểm cần trừ"}
            </span>
            <span className="font-bold text-[#990011] dark:text-red-400">
              -{cost.toLocaleString("vi-VN")}
            </span>
          </div>

          <div className="border-t border-gray-200/80 dark:border-[#3F3F3F] pt-2 flex justify-between items-center">
            <span className="font-semibold text-gray-700 dark:text-neutral-300">
              {cf.remainingPoints || "Điểm còn lại"}
            </span>
            <span className="font-bold text-emerald-700 dark:text-emerald-400 text-base">
              {remaining.toLocaleString("vi-VN")}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={isProcessing}
            onClick={onClose}
            className="px-4 py-2 text-xs sm:text-sm font-medium text-gray-600 dark:text-neutral-300 hover:text-gray-800 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#272727] rounded-lg transition disabled:opacity-50 cursor-pointer"
          >
            {cf.cancel || "Hủy"}
          </button>
          <button
            type="button"
            disabled={isProcessing}
            onClick={onConfirm}
            className="px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#990011] hover:bg-[#85000f] active:bg-[#72000d] rounded-lg shadow-sm hover:shadow transition disabled:opacity-50 cursor-pointer"
          >
            {cf.confirmBtn || "Xác nhận đổi"}
          </button>
        </div>
      </div>
    </Modal>
  )
}

export default ExchangeConfirmModal