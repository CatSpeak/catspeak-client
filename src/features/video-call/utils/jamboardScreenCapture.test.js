// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  MAX_BG_IMAGE_CHARS,
  captureScreenShareFrame,
  captureVideoElementToDataUrl,
  isSafeJamboardImageDataUrl,
  resolveLiveScreenVideoElement,
} from "./jamboardScreenCapture"

const VALID_JPEG = `data:image/jpeg;base64,${"A".repeat(64)}`

afterEach(() => {
  vi.restoreAllMocks()
})

describe("jamboardScreenCapture", () => {
  it("validates safe raster data URLs and rejects SVG, external URLs, and oversized payloads", () => {
    expect(isSafeJamboardImageDataUrl(VALID_JPEG)).toBe(true)
    expect(
      isSafeJamboardImageDataUrl(`data:image/png;base64,${"B".repeat(64)}`),
    ).toBe(true)
    expect(
      isSafeJamboardImageDataUrl(`data:image/webp;base64,${"C".repeat(64)}`),
    ).toBe(true)

    expect(
      isSafeJamboardImageDataUrl(`data:image/svg+xml;base64,${"A".repeat(64)}`),
    ).toBe(false)
    expect(
      isSafeJamboardImageDataUrl("https://evil.example/screen.png"),
    ).toBe(false)
    expect(
      isSafeJamboardImageDataUrl(
        `data:image/jpeg;base64,${"A".repeat(MAX_BG_IMAGE_CHARS + 10)}`,
      ),
    ).toBe(false)
    expect(isSafeJamboardImageDataUrl("data:image/jpeg;base64,short")).toBe(
      false,
    )
  })

  it("captures a ready video element onto a contained JPEG data URL", () => {
    const drawImage = vi.fn()
    const fillRect = vi.fn()
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      fillStyle: "",
      fillRect,
      drawImage,
    })
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
      VALID_JPEG,
    )

    const videoEl = { videoWidth: 1920, videoHeight: 1080 }
    const result = captureVideoElementToDataUrl(videoEl)

    expect(result).toBe(VALID_JPEG)
    expect(fillRect).toHaveBeenCalledTimes(1)
    expect(drawImage).toHaveBeenCalledWith(videoEl, 0, 0, 1280, 720)
  })

  it("returns null when video has no dimensions yet", () => {
    expect(captureVideoElementToDataUrl({ videoWidth: 0, videoHeight: 0 })).toBe(
      null,
    )
  })

  it("resolves live video from attachedElements and captures via captureScreenShareFrame", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      fillStyle: "",
      fillRect: vi.fn(),
      drawImage: vi.fn(),
    })
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
      VALID_JPEG,
    )

    const attachedEl = { videoWidth: 1280, videoHeight: 720 }
    const trackRef = {
      publication: {
        track: {
          attachedElements: [attachedEl],
        },
      },
    }

    expect(resolveLiveScreenVideoElement({ trackRef })).toBe(attachedEl)
    const captured = await captureScreenShareFrame({ trackRef })
    expect(captured).toBe(VALID_JPEG)
  })
})
