import React, { useState } from "react"
import {
  AlertCircle,
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Upload,
  Wallet,
} from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  useGetInstructorTaxProfileQuery,
  useLazyGetInstructorTaxPreviewQuery,
  useSubmitInstructorTaxProfileMutation,
  useUploadTaxCommitmentDocumentMutation,
} from "../api/payoutsApi"

const TAXPAYER_TYPES = [
  "ResidentIndividual",
  "NonResidentIndividual",
  "HouseholdBusiness",
  "CorporateEntity",
]

const INDIVIDUAL_TAXPAYER_TYPES = ["ResidentIndividual", "NonResidentIndividual"]

// Backend cap-warning window: 08/CK-TNCN is revoked once YTD hits the cap.
const CAP_WARNING_RATIO = 0.9

const COMMITMENT_ACCEPT =
  ".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"

const formatVnd = (value) => {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return "—"
  return `${amount.toLocaleString("vi-VN")} ₫`
}

const formatDate = (value) => {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleDateString("vi-VN")
}

// ICT (Asia/Ho_Chi_Minh) calendar year — the commitment lifecycle year.
const resolveIctYear = (offsetYears = 0) => {
  const now = new Date()
  const ictYear = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
    }).format(now),
  )
  const baseYear = Number.isFinite(ictYear) ? ictYear : now.getUTCFullYear()
  return baseYear + offsetYears
}

const FIELD_CLASS =
  "min-h-[44px] w-full rounded-lg border border-[#DEE0E5] bg-white px-3 py-2 text-sm text-[#14171F] outline-none transition-colors focus:border-[#990011] dark:border-[#3F3F3F] dark:bg-[#202020] dark:text-white dark:focus:border-[#FF6B6B]"

const LABEL_CLASS = "block text-xs font-semibold text-[#6E788C] dark:text-neutral-400"

const CARD_CLASS =
  "rounded-xl border border-[#DEE0E5] bg-white p-4 shadow-2xs dark:border-[#3F3F3F] dark:bg-[#1A1A1A] sm:p-5"

const PRIMARY_BUTTON_CLASS =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#990011] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#b20a1c] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#FF6B6B] dark:text-[#1A1A1A] dark:hover:bg-[#ff8585]"

const SECONDARY_BUTTON_CLASS =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#DEE0E5] bg-white px-4 py-2 text-xs font-bold text-[#14171F] transition-colors hover:bg-[#F7F7F8] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#3F3F3F] dark:bg-[#202020] dark:text-white dark:hover:bg-[#2A2A2A]"

const MaskedRow = ({ label, value }) => (
  <div className="flex items-start justify-between gap-3 text-xs">
    <dt className="text-[#6E788C] dark:text-neutral-400">{label}</dt>
    <dd className="min-w-0 break-words text-right font-semibold tabular-nums text-[#14171F] dark:text-neutral-200">
      {value || "—"}
    </dd>
  </div>
)

