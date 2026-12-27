import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react"
import { decodeJwtPayload, setCredentials, logout } from "../slices/authSlice"
import { setServerDown, setServerUp } from "../slices/serverStatusSlice"
import { checkIsServerHealthy } from "@/shared/utils/healthCheck"
import { isBrowserOffline } from "@/shared/utils/networkStatus"
import { getBrowserTimeZone } from "@/shared/constants/timezones"
import { getAuthItem } from "@/shared/utils/authStorage"
import { defaultParamsSerializer } from "./utils/paramsSerializer"
import {
  buildRateLimitErrorData,
  isFatalTokenRevocationError,
  parseRetryAfterSeconds,
} from "./utils/rateLimit"
import {
  savePendingAutoCrashReport,
  flushPendingAutoCrashReport,
} from "@/shared/utils/telemetry/autoCrashSync"

// ─── Helpers ────────────────────────────────────────────────────────
const AUTH_LOG = "[Auth]"

/** Seconds until the token expires (negative = already expired) */
export function tokenSecondsRemaining(token) {
  if (!token) return -1
  const payload = decodeJwtPayload(token)
  if (!payload?.exp) return -1
  return payload.exp - Date.now() / 1000
}

// How many seconds before expiry we proactively refresh (300 = 5 minutes before expiry)
export const PROACTIVE_REFRESH_BUFFER = 300

// Hard request ceiling for every API slice. Implemented as a fetch wrapper
// instead of `fetchBaseQuery({ timeout })`: RTK's timeout adds its unbound
// `AbortController.abort` as an abort listener, which throws inside happy-dom
// (`Cannot read properties of undefined (reading 'Symbol(abort)')`) and turns
// authApi.test.js into an unhandled rejection. Promise.race keeps the 15s
// ceiling without touching AbortSignal internals.
export const REQUEST_TIMEOUT_MS = 15000
// AI endpoints (room-chat, speaking evaluation) may chain Groq -> Gemini fallback
// (up to 4 sequential LLM calls + Core API context lookup), so give them a
// dedicated ceiling without loosening standard REST endpoints.
export const AI_REQUEST_TIMEOUT_MS = 45000
// FormData file uploads (Lecture Hall materials, assignments, payment proofs)
// up to 50MB+ need a 5-minute ceiling so slow connections never hit the 15s
// standard REST timeout.
export const UPLOAD_TIMEOUT_MS = 300000
export const REQUEST_TIMEOUT_SENTINEL = "CATSPEAK_REQUEST_TIMEOUT"

export function isFormDataArgs(args) {
  return (
    typeof FormData !== "undefined" &&
    Boolean(args && typeof args === "object" && args.body instanceof FormData)
  )
}

export function isMultipartRequest(input, init) {
  if (typeof FormData !== "undefined" && init?.body instanceof FormData) {
    return true
  }
  if (typeof Request !== "undefined" && input instanceof Request) {
    const contentType = input.headers?.get?.("content-type") || ""
    if (/^multipart\/form-data\b/i.test(contentType)) {
      return true
    }
  }
  if (init?.headers) {
    try {
      const headers = new Headers(init.headers)
      const contentType = headers.get("content-type") || ""
      if (/^multipart\/form-data\b/i.test(contentType)) {
        return true
      }
    } catch {
      // Ignore malformed header bags.
    }
  }
  return false
}

export function createFetchWithTimeout(timeoutMs = REQUEST_TIMEOUT_MS) {
  return function fetchWithConfiguredTimeout(input, init) {
    const effectiveTimeoutMs = isMultipartRequest(input, init)
      ? Math.max(timeoutMs, UPLOAD_TIMEOUT_MS)
      : timeoutMs
    let timeoutId
    const timeoutPromise = new Promise((_, reject) => {
      timeoutId = setTimeout(() => {
        reject(new Error(`${REQUEST_TIMEOUT_SENTINEL}:${effectiveTimeoutMs}`))
      }, effectiveTimeoutMs)
    })

    // `Promise.resolve().then` turns a synchronous fetch() throw (invalid URL)
    // into a rejection so the race always attaches the timeout handler.
    const fetchPromise = Promise.resolve().then(() => fetch(input, init))

    // `finally` always clears the timer, on success, HTTP error, or timeout.
    return Promise.race([fetchPromise, timeoutPromise]).finally(() => {
      clearTimeout(timeoutId)
    })
  }
}

