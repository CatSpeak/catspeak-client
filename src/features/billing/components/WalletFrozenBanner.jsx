import React from "react"
import { Lock, ShieldAlert } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"

export default function WalletFrozenBanner({
  className = "",
  reason = null,
  compact = false,
}) {
  const { t } = useLanguage()
  const wt = t?.billing?.wallet || {}
  const title = wt.frozenTitle || "Credit wallet is frozen"
  const desc =
    wt.frozenDesc ||
    "Outgoing wallet actions are unavailable until support unfreezes your wallet."
  const hint =
    wt.frozenActionHint ||
    "Outgoing wallet spends, auto-debit, and user refund actions are paused pending Support/Admin verification."
  const badge = wt.frozenBadge || "Frozen"

  return (
    <div
      role="alert"
      data-testid="wallet-frozen-banner"
      className={`flex items-start gap-3 rounded-xl border border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-100 ${
        compact ? "p-3" : "p-4"
      } ${className}`.trim()}
    >
      <Lock
        aria-hidden="true"
        className={`mt-0.5 shrink-0 ${
          compact ? "h-4 w-4" : "h-5 w-5"
        }`}
      />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className={`font-bold ${compact ? "text-xs" : "text-sm"}`}>
            {title}
          </p>
          <span
            data-testid="wallet-frozen-badge"
            className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800 dark:border-rose-700 dark:bg-rose-900/50 dark:text-rose-100"
          >
            <ShieldAlert aria-hidden="true" className="h-3 w-3" />
            {badge}
            <span className="font-mono">WALLET_FROZEN</span>
          </span>
        </div>
        <p className={compact ? "text-[11px]" : "text-xs"}>{desc}</p>
        {hint && (
          <p
            className={
              compact
                ? "text-[11px] opacity-90"
                : "text-xs opacity-90"
            }
          >
            {hint}
          </p>
        )}
        {reason && (
          <p className="text-xs font-medium">{reason}</p>
        )}
      </div>
    </div>
  )
}
