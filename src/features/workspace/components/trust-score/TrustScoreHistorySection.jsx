import React, { useState } from "react"
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  FilterX,
  Flag,
  Loader2,
  TrendingDown,
  TrendingUp,
} from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import { useLanguage } from "@/shared/context/LanguageContext"

const CRITERIA_GROUPS = [
  "Qualification",
  "Performance",
  "Reliability",
  "Penalty",
  "RuleVersion",
  "Inactivity",
]
const CHANGE_TYPES = ["Initial", "Increase", "Decrease", "StatusChange"]
const LOCALE_MAP = { vi: "vi-VN", en: "en-US", ja: "ja-JP", zh: "zh-CN" }

const INPUT_CLASS =
  "min-h-[44px] rounded-xl border border-gray-200 bg-white px-3 text-xs text-gray-900 focus:border-cath-red-600 focus:outline-none focus:ring-2 focus:ring-cath-red-600/20 dark:border-[#3A3A3A] dark:bg-[#242424] dark:text-white"
const BTN_SECONDARY =
  "inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-gray-200 bg-white px-3.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-600 dark:border-[#3A3A3A] dark:bg-[#242424] dark:text-neutral-200 dark:hover:bg-[#303030] motion-reduce:transition-none"
const BTN_PRIMARY =
  "inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-cath-red-600 px-3.5 text-xs font-semibold text-white hover:bg-cath-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1A1A1A] motion-reduce:transition-none"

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

const formatDelta = (delta) =>
  typeof delta === "number" && !Number.isNaN(delta)
    ? delta > 0
      ? `+${delta}`
      : String(delta)
    : "—"

const formatScoreTransition = (item, copy) => {
  const prev =
    typeof item?.previousDisplayedScore === "number"
      ? item.previousDisplayedScore
      : null
  const next =
    typeof item?.newDisplayedScore === "number" ? item.newDisplayedScore : null
  if (prev !== null && next !== null) return `${prev} → ${next}`
  if (next !== null) return String(next)
  if (item?.previousStatus || item?.newStatus) {
    return `${item.previousStatus || "—"} → ${item.newStatus || "—"}`
  }
  return copy?.statusChanged || "—"
}

const getChangeBadgeClass = (type) => {
  if (type === "Increase") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300"
  }
  if (type === "Decrease") {
    return "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
  }
  if (type === "Initial") {
    return "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800/60 dark:bg-blue-950/40 dark:text-blue-300"
  }
  return "border-gray-200 bg-gray-100 text-gray-700 dark:border-[#3F3F3F] dark:bg-[#272727] dark:text-neutral-300"
}

