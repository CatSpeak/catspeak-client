import React, { useEffect, useMemo, useRef, useState } from "react"
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Info,
  Landmark,
  Loader2,
  Search,
  Wallet,
} from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import { useLanguage } from "@/shared/context/LanguageContext"
import BankLogo from "@/features/bank-accounts/components/BankLogo"
import { useGetBanksQuery } from "@/features/bank-accounts/api/instructorBankAccountsApi"
import { formatCurrency } from "../utils/checkoutUtils"
import WalletFrozenBanner from "./WalletFrozenBanner"
import { isWalletFrozenError } from "../utils/billingErrorCodes"
import {
  REFUND_DESTINATION,
  isValidNapasAccountNumber,
  normalizeBankHolderName,
  useCreateBillingRefundMutation,
  usePreviewBillingRefundMutation,
} from "../api/billingRefundsApi"

const DEST = REFUND_DESTINATION
const GATEWAY_PROVIDERS = ["PayPal", "MoMo", "Stripe"]
const BTN_PRIMARY =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-cath-red-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-cath-red-800 disabled:cursor-not-allowed disabled:opacity-60"
const BTN_SECONDARY =
  "inline-flex min-h-[44px] items-center justify-center rounded-lg border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 dark:border-neutral-600 dark:bg-transparent dark:text-neutral-200 dark:hover:bg-neutral-800"
const INPUT_CLASS =
  "min-h-[44px] w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-cath-red-700 dark:border-neutral-600 dark:bg-neutral-900 dark:text-white"

const MoneyRow = ({ label, value, language }) => (
  <div className="flex items-center justify-between gap-3">
    <dt className="text-gray-600 dark:text-neutral-300">{label}</dt>
    <dd className="font-semibold tabular-nums text-gray-900 dark:text-white">
      {formatCurrency(value ?? 0, language)}
    </dd>
  </div>
)

const Field = ({ label, children }) => (
  <label className="block space-y-1">
    <span className="text-sm font-medium text-gray-700 dark:text-neutral-200">
      {label}
    </span>
    {children}
  </label>
)

/**
 * Ticket #27D: 2-step billing refund request modal.
 *
 * Step 1 renders the server's `RefundPreviewResponse` verbatim (seats, locked
 * policy, split-tender allocation and checklist). Step 2 picks the destination
 * and, for PayOS bank transfers, collects double-entry NAPAS details. Refund
 * amounts are never derived on the client.
 */
export default function RequestRefundModalV2(props) {
  const { isOpen, order } = props
  // State lives in a keyed body so a different order (or reopening) always
  // starts from a clean flow without a synchronous set-state-in-effect.
  if (!isOpen || !order) return null
  return (
    <RequestRefundModalBody
      key={String(order?.paymentOrderId ?? order?.orderCode ?? "refund")}
      {...props}
    />
  )
}

