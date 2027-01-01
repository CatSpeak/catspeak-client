// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import AnnotationCanvas from "./AnnotationCanvas"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const originalDprDescriptor = Object.getOwnPropertyDescriptor(
  window,
  "devicePixelRatio",
)

const createFakeContext = () => {
  const calls = []
  const record =
    (op) =>
    (...args) =>
      calls.push({ op, args })
  return {
    calls,
    globalAlpha: 1,
    strokeStyle: "",
    fillStyle: "",
    lineWidth: 1,
    lineCap: "",
    lineJoin: "",
    font: "",
    textBaseline: "",
    save: record("save"),
    restore: record("restore"),
    setTransform: record("setTransform"),
    clearRect: record("clearRect"),
    drawImage: record("drawImage"),
    beginPath: record("beginPath"),
    closePath: record("closePath"),
    moveTo: record("moveTo"),
    lineTo: record("lineTo"),
    quadraticCurveTo: record("quadraticCurveTo"),
    arc: record("arc"),
    arcTo: record("arcTo"),
    rect: record("rect"),
    ellipse: record("ellipse"),
    stroke: record("stroke"),
    fill: record("fill"),
    fillText: record("fillText"),
    measureText: (text) => ({ width: String(text).length * 6 }),
  }
}

const strokeItem = (overrides = {}) => ({
  id: "s1",
  kind: "stroke",
  tool: "pen",
  color: "#ef4444",
  width: 4,
  authorId: "42",
  authorName: "An",
  createdAt: Date.now(),
  pts: [
    [0.1, 0.1],
    [0.5, 0.5],
  ],
  ...overrides,
})

let contexts = new Map()
let rafQueue = []
let mountedRoots = []

const mountCanvas = async (props = {}) => {
  const mount = document.createElement("div")
  document.body.appendChild(mount)
  const container = document.createElement("div")
  Object.defineProperty(container, "clientWidth", {
    configurable: true,
    value: 400,
  })
  Object.defineProperty(container, "clientHeight", {
    configurable: true,
    value: 300,
  })
  const containerRef = { current: container }
  const videoRef = { current: null }
  const root = createRoot(mount)
  let currentProps = { ...props }

  const render = async (nextProps = {}) => {
    currentProps = { ...currentProps, ...nextProps }
    await act(async () => {
      root.render(
        <AnnotationCanvas
          containerRef={containerRef}
          videoRef={videoRef}
          {...currentProps}
        />,
      )
    })
  }

  const entry = { root, mount }
  mountedRoots.push(entry)
  await render()

  return {
    root,
    mount,
    render,
    unmount: async () => {
      await act(async () => {
        root.unmount()
      })
      entry.root = null
      mount.remove()
    },
    mainCanvas: () => mount.querySelector("canvas"),
    offscreenCanvas: () =>
      Array.from(contexts.keys()).find((canvas) => canvas !== mount.querySelector("canvas")),
  }
}

const flushRaf = async (times = 1) => {
  for (let i = 0; i < times; i += 1) {
    const callback = rafQueue.shift()
    if (!callback) break
    await act(async () => {
      callback()
    })
  }
}

beforeEach(() => {
  contexts = new Map()
  rafQueue = []
  mountedRoots = []
  Object.defineProperty(window, "devicePixelRatio", {
    configurable: true,
    value: 3,
  })
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    function getContext(type) {
      if (type !== "2d") return null
      if (!contexts.has(this)) contexts.set(this, createFakeContext())
      return contexts.get(this)
    },
  )
  vi.stubGlobal(
    "requestAnimationFrame",
    vi.fn((callback) => {
      rafQueue.push(callback)
      return rafQueue.length
    }),
  )
  vi.stubGlobal("cancelAnimationFrame", vi.fn())
})

afterEach(async () => {
  for (const entry of mountedRoots) {
    if (entry.root) {
      await act(async () => {
        entry.root.unmount()
      })
    }
  }
  document.body.innerHTML = ""
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  if (originalDprDescriptor) {
    Object.defineProperty(window, "devicePixelRatio", originalDprDescriptor)
  } else {
    delete window.devicePixelRatio
  }
})

describe("AnnotationCanvas", () => {
  it("caps devicePixelRatio at 2", async () => {
    const mounted = await mountCanvas({ items: [] })
    const mainCanvas = mounted.mainCanvas()

    expect(mainCanvas.width).toBe(800)
    expect(mainCanvas.height).toBe(600)
  })

  it("draws the offscreen static layer once per items change across rAF ticks", async () => {
    const items = [strokeItem()]
    const mounted = await mountCanvas({ items })
    const offscreen = mounted.offscreenCanvas()
    expect(offscreen).toBeTruthy()
    const staticCtx = contexts.get(offscreen)
    const staticClearCount = () =>
      staticCtx.calls.filter((call) => call.op === "clearRect").length

    expect(staticClearCount()).toBe(1)
    expect(staticCtx.calls.some((call) => call.op === "stroke")).toBe(true)
    expect(rafQueue.length).toBeGreaterThan(0)

    await flushRaf(3)

    // Multiple animation ticks never rebuild the cached static layer.
    expect(staticClearCount()).toBe(1)
    const mainCtx = contexts.get(mounted.mainCanvas())
    expect(
      mainCtx.calls.filter((call) => call.op === "drawImage").length,
    ).toBeGreaterThan(1)

    await mounted.render({
      items: [strokeItem({ id: "s2", createdAt: Date.now() })],
    })

    expect(staticClearCount()).toBe(2)
  })

  it("scales to dpr=2 normally and caps the backing store to dpr=1 in low power mode", async () => {
    const previousDpr = window.devicePixelRatio
    Object.defineProperty(window, "devicePixelRatio", {
      configurable: true,
      value: 2,
    })
    try {
      const normal = await mountCanvas({ items: [], isLowPower: false })
      expect(normal.mainCanvas().width).toBe(800)
      expect(normal.mainCanvas().height).toBe(600)

      const lowPower = await mountCanvas({ items: [], isLowPower: true })
      expect(lowPower.mainCanvas().width).toBe(400)
      expect(lowPower.mainCanvas().height).toBe(300)
    } finally {
      Object.defineProperty(window, "devicePixelRatio", {
        configurable: true,
        value: previousDpr,
      })
    }
  })

  it("zeroes the offscreen canvas dimensions on unmount", async () => {
    const mounted = await mountCanvas({ items: [strokeItem()] })
    const offscreen = mounted.offscreenCanvas()
    expect(offscreen.width).toBeGreaterThan(0)
    expect(offscreen.height).toBeGreaterThan(0)

    await mounted.unmount()

    expect(offscreen.width).toBe(0)
    expect(offscreen.height).toBe(0)
  })
})
