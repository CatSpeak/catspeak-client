import React, { useState } from "react"
import {
  AlertCircle,
  Building2,
  ExternalLink,
  FileText,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Upload,
  CheckCircle2,
} from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  useGetInstructorB2BInvoicesQuery,
  useGetInstructorTaxProfileQuery,
  useSubmitInstructorB2BInvoiceMutation,
} from "../api/payoutsApi"

const BUSINESS_TAXPAYER_TYPES = ["HouseholdBusiness", "CorporateEntity"]

const B2B_STATUS_STYLES = {
  Submitted:
    "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900/50",
  NeedsInfo:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50",
  ReadyForAdminVerify:
    "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-900/50",
  Verified:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50",
  Rejected:
    "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50",
}

const INVOICE_LOOKUP_MAX_LENGTH = 1024

const IPV4_PATTERN = /^\d{1,3}(\.\d{1,3}){3}$/

/**
 * Ticket #30: strict https-only allow-list for the optional e-invoice lookup
 * link. Anything ambiguous (whitespace/control chars, backslashes, protocol
 * relative, `javascript:` / `data:` / plain `http:`, credentials, non-default
 * port, localhost/.local/.internal or a bare IP) is rejected so the teacher's
 * note can never become an `href` sink.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function isSafeHttpsInvoiceLookupUrl(rawUrl) {
  if (typeof rawUrl !== "string") return false

  const candidate = rawUrl.trim()
  if (!candidate || candidate.length > INVOICE_LOOKUP_MAX_LENGTH) return false

  // Whitespace and backslashes are rejected before parsing: browsers rewrite
  // `https:/\evil.com` into `https://evil.com`.
  if (/[\s\\]/.test(candidate)) return false
  for (let index = 0; index < candidate.length; index += 1) {
    const code = candidate.charCodeAt(index)
    if (code <= 0x1f || code === 0x7f) return false
  }
  if (candidate.startsWith("//")) return false
  if (!candidate.toLowerCase().startsWith("https://")) return false

  let parsed
  try {
    parsed = new URL(candidate)
  } catch {
    return false
  }

  if (parsed.protocol !== "https:") return false
  if (parsed.port !== "" && parsed.port !== "443") return false
  if (parsed.username || parsed.password) return false

  const hostname = parsed.hostname.toLowerCase()
  if (!hostname || !hostname.includes(".")) return false
  if (hostname.startsWith(".") || hostname.endsWith(".")) return false
  if (hostname === "localhost" || hostname.endsWith(".localhost")) return false
  if (hostname.endsWith(".local") || hostname.endsWith(".internal")) return false
  if (hostname.startsWith("[") || hostname.includes(":")) return false
  if (IPV4_PATTERN.test(hostname)) return false

  return true
}

const formatVnd = (value) => {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return "—"
  return `${amount.toLocaleString("vi-VN")} ₫`
}

const formatPeriod = (year, month) => {
  const periodYear = Number(year)
  const periodMonth = Number(month)
  if (!Number.isFinite(periodYear) || !Number.isFinite(periodMonth)) return "—"
  return `${String(periodMonth).padStart(2, "0")}/${periodYear}`
}

const resolveIctYear = () => {
  const now = new Date()
  const ictYear = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
    }).format(now),
  )
  return Number.isFinite(ictYear) ? ictYear : now.getUTCFullYear()
}

const FIELD_CLASS =
  "min-h-[44px] w-full rounded-lg border border-[#DEE0E5] bg-white px-3 py-2 text-sm text-[#14171F] outline-none transition-colors focus:border-[#990011] dark:border-[#3F3F3F] dark:bg-[#202020] dark:text-white dark:focus:border-[#FF6B6B]"

const LABEL_CLASS =
  "block text-xs font-semibold text-[#6E788C] dark:text-neutral-400"

const CARD_CLASS =
  "rounded-xl border border-[#DEE0E5] bg-white p-4 shadow-2xs dark:border-[#3F3F3F] dark:bg-[#1A1A1A] sm:p-5"

const PRIMARY_BUTTON_CLASS =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#990011] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#b20a1c] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#FF6B6B] dark:text-[#1A1A1A] dark:hover:bg-[#ff8585]"

const SECONDARY_BUTTON_CLASS =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#DEE0E5] bg-white px-4 py-2 text-xs font-bold text-[#14171F] transition-colors hover:bg-[#F7F7F8] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#3F3F3F] dark:bg-[#202020] dark:text-white dark:hover:bg-[#2A2A2A]"

const TeacherB2BInvoicesPanel = () => {
  const { t } = useLanguage()
  const bt = t.billing?.payouts?.b2b || {}

  const {
    data: profileOverview,
    isLoading: isProfileLoading,
  } = useGetInstructorTaxProfileQuery()

  const {
    data: invoices,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useGetInstructorB2BInvoicesQuery()

  const [submitInvoice, { isLoading: isSubmitting }] =
    useSubmitInstructorB2BInvoiceMutation()

  const [form, setForm] = useState({
    payoutPeriodYear: String(resolveIctYear()),
    payoutPeriodMonth: "1",
    invoiceNumber: "",
    invoiceSeries: "",
    grossAmountVnd: "",
    invoiceLookupUrl: "",
  })
  const [pdfFile, setPdfFile] = useState(null)
  const [xmlFile, setXmlFile] = useState(null)
  const [formError, setFormError] = useState("")
  const [formSuccess, setFormSuccess] = useState("")

  const currentProfile = profileOverview?.currentProfile || null
  const isBusinessProfileEligible = Boolean(
    currentProfile &&
      currentProfile.verificationStatus === "Verified" &&
      BUSINESS_TAXPAYER_TYPES.includes(currentProfile.taxpayerType),
  )

  const rows = Array.isArray(invoices) ? invoices : []

  const handleFieldChange = (event) => {
    const { name, value } = event.target
    setForm((previous) => ({ ...previous, [name]: value }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError("")
    setFormSuccess("")

    const payoutPeriodYear = Number(form.payoutPeriodYear)
    const payoutPeriodMonth = Number(form.payoutPeriodMonth)
    const grossAmountVnd = Number(
      String(form.grossAmountVnd).replace(/[^\d]/g, ""),
    )
    const invoiceNumber = form.invoiceNumber.trim()
    const invoiceLookupUrl = form.invoiceLookupUrl.trim()

    if (
      !Number.isInteger(payoutPeriodYear) ||
      payoutPeriodYear < 2024 ||
      payoutPeriodYear > 2100 ||
      !Number.isInteger(payoutPeriodMonth) ||
      payoutPeriodMonth < 1 ||
      payoutPeriodMonth > 12
    ) {
      setFormError(bt.invalidPeriod || "")
      return
    }
    if (!invoiceNumber) {
      setFormError(bt.invoiceNumberRequired || "")
      return
    }
    if (!Number.isSafeInteger(grossAmountVnd) || grossAmountVnd <= 0) {
      setFormError(bt.invalidGrossAmount || "")
      return
    }
    if (invoiceLookupUrl && !isSafeHttpsInvoiceLookupUrl(invoiceLookupUrl)) {
      setFormError(bt.lookupUrlInvalid || "")
      return
    }
    if (!pdfFile) {
      setFormError(bt.pdfRequired || "")
      return
    }

    const body = new FormData()
    body.append("payoutPeriodYear", String(payoutPeriodYear))
    body.append("payoutPeriodMonth", String(payoutPeriodMonth))
    body.append("invoiceNumber", invoiceNumber)
    body.append("grossAmountVnd", String(grossAmountVnd))
    if (form.invoiceSeries.trim()) {
      body.append("invoiceSeries", form.invoiceSeries.trim())
    }
    if (invoiceLookupUrl) {
      body.append("invoiceLookupUrl", invoiceLookupUrl)
    }
    body.append("pdf", pdfFile)
    if (xmlFile) {
      body.append("xml", xmlFile)
    }

    try {
      await submitInvoice(body).unwrap()
      setFormSuccess(bt.submitSuccess || "")
      setForm((previous) => ({
        ...previous,
        invoiceNumber: "",
        invoiceSeries: "",
        grossAmountVnd: "",
        invoiceLookupUrl: "",
      }))
      setPdfFile(null)
      setXmlFile(null)
      event.target.reset()
    } catch (err) {
      const code = err?.data?.errorCode || err?.data?.code
      setFormError(
        (code && t?.billing?.errorCodes?.[code]) || bt.submitError || "",
      )
    }
  }

  const statusBadge = (status) => (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
        B2B_STATUS_STYLES[status] || B2B_STATUS_STYLES.Submitted
      }`}
    >
      {bt.statuses?.[status] || ""}
    </span>
  )

  return (
    <div className="space-y-4">
      <section className={CARD_CLASS}>
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[#14171F] dark:text-white">
              <FileText className="h-4 w-4 text-[#72000D] dark:text-red-400" />
              {bt.title || ""}
            </h2>
            <p className="mt-1 text-sm text-[#6E788C] dark:text-neutral-400">
              {bt.subtitle || ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className={SECONDARY_BUTTON_CLASS}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {bt.refresh || ""}
          </button>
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
            className="flex flex-col items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
          >
            <span className="flex items-center gap-2 font-semibold">
              <AlertCircle className="h-4 w-4" />
              {bt.loadError || ""}
            </span>
            <button
              type="button"
              onClick={() => refetch()}
              className={PRIMARY_BUTTON_CLASS}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {bt.retry || ""}
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-[#DEE0E5] px-4 py-10 text-center dark:border-[#3F3F3F]">
            <Building2 className="h-8 w-8 text-[#6E788C] dark:text-neutral-400" />
            <p className="max-w-md text-xs text-[#6E788C] dark:text-neutral-400">
              {bt.empty || ""}
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {rows.map((invoice, index) => {
              const lookupUrl = invoice?.invoiceLookupUrl
              const safeHref = isSafeHttpsInvoiceLookupUrl(lookupUrl)
                ? lookupUrl.trim()
                : ""

              return (
                <li
                  key={invoice?.invoiceId || index}
                  className="rounded-xl border border-[#DEE0E5] p-3 dark:border-[#3F3F3F]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="min-w-0 break-words font-mono text-xs font-semibold text-[#14171F] dark:text-white">
                        {invoice?.invoiceNumber || "—"}
                      </p>
                      <p className="mt-1 text-[11px] text-[#6E788C] dark:text-neutral-400">
                        {bt.columns?.period || ""}{" "}
                        {formatPeriod(
                          invoice?.payoutPeriodYear,
                          invoice?.payoutPeriodMonth,
                        )}
                        {invoice?.invoiceSeries
                          ? ` · ${bt.columns?.series || ""} ${invoice.invoiceSeries}`
                          : ""}
                      </p>
                    </div>
                    {statusBadge(invoice?.status)}
                  </div>

                  <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                    <dt className="text-[#6E788C] dark:text-neutral-400">
                      {bt.columns?.grossAmount || ""}
                    </dt>
                    <dd className="text-right font-semibold tabular-nums text-[#14171F] dark:text-white">
                      {formatVnd(invoice?.grossAmountVnd)}
                    </dd>
                  </dl>

                  {invoice?.reviewNote && (
                    <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1.5 text-[11px] text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
                      {bt.reviewNote || ""}: {invoice.reviewNote}
                    </p>
                  )}

                  {safeHref && (
                    <a
                      href={safeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-[#990011] underline underline-offset-2 dark:text-[#FF6B6B]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      {bt.openLookup || ""}
                    </a>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className={CARD_CLASS}>
        <h2 className="text-base font-bold text-[#14171F] dark:text-white">
          {bt.formTitle || ""}
        </h2>
        <p className="mt-1 text-xs text-[#6E788C] dark:text-neutral-400">
          {bt.formDesc || ""}
        </p>

        {!isProfileLoading && !isBusinessProfileEligible && (
          <p
            role="status"
            className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
          >
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            {bt.businessOnlyNotice || ""}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-3 space-y-3" noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="b2b-payoutPeriodYear" className={LABEL_CLASS}>
                {bt.fields?.payoutPeriodYear || ""}
              </label>
              <input
                id="b2b-payoutPeriodYear"
                name="payoutPeriodYear"
                type="number"
                min={2024}
                max={2100}
                value={form.payoutPeriodYear}
                onChange={handleFieldChange}
                className={FIELD_CLASS}
              />
            </div>

            <div>
              <label htmlFor="b2b-payoutPeriodMonth" className={LABEL_CLASS}>
                {bt.fields?.payoutPeriodMonth || ""}
              </label>
              <input
                id="b2b-payoutPeriodMonth"
                name="payoutPeriodMonth"
                type="number"
                min={1}
                max={12}
                value={form.payoutPeriodMonth}
                onChange={handleFieldChange}
                className={FIELD_CLASS}
              />
            </div>

            <div>
              <label htmlFor="b2b-invoiceNumber" className={LABEL_CLASS}>
                {bt.fields?.invoiceNumber || ""}
              </label>
              <input
                id="b2b-invoiceNumber"
                name="invoiceNumber"
                value={form.invoiceNumber}
                onChange={handleFieldChange}
                autoComplete="off"
                className={FIELD_CLASS}
              />
            </div>

            <div>
              <label htmlFor="b2b-invoiceSeries" className={LABEL_CLASS}>
                {bt.fields?.invoiceSeries || ""}
              </label>
              <input
                id="b2b-invoiceSeries"
                name="invoiceSeries"
                value={form.invoiceSeries}
                onChange={handleFieldChange}
                autoComplete="off"
                className={FIELD_CLASS}
              />
            </div>

            <div>
              <label htmlFor="b2b-grossAmountVnd" className={LABEL_CLASS}>
                {bt.fields?.grossAmountVnd || ""}
              </label>
              <input
                id="b2b-grossAmountVnd"
                name="grossAmountVnd"
                value={form.grossAmountVnd}
                onChange={handleFieldChange}
                inputMode="numeric"
                placeholder="0"
                className={FIELD_CLASS}
              />
            </div>

            <div>
              <label htmlFor="b2b-invoiceLookupUrl" className={LABEL_CLASS}>
                {bt.fields?.invoiceLookupUrl || ""}
              </label>
              <input
                id="b2b-invoiceLookupUrl"
                name="invoiceLookupUrl"
                value={form.invoiceLookupUrl}
                onChange={handleFieldChange}
                inputMode="url"
                autoComplete="off"
                className={FIELD_CLASS}
              />
            </div>

            <div>
              <label htmlFor="b2b-pdf" className={LABEL_CLASS}>
                {bt.fields?.pdf || ""}
              </label>
              <input
                id="b2b-pdf"
                type="file"
                accept="application/pdf,.pdf"
                onChange={(event) => setPdfFile(event.target.files?.[0] || null)}
                className={`${FIELD_CLASS} file:mr-3 file:rounded-full file:border-0 file:bg-[#990011] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white dark:file:bg-[#FF6B6B] dark:file:text-[#1A1A1A]`}
              />
            </div>

            <div>
              <label htmlFor="b2b-xml" className={LABEL_CLASS}>
                {bt.fields?.xml || ""}
              </label>
              <input
                id="b2b-xml"
                type="file"
                accept="application/xml,text/xml,.xml"
                onChange={(event) => setXmlFile(event.target.files?.[0] || null)}
                className={`${FIELD_CLASS} file:mr-3 file:rounded-full file:border-0 file:bg-[#990011] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white dark:file:bg-[#FF6B6B] dark:file:text-[#1A1A1A]`}
              />
            </div>
          </div>

          {formError && (
            <p
              role="alert"
              className="text-xs font-semibold text-rose-600 dark:text-rose-400"
            >
              {formError}
            </p>
          )}
          {formSuccess && (
            <p
              role="status"
              className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {formSuccess}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className={PRIMARY_BUTTON_CLASS}
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            {isSubmitting ? bt.submitting || "" : bt.submit || ""}
          </button>
        </form>
      </section>
    </div>
  )
}

export default TeacherB2BInvoicesPanel
