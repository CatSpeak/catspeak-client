/**
 * Desktop bridge helpers shared by the web launcher gate and (ticket 06) the
 * auth handoff. All browser globals are read lazily so the helpers stay pure
 * enough to unit test in Node.
 */

const JOIN_PREFERENCE_KEY = "catspeak:desktop:joinPreference"
const JOIN_PREFERENCES = ["ask", "desktop", "web"]
export const ALLOWED_DESKTOP_PROTOCOLS = ["catspeak", "catspeak-staging"]
const DESKTOP_LANGS = ["vi", "en", "ja", "zh"]

// Exact canonical mirror of cathspeak-api & catspeak-desktop §3.2 validator.
// Explicitly excludes `/`, `/desktop/*`, `/login`, `/register`, `/logout`, `/api/*`.
export const DESKTOP_NEXT_PATH_PATTERN =
  /^\/(?:(?:vi|en|ja|zh)\/(?:community|meet\/[a-zA-Z0-9_-]{1,64}|explore-courses(?:\/[a-zA-Z0-9_-]{1,64}){0,4}|cat-speak(?:\/[a-zA-Z0-9_-]{1,64}){0,4}|ai-tutor(?:\/[a-zA-Z0-9_-]{1,64}){0,4}|explore(?:\/[a-zA-Z0-9_-]{1,64}){0,4})|workspace(?:\/[a-zA-Z0-9_-]{1,64}){0,8}|chat(?:\/[a-zA-Z0-9_-]{1,64}){0,2}|billing(?:\/[a-zA-Z0-9_-]{1,64}){0,2}|pricing|setting(?:\/[a-zA-Z0-9_-]{1,64}){0,3})$/

const FORBIDDEN_NEXT_PATH_PUNCTUATION = /[\s\\?#%@:]/

function hasForbiddenNextPathChar(raw) {
  if (FORBIDDEN_NEXT_PATH_PUNCTUATION.test(raw)) return true
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i)
    if (code <= 0x1f || code === 0x7f) return true
  }
  return false
}

