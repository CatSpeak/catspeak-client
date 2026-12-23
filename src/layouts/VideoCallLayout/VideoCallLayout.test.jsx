// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import VideoCallLayout from "./index"

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom")
  return {
    ...actual,
    ScrollRestoration: () => null,
  }
})

const createMockVisualViewport = (initialHeight, initialScale = 1) => {
  const listeners = new Map()
  return {
    height: initialHeight,
    scale: initialScale,
    addEventListener: vi.fn((type, cb) => {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type).add(cb)
    }),
    removeEventListener: vi.fn((type, cb) => {
      listeners.get(type)?.delete(cb)
    }),
    dispatch(type) {
      listeners.get(type)?.forEach((cb) => cb())
    },
  }
}

describe("VideoCallLayout", () => {
  let container
  let root
  let origInnerHeight
  let origVisualViewport
  let origScrollTo
  let origVisibilityState

  beforeEach(() => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    origInnerHeight = Object.getOwnPropertyDescriptor(window, "innerHeight")
    origVisualViewport = Object.getOwnPropertyDescriptor(
      window,
      "visualViewport",
    )
    origScrollTo = window.scrollTo
    origVisibilityState = Object.getOwnPropertyDescriptor(
      document,
      "visibilityState",
    )
    window.scrollTo = vi.fn()
    document.documentElement.style.scrollbarGutter = "stable"
    document.documentElement.style.overflow = "auto"
    document.documentElement.style.overscrollBehavior = "auto"
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
    if (origInnerHeight) {
      Object.defineProperty(window, "innerHeight", origInnerHeight)
    }
    if (origVisualViewport) {
      Object.defineProperty(window, "visualViewport", origVisualViewport)
    } else {
      delete window.visualViewport
    }
    if (origVisibilityState) {
      Object.defineProperty(document, "visibilityState", origVisibilityState)
    }
    window.scrollTo = origScrollTo
    document.documentElement.style.scrollbarGutter = ""
    document.documentElement.style.overflow = ""
    document.documentElement.style.overscrollBehavior = ""
    vi.restoreAllMocks()
  })

  const mountLayout = () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/vi/meet/1"]}>
          <Routes>
            <Route element={<VideoCallLayout />}>
              <Route path="/vi/meet/1" element={<div>room-body</div>} />
            </Route>
          </Routes>
        </MemoryRouter>,
      )
    })
    return container.firstElementChild
  }

  it("anchors fixed to viewport top and uses min(visualViewport.height, window.innerHeight)", () => {
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 915,
    })
    Object.defineProperty(window, "visualViewport", {
      configurable: true,
      value: createMockVisualViewport(859, 1),
    })

    const shell = mountLayout()
    expect(shell.className).toContain("fixed")
    expect(shell.className).toContain("inset-x-0")
    expect(shell.className).toContain("top-0")
    expect(shell.style.height).toBe("859px")
  })

  it("updates height on visualViewport resize and visibilitychange back to visible", () => {
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 915,
    })
    const vv = createMockVisualViewport(860, 1)
    Object.defineProperty(window, "visualViewport", {
      configurable: true,
      value: vv,
    })

    const shell = mountLayout()
    expect(shell.style.height).toBe("860px")

    act(() => {
      vv.height = 780
      vv.dispatch("resize")
    })
    expect(shell.style.height).toBe("780px")

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    })
    act(() => {
      vv.height = 840
      document.dispatchEvent(new Event("visibilitychange"))
    })
    expect(shell.style.height).toBe("840px")
  })

  it("falls back to window.innerHeight when pinched/zoomed (scale > 1.01)", () => {
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 900,
    })
    Object.defineProperty(window, "visualViewport", {
      configurable: true,
      value: createMockVisualViewport(450, 2),
    })

    const shell = mountLayout()
    expect(shell.style.height).toBe("900px")
  })

  it("does not collapse height to 0px when viewport reports 0", () => {
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 0,
    })
    Object.defineProperty(window, "visualViewport", {
      configurable: true,
      value: createMockVisualViewport(0, 1),
    })

    const shell = mountLayout()
    expect(shell.style.height).toBe("")
  })

  it("restores html overflow, scrollbarGutter, and overscrollBehavior on unmount", () => {
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 800,
    })
    Object.defineProperty(window, "visualViewport", {
      configurable: true,
      value: createMockVisualViewport(800, 1),
    })

    mountLayout()
    expect(document.documentElement.style.scrollbarGutter).toBe("auto")
    expect(document.documentElement.style.overflow).toBe("hidden")
    expect(document.documentElement.style.overscrollBehavior).toBe("none")

    act(() => {
      root.unmount()
    })
    expect(document.documentElement.style.scrollbarGutter).toBe("stable")
    expect(document.documentElement.style.overflow).toBe("auto")
    expect(document.documentElement.style.overscrollBehavior).toBe("auto")
  })
})
