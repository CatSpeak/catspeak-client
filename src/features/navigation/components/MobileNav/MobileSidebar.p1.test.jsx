// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it, vi } from "vitest"
import MobileSidebar from "./MobileSidebar"

vi.mock("@/shared/hooks/useMediaQuery", () => ({
  useMediaQuery: () => false,
}))
vi.mock("@/shared/hooks/useScrollLock", () => ({
  default: () => {},
}))
vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { common: { close: "Đóng" } } }),
}))
vi.mock("./MobileNavItems", () => ({
  default: () => <div data-testid="nav-items" />,
}))

const mount = (element) => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => root.render(<MemoryRouter>{element}</MemoryRouter>))
  return { container, root }
}

describe("MobileSidebar P1 accessibility", () => {
  it("closes on Escape and exposes dialog semantics", () => {
    const setIsMobileOpen = vi.fn()
    const { root } = mount(
      <MobileSidebar isMobileOpen setIsMobileOpen={setIsMobileOpen} />,
    )

    const dialog = document.querySelector('[role="dialog"]')
    expect(dialog).not.toBeNull()
    expect(dialog.getAttribute("aria-modal")).toBe("true")

    act(() => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      )
    })
    expect(setIsMobileOpen).toHaveBeenCalledWith(false)

    act(() => root.unmount())
  })

  it("localizes the close button", () => {
    const { root } = mount(
      <MobileSidebar isMobileOpen setIsMobileOpen={vi.fn()} />,
    )

    const close = document.querySelector('[aria-label="Đóng"]')
    expect(close).not.toBeNull()

    act(() => root.unmount())
  })
})
