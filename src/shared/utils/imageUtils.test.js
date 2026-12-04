import { afterEach, describe, expect, it, vi } from "vitest"
import {
  getImageUrl,
  getSafeMediaUrl,
  getSafeRasterImageUrl,
  IMAGE_BASE_URL,
  isSafeSameOriginBlobUrl,
  resolveImageBaseUrl,
} from "./imageUtils"

describe("getSafeMediaUrl (P3 Media URLs)", () => {
  it("rejects dangerous schemes, protocol-relative, backslashes, hashes, and control characters before prefixing", () => {
    expect(getSafeMediaUrl("javascript:alert(1)")).toBeNull()
    expect(getSafeMediaUrl("vbscript:msgbox(1)")).toBeNull()
    expect(getSafeMediaUrl("data:text/html,<script>1</script>")).toBeNull()
    expect(getSafeMediaUrl("file:///etc/passwd")).toBeNull()
    expect(getSafeMediaUrl("blob:https://evil.example/123")).toBeNull()
    expect(getSafeMediaUrl("//evil.example/video.mp4")).toBeNull()
    expect(getSafeMediaUrl("/\\evil.example/video.mp4")).toBeNull()
    expect(getSafeMediaUrl("recordings\\sample.mp4")).toBeNull()
    expect(getSafeMediaUrl("#fragment")).toBeNull()
    expect(getSafeMediaUrl("recordings/sample\t.mp4")).toBeNull()
    expect(getSafeMediaUrl("recordings/sample\u0000.mp4")).toBeNull()
    expect(getSafeMediaUrl("recordings/sample\r\n.mp4")).toBeNull()
    expect(getSafeMediaUrl("recordings/sample\u007f.mp4")).toBeNull()
    expect(getSafeMediaUrl("")).toBeNull()
    expect(getSafeMediaUrl("   ")).toBeNull()
    expect(getSafeMediaUrl(null)).toBeNull()
  })

  it("rejects embedded userinfo credentials (user:pass@host) for parity with courseUtils", () => {
    expect(getSafeMediaUrl("https://user:pass@evil.com/x.mp4")).toBeNull()
    expect(getSafeMediaUrl("https://user@evil.com/x.mp4")).toBeNull()
    expect(getSafeMediaUrl("http://:pass@evil.com/x.mp4")).toBeNull()
    expect(getSafeMediaUrl("user:pass@evil.com/x.mp4")).toBeNull()
    expect(getSafeMediaUrl("recordings/user@1.mp4")).toBe(
      `${IMAGE_BASE_URL}/recordings/user@1.mp4`,
    )
    expect(getSafeMediaUrl("/api/media/user@1.mp4")).toBe(
      "/api/media/user@1.mp4",
    )
  })

  it("resolves relative storage keys to IMAGE_BASE_URL and preserves safe http(s)/api paths", () => {
    expect(getSafeMediaUrl("recordings/sample-lesson.mp4")).toBe(
      `${IMAGE_BASE_URL}/recordings/sample-lesson.mp4`,
    )
    expect(getSafeMediaUrl("/api/media/recordings/42")).toBe(
      "/api/media/recordings/42",
    )
    // `/media/...` now resolves through the Instructor API gateway (default
    // `/api` in tests), matching the authenticated media route.
    expect(getSafeMediaUrl("/media/intro.mp4")).toBe("/api/media/intro.mp4")
    expect(getSafeMediaUrl("https://cdn.example.com/intro.mp4")).toBe(
      "https://cdn.example.com/intro.mp4",
    )
    expect(getSafeMediaUrl("http://127.0.0.1:5199/intro.webm")).toBe(
      "http://127.0.0.1:5199/intro.webm",
    )
  })
})

