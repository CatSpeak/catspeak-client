// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import AllCoursesPage from "./AllCoursesPage"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  searchParams: new URLSearchParams(),
  queryCalls: [],
  tabsProps: null,
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => vi.fn(),
  useSearchParams: () => [mocks.searchParams, vi.fn()],
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      courses: {
        upcomingStatus: "Sắp diễn ra",
        allCourses: {
          tabAll: "Tất cả",
          tabTeaching: "Đang dạy",
          tabOpen: "Mở đăng ký",
          tabUpcoming: "Sắp diễn ra",
          tabNotStarted: "Chưa bắt đầu",
          tabArchived: "Đã lưu trữ",
        },
      },
    },
  }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatDate: (v) => String(v || "") }),
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetAllCoursesQuery: (params) => {
    mocks.queryCalls.push(params)
    return {
      currentData: { data: [], pagination: { page: 1, pageSize: 5, totalPages: 1 } },
      isLoading: false,
      isFetching: false,
      error: null,
      refetch: vi.fn(),
    }
  },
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
vi.mock("../hooks/usePaginatedSearch", () => ({
  usePaginatedSearch: () => ({
    currentPage: 1,
    debouncedSearchQuery: "",
    searchQuery: "",
    setCurrentPage: vi.fn(),
    setSearchQuery: vi.fn(),
  }),
}))

vi.mock("@/shared/components/ui/indicators", () => ({ LoadingSpinner: () => null }))
vi.mock("@/shared/components/ui/ConfirmationModal", () => ({ default: () => null }))
vi.mock("../components/CourseTable", () => ({ default: () => null }))
vi.mock("../components/CourseTablePageHeader", () => ({ default: () => null }))
vi.mock("@/shared/components/ui/navigation", () => ({
  Breadcrumb: () => null,
  Pagination: () => null,
  Tabs: (props) => {
    mocks.tabsProps = props
    return null
  },
}))

let root = null
const mount = () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(<AllCoursesPage />)
  })
}

beforeEach(() => {
  mocks.searchParams = new URLSearchParams()
  mocks.queryCalls = []
  mocks.tabsProps = null
})

afterEach(() => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  document.body.innerHTML = ""
})

describe("BUG-07: AllCoursesPage status tabs & API params", () => {
  it("renders upcoming tab and maps tab=open to OPEN_FOR_ENROLLMENT", () => {
    mocks.searchParams = new URLSearchParams("tab=open")
    mount()

    expect(mocks.tabsProps.tabs.map((t) => t.value)).toEqual([
      "all",
      "teaching",
      "open",
      "upcoming",
      "not_started",
      "archived",
    ])
    expect(mocks.queryCalls.at(-1).status).toBe("OPEN_FOR_ENROLLMENT")
  })

  it("maps tab=upcoming to UPCOMING and tab=all to empty string", () => {
    mocks.searchParams = new URLSearchParams("tab=upcoming")
    mount()
    expect(mocks.queryCalls.at(-1).status).toBe("UPCOMING")

    mocks.searchParams = new URLSearchParams("tab=all")
    mount()
    expect(mocks.queryCalls.at(-1).status).toBe("")
  })

  it("shows a mobile-only scroll affordance on the status tab bar", () => {
    mount()

    const hint = document.querySelector(
      '[aria-hidden="true"].bg-gradient-to-l.md\\:hidden',
    )
    expect(hint).toBeTruthy()
    expect(hint.className).toContain("bg-gradient-to-l")
    expect(hint.className).toContain("from-white")
    expect(hint.className).toContain("dark:from-[#0F0F0F]")
    expect(hint.className).toContain("md:hidden")
    const chevronChip = hint.querySelector("span")
    expect(chevronChip).toBeTruthy()
    expect(chevronChip.className).toContain("text-[#990011]")
    expect(chevronChip.className).toContain("dark:text-[#FF6B6B]")
    expect(hint.querySelector("svg")).toBeTruthy()
  })
})
