import React from "react"
import { Link } from "react-router-dom"
import {
  AlertCircle,
  ArrowRight,
  GraduationCap,
  MessageSquareHeart,
  ShieldCheck,
  Star,
} from "lucide-react"
import Popover from "@/shared/components/ui/Popover"

const RADIUS = 20
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

const TIER_CONFIG = {
  EXCELLENT: {
    arcColor: "#D97706",
    pillClass:
      "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300",
    key: "excellent",
    fallbackLabel: "Excellent",
  },
  GOOD: {
    arcColor: "#10B981",
    pillClass:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300",
    key: "good",
    fallbackLabel: "Good",
  },
  FAIR: {
    arcColor: "#3B82F6",
    pillClass:
      "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800/60 dark:bg-blue-950/50 dark:text-blue-300",
    key: "fair",
    fallbackLabel: "Fair",
  },
  NEEDS_IMPROVEMENT: {
    arcColor: "#E11D48",
    pillClass:
      "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300",
    key: "needsImprovement",
    fallbackLabel: "Needs improvement",
  },
}

const DEFAULT_CRITERIA_CODES = [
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
  TEACHING_PERFORMANCE: "Teaching performance & learner satisfaction",
  RELIABILITY_PROFESSIONALISM: "Reliability & professionalism",
}

const resolveTier = (rawTier, score) => {
  if (rawTier === "STANDARD") {
    return { code: "STANDARD", config: TIER_CONFIG.FAIR, textKey: "standard" }
  }
  if (rawTier && TIER_CONFIG[rawTier]) {
    return {
      code: rawTier,
      config: TIER_CONFIG[rawTier],
      textKey: TIER_CONFIG[rawTier].key,
    }
  }
  const derivedCode =
    score >= 90
      ? "EXCELLENT"
      : score >= 75
        ? "GOOD"
        : score >= 60
          ? "FAIR"
          : "NEEDS_IMPROVEMENT"
  return {
    code: derivedCode,
    config: TIER_CONFIG[derivedCode],
    textKey: TIER_CONFIG[derivedCode].key,
  }
}

const toCamelCaseKey = (code) =>
  String(code)
    .toLowerCase()
    .replace(/_([a-z])/g, (_, ch) => ch.toUpperCase())

