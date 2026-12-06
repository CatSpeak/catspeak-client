// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import PublicClassSidebarCTA from "./PublicClassSidebarCTA"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      courses: {
        publicClass: {
          alreadyEnrolledInCourse: "Đã đăng ký khóa này",
          enrollNow: "Đăng Ký Ngay",
          includedDocs: "Bao gồm toàn bộ tài liệu & chứng chỉ",
          classIncludes: "Lớp học bao gồm:",
        },
        workspaceUi: { tba: "TBA" },
      },
    },
    language: "vi",
  }),
}))

const renderCta = (props = {}) => {
  const html = renderToStaticMarkup(
    <PublicClassSidebarCTA
      classData={{ id: 5, title: "Class Five", tuitionFee: 1000000 }}
      isEnrolled={false}
      isUpcoming={false}
      onEnroll={vi.fn()}
      {...props}
    />,
  )
  const container = document.createElement("div")
  container.innerHTML = html
  return container
}

describe("TASK-187: BR-L03 enrolledInCourse guard", () => {
  it("disables registration and shows the localized already-enrolled label", () => {
    const container = renderCta({ enrolledInCourse: true })

    expect(container.textContent).toContain("Đã đăng ký khóa này")
    expect(container.textContent).not.toContain("Đăng Ký Ngay")
    const button = [...container.querySelectorAll("button")].find((el) =>
      el.textContent.includes("Đã đăng ký khóa này"),
    )
    expect(button.disabled).toBe(true)
  })

  it("keeps the registration CTA when the course is not enrolled", () => {
    const container = renderCta({ enrolledInCourse: false })

    expect(container.textContent).toContain("Đăng Ký Ngay")
    expect(container.textContent).not.toContain("Đã đăng ký khóa này")
  })
})
