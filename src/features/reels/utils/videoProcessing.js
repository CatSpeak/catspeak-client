/**
 * Browser-native video processing utilities for Reels:
 * - Accurate metadata & finite duration resolution (including streamed WebM files)
 * - Decoded frame readiness synchronization (requestVideoFrameCallback + rAF fallback)
 * - Canvas pixel inspection to reject black, transparent, or undecoded frames
 * - Multi-timestamp smart fallback for automatic Cover extraction
 * - High-quality browser-side video + audio segment trimming (HTMLVideoElement + Web Audio + MediaRecorder)
 * - Magic-byte container detection aligned with Backend StorageSecurityValidator
 */

export const MIN_TRIM_DURATION_SECONDS = 0.5
export const TRIM_EPSILON_SECONDS = 0.05
export const MAX_REEL_VIDEO_BYTES = 100 * 1024 * 1024

export class VideoProcessingError extends Error {
  constructor(message, code = "VIDEO_PROCESSING_ERROR") {
    super(message)
    this.name = "VideoProcessingError"
    this.code = code
  }
}

export function createAbortError(message = "Video operation was cancelled.") {
  try {
    return new DOMException(message, "AbortError")
  } catch {
    const err = new Error(message)
    err.name = "AbortError"
    return err
  }
}

export function throwIfAborted(signal) {
  if (signal?.aborted) {
    throw createAbortError()
  }
}

export function isAbortError(error) {
  return (
    error?.name === "AbortError" ||
    error?.code === "ABORT_ERR" ||
    error?.code === "ABORTED"
  )
}

/**
 * Clamp [start, end] cleanly within [0, duration] while enforcing a safe minimum clip span.
 */
export function clampTrimRange(
  rawStart,
  rawEnd,
  duration,
  minDuration = MIN_TRIM_DURATION_SECONDS,
) {
  const safeDuration =
    Number.isFinite(duration) && duration > 0 ? duration : 0
  if (safeDuration <= 0) {
    return { start: 0, end: 0 }
  }

  const effectiveMinSpan = Math.min(minDuration, safeDuration)
  let start = Number.isFinite(rawStart) ? rawStart : 0
  let end = Number.isFinite(rawEnd) ? rawEnd : safeDuration

  start = Math.max(0, Math.min(start, safeDuration))
  end = Math.max(0, Math.min(end, safeDuration))

  if (end < start) {
    const temp = start
    start = end
    end = temp
  }

  if (end - start < effectiveMinSpan) {
    if (start + effectiveMinSpan <= safeDuration) {
      end = start + effectiveMinSpan
    } else {
      end = safeDuration
      start = Math.max(0, safeDuration - effectiveMinSpan)
    }
  }

  return {
    start: Math.round(start * 1000) / 1000,
    end: Math.round(end * 1000) / 1000,
  }
}

/**
 * Determine whether the user selected a sub-segment rather than the full video.
 */
export function isTrimRangeModified(
  trimStart,
  trimEnd,
  duration,
  epsilon = TRIM_EPSILON_SECONDS,
) {
  if (!Number.isFinite(duration) || duration <= 0) return false
  if (!Number.isFinite(trimStart) || !Number.isFinite(trimEnd)) return false
  if (trimEnd <= trimStart) return false

  return trimStart > epsilon || trimEnd < duration - epsilon
}

/**
 * Compute proportional dimensions preserving exact original aspect ratio without distortion.
 */
export function computeAspectPreservingDimensions(
  sourceWidth,
  sourceHeight,
  maxDimension = 1080,
) {
  const width = Number(sourceWidth)
  const height = Number(sourceHeight)
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { width: 0, height: 0 }
  }

  if (!maxDimension || (width <= maxDimension && height <= maxDimension)) {
    return { width: Math.round(width), height: Math.round(height) }
  }

  const scale = maxDimension / Math.max(width, height)
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

/**
 * Inspect a rendered 2D canvas to determine whether a real, non-black, non-empty video frame
 * was actually decoded and painted.
 */
