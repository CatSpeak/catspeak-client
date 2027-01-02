// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const harness = vi.hoisted(() => ({
  canvasProps: [],
  annotation: null,
}))

vi.mock("@/features/video-call/hooks/useScreenAnnotation", () => ({
  useScreenAnnotation: () => harness.annotation,
}))

vi.mock("@/features/video-call/components/annotation/AnnotationCanvas", () => ({
  default: (props) => {
    harness.canvasProps.push(props)
    return null
  },
}))

import PresentationStageTile from "./PresentationStageTile"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const makeAnnotation = (overrides = {}) => ({
  trackSid: "pres:p1:p2",
  items: [],
  liveStrokes: [],
  draftShape: null,
  lasers: [],
  presenterLocked: false,
  canAnnotate: true,
  canModerateAnnotation: true,
  canTogglePresenterLock: false,
  beginStroke: vi.fn(),
  extendStroke: vi.fn(),
  endStroke: vi.fn(),
  beginShape: vi.fn(),
  extendShape: vi.fn(),
  endShape: vi.fn(),
  commitText: vi.fn(),
  sendLaserMove: vi.fn(),
  eraseAt: vi.fn(),
  undo: vi.fn(),
  redo: vi.fn(),
  setPresenterLock: vi.fn(),
  clearScope: vi.fn(),
  clearMine: vi.fn(),
  ...overrides,
})

const baseState = {
  presentationId: "p1",
  currentPage: 2,
  pageCount: 5,
  presenterAccountId: 1,
  presenterDisplayName: "Teacher",
  title: "Biology",
}

let mounted = []

const mountTile = async (props = {}) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  const baseProps = {
    activeState: baseState,
    pageUrl: "/api/presentations/p1/pages/2",
    pageDimensions: { width: 1280, height: 720 },
    onGoToPage: vi.fn(),
    onClose: vi.fn(),
    onRetryPage: vi.fn(),
    onRequestTakeover: vi.fn(),
    canControl: true,
    t: {},
    ...props,
  }
  await act(async () => {
    root.render(React.createElement(PresentationStageTile, baseProps))
  })
  const entry = { root, container, props: baseProps }
  mounted.push(entry)
  return entry
}

const click = async (element) => {
  await act(async () => {
    element.click()
  })
}

const pressKey = async (target, key) => {
  await act(async () => {
    target.dispatchEvent(
      new KeyboardEvent("keydown", {
        key,
        bubbles: true,
        cancelable: true,
      }),
    )
  })
}

beforeEach(() => {
  harness.canvasProps = []
  harness.annotation = makeAnnotation()
})

afterEach(async () => {
  for (const entry of mounted) {
    await act(async () => {
      entry.root.unmount()
    })
    entry.container.remove()
  }
  mounted = []
})

