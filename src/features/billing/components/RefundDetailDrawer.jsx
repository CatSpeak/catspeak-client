import React, { useEffect, useId, useState } from "react"
import { createPortal } from "react-dom"
import { AlertCircle, Loader2, X } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  REFUND_STATUS,
  useGetBillingRefundDetailQuery,
  useWithdrawBillingRefundMutation,
} from "../api/billingRefundsApi"
import RefundDestinationPicker from "./RefundDestinationPicker"
import WalletFrozenBanner from "./WalletFrozenBanner"
import { isWalletFrozenError } from "../utils/billingErrorCodes"
import {
  RefundAuditTrail,
  RefundBankSnapshot,
  RefundNeedsCorrectionNotice,
  RefundSplitBreakdown,
  RefundStepper,
} from "./RefundDetailSections"

const PRE_T1_STATUSES = [
  REFUND_STATUS.T0Pending,
  REFUND_STATUS.AwaitingDestinationChoice,
  REFUND_STATUS.PendingApproval,
  REFUND_STATUS.PendingSecondApproval,
]

const STATUS_TONES = {
  Succeeded:
    "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50",
  Failed:
    "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50",
  Rejected:
    "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50",
  NeedsBankCorrection:
    "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50",
  AwaitingDestinationChoice:
    "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50",
}

const BUTTON_SECONDARY =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 dark:border-neutral-600 dark:bg-transparent dark:text-neutral-200 dark:hover:bg-neutral-800"
const INPUT_CLASS =
  "min-h-[44px] w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-cath-red-700 dark:border-neutral-600 dark:bg-neutral-900 dark:text-white"

/**
 * Ticket #27D part 2: accessible refund detail drawer. Desktop renders as a
 * right inspector panel (`lg:max-w-lg`); mobile as a bottom sheet. Every
 * amount, timestamp and audit entry comes from the server.
 */
