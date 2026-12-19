/**
 * Shared helpers for rendering an event's location on every detail surface.
 * A location value is either an http(s) URL (open in a new tab) or a plain
 * address (open on Google Maps / focus the map).
 */

const SCHEME_RE = /^([a-z][a-z0-9+.-]*):/i

/** True when the value is an http(s) URL or a scheme-less web/maps link. */
export function isUrl(value) {
  const v = (value || "").trim()
  if (!v) return false
  if (/\s/.test(v)) return false

  const scheme = v.match(SCHEME_RE)
  if (scheme && !/^https?$/i.test(scheme[1])) return false

  const looksLikeUrl =
    /^https?:\/\//i.test(v) ||
    /^www\./i.test(v) ||
    /maps\.app\.goo\.gl/i.test(v) ||
    /google\.com\/maps/i.test(v)

  return looksLikeUrl && Boolean(normalizeUrl(v))
}

/** Prefix a scheme-less value so window.open receives a valid URL. */
export function normalizeUrl(value) {
  const v = (value || "").trim()
  if (!v) return ""

  // Reject javascript:, data:, vbscript: and every other non-web scheme.
  const scheme = v.match(SCHEME_RE)
  if (scheme && !/^https?$/i.test(scheme[1])) return ""

  const candidate = /^https?:\/\//i.test(v) ? v : `https://${v}`

  try {
    const parsed = new URL(candidate)
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? parsed.toString()
      : ""
  } catch {
    return ""
  }
}

/** True when the value points at Google Maps. */
export function isGoogleMapsUrl(value) {
  const normalized = normalizeUrl(value)
  if (!normalized) return false

  try {
    const parsed = new URL(normalized)
    const host = parsed.hostname.toLowerCase()
    const path = parsed.pathname.toLowerCase()

    if (host === "maps.app.goo.gl") return true
    if (/^maps\.google\.[a-z.]+$/i.test(host)) return true

    if (host === "goo.gl" || /^(www\.)?google\.[a-z.]+$/i.test(host)) {
      return path.startsWith("/maps")
    }

    return false
  } catch {
    return false
  }
}

/**
 * Extract `lat,lng` from a Google Maps URL (`@lat,lng` or `?q=lat,lng`).
 * Returns null when the URL has no valid coordinate pair.
 */
export function extractCoordsFromMapUrl(value) {
  const v = (value || "").trim()
  if (!v) return null

  let decoded = v
  try {
    decoded = decodeURIComponent(v)
  } catch {
    return null
  }

  const match =
    decoded.match(
      /@(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/,
    ) ||
    decoded.match(
      /[?&](?:q|query|ll|center)=(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/i,
    )

  if (!match) return null

  const lat = Number(match[1])
  const lng = Number(match[2])
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null

  return { lat, lng }
}

/** Google Maps search URL for a plain-text address. */
export function googleMapsSearchUrl(address) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    (address || "").trim(),
  )}`
}

/** Open a URL in a new tab. */
export function openInNewTab(url) {
  const target = normalizeUrl(url)
  if (!target) return
  window.open(target, "_blank", "noopener,noreferrer")
}

/**
 * Compose the best address query from an event-like object,
 * mirroring how MapView geocodes markers.
 */
export function buildAddressQuery(ev) {
  if (!ev) return ""
  const parts = []
  const base = (ev.location || ev.address || "").trim()
  if (base) parts.push(base)
  if (ev.cityName && ev.cityName.trim()) parts.push(ev.cityName.trim())
  if (ev.countryName && ev.countryName.trim()) parts.push(ev.countryName.trim())
  return parts.join(", ")
}

/**
 * Resolve where a location link should point when there is no map to focus:
 * URL → itself, plain address → Google Maps search.
 */
export function getAddressHref(ev) {
  if (!ev) return ""
  const location = (ev.location || "").trim()
  if (isUrl(location)) return normalizeUrl(location)
  return googleMapsSearchUrl(buildAddressQuery(ev))
}
