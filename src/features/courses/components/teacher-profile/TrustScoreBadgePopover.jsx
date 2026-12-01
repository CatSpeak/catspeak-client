import React from "react"
import { BadgeCheck, ShieldCheck, Sparkles, Star } from "lucide-react"
import Popover from "@/shared/components/ui/Popover"

const TIER_STYLES = {
  EXCELLENT:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60",
  GOOD:
    "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60",
  FAIR:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60",
  STANDARD:
    "bg-slate-100 text-slate-600 border-slate-200 dark:bg-[#2A2A2A] dark:text-neutral-300 dark:border-[#3F3F3F]",
}

const CRITERIA = [
  "identityVerification",
  "credentialsExpertise",
  "teachingExperience",
  "teachingEffectiveness",
  "conductReliability",
]

const TrustScoreBadgePopover = ({ trustScore, t }) => {
  const score = Math.max(0, Math.min(100, Number(trustScore?.score ?? 100)))
  const tier = trustScore?.tier || "STANDARD"
  const tierLabel =
    t?.profile?.trustScore?.tiers?.[tier.toLowerCase()] ||
    t?.profile?.trustScore?.tiers?.standard ||
    tier

  return (
    <Popover
      placement="bottom-left"
      openOnHover
      estimatedWidth={300}
      estimatedHeight={260}
      triggerClassName="inline-flex"
      trigger={
        <div
          role="button"
          tabIndex={0}
          aria-label={`${t?.profile?.trustScore?.title || "Trust Score"}: ${score}/100`}
          className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 text-white px-2.5 py-1 text-xs font-black shadow-md ring-2 ring-white dark:ring-[#1A1A1A] select-none"
        >
          <ShieldCheck size={14} className="shrink-0" />
          <span>{score}</span>
        </div>
      }
      content={
        <div className="flex w-[286px] flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xl dark:border-[#3F3F3F] dark:bg-[#1E1E1E]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-black text-slate-900 dark:text-white">
              {t?.profile?.trustScore?.title || "Trust Score"}: {score}/100
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                TIER_STYLES[tier] || TIER_STYLES.STANDARD
              }`}
            >
              <Star size={11} className="fill-current" />
              {tierLabel}
            </span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#2A2A2A]">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-300"
              style={{ width: `${score}%` }}
            />
          </div>

          <ul className="flex flex-col gap-2">
            {(trustScore?.criteriaCodes?.length ? trustScore.criteriaCodes : CRITERIA).map(
              (code) => {
                const key = code
                  .toLowerCase()
                  .replace(/_([a-z])/g, (_, c) => c.toUpperCase())
                return (
                  <li
                    key={code}
                    className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-neutral-300"
                  >
                    <BadgeCheck
                      size={14}
                      className="shrink-0 text-[#990011] dark:text-[#FF6B6B]"
                    />
                    <span>
                      {t?.profile?.trustScore?.criteria?.[key] ||
                        t?.profile?.trustScore?.criteria?.[code] ||
                        code}
                    </span>
                  </li>
                )
              },
            )}
          </ul>

          <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-400 dark:text-neutral-500">
            <Sparkles size={12} className="mt-0.5 shrink-0" />
            {t?.profile?.trustScore?.hint ||
              "Điểm được tổng hợp từ xác minh danh tính, chuyên môn và phản hồi học viên."}
          </p>
        </div>
      }
    />
  )
}

export default TrustScoreBadgePopover
