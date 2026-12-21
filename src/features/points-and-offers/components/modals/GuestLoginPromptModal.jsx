import React from "react"
import { Lock } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import Modal from "@/shared/components/ui/Modal"

const GuestLoginPromptModal = ({
  isOpen,
  onClose,
  voucher,
  onLogin,
  onRegister,
}) => {
  const { t } = useLanguage()
  const pt = t.pointsAndOffers || {}
  const gl = pt.guestLoginModal || {}
  const voucherTitle = voucher?.title || voucher?.name || ""

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      ariaLabel={gl.title || "Đăng nhập để đổi voucher"}
      showCloseButton={false}
      fullScreenOnMobile={false}
      bodyClassName="p-0 !mb-0"
      className="max-w-sm w-full rounded-3xl border border-gray-100 dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] shadow-2xl"
    >
      <div className="flex flex-col items-center text-center gap-4 p-6 sm:p-7">
        <div className="w-14 h-14 rounded-full bg-rose-50 dark:bg-rose-950/40 text-[#990011] dark:text-red-400 mx-auto flex items-center justify-center">
          <Lock size={26} />
        </div>

        <div className="space-y-1.5">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">
            {gl.title || "Đăng nhập để đổi voucher"}
          </h3>
          <p className="text-sm text-gray-500 dark:text-neutral-400">
            {gl.description ||
              "Sau khi đăng nhập, bạn sẽ quay lại voucher này."}
          </p>
        </div>

        {voucherTitle ? (
          <span className="inline-flex max-w-full items-center truncate rounded-full bg-rose-50 dark:bg-rose-950/40 px-3 py-1 text-xs font-medium text-[#990011] dark:text-red-300">
            {voucherTitle}
          </span>
        ) : null}

        <div className="w-full flex flex-col gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onLogin?.()}
            className="w-full px-5 py-2.5 text-sm font-semibold text-white bg-[#990011] hover:bg-[#85000f] active:bg-[#72000d] rounded-full shadow-sm hover:shadow transition cursor-pointer"
          >
            {gl.loginBtn || "Đăng nhập"}
          </button>
          <button
            type="button"
            onClick={() => onRegister?.()}
            className="w-full px-5 py-2.5 text-sm font-semibold text-[#990011] dark:text-red-400 border border-[#990011] dark:border-red-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-full transition cursor-pointer"
          >
            {gl.registerBtn || "Đăng ký"}
          </button>
          <button
            type="button"
            onClick={() => onClose?.()}
            className="w-full px-5 py-2.5 text-sm font-medium text-gray-600 dark:text-neutral-300 border border-gray-200 dark:border-[#3F3F3F] hover:bg-gray-50 dark:hover:bg-[#272727] rounded-full transition cursor-pointer"
          >
            {gl.laterBtn || "Để sau"}
          </button>
        </div>
      </div>
    </Modal>
  )
}

export default GuestLoginPromptModal
