import React from "react"
import { AlertTriangle, Ticket, X } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getNumberLocale } from "../../utils/offerFormatters"
import Modal from "@/shared/components/ui/Modal"

const ExchangeConfirmModal = ({
  isOpen,
  onClose,
  voucher,
  availablePoints = 0,
  onConfirm,
  isProcessing = false,
  ineligibleReason = null,
  missingPoints = null,
}) => {
  const { t, language } = useLanguage()
  const pt = t.pointsAndOffers || {}
  const cf = pt.modals?.confirm || {}
  const cm = pt.confirmModal || {}

  if (!voucher) return null

  const isIneligible = Boolean(ineligibleReason)
  const voucherName = voucher.title || voucher.name || ""
  const cost = voucher.pointsRequired || 0
  const remaining = Math.max(0, availablePoints - cost)

  if (isIneligible) {
    const missing = Number(missingPoints) > 0 ? Number(missingPoints) : 0
    const reasonText = String(ineligibleReason)
    const formattedMissing = missing.toLocaleString(getNumberLocale(language))
    const showMissingLine =
      missing > 0 &&
      !reasonText.includes(String(missing)) &&
      !reasonText.includes(formattedMissing)
    const ineligibleTitle =
      cm.ineligibleTitle || "Chưa đủ điều kiện đổi voucher"

    return (
      <Modal
        open={isOpen}
        onClose={onClose}
        ariaLabel={ineligibleTitle}
        showCloseButton={false}
        fullScreenOnMobile={false}
        bodyClassName="p-0 !mb-0"
        className="max-w-md w-full rounded-2xl border border-gray-100 dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] shadow-2xl"
      >
        <div className="flex items-center justify-between p-5 pb-3 border-b border-gray-100 dark:border-[#272727]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-amber-50 dark:bg-amber-950/40 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <AlertTriangle size={18} />
            </div>
            <h3 className="text-base font-bold text-gray-900 dark:text-white">
              {ineligibleTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={cm.close || "Đóng"}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-white rounded-full p-1 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 pt-4 space-y-4">
          {voucherName ? (
            <p className="text-sm font-semibold text-gray-900 dark:text-white">
              {voucherName}
            </p>
          ) : null}
          <p className="text-sm text-gray-600 dark:text-neutral-300">
            {reasonText}
          </p>
          {showMissingLine ? (
            <p className="text-sm font-medium text-[#990011] dark:text-red-400">
              {(
                cm.missingPoints ||
                "Bạn còn thiếu {{points}} điểm."
              ).replace("{{points}}", formattedMissing)}
            </p>
          ) : null}

          <div className="flex items-center justify-end pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#990011] hover:bg-[#85000f] active:bg-[#72000d] rounded-full shadow-sm hover:shadow transition cursor-pointer"
            >
              {cm.close || "Đóng"}
            </button>
          </div>
        </div>
      </Modal>
    )
  }

  const title = cm.titleWithName?.replace("{{name}}", voucherName)
    ? cm.titleWithName.replace("{{name}}", voucherName)
    : `Đổi voucher ${voucherName}?`

  const summaryText = (
    cm.deductSummary ||
    "Hệ thống trừ {{cost}} điểm. Số điểm còn lại sau khi đổi: {{remaining}}."
  )
    .replace("{{cost}}", String(cost))
    .replace("{{remaining}}", String(remaining))

  return (
    <Modal
      open={isOpen}
      onClose={isProcessing ? () => {} : onClose}
      ariaLabel={cm.title || cf.title || "Xác nhận đổi Voucher"}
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
            {title}
          </h3>
        </div>
        {!isProcessing && (
          <button
            type="button"
            onClick={onClose}
            aria-label={cm.cancel || cf.cancel || "Hủy"}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-white rounded-full p-1 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        )}
      </div>

      <div className="p-5 pt-3 space-y-4">
        <p className="text-xs text-gray-500 dark:text-neutral-400">
          {summaryText}
        </p>

        {/* Details Box */}
        <div className="bg-gray-50/80 dark:bg-[#242424] rounded-xl p-4 border border-gray-100 dark:border-[#3F3F3F] text-xs sm:text-sm space-y-2.5">
          <div className="flex justify-between items-start gap-4">
            <span className="text-gray-500 dark:text-neutral-400 shrink-0">
              {cf.voucherLabel || cm.voucherLabel || "Voucher"}
            </span>
            <span className="font-semibold text-gray-900 dark:text-white text-right">
              {voucherName}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-gray-500 dark:text-neutral-400">
              {cf.availablePoints || cm.availablePoints || "Điểm hiện có"}
            </span>
            <span className="font-medium text-gray-800 dark:text-neutral-200">
              {availablePoints.toLocaleString(getNumberLocale(language))}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-gray-500 dark:text-neutral-400">
              {cf.deductPoints || cm.deductPoints || "Điểm cần trừ"}
            </span>
            <span className="font-bold text-[#990011] dark:text-red-400">
              -{cost.toLocaleString(getNumberLocale(language))}
            </span>
          </div>

          <div className="border-t border-gray-200/80 dark:border-[#3F3F3F] pt-2 flex justify-between items-center">
            <span className="font-semibold text-gray-700 dark:text-neutral-300">
              {cf.remainingPoints || cm.remainingPoints || "Điểm còn lại"}
            </span>
            <span className="font-bold text-emerald-700 dark:text-emerald-400 text-base">
              {remaining.toLocaleString(getNumberLocale(language))}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={isProcessing}
            onClick={onClose}
            className="px-5 py-2 text-xs sm:text-sm font-semibold text-[#990011] dark:text-red-400 border border-[#990011]/40 dark:border-red-400/40 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-full transition disabled:opacity-50 cursor-pointer"
          >
            {cf.cancel || cm.cancel || "Hủy"}
          </button>
          <button
            type="button"
            disabled={isProcessing}
            onClick={onConfirm}
            className="px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#990011] hover:bg-[#85000f] active:bg-[#72000d] rounded-full shadow-sm hover:shadow transition disabled:opacity-50 cursor-pointer"
          >
            {cf.confirmBtn || cm.confirmBtn || "Xác nhận đổi"}
          </button>
        </div>
      </div>
    </Modal>
  )
}

export default ExchangeConfirmModal
