// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import TeacherInforCard from "./TeacherInforCard"

vi.mock("@/features/landing/utils/instructorUtils", () => ({
  parseLanguages: () => ["english"],
  getLanguageExperienceList: () => [{ language: "english", yearsExperience: 3 }],
}))

const scd = {
  yearsExperience: "Yrs Exp",
  rating: "Rating",
  classesCount: "Classes taught",
  profileBtn: "Profile",
  messageTeacher: "Message teacher",
}

const renderCard = (teacher) =>
  renderToStaticMarkup(
    <TeacherInforCard
      teacher={{ name: "Jane Teacher", totalReviews: 5, rating: 4.9, ...teacher }}
      classes={[]}
      rawCourse={{ language: "english" }}
      scd={scd}
      handleContactTeacher={vi.fn()}
      navigate={vi.fn()}
    />,
  )

describe("TeacherInforCard i18n and PII", () => {
  it("renders the localized experience label", () => {
    const html = renderCard({})

    expect(html).toContain("3")
    expect(html).toContain("Yrs Exp")
  })

  it("never exposes teacher email addresses or a fake fallback email", () => {
    const html = renderCard({ email: "secret@example.com" })

    expect(html).not.toContain("secret@example.com")
    expect(html).not.toContain("teacher@catspeak.com")
  })

  it("shows the teacher title when there is no introduction", () => {
    const html = renderCard({ title: "English teacher" })

    expect(html).toContain("English teacher")
  })

  it("uses a solid brand profile CTA instead of the low-contrast pink gradient", () => {
    const html = renderCard({})

    expect(html).not.toContain("linear-gradient(129deg,#DD2E41")
    expect(html).toContain("bg-[#990011]")
    expect(html).toContain("text-white")
  })
})
