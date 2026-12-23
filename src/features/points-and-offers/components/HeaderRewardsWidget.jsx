import { useState, useEffect, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import { Gift, RotateCw } from "lucide-react"
import Popover from "@/shared/components/ui/Popover"
import { useAuth } from "@/features/auth"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useAuthModal } from "@/shared/context/AuthModalContext"
import {
  useGetPointsOverviewQuery,
  useGetVoucherTemplatesQuery,
} from "../api/pointApi"
import { clearPendingVoucherIntent } from "../utils/pendingVoucherIntent"
import { formatDiscountSymbol } from "../utils/offerFormatters"

const POINTS_AND_OFFERS_PATH = "/workspace/points-and-offers"

function formatShortDayMonth(dateValue) {
  if (!dateValue) return ""
  const date = new Date(dateValue)
  if (Number.isNaN(date.getTime())) return ""
  const day = String(date.getDate()).padStart(2, "0")
  const month = String(date.getMonth() + 1).padStart(2, "0")
  return `${day}/${month}`
}

function formatCompactBalance(value, locale) {
  if (!Number.isFinite(value) || Math.abs(value) < 10000) {
    return value.toLocaleString(locale)
  }
  try {
    return new Intl.NumberFormat(locale, {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(value)
  } catch {
    return `${Math.floor(value / 1000)}k`
  }
}

function detectTouchOrNarrowViewport() {
  if (typeof window === "undefined") return false
  const hoverNone =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(hover: none)").matches
  return hoverNone || window.innerWidth < 640
}

const HeaderRewardsWidget = () => {
  const { isAuthenticated } = useAuth()
  const { t, language } = useLanguage()
  const navigate = useNavigate()
  const { openAuthModal } = useAuthModal()

  const [isOpen, setIsOpen] = useState(false)
  const [isTouchViewport, setIsTouchViewport] = useState(
    detectTouchOrNarrowViewport,
  )

  useEffect(() => {
    if (typeof window === "undefined") return undefined
    const updateViewport = () => {
      const next = detectTouchOrNarrowViewport()
      setIsTouchViewport(next)
      if (next) setIsOpen(false)
    }

    const mediaQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(hover: none)")
        : null
    window.addEventListener("resize", updateViewport)
    mediaQuery?.addEventListener?.("change", updateViewport)

    return () => {
      window.removeEventListener("resize", updateViewport)
      mediaQuery?.removeEventListener?.("change", updateViewport)
    }
  }, [])

  const { data: overviewData } = useGetPointsOverviewQuery(undefined, {
    skip: !isAuthenticated,
  })
  const {
    data: templatesData,
    isLoading: isLoadingTemplates,
    isError: isErrorTemplates,
    refetch: refetchTemplates,
  } = useGetVoucherTemplatesQuery(undefined, { skip: false })

  const hr = t?.header?.rewards || {}
  const cardsT = t?.pointsAndOffers?.cards || {}

  const numberLocale =
    language === "en"
      ? "en-US"
      : language === "ja"
        ? "ja-JP"
        : language === "zh"
          ? "zh-CN"
          : "vi-VN"

  const balance = Number(overviewData?.balance ?? 0)
  const formattedBalance = balance.toLocaleString(numberLocale)
  const compactBalance = formatCompactBalance(balance, numberLocale)
  const guestLabel = hr.guestLabel || "Nhận quà ngay"
  const coinLabel = (hr.coinLabel || "{{count}} coin").replace(
    "{{count}}",
    formattedBalance,
  )

  const activeOffers = useMemo(() => {
    const rawList = Array.isArray(templatesData)
      ? templatesData
      : Array.isArray(templatesData?.data)
        ? templatesData.data
        : []

    return rawList
      .filter((item) => {
        if (!item || item.templateId == null) return false
        if (!(Number(item.templateId) > 0)) return false
        const normalizedStatus = String(item.status || "")
          .toLowerCase()
          .replace(/[\s_-]/g, "")
        if (["expired", "paused", "outofstock"].includes(normalizedStatus)) {
          return false
        }
        if (item.stock !== undefined && item.stock <= 0) return false
        return true
      })
      .sort((a, b) => {
        if (isAuthenticated) {
          const redeemableDiff =
            (b.isRedeemable ? 1 : 0) - (a.isRedeemable ? 1 : 0)
          if (redeemableDiff !== 0) return redeemableDiff
        }
        return Number(a.pointsRequired ?? 0) - Number(b.pointsRequired ?? 0)
      })
      .slice(0, 3)
  }, [templatesData, isAuthenticated])

  const handleNavigateToAll = () => {
    setIsOpen(false)
    navigate(POINTS_AND_OFFERS_PATH)
  }

  const handleNavigateToOffer = (templateId) => {
    setIsOpen(false)
    navigate(`${POINTS_AND_OFFERS_PATH}/${encodeURIComponent(String(templateId))}`)
  }

  const handleGuestLogin = () => {
    setIsOpen(false)
    clearPendingVoucherIntent()
    openAuthModal("login", POINTS_AND_OFFERS_PATH)
  }

  const handleTriggerClick = (e) => {
    e.stopPropagation()
    handleNavigateToAll()
  }

  const handleTriggerKeyDown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.stopPropagation()
    }
  }

  const renderOfferSubtitle = (item) => {
    const formattedDate = formatShortDayMonth(
      item.redeemValidTo || item.usageValidTo,
    )
    if (formattedDate) {
      return (hr.redeemDeadline || "Hạn đổi: {{date}}").replace(
        "{{date}}",
        formattedDate,
      )
    }
    if (item.validityDays) {
      return cardsT.validDays
        ? cardsT.validDays.replace("{{days}}", item.validityDays)
        : `Hạn ${item.validityDays} ngày`
    }
    return hr.noExpiry || "Không giới hạn"
  }

  const buttonTrigger = (
    <button
      type="button"
      onClick={handleTriggerClick}
      onKeyDown={handleTriggerKeyDown}
      aria-label={
        isAuthenticated
          ? `${hr.buttonAriaLabel || "Điểm thưởng & Ưu đãi"}: ${coinLabel}`
          : hr.buttonAriaLabel || guestLabel
      }
      className="bg-[#FFD400] hover:bg-[#F5C800] text-[#1A1A1A] font-semibold rounded-full min-h-[44px] sm:min-h-0 sm:h-9 px-2 sm:px-2.5 md:px-3.5 flex items-center gap-1 sm:gap-1.5 text-xs md:text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/40"
    >
      <Gift size={16} className="shrink-0" aria-hidden="true" />
      {isAuthenticated ? (
        <>
          <span className="md:hidden">{compactBalance}</span>
          <span className="hidden md:inline">{coinLabel}</span>
        </>
      ) : (
        <span className="hidden lg:inline">{guestLabel}</span>
      )}
    </button>
  )

  const popoverBody = (
    <div className="w-[310px] max-w-[calc(100vw-16px)] p-4 rounded-2xl bg-white dark:bg-[#1A1A1A] border border-gray-200 dark:border-[#333] shadow-xl">
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-sm font-bold text-gray-900 dark:text-white">
          {hr.popoverTitle || "Quà dành cho bạn"}
        </span>
        <button
          type="button"
          onClick={handleNavigateToAll}
          className="text-xs font-semibold text-[#990011] dark:text-red-400 hover:underline cursor-pointer shrink-0"
        >
          {hr.viewAll || "Xem tất cả"}
        </button>
      </div>

      {isLoadingTemplates ? (
        <div className="space-y-2.5" aria-busy="true">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="flex items-center gap-3 p-2 rounded-xl animate-pulse bg-gray-50 dark:bg-[#242424]"
            >
              <div className="w-9 h-9 rounded-full bg-gray-200 dark:bg-[#333] shrink-0" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 w-3/4 rounded bg-gray-200 dark:bg-[#333]" />
                <div className="h-3 w-1/2 rounded bg-gray-200 dark:bg-[#333]" />
              </div>
              <div className="h-6 w-14 rounded-full bg-gray-200 dark:bg-[#333] shrink-0" />
            </div>
          ))}
        </div>
      ) : isErrorTemplates ? (
        <div className="py-5 text-center space-y-2.5">
          <p className="text-xs text-gray-600 dark:text-neutral-300">
            {hr.loadError || "Chưa tải được ưu đãi"}
          </p>
          <button
            type="button"
            onClick={() => refetchTemplates()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-[#990011] dark:bg-rose-950/50 dark:hover:bg-rose-950 dark:text-red-400 transition-colors cursor-pointer"
          >
            <RotateCw size={12} aria-hidden="true" />
            <span>{hr.retry || "Thử lại"}</span>
          </button>
        </div>
      ) : activeOffers.length === 0 ? (
        <p className="py-5 text-center text-xs text-gray-500 dark:text-neutral-400">
          {hr.empty || "Hiện chưa có ưu đãi đang áp dụng"}
        </p>
      ) : (
        <div className="space-y-1.5">
          {activeOffers.map((item) => {
            const pointsText = `${Number(item.pointsRequired ?? 0).toLocaleString(numberLocale)} ${hr.pointsUnit || "điểm"}`

            return (
              <button
                key={item.templateId}
                type="button"
                onClick={() => handleNavigateToOffer(item.templateId)}
                className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-gray-50 dark:hover:bg-[#252525] transition-colors text-left cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  className="w-9 h-9 rounded-full bg-rose-50 dark:bg-rose-950/50 text-[#990011] dark:text-red-400 flex items-center justify-center text-sm font-bold shrink-0"
                >
                  {formatDiscountSymbol(item.discountType, language)}
                </span>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-gray-900 dark:text-white line-clamp-1">
                    {item.name || item.title}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-neutral-400 mt-0.5">
                    {renderOfferSubtitle(item)}
                  </p>
                </div>

                <span className="bg-rose-50 dark:bg-rose-950/40 text-[#990011] dark:text-red-400 text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap shrink-0">
                  {pointsText}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {!isAuthenticated && (
        <button
          type="button"
          onClick={handleGuestLogin}
          className="w-full mt-3 bg-[#990011] hover:bg-[#7f000e] text-white rounded-full py-2.5 px-4 text-sm font-semibold transition-colors cursor-pointer"
        >
          {hr.loginToClaim || "Đăng nhập để nhận quà"}
        </button>
      )}
    </div>
  )

  return (
    <Popover
      openOnHover={!isTouchViewport}
      isOpen={isTouchViewport ? false : isOpen}
      onOpenChange={(nextOpen) => {
        if (!isTouchViewport) setIsOpen(nextOpen)
      }}
      placement="bottom-right"
      estimatedWidth={310}
      estimatedHeight={260}
      trigger={buttonTrigger}
      content={popoverBody}
    />
  )
}

export default HeaderRewardsWidget
