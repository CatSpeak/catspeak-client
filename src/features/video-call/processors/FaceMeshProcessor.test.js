// @vitest-environment happy-dom
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// Shared state for the controllable fake FaceMesh. `vi.hoisted` runs before
// static imports evaluate, so the factory below can reference this object.
const meshState = vi.hoisted(() => ({
  instances: [],
  getContextCalls: [],
}))

vi.mock("@mediapipe/face_mesh", () => {
  class FakeFaceMesh {
    constructor(opts) {
      this.opts = opts
      this.options = null
      this.onResultsCb = null
      this.sendCalls = []
      this.sendImages = []
      this.closeCalled = false
      this.autoRespond = true
      this.results = { multiFaceLandmarks: [] }
      meshState.instances.push(this)
    }
    setOptions(options) {
      this.options = options
    }
    onResults(cb) {
      this.onResultsCb = cb
    }
    async send(payload) {
      this.sendCalls.push(payload)
      const image = payload?.image
      this.sendImages.push({
        width: image?.width,
        height: image?.height,
      })
      if (this.autoRespond) {
        this.onResultsCb?.(this.results)
      }
    }
    async close() {
      this.closeCalled = true
    }
  }

  return { FaceMesh: FakeFaceMesh }
})

// happy-dom has no default canvas adapter, so `getContext("2d")` returns null.
// Install a lightweight 2D context stub BEFORE importing FaceMeshProcessor so
// both the module-level `supportsCanvasFilter` capability probe and runtime
// canvas contexts work deterministically.
const fakeContexts = new WeakMap()
const originalGetContext = HTMLCanvasElement.prototype.getContext

HTMLCanvasElement.prototype.getContext = function getContextStub(type, attrs) {
  if (type !== "2d") return null
  meshState.getContextCalls.push({ canvas: this, type, attrs })
  let ctx = fakeContexts.get(this)
  if (!ctx) {
    ctx = {
      canvas: this,
      filter: "none",
      fillStyle: "#000000",
      globalCompositeOperation: "source-over",
      globalAlpha: 1,
      clearRect() {},
      fillRect() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      closePath() {},
      fill() {},
      drawImage() {},
      save() {},
      restore() {},
      translate() {},
      rotate() {},
      // Probe expects R < 200 for a filtered pixel; returning 0 makes
      // `supportsCanvasFilter` evaluate to true.
      getImageData() {
        return { data: new Uint8ClampedArray([0, 0, 0, 255]) }
      },
      putImageData() {},
    }
    fakeContexts.set(this, ctx)
  }
  return ctx
}

const {
  FaceMeshProcessor,
  createFeatheredMask,
  supportsCanvasFilter,
  MEDIAPIPE_ASSET_PATHS,
  MEDIAPIPE_FACE_MESH_BASE_PATH,
  MEDIAPIPE_TASKS_VISION_WASM_PATH,
  MEDIAPIPE_SELFIE_SEGMENTER_MODEL_PATH,
  FACE_MESH_INPUT_MAX_WIDTH,
  FACE_MESH_INPUT_MAX_HEIGHT,
} = await import("./FaceMeshProcessor")

afterAll(() => {
  HTMLCanvasElement.prototype.getContext = originalGetContext
})

const makeTrackedCanvas = (label, initialW, initialH, log) => {
  const ctx = {
    canvas: null,
    filter: "none",
    fillStyle: "",
    clearRect: (...args) => log.push([label, "clearRect", ...args]),
    beginPath: () => log.push([label, "beginPath"]),
    moveTo: (...args) => log.push([label, "moveTo", ...args]),
    lineTo: (...args) => log.push([label, "lineTo", ...args]),
    closePath: () => log.push([label, "closePath"]),
    fill: () => log.push([label, "fill"]),
    drawImage: (...args) => log.push([label, "drawImage", args[0]]),
  }
  let width = initialW
  let height = initialH
  const canvas = {
    get width() {
      return width
    },
    set width(v) {
      log.push([label, "width", v])
      width = v
    },
    get height() {
      return height
    },
    set height(v) {
      log.push([label, "height", v])
      height = v
    },
    getContext: (type, attrs) => {
      log.push([label, "getContext", type, attrs])
      return ctx
    },
  }
  ctx.canvas = canvas
  return { canvas, ctx }
}

