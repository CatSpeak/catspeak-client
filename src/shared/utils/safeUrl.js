/**
 * CS-21: Only absolute `http:`/`https:` URLs may reach an `href` or
 * `window.open`. Everything else (`javascript:`, `data:`, `vbscript:`, `file:`,
 * relative paths, ...) is rejected.
 *
 * Scheme-less values coming from lesson content (e.g. "example.com/page") are
 * normalised with an `https://` prefix to preserve the existing UX.
 */
export function hasControlCharacter(value) {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index)
    if (code <= 0x1f || code === 0x7f) return true
  }
  return false
}

export function getSafeExternalHttpUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null
  const candidate = rawUrl.trim()
  if (!candidate) return null

  // Reject control characters (header/URL smuggling, NUL bytes, ...).
  if (hasControlCharacter(candidate)) return null

  // Browsers normalise backslashes to slashes for special schemes, so
  // `https:/\evil.com` would silently become `https://evil.com`.
  if (candidate.includes("\\")) return null

  // Relative paths must never be turned into a fake host ("/api" -> "api").
  if (candidate.startsWith("/") && !candidate.startsWith("//")) return null

  let normalized = candidate
  // Protocol-relative URLs are absolute; normalise to https.
  if (normalized.startsWith("//")) {
    normalized = `https:${normalized}`
  } else if (!/^[a-z][a-z0-9+.-]*:/i.test(normalized)) {
    // No scheme at all -> treat as a bare host/path.
    normalized = `https://${normalized}`
  }

  let parsed
  try {
    parsed = new URL(normalized)
  } catch {
    return null
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null
  }
  if (parsed.username || parsed.password) {
    return null
  }
  return parsed.toString()
}

/**
 * CS-21: preserves same-origin absolute paths (`/api/media/...`) while keeping
 * the strict http(s)-only rule for absolute URLs.
 *
 * `//host` and `/\host` are protocol-relative in browsers and must never pass
 * as a "relative" path, and control characters/backslashes are rejected before
 * the string can reach `href`, `window.open` or `fetch`.
 */
/**
 * CS-21: returns an 11-character YouTube id only when the URL itself is an
 * http(s) YouTube URL. Never regex-match a foreign host that merely contains
 * `youtube.com` in its query string.
 */
export function getYouTubeVideoId(rawUrl) {
  const safeUrl = getSafeExternalHttpUrl(rawUrl)
  if (!safeUrl) return null

  let parsed
  try {
    parsed = new URL(safeUrl)
  } catch {
    return null
  }

  const hostname = parsed.hostname.toLowerCase()
  const isYouTubeHost =
    hostname === "youtube.com" || hostname.endsWith(".youtube.com")
  const isShortHost = hostname === "youtu.be" || hostname.endsWith(".youtu.be")

  let videoId = null
  if (isYouTubeHost) {
    if (parsed.pathname === "/watch") videoId = parsed.searchParams.get("v")
    else if (parsed.pathname.startsWith("/embed/")) {
      videoId = parsed.pathname.split("/")[2]
    } else if (parsed.pathname.startsWith("/v/")) {
      videoId = parsed.pathname.split("/")[2]
    } else if (parsed.pathname.startsWith("/shorts/")) {
      videoId = parsed.pathname.split("/")[2]
    }
  } else if (isShortHost) {
    videoId = parsed.pathname.slice(1)
  }

  return videoId && /^[A-Za-z0-9_-]{11}$/.test(videoId) ? videoId : null
}

export function getSafeHttpUrlOrRelative(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null
  const candidate = rawUrl.trim()
  if (!candidate || hasControlCharacter(candidate) || candidate.includes("\\")) {
    return null
  }

  if (candidate.startsWith("/")) {
    if (candidate.startsWith("//")) return null
    return candidate
  }

  return getSafeExternalHttpUrl(candidate)
}
