// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import AllClassesPage from "./AllClassesPage"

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
        allClasses: {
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
  useTimezone: () => ({
    formatDate: (v) => String(v || ""),
    formatScheduleTime: (v) => String(v || ""),
    formatScheduleDays: () => "T2",
  }),
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetAllClassesQuery: (params) => {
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
vi.mock("../components/ClassTable", () => ({ default: () => null }))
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
    root.render(<AllClassesPage />)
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

describe("BUG-07: AllClassesPage status tabs & API params", () => {
  it("renders upcoming tab and sends OPEN_FOR_ENROLLMENT / UPCOMING", () => {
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

    mocks.searchParams = new URLSearchParams("tab=upcoming")
    mount()
    expect(mocks.queryCalls.at(-1).status).toBe("UPCOMING")
  })
})