describe("PresentationStageTile", () => {
  it("handles arrow and page keys while a drawing tool is active", async () => {
    const { container, props } = await mountTile()
    const annotateButton = container.querySelector("button[aria-pressed]")
    expect(annotateButton).toBeTruthy()
    await click(annotateButton)
    expect(harness.canvasProps.length).toBeGreaterThan(0)

    await pressKey(window, "ArrowRight")
    expect(props.onGoToPage).toHaveBeenLastCalledWith(3)
    await pressKey(window, "ArrowLeft")
    expect(props.onGoToPage).toHaveBeenLastCalledWith(1)
    await pressKey(window, "PageDown")
    expect(props.onGoToPage).toHaveBeenLastCalledWith(3)
    await pressKey(window, "PageUp")
    expect(props.onGoToPage).toHaveBeenLastCalledWith(1)
  })

  it("suppresses page shortcuts inside inputs, textareas and text editors", async () => {
    const { props } = await mountTile()
    const input = document.createElement("input")
    const textarea = document.createElement("textarea")
    const editor = document.createElement("div")
    editor.setAttribute("data-annotation-text-editor", "true")
    const inner = document.createElement("span")
    editor.appendChild(inner)
    document.body.append(input, textarea, editor)

    try {
      for (const target of [input, textarea, inner]) {
        await pressKey(target, "ArrowRight")
        await pressKey(target, "PageDown")
      }
      expect(props.onGoToPage).not.toHaveBeenCalled()
    } finally {
      input.remove()
      textarea.remove()
      editor.remove()
    }
  })

  it("ignores viewer navigation keys and hides close/takeover controls", async () => {
    const { container, props } = await mountTile({
      canControl: false,
      canTakeOver: false,
    })
    await pressKey(window, "ArrowRight")
    await pressKey(window, "PageDown")

    expect(props.onGoToPage).not.toHaveBeenCalled()
    expect(
      container.querySelector('button[aria-label="Stop presenting"]'),
    ).toBeNull()
    expect(container.textContent).not.toContain("Take over")
    expect(container.textContent).toContain("Viewing")
  })

  it("submits quick-jump pages and closes the popover on Escape", async () => {
    const { container, props } = await mountTile()
    const jumpButton = container.querySelector(
      'button[aria-label="Jump to page"]',
    )
    expect(jumpButton.textContent).toContain("2 / 5")

    await click(jumpButton)
    const input = container.querySelector("#presentation-jump-input")
    expect(input).toBeTruthy()

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        "value",
      ).set
      setter.call(input, "4")
      input.dispatchEvent(new Event("input", { bubbles: true }))
    })
    const form = input.closest("form")
    await act(async () => {
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      )
    })

    expect(props.onGoToPage).toHaveBeenLastCalledWith(4)
    expect(container.querySelector("#presentation-jump-input")).toBeNull()

    await click(jumpButton)
    expect(container.querySelector("#presentation-jump-input")).toBeTruthy()
    await pressKey(window, "Escape")
    expect(container.querySelector("#presentation-jump-input")).toBeNull()
  })

  it("updates the zoom label with zoom controls", async () => {
    const { container } = await mountTile()
    const zoomIn = container.querySelector('button[aria-label="Zoom in"]')
    const zoomOut = container.querySelector('button[aria-label="Zoom out"]')
    const fit = container.querySelector('button[aria-label="Fit to view"]')

    expect(fit.textContent).toContain("Fit")
    await click(zoomIn)
    expect(fit.textContent).toContain("100%")
    await click(zoomIn)
    expect(fit.textContent).toContain("125%")
    await click(zoomOut)
    expect(fit.textContent).toContain("100%")
    await click(fit)
    expect(fit.textContent).toContain("Fit")
  })

  it("forwards isLowPower, readOnly and media size to AnnotationCanvas", async () => {
    const { container } = await mountTile({
      isLowPower: true,
      pageDimensions: { width: 1920, height: 1080 },
    })
    await click(container.querySelector("button[aria-pressed]"))

    const latest = harness.canvasProps.at(-1)
    expect(latest).toBeTruthy()
    expect(latest.isLowPower).toBe(true)
    expect(latest.readOnly).toBe(false)
    expect(latest.mediaNaturalSize).toEqual({ width: 1920, height: 1080 })
  })

  it("marks the canvas read-only when annotations are not allowed", async () => {
    harness.annotation = makeAnnotation({ items: [{ id: "existing" }] })
    await mountTile({ readOnly: true, isLowPower: false })

    const latest = harness.canvasProps.at(-1)
    expect(latest).toBeTruthy()
    expect(latest.isLowPower).toBe(false)
    expect(latest.readOnly).toBe(true)
  })

  it.each(["javascript:alert(1)", "//evil.test/x.png"])(
    "does not render unsafe pageUrl %s as an image",
    async (pageUrl) => {
      const { container } = await mountTile({ pageUrl })
      expect(container.querySelector("img")).toBeNull()
    },
  )

  it("hides the takeover button when canTakeOver is false", async () => {
    const { container } = await mountTile({
      canControl: false,
      canTakeOver: false,
    })
    expect(container.textContent).not.toContain("Take over")
  })

  it("shows the takeover button for eligible viewers and requests takeover", async () => {
    const { container, props } = await mountTile({
      canControl: false,
      canTakeOver: true,
    })
    const takeoverButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent.trim() === "Take over",
    )
    expect(takeoverButton).toBeTruthy()
    await click(takeoverButton)
    expect(props.onRequestTakeover).toHaveBeenCalledTimes(1)
  })
})
