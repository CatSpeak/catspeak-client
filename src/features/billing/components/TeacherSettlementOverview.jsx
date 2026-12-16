import React, { useState } from "react"
import { useNavigate } from "react-router-dom"
import {
  AlertTriangle, ArrowRight, CalendarClock, ChevronDown, ChevronUp, Clock,
  Landmark, Loader2, Lock, ReceiptText, RefreshCw, ShieldCheck, Wallet,
} from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  useCancelOnDemandPayoutMutation, useCreateOnDemandPayoutMutation,
} from "../api/payoutsApi"
const CARD =
  "rounded-xl border border-[#DEE0E5] bg-white p-4 shadow-2xs dark:border-[#3F3F3F] dark:bg-[#1A1A1A] sm:p-5"
const PRIMARY_BTN =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#990011] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#b20a1c] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#FF6B6B] dark:text-[#1A1A1A] dark:hover:bg-[#ff8585]"
const SECONDARY_BTN =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#DEE0E5] bg-white px-4 py-2 text-xs font-bold text-[#14171F] transition-colors hover:bg-[#F7F7F8] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#3F3F3F] dark:bg-[#202020] dark:text-white dark:hover:bg-[#2A2A2A]"
const DANGER_SOFT =
  "border-rose-200 bg-rose-50 text-rose-800 dark:border-red-900/60 dark:bg-red-950/20 dark:text-rose-200"
const OK_SOFT =
  "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200"
const WARN_SOFT =
  "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-200"
