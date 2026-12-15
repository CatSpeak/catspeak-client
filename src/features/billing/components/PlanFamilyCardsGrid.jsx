import React, { useState } from "react"
import { useNavigate } from "react-router-dom"
import dayjs from "dayjs"
import {
  AlertTriangle,
  ArrowDownRight,
  CalendarDays,
  Crown,
  Info,
  Loader2,
  RefreshCw,
  Sparkles,
  Wallet,
  XCircle,
} from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { formatCurrency } from "../utils/checkoutUtils"
import SubscriptionUpgradeProrationModal from "./SubscriptionUpgradeProrationModal"
import {
  useCancelSubscriptionAtPeriodEndMutation,
  useResumeSubscriptionMutation,
  useSetWalletAutoDebitMutation,
} from "@/store/api/plansApi"
import { getBillingErrorText } from "../utils/billingErrorCodes"

const FAMILIES = ["PlatformCore", "AiTutor"]

const FAMILY_STYLES = {
  PlatformCore: {
    icon: Crown,
    gradient: "from-amber-500 to-orange-600",
  },
  AiTutor: {
    icon: Sparkles,
    gradient: "from-blue-500 to-indigo-600",
  },
}

const RENEWAL_MODE_KEYS = {
  ProviderManaged: "providerManaged",
  WalletAutoDebit: "walletAutoDebit",
  TokenizedAutoDebit: "tokenizedAutoDebit",
  ManualRenewal: "manualRenewal",
  None: "none",
}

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

const formatLockedPrice = (currency, minor, language) => {
  const code = typeof currency === "string" ? currency.toUpperCase() : ""
  const amount = Number(minor || 0)
  if (code === "VND") return formatCurrency(amount, language)
  if (code === "USD") {
    return `$${(amount / 100).toLocaleString(
      language === "vi" ? "vi-VN" : "en-US",
      { minimumFractionDigits: 2, maximumFractionDigits: 2 },
    )}`
  }
  if (code === "JPY") {
    return `¥${amount.toLocaleString(
      language === "vi" ? "vi-VN" : "en-US",
    )}`
  }
  return `${amount.toLocaleString()} ${code}`.trim()
}