export function analyzeCanvasFrame(ctx, width, height) {
  if (!ctx || width <= 0 || height <= 0) {
    return {
      isValid: false,
      isBlack: true,
      isTransparent: true,
      meanLuminance: 0,
      maxLuminance: 0,
      brightPixelRatio: 0,
      luminanceVariance: 0,
    }
  }

  let imageData
  try {
    imageData = ctx.getImageData(0, 0, width, height)
  } catch {
    // Tainted canvas (CORS) cannot read pixels
    return {
      isValid: false,
      isBlack: false,
      isTransparent: false,
      tainted: true,
      meanLuminance: 0,
      maxLuminance: 0,
      brightPixelRatio: 0,
      luminanceVariance: 0,
    }
  }

  const data = imageData?.data
  if (!data || data.length < 4) {
    return {
      isValid: false,
      isBlack: true,
      isTransparent: true,
      meanLuminance: 0,
      maxLuminance: 0,
      brightPixelRatio: 0,
      luminanceVariance: 0,
    }
  }

  const gridCols = Math.min(32, width)
  const gridRows = Math.min(32, height)
  let totalSamples = 0
  let opaqueSamples = 0
  let brightSamples = 0
  let sumLum = 0
  let sumLumSq = 0
  let maxLuminance = 0

  for (let row = 0; row < gridRows; row++) {
    const y = Math.min(height - 1, Math.floor(((row + 0.5) * height) / gridRows))
    for (let col = 0; col < gridCols; col++) {
      const x = Math.min(width - 1, Math.floor(((col + 0.5) * width) / gridCols))
      const idx = (y * width + x) * 4
      const r = data[idx]
      const g = data[idx + 1]
      const b = data[idx + 2]
      const a = data[idx + 3]

      totalSamples += 1
      if (a > 16) {
        opaqueSamples += 1
      }

      // ITU-R BT.709 relative luminance (0..255)
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
      sumLum += lum
      sumLumSq += lum * lum
      if (lum > maxLuminance) {
        maxLuminance = lum
      }
      if (lum > 16) {
        brightSamples += 1
      }
    }
  }

  if (totalSamples === 0) {
    return {
      isValid: false,
      isBlack: true,
      isTransparent: true,
      meanLuminance: 0,
      maxLuminance: 0,
      brightPixelRatio: 0,
      luminanceVariance: 0,
    }
  }

  const opaqueRatio = opaqueSamples / totalSamples
  const isTransparent = opaqueRatio < 0.5
  const meanLuminance = sumLum / totalSamples
  const luminanceVariance = Math.max(0, sumLumSq / totalSamples - meanLuminance * meanLuminance)
  const brightPixelRatio = brightSamples / totalSamples

  // A frame is considered black/blank if nearly all sampled pixels are pitch-dark
  // AND there is almost no contrast/detail anywhere across the frame.
  const isBlack =
    !isTransparent &&
    meanLuminance < 10 &&
    brightPixelRatio < 0.025 &&
    luminanceVariance < 20 &&
    maxLuminance < 28

  return {
    isValid: !isTransparent && !isBlack,
    isBlack,
    isTransparent,
    meanLuminance,
    maxLuminance,
    brightPixelRatio,
    luminanceVariance,
  }
}

/**
 * Wait until the browser compositor has presented a decoded video frame.
 * Uses requestVideoFrameCallback when available, raced safely with a double-rAF fallback
 * so paused videos at an already-presented frame never hang.
 */
export function waitForPresentedVideoFrame(video, { signal, timeoutMs = 140 } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(createAbortError())
      return
    }

    let settled = false
    let rvfcId = null
    let raf1 = null
    let raf2 = null
    let timerId = null

    const cleanup = () => {
      if (signal) {
        signal.removeEventListener("abort", onAbort)
      }
      if (
        rvfcId !== null &&
        video &&
        typeof video.cancelVideoFrameCallback === "function"
      ) {
        try {
          video.cancelVideoFrameCallback(rvfcId)
        } catch {
          // Ignore cancellation errors on detached video
        }
      }
      if (raf1 !== null && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(raf1)
      }
      if (raf2 !== null && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(raf2)
      }
      if (timerId !== null) {
        clearTimeout(timerId)
      }
    }

    const finish = () => {
      if (settled) return
      settled = true
      cleanup()
      resolve()
    }

    const onAbort = () => {
      if (settled) return
      settled = true
      cleanup()
      reject(createAbortError())
    }

    if (signal) {
      signal.addEventListener("abort", onAbort, { once: true })
    }

    const scheduleDoubleRaf = () => {
      if (typeof requestAnimationFrame !== "function") {
        timerId = setTimeout(finish, 16)
        return
      }
      raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(finish)
      })
    }

    if (video && typeof video.requestVideoFrameCallback === "function") {
      try {
        rvfcId = video.requestVideoFrameCallback(() => {
          finish()
        })
      } catch {
        scheduleDoubleRaf()
        return
      }
      // Fallback if the frame was already presented while paused and rVFC doesn't re-fire
      timerId = setTimeout(() => {
        scheduleDoubleRaf()
      }, timeoutMs)
    } else {
      scheduleDoubleRaf()
    }
  })
}

/**
 * Wait for a video element to load metadata and decode initial data, resolving finite duration
 * even for streamed WebM blobs that initially report duration === Infinity.
 */
