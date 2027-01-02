// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@livekit/track-processors", () => {
  class MockVideoTransformer {
    static initCalls = 0
    static restartCalls = 0
    canvas = null
    async init(opts) {
      MockVideoTransformer.initCalls += 1
      this.gl = { mockWebGL: true }
      this.canvas = opts?.outputCanvas ?? { width: 1280, height: 720 }
    }
    async restart(opts) {
      MockVideoTransformer.restartCalls += 1
      this.gl = { mockWebGL: true }
      this.canvas = opts?.outputCanvas ?? this.canvas
    }
    async destroy() {}
  }

  class MockBackgroundTransformer {
    static isSupported = true
    static instances = []
    constructor(opts) {
      this.opts = opts
      this.initCalls = []
      this.restartCalls = []
      this.updateCalls = []
      this.transformCalls = []
      this.backgroundImageAndPath = null
      MockBackgroundTransformer.instances.push(this)
    }
    async init(opts) {
      this.initCalls.push(opts)
    }
    async restart(opts) {
      this.restartCalls.push(opts)
    }
    async update(opts) {
      this.updateCalls.push(opts)
      this.opts = opts
    }
    async transform(frame, controller) {
      this.transformCalls.push(frame)
      controller.enqueue(frame)
    }
    async destroy() {
      this.destroyed = true
    }
  }

  return {
    VideoTransformer: MockVideoTransformer,
    BackgroundTransformer: MockBackgroundTransformer,
  }
})

vi.mock("./FaceMeshProcessor", () => {
  const makeFakeCtx = (canvas) => ({
    canvas,
    filter: "none",
    globalCompositeOperation: "source-over",
    globalAlpha: 1,
    save: vi.fn(),
    restore: vi.fn(),
    clearRect: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    drawImage: vi.fn(),
    getImageData: vi.fn(() => ({
      data: new Uint8ClampedArray(canvas.width * canvas.height * 4),
    })),
    putImageData: vi.fn(),
  })

  return {
    FaceMeshProcessor: class {
      initialized = false
      async init() {}
      async detect() {
        return null
      }
      async restart() {}
      async destroy() {}
    },
    FACE_OVAL: [],
    LEFT_EYE: [],
    RIGHT_EYE: [],
    LIPS_INNER: [],
    MEDIAPIPE_ASSET_PATHS: {
      tasksVisionFileSet: "/mediapipe/tasks-vision/wasm",
      modelAssetPath: "/mediapipe/models/selfie_segmenter.tflite",
    },
    supportsCanvasFilter: true,
    makeCanvas: (w, h) => {
      const c = { width: w, height: h, getContext: null }
      const ctx = makeFakeCtx(c)
      c.getContext = () => ctx
      return c
    },
    createFeatheredMask: vi.fn((points, width, height, featherRadius, targetCanvas) => ({
      canvas: targetCanvas || { width, height },
      points,
      width,
      height,
      featherRadius,
    })),
  }
})

import { BackgroundTransformer, VideoTransformer } from "@livekit/track-processors"
import { CombinedVideoTransformer } from "./CombinedVideoTransformer"
import * as FaceMeshModule from "./FaceMeshProcessor"
import {
  installCanvasResizeGuard,
  restoreCanvasResizeGuard,
  resolveAdaptiveEffectsConfig,
} from "./effectsMetrics"

const DESKTOP_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
const ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36"

const SELF_HOSTED_ASSET_PATHS = {
  tasksVisionFileSet: "/mediapipe/tasks-vision/wasm",
  modelAssetPath: "/mediapipe/models/selfie_segmenter.tflite",
}

const makeFrame = (width = 1280, height = 720, timestamp = 1000) => ({
  displayWidth: width,
  displayHeight: height,
  codedWidth: width,
  codedHeight: height,
  rotation: 0,
  timestamp,
  close: vi.fn(),
})

