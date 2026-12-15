import React from "react"
import { Link } from "react-router-dom"
import { Coins, Lock } from "lucide-react"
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
  const walletFrozen = wallet?.isFrozen === true
  const frozenBadge = t.billing?.wallet?.frozenBadge || "Frozen"
  const walletAriaLabel = (
    t.billing?.wallet?.headerPillAria || "Mở ví tín dụng, số dư {{amount}}"
  ).replace("{{amount}}", formatVnd(walletTotalVnd, language))

  return (
    <div className="flex items-center gap-2">
      <NotificationWidget />

      {isAuthenticated && <MessageWidget />}

      {showWalletPill && (
        <Link
          to="/billing?tab=wallet"
          data-testid="header-wallet-pill"
          aria-label={
            walletFrozen
              ? `${walletAriaLabel} — ${frozenBadge}`
              : walletAriaLabel
          }
          className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-[#DEE0E5] bg-white px-2.5 text-xs font-bold text-[#14171F] transition-colors hover:bg-[#F7F7F8] dark:border-[#3F3F3F] dark:bg-[#202020] dark:text-white dark:hover:bg-[#2A2A2A] sm:px-3"
        >
          <Coins aria-hidden="true" className="h-4 w-4 shrink-0 text-[#990011] dark:text-[#FF6B6B]" />
          <span className="sm:hidden">{formatVnd(walletTotalVnd, language, true)}</span>
          <span className="hidden sm:inline">{formatVnd(walletTotalVnd, language)}</span>
          <span className="hidden lg:inline">
            {t.billing?.wallet?.headerPillLabel || "Ví"}
          </span>
          {walletFrozen && (
            <span
              data-testid="header-wallet-frozen-badge"
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-800 dark:border-rose-700 dark:bg-rose-950/40 dark:text-rose-100"
            >
              <Lock aria-hidden="true" className="h-3 w-3 shrink-0" />
              <span className="hidden sm:inline">{frozenBadge}</span>
            </span>
          )}
        </Link>
      )}

      <ProfileDropdown />
    </div>
  )
}

export default HeaderUserControls
