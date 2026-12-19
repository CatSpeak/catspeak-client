// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("framer-motion", async () => {
  const React = await import("react")
  return {
    AnimatePresence: ({ children }) => children,
    useReducedMotion: () => true,
    motion: new Proxy(
      {},
      {
        get: () =>
          React.forwardRef(({ children, ...rest }, ref) =>
            React.createElement("div", { ref, ...rest }, children),
          ),
      },
    ),
  }
})

import Popover from "./Popover"

let root = null

const renderPopover = (props = {}) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(
      <Popover
        trigger={<button type="button">Open menu</button>}
        content={<div>Popover body</div>}
        {...props}
      />,
    )
  })
  return { container, trigger: container.querySelector("button") }
}

afterEach(() => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  document.body.innerHTML = ""
})

describe("Popover", () => {
  it("repositions on resize when the event target is window (not a Node)", () => {
    const { trigger } = renderPopover()

    act(() => trigger.click())
    expect(document.body.textContent).toContain("Popover body")

    expect(() => {
      window.dispatchEvent(new Event("resize"))
    }).not.toThrow()

    expect(document.body.textContent).toContain("Popover body")
  })

  it("closes on Escape without triggering an outer document Escape listener", () => {
    const outerEscapeListener = vi.fn((e) => {
      if (e.key === "Escape") outerEscapeListener.closed = true
    })
    document.addEventListener("keydown", outerEscapeListener)

    try {
      const { trigger } = renderPopover()

      act(() => trigger.click())
      expect(document.body.textContent).toContain("Popover body")

      act(() => {
        trigger.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
        )
      })

      expect(document.body.textContent).not.toContain("Popover body")
      expect(outerEscapeListener).not.toHaveBeenCalled()

      act(() => {
        trigger.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
        )
      })
      expect(outerEscapeListener).toHaveBeenCalledTimes(1)
    } finally {
      document.removeEventListener("keydown", outerEscapeListener)
    }
  })

  it("opens on hover when openOnHover is enabled", () => {
    const { container } = renderPopover({ openOnHover: true })
    const wrapper = container.firstElementChild

    act(() => {
      wrapper.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }))
    })

    expect(document.body.textContent).toContain("Popover body")
  })
})
