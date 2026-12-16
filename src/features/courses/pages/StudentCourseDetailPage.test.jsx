// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { beforeEach, describe, expect, it, vi } from "vitest"
import StudentCourseDetailPage from "./StudentCourseDetailPage"

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  error: { status: 404 },
  exploreData: undefined,
  isExploreLoading: false,
  courseTabProps: null,
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useParams: () => ({ id: "999999" }),
  useNavigate: () => mocks.navigate,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      courses: {
        studentCourseDetail: {
          retry: "Thử lại",
          backToCatalog: "Quay lại danh mục",
        },
      },
    },
    language: "vi",
  }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    formatDate: (value) => String(value),
    formatScheduleTime: (value) => String(value),
    formatScheduleDays: (value) => String(value),
  }),
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetStudentCourseDetailQuery: () => ({
    currentData: undefined,
    isLoading: false,
    isFetching: false,
    error: mocks.error,
    refetch: vi.fn(),
  }),
  useGetExploreCourseDetailQuery: () => ({
    currentData: mocks.exploreData,
    isLoading: mocks.isExploreLoading,
    isFetching: mocks.isExploreLoading,
    error: mocks.error,
    refetch: vi.fn(),
  }),
}))

vi.mock("@/store/api/social/conversationsApi", () => ({
  useCreatePrivateConversationMutation: () => [vi.fn()],
}))

vi.mock("@/store/api/exploreTeachersApi", () => ({
  useGetExploreTeacherDetailQuery: () => ({}),
}))

vi.mock("@/store/api/userApi", () => ({
  useGetUserProfileQuery: () => ({ data: null }),
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ isAuthenticated: false }),
}))

vi.mock("../components/RoleSwitcher", () => ({
  default: () => ({ isStudent: true }),
  useRoleOverride: () => ({ isStudent: true }),
}))

vi.mock("./StudentCourseDetailPageElement/CourseTab", () => ({
  default: (props) => {
    mocks.courseTabProps = props
    return null
  },
}))

const render = () => {
  const container = document.createElement("div")
  const root = createRoot(container)
  act(() => {
    root.render(<MemoryRouter><StudentCourseDetailPage /></MemoryRouter>)
  })
  return container
}

describe("ISS-73: StudentCourseDetailPage 404 handling", () => {
  beforeEach(() => {
    mocks.navigate.mockClear()
    mocks.error = { status: 404 }
    mocks.exploreData = undefined
    mocks.isExploreLoading = false
    mocks.courseTabProps = null
    window.history.replaceState({}, "", "/")
  })

  it("renders course and class card placeholders while loading", () => {
    window.history.replaceState({}, "", "/explore-courses/details/8")
    mocks.error = undefined
    mocks.isExploreLoading = true

    const container = render()

    expect(container.querySelector('[role="status"]')?.textContent).toBe("Loading course details")
    expect(container.querySelectorAll(".animate-pulse").length).toBeGreaterThan(1)
    expect(container.querySelector(".animate-spin")).toBeNull()
  })

  it("renders a not-found card with a catalog CTA for 404", () => {
    const container = render()

    expect(container.textContent).toContain(
      "Không tìm thấy thông tin khóa học",
    )

    const cta = [...container.querySelectorAll("button")].find((button) =>
      button.textContent.includes("Quay lại danh mục"),
    )
    expect(cta).toBeTruthy()

    act(() => {
      cta.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(mocks.navigate).toHaveBeenCalledWith("/explore-courses", { replace: true })
  })

  it("keeps retry and back-to-catalog actions for non-404 errors", () => {
    mocks.error = { status: 500 }
    const container = render()

    const labels = [...container.querySelectorAll("button")].map(
      (button) => button.textContent,
    )

    expect(labels).toContain("Thử lại")
    expect(labels).toContain("Quay lại danh mục")
    expect(container.textContent).not.toContain(
      "Không tìm thấy thông tin khóa học",
    )
  })

  it("separates open classes from upcoming and closed ones", () => {
    window.history.replaceState({}, "", "/explore-courses/details/8")
    mocks.error = undefined
    mocks.exploreData = {
      id: 8,
      title: "Course 8",
      teacher: { id: 2, name: "Teacher" },
      classes: [
        {
          id: 11,
          name: "Open class",
          status: "OPEN",
          capacity: 10,
          remainingSlots: 4,
        },
        {
          id: 12,
          name: "Upcoming class",
          status: "UPCOMING",
          capacity: 10,
          remainingSlots: 4,
          enrollmentStart: "2999-01-01T00:00:00.000Z",
        },
        {
          id: 13,
          name: "Closed class",
          status: "CLOSED",
          capacity: 10,
          remainingSlots: 4,
        },
      ],
    }

    const container = render()

    const tabs = mocks.courseTabProps?.courseDetailTabs || []
    expect(tabs.map(({ value }) => value)).toEqual(["open", "upcoming", "closed"])

    const openTab = tabs.find((tab) => tab.value === "open")
    expect(openTab?.label).toContain("Đang mở đăng ký")
    expect(openTab?.label).toContain("(1)")

    expect(tabs.find((tab) => tab.value === "upcoming")?.label).toContain("(1)")
    expect(tabs.find((tab) => tab.value === "closed")?.label).toContain("(1)")
    expect(mocks.courseTabProps?.activeTab).toBe("open")
    expect(mocks.courseTabProps?.displayedClasses).toEqual([mocks.exploreData.classes[0]])

    const headings = [...container.querySelectorAll("h1, h2")].map((heading) => heading.textContent)
    expect(headings).toEqual(["Course 8", "Teacher", "Lớp học"])
    const titleHeader = container.querySelector("h1").closest("header")
    const pageBackdrop = titleHeader.parentElement.querySelector(':scope > [aria-hidden="true"]')
    expect(pageBackdrop?.querySelector('img[alt=""]')).not.toBeNull()
    const teacherHeading = titleHeader.nextElementSibling?.querySelector("h2")
    expect(teacherHeading?.nextElementSibling?.textContent).toBe("Giảng viên")
    const classesHeading = teacherHeading?.closest("section")?.nextElementSibling?.querySelector("h2")
    expect(classesHeading?.classList.contains("sr-only")).toBe(true)
  })

  it("includes started classes in the closed tab and marks their CTA closed", () => {
    window.history.replaceState({}, "", "/explore-courses/details/8")
    mocks.error = undefined
    mocks.exploreData = {
      id: 8,
      title: "Course 8",
      teacher: { id: 2, name: "Teacher" },
      classes: [
        {
          id: 9,
          name: "Class 9",
          status: "OPEN",
          capacity: 15,
          remainingSlots: 12,
          hasClassStarted: true,
        },
      ],
    }

    render()

    const closedTab = mocks.courseTabProps?.courseDetailTabs?.find(
      (tab) => tab.value === "closed",
    )
    expect(closedTab?.label).toContain("(1)")
    expect(mocks.courseTabProps?.activeTab).toBe("closed")
    const btn = mocks.courseTabProps?.getClassButton(mocks.exploreData.classes[0])
    expect(btn).toMatchObject({ key: "started", disabled: true })
  })
})