export const fetchWithTimeout = createFetchWithTimeout(REQUEST_TIMEOUT_MS)
export const fetchAiWithTimeout = createFetchWithTimeout(AI_REQUEST_TIMEOUT_MS)
export const fetchUploadWithTimeout = createFetchWithTimeout(UPLOAD_TIMEOUT_MS)

// ─── Base Query ─────────────────────────────────────────────────────
const prepareCoreHeaders = (headers, { getState, extraOptions }) => {
  if (!extraOptions?.skipAuthHeader) {
    const token = getState().auth.token
    if (token) {
      headers.set("authorization", `Bearer ${token}`)
    }
  }

  // Extract community language from URL (e.g., /zh/cat-speak/...)
  const match = window.location.pathname.match(/^\/([a-z]{2})(?:\/|$)/i)
  if (match) {
    headers.set("X-Community-Lang", match[1])
  }

  // Attach user timezone (e.g. "Asia/Ho_Chi_Minh")
  const userTz = getState()?.auth?.user?.timeZone || getBrowserTimeZone()
  headers.set("X-Time-Zone", userTz)

  // Attach local timezone offset in minutes (JS returns negative for UTC+X, e.g. -420 for UTC+7)
  headers.set(
    "X-Timezone-Offset",
    (-new Date().getTimezoneOffset()).toString(),
  )

  return headers
}

const prepareInstructorHeaders = (headers, { getState, extraOptions }) => {
  if (!extraOptions?.skipAuthHeader) {
    const token = getState().auth.token
    if (token) {
      headers.set("authorization", `Bearer ${token}`)
    }
  }

  const match = window.location.pathname.match(/^\/([a-z]{2})(?:\/|$)/i)
  if (match) {
    headers.set("X-Community-Lang", match[1])
  }

  const userTz = getState()?.auth?.user?.timeZone || getBrowserTimeZone()
  headers.set("X-Time-Zone", userTz)

  headers.set(
    "X-Timezone-Offset",
    (-new Date().getTimezoneOffset()).toString(),
  )

  return headers
}

const baseQuery = fetchBaseQuery({
  baseUrl: import.meta.env.VITE_API_BASE_URL || "/api",
  fetchFn: fetchWithTimeout,
  paramsSerializer: defaultParamsSerializer,
  prepareHeaders: prepareCoreHeaders,
})

export const baseUploadQuery = fetchBaseQuery({
  baseUrl: import.meta.env.VITE_API_BASE_URL || "/api",
  fetchFn: fetchUploadWithTimeout,
  paramsSerializer: defaultParamsSerializer,
  prepareHeaders: prepareCoreHeaders,
})

const instructorBaseQuery = fetchBaseQuery({
  baseUrl: import.meta.env.VITE_INSTRUCTOR_API_BASE_URL || "/api",
  fetchFn: fetchWithTimeout,
  paramsSerializer: defaultParamsSerializer,
  prepareHeaders: prepareInstructorHeaders,
})

export const instructorUploadBaseQuery = fetchBaseQuery({
  baseUrl: import.meta.env.VITE_INSTRUCTOR_API_BASE_URL || "/api",
  fetchFn: fetchUploadWithTimeout,
  paramsSerializer: defaultParamsSerializer,
  prepareHeaders: prepareInstructorHeaders,
})

const aiBaseQuery = fetchBaseQuery({
  baseUrl: import.meta.env.VITE_AI_API_BASE_URL || "/api/ai",
  fetchFn: fetchAiWithTimeout,
  paramsSerializer: defaultParamsSerializer,
  prepareHeaders: (headers, { getState }) => {
    const token = getState().auth.token
    if (token) {
      headers.set("authorization", `Bearer ${token}`)
    }

    const userTz = getState()?.auth?.user?.timeZone || getBrowserTimeZone()
    headers.set("X-Time-Zone", userTz)

    return headers
  },
})

// ─── Refresh logic ──────────────────────────────────────────────────
let refreshPromise = null
const CROSS_TAB_REFRESH_LOCK = "catspeak_auth_refresh_lock"