export default function RefundDetailDrawer({ isOpen, refundId, onClose }) {
  const { t, language } = useLanguage()
  const rt = t?.billing?.refunds || {}
  const dt = rt.drawer || {}
  const mt = rt.modal || {}
  const errorCodes = t?.billing?.errorCodes || {}
  const titleId = useId()

  const { data, isLoading, isError } = useGetBillingRefundDetailQuery(refundId, {
    skip: !isOpen || !refundId,
  })
  const [withdrawRefund, withdrawState] = useWithdrawBillingRefundMutation()
  const [reason, setReason] = useState("")
  const [formError, setFormError] = useState("")
  const [notice, setNotice] = useState("")
  const [walletFrozenError, setWalletFrozenError] = useState(false)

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

  const refund = data?.refund || data || null
  const status = refund?.status || ""
  const bank = refund?.bankSnapshot || refund?.bankAccount || null
  const auditLogs = refund?.auditLogs || refund?.auditTrail || []
  const canWithdraw =
    PRE_T1_STATUSES.includes(status) &&
    !refund?.t1CommittedAtUtc &&
    refund?.triggerSource !== "ClassCancelled"

  const handleWithdraw = async () => {
    setFormError("")
    setWalletFrozenError(false)
    try {
      await withdrawRefund({
        refundId,
        reason: reason.trim() || undefined,
      }).unwrap()
      setNotice(dt.withdrawnSuccess || "")
    } catch (err) {
      if (isWalletFrozenError(err)) setWalletFrozenError(true)
      const code = err?.data?.errorCode || err?.data?.code
      setFormError((code && errorCodes[code]) || mt.submitError || "")
    }
  }

  if (!isOpen || typeof document === "undefined") return null

  const statusTone =
    STATUS_TONES[status] ||
    "bg-gray-100 text-gray-700 border-gray-200 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700"

  return createPortal(
    <div className="fixed inset-0 z-[1300]" data-testid="refund-detail-drawer">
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
        className="fixed inset-x-0 bottom-0 flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl border border-border bg-white text-gray-900 shadow-xl dark:border-[#3F3F3F] dark:bg-[#1A1A1A] dark:text-white lg:inset-y-0 lg:left-auto lg:right-0 lg:max-h-none lg:w-full lg:max-w-lg lg:rounded-none lg:rounded-l-2xl lg:border-y-0 lg:border-r-0"
      >
        <div className="flex items-start justify-between gap-2 border-b border-border px-4 py-3 dark:border-[#3F3F3F]">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="truncate font-mono text-base font-bold text-gray-900 dark:text-white"
            >
              {refund?.refundCode || dt.timelineTitle || ""}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {refund?.targetScope && (
                <span className="rounded-full border border-gray-200 px-2 py-0.5 text-[11px] font-semibold text-gray-600 dark:border-neutral-700 dark:text-neutral-300">
                  {rt.scopes?.[refund.targetScope] || refund.targetScope}
                </span>
              )}
              {refund?.triggerSource && (
                <span className="rounded-full border border-gray-200 px-2 py-0.5 text-[11px] font-semibold text-gray-600 dark:border-neutral-700 dark:text-neutral-300">
                  {rt.triggers?.[refund.triggerSource] || refund.triggerSource}
                </span>
              )}
              {status && (
                <span
                  data-testid="refund-status-pill"
                  className={`inline-flex whitespace-nowrap shrink-0 items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusTone}`}
                >
                  {rt.statuses?.[status] || status}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={mt.close || "Close"}
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {isLoading && (
            <p className="flex items-center gap-2 py-6 text-sm text-gray-500 dark:text-neutral-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              {mt.loadingPreview || ""}
            </p>
          )}

          {isError && !isLoading && (
            <p
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
            >
              <AlertCircle className="h-4 w-4" />
              {mt.previewError || ""}
            </p>
          )}

          {refund && (
            <>
              <RefundStepper refund={refund} dt={dt} language={language} />
              <RefundSplitBreakdown
                refund={refund}
                rt={rt}
                dt={dt}
                mt={mt}
                language={language}
              />
              <RefundBankSnapshot bank={bank} dt={dt} />
              {status === REFUND_STATUS.AwaitingDestinationChoice && (
                <RefundDestinationPicker
                  refundId={refundId}
                  dt={dt}
                  mt={mt}
                  errorCodes={errorCodes}
                  onDone={setNotice}
                />
              )}
              {status === REFUND_STATUS.NeedsBankCorrection && (
                <>
                  <RefundNeedsCorrectionNotice dt={dt} />
                  <RefundDestinationPicker
                    mode="correction"
                    refundId={refundId}
                    dt={dt}
                    mt={mt}
                    errorCodes={errorCodes}
                    onDone={setNotice}
                  />
                </>
              )}
              {canWithdraw && (
                <section className="space-y-2 rounded-xl border border-gray-200 p-4 dark:border-neutral-700">
                  <input
                    type="text"
                    data-testid="refund-withdraw-reason"
                    className={INPUT_CLASS}
                    placeholder={dt.withdrawReasonPlaceholder || ""}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                  />
                  <button
                    type="button"
                    data-testid="refund-withdraw"
                    onClick={handleWithdraw}
                    disabled={withdrawState.isLoading}
                    className={BUTTON_SECONDARY}
                  >
                    {withdrawState.isLoading && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    {dt.withdrawBtn || ""}
                  </button>
                </section>
              )}
              <RefundAuditTrail
                auditLogs={auditLogs}
                rt={rt}
                dt={dt}
                language={language}
              />
            </>
          )}

          {walletFrozenError && <WalletFrozenBanner compact />}

          {formError && (
            <p
              role="alert"
              data-testid="refund-drawer-error"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
            >
              {formError}
            </p>
          )}
          {notice && (
            <p
              role="status"
              data-testid="refund-drawer-notice"
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              {notice}
            </p>
          )}
        </div>

        <div className="flex justify-end border-t border-border px-4 py-3 dark:border-[#3F3F3F]">
          <button type="button" onClick={onClose} className={BUTTON_SECONDARY}>
            {mt.close || "Close"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