export async function ensureVideoReady(
  video,
  { signal, timeoutMs = 10000 } = {},
) {
  throwIfAborted(signal)
  if (!video) {
    throw new VideoProcessingError("Video element is unavailable.", "NO_VIDEO")
  }

  if (video.error) {
    throw new VideoProcessingError("Failed to decode video source.", "DECODE_ERROR")
  }

  const hasMetadataAndFrame = () =>
    video.readyState >= 2 &&
    video.videoWidth > 0 &&
    video.videoHeight > 0 &&
    Number.isFinite(video.duration) &&
    video.duration > 0

  if (!hasMetadataAndFrame()) {
    await new Promise((resolve, reject) => {
      let settled = false
      let timerId = null

      const cleanup = () => {
        video.removeEventListener("loadedmetadata", onProgressEvent)
        video.removeEventListener("loadeddata", onProgressEvent)
        video.removeEventListener("canplay", onProgressEvent)
        video.removeEventListener("durationchange", onProgressEvent)
        video.removeEventListener("error", onError)
        if (signal) signal.removeEventListener("abort", onAbort)
        if (timerId !== null) clearTimeout(timerId)
      }

      const checkReady = () => {
        if (settled) return
        // Once readyState >= 1 and dimensions exist, handle Infinity duration separately below
        if (
          video.readyState >= 2 &&
          video.videoWidth > 0 &&
          video.videoHeight > 0 &&
          (Number.isFinite(video.duration) || video.duration === Infinity)
        ) {
          settled = true
          cleanup()
          resolve()
        }
      }

      const onProgressEvent = () => checkReady()

      const onError = () => {
        if (settled) return
        settled = true
        cleanup()
        reject(new VideoProcessingError("Failed to load video metadata.", "DECODE_ERROR"))
      }

      const onAbort = () => {
        if (settled) return
        settled = true
        cleanup()
        reject(createAbortError())
      }

      video.addEventListener("loadedmetadata", onProgressEvent)
      video.addEventListener("loadeddata", onProgressEvent)
      video.addEventListener("canplay", onProgressEvent)
      video.addEventListener("durationchange", onProgressEvent)
      video.addEventListener("error", onError)
      if (signal) signal.addEventListener("abort", onAbort, { once: true })

      timerId = setTimeout(() => {
        if (settled) return
        settled = true
        cleanup()
        if (video.readyState >= 1 && video.videoWidth > 0 && video.videoHeight > 0) {
          resolve()
        } else {
          reject(new VideoProcessingError("Loading video timed out.", "LOAD_TIMEOUT"))
        }
      }, timeoutMs)

      checkReady()
    })
  }

  throwIfAborted(signal)

  // Resolve WebM Infinity duration bug in Chromium
  if (!Number.isFinite(video.duration) || video.duration <= 0) {
    await new Promise((resolve, reject) => {
      let settled = false
      const timerId = setTimeout(() => {
        if (settled) return
        settled = true
        cleanup()
        resolve()
      }, 2500)

      const cleanup = () => {
        video.removeEventListener("timeupdate", onTimeUpdate)
        video.removeEventListener("durationchange", onDurationChange)
        video.removeEventListener("seeked", onSeeked)
        video.removeEventListener("error", onError)
        if (signal) signal.removeEventListener("abort", onAbort)
        clearTimeout(timerId)
      }

      const checkFinite = () => {
        if (!settled && Number.isFinite(video.duration) && video.duration > 0) {
          settled = true
          cleanup()
          resolve()
        }
      }

      const onTimeUpdate = () => checkFinite()
      const onDurationChange = () => checkFinite()
      const onSeeked = () => checkFinite()
      const onError = () => {
        if (settled) return
        settled = true
        cleanup()
        reject(new VideoProcessingError("Failed to resolve video duration.", "DECODE_ERROR"))
      }
      const onAbort = () => {
        if (settled) return
        settled = true
        cleanup()
        reject(createAbortError())
      }

      video.addEventListener("timeupdate", onTimeUpdate)
      video.addEventListener("durationchange", onDurationChange)
      video.addEventListener("seeked", onSeeked)
      video.addEventListener("error", onError)
      if (signal) signal.addEventListener("abort", onAbort, { once: true })

      try {
        video.currentTime = 1e101
      } catch {
        settled = true
        cleanup()
        resolve()
      }
    })
  }

  throwIfAborted(signal)

  if (
    !Number.isFinite(video.duration) ||
    video.duration <= 0 ||
    video.videoWidth <= 0 ||
    video.videoHeight <= 0
  ) {
    throw new VideoProcessingError(
      "Invalid video dimensions or duration.",
      "INVALID_METADATA",
    )
  }

  return {
    duration: video.duration,
    videoWidth: video.videoWidth,
    videoHeight: video.videoHeight,
  }
}

/**
 * Mount a temporary off-screen <video> element in the DOM so Chromium does not throttle
 * hardware frame decoding (which happens on detached or display:none video elements).
 */
export function createOffscreenVideoElement(sourceUrl, { muted = true } = {}) {
  const video = document.createElement("video")
  video.style.position = "fixed"
  video.style.top = "0"
  video.style.left = "-9999px"
  video.style.width = "2px"
  video.style.height = "2px"
  video.style.opacity = "0.01"
  video.style.pointerEvents = "none"
  video.style.zIndex = "-1"

  video.muted = muted
  video.playsInline = true
  video.preload = "auto"

  // Only set crossOrigin for remote http(s) URLs; blob:/data: URLs are same-origin
  if (/^https?:\/\//i.test(sourceUrl)) {
    try {
      const targetOrigin = new URL(sourceUrl, window.location.href).origin
      if (targetOrigin !== window.location.origin) {
        video.crossOrigin = "anonymous"
      }
    } catch {
      video.crossOrigin = "anonymous"
    }
  }

  if (document?.body) {
    document.body.appendChild(video)
  }

  video.src = sourceUrl
  try {
    video.load()
  } catch {
    // Ignore environments where HTMLMediaElement.load is stubbed
  }

  const cleanup = () => {
    try {
      video.pause()
      video.removeAttribute("src")
      video.src = ""
      video.load()
    } catch {
      // Ignore cleanup errors
    }
    if (video.parentNode) {
      video.parentNode.removeChild(video)
    }
  }

  return { video, cleanup }
}

