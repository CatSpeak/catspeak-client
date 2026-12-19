// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { translations } from "@/shared/i18n"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mediaState = vi.hoisted(() => ({ isMobile: false }))
const mediaQuery = vi.hoisted(() => vi.fn())
const navigate = vi.hoisted(() => vi.fn())
const langState = vi.hoisted(() => ({ language: "vi", t: null }))

vi.mock("@/shared/hooks/useMediaQuery", () => ({
  useMediaQuery: (query) => {
    mediaQuery(query)
    return mediaState.isMobile
  },
}))

vi.mock("@/shared/hooks/useScrollLock", () => ({
  default: vi.fn(),
}))

vi.mock("@/shared/hooks/useClickOutside", () => ({
  default: vi.fn(),
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => navigate,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: langState.t,
    language: langState.language,
    setLanguage: vi.fn(),
  }),
}))

vi.mock("@/shared/context/ThemeContext", () => ({
  useTheme: () => ({ theme: "light", setTheme: vi.fn() }),
}))

import GuestSettingsDropdown from "./GuestSettingsDropdown"

const render = () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(<GuestSettingsDropdown />)
  })
  return container
}

const clickSettingsButton = (dict = langState.t) => {
  const button = document.querySelector(`button[aria-label="${dict.header.settings}"]`)
  act(() => {
    button.dispatchEvent(new MouseEvent("click", { bubbles: true }))
  })
}

describe("ISS-42: GuestSettingsDropdown sm breakpoint (640px) & i18n", () => {
  beforeEach(() => {
    mediaState.isMobile = false
    langState.language = "vi"
    langState.t = translations.vi
    mediaQuery.mockClear()
    navigate.mockClear()
  })

  afterEach(() => {
    document.body.innerHTML = ""
  })

  it("uses the (max-width: 639px) media query", () => {
    render()

    expect(mediaQuery).toHaveBeenCalledWith("(max-width: 639px)")
  })

  it("renders the full-screen sheet with a mobile title bar below 640px", () => {
    mediaState.isMobile = true
    render()

    clickSettingsButton()

    expect(document.body.innerHTML).toContain("flex sm:hidden")
    expect(document.body.innerHTML).not.toContain("w-[280px]")
    expect(document.body.textContent).toContain(translations.vi.header.settings)
  })

  it("renders the 280px desktop popover without the mobile title bar at 640px+", () => {
    mediaState.isMobile = false
    render()

    clickSettingsButton()

    expect(document.body.innerHTML).toContain("w-[280px]")
    expect(document.body.innerHTML).not.toContain("flex sm:hidden")
  })

  it("shows the back header inside submenus on desktop only", () => {
    mediaState.isMobile = false
    render()
    clickSettingsButton()

    const themeTrigger = [...document.querySelectorAll("button")].find(
      (button) => button.getAttribute("title") === translations.vi.nav.themeTitle,
    )
    act(() => {
      themeTrigger.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const hasBackHeader = [...document.querySelectorAll("div")].some((div) =>
      typeof div.className === "string"
        ? div.className.includes("hidden sm:block")
        : false,
    )
    expect(hasBackHeader).toBe(true)
    expect(document.body.textContent).toContain(translations.vi.nav.themeTitle)
  })

  it.each(["vi", "en", "ja", "zh"])(
    "localizes mobile close/back title using real translations[%s]",
    (lang) => {
      mediaState.isMobile = true
      langState.language = lang
      langState.t = translations[lang]

      render()
      clickSettingsButton(translations[lang])

      const mobileHeaderBtn = document.body.querySelector(".sm\\:hidden button")
      expect(mobileHeaderBtn).toBeTruthy()
      expect(mobileHeaderBtn.getAttribute("title")).toBe(translations[lang].close)
      if (lang !== "en") {
        expect(mobileHeaderBtn.getAttribute("title")).not.toBe("Close")
      }

      const themeTrigger = [...document.body.querySelectorAll("span, button")].find(
        (el) =>
          el.getAttribute("title") === translations[lang].nav.themeTitle ||
          el.textContent?.trim() === translations[lang].nav.themeTitle,
      )
      expect(themeTrigger).toBeTruthy()
      act(() => {
        themeTrigger.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      })

      const mobileBackBtn = document.body.querySelector(".sm\\:hidden button")
      expect(mobileBackBtn).toBeTruthy()
      expect(mobileBackBtn.getAttribute("title")).toBe(translations[lang].back)
      if (lang !== "en") {
        expect(mobileBackBtn.getAttribute("title")).not.toBe("Back")
      }
    },
  )
})
