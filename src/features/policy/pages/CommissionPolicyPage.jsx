import React, { useMemo } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  FileDown,
  Home,
  Info,
  RefreshCw,
  ShieldCheck,
} from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGetPublicCommissionTiersQuery } from "@/store/api/coursesApi"

const FALLBACK_LOCALES = {
  vi: "vi-VN",
  en: "en-US",
  ja: "ja-JP",
  zh: "zh-CN",
}

const formatVnd = (value, language) => {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return "—"
  try {
    return new Intl.NumberFormat(FALLBACK_LOCALES[language] || "vi-VN", {
      style: "currency",
      currency: "VND",
      maximumFractionDigits: 0,
    }).format(amount)
  } catch {
    return `${Math.round(amount).toLocaleString("vi-VN")} VND`
  }
}

/** Normalizes commission rates that may arrive as 0.15 or 15. */
const normalizeCommissionPercent = (tier) => {
  if (!tier) return 0
  const raw =
    tier.commissionRate !== undefined
      ? tier.commissionRate
      : tier.commissionPercent
  const value = Number(raw)
  if (!Number.isFinite(value)) return 0
  return value > 0 && value <= 1 ? value * 100 : value
}

/** Zero-dependency printable export: browser print-to-PDF. */
const printPolicyDocument = (win) => {
  const target = win || (typeof window !== "undefined" ? window : null)
  if (!target || typeof target.print !== "function") return false
  target.print()
  return true
}