/**
 * Deterministically seek a video element to targetTime and wait until seeking completes
 * AND the decoded frame has been presented.
 */
export async function seekVideoToTime(
  video,
  targetTime,
  { signal, timeoutMs = 6000 } = {},
) {
  throwIfAborted(signal)
  const { duration } = await ensureVideoReady(video, { signal, timeoutMs })

  // Keep target strictly within decodable bounds (avoid exact duration EOF which can clear frame buffer)
  const maxSafeTime = Math.max(0, duration - 0.04)
  const clampedTime = Math.max(0, Math.min(Number(targetTime) || 0, maxSafeTime))

  const needsSeek =
    video.seeking ||
    video.readyState < 2 ||
    Math.abs(video.currentTime - clampedTime) > 0.02

  if (needsSeek) {
    await new Promise((resolve, reject) => {
      let settled = false
      let timerId = null

      const cleanup = () => {
        video.removeEventListener("seeked", onSeekedOrData)
        video.removeEventListener("canplay", onSeekedOrData)
        video.removeEventListener("loadeddata", onSeekedOrData)
        video.removeEventListener("error", onError)
        if (signal) signal.removeEventListener("abort", onAbort)
        if (timerId !== null) clearTimeout(timerId)
      }

      const onSeekedOrData = () => {
        if (settled) return
        if (!video.seeking && video.readyState >= 2) {
          settled = true
          cleanup()
          resolve()
        }
      }

      const onError = () => {
        if (settled) return
        settled = true
        cleanup()
        reject(new VideoProcessingError("Error while seeking video.", "SEEK_ERROR"))
      }

      const onAbort = () => {
        if (settled) return
        settled = true
        cleanup()
        reject(createAbortError())
      }

      video.addEventListener("seeked", onSeekedOrData)
      video.addEventListener("canplay", onSeekedOrData)
      video.addEventListener("loadeddata", onSeekedOrData)
      video.addEventListener("error", onError)
      if (signal) signal.addEventListener("abort", onAbort, { once: true })

      timerId = setTimeout(() => {
        if (settled) return
        settled = true
        cleanup()
        if (!video.seeking && video.readyState >= 2) {
          resolve()
        } else {
          reject(new VideoProcessingError("Video seek timed out.", "SEEK_TIMEOUT"))
        }
      }, timeoutMs)

      try {
        video.currentTime = clampedTime
      } catch (err) {
        settled = true
        cleanup()
        reject(err)
      }
    })
  }

  await waitForPresentedVideoFrame(video, { signal })
  throwIfAborted(signal)

  return clampedTime
}

/**
 * Build candidate fallback timestamps inside [segmentStart, segmentEnd] when an initial frame
 * (such as t = 0.0s or 0.1s) is black due to fade-in or B-frame decoder warmup.
 */
export function buildCandidateCoverTimestamps(
  preferredTime,
  segmentStart,
  segmentEnd,
) {
  const start = Math.max(0, Number(segmentStart) || 0)
  const end = Math.max(start, Number(segmentEnd) || 0)
  const span = Math.max(0, end - start)

  const rawCandidates = [
    preferredTime,
    start + Math.min(0.5, span * 0.12),
    start + Math.min(1.2, span * 0.25),
    start + span * 0.45,
    start + span * 0.65,
    start + span * 0.85,
    start + Math.min(0.15, span * 0.05),
  ]

  const unique = []
  for (const t of rawCandidates) {
    if (!Number.isFinite(t)) continue
    const clamped = Math.max(start, Math.min(t, Math.max(start, end - 0.04)))
    if (!unique.some((existing) => Math.abs(existing - clamped) < 0.06)) {
      unique.push(clamped)
    }
  }

  return unique.length > 0 ? unique : [start]
}

/**
 * Draw the current video frame onto a canvas at its exact original aspect ratio,
 * inspect pixel validity, and encode to a JPEG File.
 */
async function renderAndValidateCurrentFrame(
  video,
  { maxDim = 1080, quality = 0.88, signal } = {},
) {
  throwIfAborted(signal)

  const { width, height } = computeAspectPreservingDimensions(
    video.videoWidth,
    video.videoHeight,
    maxDim,
  )
  if (!width || !height) {
    throw new VideoProcessingError("Video frame has invalid dimensions.", "INVALID_DIMENSIONS")
  }

  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height

  const ctx = canvas.getContext("2d", { willReadFrequently: true })
  if (!ctx) {
    throw new VideoProcessingError("Canvas 2D context unavailable.", "NO_CANVAS_CTX")
  }

  ctx.drawImage(video, 0, 0, width, height)
  const analysis = analyzeCanvasFrame(ctx, width, height)

  if (analysis.tainted) {
    throw new VideoProcessingError(
      "Cannot capture video frame due to cross-origin restrictions.",
      "CORS_TAINTED",
    )
  }

  if (!analysis.isValid) {
    return {
      valid: false,
      analysis,
      blob: null,
      width,
      height,
    }
  }

  const blob = await new Promise((resolve) => {
    canvas.toBlob(resolve, "image/jpeg", quality)
  })
  throwIfAborted(signal)

  if (!blob || blob.size <= 0) {
    throw new VideoProcessingError("Encoded cover image is empty.", "EMPTY_BLOB")
  }

  return {
    valid: true,
    analysis,
    blob,
    width,
    height,
  }
}

