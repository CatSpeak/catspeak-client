import React, { useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { ChevronDown, Filter, RefreshCw, RotateCcw } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { Pagination } from "@/shared/components/ui/navigation"
import SearchInput from "@/shared/components/ui/inputs/SearchInput"
import { formatCurrency } from "../utils/checkoutUtils"
import {
  REFUND_STATUS,
  useGetBillingRefundsQuery,
} from "../api/billingRefundsApi"
import RefundHistorySkeleton from "./RefundHistorySkeleton"
import RefundDetailDrawer from "./RefundDetailDrawer"

const PAGE_SIZE = 10

const STATUS_PILL_TONES = {
  Succeeded:
    "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50",
  Failed:
    "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50",
  Rejected:
    "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50",
  NeedsBankCorrection:
    "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50",
  CancelledByUser:
    "bg-gray-100 text-gray-700 border-gray-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700",
  AwaitingDestinationChoice:
    "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50",
}

const formatDateTime = (value, language) => {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleString(language || "vi", {
    dateStyle: "short",
    timeStyle: "short",
  })
}

const normalizeRows = (data) => {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.items)) return data.items
  if (Array.isArray(data?.data)) return data.data
  return []
}

/**
 * Ticket #27D part 2: v2 refund history. Listing, filtering and deep-linking
 * (`?refundId=`) all read from `v1/billing/refunds`; the drawer owns detail.
 */
