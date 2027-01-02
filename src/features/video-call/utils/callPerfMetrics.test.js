// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest"
import {
  ACTIVE_FEATURE_BITS,
  HEARTBEAT_STORAGE_KEY,
  HEARTBEAT_WINDOW_MS,
  checkAndStartCallHeartbeat,
  collectDomMediaMetrics,
  computeActiveFeaturesMask,
  computeDeviceTier,
  createBurstRafSampler,
  detectBrowserFamily,
  detectOsFamily,
  markCallHeartbeatCleanLeave,
  readJsHeapMb,
  touchCallHeartbeat,
} from "./callPerfMetrics"

const setPipDocument = (doc) => {
  if (doc === null) {
    try { delete window.documentPictureInPicture } catch { /* ignore */ }
    return
  }
  Object.defineProperty(window, "documentPictureInPicture", {
    configurable: true,
    writable: true,
    value: { window: { document: doc } },
  })
}

const makeMemoryStorage = () => {
  const map = new Map()
  return {
    map,
    getItem: vi.fn((key) => (map.has(key) ? map.get(key) : null)),
    setItem: vi.fn((key, value) => { map.set(key, String(value)) }),
  }
}

const makeThrowingStorage = () => ({
  getItem: vi.fn(() => { throw new DOMException("blocked", "SecurityError") }),
  setItem: vi.fn(() => { throw new DOMException("blocked", "SecurityError") }),
})

const makeFakeRafHost = () => {
  let time = 0
  let nextId = 1
  const pending = new Map()
  const host = {
    performance: { now: vi.fn(() => time) },
    requestAnimationFrame: vi.fn((cb) => {
      const id = nextId
      nextId += 1
      pending.set(id, cb)
      return id
    }),
    cancelAnimationFrame: vi.fn((id) => { pending.delete(id) }),
  }
  const step = (ms) => {
    time += ms
    const entries = [...pending.entries()]
    pending.clear()
    for (const [, cb] of entries) cb(time)
  }
  return { host, step, pending }
}

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  setPipDocument(null)
  document.body.innerHTML = ""
})

describe("computeActiveFeaturesMask", () => {
  it("maps each individual flag bit, combines flags, and stays within 0..1023", () => {
    expect(ACTIVE_FEATURE_BITS).toEqual({
      ANNOTATION: 1,
      WATCH_TOGETHER: 2,
      FLOATING_CALL_WINDOW: 4,
      VIRTUAL_BG: 8,
      BEAUTY: 16,
      SCREEN_SHARE: 32,
      LOW_POWER: 64,
      DATA_SAVER: 128,
    })
    const individual = [
      ["isAnnotating", 1],
      ["isWatchTogether", 2],
      ["isFloatingCallWindow", 4],
      ["hasVirtualBg", 8],
      ["hasBeauty", 16],
      ["isScreenSharing", 32],
      ["isLowPower", 64],
      ["isDataSaver", 128],
    ]
    for (const [key, bit] of individual) {
      expect(computeActiveFeaturesMask({ [key]: true })).toBe(bit)
      expect(computeActiveFeaturesMask({ [key]: false })).toBe(0)
    }
    expect(computeActiveFeaturesMask()).toBe(0)
    expect(computeActiveFeaturesMask({})).toBe(0)
    expect(computeActiveFeaturesMask({ isAnnotating: true, isScreenSharing: true, isDataSaver: true })).toBe(161)
    const all = computeActiveFeaturesMask(Object.fromEntries(individual.map(([key]) => [key, true])))
    expect(all).toBe(255)
    expect(all).toBeGreaterThanOrEqual(0)
    expect(all).toBeLessThanOrEqual(1023)
  })
})

