// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import TeacherInforCard from "./TeacherInforCard"

vi.mock("@/features/landing/utils/instructorUtils", () => ({
  parseLanguages: () => ["english"],
  getLanguageExperienceList: () => [{ language: "english", yearsExperience: 3 }],
}))

const scd = {
  yearsExperience: "Yrs Exp",
  rating: "Rating",
  classesCount: "{{count}} classes taught",
  profileBtn: "Profile",
  messageTeacher: "Message teacher",
}

const renderCard = (teacher) =>
  renderToStaticMarkup(
    <TeacherInforCard
      teacher={{ id: 77, name: "Jane Teacher", totalReviews: 5, rating: 4.9, ...teacher }}
      classes={[]}
      rawCourse={{ language: "english" }}
      scd={scd}
      handleContactTeacher={vi.fn()}
      navigate={vi.fn()}
    />,
  )

let mountedRoot = null

afterEach(() => {
  if (mountedRoot) {
    act(() => mountedRoot.unmount())
    mountedRoot = null
  }
  document.body.innerHTML = ""
})

const clickProfile = (pathname) => {
  window.history.replaceState({}, "", pathname)
  const navigate = vi.fn()
  const container = document.createElement("div")
  document.body.appendChild(container)
  mountedRoot = createRoot(container)
  act(() => {
    mountedRoot.render(
      <TeacherInforCard
        teacher={{ id: 77, name: "Guest Teacher", totalReviews: 5, rating: 4.9 }}
        classes={[]}
        rawCourse={{ language: "english" }}
        scd={scd}
        handleContactTeacher={vi.fn()}
        navigate={navigate}
      />,
    )
  })

  const profileButton = [...container.querySelectorAll("button")].find(
    (button) => button.textContent.includes("Profile"),
  )
  act(() => {
    profileButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
  })

  return navigate
}

describe("TASK-187: guest teacher profile navigation", () => {
  it("opens the public teacher profile outside the workspace", () => {
    const navigate = clickProfile("/explore-courses/details/8")

    expect(navigate).toHaveBeenCalledWith("/explore/teachers/77")
  })

  it("preserves the /workspace prefix inside the workspace", () => {
    const navigate = clickProfile("/workspace/explore-courses/details/8")

    expect(navigate).toHaveBeenCalledWith("/workspace/explore/teachers/77")
  })
})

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
    expect(html).toContain("bg-cath-red-700")
    expect(html).toContain("text-white")
  })

  it("omits rating and classes taught when the instructor has no values", () => {
    const html = renderCard({ rating: undefined })

    expect(html).not.toContain("5.0")
    expect(html).not.toContain("classes taught")
  })
})