const getDefaultStorage = () => {
  if (typeof window === "undefined") return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

const getDefaultUserAgent = () =>
  typeof navigator !== "undefined" ? navigator.userAgent || "" : ""

export function isMobileDevice(
  userAgent = getDefaultUserAgent(),
  maxTouchPoints =
    typeof navigator !== "undefined" ? navigator.maxTouchPoints || 0 : 0,
) {
  const ua = userAgent || ""
  if (/Android|iPhone|iPad|iPod|Windows Phone|IEMobile|Opera Mini|Mobile/i.test(ua))
    return true
  // iPadOS 13+ reports a Macintosh desktop UA in Safari; touch points reveal it.
  return /Macintosh/i.test(ua) && maxTouchPoints > 1
}

export function isCatspeakDesktop({ bridge, userAgent } = {}) {
  const desktopBridge =
    bridge !== undefined
      ? bridge
      : typeof window !== "undefined"
        ? window.catspeakDesktop
        : undefined
  const ua = userAgent !== undefined ? userAgent : getDefaultUserAgent()

  return Boolean(desktopBridge) || /CatspeakDesktop/i.test(ua || "")
}

export function isAiOrLearningPathRoom(roomId, search = "", state = null) {
  if (/^lp[_-]/i.test(String(roomId || ""))) return true
  if (
    state?.isLearningPath === true ||
    state?.isAISession === true ||
    state?.fromQueue === true
  ) {
    return true
  }

  try {
    const params = new URLSearchParams(
      String(search || "").startsWith("?")
        ? String(search).slice(1)
        : String(search || ""),
    )
    const flag =
      params.get("ai") ??
      params.get("learningPath") ??
      params.get("isLearningPath") ??
      params.get("lp")
    return flag === "1" || flag === "true"
  } catch {
    return false
  }
}

export function shouldShowDesktopLauncher({
  roomId,
  search = "",
  isDesktop = isCatspeakDesktop(),
  isMobile = isMobileDevice(),
  preference = getJoinPreference(),
  isSignedIn = true,
  isReturningToCall = false,
  callEnded = false,
  roomDesktopEnabled = null,
} = {}) {
  if (!isSignedIn) return false
  if (isDesktop) return false
  if (isMobile) return false
  if (isReturningToCall === true) return false
  if (callEnded === true) return false
  if (roomDesktopEnabled !== true) return false
  if (isAiOrLearningPathRoom(roomId, search)) return false

  try {
    const params = new URLSearchParams(
      String(search || "").startsWith("?")
        ? String(search).slice(1)
        : String(search || ""),
    )
    const web = params.get("web")
    if (web === "1" || web === "true") return false
  } catch {
    // Malformed query string: fall through to the preference check.
  }

  return preference !== "web"
}

export function getJoinPreference(storage = getDefaultStorage()) {
  if (!storage) return "ask"
  try {
    const value = storage.getItem(JOIN_PREFERENCE_KEY)
    return JOIN_PREFERENCES.includes(value) ? value : "ask"
  } catch {
    return "ask"
  }
}

export function setJoinPreference(preference, storage = getDefaultStorage()) {
  if (!JOIN_PREFERENCES.includes(preference) || !storage) return false
  try {
    if (preference === "ask") storage.removeItem(JOIN_PREFERENCE_KEY)
    else storage.setItem(JOIN_PREFERENCE_KEY, preference)
    return true
  } catch {
    return false
  }
}

export function detectDesktopPlatform(
  userAgent = getDefaultUserAgent(),
  architecture = "",
) {
  const ua = String(userAgent || "")
  if (!ua) return null
  if (isMobileDevice(ua)) return null

  if (/Macintosh|Mac OS X|Mac_PowerPC/i.test(ua)) {
    return /x86_64|x64|intel|amd64/i.test(String(architecture || ""))
      ? "mac-x64"
      : "mac-arm64"
  }

  if (/Windows|Win32|Win64/i.test(ua)) return "win-x64"

  return null
}

export function getProtocolScheme(releaseInfo) {
  const fromApi = releaseInfo?.protocolScheme
  if (typeof fromApi === "string" && fromApi.trim()) return fromApi.trim()

  const fromEnv = import.meta.env?.VITE_DESKTOP_PROTOCOL
  if (typeof fromEnv === "string" && fromEnv.trim()) return fromEnv.trim()

  return "catspeak"
}

/**
 * The launcher may only open a release that actually resolved with at least one
 * download. An empty payload (GitHub outage with no fallback) must show the
 * unavailable notice instead of opening a guessed environment scheme.
 */
export function getDesktopReleaseState({
  release = null,
  isLoading = false,
  isError = false,
} = {}) {
  const downloads = release?.downloads
  const hasDownloads = Boolean(
    downloads &&
      typeof downloads === "object" &&
      Object.keys(downloads).length > 0,
  )

  return {
    ready: Boolean(release) && !isLoading && !isError && hasDownloads,
    unavailable:
      Boolean(isError) ||
      (!isLoading && !release) ||
      (Boolean(release) && !hasDownloads),
  }
}

export function buildDesktopDeepLink({ scheme, roomId, lang, code } = {}) {
  const allowedSchemes = ["catspeak", "catspeak-staging"]
  const requestedScheme =
    typeof scheme === "string" && scheme.trim()
      ? scheme.trim()
      : getProtocolScheme()
  const resolvedScheme = allowedSchemes.includes(requestedScheme)
    ? requestedScheme
    : "catspeak"

  const params = new URLSearchParams()
  if (roomId != null && roomId !== "") params.set("roomId", String(roomId))
  if (lang) params.set("lang", String(lang))
  if (code) params.set("code", String(code))

  const query = params.toString()
  return `${resolvedScheme}://join${query ? `?${query}` : ""}`
}

export function resolveDesktopProtocolScheme(releaseInfo) {
  const fromApi = releaseInfo?.protocolScheme
  if (typeof fromApi === "string") {
    const trimmed = fromApi.trim()
    if (ALLOWED_DESKTOP_PROTOCOLS.includes(trimmed)) return trimmed
  }

  const fromEnv = import.meta.env?.VITE_DESKTOP_PROTOCOL
  if (typeof fromEnv === "string") {
    const trimmed = fromEnv.trim()
    if (ALLOWED_DESKTOP_PROTOCOLS.includes(trimmed)) return trimmed
  }

  return null
}

export function normalizeDesktopNextPath(raw) {
  if (raw === null || raw === undefined || raw === "") {
    return { valid: true, value: null }
  }
  if (typeof raw !== "string") {
    return { valid: false, value: null }
  }
  if (raw.length > 256) {
    return { valid: false, value: null }
  }
  if (hasForbiddenNextPathChar(raw)) {
    return { valid: false, value: null }
  }
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("//")) {
    return { valid: false, value: null }
  }
  const segments = raw.split("/")
  if (segments.some((seg) => seg === "." || seg === "..")) {
    return { valid: false, value: null }
  }

  const canonical =
    raw.length > 1 && raw.endsWith("/") ? raw.slice(0, -1) : raw
  if (!DESKTOP_NEXT_PATH_PATTERN.test(canonical)) {
    return { valid: false, value: null }
  }

  return { valid: true, value: canonical }
}