describe("detectOsFamily", () => {
  it("detects desktop, mobile, iPadOS and unknown families", () => {
    expect(detectOsFamily(null)).toBeNull()
    expect(detectOsFamily({})).toBeNull()
    expect(detectOsFamily({ userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" })).toBe("windows")
    expect(detectOsFamily({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", maxTouchPoints: 0 })).toBe("macos")
    expect(detectOsFamily({ userAgent: "Mozilla/5.0 (X11; Linux x86_64)" })).toBe("linux")
    expect(detectOsFamily({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)" })).toBe("ios")
    expect(detectOsFamily({
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15",
      maxTouchPoints: 5,
    })).toBe("ios")
    expect(detectOsFamily({ userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8)" })).toBe("android")
    expect(detectOsFamily({ userAgent: "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0)" })).toBe("chromeos")
    expect(detectOsFamily({ userAgent: "SomeCustomAgent/1.0" })).toBe("other")
  })
})

describe("detectBrowserFamily", () => {
  it("detects electron, edge before chrome, firefox, safari, other and missing navigator", () => {
    expect(detectBrowserFamily(null)).toBeNull()
    expect(detectBrowserFamily({}, false)).toBe("other")
    const chromeUa = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    expect(detectBrowserFamily({ userAgent: `${chromeUa} Electron/28.0.0` }, false)).toBe("electron")
    expect(detectBrowserFamily({ userAgent: chromeUa }, true)).toBe("electron")
    expect(detectBrowserFamily({ userAgent: `${chromeUa} Edg/120.0.0.0` }, false)).toBe("edge")
    expect(detectBrowserFamily({ userAgent: chromeUa }, false)).toBe("chrome")
    expect(detectBrowserFamily({ userAgent: "Mozilla/5.0 (Windows NT 10.0; rv:121.0) Gecko/20100101 Firefox/121.0" }, false)).toBe("firefox")
    expect(detectBrowserFamily({
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
    }, false)).toBe("safari")
    expect(detectBrowserFamily({ userAgent: "CustomAgent/1.0" }, false)).toBe("other")
  })
})

describe("computeDeviceTier", () => {
  it("classifies unknown, low, high, Apple/Safari fallback and mid tiers", () => {
    expect(computeDeviceTier({})).toBe("unknown")
    expect(computeDeviceTier({ hardwareConcurrency: null, deviceMemory: null })).toBe("unknown")
    expect(computeDeviceTier({ hardwareConcurrency: 4, deviceMemory: 16, hwEncoder: true, hwDecoder: true })).toBe("low")
    expect(computeDeviceTier({ hardwareConcurrency: 16, deviceMemory: 4, hwEncoder: true, hwDecoder: true })).toBe("low")
    expect(computeDeviceTier({ hardwareConcurrency: 16, deviceMemory: 16, isMobileWeb: true, hwEncoder: true, hwDecoder: true })).toBe("low")
    expect(computeDeviceTier({ hardwareConcurrency: 8, deviceMemory: 8, hwEncoder: true, hwDecoder: true })).toBe("high")
    expect(computeDeviceTier({
      hardwareConcurrency: 8, deviceMemory: null, osFamily: "macos", browserFamily: "chrome", hwEncoder: true, hwDecoder: true,
    })).toBe("high")
    expect(computeDeviceTier({
      hardwareConcurrency: 8, deviceMemory: null, osFamily: "windows", browserFamily: "safari", hwEncoder: true, hwDecoder: true,
    })).toBe("high")
    expect(computeDeviceTier({
      hardwareConcurrency: 8, deviceMemory: null, osFamily: "windows", browserFamily: "chrome", hwEncoder: true, hwDecoder: true,
    })).toBe("mid")
    expect(computeDeviceTier({
      hardwareConcurrency: 8, deviceMemory: null, osFamily: "macos", hwEncoder: false, hwDecoder: true,
    })).toBe("mid")
    expect(computeDeviceTier({ hardwareConcurrency: 8, deviceMemory: 8, hwEncoder: false, hwDecoder: true })).toBe("mid")
    expect(computeDeviceTier({ hardwareConcurrency: 8, deviceMemory: 8, hwEncoder: true, hwDecoder: null })).toBe("mid")
    expect(computeDeviceTier({ hardwareConcurrency: 6, deviceMemory: 8, hwEncoder: true, hwDecoder: true })).toBe("mid")
  })
})

describe("collectDomMediaMetrics", () => {
  it("counts videos/canvases across main and PiP documents, deduplicates same doc, and detects annotation canvas", () => {
    const mainVideo1 = document.createElement("video")
    const mainVideo2 = document.createElement("video")
    const mainCanvas = document.createElement("canvas")
    document.body.append(mainVideo1, mainVideo2, mainCanvas)
    const pipVideo = { getVideoPlaybackQuality: () => ({ totalVideoFrames: 0, droppedVideoFrames: 0 }) }
    const pipDoc = {
      querySelectorAll: (sel) => (sel === "video" ? [pipVideo] : sel === "canvas" ? [{}, {}] : []),
      querySelector: (sel) => (sel === '[data-annotation-canvas="true"]' ? {} : null),
    }
    setPipDocument(pipDoc)
    const both = collectDomMediaMetrics(document, null)
    expect(both.activeVideoElements).toBe(3)
    expect(both.activeCanvasElements).toBe(3)
    expect(both.hasAnnotationCanvas).toBe(true)
    expect(both.droppedVideoFrameRatio).toBeNull()

    setPipDocument(document)
    const dedup = collectDomMediaMetrics(document, null)
    expect(dedup.activeVideoElements).toBe(2)
    expect(dedup.activeCanvasElements).toBe(1)
    expect(dedup.hasAnnotationCanvas).toBe(false)

    setPipDocument(null)
    const marker = document.createElement("div")
    marker.setAttribute("data-annotation-canvas", "true")
    document.body.appendChild(marker)
    expect(collectDomMediaMetrics(document, null).hasAnnotationCanvas).toBe(true)
  })

  it("computes droppedVideoFrameRatio as percent delta and returns null for missing support or non-positive delta", () => {
    const state = { total: 100, dropped: 5 }
    const video = document.createElement("video")
    video.getVideoPlaybackQuality = () => ({ totalVideoFrames: state.total, droppedVideoFrames: state.dropped })
    document.body.append(video)

    const first = collectDomMediaMetrics(document, null)
    expect(first.droppedVideoFrameRatio).toBeNull()
    state.total = 200
    state.dropped = 10
    const second = collectDomMediaMetrics(document, first.nextPlaybackMap)
    expect(second.droppedVideoFrameRatio).toBe(5)
    expect(second.droppedVideoFrameRatio).not.toBe(0.05)
    const steady = collectDomMediaMetrics(document, second.nextPlaybackMap)
    expect(steady.droppedVideoFrameRatio).toBeNull()

    const plain = document.createElement("video")
    document.body.append(plain)
    const unsupported = collectDomMediaMetrics(document, steady.nextPlaybackMap)
    expect(unsupported.activeVideoElements).toBe(2)
    expect(unsupported.droppedVideoFrameRatio).toBeNull()
  })

  it("handles playback counter resets without negative or inflated ratios", () => {
    const state = { total: 500, dropped: 50 }
    const video = document.createElement("video")
    video.getVideoPlaybackQuality = () => ({ totalVideoFrames: state.total, droppedVideoFrames: state.dropped })
    document.body.append(video)

    const baseline = collectDomMediaMetrics(document, null)
    state.total = 10
    state.dropped = 0
    const reset = collectDomMediaMetrics(document, baseline.nextPlaybackMap)
    expect(reset.droppedVideoFrameRatio).toBeNull()
    state.total = 110
    state.dropped = 5
    const afterReset = collectDomMediaMetrics(document, reset.nextPlaybackMap)
    expect(afterReset.droppedVideoFrameRatio).toBe(5)
    expect(afterReset.droppedVideoFrameRatio).toBeGreaterThanOrEqual(0)
    expect(afterReset.droppedVideoFrameRatio).toBeLessThanOrEqual(100)
  })
})

describe("readJsHeapMb", () => {
  it("converts bytes to MB, clamps 0..32768, and returns null for missing or non-finite memory", () => {
    expect(readJsHeapMb(null)).toBeNull()
    expect(readJsHeapMb({})).toBeNull()
    expect(readJsHeapMb({ memory: {} })).toBeNull()
    expect(readJsHeapMb({ memory: { usedJSHeapSize: 1048576 } })).toBe(1)
    expect(readJsHeapMb({ memory: { usedJSHeapSize: 1048576 * 2.5 } })).toBe(2.5)
    expect(readJsHeapMb({ memory: { usedJSHeapSize: 0 } })).toBe(0)
    expect(readJsHeapMb({ memory: { usedJSHeapSize: 1048576 * 999999 } })).toBe(32768)
    expect(readJsHeapMb({ memory: { usedJSHeapSize: -1 } })).toBeNull()
    expect(readJsHeapMb({ memory: { usedJSHeapSize: NaN } })).toBeNull()
    expect(readJsHeapMb({ memory: { usedJSHeapSize: Infinity } })).toBeNull()
    expect(readJsHeapMb({ memory: { usedJSHeapSize: "bogus" } })).toBeNull()
  })
})

describe("call heartbeat", () => {
  it("starts clean, writes heartbeat fields, and flags same-session unclean crash within the window", () => {
    const storage = makeMemoryStorage()
    expect(checkAndStartCallHeartbeat(42, { now: 1000, storage })).toEqual({ abnormalReload: false })
    expect(JSON.parse(storage.map.get(HEARTBEAT_STORAGE_KEY))).toEqual({
      activeSessionId: 42,
      lastAliveAt: 1000,
      cleanLeave: false,
    })
    expect(checkAndStartCallHeartbeat(42, { now: 6000, storage })).toEqual({ abnormalReload: true })
    expect(JSON.parse(storage.map.get(HEARTBEAT_STORAGE_KEY)).lastAliveAt).toBe(6000)

    const boundary = makeMemoryStorage()
    checkAndStartCallHeartbeat(7, { now: 1000, storage: boundary })
    expect(checkAndStartCallHeartbeat(7, { now: 1000 + HEARTBEAT_WINDOW_MS, storage: boundary })).toEqual({ abnormalReload: true })
  })

  it("does not flag after clean leave, different session, or stale record", () => {
    const clean = makeMemoryStorage()
    checkAndStartCallHeartbeat(42, { now: 1000, storage: clean })
    markCallHeartbeatCleanLeave(42, { now: 2000, storage: clean })
    expect(JSON.parse(clean.map.get(HEARTBEAT_STORAGE_KEY))).toEqual({
      activeSessionId: 42,
      lastAliveAt: 2000,
      cleanLeave: true,
    })
    expect(checkAndStartCallHeartbeat(42, { now: 3000, storage: clean })).toEqual({ abnormalReload: false })
    expect(JSON.parse(clean.map.get(HEARTBEAT_STORAGE_KEY)).cleanLeave).toBe(false)

    const other = makeMemoryStorage()
    checkAndStartCallHeartbeat(42, { now: 1000, storage: other })
    expect(checkAndStartCallHeartbeat(43, { now: 2000, storage: other })).toEqual({ abnormalReload: false })
    expect(JSON.parse(other.map.get(HEARTBEAT_STORAGE_KEY)).activeSessionId).toBe(43)

    const stale = makeMemoryStorage()
    checkAndStartCallHeartbeat(42, { now: 1000, storage: stale })
    expect(checkAndStartCallHeartbeat(42, { now: 1000 + HEARTBEAT_WINDOW_MS + 1, storage: stale })).toEqual({ abnormalReload: false })

    const touched = makeMemoryStorage()
    touchCallHeartbeat("42", { now: 5000, storage: touched })
    expect(JSON.parse(touched.map.get(HEARTBEAT_STORAGE_KEY))).toEqual({
      activeSessionId: 42,
      lastAliveAt: 5000,
      cleanLeave: false,
    })
    expect(checkAndStartCallHeartbeat(42, { now: 6000, storage: touched })).toEqual({ abnormalReload: true })
  })

  it("fails silently when storage throws SecurityError", () => {
    const storage = makeThrowingStorage()
    expect(checkAndStartCallHeartbeat(42, { now: 1000, storage })).toEqual({ abnormalReload: false })
    expect(() => touchCallHeartbeat(42, { now: 1000, storage })).not.toThrow()
    expect(() => markCallHeartbeatCleanLeave(42, { now: 1000, storage })).not.toThrow()
  })
})

describe("createBurstRafSampler", () => {
  it("measures ~60fps over a 1000ms burst", () => {
    const { host, step } = makeFakeRafHost()
    let result = "unset"
    const sampler = createBurstRafSampler({ getHostWindow: () => host, onResult: (value) => { result = value } })
    expect(sampler.startBurst()).toBe(true)
    expect(sampler.isRunning()).toBe(true)
    for (let i = 0; i < 70 && result === "unset"; i += 1) step(1000 / 60)
    expect(result).toBe(60)
    expect(sampler.isRunning()).toBe(false)
    expect(host.cancelAnimationFrame).toHaveBeenCalled()
  })

  it("returns null when requestAnimationFrame is unavailable", () => {
    const results = []
    const sampler = createBurstRafSampler({
      getHostWindow: () => ({ performance: { now: () => 0 } }),
      onResult: (value) => results.push(value),
    })
    expect(sampler.startBurst()).toBe(false)
    expect(results).toEqual([null])
    expect(sampler.isRunning()).toBe(false)
  })

  it("returns null when throttled to too few frames or when the burst times out", () => {
    const throttled = makeFakeRafHost()
    let throttledResult = "unset"
    const throttledSampler = createBurstRafSampler({
      getHostWindow: () => throttled.host,
      onResult: (value) => { throttledResult = value },
    })
    expect(throttledSampler.startBurst()).toBe(true)
    throttled.step(1000)
    expect(throttledResult).toBeNull()
    expect(throttledSampler.isRunning()).toBe(false)

    vi.useFakeTimers()
    const stalled = makeFakeRafHost()
    let timeoutResult = "unset"
    const timeoutSampler = createBurstRafSampler({
      getHostWindow: () => stalled.host,
      onResult: (value) => { timeoutResult = value },
    })
    expect(timeoutSampler.startBurst()).toBe(true)
    vi.advanceTimersByTime(1500)
    expect(timeoutResult).toBeNull()
    expect(timeoutSampler.isRunning()).toBe(false)
  })

  it("prefers getHostWindow over global window", () => {
    const { host, step } = makeFakeRafHost()
    const globalRaf = vi.fn()
    const originalDesc = Object.getOwnPropertyDescriptor(window, "requestAnimationFrame")
    Object.defineProperty(window, "requestAnimationFrame", { configurable: true, writable: true, value: globalRaf })
    try {
      let result = "unset"
      const sampler = createBurstRafSampler({ getHostWindow: () => host, onResult: (value) => { result = value } })
      expect(sampler.startBurst()).toBe(true)
      for (let i = 0; i < 70 && result === "unset"; i += 1) step(1000 / 60)
      expect(result).toBe(60)
      expect(host.requestAnimationFrame).toHaveBeenCalled()
      expect(globalRaf).not.toHaveBeenCalled()
    } finally {
      if (originalDesc) Object.defineProperty(window, "requestAnimationFrame", originalDesc)
      else delete window.requestAnimationFrame
    }
  })

  it("cancel stops a running burst cleanly", () => {
    const { host, step, pending } = makeFakeRafHost()
    const onResult = vi.fn()
    const sampler = createBurstRafSampler({ getHostWindow: () => host, onResult })
    expect(sampler.startBurst()).toBe(true)
    expect(sampler.isRunning()).toBe(true)
    sampler.cancel()
    expect(sampler.isRunning()).toBe(false)
    expect(host.cancelAnimationFrame).toHaveBeenCalled()
    expect(pending.size).toBe(0)
    step(2000)
    expect(onResult).not.toHaveBeenCalled()
  })
})
