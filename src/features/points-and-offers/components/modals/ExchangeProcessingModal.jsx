import React from "react"
import { useLanguage } from "@/shared/context/LanguageContext"
import Modal from "@/shared/components/ui/Modal"

const ExchangeProcessingModal = ({ isOpen }) => {
  const { t } = useLanguage()
  const pt = t.pointsAndOffers || {}
  const pr = pt.modals?.processing || {}

  return (
    <Modal
      open={isOpen}
      onClose={() => {}}
      ariaLabel={pr.title || "Đang xử lý đổi voucher"}
      showCloseButton={false}
      fullScreenOnMobile={false}
      bodyClassName="p-0 !mb-0"
      className="max-w-sm w-full rounded-2xl border border-transparent dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] shadow-2xl"
    >
      <div className="p-8 flex flex-col items-center justify-center text-center" role="status" aria-live="polite">
        {/* Animated Spinner with gradient accent */}
        <div className="relative w-16 h-16 mb-5 flex items-center justify-center">
          <div className="w-16 h-16 rounded-full border-4 border-rose-100 dark:border-rose-950/40 border-t-[#990011] dark:border-t-red-400 animate-spin" />
        </div>

        <h3 className="text-base font-bold text-gray-900 dark:text-white mb-1">
          {pr.title || "Đang xử lý đổi voucher..."}
        </h3>
        <p className="text-xs text-gray-500 dark:text-neutral-400">
          {pr.subtitle || "Vui lòng đợi trong giây lát và không đóng cửa sổ này"}
        </p>
      </div>
    </Modal>
  )
}

export default ExchangeProcessingModal