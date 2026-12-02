// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"
import TeacherCourseCard from "./TeacherCourseCard"

const t = {
  profile: {
    teacherProfile: {
      viewDetail: "Xem chi tiết",
      enrollNow: "Đăng kí ngay",
      chooseClass: "Chọn lớp học",
      completedNotPublic:
        "Khóa học đã kết thúc và không còn hiển thị công khai.",
    },
  },
  courses: {
    student: {
      languages: { Chinese: "Tiếng Trung", English: "Tiếng Anh" },
    },
  },
}

const course = {
  courseId: 11,
  name: "IELTS Foundation",
  language: "CHINESE",
  description: "Khóa học nền tảng",
  hasEnrollableClass: true,
  enrollableClassCount: 1,
  firstEnrollableClassId: 501,
  totalUniqueStudents: 3,
  studentAvatars: [],
}

const renderCard = (props = {}) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <TeacherCourseCard course={course} t={t} isOwnProfile={false} {...props} />
    </MemoryRouter>,
  )

describe("TeacherCourseCard", () => {
  it("links directly to checkout when exactly one class is enrollable", () => {
    const html = renderCard()

    expect(html).toContain("Đăng kí ngay")
    expect(html).not.toContain("Chọn lớp học")
    expect(html).toContain("/explore-courses/class/501/checkout")
  })

  it("asks the user to choose a class when several are enrollable", () => {
    const html = renderCard({
      course: {
        ...course,
        enrollableClassCount: 2,
        firstEnrollableClassId: 601,
      },
    })

    expect(html).toContain("Chọn lớp học")
    expect(html).not.toContain("Đăng kí ngay")
    expect(html).toContain("/explore-courses/details/11")
    expect(html).not.toContain("/checkout")
  })

  it("explains why a completed owner course is disabled", () => {
    const html = renderCard({
      mode: "completed",
      isOwnProfile: true,
      course: {
        ...course,
        hasEnrollableClass: false,
        isPubliclyViewable: false,
      },
    })

    expect(html).toContain("disabled")
    expect(html).toContain("Khóa học đã kết thúc và không còn hiển thị công khai.")
  })

  it("localizes the raw course language enum", () => {
    const html = renderCard()

    expect(html).toContain("Tiếng Trung")
    expect(html).not.toContain("CHINESE")
  })

  it("flattens rich-text descriptions into plain text without glued paragraphs", () => {
    const html = renderCard({
      course: {
        ...course,
        description:
          '<p dir="ltr"><strong>Luyện nói</strong></p><p>Cơ bản &amp; nâng cao</p>',
      },
    })

    expect(html).toContain("Luyện nói Cơ bản &amp; nâng cao")
    expect(html).not.toContain("&lt;p")
    expect(html).not.toContain('dir="ltr"')
    expect(html).not.toContain("<strong>")
  })

  it("renders untrusted description HTML as inert plain text", () => {
    const html = renderCard({
      course: {
        ...course,
        description:
          '<img src=x onerror=alert(1)><script>alert(1)</script><p>Safe text</p>',
      },
    })

    expect(html).toContain("Safe text")
    expect(html).not.toContain("alert(1)")
    expect(html).not.toContain("<img")
    expect(html).not.toContain("<script")
    expect(html).not.toContain("onerror")
  })
})
