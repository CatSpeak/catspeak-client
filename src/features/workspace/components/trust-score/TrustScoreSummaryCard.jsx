import React from "react"
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  FileWarning,
  GraduationCap,
  MessageSquareHeart,
  ShieldCheck,
  Star,
} from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"

const RING_SIZE = 112
const RING_RADIUS = 46
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

const TIER_CONFIG = {
  EXCELLENT: {
    arcColor: "#D97706",
    pillClass:
      "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300",
    key: "excellent",
    fallback: "Excellent",
  },
  GOOD: {
    arcColor: "#10B981",
    pillClass:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300",
    key: "good",
    fallback: "Good",
  },
  FAIR: {
    arcColor: "#3B82F6",
    pillClass:
      "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800/60 dark:bg-blue-950/50 dark:text-blue-300",
    key: "fair",
    fallback: "Fair",
  },
  NEEDS_IMPROVEMENT: {
    arcColor: "#E11D48",
    pillClass:
      "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300",
    key: "needsImprovement",
    fallback: "Needs improvement",
  },
}

const DEFAULT_CRITERIA = [
  "QUALIFICATION_EXPERTISE",
  "TEACHING_PERFORMANCE",
  "RELIABILITY_PROFESSIONALISM",
]
const CRITERIA_ICONS = {
  QUALIFICATION_EXPERTISE: GraduationCap,
  TEACHING_PERFORMANCE: MessageSquareHeart,
  RELIABILITY_PROFESSIONALISM: ShieldCheck,
}
const CRITERIA_FALLBACKS = {
  QUALIFICATION_EXPERTISE: "Qualifications & expertise",
  TEACHING_PERFORMANCE: "Teaching performance",
  RELIABILITY_PROFESSIONALISM: "Reliability & professionalism",
}
const LOCALE_MAP = { vi: "vi-VN", en: "en-US", ja: "ja-JP", zh: "zh-CN" }

const toCamel = (code) =>
  String(code)
    .toLowerCase()
    .replace(/_([a-z])/g, (_, ch) => ch.toUpperCase())

const interpolate = (tpl, vars = {}) =>
  typeof tpl === "string"
    ? Object.entries(vars).reduce(
        (acc, [k, v]) => acc.replaceAll(`{{${k}}}`, String(v ?? "")),
        tpl,
      )
    : ""