/**
 * Capture a validated, non-black, non-empty cover File from a video element or source URL.
 * If the primary video element is hidden (e.g. mobile tab display:none) or fails to paint,
 * or if allowFallbackTimestamps is true and the initial frame is black, it automatically probes
 * fallback timestamps and/or an off-screen decoder element.
 */
export async function captureValidatedCoverFrame({
  videoElement = null,
  videoUrl = "",
  targetTime = 0.1,
  trimStart = 0,
  trimEnd = null,
  allowFallbackTimestamps = false,
  maxDim = 1080,
  quality = 0.88,
  signal,
} = {}) {
  throwIfAborted(signal)

  const isElementHidden =
    !videoElement ||
    (typeof window !== "undefined" &&
      videoElement.isConnected &&
      window.getComputedStyle(videoElement).display === "none")

  let offscreen = null
  const activeVideo = !isElementHidden
    ? videoElement
    : (() => {
        if (!videoUrl) {
          throw new VideoProcessingError("Video source is missing.", "NO_SOURCE")
        }
        offscreen = createOffscreenVideoElement(videoUrl, { muted: true })
        return offscreen.video
      })()

  try {
    const meta = await ensureVideoReady(activeVideo, { signal })
    const segStart = Math.max(0, Math.min(Number(trimStart) || 0, meta.duration))
    const segEnd =
      Number.isFinite(trimEnd) && trimEnd > segStart
        ? Math.min(trimEnd, meta.duration)
        : meta.duration

    const candidates = allowFallbackTimestamps
      ? buildCandidateCoverTimestamps(targetTime, segStart, segEnd)
      : [Math.max(segStart, Math.min(Number(targetTime) || 0, Math.max(segStart, segEnd - 0.04)))]

    let lastAnalysis = null

    for (const candidateTime of candidates) {
      throwIfAborted(signal)
      const actualTime = await seekVideoToTime(activeVideo, candidateTime, { signal })
      let capture = await renderAndValidateCurrentFrame(activeVideo, {
        maxDim,
        quality,
        signal,
      })

      // Retry once after an extra decoder tick if the buffer was transparent (not yet painted)
      if (!capture.valid && capture.analysis?.isTransparent) {
        await new Promise((r) => setTimeout(r, 80))
        await waitForPresentedVideoFrame(activeVideo, { signal })
        capture = await renderAndValidateCurrentFrame(activeVideo, {
          maxDim,
          quality,
          signal,
        })
      }

      lastAnalysis = capture.analysis

      if (capture.valid && capture.blob) {
        const file = new File([capture.blob], "cover.jpg", {
          type: "image/jpeg",
          lastModified: Date.now(),
        })
        return {
          file,
          capturedTime: actualTime,
          width: capture.width,
          height: capture.height,
          videoWidth: meta.videoWidth,
          videoHeight: meta.videoHeight,
          duration: meta.duration,
          analysis: capture.analysis,
        }
      }
    }

    // If the in-DOM element failed (e.g., browser suspended its compositor surface), try once offscreen
    if (!offscreen && videoUrl) {
      offscreen = createOffscreenVideoElement(videoUrl, { muted: true })
      const offMeta = await ensureVideoReady(offscreen.video, { signal })
      const offCandidates = allowFallbackTimestamps
        ? buildCandidateCoverTimestamps(targetTime, segStart, Math.min(segEnd, offMeta.duration))
        : candidates

      for (const candidateTime of offCandidates) {
        throwIfAborted(signal)
        const actualTime = await seekVideoToTime(offscreen.video, candidateTime, { signal })
        const capture = await renderAndValidateCurrentFrame(offscreen.video, {
          maxDim,
          quality,
          signal,
        })
        lastAnalysis = capture.analysis
        if (capture.valid && capture.blob) {
          const file = new File([capture.blob], "cover.jpg", {
            type: "image/jpeg",
            lastModified: Date.now(),
          })
          return {
            file,
            capturedTime: actualTime,
            width: capture.width,
            height: capture.height,
            videoWidth: offMeta.videoWidth,
            videoHeight: offMeta.videoHeight,
            duration: offMeta.duration,
            analysis: capture.analysis,
          }
        }
      }
    }

    throw new VideoProcessingError(
      lastAnalysis?.isBlack
        ? "Selected video frame is completely black."
        : "Selected video frame could not be decoded.",
      lastAnalysis?.isBlack ? "BLACK_FRAME" : "INVALID_FRAME",
    )
  } finally {
    if (offscreen) {
      offscreen.cleanup()
    }
  }
}

/**
 * Extract filmstrip preview thumbnails across [segmentStart, segmentEnd] at the video's
 * true aspect ratio, ensuring every seek completes before drawing.
 */
