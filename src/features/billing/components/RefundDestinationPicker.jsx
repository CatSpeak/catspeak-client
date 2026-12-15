import React, { useMemo, useState } from "react"
import { Landmark, Loader2, Search } from "lucide-react"
import BankLogo from "@/features/bank-accounts/components/BankLogo"
import { useGetBanksQuery } from "@/features/bank-accounts/api/instructorBankAccountsApi"
import WalletFrozenBanner from "./WalletFrozenBanner"
import { isWalletFrozenError } from "../utils/billingErrorCodes"
import {
  REFUND_DESTINATION,
  isValidNapasAccountNumber,
  normalizeBankHolderName,
  useConvertBillingRefundToWalletMutation,
  useResubmitBillingRefundBankDetailsMutation,
  useSelectBillingRefundDestinationMutation,
} from "../api/billingRefundsApi"

const BUTTON_PRIMARY =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-cath-red-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-cath-red-800 disabled:cursor-not-allowed disabled:opacity-60"
const BUTTON_SECONDARY =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 dark:border-neutral-600 dark:bg-transparent dark:text-neutral-200 dark:hover:bg-neutral-800"
const INPUT_CLASS =
  "min-h-[44px] w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-cath-red-700 dark:border-neutral-600 dark:bg-neutral-900 dark:text-white"

/**
 * Ticket #27D part 2: inline destination picker shown while a refund is
 * `AwaitingDestinationChoice`. One-click Paid Credit, or a searchable NAPAS
 * bank catalog with double-entry account validation.
 */
