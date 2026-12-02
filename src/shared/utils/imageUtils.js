import { resolveProtectedMediaFetchUrl } from "./authenticatedMedia"
import { getSafeHttpUrlOrRelative } from "./safeUrl"

export const IMAGE_BASE_URL =
  import.meta.env.VITE_IMAGE_BASE_URL || "https://api.catspeak.com.vn";

const DANGEROUS_SCHEME = /^(?:javascript|vbscript|data|file):/i

/**
 * CS-21: resolve a stored media path through `getImageUrl` without ever letting
 * a dangerous scheme (or a protocol-relative/backslash-smuggled value) reach
 * the API-base prefix. Returns `null` when the result is not a safe http(s)
 * URL or same-origin absolute path.
 */
export const getSafeMediaUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== "string") return null
  const trimmed = rawUrl.trim()
  if (!trimmed || DANGEROUS_SCHEME.test(trimmed)) return null
  if (trimmed.startsWith("//") || trimmed.includes("\\")) return null
  return getSafeHttpUrlOrRelative(getImageUrl(trimmed))
}

export const getImageUrl = (url, fallback) => {
  if (!url) return fallback || undefined;
  // CS-07: Post media is served by the Social API gateway; resolve the
  // relative `/api/Post/...` path instead of letting it 404 on the web origin.
  if (url.toLowerCase().startsWith("/api/post/")) {
    return resolveProtectedMediaFetchUrl(url);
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
