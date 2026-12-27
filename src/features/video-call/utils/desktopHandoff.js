import {
  buildDesktopAuthDeepLink,
  buildDesktopDeepLink,
  getProtocolScheme,
  normalizeDesktopNextPath,
  resolveDesktopProtocolScheme,
} from "./desktopBridge.js"

export const HANDOFF_LANGUAGES = ["vi", "en", "ja", "zh"]

export const HANDOFF_PURPOSES = {
  room: "room",
  auth: "auth",
}

export const HANDOFF_ROOM_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/

export const HANDOFF_ERROR_KINDS = {
  invalid: "invalid",
  expired: "expired",
  used: "used",
  notAllowed: "notAllowed",
  rateLimited: "rateLimited",
  network: "network",
  server: "server",
  unknown: "unknown",
}

const ERROR_META = {
  [HANDOFF_ERROR_KINDS.invalid]: {
    titleKey: "invalidTitle",
    messageKey: "invalidMessage",
  },
  [HANDOFF_ERROR_KINDS.expired]: {
    titleKey: "expiredTitle",
    messageKey: "expiredMessage",
  },
  [HANDOFF_ERROR_KINDS.used]: {
    titleKey: "usedTitle",
    messageKey: "usedMessage",
  },
  [HANDOFF_ERROR_KINDS.notAllowed]: {
    titleKey: "notAllowedTitle",
    messageKey: "notAllowedMessage",
  },
  [HANDOFF_ERROR_KINDS.rateLimited]: {
    titleKey: "rateLimitedTitle",
    messageKey: "rateLimitedMessage",
  },
  [HANDOFF_ERROR_KINDS.network]: {
    titleKey: "networkTitle",
    messageKey: "networkMessage",
  },
  [HANDOFF_ERROR_KINDS.server]: {
    titleKey: "serverTitle",
    messageKey: "serverMessage",
  },
  [HANDOFF_ERROR_KINDS.unknown]: {
    titleKey: "unknownTitle",
    messageKey: "unknownMessage",
  },
}

const RETRYABLE_ERROR_KINDS = new Set([
  HANDOFF_ERROR_KINDS.rateLimited,
  HANDOFF_ERROR_KINDS.network,
  HANDOFF_ERROR_KINDS.server,
  HANDOFF_ERROR_KINDS.unknown,
])

const SERVER_ERROR_CODES = {
  AUTH_DESKTOP_LAUNCH_CODE_INVALID: HANDOFF_ERROR_KINDS.invalid,
  AUTH_DESKTOP_LAUNCH_CODE_EXPIRED: HANDOFF_ERROR_KINDS.expired,
  AUTH_DESKTOP_LAUNCH_CODE_ALREADY_USED: HANDOFF_ERROR_KINDS.used,
  AUTH_DESKTOP_LAUNCH_CODE_RATE_LIMITED: HANDOFF_ERROR_KINDS.rateLimited,
  AUTH_DESKTOP_ROOM_NOT_ALLOWED: HANDOFF_ERROR_KINDS.notAllowed,
}

/**
 * Deep link for the desktop handoff. The scheme comes from the API release
 * payload so a staging web build always targets the staging app.
 */
export function buildHandoffDeepLink({ release, roomId, lang, code } = {}) {
  return buildDesktopDeepLink({
    scheme: getProtocolScheme(release),
    roomId,
    lang,
    code,
  })
}

/**
 * Deep link for the roomless auth handoff. Fails closed (returns null) if
 * neither the API release nor VITE_DESKTOP_PROTOCOL resolves to an allowlisted
 * scheme so staging never silently targets production.
 */
export function buildAuthHandoffDeepLink({ release, lang, code, nextPath } = {}) {
  const scheme = resolveDesktopProtocolScheme(release)
  if (!scheme) return null
  return buildDesktopAuthDeepLink({ scheme, lang, code, nextPath })
}

/**
 * Parses `/desktop/handoff?purpose=room|auth&code=...&lang=...&roomId=...&next=...`.
 * Validates every field before calling the API so broken or forged links never
 * burn a rate-limit slot or leak into post-auth redirects.
 */