export default function RefundDestinationPicker({
  refundId,
  dt,
  mt,
  errorCodes,
  onDone,
  mode = "destination",
}) {
  const isCorrection = mode === "correction"
  const [selectDestination, selectState] =
    useSelectBillingRefundDestinationMutation()
  const [convertToWallet, convertState] =
    useConvertBillingRefundToWalletMutation()
  const [resubmitBankDetails, resubmitState] =
    useResubmitBillingRefundBankDetailsMutation()
  const [bankOpen, setBankOpen] = useState(isCorrection)
  const [bankSearch, setBankSearch] = useState("")
  const [bankBin, setBankBin] = useState("")
  const [accountNumber, setAccountNumber] = useState("")
  const [confirmAccountNumber, setConfirmAccountNumber] = useState("")
  const [accountHolderName, setAccountHolderName] = useState("")
  const [formError, setFormError] = useState("")
  const [walletFrozenError, setWalletFrozenError] = useState(false)

  const { data: banksData } = useGetBanksQuery(
    { search: bankSearch, payoutOnly: true },
    { skip: !bankOpen },
  )
  const banks = useMemo(
    () => (Array.isArray(banksData) ? banksData : []),
    [banksData],
  )
  const normalizedHolder = normalizeBankHolderName(accountHolderName)

  const resolveError = (err, fallback) => {
    const code = err?.data?.errorCode || err?.data?.code
    return (code && errorCodes?.[code]) || fallback
  }

  const handleInstantCredit = async () => {
    setFormError("")
    setWalletFrozenError(false)
    try {
      if (isCorrection) {
        await convertToWallet({ refundId }).unwrap()
        onDone(dt.convertedSuccess || dt.destinationSuccess || "")
      } else {
        await selectDestination({
          refundId,
          destinationType: REFUND_DESTINATION.WalletPaidCredit,
        }).unwrap()
        onDone(dt.destinationSuccess || "")
      }
    } catch (err) {
      if (isWalletFrozenError(err)) setWalletFrozenError(true)
      setFormError(resolveError(err, mt.submitError || ""))
    }
  }

  const handleBankSubmit = async (event) => {
    event.preventDefault()
    if (!bankBin) return setFormError(mt.bankRequired || "")
    if (!isValidNapasAccountNumber(accountNumber)) {
      return setFormError(mt.accountInvalid || "")
    }
    if (accountNumber !== confirmAccountNumber) {
      return setFormError(mt.accountMismatch || "")
    }
    if (normalizedHolder.length < 2 || normalizedHolder.length > 70) {
      return setFormError(mt.holderInvalid || "")
    }
    setFormError("")
    setWalletFrozenError(false)
    try {
      const payload = {
        refundId,
        bankBin,
        accountNumber,
        confirmAccountNumber,
        accountHolderName: normalizedHolder,
      }
      if (isCorrection) {
        await resubmitBankDetails(payload).unwrap()
        onDone(dt.correctionSubmitSuccess || dt.destinationSuccess || "")
      } else {
        await selectDestination({
          ...payload,
          destinationType: REFUND_DESTINATION.PayOsBankTransfer,
        }).unwrap()
        onDone(dt.destinationSuccess || "")
      }
    } catch (err) {
      if (isWalletFrozenError(err)) setWalletFrozenError(true)
      setFormError(resolveError(err, mt.submitError || ""))
    }
  }

  const isBusy =
    selectState.isLoading || convertState.isLoading || resubmitState.isLoading
  const shellTone = isCorrection
    ? "border-rose-200 bg-rose-50 dark:border-rose-900/60 dark:bg-rose-950/30"
    : "border-amber-200 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30"
  const bannerTone = isCorrection
    ? "text-rose-900 dark:text-rose-200"
    : "text-amber-900 dark:text-amber-200"
  const formTone = isCorrection
    ? "border-rose-200 dark:border-rose-900/60"
    : "border-amber-200 dark:border-amber-900/60"
  const instantTestId = isCorrection
    ? "refund-convert-to-paid-credit"
    : "refund-instant-paid-credit"
  const instantLabel = isCorrection
    ? dt.convertToPaidCredit || dt.receiveInstantPaidCredit
    : dt.receiveInstantPaidCredit

  return (
    <section
      data-testid={isCorrection ? "refund-bank-correction-picker" : "refund-awaiting-choice"}
      role={isCorrection ? "alert" : undefined}
      className={`space-y-3 rounded-xl border p-4 ${shellTone}`}
    >
      <div className="space-y-1">
        <p className={`text-sm font-semibold ${bannerTone}`}>
          {isCorrection
            ? dt.correctionBanner || ""
            : dt.awaitingChoiceBanner || ""}
        </p>
        {isCorrection && dt.needsBankCorrectionAccessNote && (
          <p className={`text-xs ${bannerTone}`}>
            {dt.needsBankCorrectionAccessNote}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          data-testid={instantTestId}
          onClick={handleInstantCredit}
          disabled={isBusy}
          className={`${BUTTON_PRIMARY} w-full`}
        >
          {isBusy && <Loader2 className="h-4 w-4 animate-spin" />}
          {instantLabel || ""}
        </button>
        <button
          type="button"
          data-testid="refund-toggle-bank"
          onClick={() => {
            setFormError("")
            setBankOpen((open) => !open)
          }}
          aria-expanded={bankOpen}
          className={`${BUTTON_SECONDARY} w-full`}
        >
          <Landmark className="h-4 w-4 shrink-0" />
          {dt.chooseBankTransfer || ""}
        </button>
      </div>

      {bankOpen && (
        <form
          onSubmit={handleBankSubmit}
          className={`space-y-3 rounded-xl border bg-white p-3 dark:bg-neutral-900/60 ${formTone}`}
        >
          <label className="block space-y-1">
            <span className="text-sm font-medium text-gray-700 dark:text-neutral-200">
              {mt.bankSearchLabel || ""}
            </span>
            <span className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 dark:border-neutral-600 dark:bg-neutral-900">
              <Search className="h-4 w-4 text-gray-400" />
              <input
                type="search"
                data-testid="refund-drawer-bank-search"
                className="min-h-[44px] w-full bg-transparent text-sm text-gray-900 outline-none dark:text-white"
                placeholder={mt.bankSearchPlaceholder || ""}
                value={bankSearch}
                onChange={(event) => setBankSearch(event.target.value)}
              />
            </span>
          </label>

          <div className="max-h-44 overflow-y-auto">
            <ul className="space-y-1">
              {banks.map((entry) => {
                const bin = String(entry.bankBin || entry.bin || "")
                const name = entry.shortName || entry.name || bin
                return (
                  <li key={bin || name}>
                    <button
                      type="button"
                      data-testid={`refund-drawer-bank-${bin}`}
                      aria-pressed={bankBin === bin}
                      onClick={() => {
                        setFormError("")
                        setBankBin(bin)
                      }}
                      className={`flex min-h-[44px] w-full items-center gap-2 rounded-lg border px-2 text-left text-sm ${
                        bankBin === bin
                          ? "border-cath-red-700 bg-rose-50 dark:border-red-500 dark:bg-red-950/20"
                          : "border-transparent hover:bg-gray-50 dark:hover:bg-neutral-800"
                      }`}
                    >
                      <BankLogo
                        logoKey={entry.logoKey}
                        logo={entry.logo}
                        name={name}
                        size={24}
                      />
                      <span className="truncate text-gray-900 dark:text-white">
                        {name}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>

          {[
            {
              id: "refund-drawer-account",
              label: mt.accountNumber,
              placeholder: mt.accountNumberPlaceholder,
              value: accountNumber,
              apply: setAccountNumber,
            },
            {
              id: "refund-drawer-confirm",
              label: mt.confirmAccountNumber,
              placeholder: mt.confirmAccountNumberPlaceholder,
              value: confirmAccountNumber,
              apply: setConfirmAccountNumber,
            },
          ].map((field) => (
            <label key={field.id} className="block space-y-1">
              <span className="text-sm font-medium text-gray-700 dark:text-neutral-200">
                {field.label || ""}
              </span>
              <input
                type="text"
                inputMode="numeric"
                data-testid={field.id}
                className={INPUT_CLASS}
                placeholder={field.placeholder || ""}
                value={field.value}
                onChange={(event) => field.apply(event.target.value)}
              />
            </label>
          ))}

          <label className="block space-y-1">
            <span className="text-sm font-medium text-gray-700 dark:text-neutral-200">
              {mt.accountHolderName || ""}
            </span>
            <input
              type="text"
              data-testid="refund-drawer-holder"
              className={`${INPUT_CLASS} uppercase`}
              placeholder={mt.accountHolderPlaceholder || ""}
              value={accountHolderName}
              onChange={(event) => setAccountHolderName(event.target.value)}
            />
            {normalizedHolder && (
              <span
                data-testid="refund-drawer-holder-preview"
                className="block text-xs font-semibold tabular-nums text-gray-700 dark:text-neutral-200"
              >
                {normalizedHolder}
              </span>
            )}
          </label>

          <button
            type="submit"
            data-testid="refund-drawer-bank-submit"
            disabled={isBusy}
            className={BUTTON_PRIMARY}
          >
            {isBusy && <Loader2 className="h-4 w-4 animate-spin" />}
            {mt.submit || ""}
          </button>
        </form>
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
    </section>
  )
}