const PlanFamilyCardsGrid = ({ overview, catalog }) => {
  const navigate = useNavigate()
  const { t, language } = useLanguage()
  const subsT = t?.billing?.subscriptions || {}
  const familyT = subsT.family || {}
  const statusT = subsT.status || {}
  const renewalModeT = subsT.renewalModes || {}

  const [upgradeTarget, setUpgradeTarget] = useState(null)
  const [activeMutation, setActiveMutation] = useState(null)
  const [autoDebitError, setAutoDebitError] = useState(null)
  const [setWalletAutoDebit, { isLoading: isTogglingWallet, isError: isToggleError }] =
    useSetWalletAutoDebitMutation()
  const [cancelSubscription, { isLoading: isCanceling, isError: isCancelError }] =
    useCancelSubscriptionAtPeriodEndMutation()
  const [resumeSubscription, { isLoading: isResuming, isError: isResumeError }] =
    useResumeSubscriptionMutation()

  const overviewFamilies = Array.isArray(overview?.families)
    ? overview.families
    : []
  const catalogFamilies = Array.isArray(catalog?.families)
    ? catalog.families
    : []
  const wallet = overview?.wallet || {}
  const walletFrozen = wallet.isFrozen === true
  const walletTotal =
    Number(wallet.paidBalanceVnd || 0) + Number(wallet.promoBalanceVnd || 0)

  const familyLabel = (family) =>
    family === "PlatformCore"
      ? familyT.platformCore
      : family === "AiTutor"
        ? familyT.aiTutor
        : family

  const handleAutoDebit = async (enabled, live) => {
    setActiveMutation({
      type: "autoDebit",
      subscriptionId: live.subscriptionId,
    })
    setAutoDebitError(null)
    try {
      await setWalletAutoDebit({
        subscriptionId: live.subscriptionId,
        enabled,
      }).unwrap()
    } catch (err) {
      setAutoDebitError(
        getBillingErrorText(
          err,
          t,
          subsT.autoDebitError || subsT.autoDebitUpdateError,
        ),
      )
    }
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-base font-bold text-gray-900 dark:text-white">
          {subsT.sectionTitle}
        </h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-neutral-400">
          {subsT.sectionSubtitle}
        </p>
      </div>

      {overview?.allowPauseInV1 === false && (
        <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm dark:border-blue-800 dark:bg-blue-950/40">
          <Info className="mt-0.5 w-5 h-5 shrink-0 text-blue-600 dark:text-blue-300" />
          <div>
            <p className="font-semibold text-blue-900 dark:text-blue-100">
              {subsT.pauseNoticeTitle}
            </p>
            <p className="mt-1 text-blue-800 dark:text-blue-200">
              {subsT.pauseNoticeDesc}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {FAMILIES.map((family) => {
          const row = overviewFamilies.find(
            (candidate) => candidate.planFamily === family,
          )
          const live = row?.live
          const scheduled = row?.scheduled
          const plans =
            catalogFamilies.find((candidate) => candidate.planFamily === family)
              ?.plans || []

          const isFree = !live
          const StatusIcon = FAMILY_STYLES[family]?.icon || Crown
          const gradient =
            FAMILY_STYLES[family]?.gradient || "from-gray-600 to-gray-800"

          const statusLabel = isFree
            ? statusT.free
            : live.status === "PastDue"
              ? statusT.pastDue
              : statusT.active

          const currentPlan = live
            ? plans.find((plan) => plan.planId === live.subscriptionPlanId)
            : null
          const currentPriceVnd =
            currentPlan?.priceVnd ??
            (live?.lockedCurrency === "VND"
              ? Number(live.lockedPriceMinor || 0)
              : null)
          const upgradePlan =
            currentPriceVnd != null
              ? plans.find(
                  (plan) => Number(plan.priceVnd) > Number(currentPriceVnd),
                )
              : null

          const renewalPrice = Number(live?.lockedPriceMinor || 0)
          const isAutoDebit = live?.renewalMode === "WalletAutoDebit"
          const isProviderManaged = live?.renewalMode === "ProviderManaged"
          const insufficientBalance =
            Boolean(live) &&
            isAutoDebit &&
            live.lockedCurrency === "VND" &&
            walletTotal < renewalPrice
          const cancelScheduled =
            live?.cancelAtPeriodEnd || scheduled?.kind === "Cancellation"
          // The scheduled change may be collapsed into `live`, so the downgrade
          // badge also reads `live.scheduledPlanId` as a resilient fallback.
          const downgradeScheduled =
            scheduled?.kind === "Downgrade" ||
            (Boolean(live?.scheduledPlanId) && !cancelScheduled)
          const scheduledPlanName =
            scheduled?.scheduledPlanName || live?.scheduledPlanName
          const scheduledEffectiveAt =
            scheduled?.effectiveAtUtc || live?.currentPeriodEndUtc
          const renewalModeKey = live
            ? RENEWAL_MODE_KEYS[live.renewalMode]
            : null
          const renewalLabel = renewalModeKey
            ? renewalModeT[renewalModeKey]
            : live?.renewalMode

          return (
            <article
              key={family}
              className="flex flex-col rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-[#3F3F3F] dark:bg-[#1A1A1A]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${gradient} text-white shadow-md`}
                  >
                    <StatusIcon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-neutral-400">
                      {familyLabel(family)}
                    </p>
                    <h3 className="truncate text-lg font-bold text-gray-900 dark:text-white">
                      {isFree ? subsT.freePlanName : live.planName}
                    </h3>
                  </div>
                </div>

                <span
                  className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                    isFree
                      ? "border-gray-200 bg-gray-100 text-gray-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
                      : live.status === "PastDue"
                        ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
                        : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                  }`}
                >
                  {statusLabel}
                </span>
              </div>

              {live ? (
                <dl className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-gray-100 bg-gray-50/70 p-3 text-sm dark:border-neutral-800 dark:bg-neutral-900/40 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-medium text-gray-500 dark:text-neutral-400">
                      {subsT.anchorDayLabel}
                    </dt>
                    <dd className="mt-0.5 flex items-center gap-1.5 font-semibold text-gray-900 dark:text-white">
                      <CalendarDays className="w-4 h-4 text-gray-400" />
                      {live.billingAnchorDay}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-gray-500 dark:text-neutral-400">
                      {subsT.periodEndLabel}
                    </dt>
                    <dd className="mt-0.5 font-semibold text-gray-900 dark:text-white">
                      {formatDate(live.currentPeriodEndUtc)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-gray-500 dark:text-neutral-400">
                      {subsT.renewalModeLabel}
                    </dt>
                    <dd className="mt-0.5 font-semibold text-gray-900 dark:text-white">
                      {renewalLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-gray-500 dark:text-neutral-400">
                      {subsT.lockedPriceLabel}
                    </dt>
                    <dd className="mt-0.5 font-semibold text-gray-900 dark:text-white">
                      {formatLockedPrice(
                        live.lockedCurrency,
                        live.lockedPriceMinor,
                        language,
                      )}
                      {live.lockedCurrency
                        ? ` (${live.lockedCurrency})`
                        : ""}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-4 rounded-xl border border-dashed border-gray-200 p-3 text-sm text-gray-500 dark:border-neutral-700 dark:text-neutral-400">
                  {subsT.noLivePlan}
                </p>
              )}

              {downgradeScheduled && (
                <div className="mt-3 flex items-start gap-2 rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm dark:border-indigo-800 dark:bg-indigo-950/40">
                  <ArrowDownRight className="mt-0.5 w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-300" />
                  <div>
                    <p className="font-semibold text-indigo-900 dark:text-indigo-100">
                      {fill(subsT.scheduledDowngradeTitle, {
                        plan: scheduledPlanName,
                      })}
                    </p>
                    <p className="text-indigo-800 dark:text-indigo-200">
                      {fill(subsT.scheduledEffective, {
                        date: formatDate(scheduledEffectiveAt),
                      })}
                    </p>
                  </div>
                </div>
              )}

              {cancelScheduled && (
                <div className="mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm dark:border-rose-800 dark:bg-rose-950/40">
                  <XCircle className="mt-0.5 w-4 h-4 shrink-0 text-rose-600 dark:text-rose-300" />
                  <div>
                    <p className="font-semibold text-rose-900 dark:text-rose-100">
                      {subsT.cancelAtPeriodEndBadge}
                    </p>
                    <p className="text-rose-800 dark:text-rose-200">
                      {fill(subsT.cancelAtPeriodEndEffective, {
                        date: formatDate(
                          scheduled?.effectiveAtUtc ||
                            live.currentPeriodEndUtc,
                        ),
                      })}
                    </p>
                  </div>
                </div>
              )}

              {live && (
                <div className="mt-4 space-y-2">
                  <label className="flex min-h-[44px] items-center justify-between gap-3 rounded-xl border border-gray-200 px-3 dark:border-neutral-700">
                    <span className="text-sm font-medium text-gray-700 dark:text-neutral-200">
                      {subsT.walletAutoDebitToggle}
                    </span>
                    <span className="relative inline-flex shrink-0">
                      <input
                        type="checkbox"
                        role="switch"
                        className="peer sr-only"
                        checked={isAutoDebit}
                        disabled={
                          isProviderManaged || walletFrozen || isTogglingWallet
                        }
                        onChange={(event) =>
                          handleAutoDebit(event.target.checked, live)
                        }
                        aria-label={fill(subsT.walletAutoDebitAria, {
                          family: familyLabel(family),
                        })}
                      />
                      <span className="h-6 w-11 rounded-full bg-gray-300 transition-colors peer-checked:bg-emerald-500 peer-disabled:cursor-not-allowed peer-disabled:opacity-50 dark:bg-neutral-600" />
                      <span className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
                    </span>
                  </label>

                  {isProviderManaged && (
                    <p className="text-xs text-gray-500 dark:text-neutral-400">
                      {subsT.autoDebitDisabledProvider}
                    </p>
                  )}

                  {walletFrozen && (
                    <p className="text-xs text-rose-600 dark:text-rose-400">
                      {subsT.autoDebitDisabledFrozen}
                    </p>
                  )}

                  {insufficientBalance && !walletFrozen && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-800 dark:bg-amber-950/40">
                      <p className="flex items-center gap-1.5 font-semibold text-amber-900 dark:text-amber-100">
                        <AlertTriangle className="w-4 h-4" />
                        {subsT.insufficientBalanceTitle}
                      </p>
                      <p className="mt-1 text-amber-800 dark:text-amber-200">
                        {fill(subsT.insufficientBalanceDesc, {
                          balance: formatCurrency(walletTotal, language),
                          price: formatCurrency(renewalPrice, language),
                        })}
                      </p>
                      <button
                        type="button"
                        onClick={() => navigate("/billing?tab=wallet")}
                        className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-amber-700 px-3 text-sm font-semibold text-white transition-colors hover:bg-amber-800"
                      >
                        <Wallet className="w-4 h-4" />
                        {subsT.topUpWallet}
                      </button>
                    </div>
                  )}

                  {walletFrozen && (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm dark:border-rose-800 dark:bg-rose-950/40">
                      <p className="flex items-center gap-1.5 font-semibold text-rose-900 dark:text-rose-100">
                        <AlertTriangle className="w-4 h-4" />
                        {subsT.walletFrozenTitle}
                      </p>
                      <p className="mt-1 text-rose-800 dark:text-rose-200">
                        {subsT.walletFrozenDesc}
                      </p>
                    </div>
                  )}

                  {(autoDebitError || isToggleError) &&
                    activeMutation?.type === "autoDebit" &&
                    activeMutation?.subscriptionId ===
                      live.subscriptionId && (
                      <p
                        data-testid="auto-debit-error"
                        className="text-xs text-rose-600 dark:text-rose-400"
                      >
                        {autoDebitError || subsT.autoDebitUpdateError}
                      </p>
                    )}
                </div>
              )}

              <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
                {isFree ? (
                  <button
                    type="button"
                    onClick={() => navigate("/pricing")}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-cath-red-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-cath-red-800"
                  >
                    <Sparkles className="w-4 h-4" />
                    {subsT.subscribeOrCompare}
                  </button>
                ) : (
                  <>
                    {upgradePlan && (
                      <button
                        type="button"
                        onClick={() =>
                          setUpgradeTarget({
                            subscriptionId: live.subscriptionId,
                            targetPlanId: upgradePlan.planId,
                            targetPlan: upgradePlan,
                          })
                        }
                        title={fill(subsT.upgradeTo, {
                          plan: upgradePlan.displayName,
                        })}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-cath-red-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-cath-red-800"
                      >
                        <Sparkles className="w-4 h-4" />
                        {subsT.upgrade}
                      </button>
                    )}

                    {cancelScheduled ? (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveMutation({
                            type: "resume",
                            subscriptionId: live.subscriptionId,
                          })
                          resumeSubscription(live.subscriptionId)
                        }}
                        disabled={isResuming}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-60 dark:border-neutral-600 dark:bg-transparent dark:text-neutral-200 dark:hover:bg-neutral-800"
                      >
                        {isResuming ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <RefreshCw className="w-4 h-4" />
                        )}
                        {subsT.resumeSubscription}
                      </button>
                    ) : (
                      live.status === "Active" && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveMutation({
                              type: "cancel",
                              subscriptionId: live.subscriptionId,
                            })
                            cancelSubscription(live.subscriptionId)
                          }}
                          disabled={isCanceling}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-60 dark:border-neutral-600 dark:bg-transparent dark:text-neutral-200 dark:hover:bg-neutral-800"
                        >
                          {isCanceling ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <XCircle className="w-4 h-4" />
                          )}
                          {subsT.cancelAtPeriodEnd}
                        </button>
                      )
                    )}
                  </>
                )}
              </div>

              {isCancelError &&
                !cancelScheduled &&
                activeMutation?.type === "cancel" &&
                activeMutation?.subscriptionId === live.subscriptionId && (
                  <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">
                    {subsT.cancelError}
                  </p>
                )}

              {isResumeError &&
                cancelScheduled &&
                activeMutation?.type === "resume" &&
                activeMutation?.subscriptionId === live.subscriptionId && (
                  <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">
                    {subsT.resumeError}
                  </p>
                )}
            </article>
          )
        })}
      </div>

      <SubscriptionUpgradeProrationModal
        open={Boolean(upgradeTarget)}
        onClose={() => setUpgradeTarget(null)}
        subscriptionId={upgradeTarget?.subscriptionId}
        targetPlanId={upgradeTarget?.targetPlanId}
        targetPlan={upgradeTarget?.targetPlan}
      />
    </section>
  )
}

export default PlanFamilyCardsGrid
