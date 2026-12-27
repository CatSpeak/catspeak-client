// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { checkIsServerHealthy } from "@/shared/utils/healthCheck"
import { store } from "../index"
import { decodeJwtPayload, logout, setCredentials } from "../slices/authSlice"
import {
  AI_REQUEST_TIMEOUT_MS,
  createFetchWithTimeout,
  createReauthBaseQuery,
  ensureRefresh,
  fetchUploadWithTimeout,
  fetchWithTimeout,
  isFormDataArgs,
  isMultipartRequest,
  REQUEST_TIMEOUT_MS,
  REQUEST_TIMEOUT_SENTINEL,
  UPLOAD_TIMEOUT_MS,
} from "./baseApi"
import { authApi } from "./authApi"

vi.mock("@/shared/utils/healthCheck", () => ({
  checkIsServerHealthy: vi.fn(async () => true),
}))

vi.mock("@/shared/utils/networkStatus", () => ({
  isBrowserOffline: vi.fn(() => false),
}))

describe("baseApi auth revocation, rate-limit, and logout reset", () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    vi.mocked(checkIsServerHealthy).mockResolvedValue(true)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("logs out immediately on 401 TOKEN_REVOKED without calling refresh", async () => {
    const dispatch = vi.fn()
    const queryResolver = vi.fn(async () => ({
      error: {
        status: 401,
        data: { errorCode: "TOKEN_REVOKED", message: "Token revoked" },
      },
    }))

    const wrappedQuery = createReauthBaseQuery(queryResolver)
    await wrappedQuery(
      { url: "/courses/my-courses", method: "GET" },
      {
        dispatch,
        getState: () => ({
          auth: { token: "header.eyJleHAiOjk5OTk5OTk5OTl9.sig", refreshToken: "rt" },
        }),
        signal: new AbortController().signal,
      },
      {},
    )

    expect(dispatch).toHaveBeenCalledWith(logout())
    expect(queryResolver).toHaveBeenCalledTimes(1)
  })

  it("normalizes HTTP 429 Retry-After headers into structured rate-limit metadata", async () => {
    const queryResolver = vi.fn(async () => ({
      error: {
        status: 429,
        data: { message: "Too fast" },
      },
      meta: {
        response: {
          headers: new Headers({ "Retry-After": "42" }),
        },
      },
    }))

    const wrappedQuery = createReauthBaseQuery(queryResolver)
    const result = await wrappedQuery(
      { url: "/rooms", method: "GET" },
      {
        dispatch: vi.fn(),
        getState: () => ({ auth: { token: null } }),
        signal: new AbortController().signal,
      },
      {},
    )

    expect(result.error.retryAfterSeconds).toBe(42)
    expect(result.error.data.code).toBe("RATE_LIMIT_EXCEEDED")
    expect(result.error.data.errorCode).toBe("RATE_LIMIT_EXCEEDED")
    expect(result.error.data.retryAfterSeconds).toBe(42)
  })

  it("resets Redux state and guest/session storage on logout", () => {
    localStorage.setItem("ai_guest_token", "guest-tok")
    localStorage.setItem("ai_guest_id", "guest-1")
    sessionStorage.setItem("catspeak_active_inchat_call_session", "call-1")
    sessionStorage.setItem("catspeak_just_registered", "true")

    store.dispatch(
      setCredentials({
        user: { accountId: 42, username: "alice" },
        token: "tok",
        refreshToken: "ref",
      }),
    )

    store.dispatch(logout())

    expect(store.getState().auth.user).toBeNull()
    expect(store.getState().auth.token).toBeNull()
    expect(localStorage.getItem("ai_guest_token")).toBeNull()
    expect(localStorage.getItem("ai_guest_id")).toBeNull()
    expect(
      sessionStorage.getItem("catspeak_active_inchat_call_session"),
    ).toBeNull()
    expect(sessionStorage.getItem("catspeak_just_registered")).toBeNull()
  })

  it("decodes UTF-8 non-ASCII JWT payloads accurately", () => {
    const jsonPayload = JSON.stringify({
      sub: "123",
      name: "Nguyễn Văn A — Tiếng Việt",
      exp: 9999999999,
    })
    const bytes = new TextEncoder().encode(jsonPayload)
    const base64Url = btoa(String.fromCharCode(...bytes))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "")

    const decoded = decodeJwtPayload(`hdr.${base64Url}.sig`)
    expect(decoded?.name).toBe("Nguyễn Văn A — Tiếng Việt")
    expect(decoded?.exp).toBe(9999999999)
  })

  it("holds refreshPromise mutex across transient 5xx retries until refresh settles", async () => {
    vi.useFakeTimers()
    localStorage.setItem("token", "header.eyJleHAiOjF9.sig")
    localStorage.setItem("refreshToken", "rt-valid")

    let refreshAttempts = 0
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      refreshAttempts += 1
      if (refreshAttempts === 1) {
        return new Response(JSON.stringify({ message: "Busy" }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        })
      }
      return new Response(
        JSON.stringify({
          token: "header.eyJleHAiOjk5OTk5OTk5OTl9.sig",
          refreshToken: "rt-new",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      )
    })

    const queryResolver = vi.fn(async (args, api) => {
      if (args?.url === "/protected-resource") {
        const currentTok = api.getState().auth.token
        if (currentTok === "header.eyJleHAiOjk5OTk5OTk5OTl9.sig") {
          return { data: { ok: true } }
        }
        return { error: { status: 401, data: { message: "Expired" } } }
      }
      return { data: { ok: true } }
    })

    let authState = {
      token: "header.eyJleHAiOjF9.sig",
      refreshToken: "rt-valid",
    }
    const dispatch = vi.fn((action) => {
      if (action?.type === "auth/setCredentials") {
        authState = {
          token: action.payload.token,
          refreshToken: action.payload.refreshToken,
        }
      }
    })
    const makeApi = () => ({
      dispatch,
      getState: () => ({
        auth: authState,
        videoCall: { isInCall: false },
        serverStatus: { isServerDown: false },
      }),
      signal: new AbortController().signal,
    })

    const wrappedQuery = createReauthBaseQuery(queryResolver)
    const p1 = wrappedQuery({ url: "/protected-resource", method: "GET" }, makeApi(), {})
    await vi.advanceTimersByTimeAsync(10)
    const p2 = wrappedQuery({ url: "/protected-resource", method: "GET" }, makeApi(), {})

    await vi.advanceTimersByTimeAsync(2000)
    const [r1, r2] = await Promise.all([p1, p2])

    expect(refreshAttempts).toBe(2)
    expect(r1.data).toEqual({ ok: true })
    expect(r2.data).toEqual({ ok: true })
    expect(authState.token).toBe("header.eyJleHAiOjk5OTk5OTk5OTl9.sig")
  })

  it("does not persist a pending crash report for FETCH_ERROR", async () => {
    vi.mocked(checkIsServerHealthy).mockResolvedValue(false)

    const queryResolver = vi.fn(async () => ({
      error: { status: "FETCH_ERROR", error: "TypeError: Load failed" },
    }))

    const wrappedQuery = createReauthBaseQuery(queryResolver)
    await wrappedQuery(
      { url: "/rooms", method: "GET" },
      {
        dispatch: vi.fn(),
        getState: () => ({
          auth: { token: null },
          serverStatus: { isServerDown: false },
        }),
        signal: new AbortController().signal,
      },
      {},
    )

    expect(checkIsServerHealthy).toHaveBeenCalled()
    expect(localStorage.getItem("pending_auto_bug_report")).toBeNull()
  })

  it("persists a pending crash report for a 502 when the health check fails", async () => {    vi.mocked(checkIsServerHealthy).mockResolvedValue(false)

    const queryResolver = vi.fn(async () => ({
      error: { status: 502, data: { message: "Bad gateway" } },
    }))

    const wrappedQuery = createReauthBaseQuery(queryResolver)
    await wrappedQuery(
      { url: "/rooms", method: "GET" },
      {
        dispatch: vi.fn(),
        getState: () => ({
          auth: { token: null },
          serverStatus: { isServerDown: false },
        }),
        signal: new AbortController().signal,
      },
      {},
    )

    const pending = JSON.parse(localStorage.getItem("pending_auto_bug_report"))
    expect(pending.category).toBe("system_auto")
    expect(pending.createdAt).toBeTypeOf("number")
    expect(pending.description).toContain("502")
  })
})