export async function extractFilmstripFrames(
  videoUrl,
  {
    count = 6,
    segmentStart = 0,
    segmentEnd = null,
    thumbMaxDim = 160,
    signal,
  } = {},
) {
  throwIfAborted(signal)
  if (!videoUrl) return []

  const { video, cleanup } = createOffscreenVideoElement(videoUrl, { muted: true })
  try {
    const { duration, videoWidth, videoHeight } = await ensureVideoReady(video, {
      signal,
      timeoutMs: 8000,
    })

    const start = Math.max(0, Math.min(Number(segmentStart) || 0, duration))
    const end =
      Number.isFinite(segmentEnd) && segmentEnd > start
        ? Math.min(segmentEnd, duration)
        : duration
    const span = Math.max(0, end - start)

    const { width, height } = computeAspectPreservingDimensions(
      videoWidth,
      videoHeight,
      thumbMaxDim,
    )
    if (!width || !height) return []

    const frames = []
    const safeCount = Math.max(1, count)

    for (let i = 0; i < safeCount; i++) {
      throwIfAborted(signal)
      const ratio = safeCount === 1 ? 0.5 : 0.06 + (0.88 / (safeCount - 1)) * i
      const targetTime = start + span * ratio

      try {
        const actualTime = await seekVideoToTime(video, targetTime, {
          signal,
          timeoutMs: 2500,
        })
        const canvas = document.createElement("canvas")
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext("2d", { willReadFrequently: true })
        if (ctx) {
          ctx.drawImage(video, 0, 0, width, height)
          const analysis = analyzeCanvasFrame(ctx, width, height)
          if (!analysis.isTransparent) {
            const dataUrl = canvas.toDataURL("image/jpeg", 0.68)
            frames.push({
              url: dataUrl,
              time: actualTime,
              isBlack: analysis.isBlack,
              width,
              height,
            })
          }
        }
      } catch (err) {
        if (isAbortError(err)) throw err
      }
    }

    return frames
  } finally {
    cleanup()
  }
}

/**
 * Inspect first 12 magic bytes of a recorded video Blob so the output File extension and MIME
 * always match Backend StorageSecurityValidator.TryValidateMagicBytes.
 */
export async function detectContainerFromMagicBytes(blob, fallbackMime = "") {
  const headBuffer = await blob.slice(0, 16).arrayBuffer()
  const bytes = new Uint8Array(headBuffer)

  // WebM / Matroska EBML header: 0x1A 0x45 0xDF 0xA3
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3
  ) {
    return { ext: "webm", mime: "video/webm" }
  }

  // ISO BMFF / MP4: bytes[4..7] === "ftyp"
  if (
    bytes.length >= 8 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    return { ext: "mp4", mime: "video/mp4" }
  }

  // QuickTime MOV atoms ("moov", "wide", "free", "mdat")
  if (bytes.length >= 8) {
    const atom = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7])
    if (["moov", "wide", "free", "mdat", "pnot"].includes(atom)) {
      return { ext: "mov", mime: "video/quicktime" }
    }
  }

  const normalized = String(fallbackMime || "").split(";")[0].trim().toLowerCase()
  if (normalized === "video/mp4") {
    return { ext: "mp4", mime: "video/mp4" }
  }
  return { ext: "webm", mime: "video/webm" }
}

/**
 * Pick the highest-quality MediaRecorder MIME type supported by the current browser.
 */
export function selectSupportedRecorderMimeType(sourceFileName = "") {
  if (typeof MediaRecorder === "undefined") return ""

  const preferWebm = /\.(webm|mkv)$/i.test(sourceFileName)
  const mp4Candidates = [
    "video/mp4;codecs=avc1.640028,mp4a.40.2",
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/mp4;codecs=avc1,mp4a.40.2",
    "video/mp4",
  ]
  const webmCandidates = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ]

  const ordered = preferWebm
    ? [...webmCandidates, ...mp4Candidates]
    : [...mp4Candidates, ...webmCandidates]

  if (typeof MediaRecorder.isTypeSupported !== "function") {
    return ""
  }

  return ordered.find((mime) => MediaRecorder.isTypeSupported(mime)) || ""
}

/**
 * Trim a video File to [startTime, endTime] in the browser while preserving original
 * resolution, aspect ratio, high video bitrate, and full audio (without speaker playback).
 */
