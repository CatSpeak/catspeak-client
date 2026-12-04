// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import NextSessionCard from "./NextSessionCard"
import enCourses from "@/shared/i18n/locales/en/courses"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "en", t: { courses: enCourses } }),
}))

describe("NextSessionCard (M3B Future Session Pill)", () => {
  it("renders Scheduled pill when classStatus is TEACHING and rawStartTime is in the future", () => {
    const futureStart = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
    const html = renderToStaticMarkup(
      <NextSessionCard
        title="Conversation Practice"
        time="19:00"
        date="15/09/2026"
        classStatus="TEACHING"
        rawStartTime={futureStart}
        language="ENGLISH"
        onAction={vi.fn()}
      />,
    )

    expect(html).toContain(enCourses.upcomingStatus)
    expect(html).not.toContain(enCourses.liveStatus)
  })
})