describe("15s request timeout wrapper (no AbortSignal internals)", () => {
  it("rejects after REQUEST_TIMEOUT_MS and clears the timer", async () => {
    vi.useFakeTimers()
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(() => new Promise(() => {}))
    const clearSpy = vi.spyOn(globalThis, "clearTimeout")

    const promise = fetchWithTimeout("http://api.test/slow")
    const assertion = expect(promise).rejects.toThrow(REQUEST_TIMEOUT_SENTINEL)

    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS)
    await assertion

    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(clearSpy).toHaveBeenCalled()
  })

  it("resolves normally and still clears the timer when fetch wins", async () => {
    const response = new Response("{}", { status: 200 })
    vi.spyOn(globalThis, "fetch").mockResolvedValue(response)
    const clearSpy = vi.spyOn(globalThis, "clearTimeout")

    await expect(fetchWithTimeout("http://api.test/fast")).resolves.toBe(
      response,
    )
    expect(clearSpy).toHaveBeenCalled()
  })

  it("maps the timeout sentinel to TIMEOUT_ERROR without a health probe", async () => {
    vi.mocked(checkIsServerHealthy).mockClear()
    const queryResolver = vi.fn(async () => ({
      error: {
        status: "FETCH_ERROR",
        error: `Error: ${REQUEST_TIMEOUT_SENTINEL}:${REQUEST_TIMEOUT_MS}`,
      },
    }))

    const wrappedQuery = createReauthBaseQuery(queryResolver)
    const result = await wrappedQuery(
      { url: "/rooms", method: "GET" },
      {
        dispatch: vi.fn(),
        getState: () => ({
          auth: { token: null },
          serverStatus: { isServerDown: false },
        }),
        signal: new AbortController().signal,
      },
      {},
    )

    expect(result.error.status).toBe("TIMEOUT_ERROR")
    expect(checkIsServerHealthy).not.toHaveBeenCalled()
  })

  it("uses a dedicated longer ceiling (AI_REQUEST_TIMEOUT_MS) for slow LLM endpoints", async () => {
    vi.useFakeTimers()
    expect(AI_REQUEST_TIMEOUT_MS).toBeGreaterThanOrEqual(35000)

    const aiFetch = createFetchWithTimeout(AI_REQUEST_TIMEOUT_MS)
    const response = new Response(JSON.stringify({ status: "success" }), {
      status: 200,
    })

    // Simulate a 20s LLM fallback response (exceeds 15s default REST ceiling)
    vi.spyOn(globalThis, "fetch").mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve(response), 20000)
        }),
    )

    const promise = aiFetch("http://ai.test/room-chat/private")
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 1000)
    await vi.advanceTimersByTimeAsync(4000)

    await expect(promise).resolves.toBe(response)
  })
})

