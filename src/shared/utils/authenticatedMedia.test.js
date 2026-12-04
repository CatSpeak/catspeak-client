// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  isProtectedMediaUrl,
  isTrustedApiOrigin,
  openAuthenticatedMediaInNewTab,
  resolveProtectedMediaFetchUrl,
} from "./authenticatedMedia"

describe("authenticatedMedia origin hardening (CS-15 / CS-07)", () => {
  it("trusts relative API paths but rejects protocol-relative URLs", () => {
    expect(isTrustedApiOrigin("/api/Post/1/media/2")).toBe(true)
    expect(isTrustedApiOrigin("//evil.example/api/Post/1/media/2")).toBe(false)
    expect(isTrustedApiOrigin("")).toBe(false)
    expect(isTrustedApiOrigin(null)).toBe(false)
  })

  it("trusts only the configured first-party API origins", () => {
    expect(
      isTrustedApiOrigin("https://api.catspeak.com.vn/api/Post/1/media/2"),
    ).toBe(true)
    expect(
      isTrustedApiOrigin("https://social-api.catspeak.com.vn/api/chat/1"),
    ).toBe(true)
    expect(
      isTrustedApiOrigin("https://instructor-api.catspeak.com.vn/media/1"),
    ).toBe(true)
    expect(isTrustedApiOrigin("https://ai.catspeak.com.vn/v1/speaking")).toBe(
      true,
    )
    expect(isTrustedApiOrigin("https://evil.example/api/Post/1/media/2")).toBe(
      false,
    )
    expect(isTrustedApiOrigin("javascript:alert(1)")).toBe(false)
    expect(isTrustedApiOrigin("http://api.catspeak.com.vn/api")).toBe(false)
  })

  it("detects the post media gateway case-insensitively", () => {
    expect(isProtectedMediaUrl("/api/Post/1/media/2")).toBe(true)
    expect(isProtectedMediaUrl("/api/post/1/media/2")).toBe(true)
    expect(
      isProtectedMediaUrl("https://api.catspeak.com.vn/api/Post/1/media/2"),
    ).toBe(true)
  })

  it("does not treat a protected-looking path on a foreign origin as protected", () => {
    expect(
      isProtectedMediaUrl("https://evil.example/api/Post/1/media/2"),
    ).toBe(false)
    expect(isProtectedMediaUrl("https://s3-minio.catspeak.com.vn/a.png")).toBe(
      false,
    )
  })

  it("rejects protocol-relative URLs (CS-21 / R6-3)", () => {
    expect(isProtectedMediaUrl("//evil.example/api/Post/1/media/2")).toBe(false)
    expect(isProtectedMediaUrl("//evil.example/api/admin/bug-reports/1")).toBe(
      false,
    )
  })

  it("routes the post media gateway to the Social API base (R6-1)", () => {
    expect(resolveProtectedMediaFetchUrl("/api/Post/10/media/20")).toBe(
      "/api/social/Post/10/media/20",
    )
    expect(resolveProtectedMediaFetchUrl("/api/post/10/media/20")).toBe(
      "/api/social/post/10/media/20",
    )
  })
})

describe("openAuthenticatedMediaInNewTab (popup-safe)", () => {
  const originalFetch = globalThis.fetch
  const originalOpen = window.open
  const originalCreateObjectURL = window.URL.createObjectURL
  const originalRevokeObjectURL = window.URL.revokeObjectURL
  let createdUrls

  const makePopup = () => ({
    opener: "sentinel",
    closed: false,
    document: { write: vi.fn(), close: vi.fn() },
    location: { replace: vi.fn() },
    close: vi.fn(function close() {
      this.closed = true
    }),
  })

  beforeEach(() => {
    vi.useFakeTimers()
    createdUrls = []
    window.open = vi.fn()
    window.URL.createObjectURL = vi.fn(() => {
      const url = `blob:https://app.test/${createdUrls.length + 1}`
      createdUrls.push(url)
      return url
    })
    window.URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {})
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    globalThis.fetch = originalFetch
    window.open = originalOpen
    window.URL.createObjectURL = originalCreateObjectURL
    window.URL.revokeObjectURL = originalRevokeObjectURL
    document.body.innerHTML = ""
  })

  it("opens the tab before fetching and navigates it to the object URL", async () => {
    let resolveFetch
    const fetchPromise = new Promise((resolve) => {
      resolveFetch = resolve
    })
    globalThis.fetch = vi.fn(() => fetchPromise)
    const popup = makePopup()
    window.open.mockReturnValue(popup)

    const pending = openAuthenticatedMediaInNewTab(
      "/api/media/recordings/42",
      "lesson.mp4",
    )

    // The tab must exist synchronously (before the fetch resolves) or the
    // browser treats it as a blocked programmatic popup.
    expect(window.open).toHaveBeenCalledTimes(1)
    expect(window.open).toHaveBeenCalledWith("", "_blank")
    expect(popup.opener).toBeNull()
    expect(popup.document.write).toHaveBeenCalledTimes(1)
    expect(popup.location.replace).not.toHaveBeenCalled()

    resolveFetch({
      ok: true,
      status: 200,
      blob: () => Promise.resolve(new Blob(["x"])),
    })
    await pending

    expect(globalThis.fetch).toHaveBeenCalledWith(
      "/api/media/recordings/42",
      expect.objectContaining({ credentials: "same-origin" }),
    )
    expect(createdUrls).toHaveLength(1)
    expect(popup.location.replace).toHaveBeenCalledWith(createdUrls[0])
    expect(popup.close).not.toHaveBeenCalled()

    vi.advanceTimersByTime(60_000)
    expect(window.URL.revokeObjectURL).toHaveBeenCalledWith(createdUrls[0])
  })

  it("falls back to an authenticated download when the popup is blocked", async () => {
    window.open.mockReturnValue(null)
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      blob: () => Promise.resolve(new Blob(["pdf"])),
    })

    await openAuthenticatedMediaInNewTab(
      "/api/media/recordings/42",
      "lesson.pdf",
    )

    expect(globalThis.fetch).toHaveBeenCalledTimes(1)
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledTimes(1)
    // The download path revokes its object URL immediately after the click.
    expect(window.URL.revokeObjectURL).toHaveBeenCalledWith(createdUrls[0])
    expect(document.body.querySelector("a")).toBeNull()
  })

  it("closes the popup and rethrows when the authenticated fetch fails", async () => {
    const popup = makePopup()
    window.open.mockReturnValue(popup)
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 500 })

    await expect(
      openAuthenticatedMediaInNewTab("/api/media/recordings/42"),
    ).rejects.toThrow("Failed to fetch media (500)")

    expect(popup.close).toHaveBeenCalledTimes(1)
    expect(popup.location.replace).not.toHaveBeenCalled()
  })

  it("never calls window.open for unsafe URLs", async () => {
    for (const unsafe of [
      "javascript:alert(1)",
      "//evil.example/api/media/42",
      "/\\evil.example/api/media/42",
      "data:text/html,<script>alert(1)</script>",
    ]) {
      await openAuthenticatedMediaInNewTab(unsafe)
      expect(window.open).not.toHaveBeenCalled()
    }
  })

  it("still opens non-protected safe http(s) URLs with noopener", async () => {
    await openAuthenticatedMediaInNewTab("https://cdn.example.com/media/a.png")

    expect(window.open).toHaveBeenCalledWith(
      "https://cdn.example.com/media/a.png",
      "_blank",
      "noopener,noreferrer",
    )
  })
})
