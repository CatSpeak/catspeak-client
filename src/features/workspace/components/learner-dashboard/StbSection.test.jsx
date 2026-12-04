// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import StbSection from "./StbSection"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi" }),
}))

describe("StbSection empty state", () => {
  it("renders an explicit no-data message instead of 0% when the API returns null", () => {
    const html = renderToStaticMarkup(
      <StbSection stbData={null} stbPreset="today" onStbPresetChange={vi.fn()} />,
    )

    expect(html).toContain("Chưa có dữ liệu tham gia phát biểu.")
    expect(html).not.toContain("0%")
  })

  it("still renders the score when real speaking metrics exist", () => {
    const html = renderToStaticMarkup(
      <StbSection
        stbData={{
          stbScore: 62,
          statusKey: "GOOD",
          speakingTimeFormatted: "12m",
          wordsSpoken: 300,
          trend: [],
        }}
        stbPreset="today"
        onStbPresetChange={vi.fn()}
      />,
    )

    expect(html).toContain("62%")
    expect(html).not.toContain("Chưa có dữ liệu tham gia phát biểu.")
  })
})
