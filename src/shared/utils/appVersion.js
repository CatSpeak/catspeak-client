const RELOAD_STORAGE_KEY = "catspeak_version_reload"
const PRELOAD_COOLDOWN_MS = 30_000
const CHECK_THROTTLE_MS = 30_000
const POLL_INTERVAL_MS = 120_000

const CHUNK_ERROR_PATTERN =
  /dynamically imported module|Loading chunk|Importing a module script failed/i

let initialized = false
let inActiveCall = false
let lastCheckAt = 0
let inFlightCheck = null
let activeCheckFn = null
let cleanupGuard = null
let pollTimer = null

export const getAppBuildId = () => {
  try {
    // eslint-disable-next-line no-undef
    return typeof __APP_BUILD__ === "string" ? __APP_BUILD__ : ""
  } catch {
    return ""
  }
}

export const isChunkLoadError = (error) =>
  CHUNK_ERROR_PATTERN.test(String(error?.message || error || ""))

export const setAppInActiveCall = (active) => {
  const wasInCall = inActiveCall
  inActiveCall = Boolean(active)
  if (wasInCall && !inActiveCall && initialized) {
    const check = activeCheckFn || checkForAppUpdate
    void check({ force: true })
  }
}

export const isAppInActiveCall = () => inActiveCall

function readReloadRecord() {
  try {
    const raw = window.sessionStorage.getItem(RELOAD_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === "object" ? parsed : null
  } catch {
    return null
  }
}

function writeReloadRecord(targetBuild) {
  try {
    window.sessionStorage.setItem(
      RELOAD_STORAGE_KEY,
      JSON.stringify({ build: targetBuild, ts: Date.now() }),
    )
  } catch {
    // Storage may be blocked in strict privacy modes; fail gracefully.
  }
}

/**
 * Reloads once to fetch the latest index.html + hashed chunks after a deploy.
 * Never reloads mid-call and prevents infinite reload loops via sessionStorage.
 */
export const reloadForNewVersion = (targetBuild = "preload") => {
  if (typeof window === "undefined" || inActiveCall) return false

  const record = readReloadRecord()
  const now = Date.now()
  if (targetBuild === "preload") {
    if (record?.build === "preload" && now - (record.ts || 0) < PRELOAD_COOLDOWN_MS) {
      return false
    }
  } else if (record?.build === targetBuild) {
    return false
  }

  writeReloadRecord(targetBuild)
  window.location.reload()
  return true
}

export const checkForAppUpdate = async ({
  reloadIfStale = true,
  force = false,
  buildId = getAppBuildId(),
  fetchImpl = typeof fetch === "function" ? fetch : null,
} = {}) => {
  if (!buildId || !fetchImpl || typeof window === "undefined") {
    return { stale: false, remoteBuild: null, reloaded: false }
  }

  const now = Date.now()
  if (!force && now - lastCheckAt < CHECK_THROTTLE_MS) {
    return { stale: false, remoteBuild: null, reloaded: false }
  }
  if (inFlightCheck) return inFlightCheck

  lastCheckAt = now
  inFlightCheck = (async () => {
    try {
      const res = await fetchImpl(`/version.json?t=${now}`, {
        cache: "no-store",
        credentials: "same-origin",
      })
      if (!res?.ok) return { stale: false, remoteBuild: null, reloaded: false }
      const data = await res.json()
      const remoteBuild =
        typeof data?.build === "string" && data.build.trim()
          ? data.build.trim()
          : null
      if (!remoteBuild || remoteBuild === buildId) {
        return { stale: false, remoteBuild, reloaded: false }
      }
      const reloaded =
        reloadIfStale && !inActiveCall
          ? reloadForNewVersion(remoteBuild)
          : false
      return { stale: true, remoteBuild, reloaded }
    } catch {
      return { stale: false, remoteBuild: null, reloaded: false }
    } finally {
      inFlightCheck = null
    }
  })()

  return inFlightCheck
}

export const initAppVersionGuard = ({
  checkFn = checkForAppUpdate,
  pollIntervalMs = POLL_INTERVAL_MS,
} = {}) => {
  if (initialized || typeof window === "undefined") return
  initialized = true
  activeCheckFn = checkFn

  const onPreloadError = (event) => {
    if (inActiveCall) return
    const triggered = reloadForNewVersion("preload")
    if (triggered && typeof event?.preventDefault === "function") {
      event.preventDefault()
    }
  }

  const onPageShow = (event) => {
    if (event?.persisted) {
      checkFn({ force: true })
    }
  }

  // Covers macOS Cmd+Tab / multi-window focus where visibilitychange does not fire.
  const onFocus = () => {
    if (!inActiveCall) {
      checkFn()
    }
  }

  const onVisibilityChange = () => {
    if (document.visibilityState === "visible") {
      checkFn()
    }
  }

  window.addEventListener("vite:preloadError", onPreloadError)
  window.addEventListener("pageshow", onPageShow)
  window.addEventListener("focus", onFocus)

  const hasDocument = typeof document !== "undefined"
  if (hasDocument) {
    document.addEventListener("visibilitychange", onVisibilityChange)
  }

  if (pollIntervalMs > 0) {
    pollTimer = setInterval(() => {
      if (inActiveCall) return
      if (hasDocument && document.visibilityState !== "visible") return
      checkFn()
    }, pollIntervalMs)
  }

  cleanupGuard = () => {
    window.removeEventListener("vite:preloadError", onPreloadError)
    window.removeEventListener("pageshow", onPageShow)
    window.removeEventListener("focus", onFocus)
    if (hasDocument) {
      document.removeEventListener("visibilitychange", onVisibilityChange)
    }
    if (pollTimer !== null) {
      clearInterval(pollTimer)
      pollTimer = null
    }
  }
}

export const __resetAppVersionGuardForTests = () => {
  if (cleanupGuard) {
    cleanupGuard()
    cleanupGuard = null
  }
  initialized = false
  inActiveCall = false
  lastCheckAt = 0
  inFlightCheck = null
  activeCheckFn = null
  if (pollTimer !== null) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}
