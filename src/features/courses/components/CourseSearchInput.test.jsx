// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import CourseSearchInput from "./CourseSearchInput"
import { translations } from "@/shared/i18n"

const mockState = {
  language: "vi",
  t: translations.vi,
}

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: mockState.language, t: mockState.t }),
}))

describe("CourseSearchInput i18n (M3B)", () => {
  it.each(["vi", "en", "ja", "zh"])(
    "uses real localized translations[%s].search aria-label",
    (lang) => {
      mockState.language = lang
      mockState.t = translations[lang]

      const html = renderToStaticMarkup(
        <CourseSearchInput value="" onChange={vi.fn()} onSearch={vi.fn()} placeholder="Tìm..." />,
      )

      expect(html).toContain(`aria-label="${translations[lang].search}"`)
      if (lang !== "en") {
        expect(html).not.toContain('aria-label="Search"')
      }
    },
  )
})
