import React from "react"
import { WifiOff, PackageX } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import Modal from "@/shared/components/ui/Modal"

const ExchangeErrorModal = ({
  isOpen,
  errorType = "network", // "network" | "out_of_stock"
  errorCode = "ERR-CONNECT-FAIL",
  onClose,
  onRetry,
  onChooseAnother,
}) => {
  const { t } = useLanguage()
  const pt = t.pointsAndOffers || {}
  const er = pt.modals?.error || {}

  const isNetwork = errorType === "network"
  const errorCodeText = er.errorCode
    ? er.errorCode.replace("{{code}}", errorCode || "ERR-CONNECT-FAIL")
    : `Mã lỗi: ${errorCode || "ERR-CONNECT-FAIL"}`

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      ariaLabel={
        isNetwork
          ? er.networkTitle || "Không thể kết nối"
          : er.outOfStockTitle || "Ưu đãi vừa hết lượt"
      }
      showCloseButton={false}
      fullScreenOnMobile={false}
      bodyClassName="p-0 !mb-0"
      className="max-w-sm w-full rounded-2xl border border-transparent dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] shadow-2xl"
    >
      <div className="p-6 sm:p-7 flex flex-col items-center text-center">
        {isNetwork ? (
          <>
            {/* Network Disconnect Icon in Light Blue */}
            <div className="w-14 h-14 rounded-full bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center text-blue-500 dark:text-blue-400 mb-4 shadow-sm">
              <WifiOff size={28} />
            </div>

            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1.5">
              {er.networkTitle || "Không thể kết nối"}
            </h3>
            <p className="text-xs text-gray-500 dark:text-neutral-400 mb-4 leading-relaxed">
              {er.networkDesc || "Có lỗi kỹ thuật hoặc mất kết nối mạng. Điểm của bạn không bị trừ. Vui lòng thử lại sau."}
            </p>

            <div className="bg-gray-50 dark:bg-[#242424] border border-gray-100 dark:border-[#3F3F3F] rounded-lg px-3 py-1.5 text-[11px] font-mono text-gray-500 dark:text-neutral-400 mb-6">
              {errorCodeText}
            </div>

            <div className="w-full grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onClose}
                className="py-2.5 px-3 text-xs sm:text-sm font-medium text-gray-700 dark:text-neutral-200 bg-white dark:bg-[#242424] border border-gray-200 dark:border-[#3F3F3F] hover:bg-gray-50 dark:hover:bg-[#2c2c2c] rounded-xl transition cursor-pointer"
              >
                {er.closeBtn || "Đóng"}
              </button>
              <button
                type="button"
                onClick={onRetry}
                className="py-2.5 px-3 text-xs sm:text-sm font-semibold text-white bg-[#990011] hover:bg-[#85000f] rounded-xl shadow-sm transition cursor-pointer"
              >
                {er.retryBtn || "Thử lại"}
              </button>
            </div>
          </>
        ) : (
          <>
            {/* Out of Stock Empty Chest/Box in Light Amber */}
            <div className="w-14 h-14 rounded-full bg-amber-50 dark:bg-amber-950/40 flex items-center justify-center text-amber-500 dark:text-amber-400 mb-4 shadow-sm">
              <PackageX size={28} />
            </div>

            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1.5">
              {er.outOfStockTitle || "Ưu đãi vừa hết lượt"}
            </h3>
            <p className="text-xs text-gray-500 dark:text-neutral-400 mb-6 leading-relaxed">
              {er.outOfStockDesc || "Rất tiếc, Voucher này đã hết lượt quy đổi trong khi bạn xác nhận! Điểm của bạn không bị trừ."}
            </p>

            <div className="w-full grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onClose}
                className="py-2.5 px-3 text-xs sm:text-sm font-medium text-gray-700 dark:text-neutral-200 bg-white dark:bg-[#242424] border border-gray-200 dark:border-[#3F3F3F] hover:bg-gray-50 dark:hover:bg-[#2c2c2c] rounded-xl transition cursor-pointer"
              >
                {er.closeBtn || "Đóng"}
              </button>
              <button
                type="button"
                onClick={onChooseAnother || onClose}
                className="py-2.5 px-3 text-xs sm:text-sm font-semibold text-white bg-[#990011] hover:bg-[#85000f] rounded-xl shadow-sm transition cursor-pointer"
              >
                {er.chooseAnotherBtn || "Chọn ưu đãi khác"}
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}

export default ExchangeErrorModal
