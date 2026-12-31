// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  ACTIVE_FEATURE_BITS,
  HEARTBEAT_WINDOW_MS,
  HEARTBEAT_STORAGE_KEY,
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
  Object.defineProperty(window, "documentPictureInPicture", {
    configurable: true,
    value: { window: { document: doc } },
  })
}

const fakeDoc = ({ videos = [], canvases = 0, annotation = false } = {}) => ({
  querySelectorAll: vi.fn((selector) => {
    if (selector === "video") return videos
    if (selector === "canvas") return { length: canvases }
    return []
  }),
  querySelector: vi.fn((selector) => (
    selector === '[data-annotation-canvas="true"]' && annotation ? {} : null
  )),
})

const makeStorage = () => {
  let value = null
  return {
    getItem: vi.fn((key) => (key === HEARTBEAT_STORAGE_KEY ? value : null)),
    setItem: vi.fn((key, next) => { if (key === HEARTBEAT_STORAGE_KEY) value = String(next) }),
    read: () => JSON.parse(value),
  }
}

const createFakeHost = () => {
  const state = { time: 0, pending: null, nextId: 1 }
  const host = {
    performance: { now: vi.fn(() => state.time) },
    requestAnimationFrame: vi.fn((cb) => {
      state.pending = cb
      state.nextId += 1
      return state.nextId - 1
    }),
    cancelAnimationFrame: vi.fn(),
  }
  return { host, state }
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  try { delete window.documentPictureInPicture } catch { /* ignore */ }
})

describe("computeActiveFeaturesMask", () => {
  it("exposes the ADR bit values, combines flags and stays within 0..1023", () => {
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
    const cases = [
      ["isAnnotating", 1],
      ["isWatchTogether", 2],
      ["isFloatingCallWindow", 4],
      ["hasVirtualBg", 8],
      ["hasBeauty", 16],
      ["isScreenSharing", 32],
      ["isLowPower", 64],
      ["isDataSaver", 128],
    ]
    for (const [flag, bit] of cases) {
      expect(computeActiveFeaturesMask({ [flag]: true })).toBe(bit)
    }
    expect(computeActiveFeaturesMask()).toBe(0)
    expect(computeActiveFeaturesMask({ isAnnotating: true, hasVirtualBg: true, isLowPower: true })).toBe(73)
    const all = computeActiveFeaturesMask({
      isAnnotating: true,
      isWatchTogether: true,
      isFloatingCallWindow: true,
      hasVirtualBg: true,
      hasBeauty: true,
      isScreenSharing: true,
      isLowPower: true,
      isDataSaver: true,
    })
    expect(all).toBe(255)
    expect(all).toBeGreaterThanOrEqual(0)
    expect(all).toBeLessThanOrEqual(1023)
  })
})

