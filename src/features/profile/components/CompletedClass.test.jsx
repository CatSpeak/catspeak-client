// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import viCourses from "@/shared/i18n/locales/vi/courses"
import viProfile from "@/shared/i18n/locales/vi/pages/profile"

const mocks = vi.hoisted(() => ({
  data: null,
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => vi.fn(),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "vi",
    t: { courses: viCourses, profile: viProfile },
  }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    formatDate: (value) => String(value || ""),
    formatScheduleDays: (days) => (Array.isArray(days) ? days.join(", ") : ""),
  }),
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetUserCompletedClassesQuery: () => ({
    data: mocks.data,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useShareStudentClassMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("./ShareCompletedClassModal", () => ({ default: () => null }))
vi.mock("./CompletedClassEvaluationModal", () => ({ default: () => null }))

import CompletedClass from "./CompletedClass"

const learningClasses = [
  {
    id: 1,
    name: "Shared English A",
    isShared: true,
    language: "English",
    teacher: { name: "Teacher One" },
    completedAtUtc: "2026-01-01T00:00:00Z",
    hasClassReview: false,
    hasTeacherReview: false,
  },
  {
    id: 2,
    name: "Private Chinese B",
    isShared: false,
    language: "Chinese",
    teacher: { name: "Teacher One" },
    completedAtUtc: "2026-02-01T00:00:00Z",
    hasClassReview: true,
    hasTeacherReview: true,
  },
]

const teachingClasses = [
  {
    id: 11,
    name: "Taught Japanese",
    courseName: "Japanese Course",
    language: "Japanese",
    level: "N3",
    startDate: "2025-01-01",
    endDate: "2025-06-01",
    totalSessions: 12,
    enrolledCount: 8,
    price: null,
  },
]

describe("CompletedClass — learning and teaching sections", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.data = {
      completedLearningClasses: learningClasses,
      completedTeachingClasses: teachingClasses,
    }
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  const render = (props) => {
    act(() => {
      root.render(<CompletedClass targetAccountId={5} {...props} />)
    })
  }

  it("renders both sections and share/review controls on the owner profile", () => {
    render({ isOwnProfile: true })

    expect(container.textContent).toContain("Lớp đã học xong")
    expect(container.textContent).toContain("Lớp đã dạy xong")
    expect(container.textContent).toContain("Shared English A")
    expect(container.textContent).toContain("Taught Japanese")
    expect(container.textContent).toContain("Hiển thị")
    expect(container.textContent).toContain("Đã ẩn")
    expect(container.textContent).toContain("Chia sẻ")
  })

  it("shows only shared learned classes to visitors and never the own-profile error", () => {
    render({ isOwnProfile: false })

    expect(container.textContent).toContain("Shared English A")
    expect(container.textContent).not.toContain("Private Chinese B")
    expect(container.textContent).toContain("Taught Japanese")
    expect(container.textContent).not.toContain(
      "Bạn chỉ có thể xem danh sách lớp học đã hoàn thành của chính mình.",
    )
    // Visitors get no owner-only share controls.
    expect(container.textContent).not.toContain("Chia sẻ")
  })

  it("hides the teaching section when there are no completed taught classes", () => {
    mocks.data = {
      completedLearningClasses: learningClasses,
      completedTeachingClasses: [],
    }
    render({ isOwnProfile: true })

    expect(container.textContent).toContain("Lớp đã học xong")
    expect(container.textContent).not.toContain("Lớp đã dạy xong")
  })
})