const formatDateTime = (iso, language = "vi") => {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  try {
    return new Intl.DateTimeFormat(LOCALE_MAP[language] || "vi-VN", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(d)
  } catch {
    return d.toLocaleDateString()
  }
}

const resolveTier = (tier, trustLevel, score) => {
  if (tier && TIER_CONFIG[tier]) return { code: tier, ...TIER_CONFIG[tier] }
  const norm = String(trustLevel || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_")
  if (norm && TIER_CONFIG[norm]) return { code: norm, ...TIER_CONFIG[norm] }
  const code =
    score >= 90
      ? "EXCELLENT"
      : score >= 75
        ? "GOOD"
        : score >= 60
          ? "FAIR"
          : "NEEDS_IMPROVEMENT"
  return { code, ...TIER_CONFIG[code] }
}

const ProgressItem = ({ label, current, min, template }) => {
  const safeMin = Math.max(1, Number(min ?? 1))
  const safeCur = Number(current ?? 0)
  const pct = Math.min(100, Math.round((safeCur / safeMin) * 100))
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs font-medium text-gray-700 dark:text-neutral-200">
        <span>{label}</span>
        <span className="tabular-nums font-semibold">
          {interpolate(template || "{{current}} / {{total}}", {
            current: safeCur,
            total: min ?? 0,
          })}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={safeCur}
        aria-valuemin={0}
        aria-valuemax={safeMin}
        className="h-2 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-neutral-700"
      >
        <div
          className="h-full rounded-full bg-cath-red-600 motion-safe:transition-[width] motion-safe:duration-500 motion-reduce:transition-none"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

const TrustScoreSummaryCard = ({ summary, ts, language = "vi" }) => {
  const { t } = useLanguage()
  const copy = ts?.summary || t?.trustScore?.summary || {}

  const isPublished =
    summary?.status === "PUBLISHED" &&
    typeof summary?.displayedScore === "number" &&
    !Number.isNaN(summary.displayedScore)
  const score = isPublished
    ? Math.max(0, Math.min(100, Math.floor(summary.displayedScore)))
    : null
  const tierInfo = isPublished
    ? resolveTier(summary?.tier, summary?.trustLevel, score)
    : null
  const tierLabel = tierInfo
    ? copy.tiers?.[tierInfo.key] || tierInfo.fallback
    : ""
  const dashOffset = isPublished
    ? RING_CIRCUMFERENCE * (1 - score / 100)
    : RING_CIRCUMFERENCE
  const criteriaCodes =
    Array.isArray(summary?.criteriaCodes) && summary.criteriaCodes.length > 0
      ? summary.criteriaCodes
      : DEFAULT_CRITERIA

  const appealWindowValue =
    typeof summary?.appealWindowDays === "number"
      ? interpolate(copy.appealWindowDays || "{{days}} days", {
          days: summary.appealWindowDays,
        })
      : "—"

  const safetyGate = summary?.safetyGateApplied
  const safetyMsg =
    safetyGate === "Cap74"
      ? copy.safetyGateCap74
      : safetyGate === "Cap79"
        ? copy.safetyGateCap79
        : null

  const metaItems = [
    {
      icon: Clock,
      label: copy.lastCalculated,
      value: formatDateTime(summary?.calculatedAtUtc, language),
    },
    {
      icon: Calendar,
      label: copy.lastSession,
      value: formatDateTime(summary?.lastSessionAtUtc, language),
    },
    {
      icon: FileWarning,
      label: copy.pendingAppeals,
      value: summary?.pendingAppealsCount ?? 0,
    },
    {
      icon: ShieldCheck,
      label: copy.appealWindow,
      value: appealWindowValue,
    },
  ]

  return (
    <section
      aria-label={copy.currentScore || "Current trust score"}
      className="bg-white dark:bg-[#1A1A1A] border border-gray-200 dark:border-[#2E2E2E] rounded-2xl p-5 sm:p-6 shadow-sm"
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex flex-1 flex-col gap-5 sm:flex-row sm:items-start">
          {/* Score Ring */}
          <div className="flex shrink-0 flex-col items-center gap-2 self-center sm:self-start">
            {isPublished ? (
              <div className="relative flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center rounded-full bg-white dark:bg-[#1A1A1A]">
                <svg
                  viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
                  aria-hidden="true"
                  className="h-full w-full -rotate-90"
                >
                  <circle
                    cx={RING_SIZE / 2}
                    cy={RING_SIZE / 2}
                    r={RING_RADIUS}
                    fill="none"
                    strokeWidth="8"
                    className="stroke-slate-200 dark:stroke-neutral-800"
                  />
                  <circle
                    cx={RING_SIZE / 2}
                    cy={RING_SIZE / 2}
                    r={RING_RADIUS}
                    fill="none"
                    strokeWidth="8"
                    strokeLinecap="round"
                    stroke={tierInfo.arcColor}
                    strokeDasharray={RING_CIRCUMFERENCE}
                    strokeDashoffset={dashOffset}
                    className="motion-safe:transition-[stroke-dashoffset] motion-safe:duration-500 motion-reduce:transition-none"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl sm:text-3xl font-black tabular-nums leading-none text-gray-900 dark:text-white">
                    {score}
                  </span>
                  <span className="mt-0.5 text-[11px] font-semibold text-gray-500 dark:text-neutral-400">
                    /100
                  </span>
                </div>
                {tierInfo.code === "EXCELLENT" && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0 top-0 flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-amber-200 dark:bg-[#242424] dark:ring-amber-700/70"
                  >
                    <Star size={14} className="fill-amber-500 text-amber-500" />
                  </span>
                )}
              </div>
            ) : (
              <div
                aria-label={copy.noScoreYet || copy.statusUpdating || "Updating"}
                className="relative flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center rounded-full border-2 border-dashed border-gray-300 bg-gray-50/70 text-gray-400 dark:border-neutral-600 dark:bg-[#222222] dark:text-neutral-500"
              >
                <span aria-hidden="true" className="text-3xl font-bold leading-none">
                  –
                </span>
              </div>
            )}
            <span className="text-xs font-medium text-gray-500 dark:text-neutral-400">
              {isPublished ? copy.outOf || "/100" : copy.noScoreYet}
            </span>
          </div>

          {/* Middle Details */}
          <div className="flex flex-1 flex-col gap-4 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">
                {copy.currentScore || "Current trust score"}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  isPublished
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                    : "border-gray-200 bg-gray-100 text-gray-700 dark:border-[#3F3F3F] dark:bg-[#272727] dark:text-neutral-300"
                }`}
              >
                {isPublished ? (
                  <CheckCircle2 size={13} aria-hidden="true" />
                ) : (
                  <Clock size={13} aria-hidden="true" />
                )}
                {isPublished ? copy.statusPublished : copy.statusUpdating}
              </span>
              {isPublished && tierInfo && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${tierInfo.pillClass}`}
                >
                  {tierInfo.code === "EXCELLENT" && (
                    <Star size={12} aria-hidden="true" className="fill-current" />
                  )}
                  {tierLabel}
                </span>
              )}
            </div>

            <dl className="grid grid-cols-2 2xl:grid-cols-4 gap-3 rounded-xl bg-gray-50/80 dark:bg-[#222222]/80 border border-gray-100 dark:border-[#2E2E2E] p-3">
              {metaItems.map((item) => {
                const MetaIcon = item.icon
                return (
                  <div key={item.label} className="flex min-w-0 flex-col gap-0.5">
                    <dt className="flex items-center gap-1 text-[11px] font-medium text-gray-500 dark:text-neutral-400">
                      <MetaIcon size={12} aria-hidden="true" className="shrink-0" />
                      <span>{item.label}</span>
                    </dt>
                    <dd className="text-xs font-semibold text-gray-900 dark:text-neutral-100 tabular-nums sm:whitespace-nowrap">
                      {item.value}
                    </dd>
                  </div>
                )
              })}
            </dl>

            {summary?.status === "UPDATING" && (
              <div className="rounded-xl border border-gray-200 bg-gray-50/90 p-3.5 dark:border-[#333333] dark:bg-[#222222]">
                <p className="text-xs font-bold text-gray-900 dark:text-white">
                  {copy.updatingTitle}
                </p>
                <p className="mt-0.5 text-xs text-gray-600 dark:text-neutral-300">
                  {copy.updatingDesc}
                </p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <ProgressItem
                    label={copy.sessionsUnit}
                    current={summary?.eligibleSessionsCount}
                    min={summary?.minEligibleSessions}
                    template={copy.progressSessions}
                  />
                  <ProgressItem
                    label={copy.learnersUnit}
                    current={summary?.eligibleLearnersCount}
                    min={summary?.minEligibleLearners}
                    template={copy.progressLearners}
                  />
                </div>
              </div>
            )}

            {safetyMsg && (
              <div
                role="status"
                className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
                  safetyGate === "Cap74"
                    ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200"
                    : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200"
                }`}
              >
                <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="font-bold">{copy.safetyGateTitle}</p>
                  <p className="mt-0.5 leading-relaxed">{safetyMsg}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Criteria Legend */}
        <div className="border-t border-gray-100 pt-4 lg:w-72 lg:shrink-0 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0 dark:border-[#2E2E2E]">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-neutral-400">
            {copy.criteriaTitle}
          </h3>
          {copy.criteriaNote && (
            <p className="mt-1 text-xs leading-relaxed text-gray-600 dark:text-neutral-300">
              {copy.criteriaNote}
            </p>
          )}
          <ul className="mt-3 flex flex-col gap-2.5">
            {criteriaCodes.map((code) => {
              const Icon = CRITERIA_ICONS[code] || ShieldCheck
              return (
                <li
                  key={code}
                  className="flex items-center gap-2.5 text-xs font-medium text-gray-700 dark:text-neutral-200"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-red-50 text-[#990011] dark:bg-red-950/40 dark:text-[#FF6B6B]">
                    <Icon size={15} aria-hidden="true" />
                  </span>
                  <span>
                    {copy.criteria?.[toCamel(code)] ||
                      copy.criteria?.[code] ||
                      CRITERIA_FALLBACKS[code] ||
                      code}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </section>
  )
}

export default TrustScoreSummaryCard