export function buildDesktopAuthDeepLink({ scheme, lang, code, nextPath } = {}) {
  let resolvedScheme = null
  if (scheme !== undefined) {
    if (typeof scheme === "string") {
      const trimmed = scheme.trim()
      if (ALLOWED_DESKTOP_PROTOCOLS.includes(trimmed)) {
        resolvedScheme = trimmed
      }
    }
  } else {
    resolvedScheme = resolveDesktopProtocolScheme()
  }

  if (!resolvedScheme) return null

  const safeCode = typeof code === "string" ? code.trim() : ""
  if (!safeCode) return null

  const normalizedLang = String(lang || "")
    .trim()
    .toLowerCase()
  const resolvedLang = DESKTOP_LANGS.includes(normalizedLang)
    ? normalizedLang
    : "vi"

  const normalizedNext = normalizeDesktopNextPath(nextPath)
  if (!normalizedNext.valid) return null

  const params = new URLSearchParams()
  params.set("code", safeCode)
  params.set("lang", resolvedLang)
  if (normalizedNext.value) {
    params.set("next", normalizedNext.value)
  }

  return `${resolvedScheme}://auth?${params.toString()}`
}

export function isDesktopWorkspaceWindow({ bridge } = {}) {
  const desktopBridge =
    bridge !== undefined
      ? bridge
      : typeof window !== "undefined"
        ? window.catspeakDesktop
        : undefined
  if (!isCatspeakDesktop({ bridge: desktopBridge })) return false
  const role = desktopBridge?.windowRole ?? desktopBridge?.windows?.role
  return role === "workspace"
}

export async function openDesktopClassroom({
  roomId,
  langCode,
  navigate,
  bridge,
} = {}) {
  const safeRoomId = String(roomId ?? "").trim()
  const rawLang = String(langCode || "")
    .trim()
    .toLowerCase()
  const lang = DESKTOP_LANGS.includes(rawLang) ? rawLang : "en"
  const fallbackPath = `/${encodeURIComponent(lang)}/meet/${encodeURIComponent(safeRoomId)}`

  const desktopBridge =
    bridge !== undefined
      ? bridge
      : typeof window !== "undefined"
        ? window.catspeakDesktop
        : undefined

  const canPopOut =
    Boolean(safeRoomId) &&
    isDesktopWorkspaceWindow({ bridge: desktopBridge }) &&
    typeof desktopBridge?.windows?.openClassroom === "function"

  if (canPopOut) {
    try {
      if (typeof desktopBridge.windows.getState === "function") {
        const state = await desktopBridge.windows.getState()
        const activeClassroomRoom = String(
          state?.activeCallRoomId || state?.classroomRoomId || "",
        )
        const isLiveInClassroom =
          Boolean(state?.hasClassroom) &&
          (state?.activeCallWindowRole === "classroom" ||
            Boolean(state?.classroomRoomId))
        if (
          isLiveInClassroom &&
          activeClassroomRoom === safeRoomId &&
          typeof desktopBridge.windows.focusClassroom === "function"
        ) {
          const focusResult = await desktopBridge.windows.focusClassroom()
          if (!focusResult || focusResult.ok !== false) {
            return { mode: "focused", result: focusResult }
          }
        }
      }

      const openResult = await desktopBridge.windows.openClassroom({
        roomId: safeRoomId,
        lang,
      })
      if (
        openResult?.stayed === true ||
        openResult?.error === "USER_CANCELLED"
      ) {
        return { mode: "cancelled", result: openResult }
      }
      if (!openResult || openResult.ok !== false) {
        return { mode: "classroom", result: openResult }
      }
    } catch {
      // Fall back to in-window navigation when the IPC bridge fails.
    }
  }

  navigate?.(fallbackPath)
  return { mode: "navigate", path: fallbackPath }
}

/** Only a real https URL may become a download href in the launcher. */
export function isSafeHttpsUrl(url) {
  try {
    const parsed = new URL(String(url || ""))
    return parsed.protocol === "https:"
  } catch {
    return false
  }
}