describe("Bug 2 session persistence & cross-tab refresh hardening", () => {
  const EXPIRED_JWT = "header.eyJleHAiOjF9.sig"
  const VALID_JWT = "header.eyJleHAiOjk5OTk5OTk5OTl9.sig"

  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    vi.mocked(checkIsServerHealthy).mockResolvedValue(true)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("adopts a fresher rotated token from localStorage instead of sending stale Redux refreshToken", async () => {
    localStorage.setItem("token", VALID_JWT)
    localStorage.setItem("refreshToken", "rt-fresh-from-tab-1")

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(JSON.stringify({ message: "401" }), { status: 401 }),
      )
    const dispatch = vi.fn()
    const api = {
      dispatch,
      getState: () => ({
        auth: { token: EXPIRED_JWT, refreshToken: "rt-stale-in-redux" },
        videoCall: { isInCall: false },
      }),
    }

    const ok = await ensureRefresh(api, {}, "visibilitychange/focus", EXPIRED_JWT)

    expect(ok).toBe(true)
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(dispatch).toHaveBeenCalledWith(
      setCredentials({
        token: VALID_JWT,
        refreshToken: "rt-fresh-from-tab-1",
      }),
    )
  })

  it("prefers localStorage refreshToken over stale Redux refreshToken when refresh request is needed", async () => {
    localStorage.setItem("token", EXPIRED_JWT)
    localStorage.setItem("refreshToken", "rt-latest-storage")

    let sentBody = null
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const text =
        input instanceof Request ? await input.clone().text() : init?.body
      sentBody = JSON.parse(text)
      return new Response(
        JSON.stringify({ token: VALID_JWT, refreshToken: "rt-rotated" }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      )
    })

    const dispatch = vi.fn()
    const api = {
      dispatch,
      getState: () => ({
        auth: { token: EXPIRED_JWT, refreshToken: "rt-stale-redux" },
        videoCall: { isInCall: false },
      }),
    }

    const ok = await ensureRefresh(api, {}, "401 on /Account/profile", EXPIRED_JWT)

    expect(ok).toBe(true)
    expect(sentBody?.refreshToken).toBe("rt-latest-storage")
  })

  it("coordinates refresh via navigator.locks and skips HTTP call if another tab rotated while waiting", async () => {
    localStorage.setItem("token", EXPIRED_JWT)
    localStorage.setItem("refreshToken", "rt-before-lock")

    const lockRequest = vi.fn(async (_name, callback) => {
      // Simulate Tab 1 completing rotation just before Tab 2 enters the lock
      localStorage.setItem("token", VALID_JWT)
      localStorage.setItem("refreshToken", "rt-rotated-by-tab-1")
      return callback()
    })
    const originalLocks = navigator.locks
    Object.defineProperty(navigator, "locks", {
      value: { request: lockRequest },
      configurable: true,
    })

    try {
      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValue(
          new Response(JSON.stringify({ message: "401" }), { status: 401 }),
        )
      const dispatch = vi.fn()
      const api = {
        dispatch,
        getState: () => ({
          auth: { token: EXPIRED_JWT, refreshToken: "rt-before-lock" },
          videoCall: { isInCall: false },
        }),
      }

      const ok = await ensureRefresh(api, {}, "401 on /Account/profile", EXPIRED_JWT)

      expect(lockRequest).toHaveBeenCalledWith(
        "catspeak_auth_refresh_lock",
        expect.any(Function),
      )
      expect(ok).toBe(true)
      expect(fetchSpy).not.toHaveBeenCalled()
      expect(dispatch).toHaveBeenCalledWith(
        setCredentials({
          token: VALID_JWT,
          refreshToken: "rt-rotated-by-tab-1",
        }),
      )
    } finally {
      Object.defineProperty(navigator, "locks", {
        value: originalLocks,
        configurable: true,
      })
    }
  })

  it("never logs out when refresh returns HTTP 429 even if access token is expired", async () => {
    localStorage.setItem("token", EXPIRED_JWT)
    localStorage.setItem("refreshToken", "rt-still-valid")

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          errorCode: "RATE_LIMIT_EXCEEDED",
          message: "Too many requests",
        }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Retry-After": "1",
          },
        },
      ),
    )

    const dispatch = vi.fn()
    const api = {
      dispatch,
      getState: () => ({
        auth: { token: EXPIRED_JWT, refreshToken: "rt-still-valid" },
        videoCall: { isInCall: false },
      }),
    }

    const ok = await ensureRefresh(api, {}, "visibilitychange/focus", EXPIRED_JWT)

    expect(ok).toBe(false)
    expect(dispatch).not.toHaveBeenCalledWith(logout())
    expect(localStorage.getItem("refreshToken")).toBe("rt-still-valid")
  })

  it("never logs out when refresh times out (REQUEST_TIMEOUT_SENTINEL) even with expired token", async () => {
    vi.useFakeTimers()
    localStorage.setItem("token", EXPIRED_JWT)
    localStorage.setItem("refreshToken", "rt-still-valid")

    vi.spyOn(globalThis, "fetch").mockRejectedValue(
      new Error(`${REQUEST_TIMEOUT_SENTINEL}:${REQUEST_TIMEOUT_MS}`),
    )

    const dispatch = vi.fn()
    const api = {
      dispatch,
      getState: () => ({
        auth: { token: EXPIRED_JWT, refreshToken: "rt-still-valid" },
        videoCall: { isInCall: false },
      }),
    }

    const okPromise = ensureRefresh(api, {}, "401 on /Account/profile", EXPIRED_JWT)
    await vi.advanceTimersByTimeAsync(10000)
    const ok = await okPromise

    expect(ok).toBe(false)
    expect(dispatch).not.toHaveBeenCalledWith(logout())
    expect(localStorage.getItem("refreshToken")).toBe("rt-still-valid")
  })
})

