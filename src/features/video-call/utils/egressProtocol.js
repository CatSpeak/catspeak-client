import { hasControlCharacter } from "@/shared/utils/safeUrl"

export const EGRESS_ASSET_TOKEN_HEADER = "X-Egress-Asset-Token"
export const EGRESS_POLL_ACTIVE_MS = 5000
export const EGRESS_POLL_IDLE_MS = 10000
export const EGRESS_START_FALLBACK_MS = 2500
export const EGRESS_MAX_CACHED_BLOBS = 12

const LOCAL_EGRESS_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "::1",
  "[::1]",
])

const getApiBaseUrl = () =>
  String(import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/+$/, "")

const isValidEgressAssetToken = (value) =>
  typeof value === "string" &&
  value.trim().length > 0 &&
  !hasControlCharacter(value)

const isValidPositiveSessionId = (value) =>
  Number.isInteger(value) && value > 0

/**
 * Parse and strictly validate LiveKit Egress query parameters.
 * Fails closed on control characters, backslashes, protocol-relative URLs,
 * embedded credentials, or non-TLS protocols on non-local hosts.
 */
export function parseEgressQueryParams(search = "") {
  const params = new URLSearchParams(typeof search === "string" ? search : "")

  const rawUrl = params.get("url")
  if (typeof rawUrl !== "string") {
    return { valid: false, reason: "missing-url" }
  }
  if (hasControlCharacter(rawUrl)) {
    return { valid: false, reason: "invalid-url" }
  }
  const urlCandidate = rawUrl.trim()
  if (
    !urlCandidate ||
    urlCandidate.includes("\\") ||
    urlCandidate.startsWith("//")
  ) {
    return { valid: false, reason: "invalid-url" }
  }

  let parsedUrl
  try {
    parsedUrl = new URL(urlCandidate)
  } catch {
    return { valid: false, reason: "invalid-url" }
  }

  if (parsedUrl.username || parsedUrl.password) {
    return { valid: false, reason: "invalid-url-userinfo" }
  }

  const protocol = parsedUrl.protocol.toLowerCase()
  const hostname = parsedUrl.hostname.toLowerCase()
  const isSecureProtocol = protocol === "wss:" || protocol === "https:"
  const isLocalInsecureProtocol =
    (protocol === "ws:" || protocol === "http:") &&
    LOCAL_EGRESS_HOSTS.has(hostname)

  if (!isSecureProtocol && !isLocalInsecureProtocol) {
    return { valid: false, reason: "unsupported-url-protocol" }
  }

  const rawToken = params.get("token")
  if (typeof rawToken !== "string") {
    return { valid: false, reason: "missing-token" }
  }
  if (hasControlCharacter(rawToken)) {
    return { valid: false, reason: "invalid-token" }
  }
  const token = rawToken.trim()
  if (!token) {
    return { valid: false, reason: "invalid-token" }
  }

  const rawSessionId = params.get("sessionId")
  let sessionId = null
  if (rawSessionId !== null && rawSessionId.trim() !== "") {
    const trimmedSessionId = rawSessionId.trim()
    if (!/^\d+$/.test(trimmedSessionId)) {
      return { valid: false, reason: "invalid-session-id" }
    }
    const parsedSessionId = Number(trimmedSessionId)
    if (!Number.isSafeInteger(parsedSessionId) || parsedSessionId <= 0) {
      return { valid: false, reason: "invalid-session-id" }
    }
    sessionId = parsedSessionId
  }

  const rawAssetToken = params.get("egressAssetToken")
  let egressAssetToken = null
  if (rawAssetToken !== null && rawAssetToken.trim() !== "") {
    if (hasControlCharacter(rawAssetToken)) {
      return { valid: false, reason: "invalid-asset-token" }
    }
    egressAssetToken = rawAssetToken.trim()
  }

  const rawLayout = params.get("layout")
  let layout = "speaker-dark"
  if (rawLayout !== null && rawLayout.trim() !== "") {
    if (hasControlCharacter(rawLayout)) {
      return { valid: false, reason: "invalid-layout" }
    }
    layout = rawLayout.trim()
  }

  return {
    valid: true,
    url: parsedUrl.toString(),
    token,
    layout,
    sessionId,
    egressAssetToken,
  }
}

