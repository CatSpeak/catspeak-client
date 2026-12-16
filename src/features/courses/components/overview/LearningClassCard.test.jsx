// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it, vi } from "vitest"
import LearningClassCard from "./LearningClassCard"
import viCourses from "@/shared/i18n/locales/vi/courses"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: { courses: viCourses } }),
}))

const renderCard = (props = {}) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <LearningClassCard
        title="Lớp IELTS nền tảng"
        subtitle="IELTS Foundation"
        dateRange="01/09 - 30/09"
        scheduleDays="T2, T4"
        scheduleTime="19:00"
        progress={40}
        onEnter={vi.fn()}
        onShare={vi.fn()}
        {...props}
      />
    </MemoryRouter>,
  )

describe("overview LearningClassCard grid parity (W2-FE S1)", () => {
  it("fills the grid row and pins the actions footer", () => {
    const html = renderCard()
    expect(html).toContain("h-full")
    expect(html).toContain("justify-between")
    expect(html).toContain("mt-auto")
  })

  it("clamps the title to two lines", () => {
    expect(renderCard()).toContain("line-clamp-2")
  })

  it("renders an ARCHIVED pill when a class status is provided", () => {
    const html = renderCard({ status: "ARCHIVED" })
    expect(html).toContain(viCourses.archivedStatus)
    expect(html).not.toContain("text-emerald-")
  })

  it("gives the share control an accessible label", () => {
    const html = renderCard()
    expect(html).toContain('aria-label="Chia sẻ lớp học"')
  })
})
