import React from "react"
import {
  Star,
  ArrowLeftRight,
  Clock,
  ArrowRight,
  UserPlus,
  Trophy,
  Ticket,
  GraduationCap,
  Sparkles,
  AlertTriangle,
  RotateCw,
  LogIn,
} from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getNumberLocale } from "../utils/offerFormatters"
import VoucherCardItem from "./VoucherCardItem"

const PointsOverviewTab = ({
  userPoints = {},
  earningMethods = [],
  pointHistory = [],
  redeemableVouchers = [],
  onNavigateTab,
  onRedeemVoucher,
  onViewDetail,
  isLoading = false,
  isError = false,
  onRetry,
  isAuthenticated = true,
  openAuthModal,
}) => {
  const { t, language } = useLanguage()
  const pt = t.pointsAndOffers || {}
  const ov = pt.overview || {}
  const guest = pt.guest || {}
  const isGuest = isAuthenticated === false

  // Show up to 5 recent activities as per FE integration guidelines
  const recentActivities = pointHistory.slice(0, 5)

  const getLocalizedActivityTitle = (act) => {
    if (act.title === "Tích lũy điểm" || act.title === "Points Earned") {
      return ov.recentActivities?.earnedPoints || act.title
    }
    if (act.title === "Sử dụng điểm" || act.title === "Points Used") {
      return ov.recentActivities?.spentPoints || act.title
    }
    return act.title
  }

  const getLocalizedActivitySubtitle = (act) => {
    if (act.subtitle === "Tích lũy hoàn tất") {
      return ov.recentActivities?.earnCompleted || act.subtitle
    }
    if (act.subtitle === "Đổi voucher") {
      return ov.recentActivities?.redeemVoucher || act.subtitle
    }
    if (
      act.subtitle === "Điểm hết hạn" ||
      act.subtitle === "Điểm thưởng hết hạn"
    ) {
      return ov.recentActivities?.expiredPoints || act.subtitle
    }
    return act.subtitle
  }

  const getLocalizedMethod = (method) => {
    if (method.id === "earn-review" && ov.earningMethods?.review) {
      return {
        title: ov.earningMethods.review.title || method.title,
        subtitle: ov.earningMethods.review.subtitle || method.subtitle,
      }
    }
    if (method.id === "earn-referral" && ov.earningMethods?.referral) {
      return {
        title: ov.earningMethods.referral.title || method.title,
        subtitle: ov.earningMethods.referral.subtitle || method.subtitle,
      }
    }
    if (method.id === "earn-milestone" && ov.earningMethods?.milestone) {
      return {
        title: ov.earningMethods.milestone.title || method.title,
        subtitle: ov.earningMethods.milestone.subtitle || method.subtitle,
      }
    }
    if (method.id === "earn-teacher-review" && ov.earningMethods?.teacherReview) {
      return {
        title: ov.earningMethods.teacherReview.title || method.title,
        subtitle: ov.earningMethods.teacherReview.subtitle || method.subtitle,
      }
    }
    return { title: method.title, subtitle: method.subtitle }
  }

  const earningMethodsSection = (
    <div>
      <h3 className="text-base font-bold text-gray-900 dark:text-white mb-4">
        {ov.earningMethods?.title || "Cách nhận điểm"}
      </h3>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
        {earningMethods.map((method) => {
          let IconComponent = Star
          let iconBg = "bg-[#990011]"
          if (method.icon === "user-plus") {
            IconComponent = UserPlus
            iconBg = "bg-blue-600"
          } else if (method.icon === "trophy") {
            IconComponent = Trophy
            iconBg = "bg-amber-500"
          }

          const localized = getLocalizedMethod(method)

          return (
            <div
              key={method.id}
              className="bg-white dark:bg-[#1A1A1A] border border-gray-200/90 dark:border-[#3F3F3F] rounded-2xl p-5 sm:p-6 text-center shadow-sm flex flex-col items-center justify-between"
            >
              <div className="flex flex-col items-center">
                <div
                  className={`w-12 h-12 rounded-full ${iconBg} text-white flex items-center justify-center shadow-sm mb-3`}
                >
                  <IconComponent size={22} />
                </div>
                <h4 className="font-bold text-gray-900 dark:text-white text-sm mb-1">
                  {localized.title}
                </h4>
                <p className="text-xs text-gray-500 dark:text-neutral-400 mb-3">
                  {localized.subtitle}
                </p>
              </div>

              <span className="inline-block text-xs font-semibold text-[#990011] dark:text-red-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200/90 dark:border-rose-900/40 px-3 py-1 rounded-full">
                +{method.points} {ov.stats?.pts || "pts"}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )

  const voucherPreviewSection = (
    <div>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <h3 className="text-base font-bold text-gray-900 dark:text-white">
            {isGuest
              ? guest.offersTitle || "Ưu đãi đang có"
              : ov.readyToRedeem?.title || "Có thể đổi ngay"}
          </h3>
          {!isGuest && (
            <span className="text-xs font-semibold text-gray-600 dark:text-neutral-300 bg-gray-100 dark:bg-[#272727] px-2 py-0.5 rounded-md flex items-center gap-1">
              <span>{userPoints.availablePoints ?? 0}</span>
              <Star size={12} className="fill-amber-500 text-amber-500" />
            </span>
          )}
        </div>

        {!isGuest && (
          <button
            type="button"
            onClick={() => onNavigateTab("exchange")}
            className="text-xs font-semibold text-[#990011] dark:text-red-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>{ov.readyToRedeem?.viewAll || "Xem tất cả"}</span>
            <ArrowRight size={14} />
          </button>
        )}
      </div>

      {redeemableVouchers.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {redeemableVouchers.map((voucher) => {
            const lacksPoints =
              (userPoints.availablePoints ?? 0) < (voucher.pointsRequired ?? 0)
            const previewVoucher =
              !isGuest && lacksPoints
                ? { ...voucher, isRedeemable: false }
                : voucher
            return (
              <VoucherCardItem
                key={voucher.id}
                voucher={previewVoucher}
                userPoints={
                  isGuest
                    ? Math.max(
                        voucher.pointsRequired ?? 0,
                        userPoints.availablePoints ?? 0,
                      )
                    : userPoints.availablePoints ?? 0
                }
                onRedeem={onRedeemVoucher}
                onViewDetail={onViewDetail}
                isAuthenticated={isAuthenticated}
                compact
              />
            )
          })}
        </div>
      ) : (
        <div className="bg-white dark:bg-[#1A1A1A] border border-gray-200/90 dark:border-[#3F3F3F] rounded-2xl p-6 text-center shadow-sm">
          <p className="text-xs text-gray-400">
            {ov.readyToRedeem?.empty ||
              "Chưa có voucher phù hợp với số điểm hiện có. Hãy tích thêm điểm nhé!"}
          </p>
        </div>
      )}
    </div>
  )

  if (isGuest) {
    return (
      <div className="space-y-8 pb-10">
        {/* Guest CTA banner */}
        <div className="relative overflow-hidden rounded-2xl border border-rose-200/80 bg-gradient-to-br from-rose-50 via-white to-amber-50 p-6 shadow-sm dark:border-rose-900/40 dark:from-rose-950/30 dark:via-[#1A1A1A] dark:to-[#1A1A1A] sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#990011] text-white shadow-sm">
                <Sparkles size={22} />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-gray-900 dark:text-white sm:text-lg">
                  {guest.ctaTitle || "Đăng nhập để tích điểm & đổi ưu đãi"}
                </h3>
                <p className="mt-1 max-w-xl text-xs leading-relaxed text-gray-600 dark:text-neutral-300 sm:text-sm">
                  {guest.ctaDescription ||
                    "Tạo tài khoản CatSpeak để tích điểm và đổi những voucher học phí hấp dẫn."}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() =>
                  openAuthModal?.("login", "/workspace/points-and-offers")
                }
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#990011] px-5 text-xs font-bold text-white transition-colors hover:bg-[#80000e] cursor-pointer"
              >
                <LogIn size={15} />
                {guest.login || "Đăng nhập"}
              </button>
              <button
                type="button"
                onClick={() =>
                  openAuthModal?.("register", "/workspace/points-and-offers")
                }
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-gray-300 bg-white px-5 text-xs font-bold text-gray-800 transition-colors hover:bg-gray-50 dark:border-[#3F3F3F] dark:bg-[#272727] dark:text-white dark:hover:bg-[#333] cursor-pointer"
              >
                <UserPlus size={15} />
                {guest.register || "Đăng ký ngay"}
              </button>
            </div>
          </div>
        </div>

        {/* Earning methods are public information */}
        {earningMethodsSection}

        {/* Real voucher catalogue for guests */}
        {voucherPreviewSection}
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="space-y-8 pb-10 animate-pulse">
        {/* 3 Stats Cards Skeleton */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white dark:bg-[#1A1A1A] border border-gray-200/90 dark:border-[#3F3F3F] rounded-2xl p-5 shadow-sm flex items-center gap-4"
            >
              <div className="w-12 h-12 rounded-full bg-gray-200 dark:bg-[#272727] shrink-0" />
              <div className="space-y-2 flex-1">
                <div className="h-3 bg-gray-200 dark:bg-[#272727] rounded w-24" />
                <div className="h-5 bg-gray-200 dark:bg-[#272727] rounded w-32" />
              </div>
            </div>
          ))}
        </div>

        {/* Earning Methods Section Skeleton */}
        <div>
          <div className="h-5 bg-gray-200 dark:bg-[#272727] rounded w-32 mb-4" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-white dark:bg-[#1A1A1A] border border-gray-200/90 dark:border-[#3F3F3F] rounded-2xl p-6 flex flex-col items-center justify-between h-44 shadow-sm"
              >
                <div className="w-12 h-12 rounded-full bg-gray-200 dark:bg-[#272727] mb-3" />
                <div className="h-4 bg-gray-200 dark:bg-[#272727] rounded w-28 mb-1.5" />
                <div className="h-3 bg-gray-100 dark:bg-[#242424] rounded w-36 mb-3" />
                <div className="h-6 bg-gray-200 dark:bg-[#272727] rounded-full w-20" />
              </div>
            ))}
          </div>
        </div>

        {/* Recent Activities Section Skeleton */}
        <div>
          <div className="h-5 bg-gray-200 dark:bg-[#272727] rounded w-36 mb-3" />
          <div className="bg-white dark:bg-[#1A1A1A] border border-gray-200/90 dark:border-[#3F3F3F] rounded-2xl p-4 divide-y divide-gray-100 dark:divide-[#272727] shadow-sm">
            {[1, 2, 3].map((i) => (
              <div key={i} className="py-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gray-200 dark:bg-[#272727] shrink-0" />
                  <div className="space-y-1.5">
                    <div className="h-4 bg-gray-200 dark:bg-[#272727] rounded w-32" />
                    <div className="h-3 bg-gray-100 dark:bg-[#242424] rounded w-20" />
                  </div>
                </div>
                <div className="h-4 bg-gray-200 dark:bg-[#272727] rounded w-16" />
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (isError) {
    return (
      <div className="pb-10">
        <div className="bg-white dark:bg-[#1A1A1A] border border-rose-200 dark:border-rose-900/40 rounded-2xl p-8 sm:p-12 text-center shadow-sm">
          <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/40 flex items-center justify-center text-rose-600 dark:text-rose-400 mx-auto mb-3">
            <AlertTriangle size={24} />
          </div>
          <h4 className="text-base font-bold text-gray-800 dark:text-white mb-1">
            {ov.error?.loadTitle || "Không thể tải dữ liệu điểm thưởng"}
          </h4>
          <p className="text-xs text-gray-500 dark:text-neutral-400 max-w-sm mx-auto mb-5">
            {ov.error?.loadDesc ||
              "Đã xảy ra lỗi khi tải thông tin điểm thưởng. Vui lòng thử lại."}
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
      </div>
    )
  }

  return (
    <div className="space-y-8 pb-10">
      {/* 3 Summary Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Card 1: Tổng điểm đã tích lũy */}
        <div className="bg-white dark:bg-[#1A1A1A] border border-gray-200/90 dark:border-[#3F3F3F] rounded-2xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-amber-50 dark:bg-amber-950/30 flex items-center justify-center text-amber-500 shrink-0">
            <Star size={24} className="fill-amber-400 text-amber-500" />
          </div>
          <div>
            <span className="text-xs text-gray-400 font-medium block">
              {ov.stats?.totalAccumulated || "Tổng điểm đã tích lũy"}
            </span>
            <div className="text-xl font-bold text-gray-900 dark:text-white mt-0.5">
              {(userPoints.totalAccumulated ?? 0).toLocaleString(getNumberLocale(language))} {ov.stats?.pointsUnit || "điểm"}
            </div>
          </div>
        </div>

        {/* Card 2: Đã đổi */}
        <div className="bg-white dark:bg-[#1A1A1A] border border-gray-200/90 dark:border-[#3F3F3F] rounded-2xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/30 flex items-center justify-center text-rose-500 shrink-0">
            <ArrowLeftRight size={22} />
          </div>
          <div>
            <span className="text-xs text-gray-400 font-medium block">
              {ov.stats?.redeemed || "Đã đổi"}
            </span>
            <div className="text-xl font-bold text-gray-900 dark:text-white mt-0.5">
              {(userPoints.totalRedeemed ?? 0).toLocaleString(getNumberLocale(language))} {ov.stats?.pointsUnit || "điểm"}
            </div>
          </div>
        </div>

        {/* Card 3: Sắp hết hạn */}
        {userPoints.expiringPoints > 0 && (
          <div className="bg-white dark:bg-[#1A1A1A] border border-gray-200/90 dark:border-[#3F3F3F] rounded-2xl p-5 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-amber-50 dark:bg-amber-950/30 flex items-center justify-center text-amber-700 dark:text-amber-400 shrink-0">
              <Clock size={22} />
            </div>
            <div>
              <span className="text-xs text-gray-400 font-medium block">
                {ov.stats?.expiringSoon || "Sắp hết hạn"}
              </span>
              <div className="flex items-baseline mt-0.5">
                <span className="text-xl font-bold text-amber-700 dark:text-amber-400">
                  {(userPoints.expiringPoints ?? 0).toLocaleString(getNumberLocale(language))} {ov.stats?.pointsUnit || "điểm"}
                </span>
              </div>
              {userPoints.expiringBefore && (
                <span className="text-xs text-gray-400 font-normal">
                  {ov.stats?.expiringBefore
                    ? ov.stats.expiringBefore.replace("{{date}}", userPoints.expiringBefore)
                    : `trước ${userPoints.expiringBefore}`}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {earningMethodsSection}

      {/* "Hoạt động gần đây" Section */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-bold text-gray-900 dark:text-white">
            {ov.recentActivities?.title || "Hoạt động gần đây"}
          </h3>
          <button
            type="button"
            onClick={() => onNavigateTab("history")}
            className="text-xs font-semibold text-[#990011] dark:text-red-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>{ov.recentActivities?.viewAll || "Xem tất cả"}</span>
            <ArrowRight size={14} />
          </button>
        </div>

        {recentActivities.length > 0 ? (
          <div className="bg-white dark:bg-[#1A1A1A] border border-gray-200/90 dark:border-[#3F3F3F] rounded-2xl divide-y divide-gray-100 dark:divide-[#272727] shadow-sm overflow-hidden">
            {recentActivities.map((act) => {
              const isSpend =
                act.type === "spend" ||
                act.type === "redeem" ||
                act.type === "expire" ||
                act.points < 0

              return (
                <div
                  key={act.id}
                  className="p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-gray-50/60 dark:hover:bg-[#272727] transition"
                >
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                        isSpend
                          ? "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300"
                          : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                      }`}
                    >
                      {isSpend ? (
                        <Ticket size={20} />
                      ) : act.icon === "cap" ? (
                        <GraduationCap size={20} />
                      ) : (
                        <Star size={20} />
                      )}
                    </div>
                    <div>
                      <h5 className="font-bold text-gray-900 dark:text-white text-sm">
                        {getLocalizedActivityTitle(act)}
                      </h5>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {getLocalizedActivitySubtitle(act)} • {act.date}
                      </p>
                    </div>
                  </div>

                  <div
                    className={`text-sm font-bold flex items-center gap-1 shrink-0 ${
                      isSpend ? "text-[#990011] dark:text-red-400" : "text-emerald-700 dark:text-emerald-400"
                    }`}
                  >
                    <span>{act.points > 0 ? `+${act.points}` : act.points}</span>
                    <Star
                      size={14}
                      className={
                        isSpend
                          ? "fill-[#990011] dark:fill-red-400 text-[#990011] dark:text-red-400"
                          : "fill-emerald-500 text-emerald-500"
                      }
                    />
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="bg-white dark:bg-[#1A1A1A] border border-gray-200/90 dark:border-[#3F3F3F] rounded-2xl p-6 text-center shadow-sm">
            <p className="text-xs text-gray-400">
              {ov.recentActivities?.empty || "Chưa có hoạt động điểm nào gần đây."}
            </p>
          </div>
        )}
      </div>

      {voucherPreviewSection}
    </div>
  )
}

export default PointsOverviewTab
