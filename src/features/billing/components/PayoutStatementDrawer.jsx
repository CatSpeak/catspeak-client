import React, { useEffect, useId, useState } from "react"
import { createPortal } from "react-dom"
import { AlertCircle, Copy, Download, Landmark, Loader2, ReceiptText, RefreshCw, X } from "lucide-react"
import { toast } from "react-hot-toast"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  downloadInstructorPitCertificateXml,
  useGetInstructorPayoutStatementQuery,
  useGetInstructorPitCertificatesQuery,
} from "../api/payoutsApi"

const STATUS_TONES = {
  Succeeded:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50",
  Failed:
    "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50",
  NameMismatchReview:
    "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50",
  NeedsBankUpdate:
    "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50",
  DisbursementException:
    "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50",
  PendingApproval:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50",
  Approved:
    "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900/50",
  Dispatching:
    "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-900/50",
}
const DEFAULT_TONE =
  "bg-neutral-100 text-neutral-700 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700"
const SOURCE_TONES = {
  TaxableEarnings:
    "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-300",
  TeacherDepositRefund:
    "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900/50 dark:bg-violet-950/30 dark:text-violet-300",
}
const BADGE = "inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold"
const SECTION =
  "rounded-xl border border-[#DEE0E5] bg-white p-4 dark:border-[#3F3F3F] dark:bg-[#1A1A1A]"
const HINT_TONES = {
  NameMismatchReview:
    "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-200",
  NeedsBankUpdate:
    "border-rose-200 bg-rose-50 text-rose-800 dark:border-red-900/60 dark:bg-red-950/20 dark:text-rose-200",
  DisbursementException:
    "border-rose-200 bg-rose-50 text-rose-800 dark:border-red-900/60 dark:bg-red-950/20 dark:text-rose-200",
}
const SECONDARY_BTN =
  "inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-lg border border-[#DEE0E5] bg-white px-3 text-xs font-semibold text-[#14171F] transition-colors hover:bg-[#F7F7F8] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#3F3F3F] dark:bg-[#202020] dark:text-white dark:hover:bg-[#2A2A2A]"

const formatVnd = (value) => {
  const amount = Number(value)
  return Number.isFinite(amount) ? `${amount.toLocaleString("vi-VN")} ₫` : "—"
}
const formatDateTime = (value) => {
  const date = value ? new Date(value) : null
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })
    : "—"
}
const copyTextFallback = (text) => {
  if (typeof document === "undefined" || typeof document.execCommand !== "function") {
    return false
  }
  const textarea = document.createElement("textarea")
  textarea.value = text
  textarea.setAttribute("readonly", "")
  textarea.style.position = "fixed"
  textarea.style.opacity = "0"
  textarea.style.left = "-9999px"
  document.body.appendChild(textarea)
  try {
    textarea.focus()
    textarea.select()
    return document.execCommand("copy") === true
  } catch {
    return false
  } finally {
    textarea.remove()
  }
}

/**
 * Ticket 32E: instructor payout statement drawer. Every value comes from the
 * server-masked statement endpoint; plaintext account numbers are never shown.
 */