const TierTable = ({ tiers, cp, language }) => {
  const sampleTuition = 1_000_000
  const formattedTiers = tiers.map((tier, index) => {
    const min = Number(tier.minSlot ?? tier.minSlots ?? 1)
    const rawMax = tier.maxSlot ?? tier.maxSlots
    const max = rawMax === null || rawMax === undefined ? null : Number(rawMax)
    const isInfinite = max === null || !Number.isFinite(max)
    const openingFee = Number(tier.openingFee ?? 0)
    const percent = normalizeCommissionPercent(tier)
    const teacherReceives = sampleTuition - (sampleTuition * percent) / 100

    return {
      key: tier.id ?? `tier-${index}`,
      slotsLabel: isInfinite
        ? min > 1
          ? `${min}+`
          : cp.unlimited
        : `${min} – ${max}`,
      openingFeeLabel:
        openingFee > 0 ? formatVnd(openingFee, language) : cp.free,
      percentLabel: `${Number.isInteger(percent) ? percent : percent.toFixed(2)}%`,
      sampleTuitionLabel: formatVnd(sampleTuition, language),
      teacherReceivesLabel: formatVnd(teacherReceives, language),
    }
  })

  return (
    <>
      {/* Mobile stacked cards */}
      <div className="space-y-3 sm:hidden print:hidden">
        {formattedTiers.map((row) => (
          <div
            key={row.key}
            className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5 dark:border-[#3F3F3F] dark:bg-[#202020]"
          >
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-gray-200/80 dark:border-[#333333]">
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-neutral-400">
                  {cp.colSlots}
                </span>
                <span className="text-sm font-bold text-gray-900 dark:text-white">
                  {row.slotsLabel}
                </span>
              </div>
              <span className="rounded-full bg-[#990011]/10 px-2.5 py-1 text-xs font-bold text-[#990011] dark:bg-red-950/50 dark:text-red-300">
                {row.percentLabel}
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="block text-gray-500 dark:text-neutral-400">
                  {cp.colOpeningFee}
                </span>
                <span className="mt-0.5 block font-semibold text-gray-800 dark:text-neutral-100">
                  {row.openingFeeLabel}
                </span>
              </div>
              <div className="text-right">
                <span className="block text-gray-500 dark:text-neutral-400">
                  {cp.colExample}
                </span>
                <span className="mt-0.5 block text-[11px] text-gray-400 dark:text-neutral-400">
                  {row.sampleTuitionLabel}
                </span>
                <span className="block font-bold text-emerald-700 dark:text-emerald-300">
                  {row.teacherReceivesLabel}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop & Print table */}
      <div className="hidden sm:block print:block overflow-x-auto -mx-1 px-1">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-gray-200 dark:border-[#3F3F3F] text-left">
              <th scope="col" className="py-2.5 pr-4 text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-neutral-400">
                {cp.colSlots}
              </th>
              <th scope="col" className="py-2.5 px-4 text-right text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-neutral-400">
                {cp.colOpeningFee}
              </th>
              <th scope="col" className="py-2.5 px-4 text-right text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-neutral-400">
                {cp.colCommission}
              </th>
              <th scope="col" className="py-2.5 pl-4 text-right text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-neutral-400">
                {cp.colExample}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-[#333333]">
            {formattedTiers.map((row) => (
              <tr key={row.key} className="break-inside-avoid">
                <td className="py-3 pr-4 font-semibold text-gray-900 dark:text-white">
                  {row.slotsLabel}
                </td>
                <td className="py-3 px-4 text-right text-gray-700 dark:text-neutral-200">
                  {row.openingFeeLabel}
                </td>
                <td className="py-3 px-4 text-right text-gray-700 dark:text-neutral-200">
                  {row.percentLabel}
                </td>
                <td className="py-3 pl-4 text-right text-gray-700 dark:text-neutral-200">
                  <span className="block text-xs text-gray-400 dark:text-neutral-400">
                    {row.sampleTuitionLabel}
                  </span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-300">
                    {row.teacherReceivesLabel}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

const PolicySection = ({ section }) => {
  if (!section) return null
  return (
    <section className="break-inside-avoid space-y-2">
      <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">
        {section.title}
      </h2>
      <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-gray-600 dark:text-neutral-300">
        {(section.body || []).map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </section>
  )
}

const PolicyShell = ({ children }) => (
  <div className="min-h-screen bg-primaryBg dark:bg-[#0F0F0F] print:bg-white">
    <style>{`
      @media print {
        @page { size: A4; margin: 14mm; }
        body { background: #fff !important; }
      }
    `}</style>
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8 print:max-w-none print:px-0 print:py-0">
      {children}
    </div>
  </div>
)

const CommissionPolicyPage = () => {
  const { t, language } = useLanguage()
  const cp = t.courses?.commissionPolicy || {}
  const navigate = useNavigate()
  const { data, isLoading, isError, error, refetch } = useGetPublicCommissionTiersQuery()

  const tiers = useMemo(
    () => (Array.isArray(data?.tiers) ? data.tiers : []),
    [data],
  )
  const config = data?.tuitionFeeConfig || null
  const status = error?.status
  const isNotFoundError = status === 404 || status === "404"

  const baseFee = Number(config?.baseFee ?? 0)
  const perSessionFee = Number(config?.perSessionFee ?? 0)
  const isEmptyData = !tiers.length && !config

  const goBack = () => {
    if (typeof window !== "undefined" && window.history?.length > 1) {
      navigate(-1)
      return
    }
    navigate("/")
  }

  if (isLoading) {
    return (
      <PolicyShell>
        <div className="animate-pulse space-y-4" aria-busy="true" aria-label={cp.loading}>
          <div className="h-5 w-40 rounded bg-gray-200 dark:bg-[#272727]" />
          <div className="h-64 rounded-3xl border border-gray-200/90 dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A]" />
        </div>
      </PolicyShell>
    )
  }

  if (isNotFoundError || (!isError && isEmptyData)) {
    return (
      <PolicyShell>
        <div className="rounded-3xl border border-gray-200/90 dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] p-8 sm:p-12 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-[#990011] dark:bg-rose-950/40 dark:text-red-400">
            <AlertTriangle size={28} aria-hidden="true" />
          </div>
          <h1 className="text-xl font-black text-gray-900 dark:text-white">
            {cp.notFoundTitle}
          </h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-gray-500 dark:text-neutral-400">
            {cp.notFoundDesc}
          </p>
          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <button
              type="button"
              onClick={goBack}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 dark:border-[#3F3F3F] px-4 py-2.5 text-sm font-semibold text-gray-700 dark:text-neutral-200 hover:bg-gray-50 dark:hover:bg-[#272727] transition-colors"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span>{cp.back}</span>
            </button>
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#990011] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#85000f] transition-colors"
            >
              <Home size={15} aria-hidden="true" />
              <span>{cp.backHome}</span>
            </Link>
          </div>
        </div>
      </PolicyShell>
    )
  }

  if (isError) {
    return (
      <PolicyShell>
        <div className="rounded-3xl border border-rose-200 dark:border-rose-900/40 bg-white dark:bg-[#1A1A1A] p-8 sm:p-12 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400">
            <AlertTriangle size={28} aria-hidden="true" />
          </div>
          <h1 className="text-xl font-black text-gray-900 dark:text-white">
            {cp.errorTitle}
          </h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-gray-500 dark:text-neutral-400">
            {cp.errorDesc}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-[#990011] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#85000f] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/50"
          >
            <RefreshCw size={15} aria-hidden="true" />
            <span>{cp.retry}</span>
          </button>
        </div>
      </PolicyShell>
    )
  }

  return (
    <PolicyShell>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-2 rounded-xl border border-gray-200 dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] px-4 py-2.5 text-sm font-semibold text-gray-700 dark:text-neutral-200 hover:bg-gray-50 dark:hover:bg-[#272727] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/40"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{cp.back}</span>
        </button>
        <div className="flex flex-col items-end gap-1">
          <button
            type="button"
            onClick={() => printPolicyDocument()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#990011] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#85000f] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/50"
          >
            <FileDown size={16} aria-hidden="true" />
            <span>{cp.download}</span>
          </button>
          {cp.downloadHint && (
            <span className="text-[11px] text-gray-400 dark:text-neutral-500">
              {cp.downloadHint}
            </span>
          )}
        </div>
      </div>

      <article
        id="commission-policy-document"
        className="rounded-3xl border border-gray-200/90 bg-white p-6 shadow-sm dark:border-[#3F3F3F] dark:bg-[#1A1A1A] sm:p-10 print:rounded-none print:border-0 print:bg-white print:p-0 print:shadow-none"
      >
        {/* Header */}
        <header className="border-b border-gray-100 pb-6 dark:border-[#272727] break-inside-avoid">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#990011] text-white">
              <ShieldCheck size={18} aria-hidden="true" />
            </div>
            <span className="text-sm font-black uppercase tracking-[0.2em] text-[#990011] dark:text-[#FF6B6B]">
              {cp.brand}
            </span>
          </div>
          <h1 className="mt-4 text-2xl font-black leading-tight text-gray-900 dark:text-white sm:text-3xl">
            {cp.title}
          </h1>
          <p className="mt-2 inline-flex items-start gap-1.5 text-xs font-medium leading-relaxed text-gray-500 dark:text-neutral-400">
            <Info size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{cp.effectiveNotice}</span>
          </p>
        </header>

        <div className="space-y-8 pt-6">
          {/* Dynamic commission tiers */}
          <section className="space-y-3 break-inside-avoid">
            <h2 className="text-base font-bold text-gray-900 dark:text-white sm:text-lg">
              {cp.tiersTitle}
            </h2>
            <p className="text-sm leading-relaxed text-gray-600 dark:text-neutral-300">
              {cp.tiersIntro}
            </p>
            <TierTable tiers={tiers} cp={cp} language={language} />
          </section>

          {/* Minimum tuition rule */}
          <section className="break-inside-avoid rounded-2xl border border-gray-200/90 bg-gray-50/60 p-4 dark:border-[#3F3F3F] dark:bg-[#232323] sm:p-5">
            <h2 className="text-base font-bold text-gray-900 dark:text-white sm:text-lg">
              {cp.minimumTuitionTitle}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-gray-600 dark:text-neutral-300">
              {cp.minimumTuitionDesc}
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-gray-200/80 bg-white px-3 py-2 dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
                <span className="block text-[11px] font-semibold uppercase tracking-wide text-gray-400 dark:text-neutral-500">
                  {cp.baseFeeLabel}
                </span>
                <span className="text-sm font-bold text-gray-900 dark:text-white">
                  {formatVnd(baseFee, language)}
                </span>
              </div>
              <div className="rounded-xl border border-gray-200/80 bg-white px-3 py-2 dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
                <span className="block text-[11px] font-semibold uppercase tracking-wide text-gray-400 dark:text-neutral-500">
                  {cp.perSessionFeeLabel}
                </span>
                <span className="text-sm font-bold text-gray-900 dark:text-white">
                  {formatVnd(perSessionFee, language)}
                </span>
              </div>
            </div>
            <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-gray-700 dark:text-neutral-200">
              <CalendarDays size={13} aria-hidden="true" />
              <span>
                {(cp.minimumFormula || "")
                  .replace("{{baseFee}}", formatVnd(baseFee, language))
                  .replace("{{perSessionFee}}", formatVnd(perSessionFee, language))}
              </span>
            </p>
          </section>

          {/* Detailed sections */}
          <div className="space-y-6">
            {["scope", "vouchers", "refunds", "tierChange"].map((key) => (
              <PolicySection key={key} section={cp.sections?.[key]} />
            ))}
          </div>

          <footer className="border-t border-gray-100 pt-4 dark:border-[#272727] break-inside-avoid">
            <p className="text-xs leading-relaxed text-gray-400 dark:text-neutral-500">
              {cp.footerNote}
            </p>
          </footer>
        </div>
      </article>
    </PolicyShell>
  )
}

export default CommissionPolicyPage