function RequestRefundModalBody({ isOpen, onClose, order, onSubmitted }) {
  const { t, language } = useLanguage()
  const rt = t?.billing?.refunds || {}
  const mt = rt.modal || {}
  const errorCodes = t?.billing?.errorCodes || {}

  const [step, setStep] = useState("eligibility")
  const [selectedIds, setSelectedIds] = useState([])
  const [destinationType, setDestinationType] = useState(DEST.WalletPaidCredit)
  const [bankSearch, setBankSearch] = useState("")
  const [bankBin, setBankBin] = useState("")
  const [accountNumber, setAccountNumber] = useState("")
  const [confirmAccountNumber, setConfirmAccountNumber] = useState("")
  const [accountHolderName, setAccountHolderName] = useState("")
  const [reason, setReason] = useState("")
  const [formError, setFormError] = useState("")
  const [walletFrozenError, setWalletFrozenError] = useState(false)

  const [previewBillingRefund, previewState] = usePreviewBillingRefundMutation()
  const [createBillingRefund, createState] = useCreateBillingRefundMutation()
  const preview = previewState.data
  const previewError = previewState.error?.data?.errorCode || previewState.error?.data?.code
  const requestSeq = useRef(0)
  const paymentOrderId = order?.paymentOrderId

  // Server-authoritative preview, re-run when the seats or destination change.
  useEffect(() => {
    if (!isOpen || !paymentOrderId) return
    const seq = ++requestSeq.current
    previewBillingRefund({
      paymentOrderId,
      enrollmentIds: selectedIds,
      destinationType,
    })
      .unwrap()
      .then((data) => {
        if (seq !== requestSeq.current || !data) return
        const seats = data.seats || []
        // A single-seat order is implicitly selected so submit includes it.
        if (seats.length === 1 && !seats[0].alreadyRefundedOrActive && !selectedIds.length) {
          setSelectedIds([seats[0].enrollmentId])
        }
      })
      .catch(() => {
        // The mutation error state renders the inline failure callout.
      })
  }, [isOpen, paymentOrderId, selectedIds, destinationType, previewBillingRefund])

  const provider = String(order?.provider || "")
  const gatewayDue = Number(order?.gatewayDueVnd || 0)
  const destinations = useMemo(() => {
    const list = [DEST.WalletPaidCredit]
    if (gatewayDue > 0 && GATEWAY_PROVIDERS.includes(provider)) list.push(DEST.OriginalGateway)
    if (gatewayDue > 0 && provider === "PayOS") list.push(DEST.PayOsBankTransfer)
    return list
  }, [gatewayDue, provider])

  const { data: banksData, isLoading: banksLoading } = useGetBanksQuery(
    { search: bankSearch, payoutOnly: true },
    { skip: !isOpen || destinationType !== DEST.PayOsBankTransfer },
  )
  const banks = Array.isArray(banksData) ? banksData : []

  const seats = preview?.seats || []
  const multiSeat = seats.length > 1
  const checklist = preview?.checklist || {}
  const failedChecks = (checklist.checks || []).filter((check) => check?.passed === false)
  const canProceed = Boolean(preview) && checklist.allPassed === true && (!multiSeat || selectedIds.length > 0)
  const normalizedHolder = normalizeBankHolderName(accountHolderName)
  const isBankTransfer = destinationType === DEST.PayOsBankTransfer

  const toggleSeat = (enrollmentId) => {
    setFormError("")
    setSelectedIds((prev) => (prev.includes(enrollmentId) ? prev.filter((id) => id !== enrollmentId) : [...prev, enrollmentId]))
  }

  const handleNext = () => {
    if (!canProceed) return setFormError(mt.requiredSeat || "")
    setFormError("")
    setStep("destination")
  }

  const handleSubmit = async () => {
    const text = String(reason || "").trim()
    if (text.length < 5) return setFormError(mt.reasonTooShort || "")
    const body = { paymentOrderId, enrollmentIds: selectedIds, destinationType, reason: text }
    if (isBankTransfer) {
      if (!bankBin) return setFormError(mt.bankRequired || "")
      if (!isValidNapasAccountNumber(accountNumber)) return setFormError(mt.accountInvalid || "")
      if (accountNumber !== confirmAccountNumber) return setFormError(mt.accountMismatch || "")
      if (normalizedHolder.length < 2 || normalizedHolder.length > 70) {
        return setFormError(mt.holderInvalid || "")
      }
      Object.assign(body, { bankBin, accountNumber, confirmAccountNumber, accountHolderName: normalizedHolder })
    }
    setFormError("")
    setWalletFrozenError(false)
    try {
      const result = await createBillingRefund(body).unwrap()
      onSubmitted?.(result)
      onClose?.()
    } catch (error) {
      if (isWalletFrozenError(error)) setWalletFrozenError(true)
      const code = error?.data?.errorCode || error?.data?.code
      setFormError(errorCodes[code] || mt.submitError || "")
    }
  }

  const footer = (
    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
      {step === "destination" && (
        <button
          type="button"
          data-testid="refund-back"
          onClick={() => {
            setFormError("")
            setStep("eligibility")
          }}
          className={`${BTN_SECONDARY} sm:mr-auto`}
        >{mt.back || "Back"}</button>
      )}
      <button type="button" onClick={onClose} className={BTN_SECONDARY}>{mt.cancel || "Cancel"}</button>
      {step === "eligibility" ? (
        <button type="button" data-testid="refund-next" onClick={handleNext} disabled={!canProceed} className={BTN_PRIMARY}>
          {mt.next || "Continue"}
          <ArrowRight className="h-4 w-4" />
        </button>
      ) : (
        <button
          type="button"
          data-testid="refund-submit"
          onClick={handleSubmit}
          disabled={createState.isLoading}
          className={BTN_PRIMARY}
        >
          {createState.isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
          {createState.isLoading ? mt.submitting || "Submitting..." : mt.submit || "Submit refund request"}
        </button>
      )}
    </div>
  )

  const stepOneDone = step === "destination"
  const subHeader = (
    <nav aria-label={mt.title || "Refund steps"} className="flex items-center gap-3">
      <div className="flex min-w-0 items-center gap-2">
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
            stepOneDone
              ? "bg-emerald-600 text-white"
              : "bg-cath-red-700 text-white"
          }`}
        >
          {stepOneDone ? <CheckCircle2 className="h-3.5 w-3.5" /> : "1"}
        </span>
        <span className="truncate text-xs font-semibold text-gray-900 dark:text-white">
          {mt.step1Title}
        </span>
      </div>
      <div
        className={`h-0.5 flex-1 rounded-full ${
          stepOneDone ? "bg-cath-red-700 dark:bg-red-500" : "bg-gray-200 dark:bg-neutral-700"
        }`}
        aria-hidden="true"
      />
      <div className="flex min-w-0 items-center gap-2">
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
            step === "destination"
              ? "bg-cath-red-700 text-white"
              : "bg-gray-200 text-gray-600 dark:bg-neutral-700 dark:text-neutral-300"
          }`}
        >
          2
        </span>
        <span
          className={`truncate text-xs font-semibold ${
            step === "destination"
              ? "text-gray-900 dark:text-white"
              : "text-gray-500 dark:text-neutral-400"
          }`}
        >
          {mt.step2Title}
        </span>
      </div>
    </nav>
  )

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={mt.title || "Request a refund"}
      description={(mt.subtitle || "").replace("{{orderCode}}", String(order?.orderCode ?? ""))}
      headerClassName="flex items-start justify-between gap-3 border-b border-gray-200 px-6 py-4 dark:border-[#3F3F3F]"
      subHeader={subHeader}
      subHeaderClassName="border-b border-gray-100 bg-gray-50/70 px-6 py-3 dark:border-[#2E2E2E] dark:bg-neutral-900/40"
      bodyClassName="px-6 py-4"
      footer={footer}
      footerClassName="border-t border-gray-200 bg-gray-50/70 px-6 py-3.5 dark:border-[#3F3F3F] dark:bg-neutral-900/50"
      showCloseButton={true} closeLabel={mt.close || "Close"}
      className="w-full max-w-xl md:h-auto md:max-h-[85vh] rounded-2xl bg-white dark:bg-[#1A1A1A]"
    >
      <div className="space-y-4" data-testid="refund-modal">

        {step === "eligibility" && (
          <>
            {previewState.isLoading && (
              <div className="flex items-center gap-2 py-6 text-sm text-gray-500 dark:text-neutral-400">
                <Loader2 className="h-5 w-5 animate-spin text-cath-red-700 dark:text-red-400" />
                {mt.loadingPreview}
              </div>
            )}

            {previewState.isError && !previewState.isLoading && (
              <p
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
              >
                <AlertCircle className="h-4 w-4" />
                {errorCodes[previewError] || mt.previewError}
              </p>
            )}

            {preview && (
              <>
                {seats.length > 0 && (
                  <section className="space-y-2">
                    <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                      {mt.seatsTitle}
                    </h3>
                    {multiSeat && (
                      <p className="text-xs text-gray-500 dark:text-neutral-400">
                        {(mt.seatsHint || "").replace("{{count}}", String(seats.length))}
                      </p>
                    )}
                    <ul className="space-y-2">
                      {seats.map((seat) => {
                        const id = seat.enrollmentId
                        const locked = seat.alreadyRefundedOrActive === true
                        const content = (
                          <>
                            <span className="flex min-w-0 flex-1 flex-col">
                              <span className="truncate text-sm font-medium text-gray-900 dark:text-white">
                                {(mt.seatLabel || "").replace(
                                  "{{accountId}}",
                                  String(seat.learnerAccountId ?? id),
                                )}
                              </span>
                              {locked && (
                                <span className="text-xs text-amber-600 dark:text-amber-400">
                                  {mt.seatAlreadyRefunded}
                                </span>
                              )}
                            </span>
                            <span className="shrink-0 text-sm tabular-nums text-gray-700 dark:text-neutral-200">
                              {formatCurrency(seat.grossLineVnd ?? 0, language)}
                            </span>
                          </>
                        )
                        if (!multiSeat) {
                          return (
                            <li
                              key={id}
                              className="flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2 dark:border-neutral-700 dark:bg-neutral-900/40"
                            >
                              {content}
                            </li>
                          )
                        }
                        return (
                          <li key={id}>
                            <label
                              className={`flex min-h-[44px] items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                                locked
                                  ? "cursor-not-allowed border-gray-200 bg-gray-100 opacity-60 dark:border-neutral-700 dark:bg-neutral-900"
                                  : selectedIds.includes(id)
                                    ? "cursor-pointer border-cath-red-700 bg-rose-50/70 dark:border-red-500/80 dark:bg-red-950/20"
                                    : "cursor-pointer border-gray-200 bg-gray-50/70 hover:bg-gray-100 dark:border-neutral-700 dark:bg-neutral-900/40 dark:hover:bg-neutral-800"
                              }`}
                            >
                              <input
                                type="checkbox"
                                data-testid={`refund-seat-${id}`}
                                className="h-4 w-4 shrink-0 rounded accent-cath-red-700"
                                checked={selectedIds.includes(id)}
                                disabled={locked}
                                onChange={() => toggleSeat(id)}
                              />
                              {content}
                            </label>
                          </li>
                        )
                      })}
                    </ul>
                  </section>
                )}

                <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4 dark:border-neutral-700 dark:bg-neutral-900/40">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-gray-600 dark:text-neutral-300">{mt.lockedPolicyLabel}</span>
                    <span className="font-semibold tabular-nums text-gray-900 dark:text-white">{Number(preview.refundPercentBps || 0) / 100}%</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3 border-b border-gray-200 pb-2.5 text-sm dark:border-neutral-700">
                    <span className="font-semibold text-gray-800 dark:text-neutral-100">
                      {rt.drawer?.requestedTotal || rt.columns?.amount || mt.splitTitle}
                    </span>
                    <span
                      data-testid="refund-preview-total"
                      className="text-base font-bold tabular-nums text-cath-red-700 dark:text-red-400"
                    >
                      {formatCurrency(preview.requestedTotalVnd ?? 0, language)}
                    </span>
                  </div>
                  <h3 className="mt-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-neutral-400">
                    {mt.splitTitle}
                  </h3>
                  <dl className="mt-1 space-y-1.5 text-sm">
                    <MoneyRow label={mt.gatewayRefund} value={preview.gatewayRefundVnd} language={language} />
                    <MoneyRow label={mt.paidCreditRefund} value={preview.paidWalletRefundVnd} language={language} />
                    <MoneyRow label={mt.promoCreditRefund} value={preview.promoWalletRefundVnd} language={language} />
                  </dl>
                  <p className="mt-2 text-xs text-gray-500 dark:text-neutral-400">{mt.promoExpiredNote}</p>
                </div>

                {failedChecks.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-gray-900 dark:text-white">{mt.checksTitle}</h3>
                    {failedChecks.map((check, index) => (
                      <p
                        key={`${check.checkCode || "check"}-${index}`}
                        role="alert"
                        className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${
                          check.isWarning ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200" : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
                        }`}
                      >
                        {check.isWarning ? (
                          <Info className="mt-0.5 h-4 w-4 shrink-0" />
                        ) : (
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        )}
                        {errorCodes[check.checkCode] || check.detail || preview.message || mt.checkFallback}
                      </p>
                    ))}
                  </div>
                )}
              </>
            )}
          </>
        )}

        {step === "destination" && (
          <>
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-gray-900 dark:text-white">{mt.destinationTitle}</legend>
              <p className="text-xs text-gray-500 dark:text-neutral-400">{mt.destinationDesc}</p>
              {destinations.map((value) => {
                const selected = destinationType === value
                const autoInstant = value === DEST.WalletPaidCredit && checklist.autoApproveEligible === true
                const meta = {
                  [DEST.WalletPaidCredit]: [Wallet, mt.walletPaidCreditTitle, rt.destinations?.walletPaidCreditDesc],
                  [DEST.OriginalGateway]: [Landmark, mt.originalGatewayTitle, rt.destinations?.originalGatewayDesc],
                  [DEST.PayOsBankTransfer]: [Landmark, mt.payosTitle, rt.destinations?.payosBankTransferDesc],
                }[value]
                const Icon = meta[0]
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    data-testid={`refund-destination-${value}`}
                    onClick={() => {
                      setFormError("")
                      setDestinationType(value)
                    }}
                    className={`flex min-h-[44px] w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
                      selected ? "border-cath-red-700 bg-rose-50 dark:border-red-500 dark:bg-red-950/20" : "border-gray-200 bg-white hover:bg-gray-50 dark:border-neutral-700 dark:bg-neutral-900/40 dark:hover:bg-neutral-800"
                    }`}
                  >
                    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-cath-red-700 dark:text-red-400" />
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-gray-900 dark:text-white">
                          {rt.destinations?.[value] || meta[1]}
                        </span>
                        {autoInstant && (
                          <span
                            data-testid="refund-auto-approved"
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            {rt.destinations?.autoApprovedInstant}
                          </span>
                        )}
                        {value === DEST.OriginalGateway && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                            {rt.destinations?.adminApprovalRequired}
                          </span>
                        )}
                      </span>
                      <span className={`text-xs ${selected ? "text-gray-700 dark:text-neutral-300" : "text-gray-500 dark:text-neutral-400"}`}>{meta[2]}</span>
                    </span>
                  </button>
                )
              })}
            </fieldset>

            {isBankTransfer && (
              <div className="space-y-3 rounded-xl border border-gray-200 p-3 dark:border-neutral-700">
                <Field label={mt.bankSearchLabel}>
                  <span className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 dark:border-neutral-600 dark:bg-neutral-900">
                    <Search className="h-4 w-4 text-gray-400" />
                    <input
                      type="search"
                      data-testid="refund-bank-search"
                      className="min-h-[44px] w-full bg-transparent text-sm text-gray-900 outline-none dark:text-white"
                      placeholder={mt.bankSearchPlaceholder}
                      value={bankSearch}
                      onChange={(event) => setBankSearch(event.target.value)}
                    />
                  </span>
                </Field>

                <div className="max-h-44 overflow-y-auto">
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-neutral-400">
                    {mt.bankCatalogLabel}
                  </p>
                  {banksLoading && (
                    <p className="py-2 text-xs text-gray-500 dark:text-neutral-400">{mt.loadingBanks}</p>
                  )}
                  {!banksLoading && banks.length === 0 && (
                    <p className="py-2 text-xs text-gray-500 dark:text-neutral-400">{mt.noBanksFound}</p>
                  )}
                  <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {banks.map((bank) => {
                      const bin = String(bank.bankBin || bank.bin || "")
                      const name = bank.shortName || bank.name || bin
                      return (
                        <li key={bin || name}>
                          <button
                            type="button"
                            data-testid={`refund-bank-${bin}`}
                            aria-pressed={bankBin === bin}
                            onClick={() => {
                              setFormError("")
                              setBankBin(bin)
                            }}
                            className={`flex min-h-[44px] w-full items-center gap-2 rounded-lg border px-2 text-left text-sm ${
                              bankBin === bin ? "border-cath-red-700 bg-rose-50 dark:border-red-500 dark:bg-red-950/20" : "border-transparent hover:bg-gray-50 dark:hover:bg-neutral-800"
                            }`}
                          >
                            <BankLogo logoKey={bank.logoKey} logo={bank.logo} name={name} size={24} />
                            <span className="truncate text-gray-900 dark:text-white">{name}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[
                    { id: "account-number", label: mt.accountNumber, hint: mt.accountNumberPlaceholder, value: accountNumber, apply: setAccountNumber },
                    { id: "confirm-account-number", label: mt.confirmAccountNumber, hint: mt.confirmAccountNumberPlaceholder, value: confirmAccountNumber, apply: setConfirmAccountNumber },
                  ].map(({ id, label, hint, value, apply }) => (
                    <Field key={id} label={label}>
                      <input type="text" inputMode="numeric" data-testid={`refund-${id}`} className={INPUT_CLASS}
                        placeholder={hint} value={value} onChange={(event) => apply(event.target.value)} />
                    </Field>
                  ))}
                </div>
                <Field label={mt.accountHolderName}>
                  <input
                    type="text"
                    data-testid="refund-holder-name"
                    className={`${INPUT_CLASS} uppercase`}
                    placeholder={mt.accountHolderPlaceholder}
                    value={accountHolderName}
                    onChange={(event) => setAccountHolderName(event.target.value)}
                  />
                  <span className="block text-xs text-gray-500 dark:text-neutral-400">
                    {mt.accountHolderNote}
                  </span>
                  {normalizedHolder && (
                    <span
                      data-testid="refund-holder-preview"
                      className="block text-xs font-semibold tabular-nums text-gray-700 dark:text-neutral-200"
                    >
                      {normalizedHolder}
                    </span>
                  )}
                </Field>
              </div>
            )}

            <Field label={mt.reasonLabel}>
              <textarea
                rows={2}
                data-testid="refund-reason"
                className={`${INPUT_CLASS} py-2.5`}
                placeholder={mt.reasonPlaceholder}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </Field>
          </>
        )}

        {walletFrozenError && <WalletFrozenBanner compact />}

        {formError && (
          <p role="alert" data-testid="refund-form-error" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
            {formError}
          </p>
        )}
      </div>
    </Modal>
  )
}
