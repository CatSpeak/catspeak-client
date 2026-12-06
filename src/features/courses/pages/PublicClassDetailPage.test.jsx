// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import PublicClassDetailPage from "./PublicClassDetailPage"

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  refetch: vi.fn(),
  classData: null,
  error: null,
  pathname: "/explore-courses/class/5",
  heroProps: null,
  sidebarProps: null,
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useParams: () => ({ id: "5" }),
  useNavigate: () => mocks.navigate,
  useLocation: () => ({ pathname: mocks.pathname }),
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ isAuthenticated: false }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      nav: { exploreCourses: "Khám phá khóa học" },
      courses: {
        home: "Trang chủ",
        publicClass: {
          notFoundTitle: "Không tìm thấy thông tin lớp học",
          exploreOtherBtn: "Khám Phá Các Lớp Học Khác",
          loadErrorTitle: "Không thể tải thông tin lớp học",
          loadErrorDesc: "Đã xảy ra lỗi khi tải dữ liệu. Vui lòng thử lại.",
          retry: "Thử lại",
          backToCatalog: "Quay lại danh mục",
        },
      },
    },
    language: "vi",
  }),
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetExploreClassDetailQuery: () => ({
    currentData: mocks.classData,
    isLoading: false,
    error: mocks.error,
    refetch: mocks.refetch,
  }),
}))

vi.mock("../components/public-class/PublicClassHero", () => ({
  default: (props) => {
    mocks.heroProps = props
    return <div data-testid="hero" />
  },
}))
vi.mock("../components/public-class/PublicClassSidebarCTA", () => ({
  default: (props) => {
    mocks.sidebarProps = props
    return <div data-testid="sidebar-cta" />
  },
}))
vi.mock("../components/public-class/PublicClassInstructor", () => ({
  default: () => null,
}))
vi.mock("../components/public-class/PublicClassStatsBar", () => ({
  default: () => null,
}))
vi.mock("../components/public-class/PublicClassScheduleCard", () => ({
  default: () => null,
}))
vi.mock("../components/public-class/ClassReviewSummary", () => ({
  default: () => null,
}))

let root = null

const render = () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(<PublicClassDetailPage />)
  })
  return container
}

beforeEach(() => {
  mocks.navigate.mockClear()
  mocks.refetch.mockClear()
  mocks.classData = null
  mocks.error = null
  mocks.pathname = "/explore-courses/class/5"
  mocks.heroProps = null
  mocks.sidebarProps = null
})

afterEach(() => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  document.body.innerHTML = ""
})

describe("TASK-187: PublicClassDetailPage error states", () => {
  it("shows the not-found card only for 404 errors", () => {
    mocks.error = { status: 404 }
    const container = render()

    expect(container.textContent).toContain("Không tìm thấy thông tin lớp học")
    const labels = [...container.querySelectorAll("button")].map(
      (button) => button.textContent,
    )
    expect(labels).not.toContain("Thử lại")
  })

  it("shows Retry and Back to Catalog for network/server errors", () => {
    mocks.error = { status: 500 }
    const container = render()

    const labels = [...container.querySelectorAll("button")].map(
      (button) => button.textContent,
    )
    expect(labels).toContain("Thử lại")
    expect(labels).toContain("Quay lại danh mục")
    expect(container.textContent).toContain("Không thể tải thông tin lớp học")

    const backButton = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "Quay lại danh mục",
    )
    act(() => {
      backButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(mocks.navigate).toHaveBeenCalledWith("/explore-courses")
  })
})

describe("TASK-187: PublicClassDetailPage breadcrumb and enrollment guard", () => {
  it("renders the catalog breadcrumb and forwards enrolledInCourse to CTAs", () => {
    mocks.classData = {
      id: 5,
      title: "Class Five",
      enrolledInCourse: true,
      isEnrolled: false,
      teacher: { id: 2, name: "Teacher" },
    }
    const container = render()

    expect(container.textContent).toContain("Trang chủ")
    expect(container.textContent).toContain("Khám phá khóa học")
    expect(container.textContent).toContain("Class Five")

    expect(mocks.heroProps.enrolledInCourse).toBe(true)
    expect(mocks.sidebarProps.enrolledInCourse).toBe(true)
  })
})
