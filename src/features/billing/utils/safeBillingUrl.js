import { hasControlCharacter } from "@/shared/utils/safeUrl"

/**
 * Ticket 17D: strict billing URL sanitizers.
 *
 * Billing redirects (`CheckoutUrl` from a payment gateway, `returnUrl` /
 * `cancelUrl` sent to a gateway) are a security boundary and must be stricter
 * than lesson-content links: no scheme-less hosts, no protocol-relative URLs,
 * no `http:` outside an explicitly enabled local development environment, and
 * only allowlisted gateway hosts or exact trusted origins.
 *
 * `getSafeExternalHttpUrl` intentionally stays lenient (it normalises
 * scheme-less lesson-content URLs), so it is only used here for its
 * control-character helper.
 */

export const BILLING_GATEWAY_HOSTS = [
  "pay.payos.vn",
  "payment.momo.vn",
  "www.paypal.com",
  "checkout.stripe.com",
]

export const BILLING_SANDBOX_GATEWAY_HOSTS = [
  "www.sandbox.paypal.com",
  "sandbox.paypal.com",
  "test-payment.momo.vn",
  "sb.payos.vn",
  "sb.pay.payos.vn",
  "sandbox.payos.vn",
]

/**
 * Ticket #25: per-provider checkout hosts. A `CheckoutUrl` returned for MoMo
 * must never be a PayPal link (and vice-versa), so every provider is matched
 * against its own host list only.
 */
const PROVIDER_GATEWAY_HOSTS = new Map([
  ["PayOS", ["pay.payos.vn"]],
  ["MoMo", ["payment.momo.vn"]],
  ["PayPal", ["www.paypal.com"]],
  ["Stripe", ["checkout.stripe.com"]],
])

const PROVIDER_SANDBOX_GATEWAY_HOSTS = new Map([
  ["PayOS", ["sb.payos.vn", "sb.pay.payos.vn", "sandbox.payos.vn"]],
  ["MoMo", ["test-payment.momo.vn"]],
  ["PayPal", ["www.sandbox.paypal.com", "sandbox.paypal.com"]],
  ["Stripe", []],
])

export const BILLING_TRUSTED_ORIGINS = [
  "https://catspeak.com.vn",
  "https://www.catspeak.com.vn",
]

const DEVELOPMENT_LOCALHOST_HOSTS = new Set(["localhost", "127.0.0.1"])

function normalizeHostList(values) {
  if (!Array.isArray(values)) return []
  return values
    .filter((value) => typeof value === "string")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean)
}

function normalizeOriginList(values) {
  return normalizeHostList(values)
    .map((value) => {
      try {
        return new URL(value).origin.toLowerCase()
      } catch {
        return null
      }
    })
    .filter(Boolean)
}

/**
 * An explicitly supplied list replaces the defaults for that category, so a
 * caller can never widen a redirect by accident.
 */
function resolveAllowedHosts(options) {
  const source = Array.isArray(options.allowedHosts)
    ? options.allowedHosts
    : BILLING_GATEWAY_HOSTS
  return new Set([
    ...normalizeHostList(source),
    ...(options.allowSandbox === true ? BILLING_SANDBOX_GATEWAY_HOSTS : []),
  ])
}

function resolveAllowedOrigins(options) {
  const source = Array.isArray(options.allowedOrigins)
    ? options.allowedOrigins
    : BILLING_TRUSTED_ORIGINS
  return new Set(normalizeOriginList(source))
}

function resolveEnvironment(options) {
  if (typeof options.environment === "string") {
    return options.environment.trim().toLowerCase()
  }
  const mode = import.meta.env?.MODE
  return typeof mode === "string" ? mode.toLowerCase() : ""
}

/**
 * Parses and validates the hard rules shared by every billing redirect:
 * string, non-empty, no control characters, no backslashes, an explicit
 * `scheme://` with a non-empty authority, no `@` in the authority, no
 * credentials, `https:` only (with an opt-in `http://localhost[:port]`
 * exception in an explicitly enabled Development environment).
 */
