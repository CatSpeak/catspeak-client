import {
  isCatspeakDesktop,
  isSafeHttpsUrl,
  normalizeDesktopNextPath,
  resolveDesktopProtocolScheme,
} from "@/features/video-call/utils/desktopBridge"

const VALID_PAYMENT_DEEP_LINK_STATUSES = new Set([
  "paid",
  "cancelled",
  "pending",
  "invalid",
  "failed",
])

const ORDER_CODE_PATTERN = /^[0-9]{1,20}$/

export function extractOrderCode(payload) {
  const candidates = [
    payload?.orderCode,
    payload?.paymentOrderCode,
    payload?.data?.orderCode,
    payload?.data?.paymentOrderCode,
  ]

  for (const candidate of candidates) {
    if (candidate === null || candidate === undefined || candidate === "") {
      continue
    }
    const asStr = String(candidate).trim()
    if (!ORDER_CODE_PATTERN.test(asStr)) continue
    const asNum = Number(asStr)
    if (Number.isSafeInteger(asNum) && asNum > 0) return asNum
    return asStr
  }

  return null
}

/**
 * Builds the PayOS `returnUrl` and `cancelUrl` for Catspeak Desktop dual-return
 * (`?client=desktop&returnTo=...`). Kept completely distinct from mobile's
 * `?client=app`.
 */
export function buildDesktopPaymentReturnUrls({ origin, returnTo } = {}) {
  const baseOrigin =
    origin || (typeof window !== "undefined" ? window.location.origin : "")
  const normalizedReturn = normalizeDesktopNextPath(returnTo)
  const safeReturnTo =
    normalizedReturn.valid && normalizedReturn.value
      ? normalizedReturn.value
      : null

  const returnParams = new URLSearchParams({ client: "desktop" })
  if (safeReturnTo) {
    returnParams.set("returnTo", safeReturnTo)
  }

  const cancelParams = new URLSearchParams(returnParams)
  cancelParams.set("cancel", "true")

  return {
    returnUrl: `${baseOrigin}/billing/result?${returnParams.toString()}`,
    cancelUrl: `${baseOrigin}/billing/result?${cancelParams.toString()}`,
  }
}

/**
 * Builds `{scheme}://payment-result?status=...[&orderCode=...][&free=1][&returnTo=...]`.
 * Fails closed (returns null) if `resolveDesktopProtocolScheme(release)` cannot
 * resolve an allowlisted protocol scheme.
 */
export function buildDesktopPaymentDeepLink({
  release,
  status,
  orderCode,
  isFree = false,
  returnTo,
} = {}) {
  const scheme = resolveDesktopProtocolScheme(release)
  if (!scheme) return null

  const normalizedStatus = String(status || "")
    .trim()
    .toLowerCase()
  const safeStatus = VALID_PAYMENT_DEEP_LINK_STATUSES.has(normalizedStatus)
    ? normalizedStatus
    : "invalid"

  const params = new URLSearchParams({ status: safeStatus })

  if (orderCode !== null && orderCode !== undefined && orderCode !== "") {
    const orderStr = String(orderCode).trim()
    if (ORDER_CODE_PATTERN.test(orderStr)) {
      params.set("orderCode", orderStr)
    }
  }

  if (isFree === true) {
    params.set("free", "1")
  }

  const normalizedReturn = normalizeDesktopNextPath(returnTo)
  if (normalizedReturn.valid && normalizedReturn.value) {
    params.set("returnTo", normalizedReturn.value)
  }

  return `${scheme}://payment-result?${params.toString()}`
}

export async function openExternalPaymentUrl(checkoutUrl, bridge) {
  if (!isSafeHttpsUrl(checkoutUrl)) {
    return { ok: false, error: "INVALID_URL" }
  }

  const desktopBridge =
    bridge !== undefined
      ? bridge
      : typeof window !== "undefined"
        ? window.catspeakDesktop
        : undefined

  if (desktopBridge && typeof desktopBridge.shell?.openExternal === "function") {
    try {
      const result = await desktopBridge.shell.openExternal(checkoutUrl)
      if (!result || result.ok !== false) {
        return { ok: true, via: "desktop-shell" }
      }
    } catch {
      // Fall back to window.open below.
    }
  }

  if (typeof window !== "undefined" && typeof window.open === "function") {
    window.open(checkoutUrl, "_blank", "noopener,noreferrer")
    return { ok: true, via: "window-open" }
  }

  return { ok: false, error: "UNAVAILABLE" }
}

/**
 * Unified PayOS launcher:
 * - On Web or Mobile (`?client=app`): preserves `window.location.assign(checkoutUrl)`.
 * - On Catspeak Desktop (`isCatspeakDesktop() && !isAppClient`): opens PayOS in
 *   the external OS browser via `shell.openExternal` without navigating Electron,
 *   and opens the waiting modal via `onDesktopPending`.
 */
export async function launchPayOsCheckout({
  checkoutUrl,
  orderCode = null,
  isAppClient = false,
  onDesktopPending,
  bridge,
} = {}) {
  const isDesktopPayment = isCatspeakDesktop({ bridge }) && !isAppClient
  if (!isDesktopPayment) {
    if (typeof window !== "undefined") {
      window.location.assign(checkoutUrl)
    }
    return { mode: "web" }
  }

  const openResult = await openExternalPaymentUrl(checkoutUrl, bridge)
  if (!openResult.ok) {
    throw new Error(openResult.error || "Invalid checkout URL")
  }

  const resolvedOrderCode =
    orderCode !== null && orderCode !== undefined
      ? extractOrderCode({ orderCode }) ?? orderCode
      : null

  onDesktopPending?.({
    checkoutUrl,
    orderCode: resolvedOrderCode,
  })

  return { mode: "desktop", orderCode: resolvedOrderCode }
}
