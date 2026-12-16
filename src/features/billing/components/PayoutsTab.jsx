import React, { useState } from "react"
import { useNavigate } from "react-router-dom"
import {
  AlertCircle,
  Banknote,
  Building2,
  FileText,
  Landmark,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import useRoleOverride from "@/features/courses/components/RoleSwitcher"
import {
  useGetPayoutHistoryQuery,
  useGetInstructorPayoutOverviewQuery,
  useGetInstructorPayoutItemsQuery,
} from "../api/payoutsApi"
import TeacherReadinessStrip from "./TeacherReadinessStrip"
import TeacherSettlementOverview from "./TeacherSettlementOverview"
import TeacherTaxProfilePanel from "./TeacherTaxProfilePanel"
import TeacherPitCertificatesPanel from "./TeacherPitCertificatesPanel"
import TeacherB2BInvoicesPanel from "./TeacherB2BInvoicesPanel"
import PayoutStatementDrawer from "./PayoutStatementDrawer"

const STATUS_STYLES = {
  PendingApproval:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50",
  Approved:
    "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900/50",
  Processing:
    "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-900/50",
  Succeeded:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50",
  Failed:
    "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50",
  Rejected:
    "bg-neutral-100 text-neutral-700 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700",
}
const formatCurrency = (value) => {
  const amount = Number(value)
  return Number.isFinite(amount) ? `${amount.toLocaleString("vi-VN")} ₫` : "—"
}
const formatDateTime = (value) => {
  if (!value) return "—"
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("vi-VN")
}
const BTN_PRIMARY =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#990011] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#b20a1c] dark:bg-[#FF6B6B] dark:text-[#1A1A1A] dark:hover:bg-[#ff8585]"
const BTN_SECONDARY =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#DEE0E5] bg-white px-4 py-2 text-xs font-bold text-[#14171F] transition-colors hover:bg-[#F7F7F8] dark:border-[#3F3F3F] dark:bg-[#202020] dark:text-white dark:hover:bg-[#2A2A2A]"

const PayoutsTab = () => {
  const navigate = useNavigate()
  const { t } = useLanguage()
  const { isTeacher } = useRoleOverride()
  const pt = t.billing?.payouts || {}
  const [activeTab, setActiveTab] = useState("payouts")
  const [itemsPage, setItemsPage] = useState(1)
  const [selectedStatementItemId, setSelectedStatementItemId] = useState(null)
  const tabs = [
    { id: "payouts", label: pt.subTabs?.payouts || "", Icon: Wallet },
    { id: "tax", label: pt.subTabs?.tax || "", Icon: ShieldCheck },
    { id: "b2b", label: pt.subTabs?.b2b || "", Icon: FileText },
  ]

  const handleTabKeyDown = (event, index) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return
    event.preventDefault()
    const offset = event.key === "ArrowRight" ? 1 : -1
    const nextTab = tabs[(index + offset + tabs.length) % tabs.length]
    setActiveTab(nextTab.id)
    document.getElementById(`payouts-tab-${nextTab.id}`)?.focus()
  }

  const focusHolds = () => {
    const target = document.getElementById("teacher-settlement-holds")
    target?.scrollIntoView?.({ behavior: "smooth", block: "start" })
    target?.focus?.()
  }
  const handleFocusHolds = () => {
    if (activeTab !== "payouts") {
      setActiveTab("payouts")
      window.setTimeout(focusHolds, 0)
      return
    }
    focusHolds()
  }

  const {
    data: payouts,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useGetPayoutHistoryQuery(undefined, { skip: !isTeacher })
  const overviewQuery = useGetInstructorPayoutOverviewQuery(undefined, { skip: !isTeacher })
  const itemsQuery = useGetInstructorPayoutItemsQuery({ page: itemsPage, pageSize: 10 }, { skip: !isTeacher })
  const rows = Array.isArray(payouts) ? payouts : []
  const statusLabel = (status) => pt.statuses?.[status] || status || pt.statuses?.Unknown || "—"
  const statusBadge = (status) => (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[status] || STATUS_STYLES.Rejected}`}>
      {statusLabel(status)}
    </span>
  )

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {isTeacher && (
        <TeacherReadinessStrip
          overview={overviewQuery.data}
          onSelectSubTab={setActiveTab}
          onFocusHolds={handleFocusHolds}
        />
      )}

      <div role="tablist" aria-label={pt.subTabsLabel || ""} className="flex flex-wrap gap-2">
        {tabs.map((tab, index) => {
          const isActive = activeTab === tab.id
          const Icon = tab.Icon
          return (
            <button key={tab.id} id={`payouts-tab-${tab.id}`} type="button" role="tab"
              aria-selected={isActive} aria-controls={`payouts-panel-${tab.id}`} tabIndex={isActive ? 0 : -1}
              onClick={() => setActiveTab(tab.id)} onKeyDown={(event) => handleTabKeyDown(event, index)}
              className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border px-4 py-2 text-xs font-bold transition-colors ${
                isActive
                  ? "border-[#990011] bg-[#990011] text-white dark:border-[#FF6B6B] dark:bg-[#FF6B6B] dark:text-[#1A1A1A]"
                  : "border-[#DEE0E5] bg-white text-[#14171F] hover:bg-[#F7F7F8] dark:border-[#3F3F3F] dark:bg-[#202020] dark:text-white dark:hover:bg-[#2A2A2A]"
              }`}>
              <Icon className="h-4 w-4" />{tab.label}
            </button>
          )
        })}
      </div>

      {activeTab === "payouts" && (
        <div role="tabpanel" id="payouts-panel-payouts" aria-labelledby="payouts-tab-payouts" className="space-y-4">
          {isTeacher && (
            <TeacherSettlementOverview
              overview={overviewQuery.data}
              itemsPage={itemsQuery.data}
              itemsLoading={itemsQuery.isLoading || itemsQuery.isFetching}
              itemsError={itemsQuery.isError}
              onRetryItems={() => itemsQuery.refetch?.()}
              onPageChange={setItemsPage}
              onViewStatement={setSelectedStatementItemId}
            />
          )}

          <section className="rounded-xl border border-[#DEE0E5] bg-white p-4 shadow-2xs dark:border-[#3F3F3F] dark:bg-[#1A1A1A] sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-[#14171F] dark:text-white">
                <Banknote className="h-4 w-4 text-[#72000D] dark:text-red-400" />{pt.historyTitle || ""}
              </h2>
              {(isFetching || isLoading) && (
                <span role="status" aria-live="polite" className="inline-flex items-center gap-1 text-xs text-[#6E788C] dark:text-neutral-400">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />{pt.loading || ""}
                </span>
              )}
            </div>
            {isLoading ? (
              <div className="space-y-2" aria-hidden="true">
                {[0, 1, 2].map((row) => (
                  <div key={row} className="h-12 animate-pulse rounded-lg bg-neutral-100 dark:bg-neutral-800" />
                ))}
              </div>
            ) : isError ? (
              <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">
                <span className="flex items-center gap-2 font-semibold">
                  <AlertCircle className="h-4 w-4" />{pt.errorTitle || ""}
                </span>
                <p>{pt.errorDesc || ""}</p>
                <button type="button" onClick={() => refetch()} className={BTN_PRIMARY}>
                  <RefreshCw className="h-3.5 w-3.5" />{pt.retry || ""}
                </button>
              </div>
            ) : rows.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-[#DEE0E5] px-4 py-10 text-center dark:border-[#3F3F3F]">
                <Building2 className="h-8 w-8 text-[#6E788C] dark:text-neutral-400" />
                <h3 className="text-sm font-bold text-[#14171F] dark:text-white">{pt.emptyTitle || ""}</h3>
                <p className="max-w-md text-xs text-[#6E788C] dark:text-neutral-400">{pt.emptyDesc || ""}</p>
                <button type="button" onClick={() => navigate("/setting/instructor")} className={BTN_SECONDARY}>
                  <Landmark className="h-3.5 w-3.5" />{pt.emptyCta || ""}
                </button>
              </div>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[960px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#DEE0E5] text-xs uppercase tracking-wide text-[#6E788C] dark:border-[#3F3F3F] dark:text-neutral-400">
                        {["reference", "bank", "requestedAmount", "platformFee", "netAmount", "status", "createdAt", "completedAt"].map((key) => (
                          <th key={key} scope="col" className={`px-2 py-2 font-semibold ${["requestedAmount", "platformFee", "netAmount"].includes(key) ? "text-right" : ""}`}>
                            {pt.columns?.[key] || ""}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((payout, index) => (
                        <tr key={payout.id || payout.referenceId || index} className="border-b border-[#DEE0E5]/60 align-top last:border-0 dark:border-[#2E2E2E]">
                          <td className="px-2 py-3 font-mono text-xs font-semibold text-[#14171F] dark:text-white">
                            {payout.referenceId || "—"}
                            {payout.failureReason && <p className="mt-1 font-sans text-[11px] font-normal text-rose-600 dark:text-rose-400">{payout.failureReason}</p>}
                          </td>
                          <td className="px-2 py-3 text-xs text-[#14171F] dark:text-neutral-200">
                            <span className="font-semibold">{payout.bankShortName || "—"}</span><br />{payout.accountNumber || "—"}<br />
                            <span className="text-[#6E788C] dark:text-neutral-400">{payout.accountHolderName || "—"}</span>
                          </td>
                          <td className="px-2 py-3 text-right text-xs font-semibold tabular-nums text-[#14171F] dark:text-white">{formatCurrency(payout.requestedAmount)}</td>
                          <td className="px-2 py-3 text-right text-xs tabular-nums text-[#6E788C] dark:text-neutral-400">{formatCurrency(payout.platformFee)}</td>
                          <td className="px-2 py-3 text-right text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{formatCurrency(payout.netAmount)}</td>
                          <td className="px-2 py-3">{statusBadge(payout.status)}</td>
                          <td className="px-2 py-3 text-xs text-[#6E788C] dark:text-neutral-400">{formatDateTime(payout.createdAt)}</td>
                          <td className="px-2 py-3 text-xs text-[#6E788C] dark:text-neutral-400">{formatDateTime(payout.completedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="space-y-3 md:hidden">
                  {rows.map((payout, index) => (
                    <article key={payout.id || payout.referenceId || index} className="rounded-xl border border-[#DEE0E5] p-3 dark:border-[#3F3F3F]">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-[#14171F] dark:text-white">{payout.referenceId || "—"}</span>
                        {statusBadge(payout.status)}
                      </div>
                      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                        <dt className="text-[#6E788C] dark:text-neutral-400">{pt.columns?.bank || ""}</dt>
                        <dd className="text-right text-[#14171F] dark:text-neutral-200">{[payout.bankShortName, payout.accountNumber].filter(Boolean).join(" · ") || "—"}</dd>
                        <dt className="text-[#6E788C] dark:text-neutral-400">{pt.columns?.requestedAmount || ""}</dt>
                        <dd className="text-right font-semibold tabular-nums text-[#14171F] dark:text-white">{formatCurrency(payout.requestedAmount)}</dd>
                        <dt className="text-[#6E788C] dark:text-neutral-400">{pt.columns?.platformFee || ""}</dt>
                        <dd className="text-right tabular-nums text-[#6E788C] dark:text-neutral-400">{formatCurrency(payout.platformFee)}</dd>
                        <dt className="text-[#6E788C] dark:text-neutral-400">{pt.columns?.netAmount || ""}</dt>
                        <dd className="text-right font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{formatCurrency(payout.netAmount)}</dd>
                        <dt className="text-[#6E788C] dark:text-neutral-400">{pt.columns?.createdAt || ""}</dt>
                        <dd className="text-right text-[#6E788C] dark:text-neutral-400">{formatDateTime(payout.createdAt)}</dd>
                        <dt className="text-[#6E788C] dark:text-neutral-400">{pt.columns?.completedAt || ""}</dt>
                        <dd className="text-right text-[#6E788C] dark:text-neutral-400">{formatDateTime(payout.completedAt)}</dd>
                      </dl>
                      {payout.failureReason && (
                        <p className="mt-2 rounded-lg bg-rose-50 px-2 py-1.5 text-[11px] text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{payout.failureReason}</p>
                      )}
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {activeTab === "tax" && (
        <div
          role="tabpanel"
          id="payouts-panel-tax"
          aria-labelledby="payouts-tab-tax"
          className="space-y-4"
        >
          <TeacherTaxProfilePanel />
          <TeacherPitCertificatesPanel />
        </div>
      )}
      {activeTab === "b2b" && (
        <div role="tabpanel" id="payouts-panel-b2b" aria-labelledby="payouts-tab-b2b">
          <TeacherB2BInvoicesPanel />
        </div>
      )}
      <PayoutStatementDrawer
        payoutItemId={selectedStatementItemId}
        isTeacher={isTeacher}
        onClose={() => setSelectedStatementItemId(null)}
      />
    </div>
  )
}

export default PayoutsTab