const TrustScoreBadgePopover = ({
  trustScore,
  t,
  isOwnProfile = false,
  size = "md",
  stopPropagation = false,
  className = "",
}) => {
  const ts = t?.profile?.trustScore || t || {}
  const isError = trustScore?.status === "ERROR"
  const isPublished =
    !isError &&
    trustScore?.status === "PUBLISHED" &&
    typeof trustScore?.score === "number" &&
    !Number.isNaN(trustScore.score)

  const normalizedScore = isPublished
    ? Math.max(0, Math.min(100, Math.floor(trustScore.score)))
    : null

  const tierInfo = isPublished
    ? resolveTier(trustScore?.tier, normalizedScore)
    : null

  const tierLabel = tierInfo
    ? ts.tiers?.[tierInfo.textKey] ||
      ts.tiers?.[tierInfo.config.key] ||
      tierInfo.config.fallbackLabel
    : ""

  const titleText = ts.title || "Trust Score"
  const outOfText = ts.outOf || "/100"
  const criteriaCodes =
    Array.isArray(trustScore?.criteriaCodes) &&
    trustScore.criteriaCodes.length > 0
      ? trustScore.criteriaCodes
      : DEFAULT_CRITERIA_CODES

  const ariaLabel = isError
    ? ts.ariaLabelError || "Unable to load Trust Score"
    : isPublished
      ? (ts.ariaLabelPublished || "Trust Score: {{score}}/100, tier: {{tier}}")
          .replace("{{score}}", String(normalizedScore))
          .replace("{{tier}}", tierLabel)
      : ts.ariaLabelUpdating || "Trust Score is being updated"

  const badgeDimensions = size === "sm" ? "h-11 w-11" : "h-12 w-12"
  const stopBubble = stopPropagation
    ? (event) => {
        event.stopPropagation()
      }
    : undefined

  const preventTriggerDefault = stopPropagation
    ? (event) => {
        event.preventDefault()
      }
    : undefined

  const stopTriggerBubble = stopPropagation
    ? (event) => {
        event.preventDefault()
        event.stopPropagation()
      }
    : undefined

  const renderTriggerBadge = () => {
    if (isError) {
      return (
        <span
          className={`relative flex ${badgeDimensions} items-center justify-center rounded-full border-2 border-amber-400 bg-amber-50 text-amber-600 shadow-md dark:border-amber-600 dark:bg-amber-950/80 dark:text-amber-400`}
        >
          <AlertCircle size={size === "sm" ? 18 : 20} aria-hidden="true" />
        </span>
      )
    }

    if (!isPublished) {
      return (
        <span
          className={`relative flex ${badgeDimensions} items-center justify-center rounded-full border-2 border-dashed border-gray-400 bg-white text-gray-600 shadow-md dark:border-gray-400 dark:bg-[#1E1E1E] dark:text-gray-200`}
        >
          <span aria-hidden="true" className="text-base font-bold leading-none">
            –
          </span>
        </span>
      )
    }

    const dashOffset = CIRCUMFERENCE * (1 - normalizedScore / 100)

    return (
      <span
        className={`relative flex ${badgeDimensions} items-center justify-center rounded-full bg-white shadow-md dark:bg-[#1E1E1E]`}
      >
        <svg
          viewBox="0 0 48 48"
          aria-hidden="true"
          className="h-full w-full -rotate-90"
        >
          <circle
            cx="24"
            cy="24"
            r={RADIUS}
            fill="none"
            strokeWidth="3.5"
            className="stroke-slate-200 dark:stroke-neutral-700"
          />
          <circle
            cx="24"
            cy="24"
            r={RADIUS}
            fill="none"
            strokeWidth="3.5"
            strokeLinecap="round"
            stroke={tierInfo.config.arcColor}
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            className="motion-safe:transition-[stroke-dashoffset] motion-safe:duration-500 motion-reduce:transition-none"
          />
        </svg>
        <span
          className={`absolute inset-0 flex items-center justify-center font-black tabular-nums text-slate-900 dark:text-white ${
            size === "sm" ? "text-xs" : "text-sm"
          }`}
        >
          {normalizedScore}
        </span>
        {tierInfo.code === "EXCELLENT" && (
          <span
            aria-hidden="true"
            className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-amber-200 dark:bg-[#1E1E1E] dark:ring-amber-700/70"
          >
            <Star size={10} className="fill-amber-500 text-amber-500" />
          </span>
        )}
      </span>
    )
  }

  const renderPanelContent = () => {
    if (isError) {
      return (
        <>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-black text-slate-900 dark:text-white">
              {titleText}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300">
              <AlertCircle size={11} aria-hidden="true" />
              {ts.errorTitle || "Unable to load Trust Score"}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-neutral-300">
            {ts.errorDesc || "Please try again later to view the Trust Score."}
          </p>
        </>
      )
    }

    if (!isPublished) {
      return (
        <>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-black text-slate-900 dark:text-white">
              {titleText}
            </span>
            <span className="inline-flex items-center rounded-full border border-gray-200 bg-gray-100 px-2 py-0.5 text-[11px] font-bold text-gray-600 dark:border-[#3F3F3F] dark:bg-[#2A2A2A] dark:text-neutral-300">
              {ts.updating || "Not Enough Data"}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-neutral-300">
            {ts.updatingDesc ||
              "More completed sessions and learners are needed before this score is published."}
          </p>
          <ul className="flex flex-col gap-1.5 border-t border-gray-100 pt-2.5 dark:border-[#2E2E2E]">
            {criteriaCodes.map((code) => {
              const camelKey = toCamelCaseKey(code)
              const Icon = CRITERIA_ICONS[code] || ShieldCheck
              return (
                <li
                  key={code}
                  className="flex items-center gap-2 text-xs font-medium text-slate-400 dark:text-neutral-500"
                >
                  <Icon size={14} aria-hidden="true" className="shrink-0" />
                  <span>
                    {ts.criteria?.[camelKey] ||
                      ts.criteria?.[code] ||
                      CRITERIA_FALLBACKS[code] ||
                      code}
                  </span>
                </li>
              )
            })}
          </ul>
        </>
      )
    }

    return (
      <>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-1">
            <span className="text-sm font-black text-slate-900 dark:text-white">
              {titleText}
            </span>
            <span className="text-xs font-bold tabular-nums text-slate-500 dark:text-neutral-400">
              {normalizedScore}
              {outOfText}
            </span>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${tierInfo.config.pillClass}`}
          >
            {tierInfo.code === "EXCELLENT" && (
              <Star size={11} aria-hidden="true" className="fill-current" />
            )}
            {tierLabel}
          </span>
        </div>

        {ts.hint && (
          <p className="text-xs leading-relaxed text-slate-600 dark:text-neutral-300">
            {ts.hint}
          </p>
        )}

        <div className="flex flex-col gap-2 border-t border-gray-100 pt-2.5 dark:border-[#2E2E2E]">
          {ts.criteriaHeading && (
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
              {ts.criteriaHeading}
            </span>
          )}
          <ul className="flex flex-col gap-2">
            {criteriaCodes.map((code) => {
              const camelKey = toCamelCaseKey(code)
              const Icon = CRITERIA_ICONS[code] || ShieldCheck
              return (
                <li
                  key={code}
                  className="flex items-start gap-2 text-xs font-medium text-slate-700 dark:text-neutral-200"
                >
                  <Icon
                    size={15}
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-[#990011] dark:text-[#FF6B6B]"
                  />
                  <span>
                    {ts.criteria?.[camelKey] ||
                      ts.criteria?.[code] ||
                      CRITERIA_FALLBACKS[code] ||
                      code}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      </>
    )
  }

  const popover = (
    <Popover
      placement="bottom-left"
      openOnHover
      estimatedWidth={300}
      estimatedHeight={280}
      className={className}
      triggerClassName="inline-flex"
      trigger={
        <button
          type="button"
          aria-label={ariaLabel}
          onClick={preventTriggerDefault}
          className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] focus-visible:ring-offset-2 dark:focus-visible:ring-[#FF6B6B] dark:focus-visible:ring-offset-[#1E1E1E]"
        >
          {renderTriggerBadge()}
        </button>
      }
      content={
        <div
          onClick={stopBubble}
          onMouseDown={stopBubble}
          onKeyDown={stopBubble}
          className="flex w-[288px] max-w-[calc(100vw-24px)] flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-xl dark:border-[#3F3F3F] dark:bg-[#1E1E1E]"
        >
          {renderPanelContent()}

          {isOwnProfile && (
            <div className="border-t border-gray-100 pt-2 dark:border-[#2E2E2E]">
              <Link
                to="/workspace/trust-score"
                onClick={stopBubble}
                className="inline-flex min-h-[44px] w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-bold text-[#990011] transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:text-[#FF6B6B] dark:hover:bg-red-950/30 dark:focus-visible:ring-[#FF6B6B]"
              >
                <span>{ts.viewDetails || "View details"}</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      }
    />
  )

  if (!stopPropagation) return popover

  return (
    <div
      className="inline-flex"
      onClick={stopTriggerBubble}
      onMouseDown={stopBubble}
      onKeyDown={stopBubble}
    >
      {popover}
    </div>
  )
}

export default TrustScoreBadgePopover