async function withCrossTabRefreshLock(fn) {
  if (typeof navigator !== "undefined" && typeof navigator.locks?.request === "function") {
    return navigator.locks.request(CROSS_TAB_REFRESH_LOCK, () => fn())
  }
  return fn()
}

function isTimeoutFetchError(err) {
  return (
    err?.status === "TIMEOUT_ERROR" ||
    (err?.status === "FETCH_ERROR" &&
      typeof err?.error === "string" &&
      err.error.includes(REQUEST_TIMEOUT_SENTINEL))
  )
}

/** Expose the in-flight refresh promise so other modules (e.g. SignalR) can wait for it */
export function getRefreshPromise() {
  return refreshPromise
}

/**
 * Attempt to refresh the token. Returns true on success.
 * Uses an in-tab mutex + cross-tab Web Lock (`navigator.locks`) so only one
 * tab refreshes at a time, and always prefers the latest credentials from
 * browser storage over potentially stale in-memory Redux state.
 */
export async function ensureRefresh(
  api,
  extraOptions,
  reason,
  requestToken = null,
) {
  const currentToken = api.getState?.().auth?.token

  // If this request failed with requestToken, but the store's token has ALREADY been updated
  // by another concurrent refresh call, skip initiating a second refresh call.
  if (requestToken && currentToken && currentToken !== requestToken) {
    console.info(
      AUTH_LOG,
      "Token already updated by another call — skipping duplicate refresh",
      { reason },
    )
    return true
  }

  if (refreshPromise) {
    console.info(AUTH_LOG, "Refresh already in progress, waiting…", { reason })
    return refreshPromise
  }

  const tryAdoptFresherStorageCredentials = (baselineToken, baselineRefreshToken) => {
    const latestStorageToken = getAuthItem("token")
    const latestStorageRefresh = getAuthItem("refreshToken")
    if (!latestStorageToken) return false

    const tokenChangedFromRequest =
      Boolean(requestToken) && latestStorageToken !== requestToken
    const tokenChangedFromBaseline =
      Boolean(baselineToken) && latestStorageToken !== baselineToken
    const refreshChangedFromBaseline =
      Boolean(baselineRefreshToken) &&
      Boolean(latestStorageRefresh) &&
      latestStorageRefresh !== baselineRefreshToken

    const isStorageTokenFresh =
      tokenSecondsRemaining(latestStorageToken) > PROACTIVE_REFRESH_BUFFER

    if (
      (tokenChangedFromRequest && isStorageTokenFresh) ||
      ((tokenChangedFromBaseline || refreshChangedFromBaseline) && isStorageTokenFresh)
    ) {
      api.dispatch(
        setCredentials({
          token: latestStorageToken,
          ...(latestStorageRefresh ? { refreshToken: latestStorageRefresh } : {}),
        }),
      )
      console.info(
        AUTH_LOG,
        "Adopted newer credentials rotated by another tab — skipping refresh HTTP call",
        { reason },
      )
      return true
    }

    return false
  }

  const initialAuth = api.getState?.().auth || {}
  const initialToken = initialAuth.token
  const initialRefreshToken = initialAuth.refreshToken

  // Fast path before acquiring cross-tab lock: another tab may already have rotated tokens
  if (tryAdoptFresherStorageCredentials(initialToken, initialRefreshToken)) {
    return true
  }

  refreshPromise = withCrossTabRefreshLock(async () => {
    // Re-check inside cross-tab lock in case another tab rotated while we waited
    if (tryAdoptFresherStorageCredentials(initialToken, initialRefreshToken)) {
      return true
    }

    // Always prefer browser storage (shared across tabs) over in-memory Redux state
    const latestAuth = api.getState?.().auth || {}
    const lsToken = getAuthItem("token") || latestAuth.token
    const lsRefreshToken = getAuthItem("refreshToken") || latestAuth.refreshToken
    const isInCall = Boolean(
      api.getState?.().videoCall?.isInCall ||
        (typeof window !== "undefined" &&
          window.location.pathname.includes("/meet/")),
    )

    if (!lsRefreshToken || !lsToken) {
      if (isInCall) {
        console.warn(
          AUTH_LOG,
          "No refresh token available during active call — suppressing immediate logout",
          { reason },
        )
        return false
      }
      console.warn(AUTH_LOG, "No refresh token available — logging out")
      api.dispatch(logout())
      return false
    }

    console.info(
      AUTH_LOG,
      `Starting token refresh (reason: ${reason}, isInCall: ${isInCall})`,
      `token prefix: ${lsToken?.substring(0, 12)}...`,
      `refreshPrefix: ${lsRefreshToken?.substring(0, 12)}...`,
    )

    const MAX_RETRIES = 2
    let attempt = 0

    while (attempt <= MAX_RETRIES) {
      try {
        const refreshResult = await baseQuery(
          {
            url: "/Auth/refresh-token",
            method: "POST",
            body: { token: lsToken, refreshToken: lsRefreshToken },
          },
          api,
          { ...extraOptions, skipAuthHeader: true },
        )

        if (refreshResult.error) {
          const status = refreshResult.error.status
          const errData = refreshResult.error.data

          // Timeout and HTTP 429 are transient contention/network issues:
          // NEVER log the user out or wipe refreshToken.
          if (isTimeoutFetchError(refreshResult.error) || status === 429) {
            console.warn(
              AUTH_LOG,
              `Refresh encountered transient ${status === 429 ? "HTTP 429" : "timeout"} — preserving session`,
              { reason, isInCall },
            )
            return false
          }

          const isServerError =
            status === "FETCH_ERROR" ||
            (typeof status === "number" && status >= 500)

          // Mạng của người học đang rớt: không thử lại, không gắn cờ máy chủ lỗi.
          if (isServerError && isBrowserOffline()) {
            console.warn(
              AUTH_LOG,
              `Refresh failed offline (${status}) — client network down, skipping server-down flag`,
            )
            return false
          }

          if (isServerError && attempt < MAX_RETRIES) {
            attempt++
            console.warn(
              AUTH_LOG,
              `Refresh attempt ${attempt} failed with ${status}. Retrying in ${attempt * 1000}ms...`,
            )
            await new Promise((res) => setTimeout(res, attempt * 1000))
            continue
          }

          if (isServerError) {
            const isHealthy = await checkIsServerHealthy()
            if (!isHealthy) {
              console.warn(
                AUTH_LOG,
                `Refresh failed with server/network error (${status}) — server down, skipping logout`,
                { reason },
              )
              api.dispatch(setServerDown())
              return false
            }

            console.warn(
              AUTH_LOG,
              `Refresh failed with server error (${status}) but server is healthy`,
              { reason, isInCall },
            )
            if (isInCall || reason === "call-heartbeat" || reason === "proactive") {
              return false
            }
            api.dispatch(logout())
            return false
          }

          // Only keep active call alive for transient errors; force logout on fatal revocation
          const isFatalRevocation = isFatalTokenRevocationError(errData)

          if (isInCall && !isFatalRevocation) {
            console.warn(
              AUTH_LOG,
              `Refresh returned status ${status} while in active call — suppressing logout to protect call`,
              { reason, errData },
            )
            return false
          }

          if (isFatalRevocation) {
            console.error(
              AUTH_LOG,
              "Fatal token revocation/reuse detected during refresh — logging out",
              { reason, errData },
            )
            api.dispatch(logout())
            return false
          }

          const remaining = tokenSecondsRemaining(lsToken)
          // If token is still valid or it's a proactive / heartbeat refresh, NEVER logout
          if (reason === "proactive" || reason === "call-heartbeat" || remaining > 0) {
            console.warn(
              AUTH_LOG,
              `Refresh returned status ${status} during ${reason} check, but access token is still valid (${Math.round(remaining)}s remaining) — skipping premature logout`,
              { reason },
            )
            return false
          }

          console.error(
            AUTH_LOG,
            `Refresh failed with status ${status} — logging out`,
            { reason, errData },
          )
          api.dispatch(logout())
          return false
        }

        const payload = refreshResult.data?.data || refreshResult.data
        if (payload?.token) {
          api.dispatch(setCredentials(payload))
          console.info(
            AUTH_LOG,
            "Token refresh successful — new credentials stored",
          )
          return true
        }

        console.error(AUTH_LOG, "Refresh returned no data", {
          reason,
          isInCall,
        })
        if (!isInCall) {
          api.dispatch(logout())
        }
        return false
      } catch (err) {
        if (
          typeof err?.message === "string" &&
          err.message.includes(REQUEST_TIMEOUT_SENTINEL)
        ) {
          console.warn(
            AUTH_LOG,
            "Refresh timed out — preserving session without logout",
            { reason, isInCall },
          )
          return false
        }

        if (attempt < MAX_RETRIES) {
          attempt++
          console.warn(
            AUTH_LOG,
            `Refresh threw exception on attempt ${attempt}. Retrying in ${attempt * 1000}ms...`,
            err,
          )
          await new Promise((res) => setTimeout(res, attempt * 1000))
          continue
        }

        console.error(AUTH_LOG, "Refresh threw an exception — logging out", {
          reason,
          err,
          isInCall,
        })
        if (!isInCall && reason !== "proactive" && reason !== "call-heartbeat") {
          api.dispatch(logout())
        }
        return false
      }
    }

    return false
  }).finally(() => {
    refreshPromise = null
  })

  return refreshPromise
}

