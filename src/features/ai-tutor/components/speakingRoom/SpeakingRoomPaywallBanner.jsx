import React from "react"
import { Lock, Sparkles } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"

/**
 * BUG-14: when a free account has no speaking sessions left, show an explicit
 * upgrade prompt instead of a misleading "0/2" quota meter.
 */
const SpeakingRoomPaywallBanner = ({ onUpgrade }) => {
  const { t } = useLanguage()
  const paywallText = t?.aiTutor?.speakingRoom?.paywall || {}

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-[#990011] bg-gradient-to-r from-rose-50 to-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between dark:border-red-400 dark:from-rose-950/30 dark:to-[#1A1A1A]">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#990011]/10 text-[#990011] dark:bg-red-400/15 dark:text-red-400">
          <Lock className="h-4.5 w-4.5" />
        </span>
        <div className="space-y-1">
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            {paywallText.title ||
              "Nâng cấp gói AI Speaking để luyện nói"}
          </p>
          <p className="text-xs text-slate-600 dark:text-neutral-300">
            {paywallText.description ||
              "Bạn đã dùng hết số lượt miễn phí hôm nay. Nâng cấp Premium để luyện nói không giới hạn."}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onUpgrade}
        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#990011] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#800015] dark:bg-cath-red-700 dark:hover:bg-cath-red-600"
      >
        <Sparkles className="h-4 w-4" />
        {paywallText.cta || "Nâng cấp ngay"}
      </button>
    </div>
  )
}

export default SpeakingRoomPaywallBanner
