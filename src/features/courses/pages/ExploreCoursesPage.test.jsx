// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import ExploreCoursesPage from "./ExploreCoursesPage"

const mocks = vi.hoisted(() => ({
  catalogCalls: [],
  teacherCalls: [],
  teacherCardProps: [],
  modalProps: [],
  searchParams: new URLSearchParams(),
  setSearchParams: vi.fn(),
  catalogError: null,
  catalogItems: [],
  teachers: [],
  refetchCatalog: vi.fn(),
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => vi.fn(),
  useSearchParams: () => [mocks.searchParams, mocks.setSearchParams],
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {}, language: "vi" }),
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetExploreCoursesQuery: (...args) => {
    mocks.catalogCalls.push(args[0])
    return {
      data: mocks.catalogError ? null : { items: mocks.catalogItems },
      isLoading: false,
      isFetching: false,
      error: mocks.catalogError,
      refetch: mocks.refetchCatalog,
    }
  },
}))

vi.mock("@/store/api/exploreTeachersApi", () => ({
  useGetExploreTeachersQuery: (...args) => {
    mocks.teacherCalls.push(args[0])
    return {
      data: { data: mocks.teachers, pagination: {} },
      isLoading: false,
      isFetching: false,
      error: null,
      refetch: vi.fn(),
    }
  },
}))

vi.mock("../components/CourseSearchInput", () => ({ default: () => null }))
vi.mock("../components/CourseSelectFilter", () => ({ default: () => null }))
vi.mock("../components/shared/ViewModeToggle", () => ({
  default: ({ onChange }) => (
    <div>
      <button type="button" onClick={() => onChange("grid")}>
        grid-mode
      </button>
      <button type="button" onClick={() => onChange("list")}>
        list-mode
      </button>
    </div>
  ),
}))
vi.mock("../student/components/StudentCourseCard", () => ({
  default: () => null,
}))
vi.mock("../components/ClassCard", () => ({ default: () => null }))
vi.mock("../components/TeacherCard", () => ({
  default: (props) => {
    mocks.teacherCardProps.push(props)
    return <div data-testid="teacher-card" data-viewmode={props.viewMode} />
  },
}))
vi.mock("../components/CourseTabs", () => ({ default: () => null }))
vi.mock("../components/ExploreCoursesFilterModal", () => ({
  default: (props) => {
    mocks.modalProps.push(props)
    return (
      <div>
        <button
          type="button"
          onClick={() =>
            props.onApply({
              enrollmentStatus: "all",
              language: "all",
              minPrice: "2000000",
              maxPrice: "100000",
            })
          }
        >
          apply-invalid-range
        </button>
        <button
          type="button"
          onClick={() =>
            props.onApply({
              enrollmentStatus: "all",
              language: "english",
              minPrice: "",
              maxPrice: "",
            })
          }
        >
          apply-english-language
        </button>
      </div>
    )
  },
}))
vi.mock("@/shared/components/ui/indicators", () => ({
  LoadingSpinner: () => null,
}))

class MockIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

let root = null

const mount = () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(<ExploreCoursesPage />)
  })
  return container
}

const clickByText = (container, text) => {
  const button = Array.from(
    document.querySelectorAll("button"),
  ).find((element) => element.textContent.trim() === text)
  expect(button).toBeTruthy()
  act(() => {
    button.dispatchEvent(new MouseEvent("click", { bubbles: true }))
  })
}

beforeEach(() => {
  mocks.catalogCalls = []
  mocks.teacherCalls = []
  mocks.teacherCardProps = []
  mocks.modalProps = []
  mocks.searchParams = new URLSearchParams()
  mocks.setSearchParams.mockClear()
  mocks.catalogError = null
  mocks.catalogItems = []
  mocks.teachers = []
  mocks.refetchCatalog.mockClear()
  localStorage.removeItem("communityLanguage")
  vi.stubGlobal("IntersectionObserver", MockIntersectionObserver)
})

afterEach(() => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  document.body.innerHTML = ""
})

describe("BUG-13: ExploreCoursesPage language filter defaults to all", () => {
  it("omits language when no URL language is selected, even if communityLanguage is set", () => {
    localStorage.setItem("communityLanguage", "zh")
    renderToStaticMarkup(<ExploreCoursesPage />)

    expect(mocks.catalogCalls[0].language).toBeUndefined()
    expect(mocks.teacherCalls[0].language).toBeUndefined()
  })

  it("honours an explicit ?language= query param and updates when filter modal applies a language", () => {
    mocks.searchParams = new URLSearchParams("language=en")
    const container = mount()

    expect(mocks.catalogCalls[0].language).toBe("english")
    expect(mocks.teacherCalls[0].language).toBe("english")
    expect(mocks.modalProps.at(-1).initialLanguage).toBe("english")

    clickByText(container, "apply-english-language")

    expect(mocks.catalogCalls.at(-1).language).toBe("english")
    expect(mocks.teacherCalls.at(-1).language).toBe("english")
    expect(mocks.setSearchParams).toHaveBeenCalled()
  })

  it("resets language back to undefined when clearing filters", () => {
    const container = mount()

    clickByText(container, "apply-english-language")
    expect(mocks.catalogCalls.at(-1).language).toBe("english")

    clickByText(container, "Clear filters")
    expect(mocks.catalogCalls.at(-1).language).toBeUndefined()
    expect(mocks.teacherCalls.at(-1).language).toBeUndefined()
  })
})

describe("ISS-47: teacher list layout", () => {
  it("hands the selected viewMode down to TeacherCard", () => {
    mocks.searchParams = new URLSearchParams("type=teachers")
    mocks.teachers = [{ id: 1, name: "Teacher One" }]

    const container = mount()

    expect(mocks.teacherCardProps.at(-1).viewMode).toBe("grid")

    clickByText(container, "list-mode")

    expect(mocks.teacherCardProps.at(-1).viewMode).toBe("list")
    expect(
      container.querySelector('[data-testid="teacher-card"]').dataset.viewmode,
    ).toBe("list")
  })
})

describe("ISS-49: invalid price range alert", () => {
  it("explains the filter error and offers a real clear-filters action", () => {
    mocks.catalogError = {
      status: 400,
      data: { errorCode: "INVALID_PRICE_RANGE" },
    }

    const container = mount()

    clickByText(container, "apply-invalid-range")

    const alert = container.querySelector('[role="alert"]')
    expect(alert).toBeTruthy()
    expect(alert.textContent).toContain("Khoảng giá lọc không hợp lệ")
    expect(alert.textContent).not.toContain("kiểm tra kết nối")

    const clearButton = Array.from(alert.querySelectorAll("button")).find(
      (button) => button.textContent.trim() === "Xóa bộ lọc",
    )
    expect(clearButton).toBeTruthy()

    act(() => {
      clearButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const clearedAlert = container.querySelector('[role="alert"]')
    expect(clearedAlert).toBeTruthy()
    expect(
      Array.from(clearedAlert.querySelectorAll("button")).some(
        (button) => button.textContent.trim() === "Xóa bộ lọc",
      ),
    ).toBe(false)
  })

  it("renders accessible aria-pressed and focus-visible rings on category filter pills", () => {
    const html = renderToStaticMarkup(<ExploreCoursesPage />)

    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('aria-pressed="false"')
    expect(html).toContain("focus-visible:ring-2")
    expect(html).not.toContain("shadow-2xs")
  })
})