/**
 * Higher-order baseQuery function that adds proactive token refresh,
 * 401 interceptor mutex re-authentication, and server health check handling.
 */
export function createReauthBaseQuery(queryResolver) {
  return async (args, api, extraOptions) => {
    const url = typeof args === "string" ? args : args?.url
    const isAuthEndpoint =
      url === "/Auth/refresh-token" || url === "/Auth/login"
    // The desktop exchange is anonymous and single-use: never rotate (or
    // logout) the browser session while trading the code for desktop tokens.
    const isDesktopLaunchExchange = url === "/auth/desktop-launch-exchange"
    // Switch carries a refreshToken in its *body* that is captured at call
    // time. A proactive refresh right before the switch would rotate that
    // token (revoking the one in the body) and force the switch into the
    // 5-min grace path. Skip proactive refresh for switch so the body and
    // the Authorization header stay in sync — the 401 retry below (with
    // server-side grace handling) still recovers if the JWT was already
    // expired.
    const isSwitchEndpoint = url === "/Auth/switch-account-type"
    const shouldProactiveRefresh =
      !isAuthEndpoint &&
      !isSwitchEndpoint &&
      !isDesktopLaunchExchange &&
      !extraOptions?.skipAuthHeader

    const requestToken = api.getState().auth.token

    // ── Proactive refresh: if token is close to expiring, refresh first ──
    if (shouldProactiveRefresh && requestToken) {
      const remaining = tokenSecondsRemaining(requestToken)
      if (remaining < PROACTIVE_REFRESH_BUFFER) {
        console.info(
          AUTH_LOG,
          `Token nearing expiry — proactively refreshing before ${url}`,
        )
        await ensureRefresh(api, extraOptions, "proactive", requestToken)
      }
    }

    // ── Execute the actual request ────────────────────────────────────
    let result = await queryResolver(args, api, extraOptions)

    // Our 15s fetch ceiling rejects with a sentinel; map it back to RTK's
    // TIMEOUT_ERROR so a hung endpoint is not misclassified as the server
    // being down (no health probe / no false crash report).
    if (
      result?.error?.status === "FETCH_ERROR" &&
      typeof result.error.error === "string" &&
      result.error.error.includes(REQUEST_TIMEOUT_SENTINEL)
    ) {
      result = {
        ...result,
        error: { ...result.error, status: "TIMEOUT_ERROR" },
      }
    }

    // ── Handle 401 ────────────────────────────────────────────────────
    if (result.error?.status === 401) {
      console.warn(AUTH_LOG, `401 on ${url}`)

      // Immediate logout on explicit revocation/reuse even during active calls
      if (isFatalTokenRevocationError(result.error.data)) {
        console.error(AUTH_LOG, `Fatal token revocation on ${url} — logging out`)
        api.dispatch(logout())
        return result
      }

      // Never retry auth or anonymous (skipAuthHeader) endpoints to avoid
      // infinite loops or spurious logouts during rolling deploys.
      if (
        isAuthEndpoint ||
        isDesktopLaunchExchange ||
        extraOptions?.skipAuthHeader
      ) {
        return result
      }

      const success = await ensureRefresh(
        api,
        extraOptions,
        `401 on ${url}`,
        requestToken,
      )

      if (success) {
        // Retry the original request with the new token
        result = await queryResolver(args, api, extraOptions)
        if (result.error) {
          console.error(
            AUTH_LOG,
            `Retry of ${url} still failed with status ${result.error.status}`,
          )
        }
      }
    }

    // ── Handle HTTP 429 + Retry-After globally ────────────────────────
    if (result.error?.status === 429) {
      const retryAfterSeconds = parseRetryAfterSeconds({
        headers: result.meta?.response?.headers,
        data: result.error.data,
      })
      result.error = {
        ...result.error,
        retryAfterSeconds,
        data: buildRateLimitErrorData(retryAfterSeconds, result.error.data),
      }
    }

    // ── Handle server-down / network errors ─────────────────────────
    const isAborted = api.signal.aborted || result.error?.name === "AbortError"

    const status = result.error?.status
    const isServerError =
      status === "FETCH_ERROR" || (typeof status === "number" && status >= 500)

    if (!isAborted && isServerError && !isBrowserOffline()) {
      const isHealthy = await checkIsServerHealthy()
      if (!isHealthy) {
        // Only genuine HTTP 5xx responses are reportable. A FETCH_ERROR can
        // simply mean the learner's own network dropped, even when the health
        // probe also failed, so it must never queue an admin bug report.
        if (typeof status === "number" && status >= 500) {
          savePendingAutoCrashReport({ failedUrl: url, status })
        }
        console.warn(
          AUTH_LOG,
          `Server unreachable for ${url} (health check failed) — not an auth issue, skipping logout`,
        )
        api.dispatch(setServerDown())
      } else {
        console.warn(
          AUTH_LOG,
          `Fetch error on ${url} but server is healthy — not setting server down`,
        )
      }
    }

    // ── Recovery: clear server-down flag when a request succeeds ───
    if (!result.error && api.getState().serverStatus.isServerDown) {
      console.info(
        AUTH_LOG,
        "Server is reachable again — clearing server-down flag",
      )
      api.dispatch(setServerUp())
      flushPendingAutoCrashReport()
    }

    // ── Global Data Normalization & Unwrapping ───────────────────────
    // Supports both Old API ({ data, additionalData }) and New API ({ success, data: { data, additionalData } })
    if (result.data && typeof result.data === "object") {
      const res = result.data

      // New API (Double-nested: { success: true, data: { data: [...], additionalData: {...} } })
      if (
        res.success &&
        res.data &&
        typeof res.data === "object" &&
        "data" in res.data
      ) {
        result.data = res.data
      }
      // Standard New API envelope ({ success: true, data: { ... } })
      else if (res.success && res.data !== undefined) {
        result.data = res.data
      }
      // Old API ({ data: [...], additionalData: {...} })
      // Keep result.data as-is without unwrapping so top-level additionalData is preserved!
    }

    return result
  }
}

