import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import ThemeToggle from "./ThemeToggle"

vi.mock("@/shared/context/ThemeContext", () => ({
  useTheme: () => ({ theme: "light", setTheme: vi.fn(), toggleTheme: vi.fn() }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "vi",
    t: { nav: { themeTitle: "Giao diện" } },
  }),
}))

vi.mock("@/shared/hooks/useClickOutside", () => ({
  default: () => {},
}))

describe("ThemeToggle localized label", () => {
  it("uses t.nav.themeTitle instead of a hard-coded Vietnamese label", () => {
    const html = renderToStaticMarkup(<ThemeToggle />)

    expect(html).toContain("Giao diện: Sáng")
  })
})