export default function RefundHistoryTab() {
  const { t, language } = useLanguage()
  const refundT = t.billing?.refunds || t.refunds || {}
  const statusesT = useMemo(() => refundT.statuses || {}, [refundT.statuses])
  const [searchParams, setSearchParams] = useSearchParams()

  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)

  const selectedRefundId = searchParams.get("refundId")

  const { data, isLoading, isFetching, refetch } = useGetBillingRefundsQuery({
    status: statusFilter === "all" ? undefined : statusFilter,
    page: currentPage,
    pageSize: PAGE_SIZE,
  })

  const rows = normalizeRows(data)
  const totalCount = Number(data?.totalCount ?? data?.total ?? rows.length)
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))

  const statusOptions = useMemo(
    () => [
      { value: "all", label: refundT.allStatuses || "" },
      ...Object.values(REFUND_STATUS).map((value) => ({
        value,
        label: statusesT[value] || value,
      })),
    ],
    [refundT.allStatuses, statusesT],
  )

  const activeStatusLabel =
    statusOptions.find((option) => option.value === statusFilter)?.label ||
    refundT.allStatuses ||
    ""

  const filteredRows = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((row) =>
      [row.refundCode, row.orderCode, row.paymentOrderCode, row.paymentOrderId]
        .filter((value) => value !== null && value !== undefined && value !== "")
        .some((value) => String(value).toLowerCase().includes(needle)),
    )
  }, [rows, searchQuery])

  const openDetail = (refundId) => {
    const next = new URLSearchParams(searchParams)
    next.set("refundId", String(refundId))
    setSearchParams(next, { replace: true })
  }

  const closeDetail = () => {
    const next = new URLSearchParams(searchParams)
    next.delete("refundId")
    setSearchParams(next, { replace: true })
  }

  const statusPill = (status) => (
    <span
      className={`inline-flex whitespace-nowrap shrink-0 items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
        STATUS_PILL_TONES[status] ||
        "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900/50"
      }`}
    >
      {statusesT[status] || status || "—"}
    </span>
  )

  const viewButton = (refund) => (
    <button
      type="button"
      onClick={() => openDetail(refund.refundId ?? refund.id)}
      data-testid={`refund-view-${refund.refundId ?? refund.id}`}
      className="inline-flex min-h-[44px] shrink-0 whitespace-nowrap items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50 dark:border-neutral-600 dark:bg-transparent dark:text-neutral-200 dark:hover:bg-neutral-800"
    >
      {refundT.viewDetails || ""}
    </button>
  )

  if (isLoading) {
    return <RefundHistorySkeleton />
  }

  return (
    <div className="!justify-start min-h-[500px]">
      <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="w-full lg:max-w-sm">
          <SearchInput
            placeholder={refundT.searchPlaceholder || ""}
            value={searchQuery}
            onChange={(value) => {
              setSearchQuery(value)
              setCurrentPage(1)
            }}
            className="min-h-[44px]"
          />
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between lg:justify-end">
          <div className="relative flex min-h-[46px] w-full sm:w-auto sm:min-w-[200px] items-center gap-2 rounded-full border border-gray-300 bg-white px-3.5 text-sm text-gray-700 focus-within:ring-2 focus-within:ring-cath-red-700/30 dark:border-neutral-600 dark:bg-[#1A1A1A] dark:text-neutral-200">
            <Filter className="h-4 w-4 shrink-0 text-gray-400" />
            <span
              className="flex-1 truncate text-sm font-semibold text-gray-800 dark:text-white"
              aria-hidden="true"
            >
              {activeStatusLabel}
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
            <select
              data-testid="refund-status-filter"
              aria-label={refundT.statusFilterLabel || ""}
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value || "all")
                setCurrentPage(1)
              }}
              className="absolute inset-0 min-h-[44px] h-full w-full cursor-pointer opacity-0 dark:bg-[#1A1A1A] dark:text-white"
            >
              {statusOptions.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                  className="bg-white text-gray-900 dark:bg-[#1A1A1A] dark:text-white"
                >
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex min-h-[44px] shrink-0 whitespace-nowrap items-center justify-center gap-2 rounded-full border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-60 dark:border-neutral-600 dark:bg-[#1A1A1A] dark:text-neutral-200 dark:hover:bg-neutral-800"
          >
            <RefreshCw className={`h-4 w-4 shrink-0 ${isFetching ? "animate-spin" : ""}`} />
            {refundT.refresh || ""}
          </button>
        </div>
      </div>

      {filteredRows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-gray-300 px-4 py-12 text-center dark:border-[#3F3F3F]">
          <RotateCcw className="h-8 w-8 text-gray-400 dark:text-neutral-500" />
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">
            {refundT.emptyTitle || ""}
          </h3>
          <p className="max-w-md text-xs text-gray-500 dark:text-neutral-400">
            {refundT.emptyDesc || ""}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500 dark:border-[#3F3F3F] dark:text-neutral-400">
                  <th scope="col" className="px-2 py-2 font-semibold">
                    {refundT.columns?.refundCode || refundT.searchPlaceholder || ""}
                  </th>
                  <th scope="col" className="px-2 py-2 font-semibold">
                    {refundT.columns?.order || ""}
                  </th>
                  <th scope="col" className="px-2 py-2 text-right font-semibold">
                    {refundT.columns?.amount || ""}
                  </th>
                  <th scope="col" className="px-2 py-2 font-semibold">
                    {refundT.columns?.status || refundT.statusFilterLabel || ""}
                  </th>
                  <th scope="col" className="px-2 py-2 font-semibold">
                    {refundT.columns?.createdAt || ""}
                  </th>
                  <th scope="col" className="px-2 py-2 text-right font-semibold">
                    {refundT.viewDetails || ""}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((refund) => (
                  <tr
                    key={refund.refundId ?? refund.id}
                    className="border-b border-gray-100 align-middle last:border-0 dark:border-[#2E2E2E]"
                  >
                    <td className="px-2 py-3 font-mono text-xs font-semibold text-gray-900 dark:text-white">
                      {refund.refundCode || "—"}
                    </td>
                    <td className="px-2 py-3 text-xs text-gray-600 dark:text-neutral-300">
                      {refund.orderCode ||
                        refund.paymentOrderCode ||
                        (refund.paymentOrderId ? `#${refund.paymentOrderId}` : "—")}
                    </td>
                    <td className="px-2 py-3 text-right text-xs font-semibold tabular-nums text-gray-900 dark:text-white">
                      {formatCurrency(
                        Number(
                          refund.requestedTotalVnd ?? refund.amountVnd ?? 0,
                        ),
                        language,
                      )}
                    </td>
                    <td className="px-2 py-3">{statusPill(refund.status)}</td>
                    <td className="px-2 py-3 text-xs tabular-nums text-gray-500 dark:text-neutral-400">
                      {formatDateTime(
                        refund.createdAtUtc || refund.createdAt,
                        language,
                      )}
                    </td>
                    <td className="px-2 py-3 text-right">{viewButton(refund)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile & tablet cards */}
          <ul className="space-y-3 lg:hidden">
            {filteredRows.map((refund) => (
              <li
                key={refund.refundId ?? refund.id}
                className="rounded-xl border border-gray-200 p-3 dark:border-[#3F3F3F]"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="min-w-0 break-words font-mono text-xs font-semibold text-gray-900 dark:text-white">
                    {refund.refundCode || "—"}
                  </span>
                  {statusPill(refund.status)}
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  <dt className="text-gray-500 dark:text-neutral-400">
                    {refundT.columns?.order || ""}
                  </dt>
                  <dd className="text-right text-gray-900 dark:text-neutral-200">
                    {refund.orderCode ||
                      refund.paymentOrderCode ||
                      (refund.paymentOrderId ? `#${refund.paymentOrderId}` : "—")}
                  </dd>
                  <dt className="text-gray-500 dark:text-neutral-400">
                    {refundT.columns?.amount || ""}
                  </dt>
                  <dd className="text-right font-semibold tabular-nums text-gray-900 dark:text-white">
                    {formatCurrency(
                      Number(refund.requestedTotalVnd ?? refund.amountVnd ?? 0),
                      language,
                    )}
                  </dd>
                  <dt className="text-gray-500 dark:text-neutral-400">
                    {refundT.columns?.createdAt || ""}
                  </dt>
                  <dd className="text-right tabular-nums text-gray-500 dark:text-neutral-400">
                    {formatDateTime(
                      refund.createdAtUtc || refund.createdAt,
                      language,
                    )}
                  </dd>
                </dl>
                <div className="mt-2 flex justify-end">{viewButton(refund)}</div>
              </li>
            ))}
          </ul>

          {totalPages > 1 && (
            <div className="mt-6">
              <Pagination
                page={currentPage}
                totalPages={totalPages}
                onChangePage={setCurrentPage}
              />
            </div>
          )}
        </>
      )}

      <RefundDetailDrawer
        isOpen={Boolean(selectedRefundId)}
        refundId={selectedRefundId}
        onClose={closeDetail}
      />
    </div>
  )
}
