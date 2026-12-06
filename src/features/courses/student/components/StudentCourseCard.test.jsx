// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import StudentCourseCard from "./StudentCourseCard"
import enCourses from "@/shared/i18n/locales/en/courses"
import viCourses from "@/shared/i18n/locales/vi/courses"

const mockState = {
  language: "en",
  t: { courses: enCourses, common: {} },
}

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: mockState.language, t: mockState.t }),
}))

describe("StudentCourseCard i18n (M3B)", () => {
  it("renders singular '1 slot remaining' vs plural '2 slots remaining' in en and localized 'Chia sẻ khóa học' in vi", () => {
    mockState.language = "en"
    mockState.t = { courses: enCourses, common: {} }

    const singularHtml = renderToStaticMarkup(
      <StudentCourseCard
        course={{
          id: 1,
          title: "Speaking Starter",
          remainingSlots: 1,
          language: "ENGLISH",
        }}
        onShare={vi.fn()}
      />,
    )
    expect(singularHtml).toContain("1 slot remaining")
    expect(singularHtml).not.toContain("1 slots remaining")

    const pluralHtml = renderToStaticMarkup(
      <StudentCourseCard
        course={{
          id: 2,
          title: "Speaking Plus",
          remainingSlots: 2,
          language: "ENGLISH",
        }}
        onShare={vi.fn()}
      />,
    )
    expect(pluralHtml).toContain("2 slots remaining")

    mockState.language = "vi"
    mockState.t = { courses: viCourses, common: {} }

    const viHtml = renderToStaticMarkup(
      <StudentCourseCard
        course={{
          id: 3,
          title: "Khóa giao tiếp",
          remainingSlots: 3,
          language: "ENGLISH",
        }}
        onShare={vi.fn()}
      />,
    )
    expect(viHtml).toContain('title="Chia sẻ khóa học"')
    expect(viHtml).not.toContain('title="Share"')
  })

  it("S4-BUG-06: hides the student count for a course with no open classes", () => {
    mockState.language = "vi"
    mockState.t = { courses: viCourses, common: {} }

    const html = renderToStaticMarkup(
      <StudentCourseCard
        course={{
          id: 8,
          type: "Course",
          name: "Ongoing course",
          openClassCount: 0,
          studentCount: 0,
          remainingSlots: 0,
          language: "ENGLISH",
        }}
      />,
    )

    expect(html).not.toContain("0 học viên")
    expect(html).toContain("Đã đóng đăng ký")
  })
})

describe("W2-FE S2/S8: closed enrollment is never emerald", () => {
  it("renders 'Đã đóng đăng ký' in the neutral tone and keeps the card full-height", () => {
    mockState.language = "vi"
    mockState.t = { courses: viCourses, common: {} }

    const html = renderToStaticMarkup(
      <StudentCourseCard
        course={{
          id: 21,
          type: "Course",
          name: "Closed course",
          openClassCount: 0,
          remainingSlots: 0,
          language: "ENGLISH",
        }}
      />,
    )

    expect(html).toContain("Đã đóng đăng ký")
    expect(html).not.toContain("text-emerald-600")
    expect(html).toContain("h-full")
    expect(html).toContain('role="button"')
  })
})

describe("TASK-194: zero-class offerings", () => {
  it("renders the localized 'no classes yet / coming soon' badge for a 0-class course", () => {
    mockState.language = "vi"
    mockState.t = { courses: viCourses, common: {} }

    const html = renderToStaticMarkup(
      <StudentCourseCard
        course={{ id: 31, name: "Course without classes", classes: [], classCount: 0 }}
      />,
    )

    expect(html).toContain(viCourses.student.noClassesBadge)
    expect(html).not.toContain("0 lớp")
  })

  it("does not render the badge when the course already has classes", () => {
    mockState.language = "vi"
    mockState.t = { courses: viCourses, common: {} }

    const html = renderToStaticMarkup(
      <StudentCourseCard
        course={{ id: 32, name: "Course with classes", classes: [{ id: 9 }], classCount: 1 }}
      />,
    )

    expect(html).not.toContain(viCourses.student.noClassesBadge)
  })
})