describe("CombinedVideoTransformer", () => {
  let origVideoFrame
  let origHardwareConcurrency
  let origUserAgent
  let fallbackCanvas

  const overrideUserAgent = (ua) => {
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      get: () => ua,
    })
  }

  beforeEach(() => {
    origVideoFrame = globalThis.VideoFrame
    globalThis.VideoFrame = class FakeVideoFrame {
      constructor(source, { timestamp } = {}) {
        this.displayWidth = source.width
        this.displayHeight = source.height
        this.codedWidth = source.width
        this.codedHeight = source.height
        this.timestamp = timestamp ?? 0
      }
      close() {}
    }

    origHardwareConcurrency = Object.getOwnPropertyDescriptor(
      navigator,
      "hardwareConcurrency",
    )
    Object.defineProperty(navigator, "hardwareConcurrency", {
      configurable: true,
      get: () => 8,
    })

    origUserAgent = Object.getOwnPropertyDescriptor(navigator, "userAgent")
    overrideUserAgent(DESKTOP_UA)

    VideoTransformer.initCalls = 0
    VideoTransformer.restartCalls = 0
    BackgroundTransformer.instances.length = 0
    FaceMeshModule.createFeatheredMask.mockClear()

    fallbackCanvas = document.createElement("canvas")
    fallbackCanvas.setAttribute("data-livekit-processor", "combined-video-processor")
    fallbackCanvas.width = 1280
    fallbackCanvas.height = 720
    document.body.appendChild(fallbackCanvas)
  })

  afterEach(() => {
    globalThis.VideoFrame = origVideoFrame
    if (origHardwareConcurrency) {
      Object.defineProperty(
        navigator,
        "hardwareConcurrency",
        origHardwareConcurrency,
      )
    }
    if (origUserAgent) {
      Object.defineProperty(navigator, "userAgent", origUserAgent)
    } else {
      delete navigator.userAgent
    }
    fallbackCanvas?.remove()
    vi.restoreAllMocks()
  })

  it("resizes working and output canvases dynamically across 720p -> 360p -> 180p -> 720p", async () => {
    const transformer = new CombinedVideoTransformer()
    const outputCanvas = { width: 1280, height: 720 }
    await transformer.init({ outputCanvas })
    // Disable adaptive caps so this test exercises explicit target dimensions.
    transformer.update({ beautyOptions: { brightness: 20 }, adaptiveEffectsCaps: false })

    const enqueued = []
    const controller = { enqueue: (f) => enqueued.push(f) }

    await transformer.transform(makeFrame(1280, 720, 100), controller)
    expect(enqueued.at(-1)).toMatchObject({ displayWidth: 1280, displayHeight: 720 })
    expect(transformer._beautyCanvas.width).toBe(1280)
    expect(fallbackCanvas.width).toBe(1280)

    transformer.setTargetMaxDimension(640)
    await transformer.transform(makeFrame(1280, 720, 200), controller)
    expect(enqueued.at(-1)).toMatchObject({ displayWidth: 640, displayHeight: 360 })
    expect(transformer._beautyCanvas.width).toBe(640)
    expect(transformer._beautyCanvas.height).toBe(360)
    expect(outputCanvas.width).toBe(640)
    expect(fallbackCanvas.width).toBe(640)

    transformer.setTargetMaxDimension(320)
    await transformer.transform(makeFrame(1280, 720, 300), controller)
    expect(enqueued.at(-1)).toMatchObject({ displayWidth: 320, displayHeight: 180 })
    expect(transformer._beautyCanvas.width).toBe(320)
    expect(transformer._beautyCanvas.height).toBe(180)
    expect(fallbackCanvas.width).toBe(320)

    transformer.setTargetMaxDimension(null)
    await transformer.transform(makeFrame(1280, 720, 400), controller)
    expect(enqueued.at(-1)).toMatchObject({ displayWidth: 1280, displayHeight: 720 })
  })

  it("caps cpuConstrained desktops to 480p and throttles frames to 15fps (66ms)", async () => {
    let nowMs = 1000
    vi.spyOn(performance, "now").mockImplementation(() => nowMs)

    const transformer = new CombinedVideoTransformer()
    await transformer.init({ outputCanvas: { width: 1280, height: 720 } })
    transformer.update({ beautyOptions: { brightness: 10 }, cpuConstrained: true })

    const enqueued = []
    const controller = { enqueue: (f) => enqueued.push(f) }

    await transformer.transform(makeFrame(1280, 720, 1), controller)
    expect(enqueued).toHaveLength(1)
    expect(enqueued[0]).toMatchObject({ displayWidth: 480, displayHeight: 270 })

    // 30ms later -> throttled/dropped (< 66ms)
    nowMs = 1030
    const droppedFrame = makeFrame(1280, 720, 2)
    await transformer.transform(droppedFrame, controller)
    expect(enqueued).toHaveLength(1)
    expect(droppedFrame.close).toHaveBeenCalled()

    // 70ms after first frame -> processed
    nowMs = 1070
    await transformer.transform(makeFrame(1280, 720, 3), controller)
    expect(enqueued).toHaveLength(2)
    expect(enqueued[1]).toMatchObject({ displayWidth: 480, displayHeight: 270 })
  })

  it("detects low-core desktops (hardwareConcurrency <= 4): caps at 640p initially, then steps down to 480p + 15fps when cpuConstrained", async () => {
    Object.defineProperty(navigator, "hardwareConcurrency", {
      configurable: true,
      get: () => 4,
    })
    let nowMs = 2000
    vi.spyOn(performance, "now").mockImplementation(() => nowMs)

    const transformer = new CombinedVideoTransformer()
    expect(transformer._isLowCoreDesktop).toBe(true)
    await transformer.init({ outputCanvas: { width: 1280, height: 720 } })
    transformer.update({ beautyOptions: { warmth: 15 } })

    const enqueued = []
    const controller = { enqueue: (f) => enqueued.push(f) }

    // Low-core desktop caps at 640px, no 15fps throttle until cpuConstrained.
    await transformer.transform(makeFrame(1280, 720, 10), controller)
    expect(enqueued).toHaveLength(1)
    expect(enqueued[0]).toMatchObject({ displayWidth: 640, displayHeight: 360 })

    nowMs = 2020
    await transformer.transform(makeFrame(1280, 720, 20), controller)
    expect(enqueued).toHaveLength(2)
    expect(enqueued[1]).toMatchObject({ displayWidth: 640, displayHeight: 360 })

    // CPU-constrained low-core desktop: 480p + 15fps throttle.
    transformer.update({ cpuConstrained: true })
    nowMs = 2100
    await transformer.transform(makeFrame(1280, 720, 30), controller)
    expect(enqueued).toHaveLength(3)
    expect(enqueued[2]).toMatchObject({ displayWidth: 480, displayHeight: 270 })

    nowMs = 2120
    await transformer.transform(makeFrame(1280, 720, 40), controller)
    expect(enqueued).toHaveLength(3)
  })

  it("skips base WebGL VideoTransformer.init()/restart() when Canvas 2D suffices", async () => {
    const transformer = new CombinedVideoTransformer()
    await transformer.init({ outputCanvas: { width: 1280, height: 720 } })
    expect(VideoTransformer.initCalls).toBe(0)
    expect(transformer.gl).toBeUndefined()

    await transformer.restart({ outputCanvas: { width: 1280, height: 720 } })
    expect(VideoTransformer.restartCalls).toBe(0)
    expect(transformer.gl).toBeUndefined()
  })

  it("passes self-hosted assetPaths and onFrameProcessed to BackgroundTransformer and preserves them across update({ bgOptions })", async () => {
    const transformer = new CombinedVideoTransformer()
    transformer.update({ bgOptions: { backgroundDisabled: false, blurRadius: 10 } })
    await transformer.init({ outputCanvas: { width: 1280, height: 720 } })
    await transformer._ensureBgTransformer()

    const bg = BackgroundTransformer.instances.at(-1)
    expect(bg).toBeTruthy()
    expect(bg.opts).toMatchObject({ backgroundDisabled: false, blurRadius: 10 })
    expect(bg.opts.assetPaths).toEqual(SELF_HOSTED_ASSET_PATHS)
    expect(typeof bg.opts.onFrameProcessed).toBe("function")

    transformer.update({ bgOptions: { blurRadius: 25 } })
    await Promise.resolve()
    const lastUpdate = bg.updateCalls.at(-1)
    expect(lastUpdate).toBeTruthy()
    expect(lastUpdate).toMatchObject({ backgroundDisabled: false, blurRadius: 25 })
    expect(lastUpdate.assetPaths).toEqual(SELF_HOSTED_ASSET_PATHS)
    expect(typeof lastUpdate.onFrameProcessed).toBe("function")
  })

  it("onFrameProcessed updates getTimingStats() and triggers onTimingUpdate", async () => {
    let now = 1000
    vi.spyOn(performance, "now").mockImplementation(() => {
      now += 1000
      return now
    })

    const transformer = new CombinedVideoTransformer()
    transformer.update({ bgOptions: { backgroundDisabled: false, blurRadius: 12 } })
    await transformer.init({ outputCanvas: { width: 1280, height: 720 } })
    const onTimingUpdate = vi.fn()
    transformer.update({ onTimingUpdate })
    await transformer._ensureBgTransformer()

    const bg = BackgroundTransformer.instances.at(-1)
    const onFrameProcessed = bg.opts.onFrameProcessed
    expect(typeof onFrameProcessed).toBe("function")

    onFrameProcessed({ segmentationTimeMs: 12 })
    onFrameProcessed({ segmentationTimeMs: 30 })
    onFrameProcessed({ segmentationTimeMs: 18 })

    expect(transformer.getTimingStats()).toMatchObject({
      segP95Ms: 30,
      lastSegMs: 18,
      sampleCount: 3,
    })
    expect(onTimingUpdate).toHaveBeenCalledTimes(3)
    expect(onTimingUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ segP95Ms: 30, lastSegMs: 18, sampleCount: 3 }),
    )
  })

  it("beauty pass records beautyAvgMs in getTimingStats()", async () => {
    let now = 1000
    vi.spyOn(performance, "now").mockImplementation(() => {
      now += 8
      return now
    })

    const transformer = new CombinedVideoTransformer()
    await transformer.init({ outputCanvas: { width: 1280, height: 720 } })
    const onTimingUpdate = vi.fn()
    transformer.update({ beautyOptions: { brightness: 20 }, onTimingUpdate })

    const enqueued = []
    await transformer.transform(makeFrame(1280, 720, 1), {
      enqueue: (f) => enqueued.push(f),
    })
    expect(enqueued).toHaveLength(1)
    expect(transformer.getTimingStats().beautyAvgMs).toBe(8)
    expect(onTimingUpdate).toHaveBeenCalled()
  })

  it("_applySkinSmoothing does not call getImageData/putImageData and reuses _maskCanvas/_maskTempCanvas", async () => {
    const transformer = new CombinedVideoTransformer()
    await transformer.init({ outputCanvas: { width: 1280, height: 720 } })
    const { _maskCanvas, _maskTempCanvas, _beautyCtx } = transformer
    FaceMeshModule.createFeatheredMask.mockClear()
    const landmarks = Array.from({ length: 468 }, () => ({ x: 0.5, y: 0.5, z: 0 }))

    transformer._applySkinSmoothing(_beautyCtx, landmarks, 640, 360, 50)

    expect(FaceMeshModule.createFeatheredMask).toHaveBeenCalledTimes(1)
    const args = FaceMeshModule.createFeatheredMask.mock.calls[0]
    expect(args[1]).toBe(640)
    expect(args[2]).toBe(360)
    expect(args[3]).toBe(30)
    expect(args[4]).toBe(_maskCanvas)
    expect(args[5]).toBe(_maskTempCanvas)
    expect(transformer._maskCanvas).toBe(_maskCanvas)
    expect(transformer._maskTempCanvas).toBe(_maskTempCanvas)

    expect(_beautyCtx.getImageData).not.toHaveBeenCalled()
    expect(_beautyCtx.putImageData).not.toHaveBeenCalled()
    expect(transformer._scratchCtx.getImageData).not.toHaveBeenCalled()
    expect(transformer._scratchCtx.putImageData).not.toHaveBeenCalled()
  })

  it("_syncOutputCanvasSize does not re-run document.querySelectorAll on every frame (including with 0 matching canvases)", async () => {
    fallbackCanvas.remove()
    const querySpy = vi.spyOn(document, "querySelectorAll")
    const transformer = new CombinedVideoTransformer()
    await transformer.init({ outputCanvas: { width: 1280, height: 720 } })
    transformer.update({ beautyOptions: { brightness: 10 } })
    const controller = { enqueue: vi.fn() }

    await transformer.transform(makeFrame(1280, 720, 1), controller)
    await transformer.transform(makeFrame(1280, 720, 2), controller)
    await transformer.transform(makeFrame(1280, 720, 3), controller)

    const matchingCalls = querySpy.mock.calls.filter(
      ([selector]) => selector === "canvas[data-livekit-processor]",
    )
    expect(matchingCalls).toHaveLength(1)
    expect(transformer._outputCanvasNodes).toEqual([])
    expect(transformer._outputCanvasQueried).toBe(true)
  })

  it("restart() re-applies bgOptions via BackgroundTransformer.update with assetPaths and onFrameProcessed", async () => {
    const transformer = new CombinedVideoTransformer()
    transformer.update({ bgOptions: { backgroundDisabled: false, blurRadius: 14 } })
    await transformer.init({ outputCanvas: { width: 1280, height: 720 } })
    await transformer._ensureBgTransformer()

    const bg = BackgroundTransformer.instances.at(-1)
    expect(bg).toBeTruthy()
    bg.updateCalls.length = 0
    const nextOutput = { width: 960, height: 540 }

    await transformer.restart({ outputCanvas: nextOutput })

    expect(bg.restartCalls).toHaveLength(1)
    expect(bg.restartCalls[0]).toMatchObject({ outputCanvas: nextOutput })
    expect(bg.updateCalls).toHaveLength(1)
    const updateOpts = bg.updateCalls[0]
    expect(updateOpts).toMatchObject({ backgroundDisabled: false, blurRadius: 14 })
    expect(updateOpts.assetPaths).toEqual(SELF_HOSTED_ASSET_PATHS)
    expect(typeof updateOpts.onFrameProcessed).toBe("function")
    expect(transformer._bgTransformerReady).toBe(true)
  })

  it("restarts BackgroundTransformer when working frame size diverges from init size (fixes corner-only virtual background)", async () => {
    const transformer = new CombinedVideoTransformer()
    const outputCanvas = { width: 1280, height: 720 }
    await transformer.init({ outputCanvas })
    transformer.update({
      bgOptions: { backgroundDisabled: false, imagePath: "/bg/bookshelf.jpg" },
      egressProfile: "full",
    })
    // Simulate eager init while outputCanvas is still raw camera size (1280x720).
    await transformer._ensureBgTransformer()
    const bg = BackgroundTransformer.instances.at(-1)
    expect(transformer._bgInitW).toBe(1280)
    expect(transformer._bgInitH).toBe(720)
    expect(bg.restartCalls).toHaveLength(0)

    const enqueued = []
    const controller = { enqueue: (f) => enqueued.push(f) }
    bg.updateCalls.length = 0

    // Frame 1: adaptive Full profile caps 1280x720 -> 960x540 -> triggers one WebGL restart at 960x540.
    await transformer.transform(makeFrame(1280, 720, 100), controller)
    expect(outputCanvas.width).toBe(960)
    expect(outputCanvas.height).toBe(540)
    expect(bg.restartCalls).toHaveLength(1)
    expect(bg.updateCalls).toHaveLength(1)
    expect(bg.updateCalls[0]).toMatchObject({
      backgroundDisabled: false,
      imagePath: "/bg/bookshelf.jpg",
    })
    expect(bg.updateCalls[0].assetPaths).toEqual(SELF_HOSTED_ASSET_PATHS)
    expect(transformer._bgInitW).toBe(960)
    expect(transformer._bgInitH).toBe(540)

    // Frame 2: same 960x540 size -> no restart overhead.
    await transformer.transform(makeFrame(1280, 720, 200), controller)
    expect(bg.restartCalls).toHaveLength(1)

    // Screen share starts -> Full profile co-publish caps 960x540 -> 640x360 -> restarts once at 640x360.
    transformer.update({ isScreenSharing: true })
    await transformer.transform(makeFrame(1280, 720, 300), controller)
    expect(outputCanvas.width).toBe(640)
    expect(outputCanvas.height).toBe(360)
    expect(bg.restartCalls).toHaveLength(2)
    expect(transformer._bgInitW).toBe(640)
    expect(transformer._bgInitH).toBe(360)

    await transformer.destroy()
    expect(transformer._bgInitW).toBe(0)
    expect(transformer._bgInitH).toBe(0)
  })

  it("captures init canvas size before awaiting BackgroundTransformer.init so mid-init shrinks still trigger restart", async () => {
    const transformer = new CombinedVideoTransformer()
    const outputCanvas = { width: 1280, height: 720 }
    await transformer.init({ outputCanvas })
    transformer.update({
      bgOptions: { backgroundDisabled: false, imagePath: "/bg/bookshelf.jpg" },
      egressProfile: "standard",
    })

    let resolveInit
    const origInit = BackgroundTransformer.prototype.init
    BackgroundTransformer.prototype.init = function patchedInit(opts) {
      this.canvas = opts?.outputCanvas ?? null
      return new Promise((resolve) => {
        resolveInit = resolve
      })
    }

    try {
      const initPromise = transformer._ensureBgTransformer()
      // Wait for microtask chainWasmInit/withIsolatedModule to enter patchedInit.
      await Promise.resolve()
      await Promise.resolve()
      expect(typeof resolveInit).toBe("function")

      // Shrink canvas while init() is still awaiting WASM/model load.
      outputCanvas.width = 640
      outputCanvas.height = 360
      resolveInit()
      await initPromise

      expect(transformer._bgInitW).toBe(1280)
      expect(transformer._bgInitH).toBe(720)

      const bg = BackgroundTransformer.instances.at(-1)
      expect(bg.restartCalls).toHaveLength(0)

      const controller = { enqueue: vi.fn() }
      await transformer.transform(makeFrame(1280, 720, 100), controller)
      expect(bg.restartCalls).toHaveLength(1)
      expect(transformer._bgInitW).toBe(640)
      expect(transformer._bgInitH).toBe(360)
    } finally {
      BackgroundTransformer.prototype.init = origInit
      await transformer.destroy()
    }
  })

  it("destroy() closes the background ImageBitmap and zeros/nulls working canvases", async () => {
    const transformer = new CombinedVideoTransformer()
    transformer.update({ bgOptions: { backgroundDisabled: false, blurRadius: 12 } })
    await transformer.init({ outputCanvas: { width: 1280, height: 720 } })
    await transformer._ensureBgTransformer()

    const bg = BackgroundTransformer.instances.at(-1)
    const closeImageBitmap = vi.fn()
    bg.backgroundImageAndPath = { path: "bg.png", imageData: { close: closeImageBitmap } }

    const beauty = transformer._beautyCanvas
    const scratch = transformer._scratchCanvas
    const mask = transformer._maskCanvas
    const maskTemp = transformer._maskTempCanvas

    await transformer.destroy()

    expect(closeImageBitmap).toHaveBeenCalledTimes(1)
    expect(bg.backgroundImageAndPath).toBeNull()
    expect(bg.destroyed).toBe(true)
    for (const canvas of [beauty, scratch, mask, maskTemp]) {
      expect(canvas.width).toBe(0)
      expect(canvas.height).toBe(0)
    }
    expect(transformer._beautyCanvas).toBeNull()
    expect(transformer._scratchCanvas).toBeNull()
    expect(transformer._maskCanvas).toBeNull()
    expect(transformer._maskTempCanvas).toBeNull()
  })

  describe("adaptive effects caps", () => {
    it("resolveAdaptiveEffectsConfig: Full profile desktop (> 4 cores) -> 960px without 15fps throttle", () => {
      expect(
        resolveAdaptiveEffectsConfig({
          hasBeauty: true,
          egressProfile: "full",
          isLowCoreDesktop: false,
          isMobile: false,
          cpuConstrained: false,
          isScreenSharing: false,
          adaptiveEffectsCaps: true,
        }),
      ).toEqual({ maxDim: 960, throttle15Fps: false })
    })

    it("resolveAdaptiveEffectsConfig: Standard desktop -> 640px", () => {
      expect(
        resolveAdaptiveEffectsConfig({ hasBeauty: true, egressProfile: "standard" }),
      ).toEqual({ maxDim: 640, throttle15Fps: false })
      expect(
        resolveAdaptiveEffectsConfig({ hasBeauty: true, egressProfile: null }),
      ).toEqual({ maxDim: 640, throttle15Fps: false })
    })

    it("resolveAdaptiveEffectsConfig: co-publish (isScreenSharing) on Full > 4 cores -> 640px", () => {
      expect(
        resolveAdaptiveEffectsConfig({
          hasBg: true,
          egressProfile: "full",
          isScreenSharing: true,
          isLowCoreDesktop: false,
        }),
      ).toEqual({ maxDim: 640, throttle15Fps: false })
    })

    it("resolveAdaptiveEffectsConfig: mobile (Android/iPhone UA) -> 480px @ 15fps", () => {
      expect(
        resolveAdaptiveEffectsConfig({
          hasBeauty: true,
          egressProfile: "full",
          isMobile: true,
        }),
      ).toEqual({ maxDim: 480, throttle15Fps: true })
      expect(
        resolveAdaptiveEffectsConfig({ hasBg: true, isMobile: true }),
      ).toEqual({ maxDim: 480, throttle15Fps: true })
    })

    it("resolveAdaptiveEffectsConfig: adaptiveEffectsCaps:false disables adaptive caps and auto-throttling", () => {
      expect(
        resolveAdaptiveEffectsConfig({
          hasBeauty: true,
          egressProfile: "full",
          isMobile: true,
          cpuConstrained: true,
          adaptiveEffectsCaps: false,
        }),
      ).toEqual({ maxDim: null, throttle15Fps: false })
      expect(
        resolveAdaptiveEffectsConfig({
          hasBeauty: true,
          hasBg: true,
          isMobile: true,
          cpuConstrained: true,
          adaptiveEffectsCaps: false,
          targetMaxDimension: 640,
        }),
      ).toEqual({ maxDim: 640, throttle15Fps: false })
      expect(
        resolveAdaptiveEffectsConfig({ hasBeauty: false, hasBg: false }),
      ).toEqual({ maxDim: null, throttle15Fps: false })
    })

    it("transformer caps Full-profile desktop to 960px without throttling", async () => {
      let nowMs = 1000
      vi.spyOn(performance, "now").mockImplementation(() => nowMs)
      const transformer = new CombinedVideoTransformer()
      await transformer.init({ outputCanvas: { width: 1280, height: 720 } })
      transformer.update({ beautyOptions: { brightness: 10 }, egressProfile: "full" })
      const enqueued = []
      const controller = { enqueue: (f) => enqueued.push(f) }

      await transformer.transform(makeFrame(1280, 720, 1), controller)
      expect(enqueued).toHaveLength(1)
      expect(enqueued[0]).toMatchObject({ displayWidth: 960, displayHeight: 540 })

      nowMs = 1010
      await transformer.transform(makeFrame(1280, 720, 2), controller)
      expect(enqueued).toHaveLength(2)
      expect(enqueued[1]).toMatchObject({ displayWidth: 960, displayHeight: 540 })
    })

    it("transformer caps mobile (iPhone UA) to 480px and throttles to 15fps", async () => {
      overrideUserAgent(IPHONE_UA)
      let nowMs = 1000
      vi.spyOn(performance, "now").mockImplementation(() => nowMs)
      const transformer = new CombinedVideoTransformer()
      expect(transformer._isMobile).toBe(true)
      await transformer.init({ outputCanvas: { width: 1280, height: 720 } })
      transformer.update({ beautyOptions: { brightness: 10 }, egressProfile: "full" })
      const enqueued = []
      const controller = { enqueue: (f) => enqueued.push(f) }

      await transformer.transform(makeFrame(1280, 720, 1), controller)
      expect(enqueued).toHaveLength(1)
      expect(enqueued[0]).toMatchObject({ displayWidth: 480, displayHeight: 270 })

      nowMs = 1030
      const dropped = makeFrame(1280, 720, 2)
      await transformer.transform(dropped, controller)
      expect(enqueued).toHaveLength(1)
      expect(dropped.close).toHaveBeenCalled()

      nowMs = 1070
      await transformer.transform(makeFrame(1280, 720, 3), controller)
      expect(enqueued).toHaveLength(2)
      expect(enqueued[1]).toMatchObject({ displayWidth: 480, displayHeight: 270 })

      // Android UA is also treated as mobile.
      overrideUserAgent(ANDROID_UA)
      const androidTransformer = new CombinedVideoTransformer()
      expect(androidTransformer._isMobile).toBe(true)
      expect(
        resolveAdaptiveEffectsConfig({ hasBeauty: true, isMobile: androidTransformer._isMobile }),
      ).toEqual({ maxDim: 480, throttle15Fps: true })
    })

    it("transformer honors adaptiveEffectsCaps:false (no adaptive cap, no 15fps throttle even when cpuConstrained)", async () => {
      let nowMs = 1000
      vi.spyOn(performance, "now").mockImplementation(() => nowMs)
      const transformer = new CombinedVideoTransformer()
      await transformer.init({ outputCanvas: { width: 1280, height: 720 } })
      transformer.update({
        beautyOptions: { brightness: 10 },
        cpuConstrained: true,
        adaptiveEffectsCaps: false,
      })
      const enqueued = []
      const controller = { enqueue: (f) => enqueued.push(f) }

      await transformer.transform(makeFrame(1280, 720, 1), controller)
      expect(enqueued).toHaveLength(1)
      expect(enqueued[0]).toMatchObject({ displayWidth: 1280, displayHeight: 720 })

      nowMs = 1010
      await transformer.transform(makeFrame(1280, 720, 2), controller)
      expect(enqueued).toHaveLength(2)
      expect(enqueued[1]).toMatchObject({ displayWidth: 1280, displayHeight: 720 })
    })
  })

  describe("installCanvasResizeGuard", () => {
    it("ignores identical width/height writes, applies changed values, and restores original behavior on restoreCanvasResizeGuard", () => {
      const widthSet = vi.fn()
      const heightSet = vi.fn()
      class GuardedCanvas {
        constructor() {
          this._w = 100
          this._h = 50
        }
        get width() {
          return this._w
        }
        set width(v) {
          widthSet(v)
          this._w = v
        }
        get height() {
          return this._h
        }
        set height(v) {
          heightSet(v)
          this._h = v
        }
      }
      const canvas = new GuardedCanvas()

      installCanvasResizeGuard(canvas)
      expect(Object.prototype.hasOwnProperty.call(canvas, "width")).toBe(true)
      expect(Object.prototype.hasOwnProperty.call(canvas, "height")).toBe(true)

      // Identical assignments are swallowed -> underlying prototype setter not invoked.
      canvas.width = 100
      canvas.height = 50
      expect(widthSet).not.toHaveBeenCalled()
      expect(heightSet).not.toHaveBeenCalled()
      expect(canvas.width).toBe(100)
      expect(canvas.height).toBe(50)

      // Changed values propagate normally.
      canvas.width = 320
      canvas.height = 180
      expect(widthSet).toHaveBeenCalledTimes(1)
      expect(widthSet).toHaveBeenCalledWith(320)
      expect(heightSet).toHaveBeenCalledTimes(1)
      expect(heightSet).toHaveBeenCalledWith(180)
      expect(canvas.width).toBe(320)
      expect(canvas.height).toBe(180)

      // Re-installing on an already-guarded canvas is a no-op.
      installCanvasResizeGuard(canvas)
      canvas.width = 320
      expect(widthSet).toHaveBeenCalledTimes(1)

      restoreCanvasResizeGuard(canvas)
      expect(Object.prototype.hasOwnProperty.call(canvas, "width")).toBe(false)
      expect(Object.prototype.hasOwnProperty.call(canvas, "height")).toBe(false)

      // Original behavior restored: identical assignment reaches the prototype setter again.
      canvas.width = 320
      expect(widthSet).toHaveBeenCalledTimes(2)
      expect(widthSet).toHaveBeenLastCalledWith(320)
      expect(canvas.width).toBe(320)
    })
  })
})
