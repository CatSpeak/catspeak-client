// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it, vi } from "vitest"
import PublicClassInstructor from "../../components/public-class/PublicClassInstructor"

vi.mock("@/store/api/exploreTeachersApi", () => ({
  useGetExploreTeacherDetailQuery: () => ({ currentData: { isVerified: true } }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "en",
    t: {
      courses: {
        publicClass: { teachingExperienceDuration: "{{years}} years of experience" },
        studentCourseDetail: { messageTeacher: "Message", classesCount: "{{count}} classes taught" },
      },
    },
  }),
}))

const renderCard = (teacher = {}, path = "/explore-courses/details/8") =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <PublicClassInstructor
        teacher={{
          id: 77,
          name: "Jane Teacher",
          teachLanguages: [{ language: "English", yearsExperience: 3 }],
          ...teacher,
        }}
        onContact={vi.fn()}
      />
    </MemoryRouter>,
  )

describe("Shared course and class instructor", () => {
  it("links the instructor name to the public profile and shows a message button", () => {
    const html = renderCard()
    expect(html).toMatch(/href="\/explore\/teachers\/77"[^>]*>Jane Teacher<\/a>/)
    expect(html).toContain("Message")
  })

  it("preserves the workspace prefix when linking to the instructor profile", () => {
    expect(renderCard({}, "/workspace/explore-courses/details/8")).toContain('href="/workspace/explore/teachers/77"')
  })

  it("spells out the localized experience label", () => {
    expect(renderCard()).toContain("3 years of experience")
  })

  it("uses the teacher profile verification flag when class data omits it", () => {
    expect(renderCard()).toContain("Giảng viên đã xác minh")
    expect(renderCard({ isVerified: false })).not.toContain("Giảng viên đã xác minh")
  })

  it("keeps the teacher title visible without a bio and does not expose their email", () => {
    const html = renderCard({ title: "English teacher", email: "secret@example.com" })
    expect(html).toContain("English teacher")
    expect(html).not.toContain("secret@example.com")
  })

  it("omits rating and classes taught when the instructor has no values", () => {
    const html = renderCard()
    expect(html).not.toContain("5.0")
    expect(html).not.toContain("classes taught")
  })
})
