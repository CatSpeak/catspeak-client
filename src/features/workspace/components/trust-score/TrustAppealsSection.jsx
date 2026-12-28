import React, { useCallback, useEffect, useRef, useState } from "react"
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  Loader2,
  Paperclip,
} from "lucide-react"
import { toast } from "react-hot-toast"
import Modal from "@/shared/components/ui/Modal"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useLazyDownloadTeacherTrustAppealEvidenceQuery } from "@/store/api/teacherTrustApi"
import { triggerFileDownloadFromResult } from "@/shared/utils/fileDownload"

const STATUS_OPTIONS = ["", "Pending", "Approved", "Rejected"]
const LOCALE_MAP = { vi: "vi-VN", en: "en-US", ja: "ja-JP", zh: "zh-CN" }

const BTN_SECONDARY =
  "inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-800 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-600 dark:border-[#3A3A3A] dark:bg-[#242424] dark:text-neutral-100 dark:hover:bg-[#303030] motion-reduce:transition-none"
const BTN_PRIMARY =
  "inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-cath-red-600 px-4 text-xs font-semibold text-white hover:bg-cath-red-700 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-600 motion-reduce:transition-none"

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

const formatBytes = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB"
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

const getStatusBadgeClass = (status) => {
  if (status === "Approved") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300"
  }
  if (status === "Rejected") {
    return "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
  }
  return "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300"
}

