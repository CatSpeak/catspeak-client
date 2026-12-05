// @vitest-environment happy-dom
import fs from "fs"
import path from "path"
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"
import AnalyticsFilterBar from "./AnalyticsFilterBar"
import ClassDetailPage from "../../pages/ClassDetailPage"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useParams: () => ({ id: "12" }),
  useNavigate: () => vi.fn(),
  useSearchParams: () => [new URLSearchParams(""), vi.fn()],
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { courses: { classDetail: { createPost: "Tạo bài" } } }, language: "vi" }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatDate: () => "01/09/2026" }),
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ user: { accountId: 10 }, isAuthenticated: true }),
}))

vi.mock("../RoleSwitcher", () => ({
  useRoleOverride: () => ({ isTeacher: true }),
}))

vi.mock("../overview/ClassOverviewTab", () => ({
  default: () => <div data-testid="class-overview-tab" />,
}))
vi.mock("../CreatePostTypeModal", () => ({
  default: () => null,
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetClassDetailQuery: () => ({
    currentData: {
      id: 12,
      name: "HSK 2 - Tối",
      teacherId: 10,
      status: "TEACHING",
    },
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: vi.fn(),
  }),
  useUpdateClassMutation: () => [vi.fn(), { isLoading: false }],
  useDeleteClassMutation: () => [vi.fn(), { isLoading: false }],
  useGetClassCoHostQuery: () => ({ data: null }),
  useAssignClassCoHostMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateClassCoHostMutation: () => [vi.fn(), { isLoading: false }],
  useRevokeClassCoHostMutation: () => [vi.fn(), { isLoading: false }],
  useEnsureClassChatGroupMutation: () => [vi.fn(), { isLoading: false }],
}))

let root = null

afterEach(() => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  document.body.innerHTML = ""
})

describe("M3A AnalyticsFilterBar, logo-dark.svg, and Crimson CTA consistency", () => {
  it("applies dark color-scheme, disabled dark styles, compact h-10 DatePicker, and elevated Export button", () => {
    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)

    act(() => {
      root.render(
        <AnalyticsFilterBar
          filterMeta={{
            month: {
              label: "Theo tháng",
              periods: [{ value: "current", label: "Tháng này" }],
              comparisons: [{ value: "prev", label: "Kỳ trước" }],
            },
          }}
          courses={[]}
          classes={[]}
          group="month"
          setGroup={vi.fn()}
          period="custom"
          setPeriod={vi.fn()}
          compare="prev"
          setCompare={vi.fn()}
          course="__all_courses__"
          setCourse={vi.fn()}
          className="__all_classes__"
          setClassName={vi.fn()}
          customStartDate="2026-08-01"
          setCustomStartDate={vi.fn()}
          customEndDate="2026-08-31"
          setCustomEndDate={vi.fn()}
          onExport={vi.fn()}
        />,
      )
    })

    const html = container.innerHTML
    expect(html).toContain("[color-scheme:light] dark:[color-scheme:dark]")
    expect(html).toContain("dark:disabled:bg-[#141414]")
    expect(html).toContain("dark:bg-[#222222]")
    expect(html).toContain("dark:border-red-400")
    expect(html).toContain("dark:text-red-400")
    expect(html).toContain("h-10")
  })

  it("logo-dark.svg uses high-contrast SPEAK reds (>= 4.5:1 on #0F0F0F) without dark maroon or black artifact paths", () => {
    const logoDarkSvg = fs.readFileSync(
      path.resolve("src/shared/assets/icons/logo/logo-dark.svg"),
      "utf8",
    )
    expect(logoDarkSvg).toContain("#FEFEFE")
    expect(logoDarkSvg).toContain("#FF4D5E")
    expect(logoDarkSvg).not.toContain("#5C010B")
    expect(logoDarkSvg).not.toContain("#000000")
  })

  it("ClassDetailPage renders solid crimson Tạo bài + CTA with white text instead of low-contrast coral", () => {
    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)

    act(() => {
      root.render(<ClassDetailPage />)
    })

    const html = container.innerHTML
    expect(html).toContain("Tạo bài")
    expect(html).toContain("dark:bg-[#B20514] dark:hover:bg-[#990011] text-white")
    expect(html).not.toContain("dark:bg-[#FF6B6B] dark:hover:bg-[#ff5252] text-white dark:text-[#1A1A1A]")
  })
})
