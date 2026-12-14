import React from "react"
import { Landmark, ShieldAlert } from "lucide-react"
import { formatCurrency } from "../utils/checkoutUtils"
import { REFUND_STATUS } from "../api/billingRefundsApi"

const formatRefundDateTime = (value, language) => {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return date.toLocaleString(language || "vi", {
    dateStyle: "short",
    timeStyle: "short",
  })
}

const MoneyRow = ({ label, value, language }) => (
  <div className="flex items-center justify-between gap-3">
    <dt className="text-gray-600 dark:text-neutral-300">{label}</dt>
    <dd className="font-semibold tabular-nums text-gray-900 dark:text-white">
      {formatCurrency(Number(value || 0), language)}
    </dd>
  </div>
)

const stageState = (status, at, activeStates, errorStates) => {
  if (errorStates.includes(status)) return "error"
  if (at) return "complete"
  if (activeStates.includes(status)) return "active"
  return "pending"
}

const STAGE_TONES = {
  complete:
    "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300",
  active:
    "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300",
  error:
    "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300",
  pending:
    "border-gray-200 bg-gray-50/70 text-gray-500 dark:border-neutral-700 dark:bg-neutral-900/40 dark:text-neutral-400",
}

/** T0 -> T1 -> T2 visual timeline built only from server timestamps. */
export const RefundStepper = ({ refund, dt, language }) => {
  const status = refund?.status || ""
  const t0At =
    refund?.t0LockedAtUtc || refund?.t0FrozenAtUtc || refund?.createdAtUtc
  const stages = [
    {
      id: "T0",
      label: dt.t0Label,
      desc: dt.t0Desc,
      at: t0At,
      state: stageState(status, t0At, [REFUND_STATUS.T0Pending], []),
    },
    {
      id: "T1",
      label: dt.t1Label,
      desc: dt.t1Desc,
      at: refund?.t1CommittedAtUtc,
      state: stageState(
        status,
        refund?.t1CommittedAtUtc,
        [
          REFUND_STATUS.AwaitingDestinationChoice,
          REFUND_STATUS.PendingApproval,
          REFUND_STATUS.PendingSecondApproval,
          REFUND_STATUS.ApprovedForDisbursement,
        ],
        [REFUND_STATUS.Rejected, REFUND_STATUS.CancelledByUser],
      ),
    },
    {
      id: "T2",
      label: dt.t2Label,
      desc: dt.t2Desc,
      at: refund?.t2DisbursedAtUtc,
      state: stageState(
        status,
        refund?.t2DisbursedAtUtc,
        [REFUND_STATUS.Disbursing],
        [REFUND_STATUS.Failed, REFUND_STATUS.NeedsBankCorrection],
      ),
    },
  ]

  return (
    <section className="space-y-2" data-testid="refund-stepper">
      <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
        {dt.timelineTitle || ""}
      </h3>
      <ol className="space-y-2">
        {stages.map((stage) => (
          <li
            key={stage.id}
            data-testid={`refund-stepper-${stage.id}`}
            data-state={stage.state}
            className={`flex flex-col gap-1 rounded-xl border px-3 py-2 ${STAGE_TONES[stage.state]}`}
          >
            <span className="flex items-center justify-between gap-2 text-sm font-semibold">
              <span>{stage.label || stage.id}</span>
              <span className="shrink-0 text-[11px] font-normal tabular-nums">
                {stage.at
                  ? formatRefundDateTime(stage.at, language)
                  : stage.state === "active"
                    ? dt.activeLabel || ""
                    : stage.state === "error"
                      ? dt.errorLabel || ""
                      : dt.pendingLabel || ""}
              </span>
            </span>
            <span className="text-xs opacity-80">{stage.desc || ""}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** Proportional split-tender amounts and refunded item lines. */
export const RefundSplitBreakdown = ({ refund, rt, dt, mt, language }) => {
  const items = refund?.items || refund?.lineItems || []
  const scopesT = rt?.scopes || {}
  return (
    <section className="rounded-xl border border-gray-200 bg-gray-50/70 p-4 dark:border-neutral-700 dark:bg-neutral-900/40">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-neutral-400">
        {mt.splitTitle || ""}
      </h3>
      <dl className="mt-1 space-y-1.5 text-sm">
        <MoneyRow
          label={dt.requestedTotal || ""}
          value={refund?.requestedTotalVnd}
          language={language}
        />
        <MoneyRow
          label={mt.gatewayRefund || ""}
          value={refund?.gatewayRefundVnd}
          language={language}
        />
        <MoneyRow
          label={mt.paidCreditRefund || ""}
          value={refund?.paidWalletRefundVnd}
          language={language}
        />
        <MoneyRow
          label={mt.promoCreditRefund || ""}
          value={refund?.promoWalletRefundVnd}
          language={language}
        />
      </dl>
      {items.length > 0 && (
        <ul
          data-testid="refund-items"
          className="mt-3 space-y-1.5 border-t border-gray-200 pt-2 text-xs dark:border-neutral-700"
        >
          {items.map((item, index) => (
            <li
              key={`${item.targetItemId ?? index}`}
              className="flex flex-wrap items-center justify-between gap-2"
            >
              <span className="min-w-0 break-words text-gray-600 dark:text-neutral-300">
                {(scopesT[item.targetItemType] || item.targetItemType || "")} #{item.targetItemId}
              </span>
              <span className="shrink-0 tabular-nums text-gray-900 dark:text-white">
                {Number(item.refundPercentBps || 0) / 100}% ·{" "}
                {formatCurrency(Number(item.grossItemVnd || 0), language)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Masked bank snapshot captured when the destination was chosen. */
export const RefundBankSnapshot = ({ bank, dt }) => {
  if (!bank) return null
  return (
    <section
      data-testid="refund-bank-snapshot"
      className="rounded-xl border border-gray-200 p-4 dark:border-neutral-700"
    >
      <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-gray-900 dark:text-white">
        <Landmark className="h-4 w-4 text-cath-red-700 dark:text-red-400" />
        {dt.bankCardTitle || ""}
        {bank.version != null && (
          <span className="text-[11px] font-normal text-gray-500 dark:text-neutral-400">
            {(dt.bankVersion || "").replace("{{version}}", String(bank.version))}
          </span>
        )}
      </h3>
      <dl className="mt-2 space-y-1 text-sm">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-gray-600 dark:text-neutral-300">
            {dt.bankAccountMasked || ""}
          </dt>
          <dd className="min-w-0 break-words text-right font-semibold tabular-nums text-gray-900 dark:text-white">
            {[bank.bankShortName, bank.bankBin].filter(Boolean).join(" · ")}{" "}
            {bank.maskedAccountNumber || ""}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-gray-600 dark:text-neutral-300">
            {dt.bankHolder || ""}
          </dt>
          <dd className="min-w-0 break-words text-right font-semibold text-gray-900 dark:text-white">
            {bank.accountHolderName || ""}
          </dd>
        </div>
      </dl>
    </section>
  )
}

export const RefundNeedsCorrectionNotice = ({ dt }) => (
  <section
    data-testid="refund-needs-bank-correction"
    role="alert"
    className="space-y-1 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
  >
    <p className="flex items-center gap-2 font-semibold">
      <ShieldAlert className="h-4 w-4" />
      {dt.needsBankCorrectionNote || ""}
    </p>
    <p className="text-xs">{dt.needsBankCorrectionAccessNote || ""}</p>
  </section>
)

export const RefundAuditTrail = ({ auditLogs, rt, dt, language }) => {
  if (!auditLogs.length) return null
  const actionsT = rt?.auditActions || {}
  const statusesT = rt?.statuses || {}
  const rolesT = rt?.actorRoles || {}
  return (
    <section data-testid="refund-audit-log" className="space-y-2">
      <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
        {dt.auditTrailTitle || ""}
      </h3>
      <ol className="space-y-2">
        {auditLogs.map((entry, index) => {
          const fromLabel = entry.fromStatus
            ? statusesT[entry.fromStatus] || entry.fromStatus
            : ""
          const toLabel = entry.toStatus
            ? statusesT[entry.toStatus] || entry.toStatus
            : ""
          const roleLabel = entry.actorRole
            ? rolesT[entry.actorRole] || entry.actorRole
            : ""
          return (
            <li
              key={`${entry.action || "log"}-${index}`}
              className="rounded-lg border border-gray-200 px-3 py-2 text-xs dark:border-neutral-700"
            >
              <p className="font-semibold text-gray-900 dark:text-white">
                {actionsT[entry.action] || entry.action || ""}
              </p>
              <p className="tabular-nums text-gray-500 dark:text-neutral-400">
                {[fromLabel, toLabel].filter(Boolean).join(" \u2192 ")}
                {roleLabel ? ` · ${roleLabel}` : ""}
              </p>
              <p className="text-gray-400 dark:text-neutral-500">
                {formatRefundDateTime(
                  entry.createdAtUtc || entry.occurredAtUtc || entry.atUtc,
                  language,
                )}
              </p>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
