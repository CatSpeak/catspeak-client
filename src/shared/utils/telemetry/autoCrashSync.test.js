// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  flushPendingAutoCrashReport,
  savePendingAutoCrashReport,
} from "./autoCrashSync"

const PENDING_CRASH_KEY = "pending_auto_bug_report"
const PENDING_CRASH_TTL_MS = 15 * 60 * 1000

const storePendingReport = (overrides = {}) => {
  const payload = {
    title: "crash",
    category: "system_auto",
    createdAt: Date.now(),
    ...overrides,
  }
  localStorage.setItem(PENDING_CRASH_KEY, JSON.stringify(payload))
  return payload
}

describe("autoCrashSync", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("posts to the configured API base with a bearer token", async () => {
    localStorage.setItem("token", "secret-token")
    storePendingReport()
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }))
    globalThis.fetch = fetchMock

    await flushPendingAutoCrashReport()

    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe("/api/bug-reports")
    expect(options.headers.Authorization).toBe("Bearer secret-token")
    expect(localStorage.getItem(PENDING_CRASH_KEY)).toBeNull()
  })

  it("drops the report permanently on a 404", async () => {
    storePendingReport({ title: "missing endpoint" })
    globalThis.fetch = vi.fn(async () => new Response("", { status: 404 }))

    await flushPendingAutoCrashReport()

    expect(localStorage.getItem(PENDING_CRASH_KEY)).toBeNull()
  })

  it("drops the report on other 4xx responses", async () => {
    storePendingReport({ title: "bad" })
    globalThis.fetch = vi.fn(async () => new Response("", { status: 422 }))

    await flushPendingAutoCrashReport()

    expect(localStorage.getItem(PENDING_CRASH_KEY)).toBeNull()
  })

  it("retains 5xx responses for a bounded number of retries", async () => {
    const { createdAt } = storePendingReport({ title: "down" })
    globalThis.fetch = vi.fn(async () => new Response("", { status: 503 }))

    await flushPendingAutoCrashReport()

    const pending = JSON.parse(localStorage.getItem(PENDING_CRASH_KEY))
    expect(pending._retryCount).toBe(1)
    expect(pending.createdAt).toBe(createdAt)
  })

  it("stops retrying after three failed attempts", async () => {
    storePendingReport({ title: "down", _retryCount: 3 })
    globalThis.fetch = vi.fn(async () => new Response("", { status: 500 }))

    await flushPendingAutoCrashReport()

    expect(localStorage.getItem(PENDING_CRASH_KEY)).toBeNull()
  })

  it("drops legacy pending reports that have no createdAt", async () => {
    localStorage.setItem(
      PENDING_CRASH_KEY,
      JSON.stringify({ title: "legacy backlog", category: "system_auto" }),
    )
    const fetchMock = vi.fn()
    globalThis.fetch = fetchMock

    await flushPendingAutoCrashReport()

    expect(fetchMock).not.toHaveBeenCalled()
    expect(localStorage.getItem(PENDING_CRASH_KEY)).toBeNull()
  })

  it("drops pending reports older than the TTL", async () => {
    storePendingReport({
      title: "stale",
      createdAt: Date.now() - PENDING_CRASH_TTL_MS - 1,
    })
    const fetchMock = vi.fn()
    globalThis.fetch = fetchMock

    await flushPendingAutoCrashReport()

    expect(fetchMock).not.toHaveBeenCalled()
    expect(localStorage.getItem(PENDING_CRASH_KEY)).toBeNull()
  })

  it("flushes pending reports created within the TTL", async () => {
    storePendingReport({
      title: "fresh",
      createdAt: Date.now() - PENDING_CRASH_TTL_MS + 1000,
    })
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }))
    globalThis.fetch = fetchMock

    await flushPendingAutoCrashReport()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem(PENDING_CRASH_KEY)).toBeNull()
  })

  it("saves a pending crash once without overwriting an existing report", () => {
    savePendingAutoCrashReport({ failedUrl: "/calendar", status: 502 })
    const first = localStorage.getItem(PENDING_CRASH_KEY)
    expect(first).toContain("Sự cố kết nối máy chủ")
    expect(JSON.parse(first).createdAt).toBeTypeOf("number")

    savePendingAutoCrashReport({ failedUrl: "/other", status: 500 })
    expect(localStorage.getItem(PENDING_CRASH_KEY)).toBe(first)
  })

  it.each([
    ["FETCH_ERROR", "FETCH_ERROR"],
    ["status 0", 0],
    ["NaN status", Number.NaN],
    ["missing status", undefined],
    ["4xx status", 499],
  ])("does not queue client-side failures (%s)", (_label, status) => {
    savePendingAutoCrashReport({ failedUrl: "/calendar", status })

    expect(localStorage.getItem(PENDING_CRASH_KEY)).toBeNull()
  })

  it("does not queue a report while the tab is hidden", () => {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden")

    savePendingAutoCrashReport({ failedUrl: "/calendar", status: 502 })

    expect(localStorage.getItem(PENDING_CRASH_KEY)).toBeNull()
  })
})