const TrustScoreHistorySection = ({
  historyData,
  isLoading = false,
  isFetching = false,
  filters = {},
  onFilterChange,
  onClearFilters,
  onPageChange,
  onOpenAppeal,
  onViewAppeal,
  highlightedHistoryId,
  ts,
  language = "vi",
}) => {
  const { t } = useLanguage()
  const rootCopy = ts || t?.trustScore || {}
  const copy = rootCopy.history || {}
  const appealsCopy = rootCopy.appeals || {}
  const paginationCopy = rootCopy.pagination || {}
  const [detailItem, setDetailItem] = useState(null)

  const items = Array.isArray(historyData?.items)
    ? historyData.items
    : Array.isArray(historyData?.data)
      ? historyData.data
      : []
  const pagination = historyData?.pagination || {}
  const page = Number(pagination.page ?? historyData?.page ?? 1)
  const pageSize = Math.max(
    1,
    Number(pagination.pageSize ?? historyData?.pageSize ?? 20),
  )
  const totalCount = Number(
    pagination.total ??
      pagination.totalCount ??
      historyData?.totalCount ??
      historyData?.total ??
      0,
  )
  const totalPages = Math.max(
    1,
    Number(
      pagination.totalPages ??
        historyData?.totalPages ??
        (totalCount > 0 ? Math.ceil(totalCount / pageSize) : 1),
    ),
  )
  const hasFilters = Boolean(
    filters?.fromDate ||
      filters?.toDate ||
      filters?.criteriaGroup ||
      filters?.changeType,
  )

  const renderAppealAction = (item) => {
    if (item?.existingAppealId) {
      return (
        <button
          type="button"
          onClick={() => onViewAppeal?.(item.existingAppealId)}
          className={BTN_SECONDARY}
        >
          {copy.viewAppeal}
        </button>
      )
    }
    if (item?.canAppealNow && item?.triggerSourceType && item?.triggerSourceId) {
      return (
        <button
          type="button"
          onClick={() => onOpenAppeal?.(item)}
          className={BTN_PRIMARY}
        >
          <Flag size={13} aria-hidden="true" />
          <span>{copy.appealBtn}</span>
        </button>
      )
    }
    if (item?.isAppealable) {
      return (
        <span className="text-xs text-gray-400 dark:text-neutral-500">
          {copy.windowExpired}
        </span>
      )
    }
    return null
  }

  const renderChangePill = (item) => (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getChangeBadgeClass(
        item.changeType,
      )}`}
    >
      {item.changeType === "Increase" && <TrendingUp size={12} aria-hidden="true" />}
      {item.changeType === "Decrease" && <TrendingDown size={12} aria-hidden="true" />}
      {copy.changeTypes?.[item.changeType] || item.changeType || "—"}
      {typeof item.displayedDelta === "number" && item.displayedDelta !== 0
        ? ` (${formatDelta(item.displayedDelta)})`
        : ""}
    </span>
  )

  return (
    <section
      aria-label={copy.title || "Score history"}
      className="bg-white dark:bg-[#1A1A1A] border border-gray-200 dark:border-[#2E2E2E] rounded-2xl p-5 sm:p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">
            {copy.title}
          </h2>
          {copy.subtitle && (
            <p className="mt-0.5 text-xs sm:text-sm text-gray-600 dark:text-neutral-400">
              {copy.subtitle}
            </p>
          )}
        </div>
        {isFetching && !isLoading && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-neutral-400">
            <Loader2 size={14} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
            {rootCopy.page?.loading}
          </span>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-2.5">
        {[
          { id: "trust-history-from", label: copy.filters?.fromDate, field: "fromDate", type: "date" },
          { id: "trust-history-to", label: copy.filters?.toDate, field: "toDate", type: "date" },
        ].map((f) => (
          <div key={f.field} className="flex flex-col gap-1">
            <label htmlFor={f.id} className="text-[11px] font-semibold text-gray-600 dark:text-neutral-400">
              {f.label}
            </label>
            <input
              id={f.id}
              type={f.type}
              value={filters?.[f.field] || ""}
              onChange={(e) => onFilterChange?.(f.field, e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        ))}
        {[
          { id: "trust-history-group", label: copy.filters?.criteriaGroup, field: "criteriaGroup", all: copy.filters?.allGroups, opts: CRITERIA_GROUPS, dict: copy.groups },
          { id: "trust-history-type", label: copy.filters?.changeType, field: "changeType", all: copy.filters?.allTypes, opts: CHANGE_TYPES, dict: copy.changeTypes },
        ].map((s) => (
          <div key={s.field} className="flex flex-col gap-1">
            <label htmlFor={s.id} className="text-[11px] font-semibold text-gray-600 dark:text-neutral-400">
              {s.label}
            </label>
            <select
              id={s.id}
              value={filters?.[s.field] || ""}
              onChange={(e) => onFilterChange?.(s.field, e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">{s.all}</option>
              {s.opts.map((opt) => (
                <option key={opt} value={opt}>{s.dict?.[opt] || opt}</option>
              ))}
            </select>
          </div>
        ))}
        <button type="button" onClick={onClearFilters} disabled={!hasFilters} className={BTN_SECONDARY}>
          <FilterX size={14} aria-hidden="true" />
          <span>{copy.clearFilters}</span>
        </button>
      </div>

      {/* Body */}
      <div className="mt-5">
        {isLoading ? (
          <div className="space-y-3" aria-busy="true">
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-14 w-full rounded-xl bg-gray-100 dark:bg-[#242424] animate-pulse motion-reduce:animate-none"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-200 dark:border-[#333333] px-4 py-10 text-center">
            <p className="text-sm font-medium text-gray-600 dark:text-neutral-300">
              {hasFilters ? copy.emptyFiltered : copy.empty}
            </p>
            {hasFilters && onClearFilters && (
              <button type="button" onClick={onClearFilters} className={`mt-3 ${BTN_SECONDARY}`}>
                {copy.clearFilters}
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="hidden 2xl:block overflow-x-auto rounded-xl border border-gray-200 dark:border-[#2E2E2E]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-gray-50 dark:bg-[#222222] text-gray-600 dark:text-neutral-300">
                  <tr>
                    {[
                      [copy.columns?.date, "whitespace-nowrap"],
                      [copy.columns?.group, "whitespace-nowrap"],
                      [copy.columns?.change, "whitespace-nowrap"],
                      [copy.columns?.score, "whitespace-nowrap"],
                      [copy.columns?.reason, "min-w-[200px]"],
                      [copy.columns?.action, "whitespace-nowrap text-right"],
                    ].map(([label, align], i) => (
                      <th key={i} scope="col" className={`px-4 py-3 font-semibold ${align}`}>{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-[#2E2E2E]">
                  {items.map((item) => {
                    const hl = Boolean(highlightedHistoryId) && String(item.id) === String(highlightedHistoryId)
                    return (
                      <tr key={item.id} className={`transition-colors motion-reduce:transition-none ${hl ? "ring-2 ring-inset ring-cath-red-600/60 bg-red-50/40 dark:bg-red-950/20" : "hover:bg-gray-50/70 dark:hover:bg-[#222222]/60"}`}>
                        <td className="whitespace-nowrap px-4 py-3 text-gray-700 dark:text-neutral-200 tabular-nums">{formatDateTime(item.createdAtUtc, language)}</td>
                        <td className="whitespace-nowrap px-4 py-3 font-medium text-gray-800 dark:text-neutral-100">{copy.groups?.[item.criteriaGroup] || item.criteriaGroup || "—"}</td>
                        <td className="whitespace-nowrap px-4 py-3">{renderChangePill(item)}</td>
                        <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums text-gray-900 dark:text-white">{formatScoreTransition(item, copy)}</td>
                        <td className="min-w-[200px] max-w-xs px-4 py-3 text-gray-600 dark:text-neutral-300"><p className="line-clamp-2">{item.reasonSummary || item.reasonCode || "—"}</p></td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            {renderAppealAction(item)}
                            <button type="button" aria-label={copy.detailTitle} onClick={() => setDetailItem(item)} className={`${BTN_SECONDARY} min-w-[44px]`}>
                              <Eye size={14} aria-hidden="true" /><span>{copy.detailTitle}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="2xl:hidden space-y-3">
              {items.map((item) => {
                const hl =
                  Boolean(highlightedHistoryId) &&
                  String(item.id) === String(highlightedHistoryId)
                return (
                  <article
                    key={item.id}
                    className={`rounded-xl border p-4 transition-colors motion-reduce:transition-none ${
                      hl
                        ? "border-cath-red-600 ring-2 ring-cath-red-600/60 bg-red-50/40 dark:bg-red-950/20"
                        : "border-gray-200 bg-gray-50/50 dark:border-[#2E2E2E] dark:bg-[#222222]/60"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-gray-500 dark:text-neutral-400 tabular-nums">
                        {formatDateTime(item.createdAtUtc, language)}
                      </span>
                      {renderChangePill(item)}
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-gray-800 dark:text-neutral-100">
                        {copy.groups?.[item.criteriaGroup] || item.criteriaGroup || "—"}
                      </span>
                      <span className="text-sm font-bold tabular-nums text-gray-900 dark:text-white">
                        {formatScoreTransition(item, copy)}
                      </span>
                    </div>
                    {(item.reasonSummary || item.reasonCode) && (
                      <p className="mt-2 text-xs leading-relaxed text-gray-600 dark:text-neutral-300">
                        {item.reasonSummary || item.reasonCode}
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-gray-200/70 pt-3 dark:border-[#333333]">
                      {renderAppealAction(item)}
                      <button type="button" onClick={() => setDetailItem(item)} className={BTN_SECONDARY}>
                        <Eye size={14} aria-hidden="true" />
                        <span>{copy.detailTitle}</span>
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          </>
        )}
      </div>

      {totalPages > 1 && (
        <div className="mt-5 flex items-center justify-between border-t border-gray-100 pt-4 dark:border-[#2E2E2E]">
          <button type="button" disabled={page <= 1} onClick={() => onPageChange?.(page - 1)} className={BTN_SECONDARY}>
            <ChevronLeft size={15} aria-hidden="true" /><span>{paginationCopy.prev}</span>
          </button>
          <span className="text-xs font-semibold tabular-nums text-gray-600 dark:text-neutral-300">
            {interpolate(paginationCopy.pageInfo || "{{page}} / {{totalPages}}", { page, totalPages })}
          </span>
          <button type="button" disabled={page >= totalPages} onClick={() => onPageChange?.(page + 1)} className={BTN_SECONDARY}>
            <span>{paginationCopy.next}</span><ChevronRight size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Detail Modal */}
      <Modal
        open={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        title={copy.detailTitle}
        className="max-w-lg"
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2">
            {detailItem && renderAppealAction(detailItem)}
            <button type="button" onClick={() => setDetailItem(null)} className={BTN_SECONDARY}>
              {copy.closeDetail}
            </button>
          </div>
        }
      >
        {detailItem && (
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 py-2 text-xs">
            {[
              [copy.columns?.date, formatDateTime(detailItem.createdAtUtc, language)],
              [copy.columns?.group, copy.groups?.[detailItem.criteriaGroup] || detailItem.criteriaGroup || "—"],
              [copy.previousScore, detailItem.previousDisplayedScore ?? detailItem.previousStatus ?? "—"],
              [copy.newScore, detailItem.newDisplayedScore ?? detailItem.newStatus ?? "—"],
              [copy.delta, formatDelta(detailItem.displayedDelta)],
              [copy.triggerSource, appealsCopy.sourceTypes?.[detailItem.triggerSourceType] || detailItem.triggerSourceType || "—"],
              [copy.sourceId, detailItem.triggerSourceId ?? "—"],
              [copy.reasonCode, detailItem.reasonCode || "—"],
              [
                copy.appealStatus,
                detailItem.existingAppealStatus
                  ? appealsCopy.statuses?.[detailItem.existingAppealStatus] || detailItem.existingAppealStatus
                  : detailItem.existingAppealId
                    ? copy.appealedLabel
                    : detailItem.canAppealNow
                      ? copy.appealBtn
                      : detailItem.isAppealable
                        ? copy.windowExpired
                        : copy.notAppealable,
              ],
            ].map(([label, val]) => (
              <div key={label}>
                <dt className="font-medium text-gray-500 dark:text-neutral-400">{label}</dt>
                <dd className="mt-0.5 font-semibold text-gray-900 dark:text-white tabular-nums">{val}</dd>
              </div>
            ))}
            <div className="sm:col-span-2">
              <dt className="font-medium text-gray-500 dark:text-neutral-400">{copy.columns?.reason}</dt>
              <dd className="mt-1 rounded-xl bg-gray-50 dark:bg-[#222222] p-3 text-gray-800 dark:text-neutral-200 leading-relaxed">
                {detailItem.reasonSummary || "—"}
              </dd>
            </div>
          </dl>
        )}
      </Modal>
    </section>
  )
}

export default TrustScoreHistorySection