const TrustAppealsSection = ({
  appealsData,
  isLoading = false,
  isFetching = false,
  statusFilter = "",
  onStatusFilterChange,
  onPageChange,
  highlightedAppealId,
  ts,
  language = "vi",
}) => {
  const { t } = useLanguage()
  const rootCopy = ts || t?.trustScore || {}
  const copy = rootCopy.appeals || {}
  const paginationCopy = rootCopy.pagination || {}

  const [triggerDownloadEvidence] =
    useLazyDownloadTeacherTrustAppealEvidenceQuery()
  const [loadingKey, setLoadingKey] = useState("")
  const [previewState, setPreviewState] = useState(null)
  const activeObjectUrlRef = useRef("")

  const revokeActivePreviewUrl = useCallback(() => {
    if (
      activeObjectUrlRef.current &&
      typeof window !== "undefined" &&
      typeof window.URL?.revokeObjectURL === "function"
    ) {
      window.URL.revokeObjectURL(activeObjectUrlRef.current)
    }
    activeObjectUrlRef.current = ""
  }, [])

  const closePreview = useCallback(() => {
    revokeActivePreviewUrl()
    setPreviewState(null)
  }, [revokeActivePreviewUrl])

  useEffect(() => () => revokeActivePreviewUrl(), [revokeActivePreviewUrl])

  const items = Array.isArray(appealsData?.items)
    ? appealsData.items
    : Array.isArray(appealsData?.data)
      ? appealsData.data
      : []
  const pagination = appealsData?.pagination || {}
  const page = Number(pagination.page ?? appealsData?.page ?? 1)
  const pageSize = Math.max(
    1,
    Number(pagination.pageSize ?? appealsData?.pageSize ?? 20),
  )
  const totalCount = Number(
    pagination.total ??
      pagination.totalCount ??
      appealsData?.totalCount ??
      appealsData?.total ??
      0,
  )
  const totalPages = Math.max(
    1,
    Number(
      pagination.totalPages ??
        appealsData?.totalPages ??
        (totalCount > 0 ? Math.ceil(totalCount / pageSize) : 1),
    ),
  )

  const handlePreviewEvidence = async (appealId, evidence) => {
    setLoadingKey(`preview-${appealId}-${evidence.index}`)
    try {
      const result = await triggerDownloadEvidence(
        { appealId, index: evidence.index, download: false },
        false,
      ).unwrap()
      const objectUrl =
        typeof result?.objectUrl === "string" ? result.objectUrl : ""
      if (!objectUrl || !objectUrl.startsWith("blob:")) {
        if (objectUrl && typeof window !== "undefined") {
          window.URL?.revokeObjectURL?.(objectUrl)
        }
        toast.error(copy.previewError || "Could not load preview")
        return
      }
      revokeActivePreviewUrl()
      activeObjectUrlRef.current = objectUrl
      setPreviewState({
        appealId,
        evidence,
        objectUrl,
        fileName: evidence.fileName || copy.previewTitle || "Evidence",
        contentType: (result?.type || evidence.contentType || "").toLowerCase(),
      })
    } catch {
      toast.error(copy.previewError || "Could not load preview")
    } finally {
      setLoadingKey("")
    }
  }

  const handleDownloadEvidence = async (appealId, evidence) => {
    setLoadingKey(`download-${appealId}-${evidence.index}`)
    try {
      const result = await triggerDownloadEvidence(
        { appealId, index: evidence.index, download: true },
        false,
      ).unwrap()
      triggerFileDownloadFromResult(result, evidence.fileName || "evidence", {
        deferRevokeMs: 1000,
      })
    } catch {
      toast.error(copy.downloadError || "Could not download file")
    } finally {
      setLoadingKey("")
    }
  }

  const canRenderImage =
    Boolean(previewState?.objectUrl) &&
    previewState.objectUrl.startsWith("blob:") &&
    previewState.contentType.startsWith("image/")
  const canRenderPdf =
    Boolean(previewState?.objectUrl) &&
    previewState.objectUrl.startsWith("blob:") &&
    previewState.contentType === "application/pdf"

  return (
    <section
      aria-label={copy.title || "Appeals"}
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

      {/* Status Filter Chips */}
      <div role="group" aria-label={copy.filterStatus} className="mt-4 flex flex-wrap gap-2">
        {STATUS_OPTIONS.map((status) => {
          const active = (statusFilter || "") === status
          const label = status === "" ? copy.allStatuses : copy.statuses?.[status] || status
          return (
            <button
              key={status || "all"}
              type="button"
              aria-pressed={active}
              onClick={() => onStatusFilterChange?.(status)}
              className={`inline-flex min-h-[44px] items-center justify-center whitespace-nowrap shrink-0 rounded-full border px-4 text-xs font-semibold transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-600 ${
                active
                  ? "border-cath-red-600 bg-cath-red-600 text-white"
                  : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-[#3A3A3A] dark:bg-[#242424] dark:text-neutral-200 dark:hover:bg-[#303030]"
              }`}
            >
              {label}
            </button>
          )
        })}
      </div>

      {/* Appeals List */}
      <div className="mt-5">
        {isLoading ? (
          <div className="space-y-3" aria-busy="true">
            {[1, 2].map((row) => (
              <div
                key={row}
                className="h-28 w-full rounded-xl bg-gray-100 dark:bg-[#242424] animate-pulse motion-reduce:animate-none"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-200 dark:border-[#333333] px-4 py-10 text-center">
            <p className="text-sm font-medium text-gray-600 dark:text-neutral-300">
              {statusFilter ? copy.emptyFiltered : copy.empty}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((appeal) => {
              const hl =
                Boolean(highlightedAppealId) &&
                String(appeal.id) === String(highlightedAppealId)
              const sourceTypeLabel =
                copy.sourceTypes?.[appeal.triggerSourceType] ||
                appeal.triggerSourceType ||
                "—"
              const evidences = Array.isArray(appeal.evidences) ? appeal.evidences : []

              return (
                <article
                  key={appeal.id}
                  className={`rounded-2xl border p-4 sm:p-5 transition-colors motion-reduce:transition-none ${
                    hl
                      ? "border-cath-red-600 ring-2 ring-cath-red-600/60 bg-red-50/40 dark:bg-red-950/20"
                      : "border-gray-200 bg-gray-50/50 dark:border-[#2E2E2E] dark:bg-[#222222]/60"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-gray-900 dark:text-white">
                          {sourceTypeLabel}{appeal.triggerSourceId ? ` #${appeal.triggerSourceId}` : ""}
                        </span>
                        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClass(appeal.status)}`}>
                          {copy.statuses?.[appeal.status] || appeal.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-gray-500 dark:text-neutral-400 tabular-nums">
                        {copy.submittedAt}: {formatDateTime(appeal.submittedAtUtc, language)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3">
                    <p className="text-[11px] font-semibold text-gray-500 dark:text-neutral-400">{copy.reasonLabel}</p>
                    <p className="mt-1 text-xs sm:text-sm leading-relaxed text-gray-800 dark:text-neutral-100 whitespace-pre-line">
                      {appeal.reason || "—"}
                    </p>
                  </div>

                  {(appeal.reviewedAtUtc || appeal.adminResolutionNote || appeal.resolutionAction) && (
                    <div className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-gray-200 bg-white p-3 text-xs sm:grid-cols-2 dark:border-[#333333] dark:bg-[#1A1A1A]">
                      {appeal.reviewedAtUtc && (
                        <div>
                          <span className="font-medium text-gray-500 dark:text-neutral-400">{copy.reviewedAt}:</span>{" "}
                          <span className="font-semibold text-gray-900 dark:text-white tabular-nums">
                            {formatDateTime(appeal.reviewedAtUtc, language)}
                          </span>
                        </div>
                      )}
                      {appeal.resolutionAction && (
                        <div>
                          <span className="font-medium text-gray-500 dark:text-neutral-400">{copy.resolutionAction}:</span>{" "}
                          <span className="font-semibold text-gray-900 dark:text-white">{appeal.resolutionAction}</span>
                        </div>
                      )}
                      {appeal.adminResolutionNote && (
                        <div className="sm:col-span-2">
                          <span className="font-medium text-gray-500 dark:text-neutral-400">{copy.adminNote}:</span>
                          <p className="mt-0.5 text-gray-800 dark:text-neutral-200 leading-relaxed">{appeal.adminResolutionNote}</p>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="mt-3 border-t border-gray-200/80 pt-3 dark:border-[#333333]">
                    <p className="text-[11px] font-semibold text-gray-500 dark:text-neutral-400">{copy.evidencesTitle}</p>
                    {evidences.length === 0 ? (
                      <p className="mt-1 text-xs text-gray-500 dark:text-neutral-400">{copy.noEvidences}</p>
                    ) : (
                      <ul className="mt-2 space-y-2">
                        {evidences.map((ev) => {
                          const isPrev = loadingKey === `preview-${appeal.id}-${ev.index}`
                          const isDl = loadingKey === `download-${appeal.id}-${ev.index}`
                          return (
                            <li key={`${appeal.id}-ev-${ev.index}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 dark:border-[#333333] dark:bg-[#1A1A1A]">
                              <div className="flex min-w-0 items-center gap-2">
                                {ev.contentType === "application/pdf"
                                  ? <FileText size={15} aria-hidden="true" className="shrink-0 text-cath-red-600 dark:text-[#FF6B6B]" />
                                  : <Paperclip size={15} aria-hidden="true" className="shrink-0 text-gray-500 dark:text-neutral-400" />}
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-medium text-gray-900 dark:text-white">{ev.fileName || `Evidence #${ev.index}`}</p>
                                  <p className="text-[11px] text-gray-500 dark:text-neutral-400 tabular-nums">{formatBytes(ev.sizeBytes)}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <button type="button" disabled={Boolean(loadingKey)} onClick={() => handlePreviewEvidence(appeal.id, ev)} className={BTN_SECONDARY}>
                                  {isPrev ? <Loader2 size={14} aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <Eye size={14} aria-hidden="true" />}
                                  <span>{copy.previewEvidence}</span>
                                </button>
                                <button type="button" disabled={Boolean(loadingKey)} onClick={() => handleDownloadEvidence(appeal.id, ev)} className={BTN_SECONDARY}>
                                  {isDl ? <Loader2 size={14} aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <Download size={14} aria-hidden="true" />}
                                  <span>{copy.downloadEvidence}</span>
                                </button>
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="mt-5 flex items-center justify-between border-t border-gray-100 pt-4 dark:border-[#2E2E2E]">
          <button type="button" disabled={page <= 1} onClick={() => onPageChange?.(page - 1)} className={BTN_SECONDARY}>
            <ChevronLeft size={15} aria-hidden="true" />
            <span>{paginationCopy.prev}</span>
          </button>
          <span className="text-xs font-semibold tabular-nums text-gray-600 dark:text-neutral-300">
            {interpolate(paginationCopy.pageInfo || "{{page}} / {{totalPages}}", { page, totalPages })}
          </span>
          <button type="button" disabled={page >= totalPages} onClick={() => onPageChange?.(page + 1)} className={BTN_SECONDARY}>
            <span>{paginationCopy.next}</span>
            <ChevronRight size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Evidence Preview Modal */}
      <Modal
        open={Boolean(previewState)}
        onClose={closePreview}
        title={previewState?.fileName || copy.previewTitle}
        className="max-w-3xl"
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2">
            {previewState && (
              <button
                type="button"
                disabled={Boolean(loadingKey)}
                onClick={() =>
                  handleDownloadEvidence(previewState.appealId, previewState.evidence)
                }
                className={BTN_PRIMARY}
              >
                <Download size={14} aria-hidden="true" />
                <span>{copy.downloadEvidence}</span>
              </button>
            )}
            <button type="button" onClick={closePreview} className={BTN_SECONDARY}>
              {copy.previewClose}
            </button>
          </div>
        }
      >
        <div className="py-2">
          {canRenderImage ? (
            <img
              src={previewState.objectUrl}
              alt={previewState.fileName || copy.previewTitle}
              className="mx-auto max-h-[65vh] w-auto rounded-xl object-contain"
            />
          ) : canRenderPdf ? (
            <iframe
              src={previewState.objectUrl}
              title={previewState.fileName || copy.previewTitle}
              className="h-[65vh] w-full rounded-xl border border-gray-200 dark:border-[#2E2E2E]"
            />
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-200 dark:border-[#333333] p-8 text-center">
              <p className="text-sm text-gray-700 dark:text-neutral-200">
                {copy.previewUnsupported}
              </p>
              {previewState && (
                <button
                  type="button"
                  disabled={Boolean(loadingKey)}
                  onClick={() =>
                    handleDownloadEvidence(previewState.appealId, previewState.evidence)
                  }
                  className={`mt-4 ${BTN_PRIMARY}`}
                >
                  <Download size={14} aria-hidden="true" />
                  <span>{copy.downloadEvidence}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </Modal>
    </section>
  )
}

export default TrustAppealsSection
