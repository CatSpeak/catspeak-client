// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { translations } from "@/shared/i18n"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: translations.vi }),
}))

import CommunitySwitcher from "./CommunitySwitcher"

describe("[BA-BUG-11] CommunitySwitcher accessibility", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    document.body.innerHTML = ""
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const renderSwitcher = () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/vi/community"]}>
          <CommunitySwitcher />
        </MemoryRouter>,
      )
    })
  }

  const trigger = () => container.querySelector("button")

  it("exposes expanded/haspopup state and a raised listbox", () => {
    renderSwitcher()

    expect(trigger().getAttribute("aria-expanded")).toBe("false")
    expect(trigger().getAttribute("aria-haspopup")).toBe("listbox")

    act(() => {
      trigger().dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(trigger().getAttribute("aria-expanded")).toBe("true")
    expect(container.querySelector('[role="listbox"]')).toBeTruthy()
    expect(container.innerHTML).toContain("z-[60]")
    expect(container.innerHTML).not.toContain("z-50 origin-top-left")
  })

  it("closes the menu when Escape is pressed", () => {
    renderSwitcher()

    act(() => {
      trigger().dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(trigger().getAttribute("aria-expanded")).toBe("true")

    act(() => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      )
    })

    expect(trigger().getAttribute("aria-expanded")).toBe("false")
  })
})
