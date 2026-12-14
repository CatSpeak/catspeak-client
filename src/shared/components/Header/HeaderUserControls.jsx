import React from "react"
import { Link } from "react-router-dom"
import { Coins } from "lucide-react"
import ProfileDropdown from "@/features/user/components/ProfileDropdown"
import { useAuth } from "@/features/auth"
import { MessageWidget } from "@/features/chat"
import { NotificationWidget } from "@/features/notifications"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGetLearnerWalletQuery } from "@/store/api/paymentsApi"

const formatVnd = (value, language, compact = false) => {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return ""
  return `${amount.toLocaleString(language === "vi" ? "vi-VN" : "en-US", {
    notation: compact ? "compact" : "standard",
    maximumFractionDigits: compact ? 1 : 0,
  })}₫`
}

const HeaderUserControls = () => {
  const { isAuthenticated } = useAuth()
  const { t, language } = useLanguage()

  // Ticket 23D: authenticated learners see a compact credit-wallet shortcut.
  const { data: walletResponse } = useGetLearnerWalletQuery(undefined, {
    skip: !isAuthenticated,
  })
  const wallet = walletResponse?.data || walletResponse
  const walletTotalVnd =
    Number(wallet?.paidBalanceVnd || 0) + Number(wallet?.promoBalanceVnd || 0)
  const showWalletPill =
    isAuthenticated && Boolean(wallet) && Number.isFinite(walletTotalVnd)

  return (
    <div className="flex items-center gap-2">
      <NotificationWidget />

      {isAuthenticated && <MessageWidget />}

      {showWalletPill && (
        <Link
          to="/billing?tab=wallet"
          data-testid="header-wallet-pill"
          aria-label={(t.billing?.wallet?.headerPillAria || "Mở ví tín dụng, số dư {{amount}}").replace(
            "{{amount}}",
            formatVnd(walletTotalVnd, language),
          )}
          className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-[#DEE0E5] bg-white px-2.5 text-xs font-bold text-[#14171F] transition-colors hover:bg-[#F7F7F8] dark:border-[#3F3F3F] dark:bg-[#202020] dark:text-white dark:hover:bg-[#2A2A2A] sm:px-3"
        >
          <Coins aria-hidden="true" className="h-4 w-4 shrink-0 text-[#990011] dark:text-[#FF6B6B]" />
          <span className="sm:hidden">{formatVnd(walletTotalVnd, language, true)}</span>
          <span className="hidden sm:inline">{formatVnd(walletTotalVnd, language)}</span>
          <span className="hidden lg:inline">
            {t.billing?.wallet?.headerPillLabel || "Ví"}
          </span>
        </Link>
      )}

      <ProfileDropdown />
    </div>
  )
}

export default HeaderUserControls
