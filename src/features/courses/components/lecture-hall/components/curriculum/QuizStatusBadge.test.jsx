// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import QuizStatusBadge from "./QuizStatusBadge"
import viCourses from "@/shared/i18n/locales/vi/courses"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: { courses: viCourses } }),
}))

describe("QuizStatusBadge (M3B Expired Precedence & Valid Tailwind Token)", () => {
  it("renders Expired badge when status is Closed even if openTime is in the future and omits text-red-655", () => {
    const futureOpen = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString()
    const html = renderToStaticMarkup(
      <QuizStatusBadge
        quiz={{
          id: 1,
          status: "Closed",
          openTime: futureOpen,
        }}
        isCompleted={false}
      />,
    )

    expect(html).toContain(viCourses.grading?.badgeExpired || "HẾT HẠN")
    expect(html).not.toContain("text-red-655")
  })
})

describe("W2-FE S2: quiz badge tones are distinct", () => {
  const render = (quiz, props = {}) =>
    renderToStaticMarkup(<QuizStatusBadge quiz={quiz} isCompleted={false} {...props} />)

  it("renders not-started as a neutral badge (not danger red)", () => {
    const html = render({ id: 2 })
    expect(html).toContain(viCourses.grading?.quizStatusToDo || "Chưa làm")
    expect(html).toContain("text-gray-700")
    expect(html).not.toContain("text-rose-700")
  })

  it("renders an upcoming quiz in the sky tone", () => {
    const futureOpen = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString()
    const html = render({ id: 3, openTime: futureOpen })
    expect(html).toContain(viCourses.grading?.badgeUpcomingOpen || "Sắp mở")
    expect(html).toContain("text-sky-700")
  })

  it("separates submitted, passed and failed results", () => {
    expect(render({ id: 4, studentSubmission: { status: "submitted" } })).toContain(
      viCourses.grading?.quizStatusSubmitted || "Đã nộp",
    )
    expect(render({ id: 5, studentSubmission: { status: "passed" } })).toContain("Đạt")
    expect(render({ id: 6, studentSubmission: { status: "failed" } })).toContain("Không đạt")
  })
})

describe("W2-FE S2: quiz badge tones are distinct", () => {
  const renderBadge = (quiz) =>
    renderToStaticMarkup(<QuizStatusBadge quiz={quiz} isCompleted={false} />)

  it("renders a not-started quiz as neutral instead of danger red", () => {
    const html = renderBadge({ id: 2 })
    expect(html).toContain(viCourses.grading.quizStatusToDo)
    expect(html).toContain("text-gray-700")
    expect(html).not.toContain("text-red-700")
    expect(html).not.toContain("text-rose-700")
  })

  it("renders a submitted quiz in the blue tone", () => {
    const html = renderBadge({ id: 3, studentSubmission: { status: "submitted" } })
    expect(html).toContain(viCourses.grading.quizStatusSubmitted)
    expect(html).toContain("text-blue-700")
  })

  it("separates passed and failed results", () => {
    const passed = renderBadge({ id: 4, studentSubmission: { status: "passed" } })
    const failed = renderBadge({ id: 5, studentSubmission: { status: "failed" } })
    expect(passed).toContain("Đạt")
    expect(passed).toContain("text-emerald-800")
    expect(failed).toContain("Không đạt")
    expect(failed).toContain("text-rose-700")
  })
})
