// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import WorkspaceDashboardPage from "./WorkspaceDashboardPage"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  searchParams: new URLSearchParams(),
  setSearchParams: vi.fn(),
  queryResult: {
    data: {},
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  },
  filterBarProps: null,
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => vi.fn(),
  useSearchParams: () => [
    mocks.searchParams,
    (updater, options) => {
      const next =
        typeof updater === "function"
          ? updater(new URLSearchParams(mocks.searchParams))
          : new URLSearchParams(updater)
      mocks.searchParams = next
      mocks.setSearchParams(next.toString(), options)
    },
  ],
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {}, language: "vi" }),
}))

vi.mock("@/shared/components/ui/navigation/Breadcrumb", () => ({
  default: () => null,
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetDashboardQuery: () => mocks.queryResult,
  useExportDashboardMutation: () => [vi.fn(), { isLoading: false }],
  useGetAllCoursesQuery: () => ({ data: { data: [] } }),
  useGetAllClassesQuery: () => ({ data: { data: [] } }),
}))

vi.mock("./analytics/DashboardFilterBar", () => ({
  default: (props) => {
    mocks.filterBarProps = props
    return (
      <div>
        <button
          type="button"
          onClick={() => props.updateFilters({ p: "all", c: "none" })}
        >
          select-all-time
        </button>
        <button
          type="button"
          onClick={() => props.updateFilters({ course: "9", class: "all" })}
        >
          select-course-9
        </button>
      </div>
    )
  },
}))
vi.mock("./analytics/AnalyticsKpiCard", () => ({ default: () => null }))
vi.mock("./analytics/AnalyticsKpiGrid", () => ({ default: () => null }))
vi.mock("./analytics/AnalyticsLineChart", () => ({ default: () => null }))
vi.mock("./analytics/AnalyticsBarChart", () => ({ default: () => null }))
vi.mock("./analytics/HotClassRanking", () => ({ default: () => null }))

let root = null

const mount = () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(<WorkspaceDashboardPage />)
  })
  return container
}

beforeEach(() => {
  mocks.searchParams = new URLSearchParams()
  mocks.setSearchParams.mockClear()
  mocks.filterBarProps = null
  mocks.queryResult = {
    data: {},
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }
})

afterEach(() => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  document.body.innerHTML = ""
})

describe("ISS-33 / BUG-12: WorkspaceDashboardPage loading, error, empty states & atomic filters", () => {
  it("stacks the three course/class mini stats on mobile without hardcoded fake metrics", () => {
    const html = renderToStaticMarkup(<WorkspaceDashboardPage />)

    expect(html).toContain("grid grid-cols-1 sm:grid-cols-3 gap-2")
    expect(html).not.toContain("grid grid-cols-3 gap-1.5")
    expect(html).toContain("Lớp đang mở")
    expect(html).toContain("Lấp đầy TB")
    expect(html).toContain("Hoàn thành TB")
    expect(html).not.toContain("127.5")
    expect(html).not.toContain("Giao tiếp 1-1 - Anh Minh")
    expect(html).not.toContain("AC-T2-4-6 Buổi tối")
    expect(html).not.toContain("IELTS-T3-5-7")
    expect(html).toContain("Chưa có dữ liệu lớp học trong kỳ này.")
  })

  it("renders animate-pulse skeletons while initial loading and never flashes fake numbers", () => {
    mocks.queryResult = {
      data: undefined,
      isLoading: true,
      isFetching: true,
      isError: false,
      refetch: vi.fn(),
    }

    const html = renderToStaticMarkup(<WorkspaceDashboardPage />)

    expect(html).toContain("animate-pulse")
    expect(html).not.toContain("127.5")
    expect(html).not.toContain("82%")
    expect(html).not.toContain("76%")
    expect(html).not.toContain("Giao tiếp 1-1 - Anh Minh")
  })

  it("renders an alert with a Retry button when loading fails", () => {
    const refetch = vi.fn()
    mocks.queryResult = {
      data: undefined,
      isLoading: false,
      isFetching: false,
      isError: true,
      refetch,
    }

    const container = mount()
    const alert = container.querySelector('[role="alert"]')
    expect(alert).toBeTruthy()
    const retryBtn = alert.querySelector("button")
    expect(retryBtn).toBeTruthy()

    act(() => {
      retryBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it("updates p=all and c=none atomically without overwriting p=all", () => {
    const container = mount()

    const allTimeBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent.trim() === "select-all-time",
    )
    act(() => {
      allTimeBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(mocks.searchParams.get("p")).toBe("all")
    expect(mocks.searchParams.get("c")).toBe("none")

    const courseBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent.trim() === "select-course-9",
    )
    act(() => {
      courseBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(mocks.searchParams.get("p")).toBe("all")
    expect(mocks.searchParams.get("course")).toBe("9")
    expect(mocks.searchParams.get("class")).toBe("all")
  })

  it("surfaces a role='alert' error banner with Retry button even when cached data exists from a previous filter", () => {
    const refetch = vi.fn()
    mocks.queryResult = {
      data: {
        kpis: [{ key: "totalStudents", value: 12, growth: 10 }],
      },
      isLoading: false,
      isFetching: false,
      isError: true,
      refetch,
    }

    const container = mount()
    const alert = container.querySelector('[role="alert"]')
    expect(alert).toBeTruthy()
    expect(alert.textContent).toContain("Không thể tải dữ liệu bảng điều khiển")

    const retryBtn = alert.querySelector("button")
    expect(retryBtn).toBeTruthy()
    act(() => {
      retryBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(refetch).toHaveBeenCalledTimes(1)
  })
})
