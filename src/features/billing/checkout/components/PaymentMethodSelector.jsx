import React from "react"
import { Clock, CreditCard } from "lucide-react"
import payosLogo from "@/shared/assets/icons/logo/payos-logo.svg"
import momoLogo from "@/shared/assets/icons/logo/momo-logo.svg"
import stripeLogo from "@/shared/assets/icons/logo/stripe-logo.svg"
import {
  formatPresentmentAmount,
  getDefaultCurrencyForProvider,
} from "../../utils/fxFormatting"

const DEFAULT_ALLOWED_PROVIDERS = ["PayOS", "MoMo", "PayPal", "Stripe"]

const PROVIDER_IDS = {
  PayOS: "payos",
  MoMo: "momo",
  PayPal: "paypal",
  Stripe: "stripe",
}

const PROVIDER_LOGOS = {
  PayOS: payosLogo,
  MoMo: momoLogo,
  Stripe: stripeLogo,
}

const PROVIDER_COPY_KEYS = {
  PayOS: { sub: "payosSub", currency: "payosCurrency" },
  MoMo: { sub: "momoSub", currency: "momoCurrency", window: "momoWindow" },
  PayPal: { sub: "paypalSub", currency: "paypalCurrency", window: "paypalWindow" },
  Stripe: { sub: "stripeSub" },
}

const FALLBACK_SUB = {
  PayOS: "Chuyển khoản ngân hàng / QR Code",
  MoMo: "Thanh toán bằng ví điện tử MoMo",
  PayPal: "Thẻ quốc tế & PayPal",
  Stripe: "Thẻ tín dụng / Thẻ ghi nợ",
}

const normalizeProvider = (value) => {
  if (typeof value !== "string") return null
  const candidate = value.trim().toLowerCase()
  return (
    DEFAULT_ALLOWED_PROVIDERS.find(
      (provider) =>
        PROVIDER_IDS[provider] === candidate ||
        provider.toLowerCase() === candidate,
    ) || null
  )
}

const resolveAllowedProviders = (allowedProviders) => {
  if (!Array.isArray(allowedProviders)) return DEFAULT_ALLOWED_PROVIDERS
  return DEFAULT_ALLOWED_PROVIDERS.filter((provider) =>
    allowedProviders.includes(provider),
  )
}

