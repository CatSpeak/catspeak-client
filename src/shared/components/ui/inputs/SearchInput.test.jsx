// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import SearchInput from "./SearchInput"
import { translations } from "@/shared/i18n"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: translations.vi }),
}))

describe("SearchInput accessibility", () => {
  it("keeps the native placeholder and hides the animated copy from assistive technology", () => {
    const container = document.createElement("div")
    container.innerHTML = renderToStaticMarkup(
      <SearchInput value="" onChange={vi.fn()} placeholder="Search courses" animatePlaceholder />,
    )

    expect(container.querySelector("input").placeholder).toBe("Search courses")
    expect(container.querySelector('[aria-hidden="true"].pointer-events-none').textContent)
      .toBe("Search courses")
  })

  it("shows only the typed value when the animated field has text", () => {
    const html = renderToStaticMarkup(
      <SearchInput value="Japanese" onChange={vi.fn()} placeholder="Search courses" animatePlaceholder />,
    )

    expect(html).toContain('value="Japanese"')
    expect(html).not.toContain(">Search courses<")
  })

  it.each(["vi", "en", "ja", "zh"])(
    "uses real localized translations[%s].search aria-label",
    (lang) => {
      const html = renderToStaticMarkup(
        <SearchInput
          value=""
          onChange={vi.fn()}
          onSearch={vi.fn()}
          searchLabel={translations[lang].search}
        />,
      )

      expect(html).toContain(`aria-label="${translations[lang].search}"`)
      if (lang !== "en") {
        expect(html).not.toContain('aria-label="Search"')
      }
    },
  )
})
