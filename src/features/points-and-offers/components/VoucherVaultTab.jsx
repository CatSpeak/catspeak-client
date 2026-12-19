import React from "react"
import { Ticket, ArrowRight, AlertTriangle, RotateCw } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import WorkspaceGuestPrompt from "@/features/navigation/components/WorkspaceGuestPrompt"
import VaultVoucherItem from "./VaultVoucherItem"

const VoucherVaultTab = ({
  vaultVouchers = [],
  vaultCounts = { unused: 0, used: 0, expired: 0 },
  activeSubTab = "unused",
  onSubTabChange,
  onCopyCode,
  onUseNow,
  onGoToExchange,
  isLoading = false,
  isError = false,
  onRetry,
  isAuthenticated = true,
}) => {
  const { t } = useLanguage()
  const pt = t.pointsAndOffers || {}
  const vt = pt.vault || {}

  if (isAuthenticated === false) {
    return <WorkspaceGuestPrompt feature="points" />
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Sub-tab pills */}
      <div className="flex items-center gap-2 border-b border-gray-200/80 dark:border-[#3F3F3F] pb-3">
        <button
          type="button"
          onClick={() => onSubTabChange("unused")}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
            activeSubTab === "unused"
              ? "bg-[#990011] text-white shadow-sm"
              : "bg-gray-100 dark:bg-[#272727] text-gray-600 dark:text-neutral-300 hover:bg-gray-200/70 dark:hover:bg-[#333]"
          }`}
        >
          {vt.subTabs?.unused || "Chưa dùng"}{" "}
          {!isError && vaultCounts?.unused !== undefined
            ? `(${vaultCounts.unused})`
            : ""}
        </button>

        <button
          type="button"
          onClick={() => onSubTabChange("used")}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
            activeSubTab === "used"
              ? "bg-[#990011] text-white shadow-sm"
              : "bg-gray-100 dark:bg-[#272727] text-gray-600 dark:text-neutral-300 hover:bg-gray-200/70 dark:hover:bg-[#333]"
          }`}
        >
          {vt.subTabs?.used || "Đã dùng"}{" "}
          {!isError && vaultCounts?.used !== undefined
            ? `(${vaultCounts.used})`
            : ""}
        </button>

        <button
          type="button"
          onClick={() => onSubTabChange("expired")}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
            activeSubTab === "expired"
              ? "bg-[#990011] text-white shadow-sm"
              : "bg-gray-100 dark:bg-[#272727] text-gray-600 dark:text-neutral-300 hover:bg-gray-200/70 dark:hover:bg-[#333]"
          }`}
        >
          {vt.subTabs?.expired || "Hết hạn"}{" "}
          {!isError && vaultCounts?.expired !== undefined
            ? `(${vaultCounts.expired})`
            : ""}
        </button>
      </div>

      {isError ? (
        <div className="bg-white dark:bg-[#1A1A1A] border border-rose-200 dark:border-rose-900/40 rounded-2xl p-12 text-center shadow-sm">
          <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/40 flex items-center justify-center text-rose-600 dark:text-rose-400 mx-auto mb-3">
            <AlertTriangle size={24} />
          </div>
          <h4 className="text-base font-bold text-gray-800 dark:text-white mb-1">
            {vt.error?.loadTitle || "Không thể tải kho voucher"}
          </h4>
          <p className="text-xs text-gray-500 dark:text-neutral-400 max-w-sm mx-auto mb-5">
            {vt.error?.loadDesc ||
              "Đã xảy ra lỗi khi tải kho voucher của bạn. Vui lòng thử lại."}
          </p>
          <button
            type="button"
            onClick={() => onRetry?.()}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#990011] hover:bg-[#85000f] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-sm transition cursor-pointer"
          >
            <RotateCw size={15} />
            <span>{pt.modals?.error?.retryBtn || "Thử lại"}</span>
          </button>
        </div>
      ) : isLoading ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white dark:bg-[#1A1A1A] border border-gray-200/90 dark:border-[#3F3F3F] rounded-2xl p-5 h-28 flex items-center justify-between shadow-sm"
            >
              <div className="flex items-center gap-4 flex-1">
                <div className="w-12 h-12 rounded-xl bg-gray-200 dark:bg-[#272727] shrink-0" />
                <div className="space-y-2 flex-1">
                  <div className="h-4 bg-gray-200 dark:bg-[#272727] rounded w-1/3" />
                  <div className="h-3 bg-gray-100 dark:bg-[#242424] rounded w-1/2" />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-9 w-24 bg-gray-200 dark:bg-[#272727] rounded-xl" />
                <div className="h-9 w-20 bg-gray-200 dark:bg-[#272727] rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      ) : vaultVouchers.length > 0 ? (
        <div className="space-y-4">
          {vaultVouchers.map((voucher) => (
            <VaultVoucherItem
              key={voucher.id}
              voucher={voucher}
              onCopyCode={onCopyCode}
              onUseNow={onUseNow}
            />
          ))}
        </div>
      ) : (
        <div className="bg-white dark:bg-[#1A1A1A] border border-gray-200/90 dark:border-[#3F3F3F] rounded-2xl p-12 text-center shadow-sm">
          <div className="w-14 h-14 rounded-full bg-rose-50 dark:bg-rose-950/40 flex items-center justify-center text-[#990011] dark:text-red-400 mx-auto mb-3">
            <Ticket size={28} />
          </div>
          <h4 className="text-base font-bold text-gray-800 dark:text-white mb-1">
            {vt.empty?.title || "Chưa có voucher nào trong mục này"}
          </h4>
          <p className="text-xs text-gray-500 dark:text-neutral-400 max-w-sm mx-auto mb-5 leading-relaxed">
            {vt.empty?.subtitle || "Bạn có thể tích lũy điểm thưởng qua các hoạt động học tập và đổi ngay những ưu đãi hấp dẫn."}
          </p>
          <button
            type="button"
            onClick={onGoToExchange}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#990011] hover:bg-[#85000f] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-sm transition cursor-pointer"
          >
            <span>{vt.empty?.exploreAction || "Khám phá kho ưu đãi"}</span>
            <ArrowRight size={15} />
          </button>
        </div>
      )}
    </div>
  )
}

export default VoucherVaultTab