export default function PayoutStatementDrawer({ payoutItemId, isTeacher = false, onClose }) {
  const { t } = useLanguage()
  const pt = t?.billing?.payouts || {}
  const st = pt.statement || {}
  const itemStatuses = pt.items?.statuses || {}
  const sourceTypes = pt.items?.sourceTypes || {}
  const taxReasons = pt.tax?.reasons || {}
  const titleId = useId()
  const isOpen = Boolean(payoutItemId) && Boolean(isTeacher)
  const [downloadingCertId, setDownloadingCertId] = useState(null)

  const { data, isLoading, isError, refetch } = useGetInstructorPayoutStatementQuery(payoutItemId, {
    skip: !payoutItemId || !isTeacher,
  })
  const { data: certificatesData } = useGetInstructorPitCertificatesQuery(undefined, {
    skip: !isOpen || !(data?.statement || data)?.pitCertificateNumber,
  })

  useEffect(() => {
    if (!isOpen) return undefined
    const handleKeyDown = (event) => {
      if (event.key !== "Escape") return
      event.preventDefault()
      onClose?.()
    }
    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || typeof document === "undefined") return null

  const statement = data?.statement || data || null
  const status = statement?.status || ""
  const sourceType = statement?.sourceType || ""
  const isDeposit = sourceType === "TeacherDepositRefund"
  const last4 = statement?.accountNumberLast4 ? String(statement.accountNumberLast4).slice(-4) : ""
  const maskedAccount = last4 ? `••••${last4}` : ""
  const taxPeriod = [statement?.taxPeriodMonth, statement?.taxPeriodQuarter].filter(Boolean).join(" · ")
  const statusHint = st.statusHints?.[status] || ""
  const exemptionReason = statement?.withholdingExemptionReason
    ? taxReasons[statement.withholdingExemptionReason] || statement.withholdingExemptionReason
    : ""
  const bankLine = [statement?.bankShortName, statement?.bankBin].filter(Boolean).join(" · ")
  const certificates = Array.isArray(certificatesData)
    ? certificatesData
    : Array.isArray(certificatesData?.items)
      ? certificatesData.items
      : Array.isArray(certificatesData?.data)
        ? certificatesData.data
        : []
  const sequenceMatch = String(statement?.pitCertificateNumber || "").match(/(\d+)\s*$/)
  const sequenceNumber = sequenceMatch ? Number(sequenceMatch[1]) : null
  const activeCertificate =
    certificates.find(
      (cert) =>
        cert?.status !== "Replaced" &&
        cert?.payoutItemId != null &&
        String(cert.payoutItemId) === String(statement?.payoutItemId),
    ) ||
    (sequenceNumber != null
      ? certificates.find(
          (cert) =>
            cert?.status !== "Replaced" &&
            Number(cert?.sequentialNumber) === sequenceNumber,
        )
      : null) ||
    null

  const handleCopyReference = async () => {
    const reference = statement?.payOsReference
    if (!reference) return
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(reference)
      } else if (!copyTextFallback(reference)) {
        toast.error(st.copyError || st.error || "")
        return
      }
      toast.success(st.copied || "")
    } catch {
      toast.error(st.copyError || st.error || "")
    }
  }

  const handleDownloadCertificate = async (cert) => {
    if (!cert?.id) return
    setDownloadingCertId(cert.id)
    try {
      await downloadInstructorPitCertificateXml(cert.id, cert)
      toast.success(pt.certificates?.downloadSuccess || "")
    } catch {
      toast.error(pt.certificates?.downloadError || st.error || "")
    } finally {
      setDownloadingCertId(null)
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[1300]" data-testid="payout-statement-drawer">
      <div
        role="presentation"
        aria-hidden="true"
        className="fixed inset-0 bg-black/50"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="fixed inset-x-0 bottom-0 flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl border border-[#DEE0E5] bg-white text-[#14171F] shadow-xl dark:border-[#3F3F3F] dark:bg-[#1A1A1A] dark:text-white lg:inset-y-0 lg:left-auto lg:right-0 lg:max-h-none lg:w-full lg:max-w-lg lg:rounded-none lg:rounded-l-2xl lg:border-y-0 lg:border-r-0"
      >
        <div className="flex items-start justify-between gap-2 border-b border-[#DEE0E5] px-4 py-3 dark:border-[#3F3F3F]">
          <div className="min-w-0">
            <h2 id={titleId} className="truncate text-base font-bold text-[#14171F] dark:text-white">
              {st.title || ""}
            </h2>
            {statement?.batchCode && (
              <p className="mt-0.5 truncate font-mono text-xs text-[#6E788C] dark:text-neutral-400">
                {st.batchCode || ""}: {statement.batchCode}
              </p>
            )}
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {sourceType && (
                <span
                  data-testid="statement-source-pill"
                  className={`${BADGE} ${SOURCE_TONES[sourceType] || DEFAULT_TONE}`}
                >
                  {sourceTypes[sourceType] || sourceType}
                </span>
              )}
              {isDeposit && (
                <span
                  data-testid="statement-zero-pit-badge"
                  className={`${BADGE} border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300`}
                >
                  0% PIT
                </span>
              )}
              {status && (
                <span
                  data-testid="statement-status-pill"
                  className={`${BADGE} ${STATUS_TONES[status] || DEFAULT_TONE}`}
                >
                  {itemStatuses[status] || pt.statuses?.[status] || status}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={st.close || ""}
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[#6E788C] transition-colors hover:bg-[#F7F7F8] dark:text-neutral-300 dark:hover:bg-[#2A2A2A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {isLoading && (
            <p role="status" className="flex items-center gap-2 py-6 text-sm text-[#6E788C] dark:text-neutral-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              {st.loading || ""}
            </p>
          )}

          {isError && !isLoading && (
            <div
              role="alert"
              className="flex flex-col items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-red-900/60 dark:bg-red-950/20 dark:text-rose-200"
            >
              <span className="flex items-center gap-2 font-semibold">
                <AlertCircle className="h-4 w-4" />
                {st.error || ""}
              </span>
              <button type="button" onClick={() => refetch?.()} className={SECONDARY_BTN}>
                <RefreshCw className="h-3.5 w-3.5" />
                {st.retry || ""}
              </button>
            </div>
          )}

          {statement && (
            <>
              {statusHint && (
                <div
                  role="alert"
                  data-testid="statement-status-hint"
                  className={`rounded-xl border p-3 text-xs font-medium ${HINT_TONES[status] || DEFAULT_TONE}`}
                >
                  {statusHint}
                </div>
              )}

              <section aria-label={st.subtitle || ""}>
                <p className="text-xs text-[#6E788C] dark:text-neutral-400">{st.subtitle || ""}</p>
              </section>

              <section className={SECTION}>
                <dl className="space-y-2 text-sm">
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-xs text-[#6E788C] dark:text-neutral-400">{st.gross || ""}</dt>
                    <dd className="font-semibold tabular-nums text-[#14171F] dark:text-neutral-100">
                      {formatVnd(statement.grossAmountVnd)}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-xs text-[#6E788C] dark:text-neutral-400">{st.pit || ""}</dt>
                    <dd className="font-semibold tabular-nums text-rose-700 dark:text-rose-300">
                      {formatVnd(statement.withheldPitAmountVnd)}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 border-t border-[#DEE0E5] pt-2 dark:border-[#3F3F3F]">
                    <dt className="text-xs font-semibold text-[#14171F] dark:text-neutral-200">{st.net || ""}</dt>
                    <dd className="text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {formatVnd(statement.netAmountVnd)}
                    </dd>
                  </div>
                  {exemptionReason && (
                    <div className="flex items-start justify-between gap-3 border-t border-[#DEE0E5] pt-2 dark:border-[#3F3F3F]">
                      <dt className="text-xs text-[#6E788C] dark:text-neutral-400">{st.exemptionReason || ""}</dt>
                      <dd className="text-right text-xs font-medium text-[#14171F] dark:text-neutral-200">
                        {exemptionReason}
                      </dd>
                    </div>
                  )}
                  {taxPeriod && (
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-xs text-[#6E788C] dark:text-neutral-400">{st.taxPeriod || ""}</dt>
                      <dd className="text-right text-xs font-medium tabular-nums text-[#14171F] dark:text-neutral-200">
                        {taxPeriod}
                      </dd>
                    </div>
                  )}
                </dl>
              </section>

              <section className={SECTION}>
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#14171F] dark:text-white">
                  <Landmark className="h-4 w-4 text-[#72000D] dark:text-red-400" />
                  {st.bank || ""}
                </h3>
                <dl className="mt-3 space-y-2 text-xs">
                  {bankLine && (
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-[#6E788C] dark:text-neutral-400">{st.bank || ""}</dt>
                      <dd className="text-right font-medium text-[#14171F] dark:text-neutral-200">{bankLine}</dd>
                    </div>
                  )}
                  {maskedAccount && (
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-[#6E788C] dark:text-neutral-400">{st.accountNumber || ""}</dt>
                      <dd
                        data-testid="statement-bank-account"
                        className="text-right font-mono font-semibold tabular-nums text-[#14171F] dark:text-neutral-200"
                      >
                        {maskedAccount}
                      </dd>
                    </div>
                  )}
                  {statement.accountHolderNameNormalized && (
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-[#6E788C] dark:text-neutral-400">{st.accountHolder || ""}</dt>
                      <dd className="text-right font-medium uppercase text-[#14171F] dark:text-neutral-200">
                        {statement.accountHolderNameNormalized}
                      </dd>
                    </div>
                  )}
                  {statement.paymentTimestampUtc && (
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-[#6E788C] dark:text-neutral-400">{st.paidAt || ""}</dt>
                      <dd className="text-right font-medium tabular-nums text-[#14171F] dark:text-neutral-200">
                        {formatDateTime(statement.paymentTimestampUtc)}
                      </dd>
                    </div>
                  )}
                </dl>

                {statement.payOsReference && (
                  <div className="mt-3 rounded-lg border border-[#DEE0E5] p-3 dark:border-[#3F3F3F]">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6E788C] dark:text-neutral-400">
                      {st.payosReference || ""}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <code className="break-all font-mono text-xs font-semibold text-[#14171F] dark:text-neutral-100">
                        {statement.payOsReference}
                      </code>
                      <button
                        type="button"
                        data-testid="copy-payos-reference"
                        onClick={handleCopyReference}
                        aria-label={st.copyReference || ""}
                        className={`${SECONDARY_BTN} min-h-[44px]`}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        {st.copyReference || ""}
                      </button>
                    </div>
                  </div>
                )}
              </section>

              {isDeposit && (
                <div
                  data-testid="statement-deposit-notice"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200"
                >
                  <p className="font-mono font-semibold">
                    0% PIT · {taxReasons.NonTaxableDepositReturn || "NonTaxableDepositReturn"}
                  </p>
                  <p className="mt-1">{st.depositZeroPitNote || ""}</p>
                </div>
              )}

              {statement.pitCertificateNumber && (
                <section data-testid="statement-certificate" className={SECTION}>
                  <h3 className="flex items-center gap-2 text-sm font-bold text-[#14171F] dark:text-white">
                    <ReceiptText className="h-4 w-4 text-[#72000D] dark:text-red-400" />
                    {st.certificateNumber || ""}
                  </h3>
                  <p className="mt-2 break-all font-mono text-xs font-semibold text-[#14171F] dark:text-neutral-100">
                    {statement.pitCertificateNumber}
                  </p>
                  {statement.pitCertificateStatus && (
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-xs text-[#6E788C] dark:text-neutral-400">
                        {st.certificateStatus || ""}
                      </span>
                      <span className={`${BADGE} ${DEFAULT_TONE}`}>
                        {st.certificateStatuses?.[statement.pitCertificateStatus] ||
                          statement.pitCertificateStatus}
                      </span>
                    </div>
                  )}
                  {activeCertificate && (
                    <button
                      type="button"
                      data-testid="statement-download-certificate"
                      onClick={() => handleDownloadCertificate(activeCertificate)}
                      disabled={downloadingCertId === activeCertificate.id}
                      className={`${SECONDARY_BTN} mt-3 w-full`}
                    >
                      {downloadingCertId === activeCertificate.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      {downloadingCertId === activeCertificate.id
                        ? pt.certificates?.downloading || ""
                        : st.downloadXml || ""}
                    </button>
                  )}
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