describe("isSafeSameOriginBlobUrl & getSafeRasterImageUrl", () => {
  it("allows only same-origin http(s) blob URLs in isSafeSameOriginBlobUrl", () => {
    expect(isSafeSameOriginBlobUrl("blob:null/1234")).toBe(false)
    expect(isSafeSameOriginBlobUrl("blob:javascript:alert(1)")).toBe(false)
    expect(isSafeSameOriginBlobUrl("https://cdn.example.com/a.png")).toBe(false)
    expect(isSafeSameOriginBlobUrl("blob:https://example.com/123\\4")).toBe(false)
    expect(isSafeSameOriginBlobUrl("blob:https://example.com/123\u0000")).toBe(false)

    if (typeof window !== "undefined" && window.location?.origin) {
      expect(isSafeSameOriginBlobUrl(`blob:${window.location.origin}/abc`)).toBe(true)
      expect(isSafeSameOriginBlobUrl("blob:https://evil.example/abc")).toBe(false)
    } else {
      expect(isSafeSameOriginBlobUrl("blob:https://example.com/abc")).toBe(true)
    }
  })

  it("allows raster data:image base64 URLs and safe media URLs while blocking SVG/HTML data URLs", () => {
    const pngDataUrl = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB"
    const jpegDataUrl = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ=="
    expect(getSafeRasterImageUrl(pngDataUrl)).toBe(pngDataUrl)
    expect(getSafeRasterImageUrl(jpegDataUrl)).toBe(jpegDataUrl)
    expect(getSafeRasterImageUrl("data:image/svg+xml,<svg onload=alert(1)>")).toBeNull()
    expect(getSafeRasterImageUrl("data:image/svg+xml;base64,PHN2Zz4=")).toBeNull()
    expect(getSafeRasterImageUrl("data:text/html,<script>alert(1)</script>")).toBeNull()
    expect(getSafeRasterImageUrl("javascript:alert(1)")).toBeNull()
    expect(getSafeRasterImageUrl("//evil.example/x.png")).toBeNull()
    expect(getSafeRasterImageUrl("/\\evil.example/x.png")).toBeNull()
    expect(getSafeRasterImageUrl("https://cdn.example.com/qr.png")).toBe(
      "https://cdn.example.com/qr.png",
    )
    expect(getSafeRasterImageUrl("/api/media/qr.png")).toBe("/api/media/qr.png")
    expect(getSafeRasterImageUrl("blob:https://evil.example/123")).toBeNull()
  })
})

describe("resolveImageBaseUrl (DEV local assets)", () => {
  it("keeps the production default when not running in DEV", () => {
    expect(
      resolveImageBaseUrl({
        DEV: false,
        VITE_API_BASE_URL: "http://localhost:7001/api",
      }),
    ).toBe("https://api.catspeak.com.vn")
  })

  it("derives a localhost origin from VITE_API_BASE_URL in DEV", () => {
    expect(
      resolveImageBaseUrl({
        DEV: true,
        VITE_API_BASE_URL: "http://localhost:7001/api",
      }),
    ).toBe("http://localhost:7001")

    expect(
      resolveImageBaseUrl({
        DEV: true,
        VITE_API_BASE_URL: "http://127.0.0.1:7001/api",
      }),
    ).toBe("http://127.0.0.1:7001")
  })

  it("never derives a remote/staging host and prefers an explicit image base", () => {
    expect(
      resolveImageBaseUrl({
        DEV: true,
        VITE_API_BASE_URL: "https://api.catspeak.com.vn/api",
      }),
    ).toBe("https://api.catspeak.com.vn")

    expect(
      resolveImageBaseUrl({
        DEV: true,
        VITE_IMAGE_BASE_URL: "http://localhost:7001/",
        VITE_API_BASE_URL: "http://localhost:7001/api",
      }),
    ).toBe("http://localhost:7001")
  })

  it("resolves DEV seed assets locally and still rejects unsafe values", async () => {
    vi.stubEnv("VITE_IMAGE_BASE_URL", "")
    vi.stubEnv("VITE_API_BASE_URL", "http://localhost:7001/api")
    vi.resetModules()
    const mod = await import("./imageUtils")

    expect(mod.IMAGE_BASE_URL).toBe("http://localhost:7001")
    expect(mod.getSafeMediaUrl("og/profile.jpg")).toBe(
      "http://localhost:7001/og/profile.jpg",
    )
    for (const unsafe of [
      "javascript:alert(1)",
      "//evil.example/og/profile.jpg",
      "og\\\\profile.jpg",
      "/\\evil.example/og/profile.jpg",
      "og/profile\u0000.jpg",
    ]) {
      expect(mod.getSafeMediaUrl(unsafe)).toBeNull()
    }
  })
})

describe("getImageUrl protected media routing (Instructor API)", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it("resolves /api/media/... and /media/... to the configured Instructor origin", async () => {    vi.stubEnv(
      "VITE_INSTRUCTOR_API_BASE_URL",
      "https://instructor-staging-api.catspeak.com.vn",
    )
    vi.resetModules()
    const { getImageUrl: resolveWithInstructorOrigin } = await import(
      "./imageUtils"
    )

    expect(resolveWithInstructorOrigin("/api/media/recordings/42")).toBe(
      "https://instructor-staging-api.catspeak.com.vn/media/recordings/42",
    )
    expect(resolveWithInstructorOrigin("/media/recordings/42")).toBe(
      "https://instructor-staging-api.catspeak.com.vn/media/recordings/42",
    )
  })

  it("still rejects unsafe media before the protected-media branch", () => {
    for (const unsafe of [
      "javascript:alert(1)",
      "//evil.example/media/x.png",
      "/\\evil.example/media/x.png",
      "data:text/html,<script>alert(1)</script>",
    ]) {
      expect(getSafeRasterImageUrl(unsafe)).toBeNull()
      expect(getSafeMediaUrl(unsafe)).toBeNull()
    }
    expect(getImageUrl("")).toBeUndefined()
    expect(getImageUrl(null, "/fallback.png")).toBe("/fallback.png")
  })
})
