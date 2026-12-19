import { resolveProtectedMediaFetchUrl } from "./authenticatedMedia"
import { getSafeHttpUrlOrRelative, hasControlCharacter } from "./safeUrl"

const LOCAL_IMAGE_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"])

/**
 * Resolve the origin used for relative public assets (`/og/*`, avatars, course
 * covers). Production keeps the historical staging/CDN default. In DEV only,
 * derive the origin from an absolute localhost `VITE_API_BASE_URL` so a local
 * stack never fetches seed assets from staging.
 */
export const resolveImageBaseUrl = (env = {}) => {
  const configured = typeof env.VITE_IMAGE_BASE_URL === "string"
    ? env.VITE_IMAGE_BASE_URL.trim()
    : ""
  if (configured) return configured.replace(/\/+$/, "")

  if (env.DEV && typeof env.VITE_API_BASE_URL === "string") {
    try {
      const apiUrl = new URL(env.VITE_API_BASE_URL)
      const isLocalHost =
        LOCAL_IMAGE_HOSTS.has(apiUrl.hostname) ||
        apiUrl.hostname.endsWith(".localhost")
      if (
        (apiUrl.protocol === "http:" || apiUrl.protocol === "https:") &&
        isLocalHost
      ) {
        return apiUrl.origin
      }
    } catch {
      // Not an absolute URL: keep the production default.
    }
  }

  return "https://api.catspeak.com.vn"
}

export const IMAGE_BASE_URL = resolveImageBaseUrl(import.meta.env)

const EXPLICIT_SCHEME = /^([a-z][a-z0-9+.-]*):/i

/**
 * CS-21: resolve a stored media path through `getImageUrl` without ever letting
 * a dangerous scheme (or a protocol-relative/backslash-smuggled/control-char value)
 * reach the API-base prefix. Returns `null` when the result is not a safe http(s)
 * URL or same-origin absolute path.
 */
export const getSafeMediaUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== "string") return null
  const trimmed = rawUrl.trim()
  if (!trimmed || hasControlCharacter(trimmed)) return null
  if (trimmed.startsWith("//") || trimmed.includes("\\") || trimmed.startsWith("#")) {
    return null
  }
  const schemeMatch = trimmed.match(EXPLICIT_SCHEME)
  if (schemeMatch) {
    const scheme = schemeMatch[1].toLowerCase()
    if (scheme !== "http" && scheme !== "https") return null
  }
  return getSafeHttpUrlOrRelative(getImageUrl(trimmed))
}

const SAFE_RASTER_DATA_IMAGE_URL =
  /^data:image\/(?:png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i

export const isSafeSameOriginBlobUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== "string") return false
  const trimmed = rawUrl.trim()
  if (!trimmed || hasControlCharacter(trimmed) || trimmed.includes("\\")) {
    return false
  }
  let parsed
  try {
    parsed = new URL(trimmed)
  } catch {
    return false
  }
  if (parsed.protocol !== "blob:") return false
  if (!/^https?:\/\//i.test(parsed.origin)) return false
  if (typeof window !== "undefined" && window.location?.origin) {
    return parsed.origin === window.location.origin
  }
  return /^blob:https?:\/\/[^\s]+$/i.test(trimmed)
}

export const getSafeRasterImageUrl = (rawUrl, { allowBlob = false } = {}) => {
  if (!rawUrl || typeof rawUrl !== "string") return null
  const trimmed = rawUrl.trim()
  if (!trimmed || hasControlCharacter(trimmed) || trimmed.includes("\\")) {
    return null
  }
  if (SAFE_RASTER_DATA_IMAGE_URL.test(trimmed)) {
    return trimmed
  }
  if (allowBlob && isSafeSameOriginBlobUrl(trimmed)) {
    return trimmed
  }
  return getSafeMediaUrl(trimmed)
}

export const getImageUrl = (url, fallback) => {
  if (!url) return fallback || undefined;
  const lower = url.toLowerCase()
  // CS-07: Post media is served by the Social API gateway; resolve the
  // relative `/api/Post/...` path instead of letting it 404 on the web origin.
  if (lower.startsWith("/api/post/")) {
    return resolveProtectedMediaFetchUrl(url);
  }
  // Protected media (`/api/media/...` and `/media/...`) is served by the
  // Instructor API; resolve it to the configured gateway instead of the web
  // origin so authenticated images/videos load through the right host.
  if (lower.startsWith("/api/media/") || lower.startsWith("/media/")) {
    return resolveProtectedMediaFetchUrl(url)
  }
  if (
    url.startsWith("http://") ||
    url.startsWith("https://") ||
    url.startsWith("data:") ||
    url.startsWith("blob:") ||
    url.startsWith("/api/") ||
    url.startsWith("/media/")
  ) {
    return url;
  }
  return `${IMAGE_BASE_URL}${url.startsWith("/") ? "" : "/"}${url}`;
};
