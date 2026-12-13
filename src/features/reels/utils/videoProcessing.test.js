// @vitest-environment happy-dom
import { describe, expect, it } from "vitest"
import {
  analyzeCanvasFrame,
  buildCandidateCoverTimestamps,
  clampTrimRange,
  computeAspectPreservingDimensions,
  detectContainerFromMagicBytes,
  isTrimRangeModified,
} from "./videoProcessing"

describe("videoProcessing core utilities", () => {
  it("clamps trim ranges safely without inventing arbitrary max duration caps", () => {
    expect(clampTrimRange(0, 180, 180)).toEqual({ start: 0, end: 180 })
    expect(clampTrimRange(2.5, 9.25, 15)).toEqual({ start: 2.5, end: 9.25 })
    // Enforces minimum 0.5s technical span when handles cross
    expect(clampTrimRange(5, 5.1, 10)).toEqual({ start: 5, end: 5.5 })
    expect(clampTrimRange(9.9, 10, 10)).toEqual({ start: 9.5, end: 10 })
    // Handles ultra-short <0.5s videos gracefully
    expect(clampTrimRange(0, 0.3, 0.3)).toEqual({ start: 0, end: 0.3 })
  })

  it("detects whether a video trim range was actually modified", () => {
    expect(isTrimRangeModified(0, 10, 10)).toBe(false)
    expect(isTrimRangeModified(0.02, 9.98, 10)).toBe(false)
    expect(isTrimRangeModified(1.2, 10, 10)).toBe(true)
    expect(isTrimRangeModified(0, 8.5, 10)).toBe(true)
    expect(isTrimRangeModified(1.5, 7.0, 10)).toBe(true)
  })

  it("preserves exact 9:16, 16:9, and 1:1 proportions when computing cover dimensions", () => {
    expect(computeAspectPreservingDimensions(1080, 1920, 1080)).toEqual({
      width: 608,
      height: 1080,
    })
    expect(computeAspectPreservingDimensions(1920, 1080, 1080)).toEqual({
      width: 1080,
      height: 608,
    })
    expect(computeAspectPreservingDimensions(1440, 1440, 1080)).toEqual({
      width: 1080,
      height: 1080,
    })
    expect(computeAspectPreservingDimensions(640, 360, 1080)).toEqual({
      width: 640,
      height: 360,
    })
  })

  it("rejects transparent undecoded buffers and pitch-black frames while accepting real visual frames", () => {
    const makeMockCtx = (rgbaPixelFn) => ({
      getImageData: (_x, _y, w, h) => {
        const data = new Uint8ClampedArray(w * h * 4)
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const idx = (y * w + x) * 4
            const [r, g, b, a] = rgbaPixelFn(x, y, w, h)
            data[idx] = r
            data[idx + 1] = g
            data[idx + 2] = b
            data[idx + 3] = a
          }
        }
        return { data }
      },
    })

    // 1. Transparent buffer (undecoded frame)
    const transparent = analyzeCanvasFrame(
      makeMockCtx(() => [0, 0, 0, 0]),
      64,
      64,
    )
    expect(transparent.isValid).toBe(false)
    expect(transparent.isTransparent).toBe(true)

    // 2. Solid black frame
    const black = analyzeCanvasFrame(
      makeMockCtx(() => [2, 2, 2, 255]),
      64,
      64,
    )
    expect(black.isValid).toBe(false)
    expect(black.isBlack).toBe(true)

    // 3. Valid visual frame with color/contrast
    const colorful = analyzeCanvasFrame(
      makeMockCtx((x, y, w) => [
        Math.round((x / w) * 240),
        120,
        (y % 2) * 180,
        255,
      ]),
      64,
      64,
    )
    expect(colorful.isValid).toBe(true)
    expect(colorful.isBlack).toBe(false)
    expect(colorful.isTransparent).toBe(false)
  })

  it("generates fallback cover timestamps strictly within the selected trim range", () => {
    const candidates = buildCandidateCoverTimestamps(2.0, 2.0, 8.0)
    expect(candidates.length).toBeGreaterThan(3)
    for (const t of candidates) {
      expect(t).toBeGreaterThanOrEqual(2.0)
      expect(t).toBeLessThanOrEqual(8.0)
    }
  })

  it("matches magic bytes to .mp4 and .webm extensions for Backend StorageSecurityValidator", async () => {
    const mp4Bytes = new Uint8Array([
      0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d,
    ])
    const webmBytes = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81])

    expect(await detectContainerFromMagicBytes(new Blob([mp4Bytes]))).toEqual({
      ext: "mp4",
      mime: "video/mp4",
    })
    expect(await detectContainerFromMagicBytes(new Blob([webmBytes]))).toEqual({
      ext: "webm",
      mime: "video/webm",
    })
  })
})
