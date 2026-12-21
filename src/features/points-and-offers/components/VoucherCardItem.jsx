import React from "react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { formatDiscountSymbol, getLocalizedIneligibleReason, getNumberLocale } from "../utils/offerFormatters"

const VoucherCardItem = ({
  voucher,
  userPoints = 0,
  onRedeem,
  onViewDetail,
  compact = false,
  isAuthenticated = true,
}) => {
  const { t, language } = useLanguage()
  const pt = t.pointsAndOffers || {}
  const cd = pt.cards || {}
  const numberLocale = getNumberLocale(language)
  const pointsUnit = pt.guestPage?.pointsUnit || pt.overview?.stats?.pointsUnit || "điểm"

  if (!voucher) return null

  const title = voucher.title || voucher.name || ""
  const pointsRequired = voucher.pointsRequired ?? 0
  const discountSymbol = formatDiscountSymbol(voucher.discountType, language)

  const apiStatus = String(voucher.apiStatus || "").toLowerCase()
  const statusLower = String(voucher.status || "").toLowerCase()
  const isExpired = statusLower === "expired" || apiStatus === "expired"
  const isPaused = statusLower === "paused" || apiStatus === "paused"
  const isOutOfStock =
    (voucher.stock !== undefined && voucher.stock <= 0) ||
    statusLower === "out_of_stock" ||
    apiStatus === "out_of_stock" ||
    apiStatus === "outofstock"
  const isHardBlocked = isExpired || isPaused || isOutOfStock

  const isRedeemable =
    !isHardBlocked &&
    (voucher.isRedeemable !== undefined
      ? voucher.isRedeemable
      : userPoints >= pointsRequired)

  const missingPoints = Math.max(0, pointsRequired - (userPoints || 0))

  const noExpiryText = cd.noExpiry || "Không giới hạn"

  const compactExpiryText =
    voucher.expiryDate ||
    (voucher.validityDays > 0
      ? cd.validDays
        ? cd.validDays.replace("{{days}}", voucher.validityDays)
        : `Hạn ${voucher.validityDays} ngày`
      : voucher.isNeverExpired
        ? noExpiryText
        : cd.valid30Days || "Hạn 30 ngày")

  const fullExpiryText =
    voucher.expiryDate ||
    (voucher.validityDays > 0
      ? cd.validDaysFull
        ? cd.validDaysFull.replace("{{days}}", voucher.validityDays)
        : `Hạn sử dụng ${voucher.validityDays} ngày`
      : voucher.isNeverExpired
        ? noExpiryText
        : cd.valid30DaysShort || "HSD 30 ngày")

  const deadlineText = voucher.deadlineShort
    ? (cd.redeemDeadline || "Hạn đổi: {{date}}").replace("{{date}}", voucher.deadlineShort)
    : compact
      ? compactExpiryText
      : fullExpiryText

  // Compact preview cards keep the redeem action disabled when the logged-in
  // learner is not eligible yet; full catalogue cards stay clickable for
  // authenticated learners (except hard-blocked statuses) so the ineligible
  // modal can explain the reason / missing points (BR-UD-37).
  const redeemDisabled =
    isHardBlocked || (compact && isAuthenticated && !isRedeemable)

  let hintText = null
  if (isExpired) {
    hintText = cd.expired || "Hết hạn"
  } else if (isPaused) {
    hintText = cd.paused || "Tạm ngừng"
  } else if (isOutOfStock) {
    hintText = cd.outOfStock || "Hết hàng"
  } else if (isAuthenticated && !isRedeemable) {
    hintText = getLocalizedIneligibleReason(voucher, missingPoints, pt, language)
  }

  const redeemLabel = cd.redeemVoucher || "Đổi voucher"
  const viewDetailLabel = cd.viewDetail || "Xem chi tiết"

  return (
    <div
      className={`group relative bg-white dark:bg-[#1A1A1A] border border-gray-200/90 dark:border-[#3F3F3F] hover:border-rose-200 dark:hover:border-rose-900/40 rounded-2xl shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between ${
        compact ? "p-4" : "p-5"
      }`}
    >
      <div>
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-rose-50 dark:bg-rose-950/40 text-[#990011] dark:text-red-400 flex items-center justify-center font-bold shrink-0">
            {discountSymbol}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <h4
                className={`font-bold text-gray-900 dark:text-white line-clamp-2 ${
                  compact ? "text-sm" : "text-sm sm:text-base"
                }`}
              >
                {title}
              </h4>
              {voucher.badge ? (
                <span className="shrink-0 text-[11px] font-semibold text-[#990011] dark:text-red-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900/40 px-2 py-0.5 rounded-md">
                  {voucher.badge}
                </span>
              ) : null}
            </div>
            <p className="text-xs text-gray-400 dark:text-neutral-400 mt-1">
              {deadlineText}
            </p>
          </div>
        </div>

        {!compact &&
        (voucher.rawDescription || voucher.localizedConditions || voucher.description || voucher.conditions) ? (
          <p className="text-xs text-gray-500 dark:text-neutral-400 mt-2.5 line-clamp-2 leading-relaxed">
            {voucher.rawDescription || voucher.localizedConditions || voucher.description || voucher.conditions}
          </p>
        ) : null}
      </div>

      <div className="pt-3 mt-3 border-t border-gray-100 dark:border-[#272727] space-y-2.5">
        <div className="flex items-center justify-between gap-2 min-h-[26px]">
          <span className="bg-rose-50 dark:bg-rose-950/40 text-[#990011] dark:text-red-400 text-xs font-semibold px-2.5 py-1 rounded-full inline-flex items-center whitespace-nowrap shrink-0">
            {Number(pointsRequired).toLocaleString(numberLocale)} {pointsUnit}
          </span>
          {hintText ? (
            <p className="text-[11px] text-gray-400 dark:text-neutral-500 text-right truncate min-w-0">
              {hintText}
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => onViewDetail?.(voucher)}
            className="min-h-[38px] inline-flex items-center justify-center rounded-full border border-gray-200 dark:border-[#3F3F3F] bg-white dark:bg-[#242424] px-3.5 py-2 text-xs font-semibold text-gray-700 dark:text-neutral-200 hover:bg-gray-50 dark:hover:bg-[#2c2c2c] transition whitespace-nowrap cursor-pointer"
          >
            {viewDetailLabel}
          </button>

          <button
            type="button"
            disabled={redeemDisabled}
            onClick={() => {
              if (redeemDisabled) return
              onRedeem?.(voucher)
            }}
            className={`min-h-[38px] inline-flex items-center justify-center rounded-full px-4 py-2 text-xs font-semibold shadow-xs transition whitespace-nowrap ${
              redeemDisabled
                ? "bg-gray-100 dark:bg-[#272727] text-gray-400 dark:text-neutral-500 border border-gray-200 dark:border-[#3F3F3F] cursor-not-allowed"
                : `text-white bg-[#990011] hover:bg-[#7f000e] active:bg-[#72000d] cursor-pointer ${
                    isAuthenticated && !isRedeemable ? "opacity-90" : ""
                  }`
            }`}
          >
            {redeemLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

export default VoucherCardItem
