import React, { useMemo, useState } from "react"
import {
  AlertCircle,
  BadgePercent,
  CheckCircle2,
  Coins,
  Gift,
  Loader2,
  Lock,
  RefreshCw,
  Wallet,
} from "lucide-react"
import { toast } from "react-hot-toast"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  useCreateBillingCheckoutMutation,
  useGetLearnerWalletQuery,
} from "@/store/api/paymentsApi"
import PayOSQrCheckoutPanel from "./PayOSQrCheckoutPanel"
import PaymentMethodSelector from "../checkout/components/PaymentMethodSelector"
import { getSafeProviderCheckoutUrl } from "../utils/safeBillingUrl"

const TOP_UP_PRESETS = [100000, 200000, 500000, 1000000]

// Ticket #25: WalletTopUp stays VND-only — PayPal (and its USD/JPY
// presentment currency) is deliberately not offered here.
const WALLET_TOP_UP_PROVIDERS = ["PayOS", "MoMo"]

// Mirrors BillingCheckoutService.MinimumWalletTopUpVnd (10,000 VND).
const MIN_TOP_UP_VND = 10000

const formatVnd = (value, language) => {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return "—"
  return `${amount.toLocaleString(language === "vi" ? "vi-VN" : "en-US")}₫`
}

const formatDateTime = (value, language) => {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleString(language === "vi" ? "vi-VN" : "en-US")
}

const sortLotsByExpiry = (lots) =>
  [...lots]
    .filter((lot) => Number(lot.remainingAmountVnd ?? lot.remainingVnd ?? 0) > 0)
    .sort((a, b) => {
      const left = Date.parse(a.expiresAtUtc || 0) || 0
      const right = Date.parse(b.expiresAtUtc || 0) || 0
      return left - right
    })