// WHY (2027-01-02 / egress-console-drop): Production Vite builds enable
// `esbuild.drop = ["console", "debugger"]`, which strips direct `console.log(...)`
// calls. LiveKit Egress relies on Chrome CDP Runtime.consoleAPICalled for
// "START_RECORDING" and "END_RECORDING", so resolve console dynamically.
const emitEgressConsoleMarker = (marker) => {
  const consoleKey = ["con", "sole"].join("")
  const hostConsole =
    typeof globalThis !== "undefined" ? Reflect.get(globalThis, consoleKey) : null
  const logFn = hostConsole ? Reflect.get(hostConsole, "log") : null
  if (typeof logFn === "function") {
    logFn.call(hostConsole, marker)
  }
}

export function signalEgressStartRecording() {
  if (typeof window !== "undefined" && typeof window.START_RECORDING === "function") {
    window.START_RECORDING()
  }
  emitEgressConsoleMarker("START_RECORDING")
}

export function signalEgressEndRecording() {
  if (typeof window !== "undefined" && typeof window.END_RECORDING === "function") {
    window.END_RECORDING()
  }
  emitEgressConsoleMarker("END_RECORDING")
}

export async function fetchEgressPresentationState({
  sessionId,
  egressAssetToken,
  signal,
} = {}) {
  if (
    !isValidPositiveSessionId(sessionId) ||
    !isValidEgressAssetToken(egressAssetToken)
  ) {
    return null
  }

  const url = `${getApiBaseUrl()}/livekit/sessions/${encodeURIComponent(sessionId)}/presentation/egress/state`
  const init = {
    method: "GET",
    headers: {
      [EGRESS_ASSET_TOKEN_HEADER]: egressAssetToken.trim(),
    },
  }
  if (signal !== undefined) init.signal = signal

  const response = await fetch(url, init)
  if (!response || !response.ok) return null

  const json = await response.json()
  return json?.data ?? json ?? null
}

const isRasterImageMime = (mime) => {
  const normalized = String(mime || "")
    .split(";")[0]
    .trim()
    .toLowerCase()
  return normalized.startsWith("image/") && !normalized.startsWith("image/svg+xml")
}

export async function fetchEgressSlideBlobUrl({
  sessionId,
  pageIndex,
  deckId,
  egressAssetToken,
  signal,
} = {}) {
  if (
    !isValidPositiveSessionId(sessionId) ||
    !isValidEgressAssetToken(egressAssetToken) ||
    !Number.isInteger(pageIndex) ||
    pageIndex < 1
  ) {
    return null
  }

  const basePath = `${getApiBaseUrl()}/livekit/sessions/${encodeURIComponent(sessionId)}/presentation/egress/pages/${encodeURIComponent(pageIndex)}`
  const query =
    deckId !== undefined && deckId !== null && String(deckId).trim() !== ""
      ? `?deckId=${encodeURIComponent(String(deckId).trim())}`
      : ""

  const init = {
    method: "GET",
    headers: {
      [EGRESS_ASSET_TOKEN_HEADER]: egressAssetToken.trim(),
    },
  }
  if (signal !== undefined) init.signal = signal

  const response = await fetch(`${basePath}${query}`, init)
  if (!response || !response.ok) return null

  const headerMime = response.headers?.get?.("content-type")
  if (!isRasterImageMime(headerMime)) return null

  const blob = await response.blob()
  if (blob?.type && !isRasterImageMime(blob.type)) return null

  return URL.createObjectURL(blob)
}