export async function trimVideoFile(
  file,
  {
    startTime = 0,
    endTime = null,
    totalDuration = 0,
    onProgress = null,
    signal,
  } = {},
) {
  throwIfAborted(signal)
  if (!file) {
    throw new VideoProcessingError("Video file is required.", "NO_FILE")
  }

  if (typeof MediaRecorder === "undefined") {
    throw new VideoProcessingError(
      "Your browser does not support in-browser video trimming.",
      "UNSUPPORTED_BROWSER",
    )
  }

  const objectUrl = URL.createObjectURL(file)
  // muted = false so HTMLMediaElement decodes audio into Web Audio API graph;
  // connecting createMediaElementSource without connecting to audioCtx.destination
  // keeps user speakers completely silent!
  const { video, cleanup: cleanupVideo } = createOffscreenVideoElement(objectUrl, {
    muted: false,
  })
  video.volume = 1

  let audioCtx = null
  let stopCanvasPump = null
  let combinedStream = null
  let recorder = null

  const cleanupAll = async () => {
    if (stopCanvasPump) {
      stopCanvasPump()
      stopCanvasPump = null
    }
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop()
      } catch {
        // Ignore stop error
      }
    }
    if (combinedStream) {
      combinedStream.getTracks().forEach((track) => {
        try {
          track.stop()
        } catch {
          // Ignore track stop error
        }
      })
    }
    cleanupVideo()
    if (audioCtx && audioCtx.state !== "closed") {
      try {
        await audioCtx.close()
      } catch {
        // Ignore close error
      }
    }
    URL.revokeObjectURL(objectUrl)
  }

  try {
    const meta = await ensureVideoReady(video, { signal, timeoutMs: 12000 })
    const effectiveDuration = meta.duration || totalDuration
    const { start, end } = clampTrimRange(startTime, endTime ?? effectiveDuration, effectiveDuration)

    if (!isTrimRangeModified(start, end, effectiveDuration)) {
      return file
    }

    const clipDuration = end - start
    if (clipDuration <= 0.05) {
      throw new VideoProcessingError("Selected video segment is too short.", "INVALID_RANGE")
    }

    // 1. Seek accurately to start timestamp before attaching capture streams
    await seekVideoToTime(video, start, { signal, timeoutMs: 8000 })

    // 2. Route audio silently into a MediaStreamDestination (preserving full audio fidelity)
    let audioTracks = []
    const AudioContextCtor =
      typeof window !== "undefined"
        ? window.AudioContext || window.webkitAudioContext
        : null

    const hasExplicitNoAudio =
      video.mozHasAudio === false ||
      (video.audioTracks && video.audioTracks.length === 0)

    if (AudioContextCtor && !hasExplicitNoAudio) {
      try {
        audioCtx = new AudioContextCtor()
        if (audioCtx.state === "suspended") {
          await audioCtx.resume()
        }
        const sourceNode = audioCtx.createMediaElementSource(video)
        const destNode = audioCtx.createMediaStreamDestination()
        sourceNode.connect(destNode)
        audioTracks = destNode.stream.getAudioTracks()
      } catch {
        // Fallback: mute element to prevent speaker noise if WebAudio routing fails
        video.muted = true
      }
    } else {
      video.muted = true
    }

    // 3. Capture native-resolution video track (HTMLVideoElement.captureStream with Canvas fallback)
    let videoTracks = []
    const nativeCaptureFn = video.captureStream || video.mozCaptureStream
    let nativeStream = null

    if (typeof nativeCaptureFn === "function") {
      try {
        nativeStream = nativeCaptureFn.call(video)
        videoTracks = nativeStream.getVideoTracks()
      } catch {
        nativeStream = null
      }
    }

    if (videoTracks.length === 0) {
      const canvas = document.createElement("canvas")
      canvas.width = meta.videoWidth
      canvas.height = meta.videoHeight
      const ctx = canvas.getContext("2d", { alpha: false })
      if (!ctx || typeof canvas.captureStream !== "function") {
        throw new VideoProcessingError(
          "Video stream capture is not supported in this browser.",
          "UNSUPPORTED_CAPTURE",
        )
      }

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
      let pumping = true
      let rafId = null
      let rvfcId = null

      const pumpFrame = () => {
        if (!pumping) return
        if (video.readyState >= 2) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        }
        if (typeof video.requestVideoFrameCallback === "function") {
          rvfcId = video.requestVideoFrameCallback(pumpFrame)
        } else {
          rafId = requestAnimationFrame(pumpFrame)
        }
      }
      pumpFrame()

      stopCanvasPump = () => {
        pumping = false
        if (
          rvfcId !== null &&
          typeof video.cancelVideoFrameCallback === "function"
        ) {
          try {
            video.cancelVideoFrameCallback(rvfcId)
          } catch {
            // Ignore
          }
        }
        if (rafId !== null) {
          cancelAnimationFrame(rafId)
        }
      }

      const canvasStream = canvas.captureStream(30)
      videoTracks = canvasStream.getVideoTracks()
    }

    if (videoTracks.length === 0) {
      throw new VideoProcessingError(
        "Could not initialize video track for trimming.",
        "NO_VIDEO_TRACK",
      )
    }

    combinedStream = new MediaStream([...videoTracks, ...audioTracks])

    // 4. Configure high-bitrate MediaRecorder to preserve image & audio quality
    const mimeType = selectSupportedRecorderMimeType(file.name)
    const pixelCount = meta.videoWidth * meta.videoHeight
    const qualityFloorBps =
      pixelCount >= 1920 * 1080
        ? 8_000_000
        : pixelCount >= 1280 * 720
          ? 5_000_000
          : 3_000_000
    const sourceBitrateBps =
      effectiveDuration > 0
        ? Math.round((file.size * 8) / effectiveDuration)
        : qualityFloorBps
    const videoBitsPerSecond = Math.min(
      20_000_000,
      Math.max(qualityFloorBps, Math.round(sourceBitrateBps * 1.15)),
    )

    const recorderOptions = {
      videoBitsPerSecond,
      audioBitsPerSecond: 192_000,
      ...(mimeType ? { mimeType } : {}),
    }

    recorder = new MediaRecorder(combinedStream, recorderOptions)
    const chunks = []

    const recordedBlob = await new Promise((resolve, reject) => {
      let finished = false
      let progressRafId = null
      let safetyTimerId = null

      const stopEverything = () => {
        if (progressRafId !== null) {
          cancelAnimationFrame(progressRafId)
          progressRafId = null
        }
        if (safetyTimerId !== null) {
          clearTimeout(safetyTimerId)
          safetyTimerId = null
        }
        video.removeEventListener("timeupdate", checkBoundary)
        video.removeEventListener("ended", handleVideoEnded)
        video.removeEventListener("error", handleVideoError)
        if (signal) signal.removeEventListener("abort", handleAbort)
      }

      const finishRecording = () => {
        if (finished) return
        finished = true
        stopEverything()
        try {
          video.pause()
        } catch {
          // Ignore
        }
        if (recorder.state !== "inactive") {
          try {
            recorder.requestData?.()
            recorder.stop()
          } catch (err) {
            reject(err)
          }
        }
      }

      const reportCurrentProgress = () => {
        if (finished) return
        const elapsed = Math.max(0, video.currentTime - start)
        const pct = Math.min(99, Math.max(0, Math.round((elapsed / clipDuration) * 100)))
        if (typeof onProgress === "function") {
          onProgress(pct)
        }
      }

      const checkBoundary = () => {
        if (finished) return
        reportCurrentProgress()
        if (video.currentTime >= end - 0.015 || video.ended) {
          finishRecording()
        }
      }

      const tickLoop = () => {
        if (finished) return
        checkBoundary()
        if (!finished && typeof requestAnimationFrame === "function") {
          progressRafId = requestAnimationFrame(tickLoop)
        }
      }

      const handleVideoEnded = () => finishRecording()
      const handleVideoError = () => {
        if (finished) return
        finished = true
        stopEverything()
        reject(new VideoProcessingError("Playback error while trimming video.", "TRIM_PLAY_ERROR"))
      }

      const handleAbort = () => {
        if (finished) return
        finished = true
        stopEverything()
        try {
          video.pause()
          if (recorder.state !== "inactive") recorder.stop()
        } catch {
          // Ignore
        }
        reject(createAbortError())
      }

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunks.push(event.data)
        }
      }

      recorder.onerror = (event) => {
        if (finished) return
        finished = true
        stopEverything()
        reject(
          event?.error ||
            new VideoProcessingError("MediaRecorder failed while trimming video.", "RECORDER_ERROR"),
        )
      }

      recorder.onstop = () => {
        stopEverything()
        if (signal?.aborted) {
          reject(createAbortError())
          return
        }
        const blobType = recorder.mimeType || mimeType || "video/webm"
        const blob = new Blob(chunks, { type: blobType })
        resolve(blob)
      }

      video.addEventListener("timeupdate", checkBoundary)
      video.addEventListener("ended", handleVideoEnded)
      video.addEventListener("error", handleVideoError)
      if (signal) signal.addEventListener("abort", handleAbort, { once: true })

      // Safety ceiling so a stalled decoder can never hang indefinitely
      const maxWaitMs = Math.max(10000, Math.ceil((clipDuration + 8) * 1000))
      safetyTimerId = setTimeout(() => {
        if (!finished) {
          finishRecording()
        }
      }, maxWaitMs)

      recorder.start(100)
      Promise.resolve(video.play())
        .then(() => {
          if (typeof onProgress === "function") onProgress(1)
          tickLoop()
        })
        .catch((playErr) => {
          if (finished) return
          finished = true
          stopEverything()
          try {
            if (recorder.state !== "inactive") recorder.stop()
          } catch {
            // Ignore
          }
          reject(playErr)
        })
    })

    throwIfAborted(signal)

    if (!recordedBlob || recordedBlob.size <= 0) {
      throw new VideoProcessingError("Trimmed video output is empty.", "EMPTY_TRIM_OUTPUT")
    }

    if (recordedBlob.size > MAX_REEL_VIDEO_BYTES) {
      throw new VideoProcessingError(
        "Trimmed video exceeds the 100MB size limit.",
        "TRIM_SIZE_EXCEEDED",
      )
    }

    const container = await detectContainerFromMagicBytes(
      recordedBlob,
      recorder.mimeType || mimeType,
    )
    const baseName =
      String(file.name || "reel")
        .replace(/\.[^/.]+$/, "")
        .replace(/[^\w.-]+/g, "_")
        .slice(0, 60) || "reel"

    const trimmedFile = new File(
      [recordedBlob],
      `${baseName}-trimmed.${container.ext}`,
      {
        type: container.mime,
        lastModified: Date.now(),
      },
    )

    if (typeof onProgress === "function") {
      onProgress(100)
    }

    return trimmedFile
  } finally {
    await cleanupAll()
  }
}
