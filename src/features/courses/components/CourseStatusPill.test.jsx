// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import CourseStatusPill from "./CourseStatusPill"
import viCourses from "@/shared/i18n/locales/vi/courses"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: { courses: viCourses } }),
}))

describe("CourseStatusPill (Wave 2 S2 unified status map)", () => {
  it("keeps the shipped dark emerald treatment for TEACHING", () => {
    const html = renderToStaticMarkup(<CourseStatusPill status="TEACHING" />)
    expect(html).toContain("dark:bg-emerald-950/85")
    expect(html).toContain("dark:text-emerald-400")
    expect(html).toContain(viCourses.teachingStatus)
  })

  it("labels FINISHED instead of falling back to 'Không xác định'", () => {
    const html = renderToStaticMarkup(<CourseStatusPill status="FINISHED" />)
    expect(html).toContain("Đã kết thúc")
    expect(html).not.toContain(viCourses.statusUnknown)
  })

  it("renders ARCHIVED neutral, never emerald", () => {
    const html = renderToStaticMarkup(<CourseStatusPill status="ARCHIVED" />)
    expect(html).toContain(viCourses.archivedStatus)
    expect(html).not.toContain("emerald")
    expect(html).toContain("bg-gray-100")
  })

  it("renders OPEN in the info tone", () => {
    const html = renderToStaticMarkup(<CourseStatusPill status="OPEN" />)
    expect(html).toContain(viCourses.openEnrollmentStatus)
    expect(html).toContain("text-blue-700")
  })
})
