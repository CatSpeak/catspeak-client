import React, { useState } from "react"
import { AlertCircle, Download, FileCheck2, Loader2, RefreshCw } from "lucide-react"
import { toast } from "react-hot-toast"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  downloadInstructorPitCertificateXml,
  useGetInstructorPitCertificatesQuery,
} from "../api/payoutsApi"
import PitCertificatesList from "./PitCertificatesList"

const YEAR_OPTIONS = [2024, 2025, 2026, 2027]

const STATUS_TONES = {
  Pending:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300",
  Issued:
    "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-300",
  Exported:
    "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-300",
  Signed:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300",
  Replaced:
    "border-rose-200 bg-rose-50 text-rose-700 dark:border-red-900/60 dark:bg-red-950/20 dark:text-rose-300",
}
const DEFAULT_TONE =
  "border-neutral-200 bg-neutral-100 text-neutral-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
const BADGE =
  "inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold"
const CARD =
  "rounded-xl border border-[#DEE0E5] bg-white p-4 shadow-2xs dark:border-[#3F3F3F] dark:bg-[#1E1E1E] sm:p-5"
const BTN =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#DEE0E5] bg-white px-3 py-2 text-xs font-bold text-[#14171F] transition-colors hover:bg-[#F7F7F8] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#3F3F3F] dark:bg-[#202020] dark:text-white dark:hover:bg-[#2A2A2A]"
const FIELD =
  "min-h-[44px] w-full rounded-lg border border-[#DEE0E5] bg-white px-3 py-2 text-sm text-[#14171F] outline-none focus:border-[#990011] dark:border-[#3F3F3F] dark:bg-[#202020] dark:text-white dark:focus:border-[#FF6B6B]"

const normalizeRows = (data) =>
  Array.isArray(data)
    ? data
    : Array.isArray(data?.items)
      ? data.items
      : Array.isArray(data?.data)
        ? data.data
        : []

export default function TeacherPitCertificatesPanel() {
  const { t } = useLanguage()
  const ct = t?.billing?.payouts?.certificates || {}
  const [year, setYear] = useState("all")
  const [downloadingId, setDownloadingId] = useState(null)
  const queryArg = year === "all" ? undefined : { taxYear: Number(year) }
  const { data, isLoading, isError, isFetching, refetch } =
    useGetInstructorPitCertificatesQuery(queryArg)
  const rows = normalizeRows(data)

  const handleDownload = async (cert) => {
    if (!cert?.id) return
    setDownloadingId(cert.id)
    try {
      await downloadInstructorPitCertificateXml(cert.id, cert)
      toast.success(ct.downloadSuccess || "")
    } catch {
      toast.error(ct.downloadError || "")
    } finally {
      setDownloadingId(null)
    }
  }

  const statusBadge = (status) => (
    <span
      data-testid={`pit-certificate-status-${status}`}
      className={`${BADGE} ${STATUS_TONES[status] || DEFAULT_TONE}`}
    >
      {ct.statuses?.[status] || status || "—"}
    </span>
  )

  const downloadButton = (cert, extraClass = "") => {
    const isDownloading = downloadingId === cert.id
    return (
      <button
        type="button"
        data-testid={`pit-certificate-download-${cert.id}`}
        onClick={() => handleDownload(cert)}
        disabled={isDownloading}
        className={`${BTN} ${extraClass}`}
      >
        {isDownloading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Download className="h-3.5 w-3.5" />
        )}
        {isDownloading ? ct.downloading || "" : ct.downloadXml || ""}
      </button>
    )
  }

  return (
    <section data-testid="teacher-pit-certificates-panel" className={CARD}>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-[#14171F] dark:text-white">
            <FileCheck2 className="h-4 w-4 text-[#72000D] dark:text-red-400" />
            {ct.title || ""}
          </h2>
          <p className="mt-1 text-sm text-[#6E788C] dark:text-neutral-400">
            {ct.subtitle || ""}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 text-xs font-semibold text-[#6E788C] dark:text-neutral-400">
            {ct.yearFilter || ""}
            <select
              data-testid="pit-certificates-year-filter"
              value={year}
              onChange={(event) => setYear(event.target.value)}
              className={FIELD}
            >
              <option value="all">{ct.allYears || ""}</option>
              {YEAR_OPTIONS.map((option) => (
                <option key={option} value={String(option)}>
                  {option}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => refetch?.()}
            disabled={isFetching}
            className={BTN}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`}
            />
            {ct.refresh || ""}
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2" aria-hidden="true">
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className="h-12 animate-pulse rounded-lg bg-neutral-100 dark:bg-neutral-800"
            />
          ))}
        </div>
      ) : isError ? (
        <div
          role="alert"
          data-testid="pit-certificates-error"
          className="flex flex-col items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-red-900/60 dark:bg-red-950/20 dark:text-rose-300"
        >
          <span className="flex items-center gap-2 font-semibold">
            <AlertCircle className="h-4 w-4" />
            {ct.loadError || ""}
          </span>
          <button type="button" onClick={() => refetch?.()} className={BTN}>
            <RefreshCw className="h-3.5 w-3.5" />
            {ct.retry || ""}
          </button>
        </div>
      ) : rows.length === 0 ? (
        <div
          data-testid="pit-certificates-empty"
          className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-[#DEE0E5] px-4 py-10 text-center dark:border-[#3F3F3F]"
        >
          <FileCheck2 className="h-8 w-8 text-[#6E788C] dark:text-neutral-400" />
          <p className="text-sm font-semibold text-[#14171F] dark:text-white">
            {ct.empty || ""}
          </p>
        </div>
      ) : (
        <PitCertificatesList
          rows={rows}
          ct={ct}
          statusBadge={statusBadge}
          downloadButton={downloadButton}
        />
      )}
    </section>
  )
}
