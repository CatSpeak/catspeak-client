import { describe, expect, it } from "vitest"
import { computeOrientedDraw, resolveOrientedSize } from "./orientationMath"

describe("orientationMath", () => {
  it("resolves oriented dimensions for 0/90/180/270", () => {
    expect(resolveOrientedSize(1280, 720, 0)).toEqual({ w: 1280, h: 720 })
    expect(resolveOrientedSize(1280, 720, 180)).toEqual({ w: 1280, h: 720 })
    expect(resolveOrientedSize(1280, 720, 90)).toEqual({ w: 720, h: 1280 })
    expect(resolveOrientedSize(1280, 720, 270)).toEqual({ w: 720, h: 1280 })
  })

  it("draws at native size when canvas matches oriented frame dimensions", () => {
    expect(computeOrientedDraw(0, 1280, 720, 1280, 720)).toEqual({
      translate: [0, 0],
      rotate: 0,
      dx: 0,
      dy: 0,
      dw: 1280,
      dh: 720,
      outW: 1280,
      outH: 720,
    })

    expect(computeOrientedDraw(180, 1280, 720, 1280, 720)).toEqual({
      translate: [1280, 720],
      rotate: Math.PI,
      dx: 0,
      dy: 0,
      dw: 1280,
      dh: 720,
      outW: 1280,
      outH: 720,
    })

    expect(computeOrientedDraw(90, 1280, 720, 720, 1280)).toEqual({
      translate: [360, 640],
      rotate: Math.PI / 2,
      dx: -640,
      dy: -360,
      dw: 1280,
      dh: 720,
      outW: 720,
      outH: 1280,
    })

    expect(computeOrientedDraw(270, 1280, 720, 720, 1280)).toEqual({
      translate: [360, 640],
      rotate: (270 * Math.PI) / 180,
      dx: -640,
      dy: -360,
      dw: 1280,
      dh: 720,
      outW: 720,
      outH: 1280,
    })
  })

  it("scales draw dimensions down to target canvas to prevent cropping", () => {
    expect(computeOrientedDraw(0, 1280, 720, 640, 360)).toEqual({
      translate: [0, 0],
      rotate: 0,
      dx: 0,
      dy: 0,
      dw: 640,
      dh: 360,
      outW: 640,
      outH: 360,
    })

    expect(computeOrientedDraw(180, 1280, 720, 640, 360)).toEqual({
      translate: [640, 360],
      rotate: Math.PI,
      dx: 0,
      dy: 0,
      dw: 640,
      dh: 360,
      outW: 640,
      outH: 360,
    })

    // 90/270 rotate swaps axes, so dw=targetH (640), dh=targetW (360).
    expect(computeOrientedDraw(90, 1280, 720, 360, 640)).toEqual({
      translate: [180, 320],
      rotate: Math.PI / 2,
      dx: -320,
      dy: -180,
      dw: 640,
      dh: 360,
      outW: 360,
      outH: 640,
    })

    expect(computeOrientedDraw(270, 1280, 720, 360, 640)).toEqual({
      translate: [180, 320],
      rotate: (270 * Math.PI) / 180,
      dx: -320,
      dy: -180,
      dw: 640,
      dh: 360,
      outW: 360,
      outH: 640,
    })
  })

  it("falls back to oriented native dimensions when target canvas size is non-positive", () => {
    expect(computeOrientedDraw(0, 1280, 720, 0, 0)).toEqual({
      translate: [0, 0],
      rotate: 0,
      dx: 0,
      dy: 0,
      dw: 1280,
      dh: 720,
      outW: 1280,
      outH: 720,
    })

    expect(computeOrientedDraw(90, 1280, 720, 0, 0)).toEqual({
      translate: [360, 640],
      rotate: Math.PI / 2,
      dx: -640,
      dy: -360,
      dw: 1280,
      dh: 720,
      outW: 720,
      outH: 1280,
    })
  })
})
