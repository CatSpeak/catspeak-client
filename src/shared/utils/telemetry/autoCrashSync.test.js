// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest"
import {
  flushPendingAutoCrashReport,
  savePendingAutoCrashReport,
} from "./autoCrashSync"

const PENDING_CRASH_KEY = "pending_auto_bug_report"

describe("autoCrashSync", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it("posts to the configured API base with a bearer token", async () => {
    localStorage.setItem("token", "secret-token")
    localStorage.setItem(
      PENDING_CRASH_KEY,
      JSON.stringify({ title: "crash", category: "system_auto" }),
    )
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }))
    globalThis.fetch = fetchMock

    await flushPendingAutoCrashReport()

    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe("/api/bug-reports")
    expect(options.headers.Authorization).toBe("Bearer secret-token")
    expect(localStorage.getItem(PENDING_CRASH_KEY)).toBeNull()
  })

  it("drops the report permanently on a 404", async () => {
    localStorage.setItem(
      PENDING_CRASH_KEY,
      JSON.stringify({ title: "missing endpoint" }),
    )
    globalThis.fetch = vi.fn(async () => new Response("", { status: 404 }))

    await flushPendingAutoCrashReport()

    expect(localStorage.getItem(PENDING_CRASH_KEY)).toBeNull()
  })

  it("drops the report on other 4xx responses", async () => {
    localStorage.setItem(PENDING_CRASH_KEY, JSON.stringify({ title: "bad" }))
    globalThis.fetch = vi.fn(async () => new Response("", { status: 422 }))

    await flushPendingAutoCrashReport()

    expect(localStorage.getItem(PENDING_CRASH_KEY)).toBeNull()
  })

  it("retains 5xx responses for a bounded number of retries", async () => {
    localStorage.setItem(PENDING_CRASH_KEY, JSON.stringify({ title: "down" }))
    globalThis.fetch = vi.fn(async () => new Response("", { status: 503 }))

    await flushPendingAutoCrashReport()

    const pending = JSON.parse(localStorage.getItem(PENDING_CRASH_KEY))
    expect(pending._retryCount).toBe(1)
  })

  it("stops retrying after three failed attempts", async () => {
    localStorage.setItem(
      PENDING_CRASH_KEY,
      JSON.stringify({ title: "down", _retryCount: 3 }),
    )
    globalThis.fetch = vi.fn(async () => new Response("", { status: 500 }))

    await flushPendingAutoCrashReport()

    expect(localStorage.getItem(PENDING_CRASH_KEY)).toBeNull()
  })

  it("saves a pending crash once without overwriting an existing report", () => {
    savePendingAutoCrashReport({ failedUrl: "/calendar", status: 502 })
    const first = localStorage.getItem(PENDING_CRASH_KEY)
    expect(first).toContain("Sự cố kết nối máy chủ")

    savePendingAutoCrashReport({ failedUrl: "/other", status: 500 })
    expect(localStorage.getItem(PENDING_CRASH_KEY)).toBe(first)
  })
})