const ProfileCard = ({ profile, isUpcoming, tt }) => {
  if (!profile) return null

  const commitmentStatus = profile.commitmentStatus || "None"
  const isVerified =
    profile.verificationStatus === "Verified" && profile.isActive !== false

  return (
    <article
      className={`rounded-xl border p-4 ${
        isUpcoming
          ? "border-sky-200 bg-sky-50/60 dark:border-sky-900/60 dark:bg-sky-950/20"
          : "border-[#DEE0E5] dark:border-[#3F3F3F]"
      }`}
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-bold text-[#14171F] dark:text-white">
          {isUpcoming ? tt.upcomingProfile || "" : tt.currentProfile || ""}
        </h3>
        {profile.profileVersion != null && (
          <span className="rounded-full border border-[#DEE0E5] px-2 py-0.5 text-[11px] font-semibold text-[#6E788C] dark:border-[#3F3F3F] dark:text-neutral-400">
            {tt.version || ""} {profile.profileVersion}
          </span>
        )}
        {isVerified && (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">
            <BadgeCheck className="h-3.5 w-3.5" />
            {isUpcoming ? tt.preVerified || "" : tt.verified || ""}
          </span>
        )}
        <span className="rounded-full border border-[#DEE0E5] px-2 py-0.5 text-[11px] font-semibold text-[#6E788C] dark:border-[#3F3F3F] dark:text-neutral-400">
          {tt.verificationStatuses?.[profile.verificationStatus] || ""}
        </span>
      </div>

      <dl className="grid gap-1.5 sm:grid-cols-2 sm:gap-x-6">
        <MaskedRow
          label={tt.fields?.taxpayerType || ""}
          value={tt.taxpayerTypes?.[profile.taxpayerType] || ""}
        />
        <MaskedRow
          label={tt.fields?.personalIdNumber || ""}
          value={profile.personalIdNumberMasked}
        />
        <MaskedRow
          label={tt.fields?.taxCode || ""}
          value={profile.taxCodeMasked}
        />
        <MaskedRow
          label={tt.fields?.phoneNumber || ""}
          value={profile.phoneNumberMasked}
        />
        <MaskedRow
          label={tt.fields?.registeredAddress || ""}
          value={profile.registeredAddressMasked}
        />
        <MaskedRow
          label={tt.fields?.businessName || ""}
          value={profile.businessName}
        />
        <MaskedRow
          label={tt.fields?.dependentCount || ""}
          value={
            profile.dependentCount != null ? String(profile.dependentCount) : ""
          }
        />
        <MaskedRow
          label={tt.fields?.effectiveFromUtc || ""}
          value={formatDate(profile.effectiveFromUtc)}
        />
        <MaskedRow
          label={tt.fields?.commitmentStatus || ""}
          value={tt.commitmentStatuses?.[commitmentStatus] || ""}
        />
        <MaskedRow
          label={tt.fields?.commitmentTaxYear || ""}
          value={
            profile.commitmentTaxYear != null
              ? String(profile.commitmentTaxYear)
              : ""
          }
        />
        <MaskedRow
          label={tt.fields?.commitmentExpiresOn || ""}
          value={formatDate(profile.commitmentExpiresOn)}
        />
      </dl>

      {profile.reviewNote && (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
          {tt.reviewNote || ""}: {profile.reviewNote}
        </p>
      )}
    </article>
  )
}

const TeacherTaxProfilePanel = () => {
  const { t } = useLanguage()
  const tt = t.billing?.payouts?.tax || {}

  const {
    data: overview,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useGetInstructorTaxProfileQuery()

  const [submitProfile, { isLoading: isSubmitting }] =
    useSubmitInstructorTaxProfileMutation()
  const [uploadDocument, { isLoading: isUploading }] =
    useUploadTaxCommitmentDocumentMutation()
  const [triggerPreview, { isFetching: isPreviewing }] =
    useLazyGetInstructorTaxPreviewQuery()

  const nextYear = resolveIctYear(1)

  const [form, setForm] = useState({
    taxpayerType: "ResidentIndividual",
    personalIdNumber: "",
    taxCode: "",
    registeredAddress: "",
    phoneNumber: "",
    businessName: "",
    dependentCount: "0",
    prefileNextYear: false,
  })
  const [formError, setFormError] = useState("")
  const [formSuccess, setFormSuccess] = useState("")

  const [commitmentFile, setCommitmentFile] = useState(null)
  const [commitmentError, setCommitmentError] = useState("")
  const [commitmentSuccess, setCommitmentSuccess] = useState("")

  const [grossInput, setGrossInput] = useState("")
  const [taxPreview, setTaxPreview] = useState(null)
  const [previewError, setPreviewError] = useState("")

  const currentProfile = overview?.currentProfile || null
  const upcomingProfile = overview?.upcomingProfile || null
  const ytdTaxableIncomeVnd = Number(overview?.ytdTaxableIncomeVnd ?? 0)
  const effectiveAnnualCapVnd = Number(overview?.effectiveAnnualCapVnd ?? 0)

  const capRatio =
    effectiveAnnualCapVnd > 0
      ? Math.min(1, Math.max(0, ytdTaxableIncomeVnd / effectiveAnnualCapVnd))
      : 0
  const isCapExceeded =
    effectiveAnnualCapVnd > 0 && ytdTaxableIncomeVnd >= effectiveAnnualCapVnd
  const isApproachingCap =
    !isCapExceeded &&
    effectiveAnnualCapVnd > 0 &&
    ytdTaxableIncomeVnd >= effectiveAnnualCapVnd * CAP_WARNING_RATIO

  const commitmentStatus = currentProfile?.commitmentStatus || "None"
  const isCommitmentRevoked = commitmentStatus === "RevokedCapExceeded"
  const isCommitmentExpired = commitmentStatus === "ExpiredAnnual"

  const isIndividualSelected = INDIVIDUAL_TAXPAYER_TYPES.includes(
    form.taxpayerType,
  )
  const canUploadCommitment = form.taxpayerType === "ResidentIndividual"

  const handleFieldChange = (event) => {
    const { name, value, type, checked } = event.target
    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError("")
    setFormSuccess("")

    const personalIdNumber = form.personalIdNumber.replace(/\s+/g, "")
    // Backend only requires the 12-digit CCCD for ResidentIndividual;
    // NonResidentIndividual may submit an empty personalIdNumber (sent as null).
    if (
      form.taxpayerType === "ResidentIndividual" &&
      !/^\d{12}$/.test(personalIdNumber)
    ) {
      setFormError(tt.invalidCccd || "")
      return
    }
    if (
      isIndividualSelected &&
      personalIdNumber &&
      !/^\d{12}$/.test(personalIdNumber)
    ) {
      setFormError(tt.invalidCccd || "")
      return
    }

    const dependentCount = Number(form.dependentCount)
    if (
      !Number.isInteger(dependentCount) ||
      dependentCount < 0 ||
      dependentCount > 20
    ) {
      setFormError(tt.invalidDependentCount || "")
      return
    }

    const payload = {
      taxpayerType: form.taxpayerType,
      personalIdNumber: personalIdNumber || null,
      taxCode: form.taxCode.trim() || null,
      registeredAddress: form.registeredAddress.trim() || null,
      phoneNumber: form.phoneNumber.trim() || null,
      businessName: form.businessName.trim() || null,
      dependentCount,
    }

    if (form.prefileNextYear) {
      // Send only the target year: the backend derives nextYear-01-01 in ICT,
      // so we must not override effectiveFromUtc with a UTC midnight value.
      payload.taxYear = nextYear
    }

    try {
      await submitProfile(payload).unwrap()
      setFormSuccess(tt.submitSuccess || "")
      // Drop the raw PII from React state once it has been submitted.
      setForm((previous) => ({
        ...previous,
        personalIdNumber: "",
        taxCode: "",
        registeredAddress: "",
        phoneNumber: "",
      }))
    } catch (err) {
      const code = err?.data?.errorCode || err?.data?.code
      setFormError(
        (code && t?.billing?.errorCodes?.[code]) || tt.submitError || "",
      )
    }
  }

  const handleCommitmentUpload = async (event) => {
    event.preventDefault()
    setCommitmentError("")
    setCommitmentSuccess("")

    if (!commitmentFile) {
      setCommitmentError(tt.uploadRequired || "")
      return
    }

    const body = new FormData()
    body.append("file", commitmentFile)
    if (form.prefileNextYear) {
      body.append("taxYear", String(nextYear))
    }

    try {
      await uploadDocument(body).unwrap()
      setCommitmentSuccess(tt.uploadSuccess || "")
      setCommitmentFile(null)
      event.target.reset()
    } catch (err) {
      const code = err?.data?.errorCode || err?.data?.code
      setCommitmentError(
        (code && t?.billing?.errorCodes?.[code]) || tt.uploadError || "",
      )
    }
  }

  const handlePreview = async (event) => {
    event.preventDefault()
    setPreviewError("")

    const grossPayoutVnd = Number(String(grossInput).replace(/[^\d]/g, ""))
    if (!Number.isSafeInteger(grossPayoutVnd) || grossPayoutVnd <= 0) {
      setPreviewError(tt.invalidGrossPayout || "")
      setTaxPreview(null)
      return
    }

    try {
      const result = await triggerPreview({ grossPayoutVnd }).unwrap()
      setTaxPreview(result || null)
    } catch {
      setPreviewError(tt.previewError || "")
      setTaxPreview(null)
    }
  }

  return (
    <div className="space-y-4">
      <section className={CARD_CLASS}>
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[#14171F] dark:text-white">
              <ShieldCheck className="h-4 w-4 text-[#72000D] dark:text-red-400" />
              {tt.title || ""}
            </h2>
            <p className="mt-1 text-sm text-[#6E788C] dark:text-neutral-400">
              {tt.subtitle || ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className={SECONDARY_BUTTON_CLASS}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {tt.refresh || ""}
          </button>
        </div>

        {isLoading ? (
          <div className="space-y-2" aria-hidden="true">
            {[0, 1].map((row) => (
              <div
                key={row}
                className="h-16 animate-pulse rounded-lg bg-neutral-100 dark:bg-neutral-800"
              />
            ))}
          </div>
        ) : isError ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
          >
            <span className="flex items-center gap-2 font-semibold">
              <AlertCircle className="h-4 w-4" />
              {tt.loadError || ""}
            </span>
          </div>
        ) : (
          <div className="space-y-3">
            <ProfileCard profile={currentProfile} tt={tt} />
            {!currentProfile && (
              <p className="rounded-xl border border-dashed border-[#DEE0E5] px-4 py-6 text-center text-sm text-[#6E788C] dark:border-[#3F3F3F] dark:text-neutral-400">
                {tt.noProfile || ""}
              </p>
            )}
            <ProfileCard profile={upcomingProfile} isUpcoming tt={tt} />
          </div>
        )}
      </section>

      <section className={CARD_CLASS}>
        <h2 className="flex items-center gap-2 text-base font-bold text-[#14171F] dark:text-white">
          <Wallet className="h-4 w-4 text-[#72000D] dark:text-red-400" />
          {tt.capTitle || ""}
        </h2>

        <p className="mt-1 text-xs text-[#6E788C] dark:text-neutral-400">
          {tt.capDesc || ""}
        </p>

        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={effectiveAnnualCapVnd || 100}
          aria-valuenow={Math.max(
            0,
            Math.min(ytdTaxableIncomeVnd, effectiveAnnualCapVnd || 100),
          )}
          aria-label={tt.capTitle || ""}
          className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800"
        >
          <div
            className={`h-full rounded-full transition-all ${
              isCapExceeded
                ? "bg-rose-600 dark:bg-rose-400"
                : isApproachingCap
                  ? "bg-amber-500 dark:bg-amber-400"
                  : "bg-emerald-600 dark:bg-emerald-400"
            }`}
            style={{ width: `${Math.round(capRatio * 100)}%` }}
          />
        </div>

        <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-3">
          <div>
            <dt className={LABEL_CLASS}>{tt.ytdLabel || ""}</dt>
            <dd className="font-bold tabular-nums text-[#14171F] dark:text-white">
              {formatVnd(ytdTaxableIncomeVnd)}
            </dd>
          </div>
          <div>
            <dt className={LABEL_CLASS}>{tt.capLabel || ""}</dt>
            <dd className="font-bold tabular-nums text-[#14171F] dark:text-white">
              {formatVnd(effectiveAnnualCapVnd)}
            </dd>
          </div>
          <div>
            <dt className={LABEL_CLASS}>{tt.remainingLabel || ""}</dt>
            <dd className="font-bold tabular-nums text-[#14171F] dark:text-white">
              {formatVnd(Math.max(0, effectiveAnnualCapVnd - ytdTaxableIncomeVnd))}
            </dd>
          </div>
        </dl>

        {(isCapExceeded || isApproachingCap || isCommitmentRevoked || isCommitmentExpired) && (
          <div
            role="alert"
            className="mt-3 flex flex-col gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
          >
            <span className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4" />
              {isCapExceeded || isCommitmentRevoked
                ? tt.capExceededWarning || ""
                : isCommitmentExpired
                  ? tt.commitmentExpiredWarning || ""
                  : tt.capApproachingWarning || ""}
            </span>
          </div>
        )}
      </section>

      <section className={CARD_CLASS}>
        <h2 className="text-base font-bold text-[#14171F] dark:text-white">
          {tt.formTitle || ""}
        </h2>
        <p className="mt-1 text-xs text-[#6E788C] dark:text-neutral-400">
          {tt.formDesc || ""}
        </p>

        <form onSubmit={handleSubmit} className="mt-3 space-y-3" noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="tax-taxpayerType" className={LABEL_CLASS}>
                {tt.fields?.taxpayerType || ""}
              </label>
              <select
                id="tax-taxpayerType"
                name="taxpayerType"
                value={form.taxpayerType}
                onChange={handleFieldChange}
                className={FIELD_CLASS}
              >
                {TAXPAYER_TYPES.map((taxpayerType) => (
                  <option key={taxpayerType} value={taxpayerType}>
                    {tt.taxpayerTypes?.[taxpayerType] || ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="tax-personalIdNumber" className={LABEL_CLASS}>
                {tt.fields?.personalIdNumber || ""}
              </label>
              <input
                id="tax-personalIdNumber"
                name="personalIdNumber"
                value={form.personalIdNumber}
                onChange={handleFieldChange}
                inputMode="numeric"
                maxLength={12}
                autoComplete="off"
                className={FIELD_CLASS}
              />
            </div>

            <div>
              <label htmlFor="tax-taxCode" className={LABEL_CLASS}>
                {tt.fields?.taxCode || ""}
              </label>
              <input
                id="tax-taxCode"
                name="taxCode"
                value={form.taxCode}
                onChange={handleFieldChange}
                autoComplete="off"
                className={FIELD_CLASS}
              />
            </div>

            <div>
              <label htmlFor="tax-phoneNumber" className={LABEL_CLASS}>
                {tt.fields?.phoneNumber || ""}
              </label>
              <input
                id="tax-phoneNumber"
                name="phoneNumber"
                value={form.phoneNumber}
                onChange={handleFieldChange}
                inputMode="tel"
                autoComplete="off"
                className={FIELD_CLASS}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="tax-registeredAddress" className={LABEL_CLASS}>
                {tt.fields?.registeredAddress || ""}
              </label>
              <input
                id="tax-registeredAddress"
                name="registeredAddress"
                value={form.registeredAddress}
                onChange={handleFieldChange}
                autoComplete="street-address"
                className={FIELD_CLASS}
              />
            </div>

            <div>
              <label htmlFor="tax-businessName" className={LABEL_CLASS}>
                {tt.fields?.businessName || ""}
              </label>
              <input
                id="tax-businessName"
                name="businessName"
                value={form.businessName}
                onChange={handleFieldChange}
                autoComplete="organization"
                className={FIELD_CLASS}
              />
            </div>

            <div>
              <label htmlFor="tax-dependentCount" className={LABEL_CLASS}>
                {tt.fields?.dependentCount || ""}
              </label>
              <input
                id="tax-dependentCount"
                name="dependentCount"
                type="number"
                min={0}
                max={20}
                value={form.dependentCount}
                onChange={handleFieldChange}
                className={FIELD_CLASS}
              />
            </div>
          </div>

          <label
            htmlFor="tax-prefileNextYear"
            className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg border border-[#DEE0E5] px-3 py-2 text-xs font-semibold text-[#14171F] dark:border-[#3F3F3F] dark:text-white"
          >
            <input
              id="tax-prefileNextYear"
              name="prefileNextYear"
              type="checkbox"
              checked={form.prefileNextYear}
              onChange={handleFieldChange}
              className="h-4 w-4 accent-[#990011]"
            />
            <span>
              {tt.prefileNextYear || ""} {nextYear}
            </span>
          </label>

          {formError && (
            <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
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

          <button type="submit" disabled={isSubmitting} className={PRIMARY_BUTTON_CLASS}>
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            {isSubmitting ? tt.submitting || "" : tt.submit || ""}
          </button>
        </form>
      </section>

      {canUploadCommitment && (
        <section className={CARD_CLASS}>
          <h2 className="text-base font-bold text-[#14171F] dark:text-white">
            {tt.uploadTitle || ""}
          </h2>
          <p className="mt-1 text-xs text-[#6E788C] dark:text-neutral-400">
            {tt.uploadDesc || ""}
          </p>

          <form onSubmit={handleCommitmentUpload} className="mt-3 space-y-3">
            <div>
              <label htmlFor="tax-commitmentFile" className={LABEL_CLASS}>
                {tt.uploadFile || ""}
              </label>
              <input
                id="tax-commitmentFile"
                type="file"
                accept={COMMITMENT_ACCEPT}
                onChange={(event) =>
                  setCommitmentFile(event.target.files?.[0] || null)
                }
                className={`${FIELD_CLASS} file:mr-3 file:rounded-full file:border-0 file:bg-[#990011] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white dark:file:bg-[#FF6B6B] dark:file:text-[#1A1A1A]`}
              />
            </div>

            {commitmentError && (
              <p
                role="alert"
                className="text-xs font-semibold text-rose-600 dark:text-rose-400"
              >
                {commitmentError}
              </p>
            )}
            {commitmentSuccess && (
              <p
                role="status"
                className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {commitmentSuccess}
              </p>
            )}

            <button
              type="submit"
              disabled={isUploading}
              className={PRIMARY_BUTTON_CLASS}
            >
              {isUploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {isUploading ? tt.uploading || "" : tt.upload || ""}
            </button>
          </form>
        </section>
      )}

      <section className={CARD_CLASS}>
        <h2 className="text-base font-bold text-[#14171F] dark:text-white">
          {tt.previewTitle || ""}
        </h2>
        <p className="mt-1 text-xs text-[#6E788C] dark:text-neutral-400">
          {tt.previewDesc || ""}
        </p>

        <form onSubmit={handlePreview} className="mt-3 space-y-3">
          <div>
            <label htmlFor="tax-grossPayoutVnd" className={LABEL_CLASS}>
              {tt.grossPayoutVnd || ""}
            </label>
            <input
              id="tax-grossPayoutVnd"
              value={grossInput}
              onChange={(event) => setGrossInput(event.target.value)}
              inputMode="numeric"
              placeholder="0"
              className={FIELD_CLASS}
            />
          </div>

          {previewError && (
            <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              {previewError}
            </p>
          )}

          <button
            type="submit"
            disabled={isPreviewing}
            className={SECONDARY_BUTTON_CLASS}
          >
            {isPreviewing && <Loader2 className="h-4 w-4 animate-spin" />}
            {isPreviewing ? tt.previewing || "" : tt.previewButton || ""}
          </button>
        </form>

        {taxPreview && (
          <div className="mt-3 rounded-xl border border-[#DEE0E5] bg-[#F7F7F8] p-3 text-xs dark:border-[#3F3F3F] dark:bg-[#202020]">
            {taxPreview.withholdingEnabled ? (
              <dl className="grid gap-1.5 sm:grid-cols-3">
                <div>
                  <dt className={LABEL_CLASS}>{tt.previewPit || ""}</dt>
                  <dd className="font-bold tabular-nums text-[#14171F] dark:text-white">
                    {formatVnd(taxPreview.estimatedPitVnd)}
                  </dd>
                </div>
                <div>
                  <dt className={LABEL_CLASS}>{tt.previewTaxable || ""}</dt>
                  <dd className="font-bold tabular-nums text-[#14171F] dark:text-white">
                    {formatVnd(taxPreview.taxableAmountVnd)}
                  </dd>
                </div>
                <div>
                  <dt className={LABEL_CLASS}>{tt.previewRate || ""}</dt>
                  <dd className="font-bold tabular-nums text-[#14171F] dark:text-white">
                    {`${Number(taxPreview.withholdingRateBps || 0) / 100}%`}
                  </dd>
                </div>
                <div className="sm:col-span-3">
                  <dt className={LABEL_CLASS}>{tt.previewReason || ""}</dt>
                  <dd className="text-[#14171F] dark:text-neutral-200">
                    {tt.reasons?.[taxPreview.reason] || ""}
                  </dd>
                </div>
              </dl>
            ) : (
              <div>
                <p className="text-[#6E788C] dark:text-neutral-400">
                  {tt.previewDisabled || ""}
                </p>
                <p className="mt-1 text-lg font-bold tabular-nums text-[#14171F] dark:text-white">
                  {formatVnd(0)}
                </p>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  )
}

export default TeacherTaxProfilePanel
