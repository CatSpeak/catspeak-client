/**
 * Safe Screen Share frame capture utilities for Jamboard (Hướng 1 + 2).
 *
 * Captures frames strictly as bounded base64 raster data URLs (`jpeg`/`png`/`webp`,
 * `<= 180 KB`) so they can be chunked reliably across LiveKit DataChannel without
 * external URLs or oversized payloads.
 */

import { computeContainedMediaRect } from "./annotationGeometry.js"

export const MAX_BG_IMAGE_CHARS = 180_000
export const BG_IMAGE_CHUNK_CHARS = 8192
export const MAX_BG_IMAGE_CHUNKS = 24

const SAFE_DATA_IMAGE_PATTERN =
  /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/

const CAPTURE_PRESETS = [
  { w: 1280, h: 720, q: 0.72 },
  { w: 1280, h: 720, q: 0.54 },
  { w: 960, h: 540, q: 0.52 },
]

export const isSafeJamboardImageDataUrl = (value) =>
  typeof value === "string" &&
  value.length > 32 &&
  value.length <= MAX_BG_IMAGE_CHARS &&
  SAFE_DATA_IMAGE_PATTERN.test(value)

export const captureVideoElementToDataUrl = (
  videoEl,
  { maxChars = MAX_BG_IMAGE_CHARS } = {},
) => {
  if (
    !videoEl ||
    typeof document === "undefined" ||
    !(videoEl.videoWidth > 0) ||
    !(videoEl.videoHeight > 0)
  ) {
    return null
  }

  const canvas = document.createElement("canvas")
  for (const preset of CAPTURE_PRESETS) {
    canvas.width = preset.w
    canvas.height = preset.h
    const ctx = canvas.getContext("2d")
    if (!ctx) return null

    ctx.fillStyle = "#0f172a"
    ctx.fillRect(0, 0, preset.w, preset.h)
    const rect = computeContainedMediaRect(
      preset.w,
      preset.h,
      videoEl.videoWidth,
      videoEl.videoHeight,
    )

    try {
      ctx.drawImage(videoEl, rect.x, rect.y, rect.width, rect.height)
      const dataUrl = canvas.toDataURL("image/jpeg", preset.q)
      if (isSafeJamboardImageDataUrl(dataUrl) && dataUrl.length <= maxChars) {
        return dataUrl
      }
    } catch {
      return null
    }
  }

  return null
}

export const resolveLiveScreenVideoElement = ({
  videoElement = null,
  trackRef = null,
} = {}) => {
  if (
    videoElement &&
    videoElement.videoWidth > 0 &&
    videoElement.videoHeight > 0
  ) {
    return videoElement
  }

  const attached = trackRef?.publication?.track?.attachedElements
  if (Array.isArray(attached)) {
    const ready = attached.find(
      (el) => el && el.videoWidth > 0 && el.videoHeight > 0,
    )
    if (ready) return ready
  }

  return null
}

const waitForVideoReady = (video, timeoutMs = 900) =>
  new Promise((resolve) => {
    if (video.videoWidth > 0 && video.videoHeight > 0) {
      resolve(true)
      return
    }

    let settled = false
    let timer = null
    const finish = (ok) => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      video.removeEventListener("loadeddata", onReady)
      video.removeEventListener("loadedmetadata", onReady)
      video.removeEventListener("error", onFail)
      resolve(ok)
    }
    const onReady = () => finish(video.videoWidth > 0 && video.videoHeight > 0)
    const onFail = () => finish(false)

    video.addEventListener("loadeddata", onReady)
    video.addEventListener("loadedmetadata", onReady)
    video.addEventListener("error", onFail)
    timer = setTimeout(() => finish(video.videoWidth > 0 && video.videoHeight > 0), timeoutMs)
  })

export const captureScreenShareFrame = async ({
  videoElement = null,
  trackRef = null,
} = {}) => {
  const ready = resolveLiveScreenVideoElement({ videoElement, trackRef })
  if (ready) {
    return captureVideoElementToDataUrl(ready)
  }

  const track = trackRef?.publication?.track
  if (
    !track ||
    typeof track.attach !== "function" ||
    typeof document === "undefined"
  ) {
    return null
  }

  const tempVideo = document.createElement("video")
  tempVideo.muted = true
  tempVideo.playsInline = true
  tempVideo.autoplay = true

  try {
    track.attach(tempVideo)
    const loaded = await waitForVideoReady(tempVideo, 900)
    if (!loaded) return null
    return captureVideoElementToDataUrl(tempVideo)
  } catch {
    return null
  } finally {
    try {
      track.detach?.(tempVideo)
    } catch {
      // ignore detach errors on ended tracks
    }
  }
}