// ─── Main base query with reauth ────────────────────────────────────
const baseQueryWithReauth = createReauthBaseQuery(
  async (args, api, extraOptions) => {
    const url = typeof args === "string" ? args : args?.url
    const lowerUrl = url ? url.toLowerCase() : ""

    const isAiRoute =
      lowerUrl &&
      (lowerUrl.includes("speaking-stats") ||
        lowerUrl.includes("speaking-analytics") ||
        lowerUrl.includes("speaking-history") ||
        lowerUrl.includes("room-chat") ||
        // TASK-AI-14: dong co cham diem bai kiem tra dau vao nam trong ai-api.
        lowerUrl.startsWith("/v1/placement") ||
        lowerUrl.startsWith("v1/placement") ||
        lowerUrl.startsWith("/placement/") ||
        lowerUrl.startsWith("placement/") ||
        // TASK-AI-15: buổi luyện nói (báo cáo, phát âm, vòng đời phiên) nằm trong ai-api.
        lowerUrl.startsWith("/v1/flashcards") ||
        lowerUrl.startsWith("v1/flashcards") ||
        lowerUrl.startsWith("/flashcards") ||
        lowerUrl.startsWith("flashcards") ||
        lowerUrl.startsWith("/v1/speaking/") ||
        lowerUrl.startsWith("v1/speaking/") ||
        // TASK-AI-16: flashcard SRS (phiên ôn, danh mục deck) nằm trong ai-api.
        lowerUrl.startsWith("/v1/flashcards") ||
        lowerUrl.startsWith("v1/flashcards") ||
        lowerUrl.startsWith("/ai/") ||
        lowerUrl.startsWith("ai/") ||
        lowerUrl.startsWith("/v1/ai/") ||
        lowerUrl.startsWith("v1/ai/") ||
        lowerUrl.startsWith("/speaking/") ||
        lowerUrl.startsWith("speaking/") ||
        lowerUrl.startsWith("speaking?"))

    const cleanUrl = lowerUrl.replace(/^\/?(api\/)?/, "")
    const isStudentVoucherRoute =
      cleanUrl.startsWith("vouchers/templates") ||
      cleanUrl.startsWith("vouchers/redeem") ||
      cleanUrl.startsWith("vouchers/inventory")

    const isCoursesRoute =
      !isStudentVoucherRoute &&
      lowerUrl &&
      (lowerUrl.startsWith("/teacher/") ||
        lowerUrl.startsWith("teacher/") ||
        lowerUrl.startsWith("/student/") ||
        lowerUrl.startsWith("student/") ||
        lowerUrl.startsWith("/explore/") ||
        lowerUrl.startsWith("/v1/instructor") ||
        lowerUrl.startsWith("/v1/instructors") ||
        lowerUrl.startsWith("explore/") ||
        lowerUrl.startsWith("/personal-materials") ||
        lowerUrl.startsWith("personal-materials") ||
        lowerUrl.startsWith("/media/") ||
        lowerUrl.startsWith("media/") ||
        cleanUrl.startsWith("commission-tiers") ||
        lowerUrl.startsWith("/vouchers") ||
        lowerUrl.startsWith("vouchers"))

    const isUpload = isFormDataArgs(args)
    const activeQuery = isAiRoute
      ? aiBaseQuery
      : isCoursesRoute
        ? isUpload
          ? instructorUploadBaseQuery
          : instructorBaseQuery
        : isUpload
          ? baseUploadQuery
          : baseQuery

    return activeQuery(args, api, extraOptions)
  },
)

