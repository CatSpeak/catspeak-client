// src/features/video-call/processors/effectsMetrics.js

export const DESKTOP_FULL_BG_MAX_DIM = 960
export const DESKTOP_STANDARD_BG_MAX_DIM = 640
export const MOBILE_BG_MAX_DIM = 480
export const CPU_CONSTRAINED_MAX_DIM = 480
export const ADAPTIVE_FPS_MIN_INTERVAL_MS = 66 // ~15 fps

export function detectLowCoreDesktop() {
  try {
    if (typeof navigator === "undefined") return false
    const cores = navigator.hardwareConcurrency
    return typeof cores === "number" && cores > 0 && cores <= 4
  } catch {
    return false
  }
}

export function detectMobileDevice() {
  try {
    if (typeof navigator === "undefined") return false
    const ua = navigator.userAgent || ""
    if (/iPhone|iPad|iPod|Android|Mobile/i.test(ua)) return true
    // iPadOS 13+ reports Macintosh with touch points
    return /Macintosh/i.test(ua) && navigator.maxTouchPoints > 1
  } catch {
    return false
  }
}

export function capMaxDimension(w, h, maxDim) {
  const longest = Math.max(w, h)
  if (!maxDim || longest <= maxDim) return { w, h }
  const scale = maxDim / longest
  return {
    w: Math.max(2, Math.round((w * scale) / 2) * 2),
    h: Math.max(2, Math.round((h * scale) / 2) * 2),
  }
}

export function resolveAdaptiveEffectsConfig({
  hasBeauty = false,
  hasBg = false,
  adaptiveEffectsCaps = true,
  egressProfile = null,
  isScreenSharing = false,
  isMobile = false,
  isLowCoreDesktop = false,
  cpuConstrained = false,
  targetMaxDimension = null,
} = {}) {
  if (!hasBeauty && !hasBg) return { maxDim: null, throttle15Fps: false }
  const target =
    typeof targetMaxDimension === "number" &&
    Number.isFinite(targetMaxDimension) &&
    targetMaxDimension > 0
      ? targetMaxDimension
      : null
  // Kill switch disables adaptive caps & auto-throttling; explicit target stays.
  if (adaptiveEffectsCaps === false) return { maxDim: target, throttle15Fps: false }

  const isFullProfile = String(egressProfile || "").toLowerCase() === "full"
  let cap
  let throttle15Fps = false
  if (cpuConstrained) {
    cap = CPU_CONSTRAINED_MAX_DIM
    throttle15Fps = true
  } else if (isMobile) {
    cap = MOBILE_BG_MAX_DIM
    throttle15Fps = true
  } else if (isFullProfile && !isScreenSharing && !isLowCoreDesktop) {
    cap = DESKTOP_FULL_BG_MAX_DIM
  } else {
    cap = DESKTOP_STANDARD_BG_MAX_DIM
  }
  return { maxDim: target ? Math.min(target, cap) : cap, throttle15Fps }
}

const round1 = (value) => Math.round(value * 10) / 10
const isDuration = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0

export function createEffectsTimingTracker({ windowSize = 30 } = {}) {
  const limit =
    typeof windowSize === "number" && Number.isFinite(windowSize) && windowSize >= 1
      ? Math.floor(windowSize)
      : 30
  const segSamples = []
  const beautySamples = []
  const push = (arr, value) => {
    arr.push(value)
    if (arr.length > limit) arr.splice(0, arr.length - limit)
  }

  return {
    recordBg(stats) {
      if (isDuration(stats?.segmentationTimeMs)) push(segSamples, stats.segmentationTimeMs)
    },
    recordBeauty(ms) {
      if (isDuration(ms)) push(beautySamples, ms)
    },
    getStats() {
      const sampleCount = segSamples.length
      let segP95Ms = null
      let lastSegMs = null
      if (sampleCount > 0) {
        const sorted = segSamples.slice().sort((a, b) => a - b)
        const idx = Math.min(sampleCount - 1, Math.max(0, Math.ceil(sampleCount * 0.95) - 1))
        segP95Ms = round1(sorted[idx])
        lastSegMs = round1(segSamples[sampleCount - 1])
      }
      const beautyAvgMs =
        beautySamples.length > 0
          ? round1(beautySamples.reduce((acc, v) => acc + v, 0) / beautySamples.length)
          : null
      return { segP95Ms, beautyAvgMs, lastSegMs, sampleCount }
    },
    reset() {
      segSamples.length = 0
      beautySamples.length = 0
    },
  }
}

// Canvas resize guard: BackgroundTransformer.transform() re-writes
// outputCanvas.width/height every frame, resetting the backing store.
const GUARDED_CANVAS_MAP = new WeakMap()

const findAccessorDescriptor = (canvas, prop) => {
  for (let cur = canvas; cur; cur = Object.getPrototypeOf(cur)) {
    const desc = Object.getOwnPropertyDescriptor(cur, prop)
    if (desc) return desc.get || desc.set ? desc : null
  }
  return null
}

export function installCanvasResizeGuard(canvas) {
  if (!canvas || typeof canvas !== "object") return canvas
  if (GUARDED_CANVAS_MAP.has(canvas)) return canvas
  const saved = {}
  for (const prop of ["width", "height"]) {
    try {
      const hadOwn = Object.prototype.hasOwnProperty.call(canvas, prop)
      const ownDesc = hadOwn ? Object.getOwnPropertyDescriptor(canvas, prop) : undefined
      if (ownDesc && ownDesc.configurable === false) continue
      const accessor = findAccessorDescriptor(canvas, prop)
      const origGet = accessor?.get
      const origSet = accessor?.set
      let backing
      if (origGet) {
        try { backing = origGet.call(canvas) } catch { backing = undefined }
      } else {
        backing = canvas[prop]
      }
      const guardDesc = {
        configurable: true,
        enumerable: ownDesc ? ownDesc.enumerable : true,
        get() {
          if (origGet) {
            try { return origGet.call(this) } catch { return backing }
          }
          return backing
        },
        set(next) {
          let current = backing
          if (origGet) {
            try { current = origGet.call(this) } catch { current = backing }
          }
          if (next === current) return
          if (origSet) {
            origSet.call(this, next)
            try { backing = origGet ? origGet.call(this) : next } catch { backing = next }
          } else {
            backing = next
          }
        },
      }
      Object.defineProperty(canvas, prop, guardDesc)
      saved[prop] = { ownDesc, guardDesc }
    } catch { /* leave property untouched */ }
  }
  if (Object.keys(saved).length > 0) GUARDED_CANVAS_MAP.set(canvas, saved)
  return canvas
}

export function restoreCanvasResizeGuard(canvas) {
  if (!canvas || typeof canvas !== "object") return
  const saved = GUARDED_CANVAS_MAP.get(canvas)
  if (!saved) return
  GUARDED_CANVAS_MAP.delete(canvas)
  for (const prop of Object.keys(saved)) {
    try {
      const { ownDesc, guardDesc } = saved[prop]
      if (!ownDesc) {
        delete canvas[prop]
      } else if (ownDesc.get || ownDesc.set) {
        Object.defineProperty(canvas, prop, ownDesc)
      } else {
        Object.defineProperty(canvas, prop, { ...ownDesc, value: guardDesc.get.call(canvas) })
      }
    } catch { /* ignore */ }
  }
}