describe("FormData upload 300s timeout & skipAuthHeader 401 guard", () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("detects FormData args and multipart Request objects cleanly", () => {
    const fd = new FormData()
    fd.append("file", new Blob(["hello"]), "lesson.pdf")

    expect(isFormDataArgs({ url: "/teacher/materials", body: fd })).toBe(true)
    expect(isFormDataArgs({ url: "/rooms", body: { a: 1 } })).toBe(false)
    expect(isMultipartRequest("http://api.test/upload", { body: fd })).toBe(true)

    const req = new Request("http://api.test/upload", {
      method: "POST",
      headers: { "content-type": "multipart/form-data; boundary=---test" },
    })
    expect(isMultipartRequest(req)).toBe(true)
    expect(isMultipartRequest("http://api.test/json")).toBe(false)
  })

  it("allows 300s UPLOAD_TIMEOUT_MS for multipart Requests even via default 15s fetch wrapper", async () => {
    vi.useFakeTimers()
    expect(UPLOAD_TIMEOUT_MS).toBe(300000)

    const response = new Response(JSON.stringify({ ok: true }), { status: 200 })
    vi.spyOn(globalThis, "fetch").mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve(response), 25000)
        }),
    )

    // RTK Query passes a single Request argument (init is undefined)
    const multipartReq = new Request("http://api.test/upload", {
      method: "POST",
      headers: { "content-type": "multipart/form-data; boundary=---abc" },
    })
    const promise = fetchWithTimeout(multipartReq)

    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 1000)
    await vi.advanceTimersByTimeAsync(10000)
    await expect(promise).resolves.toBe(response)

    const uploadPromise = fetchUploadWithTimeout("http://api.test/upload")
    await vi.advanceTimersByTimeAsync(25000)
    await expect(uploadPromise).resolves.toBe(response)
  })

  it("skips 401 refresh and logout when extraOptions.skipAuthHeader is true", async () => {
    const dispatch = vi.fn()
    const queryResolver = vi.fn(async () => ({
      error: { status: 401, data: { message: "Unauthorized" } },
    }))
    const wrapped = createReauthBaseQuery(queryResolver)

    const result = await wrapped(
      { url: "/desktop/latest", method: "GET" },
      {
        dispatch,
        getState: () => ({
          auth: { token: "header.eyJleHAiOjF9.sig", refreshToken: "rt" },
          serverStatus: { isServerDown: false },
        }),
        signal: new AbortController().signal,
      },
      { skipAuthHeader: true },
    )

    expect(result.error.status).toBe(401)
    expect(queryResolver).toHaveBeenCalledTimes(1)
    expect(dispatch).not.toHaveBeenCalledWith(logout())
  })

  it("omits Authorization header on getDesktopLatestRelease via skipAuthHeader: true", async () => {
    store.dispatch(
      setCredentials({
        user: { accountId: 42 },
        token: "header.eyJleHAiOjk5OTk5OTk5OTl9.sig",
        refreshToken: "rt-1",
      }),
    )

    let capturedAuthHeader = "unset"
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const headers =
        input instanceof Request ? input.headers : new Headers(init?.headers)
      capturedAuthHeader = headers.get("authorization")
      return new Response(
        JSON.stringify({ version: "0.2.0", protocolScheme: "catspeak" }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      )
    })

    const action = store.dispatch(
      authApi.endpoints.getDesktopLatestRelease.initiate(undefined, {
        forceRefetch: true,
      }),
    )
    const result = await action

    expect(result.data).toEqual({
      version: "0.2.0",
      protocolScheme: "catspeak",
    })
    expect(capturedAuthHeader).toBeNull()
    store.dispatch(logout())
  })
})