const PaymentMethodSelector = ({
  t,
  selectedMethod,
  onMethodChange,
  allowedProviders = DEFAULT_ALLOWED_PROVIDERS,
  selectedCurrency,
  onCurrencyChange,
  fxRates = [],
  amountVnd = 0,
  language = "vi",
  compact = false,
}) => {
  const gatewayT = t?.billing?.gatewaySelector || {}
  const checkoutT = t?.billing?.checkoutModal || {}

  const providers = resolveAllowedProviders(allowedProviders)
  const normalizedSelection = normalizeProvider(selectedMethod)
  const selectedProvider =
    normalizedSelection && providers.includes(normalizedSelection)
      ? normalizedSelection
      : providers[0] || "PayOS"

  const showPaypal = providers.includes("PayPal")
  const isPaypalSelected = selectedProvider === "PayPal"
  // The currency that PayPal would settle in, so staleness also blocks the row
  // before the buyer selects PayPal. While PayOS/MoMo (VND) is selected the
  // parent still supplies `selectedCurrency: "VND"`, which has no FX snapshot,
  // so fall back to PayPal's default currency instead of hiding stale rates.
  const presentmentCurrency =
    isPaypalSelected && selectedCurrency
      ? selectedCurrency
      : getDefaultCurrencyForProvider("PayPal", language)

  const rateList = Array.isArray(fxRates) ? fxRates : []
  const findRate = (code) =>
    rateList.find(
      (rate) =>
        typeof rate?.currency === "string" &&
        rate.currency.trim().toUpperCase() === code,
    )
  // Minor R2: staleness is per presentment currency, not one PayPal-wide flag.
  // A missing snapshot stays "unknown" (no estimate) instead of blocking the
  // gateway on a failed `fx-rates` request.
  const isCurrencyStale = (code) => findRate(code)?.isStale === true
  const isCurrencyFresh = (code) => {
    const entry = findRate(code)
    const rate = Number(entry?.rateToVnd)
    return Boolean(entry) && entry.isStale !== true && Number.isFinite(rate) && rate > 0
  }
  const isUsdStale = isCurrencyStale("USD")
  const isJpyStale = isCurrencyStale("JPY")
  const fxEntry = findRate(presentmentCurrency)
  const rateToVnd = Number(fxEntry?.rateToVnd)
  const hasFxRate = Boolean(fxEntry) && Number.isFinite(rateToVnd) && rateToVnd > 0
  const isFxStale = fxEntry?.isStale === true
  const alternativeCurrency = presentmentCurrency === "JPY" ? "USD" : "JPY"
  // PayPal only locks out when the currency it would settle in is stale *and*
  // the other currency has no usable snapshot; a fresh alternative keeps the
  // row selectable so the buyer can switch away from the stale rate.
  const isPaypalBlocked = isFxStale && !isCurrencyFresh(alternativeCurrency)
  const estimatedAmount = hasFxRate
    ? formatPresentmentAmount(
        amountVnd,
        presentmentCurrency,
        rateToVnd,
        language,
      )
    : null

  const decimalsLabel = presentmentCurrency === "JPY"
    ? gatewayT.paypalJpyDecimals || "JPY · 0 chữ số thập phân"
    : gatewayT.paypalUsdDecimals || "USD · 2 chữ số thập phân"

  const fxSnapshotLabel = (
    gatewayT.fxSnapshotLabel ||
    "Tỷ giá tham khảo ({{source}}): 1 {{currency}} ≈ {{rate}}₫"
  )
    .replace("{{source}}", String(fxEntry?.source || "—"))
    .replace("{{currency}}", presentmentCurrency)
    .replace("{{rate}}", rateToVnd.toLocaleString(language))

  const isProviderDisabled = (provider) =>
    provider === "Stripe" || (provider === "PayPal" && isPaypalBlocked)

  const renderProvider = (provider) => {
    const copyKeys = PROVIDER_COPY_KEYS[provider]
    const isSelected = selectedProvider === provider
    const disabled = isProviderDisabled(provider)
    const label = gatewayT[`${PROVIDER_IDS[provider]}Label`] || provider
    const sub = gatewayT[copyKeys.sub] || checkoutT[copyKeys.sub] || FALLBACK_SUB[provider]
    const currencyChip = copyKeys.currency
      ? gatewayT[copyKeys.currency]
      : null
    const windowLabel = copyKeys.window ? gatewayT[copyKeys.window] : null

    return (
      <button
        key={provider}
        type="button"
        role="radio"
        aria-checked={isSelected}
        disabled={disabled}
        onClick={() => {
          if (disabled) return
          if (typeof onMethodChange === "function") {
            onMethodChange(PROVIDER_IDS[provider])
          }
        }}
        className={`w-full min-h-[44px] flex items-center justify-between gap-3 p-3 rounded-2xl border transition-all text-left ${
          disabled
            ? "border-border dark:border-[#3F3F3F] bg-[#FAFAFA] dark:bg-[#202020] opacity-75 cursor-not-allowed"
            : isSelected
              ? "border-[#BE0015] dark:border-red-500 bg-[#FFF5F5] dark:bg-rose-950/20 cursor-pointer"
              : "border-border dark:border-[#3F3F3F] bg-white dark:bg-[#242424] hover:border-gray-300 dark:hover:border-neutral-500 cursor-pointer"
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-xl overflow-hidden flex items-center justify-center p-1.5 bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] shrink-0 shadow-2xs">
            {PROVIDER_LOGOS[provider] ? (
              <img
                src={PROVIDER_LOGOS[provider]}
                alt={label}
                className={`w-full h-full object-contain ${disabled ? "opacity-50 grayscale" : ""}`}
              />
            ) : (
              <CreditCard
                aria-hidden="true"
                className={`h-5 w-5 ${disabled ? "text-gray-400 dark:text-neutral-500" : "text-[#003087] dark:text-blue-300"}`}
              />
            )}
          </div>
          <div className="min-w-0">
            <p
              className={`font-bold text-sm leading-tight ${
                disabled
                  ? "text-gray-400 dark:text-neutral-500"
                  : "text-gray-900 dark:text-white"
              }`}
            >
              {label}
            </p>
            <p
              className={`text-xs font-medium mt-0.5 ${
                disabled
                  ? "text-gray-400 dark:text-neutral-500"
                  : "text-gray-500 dark:text-neutral-400"
              }`}
            >
              {sub}
            </p>
            {windowLabel ? (
              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-gray-500 dark:text-neutral-400">
                <Clock size={10} aria-hidden="true" className="shrink-0" />
                <span>{windowLabel}</span>
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {currencyChip ? (
            <span className="px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-gray-100 dark:bg-neutral-800 text-gray-600 dark:text-neutral-300 leading-none">
              {isPaypalSelected && provider === "PayPal" ? presentmentCurrency : currencyChip}
            </span>
          ) : null}
          {provider === "Stripe" || (provider === "PayPal" && isPaypalBlocked) ? (
            <span className="flex items-center gap-1 px-2.5 py-1 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 rounded-full text-[10px] font-bold uppercase tracking-wider border border-amber-100 dark:border-amber-900/40 leading-none">
              <Clock size={10} className="shrink-0 mt-[0.5px]" />
              <span className="leading-none">
                {provider === "Stripe"
                  ? gatewayT.comingSoon || checkoutT.comingSoon || "Sắp ra mắt"
                  : gatewayT.fxStaleBadge || "Tạm khóa"}
              </span>
            </span>
          ) : (
            <div
              className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                isSelected
                  ? "border-[#BE0015] dark:border-red-400"
                  : "border-gray-300 dark:border-neutral-500"
              }`}
            >
              {isSelected ? (
                <div className="w-2.5 h-2.5 rounded-full bg-[#BE0015] dark:bg-red-500" />
              ) : null}
            </div>
          )}
        </div>
      </button>
    )
  }

  return (
    <div
      className={`bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] rounded-3xl shadow-sm space-y-4 ${compact ? "p-4" : "p-6"}`}
    >
      <h2 className="text-xl font-bold text-gray-900 dark:text-white">
        {gatewayT.title ||
          checkoutT.paymentMethod ||
          "Phương thức thanh toán"}
      </h2>

      <div
        role="radiogroup"
        aria-label={
          gatewayT.ariaLabel ||
          gatewayT.title ||
          checkoutT.paymentMethod ||
          "Phương thức thanh toán"
        }
        className="flex flex-col gap-3"
      >
        {providers.map(renderProvider)}
      </div>

      {showPaypal && isPaypalBlocked && !isPaypalSelected ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-300">
          {gatewayT.fxStaleNotice ||
            "Tỷ giá tham khảo đã cũ nên PayPal tạm thời không khả dụng. PayOS và MoMo (VND) vẫn hoạt động bình thường."}
        </p>
      ) : null}

      {showPaypal && language === "zh" ? (
        <p className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs leading-relaxed text-sky-800 dark:border-sky-900/40 dark:bg-sky-950/30 dark:text-sky-200">
          {gatewayT.zhV1UsdNote ||
            "在 V1 阶段，使用中文界面的国际买家通过 PayPal 以 USD 结账；CNY 将在 Stripe/OnePAY 上线后开放。"}
        </p>
      ) : null}

      {isPaypalSelected ? (
        <div className="space-y-3 rounded-2xl border border-border dark:border-[#3F3F3F] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-neutral-400">
              {gatewayT.currencyLabel || "Tiền tệ thanh toán"}
            </h3>
            <div className="flex items-center gap-2">
              {["USD", "JPY"].map((option) => {
                const isActive = presentmentCurrency === option
                const isBlocked = option === "USD" ? isUsdStale : isJpyStale
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={isActive}
                    disabled={isBlocked}
                    onClick={() => {
                      if (isBlocked) return
                      if (typeof onCurrencyChange === "function") {
                        onCurrencyChange(option)
                      }
                    }}
                    className={`min-h-[44px] min-w-[64px] px-3 rounded-xl border text-sm font-bold transition-colors ${
                      isBlocked
                        ? "border-border dark:border-[#3F3F3F] bg-[#FAFAFA] dark:bg-[#202020] text-gray-500 dark:text-neutral-400 opacity-75 cursor-not-allowed"
                        : isActive
                          ? "border-[#BE0015] bg-[#FFF5F5] text-[#BE0015] dark:border-red-400 dark:bg-rose-950/30 dark:text-red-300"
                          : "border-border dark:border-[#3F3F3F] bg-white dark:bg-[#242424] text-gray-700 dark:text-neutral-200 hover:border-gray-300 dark:hover:border-neutral-500"
                    }`}
                  >
                    {option === "JPY"
                      ? gatewayT.currencyJpy || "JPY"
                      : gatewayT.currencyUsd || "USD"}
                  </button>
                )
              })}
            </div>
          </div>

          <p className="text-xs text-gray-500 dark:text-neutral-400">{decimalsLabel}</p>

          {estimatedAmount ? (
            <p className="text-sm font-semibold text-gray-900 dark:text-white">
              {(gatewayT.estimatedTotal || "Ước tính: {{amount}}").replace(
                "{{amount}}",
                estimatedAmount,
              )}
            </p>
          ) : null}

          {hasFxRate ? (
            <p className="text-xs text-gray-500 dark:text-neutral-400">
              {fxSnapshotLabel}
            </p>
          ) : null}

          {isFxStale ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-300">
              {gatewayT.fxStaleNotice ||
                "Tỷ giá tham khảo đã cũ nên PayPal tạm thời không khả dụng. PayOS và MoMo (VND) vẫn hoạt động bình thường."}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export default PaymentMethodSelector
