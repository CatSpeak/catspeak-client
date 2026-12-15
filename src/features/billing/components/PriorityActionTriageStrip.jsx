import React from "react"
import { useNavigate } from "react-router-dom"
import dayjs from "dayjs"
import { AlertTriangle, ArrowRight, ShieldAlert, Wallet } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { formatCurrency } from "../utils/checkoutUtils"

const formatDate = (value) => {
  if (!value) return null
  const parsed = dayjs(value)
  return parsed.isValid() ? parsed.format("DD/MM/YYYY HH:mm") : null
}

const fill = (template, vars) => {
  if (typeof template !== "string") return ""
  return Object.entries(vars).reduce(
    (text, [key, value]) => text.split(`{{${key}}}`).join(String(value)),
    template,
  )
}

const PriorityActionTriageStrip = ({
  overview,
  refundAlerts = [],
  onSelectInstantPaidCredit,
  onOpenRefundDetail,
  busyRefundId,
}) => {
  const navigate = useNavigate()
  const { t, language } = useLanguage()
  const subsT = t?.billing?.subscriptions || {}
  const triageT = subsT.triage || {}
  const familyT = subsT.family || {}
  const refundsT = t?.billing?.refunds || {}
  const refundTriageT = refundsT.triage || {}
  const alerts = Array.isArray(refundAlerts) ? refundAlerts : []

  const families = Array.isArray(overview?.families) ? overview.families : []
  const wallet = overview?.wallet || {}
  const walletTotal =
    Number(wallet.paidBalanceVnd || 0) + Number(wallet.promoBalanceVnd || 0)

  const familyLabel = (family) =>
    family === "PlatformCore"
      ? familyT.platformCore
      : family === "AiTutor"
        ? familyT.aiTutor
        : family

  const items = []
  families.forEach((row) => {
    const live = row?.live
    if (!live) return

    if (live.status === "PastDue") {
      items.push({
        key: `past-due-${live.subscriptionId}`,
        tone: "danger",
        label: familyLabel(live.planFamily),
        live,
      })
      return
    }

    if (live.status !== "Active" || live.renewalMode !== "WalletAutoDebit") {
      return
    }

    const renewalPrice = Number(live.lockedPriceMinor || 0)
    const insufficient =
      live.lockedCurrency === "VND" && walletTotal < renewalPrice

    if (wallet.isFrozen || insufficient) {
      items.push({
        key: `wallet-${live.subscriptionId}`,
        tone: "warning",
        label: familyLabel(live.planFamily),
        live,
      })
    }
  })

  if (items.length === 0 && alerts.length === 0) return null

  const goTopUp = () => navigate("/billing?tab=wallet")
  const goRenew = () => navigate("/pricing")

  return (
    <div className="space-y-3 mb-4" role="status" aria-live="polite">
      {alerts.map((refund) => {
        const id = refund.refundId ?? refund.id
        const isCorrection = refund.status === "NeedsBankCorrection"
        const busy = busyRefundId != null && String(busyRefundId) === String(id)
        return (
          <div
            key={`refund-${id}`}
            data-testid={`refund-triage-${id}`}
            className={`rounded-xl border p-4 shadow-sm ${
              isCorrection
                ? "bg-rose-50 border-rose-300 dark:bg-rose-950/40 dark:border-rose-800"
                : "bg-amber-50 border-amber-300 dark:bg-amber-950/40 dark:border-amber-800"
            }`}
          >
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex items-start gap-3">
                <div
                  className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center ${
                    isCorrection
                      ? "bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-200"
                      : "bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-200"
                  }`}
                >
                  {isCorrection ? (
                    <ShieldAlert className="w-5 h-5" />
                  ) : (
                    <Wallet className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <p
                    className={`text-sm font-bold ${
                      isCorrection
                        ? "text-rose-900 dark:text-rose-100"
                        : "text-amber-900 dark:text-amber-100"
                    }`}
                  >
                    {isCorrection
                      ? refundTriageT.needsCorrectionTitle
                      : refundTriageT.awaitingChoiceTitle}
                  </p>
                  <p
                    className={`mt-1 text-sm ${
                      isCorrection
                        ? "text-rose-800 dark:text-rose-200"
                        : "text-amber-800 dark:text-amber-200"
                    }`}
                  >
                    {isCorrection
                      ? refundTriageT.needsCorrectionDesc
                      : refundTriageT.awaitingChoiceDesc}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2 lg:pl-4">
                <button
                  type="button"
                  data-testid={`refund-triage-instant-${id}`}
                  onClick={() => onSelectInstantPaidCredit?.(id)}
                  disabled={busy}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3.5 text-sm font-semibold text-white transition-colors disabled:opacity-60 ${
                    isCorrection
                      ? "bg-rose-700 hover:bg-rose-800"
                      : "bg-amber-700 hover:bg-amber-800"
                  }`}
                >
                  <Wallet className="w-4 h-4" />
                  {refundTriageT.btnInstantPaidCredit}
                </button>
                <button
                  type="button"
                  data-testid={`refund-triage-open-${id}`}
                  onClick={() => onOpenRefundDetail?.(id)}
                  disabled={busy}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border px-3.5 text-sm font-semibold transition-colors disabled:opacity-60 ${
                    isCorrection
                      ? "border-rose-300 text-rose-800 hover:bg-rose-50 dark:border-rose-700 dark:text-rose-200 dark:hover:bg-rose-950/40"
                      : "border-amber-300 bg-white text-amber-800 hover:bg-amber-50 dark:border-amber-700 dark:bg-transparent dark:text-amber-200 dark:hover:bg-amber-950/40"
                  }`}
                >
                  {isCorrection
                    ? refundTriageT.btnBankDetails
                    : refundsT.drawer?.chooseBankTransfer}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )
      })}

      {items.map(({ key, tone, label, live }) => {
        const isDanger = tone === "danger"
        const graceDate = formatDate(live.graceEndsAtUtc)
        const renewalPrice = Number(live.lockedPriceMinor || 0)

        return (
          <div
            key={key}
            className={`rounded-xl border p-4 shadow-sm ${
              isDanger
                ? "bg-rose-50 border-rose-300 dark:bg-rose-950/40 dark:border-rose-800"
                : "bg-amber-50 border-amber-300 dark:bg-amber-950/40 dark:border-amber-800"
            }`}
          >
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex items-start gap-3">
                <div
                  className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center ${
                    isDanger
                      ? "bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-200"
                      : "bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-200"
                  }`}
                >
                  {isDanger ? (
                    <ShieldAlert className="w-5 h-5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5" />
                  )}
                </div>

                <div className="min-w-0">
                  <p
                    className={`text-sm font-bold ${
                      isDanger
                        ? "text-rose-900 dark:text-rose-100"
                        : "text-amber-900 dark:text-amber-100"
                    }`}
                  >
                    {isDanger
                      ? fill(triageT.pastDueTitle, { family: label })
                      : wallet.isFrozen
                        ? fill(triageT.frozenTitle, { family: label })
                        : fill(triageT.lowBalanceTitle, { family: label })}
                  </p>

                  <p
                    className={`mt-1 text-sm ${
                      isDanger
                        ? "text-rose-800 dark:text-rose-200"
                        : "text-amber-800 dark:text-amber-200"
                    }`}
                  >
                    {isDanger
                      ? graceDate
                        ? fill(triageT.pastDueDesc, {
                            family: label,
                            date: graceDate,
                          })
                        : triageT.graceUnknown
                      : wallet.isFrozen
                        ? fill(triageT.frozenDesc, { family: label })
                        : fill(triageT.lowBalanceDesc, {
                            family: label,
                            balance: formatCurrency(walletTotal, language),
                            price: formatCurrency(renewalPrice, language),
                          })}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2 lg:pl-4">
                <button
                  type="button"
                  onClick={goTopUp}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3.5 text-sm font-semibold text-white transition-colors ${
                    isDanger
                      ? "bg-rose-600 hover:bg-rose-700"
                      : "bg-amber-700 hover:bg-amber-800"
                  }`}
                >
                  <Wallet className="w-4 h-4" />
                  {triageT.topUpWallet}
                </button>

                {isDanger && (
                  <button
                    type="button"
                    onClick={goRenew}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-50 dark:border-rose-700 dark:bg-transparent dark:text-rose-200 dark:hover:bg-rose-950/40"
                  >
                    {triageT.renewNow}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default PriorityActionTriageStrip
