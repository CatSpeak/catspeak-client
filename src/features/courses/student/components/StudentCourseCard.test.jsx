// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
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

it("copies the link without opening the course", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true)
  const container = document.createElement("div")
  const root = createRoot(container)
  const course = { id: 1, title: "Speaking Starter" }
  const onViewDetails = vi.fn()
  const onCopyLink = vi.fn()
  try {
    act(() => root.render(
      <StudentCourseCard
        course={course}
        index={0}
        onViewDetails={onViewDetails}
        onCopyLink={onCopyLink}
      />,
    ))
    act(() => container.querySelector("button[title]").click())
    expect(onCopyLink).toHaveBeenCalledWith(course)
    expect(onViewDetails).not.toHaveBeenCalled()

    act(() => container.querySelector('div[role="button"]').click())
    expect(onViewDetails).toHaveBeenCalledTimes(1)
  } finally {
    act(() => root.unmount())
    vi.unstubAllGlobals()
  }
})

describe("StudentCourseCard i18n (M3B)", () => {
  it("shows the enrolled count and registration status", () => {
    mockState.language = "vi"
    mockState.t = { courses: viCourses, common: {} }
    const html = renderToStaticMarkup(
      <StudentCourseCard
        course={{ name: "Speaking Starter", studentCount: 12, remainingSlots: 1 }}
      />,
    )
    expect(html).toContain("12 đã đăng ký")
    expect(html).toContain(viCourses.openEnrollmentStatus)
    expect(html).not.toContain("Còn 1 chỗ")
  })

  it("renders neutral full and unknown availability", () => {
    mockState.language = "vi"
    mockState.t = { courses: viCourses, common: {} }
    const renderCard = (remainingSlots) => renderToStaticMarkup(
      <StudentCourseCard
        index={0}
        course={{ id: 1, name: "Speaking Starter", openClassCount: 1, remainingSlots }}
      />,
    )

    const full = renderCard(0)
    expect(full).toContain(`text-secondary">${viCourses.studentCourseDetail.classFull}</span>`)
    expect(full).not.toContain("Còn 0 chỗ")

    const unknown = renderCard(null)
    expect(unknown).toContain(viCourses.detailsNotUpdated)
    expect(unknown).not.toContain("{{slots}}")
    expect(unknown).not.toContain(viCourses.slotsAvailable)
  })

  it("renders a localized copy-link action", () => {
    mockState.language = "en"
    mockState.t = { courses: enCourses, common: {} }

    const enHtml = renderToStaticMarkup(
      <StudentCourseCard
        course={{
          id: 1,
          title: "Speaking Starter",
          remainingSlots: 1,
          language: "ENGLISH",
        }}
        onCopyLink={vi.fn()}
      />,
    )
    expect(enHtml).toContain('aria-label="Copy link"')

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
        onCopyLink={vi.fn()}
      />,
    )
    expect(viHtml).toContain('title="Sao chép liên kết"')
    expect(viHtml).toContain('aria-label="Sao chép liên kết"')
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
