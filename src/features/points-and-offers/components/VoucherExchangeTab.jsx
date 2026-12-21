import React from "react"
import { Search, SlidersHorizontal, Sparkles, AlertTriangle, RotateCw } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import VoucherCardItem from "./VoucherCardItem"

const VoucherExchangeTab = ({
  vouchers = [],
  userPoints = 0,
  searchQuery = "",
  onSearchChange,
  categoryFilter = "all",
  onCategoryChange,
  typeFilter = "all",
  onTypeChange,
  onRedeemVoucher,
  onViewDetail,
  isLoading = false,
  isError = false,
  onRetry,
  isAuthenticated = true,
}) => {
  const { t } = useLanguage()
  const pt = t.pointsAndOffers || {}
  const ex = pt.exchange || {}

  // The "redeemable" filter only makes sense for authenticated learners with
  // a live points balance; hide it for guests.
  const abilityCategories = [
    { key: "all", label: ex.categories?.all || "Tất cả" },
    ...(isAuthenticated
      ? [
          {
            key: "redeemable",
            label: ex.categories?.redeemable || "Có thể đổi ngay",
          },
        ]
      : []),
  ]

  const typeCategories = [
    { key: "all", label: ex.types?.all || "Tất cả các loại" },
    { key: "percentage", label: ex.types?.percentage || "Giảm theo %" },
    { key: "fixed", label: ex.types?.fixed || "Giảm số tiền" },
  ]

  return (
    <div className="space-y-6 pb-10">
      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-[#1A1A1A] p-3.5 sm:p-4 rounded-2xl border border-gray-200/90 dark:border-[#3F3F3F] shadow-sm">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-neutral-400"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder={ex.searchPlaceholder || "Tìm kiếm voucher ưu đãi..."}
            className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm bg-gray-50/80 dark:bg-[#242424] border border-gray-200 dark:border-[#3F3F3F] text-gray-900 dark:text-white rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#990011]/20 focus:border-[#990011] transition placeholder:text-gray-400 dark:placeholder:text-neutral-500"
          />
        </div>

        {/* Categories Bar */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1 text-gray-400 dark:text-neutral-400 text-xs shrink-0 px-1 font-medium">
            <SlidersHorizontal size={14} />
            <span>{ex.filterLabel || "Lọc:"}</span>
          </div>

          {abilityCategories.map((cat) => {
            const isActive = categoryFilter === cat.key
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => onCategoryChange?.(cat.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  isActive
                    ? "bg-[#990011] text-white shadow-sm"
                    : "bg-gray-100 dark:bg-[#272727] text-gray-600 dark:text-neutral-300 hover:bg-gray-200/70 dark:hover:bg-[#333]"
                }`}
              >
                {cat.label}
              </button>
            )
          })}

          <div className="w-px h-4 bg-gray-300 dark:bg-[#3F3F3F] mx-1 hidden sm:block"></div>

          {typeCategories.map((cat) => {
            const isActive = typeFilter === cat.key
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => onTypeChange?.(cat.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  isActive
                    ? "bg-[#990011] text-white shadow-sm"
                    : "bg-gray-100 dark:bg-[#272727] text-gray-600 dark:text-neutral-300 hover:bg-gray-200/70 dark:hover:bg-[#333]"
                }`}
              >
                {cat.label}
              </button>
            )
          })}
        </div>
      </div>

      {isError ? (
        <div className="bg-white dark:bg-[#1A1A1A] border border-rose-200 dark:border-rose-900/40 rounded-2xl p-12 text-center shadow-sm">
          <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/40 flex items-center justify-center text-rose-600 dark:text-rose-400 mx-auto mb-3">
            <AlertTriangle size={24} />
          </div>
          <h4 className="text-base font-bold text-gray-800 dark:text-white mb-1">
            {ex.error?.loadTitle || "Không thể tải danh sách voucher"}
          </h4>
          <p className="text-xs text-gray-500 dark:text-neutral-400 max-w-sm mx-auto mb-5">
            {ex.error?.loadDesc ||
              "Đã xảy ra lỗi khi tải danh sách voucher. Vui lòng thử lại."}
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="bg-white dark:bg-[#1A1A1A] border border-gray-200/90 dark:border-[#3F3F3F] rounded-2xl p-5 h-44 flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-gray-200 dark:bg-[#272727]" />
                  <div className="space-y-1.5">
                    <div className="h-4 bg-gray-200 dark:bg-[#272727] rounded w-36" />
                    <div className="h-3 bg-gray-100 dark:bg-[#242424] rounded w-20" />
                  </div>
                </div>
                <div className="h-6 w-16 bg-gray-200 dark:bg-[#272727] rounded-full" />
              </div>
              <div className="h-3 bg-gray-100 dark:bg-[#242424] rounded w-5/6" />
              <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-[#272727]">
                <div className="h-5 bg-gray-200 dark:bg-[#272727] rounded w-20" />
                <div className="h-8 bg-gray-200 dark:bg-[#272727] rounded-xl w-24" />
              </div>
            </div>
          ))}
        </div>
      ) : vouchers.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {vouchers.map((voucher) => (
            <VoucherCardItem
              key={voucher.id}
              voucher={voucher}
              userPoints={userPoints}
              onRedeem={onRedeemVoucher}
              onViewDetail={onViewDetail}
              isAuthenticated={isAuthenticated}
            />
          ))}
        </div>
      ) : (
        <div className="bg-white dark:bg-[#1A1A1A] border border-gray-200/90 dark:border-[#3F3F3F] rounded-2xl p-12 text-center shadow-sm">
          <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-[#272727] flex items-center justify-center text-gray-400 dark:text-neutral-400 mx-auto mb-3">
            <Sparkles size={24} />
          </div>
          <h4 className="text-base font-bold text-gray-800 dark:text-white mb-1">
            {ex.empty?.title || "Không tìm thấy voucher phù hợp"}
          </h4>
          <p className="text-xs text-gray-500 dark:text-neutral-400 max-w-sm mx-auto">
            {ex.empty?.subtitle || "Hãy thử tìm kiếm với từ khóa khác hoặc chuyển danh mục bộ lọc."}
          </p>
        </div>
      )}
    </div>
  )
}

export default VoucherExchangeTab
