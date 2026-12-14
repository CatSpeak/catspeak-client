// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}))

import Dropdown from "./Dropdown"

const options = [
  { value: "vi", label: "Tiếng Việt" },
  { value: "en", label: "English" },
]

describe("Dropdown placement", () => {
  let container
  let root
  let rectSpy

  beforeEach(() => {
    globalThis.ResizeObserver = class {
      observe() {}
      disconnect() {}
    }
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 800,
    })
    // Only 200px below the trigger: the default auto placement flips up.
    rectSpy = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue({
        top: 500,
        bottom: 600,
        left: 100,
        right: 400,
        width: 300,
        height: 40,
        x: 100,
        y: 500,
        toJSON: () => ({}),
      })
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    rectSpy.mockRestore()
  })

  const openDropdown = (props) => {
    act(() => {
      root.render(<Dropdown options={options} onChange={() => {}} {...props} />)
    })
    act(() => {
      container.querySelector("button").click()
    })
    return document.body.innerHTML
  }

  it("flips up by default when there is not enough space below", () => {
    const html = openDropdown({})

    expect(html).toContain("bottom-full mb-1")
  })

  it("honours placement=\"down\" even when auto would flip up", () => {
    const html = openDropdown({ placement: "down" })

    expect(html).toContain("top-full mt-1")
    expect(html).not.toContain("bottom-full mb-1")
  })

  it("honours placement=\"up\" when there is room below", () => {
    rectSpy.mockReturnValue({
      top: 80,
      bottom: 120,
      left: 100,
      right: 400,
      width: 300,
      height: 40,
      x: 100,
      y: 80,
      toJSON: () => ({}),
    })

    const html = openDropdown({ placement: "up" })

    expect(html).toContain("bottom-full mb-1")
  })

  it("uses viewport-fixed coordinates so a scrolled page does not shift the menu", () => {
    Object.defineProperty(window, "scrollY", {
      configurable: true,
      value: 320,
    })
    Object.defineProperty(window, "scrollX", {
      configurable: true,
      value: 40,
    })

    openDropdown({})

    const portal = document.querySelector(".dropdown-portal")
    expect(portal).toBeTruthy()
    expect(portal.style.position).toBe("fixed")
    // rect.top/left are viewport coordinates; scroll offsets must not be added.
    expect(portal.style.top).toBe("500px")
    expect(portal.style.left).toBe("100px")
  })

  it("gives a full-width menu the trigger's measured width through the portal", () => {
    rectSpy.mockReturnValue({
      ...rectSpy.getMockImplementation()(),
      right: 520,
      width: 420,
    })
    openDropdown({ fullWidth: true })

    const portal = document.querySelector(".dropdown-portal")
    const menuWrapper = portal.querySelector("[data-dropdown-portal]")

    expect(portal.style.width).toBe("420px")
    expect(menuWrapper.classList.contains("w-full")).toBe(true)
    expect(menuWrapper.style.maxWidth).toBe("100%")
    expect(menuWrapper.firstElementChild.classList.contains("!max-w-none")).toBe(true)
  })
})