describe("FaceMeshProcessor", () => {
  beforeEach(() => {
    meshState.instances.length = 0
    meshState.getContextCalls.length = 0
    vi.spyOn(console, "log").mockImplementation(() => {})
    vi.spyOn(console, "error").mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it("supportsCanvasFilter probe is active with the stub context", () => {
    expect(supportsCanvasFilter).toBe(true)
  })

  it("uses self-hosted /mediapipe/face_mesh assets in locateFile (no jsdelivr / external URL)", async () => {
    const processor = new FaceMeshProcessor()
    await processor.init()

    const instance = meshState.instances.at(-1)
    expect(instance).toBeTruthy()
    expect(typeof instance.opts?.locateFile).toBe("function")

    const resolved = instance.opts.locateFile("face_mesh_solution_packed_assets.data")
    expect(resolved).toBe(`${MEDIAPIPE_FACE_MESH_BASE_PATH}/face_mesh_solution_packed_assets.data`)
    expect(resolved).toBe("/mediapipe/face_mesh/face_mesh_solution_packed_assets.data")
    expect(resolved).not.toMatch(/jsdelivr/i)
    expect(resolved).not.toMatch(/^https?:\/\//i)
    expect(resolved.startsWith("/mediapipe/face_mesh/")).toBe(true)
    expect(processor.initialized).toBe(true)
  })

  it("initializes _inputCanvas at 256x192 and caps incoming 1280x720 frames down to 256x192", async () => {
    const processor = new FaceMeshProcessor()
    await processor.init()

    expect(FACE_MESH_INPUT_MAX_WIDTH).toBe(256)
    expect(FACE_MESH_INPUT_MAX_HEIGHT).toBe(192)
    expect(processor._inputCanvas).toBeTruthy()
    expect(processor._inputCanvas.width).toBe(256)
    expect(processor._inputCanvas.height).toBe(192)

    const instance = meshState.instances.at(-1)
    expect(processor._inputCtx).toBeTruthy()

    await processor.detect({ displayWidth: 1280, displayHeight: 720 })
    const lastImage = instance.sendImages.at(-1)
    expect(lastImage).toEqual({ width: 256, height: 192 })
    expect(processor._inputCanvas.width).toBe(256)
    expect(processor._inputCanvas.height).toBe(192)

    // Smaller frames are not upscaled past their own dimensions.
    await processor.detect({ displayWidth: 160, displayHeight: 120 })
    expect(instance.sendImages.at(-1)).toEqual({ width: 160, height: 120 })
  })

  it("destroy() immediately resolves a pending detect() with null, clears the timer, and disposes _inputCanvas/_inputCtx", async () => {
    vi.useFakeTimers()
    const processor = new FaceMeshProcessor()
    await processor.init()

    const instance = meshState.instances.at(-1)
    instance.autoRespond = false
    const inputCanvas = processor._inputCanvas
    expect(inputCanvas.width).toBe(256)
    expect(inputCanvas.height).toBe(192)

    const pending = processor.detect({ displayWidth: 1280, displayHeight: 720 })
    // Let send() resolve so detect() is awaiting the onResults result promise.
    await Promise.resolve()
    await Promise.resolve()
    expect(processor._resultTimer).not.toBeNull()
    expect(vi.getTimerCount()).toBe(1)
    expect(processor._resolveNextResult).not.toBeNull()

    const destroyPromise = processor.destroy()
    const result = await pending
    await destroyPromise

    expect(result).toBeNull()
    expect(vi.getTimerCount()).toBe(0)
    expect(processor._resultTimer).toBeNull()
    expect(processor._resolveNextResult).toBeNull()
    expect(instance.closeCalled).toBe(true)
    expect(inputCanvas.width).toBe(0)
    expect(inputCanvas.height).toBe(0)
    expect(processor._inputCanvas).toBeNull()
    expect(processor._inputCtx).toBeNull()
    expect(processor._faceMesh).toBeNull()
  })

  it("exposes self-hosted MEDIAPIPE_ASSET_PATHS for tasks-vision wasm and selfie segmenter model", () => {
    expect(MEDIAPIPE_TASKS_VISION_WASM_PATH).toBe("/mediapipe/tasks-vision/wasm")
    expect(MEDIAPIPE_SELFIE_SEGMENTER_MODEL_PATH).toBe(
      "/mediapipe/models/selfie_segmenter.tflite",
    )
    expect(MEDIAPIPE_ASSET_PATHS).toEqual({
      tasksVisionFileSet: "/mediapipe/tasks-vision/wasm",
      modelAssetPath: "/mediapipe/models/selfie_segmenter.tflite",
    })
  })
})

describe("createFeatheredMask", () => {
  beforeEach(() => {
    meshState.getContextCalls.length = 0
  })

  it("reuses target/temp canvases, requests willReadFrequently, clears before drawing, and skips unchanged dimension writes", () => {
    const log = []
    const target = makeTrackedCanvas("target", 200, 200, log)
    const temp = makeTrackedCanvas("temp", 200, 200, log)
    const points = [
      { x: 10, y: 10 },
      { x: 180, y: 10 },
      { x: 100, y: 170 },
    ]

    const maskCtx = createFeatheredMask(points, 200, 200, 12, target.canvas, temp.canvas)

    // Returned context belongs to the reused target canvas.
    expect(maskCtx).toBe(target.ctx)
    // No new HTMLCanvasElement was allocated by makeCanvas().
    expect(meshState.getContextCalls).toHaveLength(0)

    const targetEvents = log.filter(([label]) => label === "target")
    const tempEvents = log.filter(([label]) => label === "temp")
    expect(targetEvents.length).toBeGreaterThan(0)
    expect(tempEvents.length).toBeGreaterThan(0)

    // Contexts requested with willReadFrequently on both reused canvases.
    expect(targetEvents[0]).toEqual([
      "target",
      "getContext",
      "2d",
      { willReadFrequently: true },
    ])
    expect(tempEvents[0]).toEqual([
      "temp",
      "getContext",
      "2d",
      { willReadFrequently: true },
    ])

    // Target is cleared before the polygon is filled.
    expect(targetEvents[1]).toEqual(["target", "clearRect", 0, 0, 200, 200])
    const fillIdx = targetEvents.findIndex((e) => e[1] === "fill")
    expect(fillIdx).toBeGreaterThan(1)

    // Temp canvas is reused for the blur pass and cleared before drawing.
    expect(tempEvents[1]).toEqual(["temp", "clearRect", 0, 0, 200, 200])
    expect(tempEvents.some((e) => e[1] === "drawImage")).toBe(true)

    // Dimensions already match: no width/height writes at all.
    expect(
      log.filter((e) => e[1] === "width" || e[1] === "height"),
    ).toEqual([])

    // Re-invoking with a different size does re-assign both canvases.
    log.length = 0
    createFeatheredMask(points, 320, 180, 12, target.canvas, temp.canvas)
    expect(log).toContainEqual(["target", "width", 320])
    expect(log).toContainEqual(["target", "height", 180])
    expect(log).toContainEqual(["temp", "width", 320])
    expect(log).toContainEqual(["temp", "height", 180])
    expect(meshState.getContextCalls).toHaveLength(0)
  })
})