function parseStrictBillingUrl(rawUrl, options = {}) {
  if (typeof rawUrl !== "string") return null

  const candidate = rawUrl.trim()
  if (!candidate) return null

  if (hasControlCharacter(candidate)) return null

  // Browsers treat `\` as `/` for special schemes, so `https:/\evil.com`
  // silently becomes `https://evil.com`.
  if (candidate.includes("\\")) return null

  // Protocol-relative values inherit the current origin's scheme.
  if (candidate.startsWith("//")) return null

  // Bare domains, relative paths and `https:host` (no authority marker) are
  // not absolute redirect targets.
  const schemeMatch = candidate.match(/^([a-z][a-z0-9+.-]*):\/\//i)
  if (!schemeMatch) return null
  const scheme = schemeMatch[1].toLowerCase()
  if (scheme !== "http" && scheme !== "https") return null

  // Reject userinfo (`user:pass@`, bare `@`, even `:@`) before `new URL()`
  // so every credential/authority trick is refused consistently.
  const authority = candidate.slice(schemeMatch[0].length).split(/[/?#]/, 1)[0]
  if (!authority || authority.includes("@")) return null

  let parsed
  try {
    parsed = new URL(candidate)
  } catch {
    return null
  }

  if (parsed.username || parsed.password) return null

  const hostname = parsed.hostname.toLowerCase()
  const environment = resolveEnvironment(options)
  const isDevelopment = environment === "development"
  let isDevLocalhost = false

  if (parsed.protocol === "https:") {
    // Custom ports on a trusted https host are not part of any allowlist.
    if (parsed.port && parsed.port !== "443") return null
  } else if (
    parsed.protocol === "http:" &&
    options.allowDevLocalhost === true &&
    isDevelopment &&
    DEVELOPMENT_LOCALHOST_HOSTS.has(hostname)
  ) {
    // Explicit Development-only localhost exception; any port is allowed.
    isDevLocalhost = true
  } else {
    return null
  }

  return {
    parsed,
    hostname,
    origin: parsed.origin.toLowerCase(),
    isDevLocalhost,
  }
}

/**
 * Validates a billing redirect URL and returns the normalised URL, or `null`.
 *
 * Accepted when the hostname is an allowlisted payment gateway host, or when
 * the exact origin is an allowlisted CatSpeak origin. Supplying
 * `allowedHosts` / `allowedOrigins` replaces that category's defaults instead
 * of widening them. Use the dedicated helpers below when the redirect must be
 * strictly a gateway URL or strictly a return URL.
 *
 * Options:
 * - `allowedHosts`: exact gateway hostnames (replaces gateway defaults).
 * - `allowedOrigins`: exact origins (replaces trusted-origin defaults).
 * - `allowSandbox`: also allow official sandbox gateway hosts.
 * - `allowDevLocalhost`: allow `http://localhost[:port]` and
 *   `http://127.0.0.1[:port]`, but only when `environment` (or the Vite mode)
 *   is `development`.
 * - `environment`: override the environment used for the localhost exception.
 */
export function getSafeBillingRedirectUrl(rawUrl, options = {}) {
  const opts = options ?? {}
  const result = parseStrictBillingUrl(rawUrl, opts)
  if (!result) return null

  if (result.isDevLocalhost) return result.parsed.toString()
  if (resolveAllowedHosts(opts).has(result.hostname)) {
    return result.parsed.toString()
  }
  if (resolveAllowedOrigins(opts).has(result.origin)) {
    return result.parsed.toString()
  }
  return null
}

/**
 * Strictly validates a gateway `CheckoutUrl` (host allowlist only). A CatSpeak
 * return origin is not a valid checkout destination.
 */
export function getSafeGatewayCheckoutUrl(rawUrl, options = {}) {
  const opts = options ?? {}
  const result = parseStrictBillingUrl(rawUrl, opts)
  if (!result || result.isDevLocalhost) return null
  return resolveAllowedHosts(opts).has(result.hostname)
    ? result.parsed.toString()
    : null
}

/**
 * Ticket #25: strictly validates a provider-specific gateway `CheckoutUrl`.
 *
 * Unlike {@link getSafeGatewayCheckoutUrl}, the URL must match the host list of
 * the provider that created the order: a PayPal link returned for a MoMo order
 * is rejected. `options.allowedHosts` is intentionally ignored — the provider
 * catalog is the only allowlist, so a caller can never widen it by accident.
 * Official sandbox hosts are only accepted when `options.allowSandbox === true`.
 *
 * Unknown providers fail closed (`null`).
 */
export function getSafeProviderCheckoutUrl(rawUrl, provider, options = {}) {
  if (typeof provider !== "string") return null
  const providerHosts = PROVIDER_GATEWAY_HOSTS.get(provider)
  if (!providerHosts) return null

  const opts = options ?? {}
  const result = parseStrictBillingUrl(rawUrl, opts)
  if (!result || result.isDevLocalhost) return null

  const allowedHosts = new Set(normalizeHostList(providerHosts))
  if (opts.allowSandbox === true) {
    for (const host of normalizeHostList(
      PROVIDER_SANDBOX_GATEWAY_HOSTS.get(provider) || [],
    )) {
      allowedHosts.add(host)
    }
  }

  return allowedHosts.has(result.hostname)
    ? result.parsed.toString()
    : null
}

/**
 * Strictly validates a checkout `returnUrl` / `cancelUrl` (exact trusted
 * origins only). A payment gateway host is not a valid return destination.
 */
export function getSafeBillingReturnUrl(rawUrl, options = {}) {
  const opts = options ?? {}
  const result = parseStrictBillingUrl(rawUrl, opts)
  if (!result) return null
  if (result.isDevLocalhost) return result.parsed.toString()
  return resolveAllowedOrigins(opts).has(result.origin)
    ? result.parsed.toString()
    : null
}

/**
 * Boolean variant of {@link getSafeBillingRedirectUrl}; `true` only when the
 * URL passes every strict billing rule and an allowlist check.
 */
export function isSafeHttpsUrl(rawUrl, options = {}) {
  return getSafeBillingRedirectUrl(rawUrl, options) !== null
}
