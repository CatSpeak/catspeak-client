/**
 * Ticket #25: presentment-currency helpers for the multi-gateway checkout.
 *
 * All orders are priced in VND server-side. PayPal settles in a presentment
 * currency (USD / JPY) using the cached FX snapshot exposed by
 * `v1/billing/fx-rates`, so these helpers are pure and deterministic.
 */

const LOCALE_TAGS = {
  vi: "vi-VN",
  en: "en-US",
  ja: "ja-JP",
  zh: "zh-CN",
}

// USD carries 2 decimals, JPY none (ISO 4217 minor units).
const CURRENCY_DECIMALS = {
  USD: 2,
  JPY: 0,
}

const CURRENCY_SYMBOLS = {
  VND: "₫",
  USD: "$",
  JPY: "¥",
}

const resolveLocale = (language) =>
  LOCALE_TAGS[language] || LOCALE_TAGS.vi

/**
 * Default presentment currency for a gateway. PayOS and MoMo only settle VND;
 * PayPal defaults to JPY for Japanese buyers and USD for everyone else (so
 * `zh` buyers default to USD in V1).
 */
export function getDefaultCurrencyForProvider(provider, language = "vi") {
  const normalized = typeof provider === "string"
    ? provider.trim().toLowerCase()
    : ""
  if (normalized === "paypal") {
    return language === "ja" ? "JPY" : "USD"
  }
  return "VND"
}

/**
 * Minor R2: `true` only when a snapshot exists for `currency` and is flagged
 * stale. A missing snapshot stays "unknown" so a failed `fx-rates` request
 * never blocks checkout on its own.
 */
export function isPresentmentCurrencyStale(fxRates, currency) {
  const code = typeof currency === "string" ? currency.trim().toUpperCase() : ""
  if (!code) return false
  const list = Array.isArray(fxRates) ? fxRates : []
  const entry = list.find(
    (rate) =>
      typeof rate?.currency === "string" &&
      rate.currency.trim().toUpperCase() === code,
  )
  return entry?.isStale === true
}

/**
 * Formats an VND order amount in `currency` using `rateToVnd`
 * (`1 unit of currency ≈ rateToVnd ₫`).
 *
 * - `VND`: rounded, no decimals.
 * - `USD`: 2 decimals, rounded half-up at the cent.
 * - `JPY`: 0 decimals, rounded to the yen.
 *
 * Returns `null` for an unknown currency or a missing/non-positive rate so the
 * caller can hide the estimate instead of rendering a bogus amount.
 */
export function formatPresentmentAmount(
  amountVnd,
  currency,
  rateToVnd,
  language = "vi",
) {
  const amount = Number(amountVnd)
  if (!Number.isFinite(amount)) return null

  const code = typeof currency === "string" ? currency.trim().toUpperCase() : ""
  const locale = resolveLocale(language)

  if (code === "VND") {
    const formatted = new Intl.NumberFormat(locale, {
      maximumFractionDigits: 0,
    }).format(Math.round(amount))
    return `${formatted}${CURRENCY_SYMBOLS.VND}`
  }

  const decimals = CURRENCY_DECIMALS[code]
  if (decimals === undefined) return null

  const rate = Number(rateToVnd)
  if (!Number.isFinite(rate) || rate <= 0) return null

  const presentment = decimals === 0
    ? Math.round(amount / rate)
    : Math.round((amount / rate) * 100) / 100

  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(presentment)

  return `${CURRENCY_SYMBOLS[code]}${formatted}`
}
