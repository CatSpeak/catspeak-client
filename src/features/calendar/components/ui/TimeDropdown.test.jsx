// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { describe, expect, it, vi } from "vitest"
import TimeDropdown from "./TimeDropdown"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { calendar: { selectTime: "Chọn giờ" } } }),
}))

const mount = (props = {}) => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(<TimeDropdown value="" onChange={vi.fn()} {...props} />)
  })
  return { container, root }
}

describe("TimeDropdown P1 behavior", () => {
  it("shows the localized placeholder", () => {
    const { container, root } = mount({ placeholder: "Chọn giờ" })
    expect(container.textContent).toContain("Chọn giờ")
    act(() => root.unmount())
    container.remove()
  })

  it("opens a fixed-position menu above the field when preferDirection is up", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      top: 500,
      bottom: 540,
      left: 40,
      right: 240,
      width: 200,
      height: 40,
      x: 40,
      y: 500,
      toJSON: () => {},
    })

    const { container, root } = mount({ preferDirection: "up" })

    act(() => container.querySelector("button").click())

    const fixed = document.querySelector('div[style*="position: fixed"]')
    expect(fixed).not.toBeNull()

    const menu = document.querySelector(".bottom-full")
    expect(menu).not.toBeNull()
    expect(menu.getAttribute("style")).toContain("height")

    act(() => root.unmount())
    container.remove()
    vi.restoreAllMocks()
  })
})
