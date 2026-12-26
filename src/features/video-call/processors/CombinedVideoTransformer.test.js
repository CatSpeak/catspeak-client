// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@livekit/track-processors", () => {
  class MockVideoTransformer {
    canvas = null
    async init(opts) {
      this.canvas = opts?.outputCanvas ?? { width: 1280, height: 720 }
    }
    async restart(opts) {
      this.canvas = opts?.outputCanvas ?? this.canvas
    }
    async destroy() {}
  }

  class MockBackgroundTransformer {
    static isSupported = true
    async init() {}
    async restart() {}
    async update() {}
    async transform(frame, controller) {
      controller.enqueue(frame)
    }
    async destroy() {}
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
    supportsCanvasFilter: true,
    makeCanvas: (w, h) => {
      const c = { width: w, height: h, getContext: null }
      const ctx = makeFakeCtx(c)
      c.getContext = () => ctx
      return c
    },
    createFeatheredMask: () => ({ canvas: { width: 1, height: 1 } }),
  }
})

import { CombinedVideoTransformer } from "./CombinedVideoTransformer"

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
  let fallbackCanvas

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
    fallbackCanvas?.remove()
    vi.restoreAllMocks()
  })

  it("resizes working and output canvases dynamically across 720p -> 360p -> 180p -> 720p", async () => {
    const transformer = new CombinedVideoTransformer()
    const outputCanvas = { width: 1280, height: 720 }
    await transformer.init({ outputCanvas })
    transformer.update({ beautyOptions: { brightness: 20 } })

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

  it("detects low-core desktops (hardwareConcurrency <= 4) and enforces 480p + 15fps throttle", async () => {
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

    await transformer.transform(makeFrame(1280, 720, 10), controller)
    expect(enqueued).toHaveLength(1)
    expect(enqueued[0]).toMatchObject({ displayWidth: 480, displayHeight: 270 })

    nowMs = 2020
    await transformer.transform(makeFrame(1280, 720, 20), controller)
    expect(enqueued).toHaveLength(1)
  })
})
