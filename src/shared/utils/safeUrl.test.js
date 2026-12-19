import { describe, expect, it } from "vitest"
import {
  getSafeExternalHttpUrl,
  getSafeHttpUrlOrRelative,
  getYouTubeVideoId,
} from "./safeUrl"

describe("getSafeExternalHttpUrl (CS-21)", () => {
  it("rejects script-capable schemes", () => {
    expect(getSafeExternalHttpUrl("javascript:alert(1)")).toBeNull()
    expect(getSafeExternalHttpUrl(" JavaScript:alert(1) ")).toBeNull()
    expect(getSafeExternalHttpUrl("data:text/html,<script>1</script>")).toBeNull()
    expect(getSafeExternalHttpUrl("vbscript:msgbox(1)")).toBeNull()
    expect(getSafeExternalHttpUrl("file:///etc/passwd")).toBeNull()
  })

  it("accepts http(s) URLs", () => {
    expect(getSafeExternalHttpUrl("https://example.com/lesson")).toBe(
      "https://example.com/lesson",
    )
    expect(getSafeExternalHttpUrl("http://example.com")).toBe(
      "http://example.com/",
    )
  })

  it("normalises scheme-less and protocol-relative values", () => {
    expect(getSafeExternalHttpUrl("example.com/lesson")).toBe(
      "https://example.com/lesson",
    )
    expect(getSafeExternalHttpUrl("//example.com/lesson")).toBe(
      "https://example.com/lesson",
    )
  })

  it("rejects empty input", () => {
    expect(getSafeExternalHttpUrl("")).toBeNull()
    expect(getSafeExternalHttpUrl("   ")).toBeNull()
    expect(getSafeExternalHttpUrl(null)).toBeNull()
  })

  it("rejects relative paths instead of turning them into fake hosts", () => {
    expect(getSafeExternalHttpUrl("/api/media/123")).toBeNull()
    expect(getSafeExternalHttpUrl("/workspace/profile/1")).toBeNull()
  })

  it("rejects control characters and backslash tricks", () => {
    expect(getSafeExternalHttpUrl("https://example.com/\u0000evil")).toBeNull()
    expect(getSafeExternalHttpUrl("https://example.com/\r\nSet-Cookie: x")).toBeNull()
    expect(getSafeExternalHttpUrl("https://example.com/\u001f")).toBeNull()
    expect(getSafeExternalHttpUrl("https:/\\evil.example/x")).toBeNull()
  })

  it("rejects URLs with embedded userinfo credentials", () => {
    expect(getSafeExternalHttpUrl("https://user:pass@evil.com/x.mp4")).toBeNull()
    expect(getSafeExternalHttpUrl("https://user@evil.com/x.mp4")).toBeNull()
  })
})

describe("getSafeHttpUrlOrRelative (CS-21)", () => {
  it("keeps same-origin paths used by authenticated media gateways", () => {
    expect(getSafeHttpUrlOrRelative("/api/media/123")).toBe("/api/media/123")
    expect(getSafeHttpUrlOrRelative("/api/instructor-profile/media/7/intro-video")).toBe(
      "/api/instructor-profile/media/7/intro-video",
    )
  })

  it("rejects protocol-relative and backslash-smuggled paths", () => {
    expect(getSafeHttpUrlOrRelative("//evil.example/x")).toBeNull()
    expect(getSafeHttpUrlOrRelative("/\\evil.example/x")).toBeNull()
    expect(getSafeHttpUrlOrRelative("/api\\media")).toBeNull()
  })

  it("still validates absolute URLs", () => {
    expect(getSafeHttpUrlOrRelative("javascript:alert(1)")).toBeNull()
    expect(getSafeHttpUrlOrRelative("https://cdn.example.com/a.pdf")).toBe(
      "https://cdn.example.com/a.pdf",
    )
  })
})

describe("getYouTubeVideoId (CS-21)", () => {
  it("returns ids only for real YouTube hosts", () => {
    expect(getYouTubeVideoId("https://www.youtube.com/watch?v=abcdefghijk")).toBe(
      "abcdefghijk",
    )
    expect(getYouTubeVideoId("https://youtu.be/abcdefghijk")).toBe("abcdefghijk")
    expect(
      getYouTubeVideoId("https://evil.example/?q=youtube.com/watch?v=abcdefghijk"),
    ).toBeNull()
    expect(getYouTubeVideoId("javascript:alert('youtube.com/watch?v=abcdefghijk')")).toBeNull()
  })
})