export function parseHandoffSearch(search) {
  const raw = String(search || "")
  const params = new URLSearchParams(raw.startsWith("?") ? raw.slice(1) : raw)

  const rawPurpose = (params.get("purpose") || "").trim().toLowerCase()
  const purpose = rawPurpose || HANDOFF_PURPOSES.room
  const code = (params.get("code") || "").trim()
  const roomId = (params.get("roomId") || "").trim()
  const rawNext = params.get("next")
  const rawLang = (params.get("lang") || "").trim().toLowerCase()
  const lang = HANDOFF_LANGUAGES.includes(rawLang) ? rawLang : "vi"

  if (
    purpose !== HANDOFF_PURPOSES.room &&
    purpose !== HANDOFF_PURPOSES.auth
  ) {
    return {
      purpose,
      code,
      roomId,
      lang,
      nextPath: null,
      valid: false,
      error: "invalidPurpose",
    }
  }

  if (!code || code.length > 128) {
    return {
      purpose,
      code,
      roomId,
      lang,
      nextPath: null,
      valid: false,
      error: "missingCode",
    }
  }

  if (purpose === HANDOFF_PURPOSES.auth) {
    if (roomId) {
      return {
        purpose,
        code,
        roomId,
        lang,
        nextPath: null,
        valid: false,
        error: "unexpectedRoomId",
      }
    }
    const normalizedNext = normalizeDesktopNextPath(rawNext)
    if (!normalizedNext.valid) {
      return {
        purpose,
        code,
        roomId: "",
        lang,
        nextPath: null,
        valid: false,
        error: "invalidNextPath",
      }
    }
    return {
      purpose: HANDOFF_PURPOSES.auth,
      code,
      roomId: "",
      lang,
      nextPath: normalizedNext.value,
      valid: true,
      error: null,
    }
  }

  // purpose === "room"
  if (rawNext !== null && rawNext !== "") {
    return {
      purpose,
      code,
      roomId,
      lang,
      nextPath: null,
      valid: false,
      error: "invalidNextPath",
    }
  }
  if (!roomId) {
    return {
      purpose,
      code,
      roomId,
      lang,
      nextPath: null,
      valid: false,
      error: "missingRoomId",
    }
  }
  if (!HANDOFF_ROOM_ID_PATTERN.test(roomId)) {
    return {
      purpose,
      code,
      roomId,
      lang,
      nextPath: null,
      valid: false,
      error: "invalidRoomId",
    }
  }

  return {
    purpose: HANDOFF_PURPOSES.room,
    code,
    roomId,
    lang,
    nextPath: null,
    valid: true,
    error: null,
  }
}

/**
 * Resolves the post-exchange destination path for both room and auth handoffs.
 */
export function resolveHandoffRedirectPath(parsed, auth) {
  const lang = HANDOFF_LANGUAGES.includes(parsed?.lang) ? parsed.lang : "vi"
  if (parsed?.purpose === HANDOFF_PURPOSES.auth) {
    if (parsed.nextPath) {
      const check = normalizeDesktopNextPath(parsed.nextPath)
      if (check.valid && check.value) return check.value
    }
    const accountType = auth?.accountType ?? auth?.user?.accountType ?? ""
    const isTeacher =
      String(accountType).toLowerCase() === "teacher" ||
      auth?.isTeacherAccount === true ||
      auth?.user?.isTeacherAccount === true
    return isTeacher ? "/workspace/dashboard" : `/${lang}/community`
  }

  if (parsed?.roomId && HANDOFF_ROOM_ID_PATTERN.test(parsed.roomId)) {
    return `/${lang}/meet/${parsed.roomId}`
  }

  return `/${lang}/community`
}

export function classifyHandoffError(error) {
  const status = error?.status
  if (status === "FETCH_ERROR" || status === "TIMEOUT_ERROR")
    return HANDOFF_ERROR_KINDS.network

  const errorCode = error?.data?.errorCode || error?.data?.code
  if (SERVER_ERROR_CODES[errorCode]) return SERVER_ERROR_CODES[errorCode]

  if (status === 429) return HANDOFF_ERROR_KINDS.rateLimited
  if (status === 409) return HANDOFF_ERROR_KINDS.used
  if (status === 403) return HANDOFF_ERROR_KINDS.notAllowed
  if (typeof status === "number" && status >= 500)
    return HANDOFF_ERROR_KINDS.server

  return HANDOFF_ERROR_KINDS.unknown
}

export function getHandoffErrorMeta(kind) {
  return ERROR_META[kind] || ERROR_META[HANDOFF_ERROR_KINDS.unknown]
}

export function isRetryableHandoffError(kind) {
  return RETRYABLE_ERROR_KINDS.has(kind)
}

const inFlightExchanges = new Map()

/**
 * Single-flight guard for the one-time code: React StrictMode mounts the page
 * twice in development, but the same code must only reach the API once.
 */
export function runHandoffExchangeOnce(code, factory) {
  const key = String(code || "")
  if (!key) return Promise.resolve(undefined)

  const existing = inFlightExchanges.get(key)
  if (existing) return existing

  let promise
  try {
    promise = Promise.resolve(factory())
  } catch (error) {
    promise = Promise.reject(error)
  }
  inFlightExchanges.set(key, promise)
  const cleanup = () => {
    if (inFlightExchanges.get(key) === promise) inFlightExchanges.delete(key)
  }
  promise.then(cleanup, cleanup)
  return promise
}
