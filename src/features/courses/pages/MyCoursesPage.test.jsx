// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import MyCoursesPage from "./MyCoursesPage"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  searchParams: new URLSearchParams(),
  setSearchParams: vi.fn(),
  courseCalls: [],
  classCalls: [],
  coursesData: { data: [] },
  classesData: { data: [] },
  selectFilterProps: null,
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => vi.fn(),
  useSearchParams: () => [mocks.searchParams, mocks.setSearchParams],
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      courses: {
        teachingStatus: "Đang dạy",
        openEnrollmentStatus: "Mở đăng ký",
        upcomingStatus: "Sắp diễn ra",
        notStartedStatus: "Chưa bắt đầu",
        archivedStatus: "Đã lưu trữ",
        myCourses: { statusAll: "Tất cả trạng thái" },
      },
    },
  }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    formatDate: (v) => String(v || ""),
    formatScheduleTime: (t) => String(t || ""),
    formatScheduleDays: () => "T2",
  }),
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetAllCoursesQuery: (params, opts) => {
    if (!opts?.skip) mocks.courseCalls.push(params)
    return {
      currentData: mocks.coursesData,
      isLoading: false,
      isFetching: false,
      error: null,
      refetch: vi.fn(),
    }
  },
  useGetAllClassesQuery: (params, opts) => {
    if (!opts?.skip) mocks.classCalls.push(params)
    return {
      currentData: mocks.classesData,
      isLoading: false,
      isFetching: false,
      error: null,
      refetch: vi.fn(),
    }
  },
  useDeleteClassMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("../hooks/useDeleteCourse", () => ({
  useDeleteCourse: () => ({
    isOpen: false,
    isDeleting: false,
    setTargetId: vi.fn(),
    handleConfirm: vi.fn(),
    handleCancel: vi.fn(),
  }),
}))

vi.mock("@/shared/components/ui/indicators", () => ({
  LoadingSpinner: () => null,
}))
vi.mock("@/shared/components/ui/ConfirmationModal", () => ({ default: () => null }))
vi.mock("@/shared/components/ui/navigation", () => ({
  Breadcrumb: () => null,
  Tabs: () => null,
}))
vi.mock("../components/CourseManagementCard", () => ({
  default: ({ item }) => <div data-testid="course-card">{item.title}</div>,
}))
vi.mock("../components/CourseSelectFilter", () => ({
  default: (props) => {
    mocks.selectFilterProps = props
    return null
  },
}))
vi.mock("../components/EmptyCoursesState", () => ({
  default: ({ title }) => <div data-testid="empty-state">{title}</div>,
}))
vi.mock("../components/shared/ViewModeToggle", () => ({ default: () => null }))
vi.mock("../components/overview/UpcomingClassesSection", () => ({ default: () => null }))
vi.mock("../components/assignments/TeachingTasksSection", () => ({ default: () => null }))

let root = null

const mount = () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(<MyCoursesPage />)
  })
  return container
}

beforeEach(() => {
  mocks.searchParams = new URLSearchParams()
  mocks.setSearchParams.mockClear()
  mocks.courseCalls = []
  mocks.classCalls = []
  mocks.coursesData = { data: [] }
  mocks.classesData = { data: [] }
  mocks.selectFilterProps = null
})

afterEach(() => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  document.body.innerHTML = ""
})

describe("BUG-07: MyCoursesPage status filters", () => {
  it("includes upcoming option and maps open -> OPEN_FOR_ENROLLMENT without dropping open courses", () => {
    mocks.searchParams = new URLSearchParams("status=open")
    mocks.coursesData = {
      data: [{ id: 7, name: "HSK 1 Open", status: "OPEN_FOR_ENROLLMENT" }],
    }

    const container = mount()

    expect(mocks.courseCalls.at(-1).status).toBe("OPEN_FOR_ENROLLMENT")
    expect(mocks.selectFilterProps.options.map((o) => o.value)).toEqual([
      "all",
      "teaching",
      "open",
      "upcoming",
      "not_started",
      "archived",
    ])
    expect(container.querySelector('[data-testid="course-card"]')?.textContent).toBe(
      "HSK 1 Open",
    )
    expect(container.querySelector('[data-testid="empty-state"]')).toBeNull()
  })

  it("sends UPCOMING when status=upcoming on classes tab", () => {
    mocks.searchParams = new URLSearchParams("tab=classes&status=upcoming")
    mocks.classesData = {
      data: [{ id: 12, name: "Upcoming Class", status: "UPCOMING" }],
    }

    const container = mount()

    expect(mocks.classCalls.at(-1).status).toBe("UPCOMING")
    expect(container.querySelector('[data-testid="course-card"]')?.textContent).toBe(
      "Upcoming Class",
    )
  })
})
