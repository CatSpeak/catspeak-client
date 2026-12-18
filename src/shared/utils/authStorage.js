const AUTH_STORAGE_MODE_KEY = "catspeak_auth_storage"

function safeGet(storage, key) {
  try {
    if (!storage) return null
    return storage.getItem(key)
  } catch {
    return null
  }
}

function safeSet(storage, key, value) {
  try {
    if (!storage) return
    storage.setItem(key, value)
  } catch {
    /* ignore storage quota / privacy mode errors */
  }
}

function safeRemove(storage, key) {
  try {
    if (!storage) return
    storage.removeItem(key)
  } catch {
    /* ignore storage errors */
  }
}

function getLocalStorage() {
  return typeof localStorage !== "undefined" ? localStorage : null
}

function getSessionStorage() {
  return typeof sessionStorage !== "undefined" ? sessionStorage : null
}

/**
 * Returns "session" when the user signed in with "Remember me" unchecked,
 * otherwise "local" (default persistent mode).
 */
export function getAuthStorageMode() {
  const ss = getSessionStorage()
  const ls = getLocalStorage()
  if (safeGet(ss, AUTH_STORAGE_MODE_KEY) === "session") {
    return "session"
  }
  if (!safeGet(ls, "token") && !safeGet(ls, "refreshToken") && (safeGet(ss, "token") || safeGet(ss, "refreshToken"))) {
    return "session"
  }
  return "local"
}

/**
 * Reads an auth key ("token", "refreshToken", "user") from the active storage
 * first, falling back to the alternate storage so credentials are never missed.
 */
export function getAuthItem(key) {
  const ls = getLocalStorage()
  const ss = getSessionStorage()
  if (getAuthStorageMode() === "session") {
    return safeGet(ss, key) ?? safeGet(ls, key)
  }
  return safeGet(ls, key) ?? safeGet(ss, key)
}

/**
 * Persists credentials to localStorage (remember !== false) or sessionStorage
 * (remember === false). When `remember` is omitted (e.g. token refresh or
 * profile hydration), preserves the currently active storage mode.
 */
export function persistAuthCredentials({ user, token, refreshToken, remember } = {}) {
  const ls = getLocalStorage()
  const ss = getSessionStorage()

  let mode = getAuthStorageMode()
  if (remember === false) {
    mode = "session"
    safeSet(ss, AUTH_STORAGE_MODE_KEY, "session")
    safeRemove(ls, "user")
    safeRemove(ls, "token")
    safeRemove(ls, "refreshToken")
  } else if (remember === true) {
    mode = "local"
    safeRemove(ss, AUTH_STORAGE_MODE_KEY)
    safeRemove(ss, "user")
    safeRemove(ss, "token")
    safeRemove(ss, "refreshToken")
  }

  const target = mode === "session" ? ss : ls
  if (user) safeSet(target, "user", JSON.stringify(user))
  if (token) safeSet(target, "token", token)
  if (refreshToken) safeSet(target, "refreshToken", refreshToken)
}

/** Clears auth credentials from both localStorage and sessionStorage. */
export function clearAuthCredentialsStorage() {
  const ls = getLocalStorage()
  const ss = getSessionStorage()

  safeRemove(ls, "user")
  safeRemove(ls, "token")
  safeRemove(ls, "refreshToken")
  safeRemove(ls, "ai_guest_token")
  safeRemove(ls, "ai_guest_id")

  safeRemove(ss, "user")
  safeRemove(ss, "token")
  safeRemove(ss, "refreshToken")
  safeRemove(ss, AUTH_STORAGE_MODE_KEY)
  safeRemove(ss, "catspeak_active_inchat_call_session")
  safeRemove(ss, "catspeak_just_registered")
}