const BADGE = "inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold"
const AUDIT = { Clean: OK_SOFT, Warning: WARN_SOFT, HardBlock: DANGER_SOFT }
const SOURCE = {
  TaxableEarnings: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-300",
  TeacherDepositRefund: "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900/50 dark:bg-violet-950/30 dark:text-violet-300",
}
const formatVnd = (value) => { const amount = Number(value); return Number.isFinite(amount) ? `${amount.toLocaleString("vi-VN")} ₫` : "—" }
const formatDateTime = (value) => {
  const date = value ? new Date(value) : null
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }) : "—"
}
const maskBank = (item) => {
  const last4 = item.accountNumberLast4 ? String(item.accountNumberLast4).slice(-4) : ""
  return [item.bankShortName, last4 ? `••••${last4}` : ""].filter(Boolean).join(" ") || "—"
}
const ConfirmModal = ({ testId, title, children, cancelLabel, confirmLabel, confirmTestId, busy, onCancel, onConfirm }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
    <div role="dialog" aria-modal="true" aria-label={title} data-testid={testId}
      className="w-full max-w-md rounded-xl border border-[#DEE0E5] bg-white p-5 shadow-xl dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
      <h3 className="text-base font-bold text-[#14171F] dark:text-white">{title}</h3>
      {children}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className={SECONDARY_BTN}>{cancelLabel}</button>
        <button type="button" data-testid={confirmTestId} disabled={busy} onClick={onConfirm} className={PRIMARY_BTN}>
          {confirmLabel}
        </button>
      </div>
    </div>
  </div>
)
const TeacherSettlementOverview = ({
  overview: rawOverview, itemsPage, itemsLoading = false, itemsError = false, onRetryItems, onPageChange, onViewStatement,
}) => {
  const overview = rawOverview || {}
  const navigate = useNavigate()
  const { t } = useLanguage()
  const pt = t.billing?.payouts || {}
  const st = pt.settlement || {}
  const od = pt.onDemand || {}
  const dep = pt.depositCard || {}
  const it = pt.items || {}
  const stmt = pt.statement || {}
  const [showHolds, setShowHolds] = useState(false)
  const [onDemandSource, setOnDemandSource] = useState(null)
  const [cancelItem, setCancelItem] = useState(null)
  const [cancelReason, setCancelReason] = useState("")
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [createOnDemandPayout, { isLoading: isCreating }] = useCreateOnDemandPayoutMutation()
  const [cancelOnDemandPayout, { isLoading: isCancelling }] = useCancelOnDemandPayoutMutation()
  const activeHolds = Array.isArray(overview.activeHolds) ? overview.activeHolds : []
  const clawback = Number(overview.clawbackReceivableVnd || 0)
  const available = Number(overview.availableBalanceVnd || 0)
  const minBatch = Number(overview.minBatchPayoutVnd || 0)
  const depositMin = Number(overview.minDepositRefundVnd || 10000)
  const nextEligible = overview.nextOnDemandEligibleAtUtc
  const nextEligibleMs = nextEligible ? new Date(nextEligible).getTime() : NaN
  const cooldownActive = Number.isFinite(nextEligibleMs) && nextEligibleMs > Date.now()
  const taxableBlocked = Boolean(overview.hasActiveOnDemandTaxable) || cooldownActive
  const depositBlocked = Boolean(overview.hasActiveOnDemandDeposit) || cooldownActive
  const items = Array.isArray(itemsPage?.items) ? itemsPage.items
    : Array.isArray(overview.recentPayoutItems) ? overview.recentPayoutItems : []
  const page = Number(itemsPage?.page || 1)
  const pageSize = Number(itemsPage?.pageSize || 10)
  const totalCount = Number(itemsPage?.totalCount ?? items.length)
  const totalPages = Math.max(1, Math.ceil(totalCount / Math.max(1, pageSize)))
  const sourceLabel = (value) => it.sourceTypes?.[value] || value || "—"
  const auditLabel = (value) => it.auditSeverities?.[value] || value || "—"
  const statusLabel = (value) => it.statuses?.[value] || pt.statuses?.[value] || value || "—"
  const frequencyLabel = (value) => st.frequencies?.[value] || value || "—"
  const itemReasons = (item) => {
    const reasons = []
    if (item.failureReason) reasons.push(item.failureReason)
    if (item.excludeReason) reasons.push(item.excludeReason)
    const checks = Array.isArray(item.auditChecklist?.checks) ? item.auditChecklist.checks : []
    checks.forEach((check) => { if (check && check.passed === false && check.detail) reasons.push(check.detail) })
    return reasons
  }
  const renderReasons = (item) => {
    const reasons = itemReasons(item)
    if (reasons.length === 0) return null
    return (
      <ul className="mt-1 space-y-0.5 text-[11px] text-rose-700 dark:text-rose-300">
        {reasons.map((reason, index) => <li key={`${item.id}-reason-${index}`}>{reason}</li>)}
      </ul>
    )
  }
  const renderSelfCancel = (item) =>
    item.canSelfCancel === true ? (
      <button type="button" data-testid={`self-cancel-${item.id}`} onClick={() => { setCancelReason(""); setCancelItem(item) }}
        className={`${SECONDARY_BTN} px-3 text-rose-700 dark:text-rose-300`}>{it.selfCancel || ""}</button>
    ) : null
  const renderViewStatement = (item) => (
    <button type="button" data-testid={`view-statement-${item.id}`} onClick={() => onViewStatement?.(item.id)}
      className={`${SECONDARY_BTN} px-3`}><ReceiptText className="h-3.5 w-3.5" />{stmt.viewStatement || ""}</button>
  )
  const handleConfirmOnDemand = async () => {
    if (!onDemandSource) return
    setBusy(true); setFeedback(null)
    try {
      await createOnDemandPayout({ sourceType: onDemandSource }).unwrap()
      setFeedback({ type: "success", text: od.success || "" })
      setOnDemandSource(null)
    } catch {
      setFeedback({ type: "error", text: od.error || "" })
    } finally { setBusy(false) }
  }
  const handleConfirmCancel = async () => {
    if (!cancelItem) return
    setBusy(true); setFeedback(null)
    try {
      const reason = cancelReason.trim()
      await cancelOnDemandPayout({ itemId: cancelItem.id, reason: reason || null }).unwrap()
      setFeedback({ type: "success", text: it.selfCancelSuccess || "" })
      setCancelItem(null); setCancelReason("")
    } catch {
      setFeedback({ type: "error", text: it.selfCancelError || "" })
    } finally { setBusy(false) }
  }
  return (
    <div className="space-y-4">
      <section className={CARD}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[#14171F] dark:text-white">
              <Wallet className="h-4 w-4 text-[#72000D] dark:text-red-400" />
              {st.title || pt.overviewTitle || ""}
            </h2>
            <p className="mt-1 text-sm text-[#6E788C] dark:text-neutral-400">{st.desc || pt.overviewDesc || ""}</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" onClick={() => navigate("/workspace/analytics?tab=revenue")} className={PRIMARY_BTN}>
              <ReceiptText className="h-4 w-4" />{pt.viewRevenue || ""}<ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => navigate("/setting/instructor")} className={SECONDARY_BTN}>
              <Landmark className="h-4 w-4" />{pt.manageBankAccount || ""}
            </button>
          </div>
        </div>
      </section>
      {feedback?.text && (
        <div role={feedback.type === "error" ? "alert" : "status"}
          className={`rounded-xl border p-3 text-xs font-semibold ${feedback.type === "error" ? DANGER_SOFT : OK_SOFT}`}>
          {feedback.text}
        </div>
      )}
      {clawback > 0 && (
        <div role="alert" data-testid="clawback-banner" className={`flex items-start gap-3 rounded-xl border p-4 ${DANGER_SOFT}`}>
          <AlertTriangle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="min-w-0 space-y-1">
            <h3 className="text-sm font-bold">{st.clawbackTitle || ""}</h3>
            <p className="text-lg font-bold tabular-nums">{formatVnd(clawback)}</p>
            <p className="text-xs">{st.clawbackDesc || ""}</p>
          </div>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <section id="teacher-settlement-holds" tabIndex={-1} className={`${CARD} outline-none`}>
          <h3 className="text-sm font-bold text-[#14171F] dark:text-white">{st.held || ""}</h3>
          <p className="mt-1 text-xl font-bold tabular-nums text-[#14171F] dark:text-white">{formatVnd(overview.heldBalanceVnd)}</p>
          <p className="mt-1 text-xs text-[#6E788C] dark:text-neutral-400">{st.heldDesc || ""}</p>
          <button type="button" aria-expanded={showHolds} data-testid="toggle-holds"
            onClick={() => setShowHolds((value) => !value)} className={`${SECONDARY_BTN} mt-3 w-full`}>
            {showHolds ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            {showHolds ? st.collapseHolds || "" : st.expandHolds || ""}
          </button>
          {showHolds && (
            <div className="mt-3 border-t border-[#DEE0E5] pt-3 dark:border-[#3F3F3F]">
              {activeHolds.length === 0 ? (
                <p className="text-xs text-[#6E788C] dark:text-neutral-400">{st.noActiveHolds || ""}</p>
              ) : (
                <ul className="space-y-2" data-testid="holds-breakdown">
                  {activeHolds.map((hold) => {
                    const manualHold = typeof hold.frozenReason === "string" && hold.frozenReason.startsWith("ManualHold")
                    return (
                      <li key={hold.id} className="rounded-lg border border-[#DEE0E5] p-2 text-xs dark:border-[#3F3F3F]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-[#14171F] dark:text-white">{st.classLabel || ""} #{hold.classId}</span>
                          <span className="text-[#6E788C] dark:text-neutral-400">{st.enrollmentLabel || ""} #{hold.classEnrollmentId}</span>
                          {hold.status === "Frozen" && <span className={`${BADGE} ${DANGER_SOFT}`}>{st.frozenBadge || ""}</span>}
                          {manualHold && <span className={`${BADGE} ${DANGER_SOFT}`}>{st.manualHoldBadge || ""}</span>}
                        </div>
                        <div className="mt-1 flex flex-wrap justify-between gap-2">
                          <span className="text-[#6E788C] dark:text-neutral-400">{st.releaseAt || ""}: {formatDateTime(hold.releaseAtUtc)}</span>
                          <span className="font-bold tabular-nums text-[#14171F] dark:text-white">{st.netAmount || ""}: {formatVnd(hold.netAmountVnd)}</span>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          )}
        </section>
        <section className={CARD}>
          <h3 className="text-sm font-bold text-[#14171F] dark:text-white">{st.available || ""}</h3>
          <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{formatVnd(available)}</p>
          <p className="mt-1 text-xs text-[#6E788C] dark:text-neutral-400">
            {(st.availableThreshold || "").replace("{{amount}}", formatVnd(minBatch))}
          </p>
          {available < minBatch && <p className={`mt-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${WARN_SOFT}`}>{st.belowMinimum || ""}</p>}
        </section>
        <section className={CARD}>
          <h3 className="text-sm font-bold text-[#14171F] dark:text-white">{st.lockedForPayout || ""}</h3>
          <p className="mt-1 text-xl font-bold tabular-nums text-[#14171F] dark:text-white">{formatVnd(overview.lockedForPayoutVnd)}</p>
          <p className="mt-1 text-xs text-[#6E788C] dark:text-neutral-400">{st.lockedDesc || ""}</p>
        </section>
        <section data-testid="deposit-card"
          className="rounded-xl border border-violet-200 bg-violet-50/60 p-4 shadow-2xs dark:border-violet-900/60 dark:bg-violet-950/20 sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-bold text-[#14171F] dark:text-white">{dep.title || ""}</h3>
            <span className={`${BADGE} ${OK_SOFT}`}>{dep.pitBadge || "0% PIT"}</span>
          </div>
          <p className="mt-1 text-xl font-bold tabular-nums text-violet-800 dark:text-violet-200">{formatVnd(overview.teacherDepositRefundableVnd)}</p>
          <p className="mt-1 text-xs text-[#14171F] dark:text-neutral-200">{dep.separateNote || ""}</p>
          <p className="mt-1 text-xs text-[#6E788C] dark:text-neutral-400">{dep.taxFreeNote || ""}</p>
          <p className="mt-1 text-xs text-[#6E788C] dark:text-neutral-400">
            {(dep.minimumNote || "").replace("{{amount}}", formatVnd(depositMin))}
          </p>
          <p className="mt-1 text-xs font-semibold tabular-nums text-[#14171F] dark:text-neutral-200">
            {dep.lockedLabel || ""}: {formatVnd(overview.teacherDepositLockedForPayoutVnd)}
          </p>
        </section>
      </div>
      <section data-testid="scheduled-batch" className={CARD}>
        <h3 className="flex items-center gap-2 text-base font-bold text-[#14171F] dark:text-white">
          <CalendarClock className="h-4 w-4 text-[#72000D] dark:text-red-400" />{st.scheduledTitle || ""}
        </h3>
        <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-3">
          <div>
            <dt className="text-[#6E788C] dark:text-neutral-400">{st.scheduleFrequency || ""}</dt>
            <dd className="mt-0.5 font-semibold text-[#14171F] dark:text-white">{frequencyLabel(overview.scheduleFrequency)}</dd>
          </div>
          <div>
            <dt className="text-[#6E788C] dark:text-neutral-400">{st.cutoffTime || ""}</dt>
            <dd className="mt-0.5 flex items-center gap-1 font-semibold text-[#14171F] dark:text-white">
              <Clock className="h-3.5 w-3.5" />{overview.cutoffTimeLocal || "—"} ({st.cutoffTimezone || "Asia/Ho_Chi_Minh"})
            </dd>
          </div>
          <div>
            <dt className="text-[#6E788C] dark:text-neutral-400">{st.nextCutoff || ""}</dt>
            <dd className="mt-0.5 font-semibold tabular-nums text-[#14171F] dark:text-white">{formatDateTime(overview.nextScheduledCutoffUtc)}</dd>
          </div>
        </dl>

        <div className="mt-4 rounded-lg border border-[#DEE0E5] p-3 dark:border-[#3F3F3F]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-[#14171F] dark:text-white">{od.title || ""}</h4>
              <p className="mt-1 text-xs text-[#6E788C] dark:text-neutral-400">{od.desc || ""}</p>
            </div>
            <Lock className="h-4 w-4 shrink-0 text-[#6E788C] dark:text-neutral-400" />
          </div>
          {overview.allowOnDemandPayout === true ? (
            <div className="mt-3 space-y-3">
              {nextEligible && (
                <p data-testid="on-demand-cooldown" className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${WARN_SOFT}`}>
                  {cooldownActive ? (od.cooldownActive || "").replace("{{time}}", formatDateTime(nextEligible))
                    : `${od.cooldownLabel || ""}: ${formatDateTime(nextEligible)}`}
                </p>
              )}
              <div className="flex flex-col gap-2 sm:flex-row">
                <button type="button" data-testid="on-demand-taxable" disabled={taxableBlocked}
                  onClick={() => setOnDemandSource("TaxableEarnings")} className={PRIMARY_BTN}>
                  <Wallet className="h-4 w-4" />{od.requestTaxable || ""}
                </button>
                <button type="button" data-testid="on-demand-deposit" disabled={depositBlocked}
                  onClick={() => setOnDemandSource("TeacherDepositRefund")} className={SECONDARY_BTN}>
                  <ShieldCheck className="h-4 w-4" />{od.requestDeposit || ""}
                </button>
              </div>
              {(Boolean(overview.hasActiveOnDemandTaxable) || Boolean(overview.hasActiveOnDemandDeposit)) && (
                <p className="text-[11px] text-[#6E788C] dark:text-neutral-400">{od.activeRequest || ""}</p>
              )}
            </div>
          ) : (
            <p className="mt-3 text-xs text-[#6E788C] dark:text-neutral-400">{od.disabledByPolicy || ""}</p>
          )}
        </div>
      </section>
      <section data-testid="payout-items-section" className={CARD}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#14171F] dark:text-white">{it.title || ""}</h3>
            <p className="mt-0.5 text-xs text-[#6E788C] dark:text-neutral-400">{it.subtitle || ""}</p>
          </div>
          {itemsError && (
            <button type="button" onClick={() => onRetryItems?.()} className={SECONDARY_BTN}>
              <RefreshCw className="h-3.5 w-3.5" />{it.retry || ""}
            </button>
          )}
        </div>
        {itemsLoading ? (
          <p role="status" className="flex items-center gap-2 text-xs text-[#6E788C] dark:text-neutral-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />{it.loading || ""}
          </p>
        ) : itemsError ? (
          <p role="alert" className={`rounded-lg border p-3 text-xs ${DANGER_SOFT}`}>{it.loadError || ""}</p>
        ) : items.length === 0 ? (
          <p className="text-xs text-[#6E788C] dark:text-neutral-400">{it.empty || ""}</p>
        ) : (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[880px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#DEE0E5] uppercase tracking-wide text-[#6E788C] dark:border-[#3F3F3F] dark:text-neutral-400">
                    <th scope="col" className="px-2 py-2 font-semibold">{it.columns?.source || ""}</th>
                    <th scope="col" className="px-2 py-2 font-semibold">{it.columns?.gross || ""} / {it.columns?.pit || ""} / {it.columns?.net || ""}</th>
                    <th scope="col" className="px-2 py-2 font-semibold">{it.columns?.bank || ""}</th>
                    <th scope="col" className="px-2 py-2 font-semibold">{it.columns?.audit || ""}</th>
                    <th scope="col" className="px-2 py-2 font-semibold">{it.columns?.status || ""}</th>
                    <th scope="col" className="px-2 py-2 font-semibold">{it.columns?.actions || ""}</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id} className="border-b border-[#DEE0E5]/60 align-top last:border-0 dark:border-[#2E2E2E]">
                      <td className="px-2 py-3">
                        <span className={`${BADGE} ${SOURCE[item.sourceType] || SOURCE.TaxableEarnings}`}>{sourceLabel(item.sourceType)}</span>
                        <p className="mt-1 text-[11px] text-[#6E788C] dark:text-neutral-400">{formatDateTime(item.createdAtUtc)}</p>
                      </td>
                      <td className="px-2 py-3 tabular-nums">
                        <div className="text-[#14171F] dark:text-neutral-200">{formatVnd(item.grossAmountVnd)}</div>
                        <div className="text-[#6E788C] dark:text-neutral-400">{formatVnd(item.withheldPitAmountVnd)}</div>
                        <div className="font-bold text-emerald-700 dark:text-emerald-400">{formatVnd(item.netAmountVnd)}</div>
                      </td>
                      <td className="px-2 py-3 font-mono text-[#14171F] dark:text-neutral-200">{maskBank(item)}</td>
                      <td className="px-2 py-3">
                        <span className={`${BADGE} ${AUDIT[item.auditSeverity] || AUDIT.Clean}`}>{auditLabel(item.auditSeverity)}</span>
                        {renderReasons(item)}
                      </td>
                      <td className="px-2 py-3 font-semibold text-[#14171F] dark:text-neutral-200">{statusLabel(item.status)}</td>
                      <td className="px-2 py-3"><div className="flex flex-wrap gap-2">{renderViewStatement(item)}{renderSelfCancel(item)}</div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-3 lg:hidden">
              {items.map((item) => (
                <article key={item.id} className="rounded-xl border border-[#DEE0E5] p-3 dark:border-[#3F3F3F]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`${BADGE} ${SOURCE[item.sourceType] || SOURCE.TaxableEarnings}`}>{sourceLabel(item.sourceType)}</span>
                    <span className={`${BADGE} ${AUDIT[item.auditSeverity] || AUDIT.Clean}`}>{auditLabel(item.auditSeverity)}</span>
                  </div>
                  <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                    <dt className="text-[#6E788C] dark:text-neutral-400">{it.columns?.gross || ""}</dt>
                    <dd className="text-right tabular-nums text-[#14171F] dark:text-neutral-200">{formatVnd(item.grossAmountVnd)}</dd>
                    <dt className="text-[#6E788C] dark:text-neutral-400">{it.columns?.pit || ""}</dt>
                    <dd className="text-right tabular-nums text-[#6E788C] dark:text-neutral-400">{formatVnd(item.withheldPitAmountVnd)}</dd>
                    <dt className="text-[#6E788C] dark:text-neutral-400">{it.columns?.net || ""}</dt>
                    <dd className="text-right font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{formatVnd(item.netAmountVnd)}</dd>
                    <dt className="text-[#6E788C] dark:text-neutral-400">{it.columns?.bank || ""}</dt>
                    <dd className="text-right font-mono text-[#14171F] dark:text-neutral-200">{maskBank(item)}</dd>
                    <dt className="text-[#6E788C] dark:text-neutral-400">{it.columns?.status || ""}</dt>
                    <dd className="text-right font-semibold text-[#14171F] dark:text-neutral-200">{statusLabel(item.status)}</dd>
                  </dl>
                  {renderReasons(item)}
                  <div className="mt-2 flex flex-wrap gap-2">{renderViewStatement(item)}{renderSelfCancel(item)}</div>
                </article>
              ))}
            </div>
            {totalPages > 1 && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <button type="button" disabled={page <= 1} onClick={() => onPageChange?.(page - 1)} className={SECONDARY_BTN}>{it.prevPage || ""}</button>
                <span className="text-xs font-semibold tabular-nums text-[#6E788C] dark:text-neutral-400">
                  {(it.pageInfo || "").replace("{{page}}", String(page)).replace("{{totalPages}}", String(totalPages))}
                </span>
                <button type="button" disabled={page >= totalPages} onClick={() => onPageChange?.(page + 1)} className={SECONDARY_BTN}>{it.nextPage || ""}</button>
              </div>
            )}
          </>
        )}
      </section>
      {onDemandSource && (
        <ConfirmModal testId="on-demand-modal" title={od.modalTitle || ""} cancelLabel={od.cancel || ""}
          confirmLabel={isCreating ? od.confirming || "" : od.confirm || ""} confirmTestId="confirm-on-demand"
          busy={busy || isCreating} onCancel={() => setOnDemandSource(null)} onConfirm={handleConfirmOnDemand}>
          <p className="mt-2 text-xs text-[#6E788C] dark:text-neutral-400">{od.modalDesc || ""}</p>
          <p className="mt-3 text-xs font-semibold text-[#14171F] dark:text-white">
            {od.modalSource || ""}: {sourceLabel(onDemandSource)}
          </p>
          <p className="mt-2 text-[11px] text-[#6E788C] dark:text-neutral-400">{od.modalCooldownNote || ""}</p>
        </ConfirmModal>
      )}
      {cancelItem && (
        <ConfirmModal testId="cancel-modal" title={it.selfCancelTitle || ""} cancelLabel={it.cancel || ""}
          confirmLabel={isCancelling ? it.cancelling || "" : it.selfCancelConfirm || ""} confirmTestId="confirm-cancel"
          busy={busy || isCancelling} onCancel={() => { setCancelItem(null); setCancelReason("") }} onConfirm={handleConfirmCancel}>
          <p className="mt-2 text-xs text-[#6E788C] dark:text-neutral-400">{it.selfCancelDesc || ""}</p>
          <label className="mt-3 block text-xs font-semibold text-[#14171F] dark:text-neutral-200">
            {it.selfCancelReasonLabel || ""}
            <input type="text" value={cancelReason} onChange={(event) => setCancelReason(event.target.value)}
              placeholder={it.selfCancelReasonPlaceholder || ""}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-[#DEE0E5] bg-white px-3 py-2 text-sm text-[#14171F] dark:border-[#3F3F3F] dark:bg-[#202020] dark:text-white" />
          </label>
          <p className="mt-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">{it.cooldownNotConsumed || ""}</p>
        </ConfirmModal>
      )}
    </div>
  )
}
export default TeacherSettlementOverview
