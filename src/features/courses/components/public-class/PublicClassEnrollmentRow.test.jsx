// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import PublicClassEnrollmentRow from "./PublicClassEnrollmentRow"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      courses: {
        publicClass: {
          alreadyEnrolledInCourse: "Đã đăng ký khóa này",
          enrollNow: "Đăng Ký Ngay",
          processing: "Đang xử lý...",
          includedDocs: "Bao gồm toàn bộ tài liệu & chứng chỉ",
        },
        workspaceUi: { tba: "TBA" },
      },
    },
    language: "vi",
  }),
}))

const renderCta = (props = {}) => {
  const html = renderToStaticMarkup(
    <PublicClassEnrollmentRow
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

  it("locks immediately and only shows loading for enrollment that lasts at least 200 ms", () => {
    vi.useFakeTimers()
    const container = document.createElement("div")
    const root = createRoot(container)
    const setPending = (isEnrolling) => act(() => {
      root.render(
        <PublicClassEnrollmentRow
          classData={{ id: 5, tuitionFee: 1000000 }}
          isEnrolling={isEnrolling}
          onEnroll={vi.fn()}
        />,
      )
    })
    const button = () => container.querySelector("button")

    try {
      setPending(true)
      expect(button().disabled).toBe(true)
      act(() => { vi.advanceTimersByTime(199) })
      expect(button().querySelector(".animate-spin")).toBeNull()
      setPending(false)
      act(() => { vi.advanceTimersByTime(200) })
      expect(button().disabled).toBe(false)
      expect(button().querySelector(".animate-spin")).toBeNull()

      setPending(true)
      act(() => { vi.advanceTimersByTime(200) })
      expect(button().querySelector(".animate-spin")).not.toBeNull()
      expect(button().textContent).toBe("Đang xử lý")
      setPending(false)
      expect(button().querySelector(".animate-spin")).toBeNull()
    } finally {
      act(() => root.unmount())
      vi.useRealTimers()
    }
  })
})