describe("detectOsFamily", () => {
  it.each([
    ["windows", { userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", platform: "Win32" }],
    ["macos", { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", platform: "MacIntel" }],
    ["linux", { userAgent: "Mozilla/5.0 (X11; Linux x86_64)", platform: "Linux x86_64" }],
    ["ios", { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", platform: "iPhone" }],
    ["ios", { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", platform: "MacIntel", maxTouchPoints: 5 }],
    ["android", { userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8)", platform: "Linux armv8l" }],
    ["chromeos", { userAgent: "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0)", platform: "Chrome OS" }],
    ["other", { userAgent: "CustomBot/1.0", platform: "" }],
  ])("identifies %s", (expected, nav) => {
    expect(detectOsFamily(nav)).toBe(expected)
  })

  it("returns null when navigator is missing", () => {
    expect(detectOsFamily(null)).toBeNull()
  })
})

describe("detectBrowserFamily", () => {
  const chromeUa = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36"
  it.each([
    ["electron", { userAgent: "Mozilla/5.0 Chrome/120.0.0.0 Electron/28.0.0 Safari/537.36" }, false],
    ["electron", { userAgent: chromeUa }, true],
    ["edge", { userAgent: `${chromeUa} Edg/120.0.0.0` }, false],
    ["chrome", { userAgent: chromeUa }, false],
    ["firefox", { userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0" }, false],
    ["safari", { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15" }, false],
    ["other", { userAgent: "CustomBot/1.0" }, false],
  ])("identifies %s", (expected, nav, isDesktop) => {
    expect(detectBrowserFamily(nav, isDesktop)).toBe(expected)
  })

  it("returns null when navigator is missing", () => {
    expect(detectBrowserFamily(null, false)).toBeNull()
  })
})

describe("computeDeviceTier", () => {
  it.each([
    { name: "unknown when cores and memory are missing", input: {}, expected: "unknown" },
    { name: "low when cores <= 4", input: { hardwareConcurrency: 4, deviceMemory: 8, hwEncoder: true, hwDecoder: true }, expected: "low" },
    { name: "low when memory <= 4", input: { hardwareConcurrency: 16, deviceMemory: 4, hwEncoder: true, hwDecoder: true }, expected: "low" },
    { name: "low on mobile web even with high hardware", input: { hardwareConcurrency: 8, deviceMemory: 8, hwEncoder: true, hwDecoder: true, isMobileWeb: true }, expected: "low" },
    { name: "high when cores/memory/HW are all sufficient", input: { hardwareConcurrency: 8, deviceMemory: 8, hwEncoder: true, hwDecoder: true }, expected: "high" },
    { name: "high via macOS memory fallback", input: { hardwareConcurrency: 8, deviceMemory: null, osFamily: "macos", hwEncoder: true, hwDecoder: true }, expected: "high" },
    { name: "high via Safari memory fallback", input: { hardwareConcurrency: 10, deviceMemory: null, browserFamily: "safari", hwEncoder: true, hwDecoder: true }, expected: "high" },
    { name: "mid when hwEncoder is false", input: { hardwareConcurrency: 8, deviceMemory: 8, hwEncoder: false, hwDecoder: true }, expected: "mid" },
    { name: "mid when hwDecoder is null", input: { hardwareConcurrency: 8, deviceMemory: 8, hwEncoder: true, hwDecoder: null }, expected: "mid" },
    { name: "mid when memory fallback is not Apple", input: { hardwareConcurrency: 8, deviceMemory: null, osFamily: "windows", browserFamily: "chrome", hwEncoder: true, hwDecoder: true }, expected: "mid" },
  ])("returns $expected for $name", ({ input, expected }) => {
    expect(computeDeviceTier(input)).toBe(expected)
  })
})

describe("collectDomMediaMetrics", () => {
  it("counts videos, canvases and annotation across main and PiP docs without double counting", () => {
    const mainDoc = fakeDoc({ videos: [{}], canvases: 2 })
    const pipDoc = fakeDoc({ videos: [{}, {}], canvases: 3, annotation: true })
    setPipDocument(pipDoc)
    const both = collectDomMediaMetrics(mainDoc)
    expect(both.activeVideoElements).toBe(3)
    expect(both.activeCanvasElements).toBe(5)
    expect(both.hasAnnotationCanvas).toBe(true)

    setPipDocument(mainDoc)
    const deduped = collectDomMediaMetrics(mainDoc)
    expect(deduped.activeVideoElements).toBe(1)
    expect(deduped.activeCanvasElements).toBe(2)
    expect(deduped.hasAnnotationCanvas).toBe(false)
  })

  it("computes droppedVideoFrameRatio as a 0..100 percent delta", () => {
    const video = {
      getVideoPlaybackQuality: vi.fn()
        .mockReturnValueOnce({ totalVideoFrames: 100, droppedVideoFrames: 2 })
        .mockReturnValueOnce({ totalVideoFrames: 200, droppedVideoFrames: 7 }),
    }
    const doc = fakeDoc({ videos: [video], canvases: 1 })
    const first = collectDomMediaMetrics(doc)
    expect(first.droppedVideoFrameRatio).toBeNull()
    const second = collectDomMediaMetrics(doc, first.nextPlaybackMap)
    expect(second.droppedVideoFrameRatio).toBe(5)
    expect(second.nextPlaybackMap).toBeInstanceOf(WeakMap)
  })

  it("returns null when playback quality is unsupported or there is no frame delta", () => {
    const unsupported = fakeDoc({ videos: [{}] })
    const unsupportedMetrics = collectDomMediaMetrics(unsupported)
    expect(unsupportedMetrics.activeVideoElements).toBe(1)
    expect(unsupportedMetrics.droppedVideoFrameRatio).toBeNull()

    const steadyVideo = { getVideoPlaybackQuality: () => ({ totalVideoFrames: 50, droppedVideoFrames: 1 }) }
    const steadyDoc = fakeDoc({ videos: [steadyVideo] })
    const first = collectDomMediaMetrics(steadyDoc)
    const second = collectDomMediaMetrics(steadyDoc, first.nextPlaybackMap)
    expect(second.droppedVideoFrameRatio).toBeNull()
  })

  it("handles counter resets without negative or inflated ratios", () => {
    const video = {
      getVideoPlaybackQuality: vi.fn()
        .mockReturnValueOnce({ totalVideoFrames: 1000, droppedVideoFrames: 100 })
        .mockReturnValueOnce({ totalVideoFrames: 50, droppedVideoFrames: 5 })
        .mockReturnValueOnce({ totalVideoFrames: 150, droppedVideoFrames: 10 }),
    }
    const doc = fakeDoc({ videos: [video] })
    const first = collectDomMediaMetrics(doc)
    const reset = collectDomMediaMetrics(doc, first.nextPlaybackMap)
    expect(reset.droppedVideoFrameRatio).toBeNull()
    const recovered = collectDomMediaMetrics(doc, reset.nextPlaybackMap)
    expect(recovered.droppedVideoFrameRatio).toBe(5)
    expect(recovered.droppedVideoFrameRatio).toBeGreaterThanOrEqual(0)
    expect(recovered.droppedVideoFrameRatio).toBeLessThanOrEqual(100)
  })
})

describe("readJsHeapMb", () => {
  it("converts bytes to MB, clamps the upper bound and returns null for missing/non-finite memory", () => {
    expect(readJsHeapMb({ memory: { usedJSHeapSize: 1048576 } })).toBe(1)
    expect(readJsHeapMb({ memory: { usedJSHeapSize: 1572864 } })).toBe(1.5)
    expect(readJsHeapMb({ memory: { usedJSHeapSize: 0 } })).toBe(0)
    expect(readJsHeapMb({ memory: { usedJSHeapSize: 1048576 * 40000 } })).toBe(32768)
    expect(readJsHeapMb({})).toBeNull()
    expect(readJsHeapMb({ memory: { usedJSHeapSize: Infinity } })).toBeNull()
    expect(readJsHeapMb({ memory: { usedJSHeapSize: NaN } })).toBeNull()
  })
})

describe("call heartbeat", () => {
  it("writes cleanLeave=false on a clean first start", () => {
    const storage = makeStorage()
    expect(checkAndStartCallHeartbeat(42, { now: 1000, storage })).toEqual({ abnormalReload: false })
    expect(storage.read()).toEqual({ activeSessionId: 42, lastAliveAt: 1000, cleanLeave: false })
  })

  it("detects abnormal reload for the same session within the heartbeat window", () => {
    const storage = makeStorage()
    checkAndStartCallHeartbeat(42, { now: 1000, storage })
    expect(checkAndStartCallHeartbeat(42, { now: 2000, storage })).toEqual({ abnormalReload: true })
    expect(HEARTBEAT_WINDOW_MS).toBe(600000)
  })

  it("does not flag a session after markCallHeartbeatCleanLeave", () => {
    const storage = makeStorage()
    checkAndStartCallHeartbeat(42, { now: 1000, storage })
    markCallHeartbeatCleanLeave(42, { now: 2000, storage })
    expect(storage.read().cleanLeave).toBe(true)
    expect(checkAndStartCallHeartbeat(42, { now: 3000, storage })).toEqual({ abnormalReload: false })
  })

  it("does not flag a different session id", () => {
    const storage = makeStorage()
    checkAndStartCallHeartbeat(1, { now: 1000, storage })
    expect(checkAndStartCallHeartbeat(2, { now: 2000, storage })).toEqual({ abnormalReload: false })
    expect(storage.read().activeSessionId).toBe(2)
  })

  it("does not flag stale records older than the heartbeat window and touch refreshes the record", () => {
    const storage = makeStorage()
    checkAndStartCallHeartbeat(7, { now: 1000, storage })
    touchCallHeartbeat(7, { now: 2000, storage })
    expect(storage.read()).toEqual({ activeSessionId: 7, lastAliveAt: 2000, cleanLeave: false })
    const staleNow = 2000 + HEARTBEAT_WINDOW_MS + 1
    expect(checkAndStartCallHeartbeat(7, { now: staleNow, storage })).toEqual({ abnormalReload: false })
  })

  it("fails silently when storage throws SecurityError", () => {
    const storage = {
      getItem: vi.fn(() => { throw new DOMException("denied", "SecurityError") }),
      setItem: vi.fn(() => { throw new DOMException("denied", "SecurityError") }),
    }
    expect(checkAndStartCallHeartbeat(42, { now: 1000, storage })).toEqual({ abnormalReload: false })
    expect(() => touchCallHeartbeat(42, { now: 2000, storage })).not.toThrow()
    expect(() => markCallHeartbeatCleanLeave(42, { now: 3000, storage })).not.toThrow()
  })
})

describe("createBurstRafSampler", () => {
  it("measures ~60fps over a 1000ms burst via host rAF and performance.now", () => {
    const { host, state } = createFakeHost()
    const onResult = vi.fn()
    const sampler = createBurstRafSampler({ getHostWindow: () => host, onResult })
    expect(sampler.startBurst()).toBe(true)
    expect(sampler.isRunning()).toBe(true)
    let guard = 0
    while (state.pending && guard < 100) {
      const cb = state.pending
      state.pending = null
      state.time += 1000 / 60
      cb()
      guard += 1
    }
    expect(onResult).toHaveBeenCalledTimes(1)
    expect(onResult).toHaveBeenCalledWith(60)
    expect(sampler.isRunning()).toBe(false)
  })

  it("returns null when requestAnimationFrame is unavailable", () => {
    const onResult = vi.fn()
    const sampler = createBurstRafSampler({ getHostWindow: () => ({}), onResult })
    expect(sampler.startBurst()).toBe(false)
    expect(onResult).toHaveBeenCalledWith(null)
    expect(sampler.isRunning()).toBe(false)
  })

  it("returns null when the burst is throttled to too few frames", () => {
    const { host, state } = createFakeHost()
    const onResult = vi.fn()
    const sampler = createBurstRafSampler({ getHostWindow: () => host, onResult })
    expect(sampler.startBurst()).toBe(true)
    state.time = 1000
    const cb = state.pending
    state.pending = null
    cb()
    expect(onResult).toHaveBeenCalledWith(null)
  })

  it("returns null when the burst times out before enough elapsed time", () => {
    const { host } = createFakeHost()
    const onResult = vi.fn()
    const sampler = createBurstRafSampler({ getHostWindow: () => host, onResult, burstMs: 1000 })
    expect(sampler.startBurst()).toBe(true)
    vi.advanceTimersByTime(1500)
    expect(onResult).toHaveBeenCalledWith(null)
    expect(sampler.isRunning()).toBe(false)
  })

  it("prefers getHostWindow over global window", () => {
    const { host, state } = createFakeHost()
    const onResult = vi.fn()
    const globalRaf = vi.fn(() => 999)
    const originalRaf = window.requestAnimationFrame
    window.requestAnimationFrame = globalRaf
    try {
      const sampler = createBurstRafSampler({ getHostWindow: () => host, onResult, burstMs: 100 })
      expect(sampler.startBurst()).toBe(true)
      let guard = 0
      while (state.pending && guard < 20) {
        const cb = state.pending
        state.pending = null
        state.time += 50
        cb()
        guard += 1
      }
      expect(onResult).toHaveBeenCalledWith(20)
      expect(host.requestAnimationFrame).toHaveBeenCalledTimes(2)
      expect(globalRaf).not.toHaveBeenCalled()
    } finally {
      if (originalRaf === undefined) delete window.requestAnimationFrame
      else window.requestAnimationFrame = originalRaf
    }
  })

  it("cancel() stops a running burst and ignores pending callbacks and timeout", () => {
    const { host, state } = createFakeHost()
    const onResult = vi.fn()
    const sampler = createBurstRafSampler({ getHostWindow: () => host, onResult })
    expect(sampler.startBurst()).toBe(true)
    const pending = state.pending
    sampler.cancel()
    expect(sampler.isRunning()).toBe(false)
    expect(host.cancelAnimationFrame).toHaveBeenCalledTimes(1)
    if (pending) pending()
    vi.advanceTimersByTime(2000)
    expect(onResult).not.toHaveBeenCalled()
    expect(sampler.isRunning()).toBe(false)
  })
})
