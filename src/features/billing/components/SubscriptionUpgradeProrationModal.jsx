import React from "react"
import { useNavigate } from "react-router-dom"
import { AlertCircle, ArrowRight, Info, Loader2, ReceiptText, Wallet } from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import { useLanguage } from "@/shared/context/LanguageContext"
import { formatCurrency } from "../utils/checkoutUtils"
import {
  usePreviewSubscriptionUpgradeQuery,
  useUpgradeSubscriptionMutation,
} from "@/store/api/plansApi"

const SubscriptionUpgradeProrationModal = ({
  open,
  onClose,
  subscriptionId,
  targetPlanId,
  targetPlan: propTargetPlan,
}) => {
  const navigate = useNavigate()
  const { t, language } = useLanguage()
  const modalT = t?.billing?.subscriptions?.modal || {}

  const { data: preview, isLoading, isError } = usePreviewSubscriptionUpgradeQuery(
    { subscriptionId, targetPlanId },
    { skip: !open || !subscriptionId || !targetPlanId },
  )
  const [upgradeSubscription, { isLoading: isUpgrading, isError: isUpgradeError }] =
    useUpgradeSubscriptionMutation()

  const handleConfirm = async () => {
    try {
      const result = await upgradeSubscription({
        subscriptionId,
        targetPlanId,
      }).unwrap()
      onClose?.()
      if (result?.requiresCheckout === true) {
        // The backend execution view does not embed `targetPlan`, so prefer the
        // catalog plan handed in by PlanFamilyCardsGrid.
        const targetPlan =
          propTargetPlan || result?.targetPlan || preview?.targetPlan || null
        navigate("/checkout", {
          state: {
            plan: {
              id: targetPlan?.planId ?? result.targetPlanId,
              name:
                targetPlan?.displayName ||
                targetPlan?.planCode ||
                result?.targetPlanCode ||
                "",
              price: result?.preview?.netDueVnd ?? targetPlan?.priceVnd ?? 0,
              interval: targetPlan?.billingCycle || "Monthly",
            },
            subscriptionUpgrade: result,
          },
        })
      }
    } catch {
      // The mutation error state renders the inline failure message.
    }
  }

  const surplus = Number(preview?.surplusToPaidVnd || 0)

  const footer = (
    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <button
        type="button"
        onClick={onClose}
        disabled={isUpgrading}
        className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-60 dark:border-neutral-600 dark:bg-transparent dark:text-neutral-200 dark:hover:bg-neutral-800"
      >
        {modalT.cancel}
      </button>
      <button
        type="button"
        onClick={handleConfirm}
        disabled={isUpgrading || isLoading || isError || !preview}
        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-cath-red-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-cath-red-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isUpgrading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <ArrowRight className="w-4 h-4" />
        )}
        {isUpgrading ? modalT.confirming : modalT.confirm}
      </button>
    </div>
  )

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={modalT.title}
      description={modalT.subtitle}
      footer={footer}
      showCloseButton
      className="max-w-lg w-full rounded-2xl"
    >
      {isLoading && (
        <div className="flex flex-col items-center justify-center gap-3 py-8 text-sm text-gray-500 dark:text-neutral-400">
          <Loader2 className="w-6 h-6 animate-spin text-cath-red-700 dark:text-red-400" />
          <p>{modalT.loading}</p>
        </div>
      )}

      {isError && !isLoading && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-center dark:border-rose-800 dark:bg-rose-950/40">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-900/60 dark:text-rose-200">
            <AlertCircle className="w-5 h-5" />
          </div>
          <p className="font-semibold text-rose-900 dark:text-rose-100">
            {modalT.errorTitle}
          </p>
          <p className="mt-1 text-sm text-rose-800 dark:text-rose-200">
            {modalT.errorDesc}
          </p>
        </div>
      )}

      {preview && !isLoading && !isError && (
        <div className="space-y-3">
          <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4 dark:border-neutral-700 dark:bg-neutral-900/40">
            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5 text-gray-600 dark:text-neutral-300">
                  <ReceiptText className="w-4 h-4" />
                  {modalT.newPlanPrice}
                </span>
                <span className="font-semibold text-gray-900 dark:text-white">
                  {formatCurrency(preview.newPlanPriceVnd, language)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-gray-600 dark:text-neutral-300">
                  {modalT.prorationCredit}
                </span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  - {formatCurrency(preview.prorationCreditVnd, language)}
                </span>
              </div>

              <div className="border-t border-gray-200 pt-2.5 dark:border-neutral-700">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold text-gray-900 dark:text-white">
                    {modalT.netDue}
                  </span>
                  <span className="text-base font-bold text-cath-red-700 dark:text-red-400">
                    {formatCurrency(preview.netDueVnd, language)}
                  </span>
                </div>
              </div>

              {surplus > 0 && (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 dark:border-emerald-800 dark:bg-emerald-950/40">
                  <span className="flex items-center gap-1.5 font-medium text-emerald-800 dark:text-emerald-200">
                    <Wallet className="w-4 h-4" />
                    {modalT.surplusToPaid}
                  </span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-300">
                    {formatCurrency(surplus, language)}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <Info className="mt-0.5 w-4 h-4 shrink-0" />
            <p>{modalT.excludesNote}</p>
          </div>

          {isUpgradeError && (
            <p className="text-sm font-medium text-rose-600 dark:text-rose-400">
              {modalT.upgradeError}
            </p>
          )}
        </div>
      )}
    </Modal>
  )
}

export default SubscriptionUpgradeProrationModal