const WalletTab = () => {
  const { t, language } = useLanguage()
  const wt = t.billing?.wallet || {}

  const {
    data: walletResponse,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useGetLearnerWalletQuery()

  const wallet = walletResponse?.data || walletResponse || {}
  const paidBalanceVnd = Number(wallet.paidBalanceVnd ?? 0)
  const promoBalanceVnd = Number(wallet.promoBalanceVnd ?? 0)
  const reservedBalanceVnd = Number(wallet.reservedBalanceVnd ?? 0)
  const isFrozen = Boolean(wallet.isFrozen)

  const activeLots = useMemo(
    () => sortLotsByExpiry(Array.isArray(wallet.activeLots) ? wallet.activeLots : []),
    [wallet.activeLots],
  )
  const ledgerEntries = Array.isArray(wallet.recentLedgerEntries)
    ? wallet.recentLedgerEntries
    : Array.isArray(wallet.recentLedger)
      ? wallet.recentLedger
      : []

  const [amountInput, setAmountInput] = useState(String(TOP_UP_PRESETS[1]))
  const [selectedProvider, setSelectedProvider] = useState("PayOS")
  const [checkoutOrder, setCheckoutOrder] = useState(null)
  const [createBillingCheckout, { isLoading: isCreating }] =
    useCreateBillingCheckoutMutation()

  const handleSelectPreset = (value) => setAmountInput(String(value))

  const handleProviderChange = (providerId) => {
    const match =
      WALLET_TOP_UP_PROVIDERS.find(
        (provider) => provider.toLowerCase() === String(providerId).toLowerCase(),
      ) || WALLET_TOP_UP_PROVIDERS[0]
    setSelectedProvider(match)
  }

  const handleTopUp = async () => {
    const amountVnd = Number(String(amountInput).replace(/[^\d]/g, ""))
    if (!Number.isSafeInteger(amountVnd) || amountVnd <= 0) {
      toast.error(wt.invalidAmount || "Vui lòng nhập số tiền hợp lệ.")
      return
    }
    if (amountVnd < MIN_TOP_UP_VND) {
      toast.error(
        (wt.minimumAmount || "Số tiền nạp tối thiểu là {{amount}}.").replace(
          "{{amount}}",
          formatVnd(MIN_TOP_UP_VND, language),
        ),
      )
      return
    }
    try {
      // WalletTopUp is strictly 1:1 VND: split-tender and voucher campaigns are
      // rejected server-side, so never send them from the client either.
      const rawResult = await createBillingCheckout({
        productType: "WalletTopUp",
        amountVnd,
        useWallet: false,
        provider: selectedProvider,
        preferredCurrency: "VND",
      }).unwrap()

      const result =
        rawResult &&
        typeof rawResult === "object" &&
        !Array.isArray(rawResult) &&
        Object.prototype.hasOwnProperty.call(rawResult, "data")
          ? rawResult.data
          : rawResult

      const orderProvider =
        typeof result?.provider === "string" ? result.provider.trim() : ""
      const hasQrPayload =
        typeof result?.qrPayload === "string" && result.qrPayload.trim().length > 0

      // MoMo (or any external redirect without a QR payload) leaves the app
      // through its own allowlisted gateway host; PayOS keeps the inline QR.
      if (
        orderProvider.toLowerCase() === "momo" ||
        (result?.checkoutUrl && !hasQrPayload)
      ) {
        const safeUrl = getSafeProviderCheckoutUrl(
          result?.checkoutUrl,
          orderProvider || "PayOS",
          { allowSandbox: import.meta.env.DEV },
        )
        if (!safeUrl) {
          toast.error(
            t.billing?.checkout?.invalidPaymentUrl ||
              wt.invalidPaymentUrl ||
              "Liên kết thanh toán không hợp lệ. Vui lòng thử lại.",
          )
          return
        }
        window.location.assign(safeUrl)
        return
      }

      setCheckoutOrder(result)
    } catch (error) {
      const message =
        error?.data?.message ||
        error?.data?.data?.message ||
        wt.topUpError ||
        "Không thể tạo đơn nạp ví. Vui lòng thử lại."
      toast.error(message)
    }
  }

  const handlePaid = () => {
    setCheckoutOrder((current) =>
      current ? { ...current, status: "Paid", fulfillmentStatus: "Fulfilled" } : current,
    )
    refetch()
  }

  const handleExpired = () => {
    setCheckoutOrder((current) => (current ? { ...current, status: "Expired" } : current))
  }

  if (isLoading) {
    return (
      <div
        className="flex items-center justify-center gap-2 rounded-xl border border-[#DEE0E5] bg-white p-8 text-sm text-[#6E788C] dark:border-[#3F3F3F] dark:bg-[#1A1A1A] dark:text-neutral-400"
        role="status"
        aria-live="polite"
      >
        <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
        {wt.loading || "Đang tải số dư ví..."}
      </div>
    )
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="flex flex-col items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
      >
        <span className="flex items-center gap-2 font-semibold">
          <AlertCircle aria-hidden="true" className="h-4 w-4" />
          {wt.errorTitle || "Không thể tải ví tín dụng"}
        </span>
        <p>{wt.errorDesc || "Đã xảy ra lỗi khi tải dữ liệu ví. Vui lòng thử lại."}</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#990011] px-4 text-xs font-bold text-white transition-colors hover:bg-[#b20a1c] dark:bg-[#FF6B6B] dark:text-[#1A1A1A]"
        >
          <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
          {wt.retry || "Thử lại"}
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {isFrozen && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-900/60 dark:bg-rose-950/30"
        >
          <p className="flex items-center gap-2 text-sm font-bold text-rose-700 dark:text-rose-300">
            <Lock aria-hidden="true" className="h-4 w-4" />
            {wt.frozenTitle || "Ví tín dụng đang bị tạm khóa"}
          </p>
          <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">
            {wt.frozenDesc ||
              "Bạn chưa thể sử dụng số dư ví cho đến khi bộ phận hỗ trợ mở khóa."}{" "}
            <span className="font-mono">WALLET_FROZEN</span>
          </p>
        </div>
      )}

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <article className="rounded-xl border border-[#DEE0E5] bg-white p-4 shadow-2xs dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#14171F] dark:text-white">
            <Wallet aria-hidden="true" className="h-4 w-4 text-[#72000D] dark:text-red-400" />
            {wt.paidTitle || "Tín dụng trả trước"}
          </h2>
          <p
            data-testid="wallet-paid-balance"
            className="mt-2 text-2xl font-extrabold tabular-nums text-[#14171F] dark:text-white"
          >
            {formatVnd(paidBalanceVnd, language)}
          </p>
          <p className="mt-1 text-xs text-[#6E788C] dark:text-neutral-400">
            {wt.paidDesc || "Số dư trả trước không hết hạn."}
          </p>
        </article>

        <article className="rounded-xl border border-[#DEE0E5] bg-white p-4 shadow-2xs dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#14171F] dark:text-white">
            <Gift aria-hidden="true" className="h-4 w-4 text-[#72000D] dark:text-red-400" />
            {wt.promoTitle || "Tín dụng khuyến mãi"}
          </h2>
          <p
            data-testid="wallet-promo-balance"
            className="mt-2 text-2xl font-extrabold tabular-nums text-[#14171F] dark:text-white"
          >
            {formatVnd(promoBalanceVnd, language)}
          </p>
          <p className="mt-1 text-xs text-[#6E788C] dark:text-neutral-400">
            {wt.promoDesc || "Số dư khuyến mãi dùng theo thứ tự hết hạn sớm nhất."}
          </p>
        </article>

        <article className="rounded-xl border border-[#DEE0E5] bg-white p-4 shadow-2xs dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#14171F] dark:text-white">
            <Lock aria-hidden="true" className="h-4 w-4 text-[#72000D] dark:text-red-400" />
            {wt.reservedTitle || "Đang tạm giữ"}
          </h2>
          <p
            data-testid="wallet-reserved-balance"
            className="mt-2 text-2xl font-extrabold tabular-nums text-[#14171F] dark:text-white"
          >
            {formatVnd(reservedBalanceVnd, language)}
          </p>
          <p className="mt-1 text-xs text-[#6E788C] dark:text-neutral-400">
            {wt.reservedDesc || "Số dư đang tạm giữ cho đơn thanh toán chờ xử lý."}
          </p>
        </article>
      </section>

      <section className="rounded-xl border border-[#DEE0E5] bg-white p-4 shadow-2xs dark:border-[#3F3F3F] dark:bg-[#1A1A1A] sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-bold text-[#14171F] dark:text-white">
            <BadgePercent aria-hidden="true" className="h-4 w-4 text-[#72000D] dark:text-red-400" />
            {wt.lotsTitle || "Các lô khuyến mãi đang hoạt động"}
          </h2>
          {isFetching && (
            <span className="inline-flex items-center gap-1 text-xs text-[#6E788C] dark:text-neutral-400">
              <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
              {wt.loading || "Đang tải..."}
            </span>
          )}
        </div>

        {activeLots.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[#DEE0E5] px-4 py-6 text-center text-xs text-[#6E788C] dark:border-[#3F3F3F] dark:text-neutral-400">
            {wt.lotsEmpty || "Bạn chưa có lô khuyến mãi nào đang hoạt động."}
          </p>
        ) : (
          <ul className="space-y-2" data-testid="wallet-promo-lots">
            {activeLots.map((lot, index) => (
              <li
                key={lot.id ?? `${lot.expiresAtUtc}-${index}`}
                className="flex flex-col gap-1 rounded-lg border border-[#DEE0E5] p-3 text-xs dark:border-[#3F3F3F] sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-[#14171F] dark:text-white">
                    {lot.campaignCode || lot.grantSource || lot.source || wt.promoTitle || "Promo"}
                  </span>
                  <span className="text-[#6E788C] dark:text-neutral-400">
                    {wt.lotExpires || "Hết hạn"}: {formatDateTime(lot.expiresAtUtc, language)}
                  </span>
                </span>
                <span className="shrink-0 font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formatVnd(
                    lot.remainingAmountVnd ?? lot.remainingVnd ?? 0,
                    language,
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-[#DEE0E5] bg-white p-4 shadow-2xs dark:border-[#3F3F3F] dark:bg-[#1A1A1A] sm:p-5">
        <h2 className="flex items-center gap-2 text-base font-bold text-[#14171F] dark:text-white">
          <Coins aria-hidden="true" className="h-4 w-4 text-[#72000D] dark:text-red-400" />
          {wt.topUpTitle || "Nạp ví tín dụng"}
        </h2>
        <p className="mt-1 text-sm text-[#6E788C] dark:text-neutral-400">
          {wt.topUpDesc || "Nạp tiền vào ví để thanh toán nhanh hơn ở các bước tiếp theo."}
        </p>
        <p className="mt-2 inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
          {wt.oneToOne || "Tỷ lệ 1:1 — 1.000₫ nạp = 1.000₫ tín dụng"}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {TOP_UP_PRESETS.map((preset) => {
            const isActive = Number(amountInput) === preset
            return (
              <button
                key={preset}
                type="button"
                onClick={() => handleSelectPreset(preset)}
                aria-pressed={isActive}
                className={`min-h-[44px] rounded-xl border px-3 text-sm font-bold tabular-nums transition-colors ${
                  isActive
                    ? "border-[#990011] bg-[#990011] text-white dark:border-[#FF6B6B] dark:bg-[#FF6B6B] dark:text-[#1A1A1A]"
                    : "border-[#DEE0E5] text-[#14171F] hover:bg-[#F7F7F8] dark:border-[#3F3F3F] dark:text-white dark:hover:bg-[#2A2A2A]"
                }`}
              >
                {formatVnd(preset, language)}
              </button>
            )
          })}
        </div>

        <div className="mt-3">
          <label
            htmlFor="wallet-topup-custom"
            className="block text-xs font-semibold text-[#6E788C] dark:text-neutral-400"
          >
            {wt.customLabel || "Số tiền khác (VND)"}
          </label>
          <input
            id="wallet-topup-custom"
            type="number"
            inputMode="numeric"
            min={MIN_TOP_UP_VND}
            step="1"
            value={amountInput}
            onChange={(event) => setAmountInput(event.target.value)}
            placeholder={wt.customPlaceholder || "Nhập số tiền nguyên"}
            className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DEE0E5] bg-white px-4 text-sm font-medium text-[#14171F] focus:border-[#990011] focus:outline-none focus:ring-2 focus:ring-[#990011]/20 dark:border-[#3F3F3F] dark:bg-[#242424] dark:text-white"
          />
        </div>

        <fieldset className="mt-3 space-y-2 rounded-xl bg-[#F5F5F7] p-3 dark:bg-[#242424]">
          <legend className="sr-only">{wt.topUpRestrictions || "Giới hạn nạp ví"}</legend>
          <label className="flex items-start gap-2 text-xs text-[#6E788C] dark:text-neutral-400">
            <input
              type="checkbox"
              checked={false}
              disabled
              readOnly
              aria-label={wt.splitTenderLabel || "Dùng số dư ví cho đơn nạp ví"}
              className="mt-0.5 h-4 w-4 shrink-0"
            />
            <span>
              {wt.splitTenderLabel || "Dùng số dư ví cho đơn nạp ví"}:{" "}
              {wt.splitTenderDisabled || "không áp dụng cho WalletTopUp"}
            </span>
          </label>
          <label className="flex items-start gap-2 text-xs text-[#6E788C] dark:text-neutral-400">
            <input
              type="checkbox"
              checked={false}
              disabled
              readOnly
              aria-label={wt.voucherLabel || "Áp dụng voucher khuyến mãi"}
              className="mt-0.5 h-4 w-4 shrink-0"
            />
            <span>
              {wt.voucherLabel || "Áp dụng voucher khuyến mãi"}:{" "}
              {wt.voucherDisabled || "không áp dụng cho nạp ví"}
            </span>
          </label>
        </fieldset>

        <div className="mt-4">
          <PaymentMethodSelector
            t={t}
            selectedMethod={selectedProvider}
            onMethodChange={handleProviderChange}
            allowedProviders={WALLET_TOP_UP_PROVIDERS}
            selectedCurrency="VND"
            fxRates={[]}
            amountVnd={Number(String(amountInput).replace(/[^\d]/g, "")) || 0}
            language={language}
            compact
          />
        </div>

        <button
          type="button"
          onClick={handleTopUp}
          disabled={isCreating || isFrozen}
          className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#990011] px-4 text-sm font-bold text-white transition-colors hover:bg-[#b20a1c] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#FF6B6B] dark:text-[#1A1A1A] dark:hover:bg-[#ff8585] sm:w-auto"
        >
          {isCreating ? (
            <>
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
              {wt.processing || "Đang tạo đơn..."}
            </>
          ) : (
            <>
              <Coins aria-hidden="true" className="h-4 w-4" />
              {(wt.submitTopUpProvider || wt.submitTopUp || "Nạp ví bằng {{provider}}").replace(
                "{{provider}}",
                selectedProvider,
              )}
            </>
          )}
        </button>

        {checkoutOrder && (
          <div className="mt-4">
            <PayOSQrCheckoutPanel
              order={checkoutOrder}
              onPaid={handlePaid}
              onExpired={handleExpired}
            />
          </div>
        )}
      </section>

      <section
        aria-labelledby="wallet-disclosure-title"
        className="rounded-xl border border-[#DEE0E5] bg-[#F5F5F7] p-4 dark:border-[#3F3F3F] dark:bg-[#242424] sm:p-5"
      >
        <h2
          id="wallet-disclosure-title"
          className="flex items-center gap-2 text-sm font-bold text-[#14171F] dark:text-white"
        >
          <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          {wt.disclosureTitle || "Lưu ý pháp lý về ví tín dụng"}
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#6E788C] dark:text-neutral-400">
          <li>{wt.disclosureVnd || "Ví chỉ hoạt động bằng VND."}</li>
          <li>
            {wt.disclosureNoWithdraw ||
              "Tín dụng trong ví là ví đóng (closed-loop), không thể rút tiền mặt hoặc chuyển ngang P2P."}
          </li>
          <li>
            {wt.disclosureNoInterest ||
              "Tín dụng khuyến mãi/hoàn tiền không sinh lãi và chỉ dùng để thanh toán dịch vụ CatSpeak."}
          </li>
          <li>
            {wt.disclosureLegal ||
              "Tuân thủ Nghị định 52/2024/NĐ-CP và Thông tư 40/2024/TT-NHNN về dịch vụ trung gian thanh toán."}
          </li>
        </ul>
      </section>

      <section className="rounded-xl border border-[#DEE0E5] bg-white p-4 shadow-2xs dark:border-[#3F3F3F] dark:bg-[#1A1A1A] sm:p-5">
        <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-[#14171F] dark:text-white">
          <Coins aria-hidden="true" className="h-4 w-4 text-[#72000D] dark:text-red-400" />
          {wt.ledgerTitle || "Biến động số dư gần đây"}
        </h2>

        {ledgerEntries.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[#DEE0E5] px-4 py-6 text-center text-xs text-[#6E788C] dark:border-[#3F3F3F] dark:text-neutral-400">
            {wt.ledgerEmpty || "Chưa có biến động số dư nào."}
          </p>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DEE0E5] text-xs uppercase tracking-wide text-[#6E788C] dark:border-[#3F3F3F] dark:text-neutral-400">
                    <th scope="col" className="px-2 py-2 font-semibold">
                      {wt.columns?.date || "Thời gian"}
                    </th>
                    <th scope="col" className="px-2 py-2 font-semibold">
                      {wt.columns?.type || "Loại giao dịch"}
                    </th>
                    <th scope="col" className="px-2 py-2 text-right font-semibold">
                      {wt.columns?.amount || "Số tiền"}
                    </th>
                    <th scope="col" className="px-2 py-2 text-right font-semibold">
                      {wt.columns?.balance || "Số dư sau"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {ledgerEntries.map((entry, index) => {
                    const amount = Number(entry.amountVnd ?? 0)
                    const isCredit = String(entry.direction || "").toLowerCase() === "credit"
                    return (
                      <tr
                        key={entry.entryId ?? entry.id ?? index}
                        className="border-b border-[#DEE0E5]/60 last:border-0 dark:border-[#2E2E2E]"
                      >
                        <td className="px-2 py-3 text-xs text-[#6E788C] dark:text-neutral-400">
                          {formatDateTime(entry.postedAtUtc || entry.createdAt, language)}
                        </td>
                        <td className="px-2 py-3 text-xs text-[#14171F] dark:text-neutral-200">
                          {entry.description || entry.eventType || entry.entryType || "—"}
                        </td>
                        <td
                          className={`px-2 py-3 text-right text-xs font-bold tabular-nums ${
                            isCredit
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-rose-700 dark:text-rose-400"
                          }`}
                        >
                          {isCredit ? "+" : "-"}
                          {formatVnd(amount, language)}
                        </td>
                        <td className="px-2 py-3 text-right text-xs tabular-nums text-[#6E788C] dark:text-neutral-400">
                          {formatVnd(entry.balanceAfterVnd, language)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="space-y-2 md:hidden">
              {ledgerEntries.map((entry, index) => {
                const amount = Number(entry.amountVnd ?? 0)
                const isCredit = String(entry.direction || "").toLowerCase() === "credit"
                return (
                  <article
                    key={entry.entryId ?? entry.id ?? index}
                    className="rounded-lg border border-[#DEE0E5] p-3 text-xs dark:border-[#3F3F3F]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="min-w-0 font-semibold text-[#14171F] dark:text-white">
                        {entry.description || entry.eventType || entry.entryType || "—"}
                      </span>
                      <span
                        className={`shrink-0 font-bold tabular-nums ${
                          isCredit
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-rose-700 dark:text-rose-400"
                        }`}
                      >
                        {isCredit ? "+" : "-"}
                        {formatVnd(amount, language)}
                      </span>
                    </div>
                    <p className="mt-1 text-[#6E788C] dark:text-neutral-400">
                      {formatDateTime(entry.postedAtUtc || entry.createdAt, language)}
                      {" · "}
                      {wt.columns?.balance || "Số dư sau"}:{" "}
                      {formatVnd(entry.balanceAfterVnd, language)}
                    </p>
                  </article>
                )
              })}
            </div>
          </>
        )}
      </section>
    </div>
  )
}

export default WalletTab