// ─── Base API slice ─────────────────────────────────────────────────
export const baseApi = createApi({
  reducerPath: "api",
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    "Auth",
    "User",
    "UserProfile",
    "PublicProfile",
    "Background",
    "Rooms",
    "Stories",
    "MyStories",
    "Conversations",
    "Messages",
    "Events",
    "EventTopics",
    "EventBookmarks",
    "Post",
    "PostComment",
    "Recordings",
    "RecordingShare",
    "Storage",
    "Media",
    "InstructorProfile",
    "LanguageRequests",
    "Locations",
    "Reels",
    "ReelComments",
    "Courses",
    "Classes",
    "StudentCourses",
    "StudentClasses",
    "CourseDetail",
    "ClassDetail",
    "ClassGrading",
    "ClassMaterials",
    "Schedule",
    "Commission",
    "HonoredInstructors",
    "Curriculum",
    "Breakout",
    "CustomRooms",
    "Quizzes",
    "QuizDetail",
    "QuizGrading",
    "QuizStats",
    "QuizStudents",
    "StudentQuizzes",
    "StudentQuizResult",
    "Analytics",
    "InstructorBankAccounts",
    "RefundHistory",
    "PersonalMaterials",
    "Reviews",
    "Vouchers",
    "VoucherDetail",
    "VoucherStats",
    "VoucherUsages",
    "PointsOverview",
    "PointsHistory",
    "VoucherTemplates",
    "VoucherInventory",
    "CoHost",
    "ClassCoHost",
    "RoomState",
    "BannedParticipants",
    "WaitingQueue",
    "RoomParticipants",
    "ExploreTeachers",
    "InstructorCompetency",
    "ClassRecordings",
    "StudentDashboard",
    "PlacementSession",
    "PlacementResult",
    "LearningPath",
    "TeacherTrustScore",
    "TeacherTrustHistory",
    "TeacherTrustAppeals",
    "StudentTrustFeedback",
  ],
  endpoints: () => ({}),
})
