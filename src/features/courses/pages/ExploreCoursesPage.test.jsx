// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import ExploreCoursesPage from "./ExploreCoursesPage"
import ExploreCoursesPageSkeleton from "../components/ExploreCoursesPageSkeleton"
import viCommon from "@/shared/i18n/locales/vi/common"

const mocks = vi.hoisted(() => ({
  catalogCalls: [],
  catalogSkips: [],
  teacherCalls: [],
  teacherSkips: [],
  teacherCardProps: [],
  modalProps: [],
  searchParams: new URLSearchParams(),
  setSearchParams: vi.fn(),
  catalogError: null,
  pendingClasses: false,
  loadingResults: false,
  catalogItems: [],
  catalogPagination: {},
  teachers: [],
  teacherPagination: {},
  refetchCatalog: vi.fn(),
  copyShareLink: vi.fn(),
  pathname: "/",
  params: {},
}))

vi.mock("react-router-dom", async (importOriginal) => {
  const router = await importOriginal()
  return {
    ...router,
    useParams: () => ({
      ...router.useParams(),
      ...(mocks.params || {}),
    }),
    useSearchParams: () => {
      const [params, setParams] = router.useSearchParams()
      return [params, (...args) => {
        mocks.setSearchParams(...args)
        setParams(...args)
      }]
    },
  }
})

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      cancel: viCommon.cancel,
      pagination: viCommon.pagination,
      courses: { student: { tabCourses: "Courses", tabClasses: "Classes", tabTeachers: "Teachers" } },
    },
    language: "vi",
  }),
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetExploreCoursesQuery: (...args) => {
    mocks.catalogCalls.push(args[0])
    mocks.catalogSkips.push(args[1]?.skip)
    const data = mocks.catalogError
      ? null
      : { data: mocks.catalogItems, pagination: mocks.catalogPagination }
    const isFetching = mocks.loadingResults || (mocks.pendingClasses && args[0].type === "classes")
    return {
      data,
      currentData: isFetching ? undefined : data,
      isLoading: false,
      isFetching,
      error: mocks.catalogError,
      refetch: mocks.refetchCatalog,
    }
  },
}))

vi.mock("@/store/api/exploreTeachersApi", () => ({
  useGetExploreTeachersQuery: (...args) => {
    mocks.teacherCalls.push(args[0])
    mocks.teacherSkips.push(args[1])
    return {
      currentData: mocks.loadingResults ? undefined : { data: mocks.teachers, pagination: mocks.teacherPagination },
      isLoading: mocks.loadingResults,
      isFetching: mocks.loadingResults,
      error: null,
      refetch: vi.fn(),
    }
  },
}))

vi.mock("../student/components/StudentCourseCard", () => ({
  default: ({ course, onCopyLink }) => (
    <button type="button" onClick={() => onCopyLink(course)}>Copy course link</button>
  ),
}))
vi.mock("@/shared/utils/shareUtils", () => ({
  copyShareLink: mocks.copyShareLink,
}))
vi.mock("../components/CatalogClassCard", () => ({
  default: ({ cls }) => <div>{cls.name}</div>,
}))
vi.mock("../components/TeacherCard", () => ({
  default: (props) => {
    mocks.teacherCardProps.push(props)
    return <div data-testid="teacher-card" />
  },
}))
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
              sort: "default",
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
              enrollmentStatus: "open",
              language: "english",
              sort: "price_asc",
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

const HistoryProbe = () => {
  const { search } = useLocation()
  const navigate = useNavigate()
  return (
    <>
      <output data-testid="url-search">{search}</output>
      <button type="button" onClick={() => navigate(-1)}>Go back</button>
    </>
  )
}

const renderPage = () => (
  <MemoryRouter initialEntries={[`${mocks.pathname}?${mocks.searchParams}`]}>
    <ExploreCoursesPage />
    <HistoryProbe />
  </MemoryRouter>
)

const mount = () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(renderPage())
  })
  return container
}

const clickByText = (container, text) => {
  const button = Array.from(
    container.querySelectorAll("button"),
  ).find((element) => element.textContent.trim() === text)
  expect(button).toBeTruthy()
  act(() => {
    button.dispatchEvent(new MouseEvent("click", { bubbles: true }))
  })
}

beforeEach(() => {
  localStorage.setItem("catspeak_tab_animations_enabled", "false")
  mocks.catalogCalls = []
  mocks.catalogSkips = []
  mocks.teacherCalls = []
  mocks.teacherSkips = []
  mocks.teacherCardProps = []
  mocks.modalProps = []
  mocks.searchParams = new URLSearchParams("type=all")
  mocks.setSearchParams.mockClear()
  mocks.catalogError = null
  mocks.pendingClasses = false
  mocks.loadingResults = false
  mocks.catalogItems = []
  mocks.catalogPagination = {}
  mocks.teachers = []
  mocks.teacherPagination = {}
  mocks.refetchCatalog.mockClear()
  mocks.copyShareLink.mockClear()
  mocks.pathname = "/explore-courses"
  mocks.params = {}
  localStorage.removeItem("communityLanguage")
  vi.stubGlobal("IntersectionObserver", MockIntersectionObserver)
})

afterEach(() => {
  vi.useRealTimers()
  localStorage.removeItem("catspeak_tab_animations_enabled")
  if (root) {
    act(() => root.unmount())
    root = null
  }
  document.body.innerHTML = ""
})

describe("Explore Courses category tabs", () => {
  it("loads live data and shows full card skeletons for each tab", () => {
    mocks.searchParams = new URLSearchParams()
    mocks.loadingResults = true
    const container = mount()
    const skeletonCards = () => container.querySelector('[aria-busy="true"] .grid[aria-hidden="true"]').children

    expect(skeletonCards()).toHaveLength(12)
    expect(skeletonCards()[0].querySelector(".aspect-video")).toBeTruthy()
    expect(skeletonCards()[0].querySelector(".min-h-64")).toBeTruthy()
    expect(mocks.catalogSkips.at(-1)).toBe(false)

    clickByText(container, "Classes")
    expect(skeletonCards()).toHaveLength(12)
    expect(mocks.catalogCalls.at(-1).type).toBe("classes")
    expect(mocks.catalogSkips.at(-1)).toBe(false)

    clickByText(container, "Teachers")
    expect(skeletonCards()).toHaveLength(6)
    expect(skeletonCards()[0].querySelector(".aspect-video")).toBeTruthy()
    expect(skeletonCards()[0].querySelector(".min-h-44")).toBeTruthy()
    expect(mocks.teacherSkips.at(-1)).toEqual({ skip: false })
  })

  it.each([["courses", 12], ["classes", 12], ["teachers", 6]])(
    "shows matching skeleton cards while the %s route loads",
    (category, count) => {
      const container = document.createElement("div")
      container.innerHTML = renderToStaticMarkup(
        <MemoryRouter initialEntries={[`/explore-courses?type=${category}`]}>
          <ExploreCoursesPageSkeleton />
        </MemoryRouter>,
      )

      expect(container.querySelectorAll(".grid .aspect-video")).toHaveLength(count)
    },
  )

  it("opens the live catalog directly at the plain Explore URL", () => {
    mocks.searchParams = new URLSearchParams()
    mocks.catalogItems = [{ id: 1, name: "Catalog item" }]
    const container = mount()

    expect(container.querySelector("h1").textContent).toBe("Explore Courses")
    expect(container.querySelector('button[aria-label="Search"]')).toBeTruthy()
    expect(mocks.catalogSkips).toEqual([false])
    expect(mocks.catalogCalls[0]).toMatchObject({ page: 1, pageSize: 12, type: "courses" })
    expect(mocks.teacherSkips).toEqual([{ skip: true }])
    expect(container.textContent).not.toContain("1 kết quả")
    clickByText(container, "Copy course link")
    expect(mocks.copyShareLink).toHaveBeenCalledWith(expect.objectContaining({
      url: "/explore-courses/details/1",
    }))
  })

  it("keeps search and filters scoped to their category", () => {
    vi.useFakeTimers()
    mocks.pathname = "/workspace/explore-courses"
    mocks.searchParams = new URLSearchParams("type=classes&language=en")
    mocks.teachers = [{ id: 1, name: "Teacher One" }]
    const container = mount()

    expect(mocks.catalogCalls.at(-1)).toMatchObject({ type: "classes", language: "english" })
    const classSearch = container.querySelector('input[placeholder="Tìm lớp học"]')
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(classSearch, "Japanese")
      classSearch.dispatchEvent(new Event("input", { bubbles: true }))
    })
    expect(mocks.catalogCalls.at(-1).search).toBeUndefined()
    expect(container.querySelector('p[aria-live="polite"]')).toBeNull()
    act(() => vi.advanceTimersByTime(300))
    expect(mocks.catalogCalls.at(-1).search).toBe("Japanese")
    expect(container.querySelector('p[aria-live="polite"]').textContent).toBe("0 kết quả")
    expect(container.querySelector('p[aria-live="polite"]').nextElementSibling.textContent)
      .toBe("Xóa Ngôn ngữ: English")
    clickByText(container, "apply-english-language")
    expect(mocks.catalogCalls.at(-1).sort).toBe("price_asc")

    clickByText(container, "Teachers")
    expect(container.querySelector("h1").textContent).toBe("Explore Courses")
    expect(container.querySelector('[data-testid="teacher-card"]')).toBeTruthy()
    expect(mocks.catalogSkips.at(-1)).toBe(true)
    expect(mocks.teacherSkips.at(-1)).toEqual({ skip: false })
    expect(container.querySelector('input[placeholder="Tìm giảng viên"]').value).toBe("")
    expect(container.querySelector('p[aria-live="polite"]')).toBeNull()
    expect(mocks.teacherCalls.at(-1)).toMatchObject({ page: 1, pageSize: 6, language: undefined, search: undefined })

    clickByText(container, "Courses")
    expect(mocks.catalogSkips.at(-1)).toBe(false)
    expect(mocks.catalogCalls.at(-1)).toMatchObject({
      page: 1, type: "courses", language: undefined, sort: undefined, search: undefined,
    })
    clickByText(container, "Classes")
    expect(container.querySelector('input[placeholder="Tìm lớp học"]').value).toBe("Japanese")
    expect(container.querySelector('p[aria-live="polite"]').textContent).toBe("0 kết quả")
    expect(mocks.catalogCalls.at(-1)).toMatchObject({
      page: 1, type: "classes", language: "english", sort: "price_asc", search: "Japanese",
    })
  })

  it("hides course results while the Classes tab loads", () => {
    mocks.catalogItems = [{ id: 1, name: "Catalog item" }]
    mocks.pendingClasses = true
    const container = mount()

    expect(container.textContent).toContain("Copy course link")
    clickByText(container, "Classes")
    expect(container.textContent).not.toContain("Copy course link")
    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy()
  })
})

describe("ExploreCoursesPage communityLanguage default filter", () => {
  it("omits language when neither URL language nor communityLanguage is set", () => {
    renderToStaticMarkup(renderPage())

    expect(mocks.catalogCalls[0].language).toBeUndefined()
    expect(mocks.teacherCalls[0].language).toBeUndefined()
  })

  it("filters courses, classes, and teachers by communityLanguage by default without pre-selecting it in the modal", () => {
    localStorage.setItem("communityLanguage", "zh")
    const container = mount()

    expect(mocks.catalogCalls.at(-1)).toMatchObject({
      type: "courses",
      language: "chinese",
    })
    expect(mocks.modalProps.at(-1).initialLanguage).toBe("all")

    clickByText(container, "Classes")
    expect(mocks.catalogCalls.at(-1)).toMatchObject({
      type: "classes",
      language: "chinese",
    })

    clickByText(container, "Teachers")
    expect(mocks.teacherCalls.at(-1)).toMatchObject({
      language: "chinese",
    })
    expect(mocks.modalProps.at(-1).initialLanguage).toBe("all")
  })

  it("prefers the /:lang route param over localStorage when localStorage is empty or different", () => {
    mocks.params = { lang: "ja" }
    localStorage.setItem("communityLanguage", "zh")
    const container = mount()

    expect(mocks.catalogCalls.at(-1)).toMatchObject({
      type: "courses",
      language: "japanese",
    })
    expect(mocks.modalProps.at(-1).initialLanguage).toBe("all")

    clickByText(container, "Teachers")
    expect(mocks.teacherCalls.at(-1)).toMatchObject({
      language: "japanese",
    })
  })

  it("honours an explicit ?language= query param and updates when filter modal applies a language", () => {
    localStorage.setItem("communityLanguage", "zh")
    mocks.searchParams = new URLSearchParams("type=all&language=en")
    const container = mount()

    expect(mocks.catalogCalls[0].language).toBe("english")
    expect(mocks.teacherCalls[0].language).toBe("english")
    expect(mocks.modalProps.at(-1).initialLanguage).toBe("english")

    clickByText(container, "apply-english-language")

    expect(mocks.catalogCalls.at(-1).language).toBe("english")
    expect(mocks.catalogCalls.at(-1).sort).toBe("price_asc")
    expect(mocks.teacherCalls.at(-1).language).toBe("english")
    expect(mocks.setSearchParams).toHaveBeenCalled()
  })

  it("resets language back to communityLanguage (or undefined if unset) when clearing filters", () => {
    const container = mount()

    clickByText(container, "apply-english-language")
    expect(mocks.catalogCalls.at(-1).language).toBe("english")

    clickByText(container, "Clear filters")
    expect(mocks.catalogCalls.at(-1).language).toBeUndefined()
    expect(mocks.teacherCalls.at(-1).language).toBeUndefined()
  })
})

it("renders teacher results in the Explore grid without a view toggle", () => {
  mocks.searchParams = new URLSearchParams("type=teachers")
  mocks.teachers = [{ id: 1, name: "Teacher One" }]
  const container = mount()

  const card = container.querySelector('[data-testid="teacher-card"]')
  expect(card.parentElement.classList.contains("grid")).toBe(true)
  expect(container.querySelector('button[aria-label="List view"]')).toBeNull()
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

  it("opens the catalog filter modal with catalog sort options", () => {
    const container = mount()

    clickByText(container, "Bộ lọc")

    expect(mocks.modalProps.at(-1)).toMatchObject({
      open: true,
      isTeachers: false,
      initialSort: "default",
      sortOptions: expect.arrayContaining([expect.objectContaining({ value: "price_asc" })]),
    })
  })
})

describe("TASK-187: numbered catalog pagination", () => {
  it("shows just the page numbers when there are two pages", () => {
    mocks.catalogItems = [{ id: 1, name: "Catalog item" }]
    mocks.catalogPagination = { totalPages: 2 }
    const container = mount()

    expect(container.querySelector(`button[aria-label="${viCommon.pagination.prevPage}"]`)).toBeNull()
    expect(container.querySelector(`button[aria-label="${viCommon.pagination.nextPage}"]`)).toBeNull()
    clickByText(container, "2")
    expect(mocks.catalogCalls.at(-1).page).toBe(2)
  })

  it("links catalog pages in browser history and scrolls to the top", () => {
    const scrollTo = vi.spyOn(window, "scrollTo")
    mocks.catalogItems = Array.from({ length: 12 }, (_, index) => ({
      id: index + 1,
      name: `Course ${index + 1}`,
    }))
    mocks.catalogPagination = {
      page: 1,
      pageSize: 12,
      totalItems: 30,
      totalPages: 3,
    }

    const container = mount()
    container.scrollTop = 200

    expect(mocks.catalogCalls[0].pageSize).toBe(12)
    expect(mocks.catalogCalls[0].page).toBe(1)
    expect(mocks.catalogCalls[0].limit).toBeUndefined()
    expect(container.textContent).not.toContain("30 kết quả")
    expect(container.textContent).not.toContain("Trang 1 trên 3")
    expect(container.querySelector('[aria-current="page"]').textContent).toBe("1")

    clickByText(container, "2")

    expect(mocks.catalogCalls.at(-1).page).toBe(2)
    expect(mocks.catalogCalls.at(-1).pageSize).toBe(12)
    expect(container.textContent).not.toContain("30 kết quả")
    expect(container.querySelector('[aria-current="page"]').textContent).toBe("2")
    expect(container.querySelector('[data-testid="url-search"]').textContent).toContain("page=2")
    expect(container.scrollTop).toBe(0)
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "instant" })

    clickByText(container, "Go back")
    expect(mocks.catalogCalls.at(-1).page).toBe(1)
    expect(container.querySelector('[data-testid="url-search"]').textContent).not.toContain("page=")
    scrollTo.mockRestore()
  })

  it("opens the requested teacher results page directly", () => {
    mocks.searchParams = new URLSearchParams("type=teachers&page=3")
    renderToStaticMarkup(renderPage())

    expect(mocks.teacherCalls[0]).toMatchObject({ page: 3, pageSize: 6 })
  })

  it("replaces an out-of-range catalog page with the last available page", () => {
    mocks.searchParams = new URLSearchParams("type=classes&page=9&language=en")
    mocks.catalogPagination = { totalItems: 42, totalPages: 4 }
    const container = mount()
    const url = new URLSearchParams(container.querySelector('[data-testid="url-search"]').textContent)

    expect(mocks.catalogCalls[0]).toMatchObject({ page: 9, type: "classes" })
    expect(mocks.catalogCalls.at(-1)).toMatchObject({ page: 4, type: "classes", language: "english" })
    expect(url.get("page")).toBe("4")
    expect(url.get("language")).toBe("en")
    expect(mocks.setSearchParams).toHaveBeenCalledWith(expect.any(URLSearchParams), { replace: true })
  })

  it("returns to the default page when there are no teacher results", () => {
    mocks.searchParams = new URLSearchParams("type=teachers&page=9")
    mocks.teacherPagination = { total: 0, totalPages: 0 }
    const container = mount()

    expect(mocks.teacherCalls[0].page).toBe(9)
    expect(mocks.teacherCalls.at(-1).page).toBe(1)
    expect(container.querySelector('[data-testid="url-search"]').textContent).toBe("?type=teachers")
  })

  it("jumps from the ellipsis to a valid page and allows cancelling", () => {
    mocks.catalogItems = [{ id: 1, name: "Catalog item" }]
    mocks.catalogPagination = { totalItems: 108, totalPages: 9 }
    const container = mount()
    const mobilePages = container.querySelector(".sm\\:hidden")
    const jump = mobilePages.querySelector(`button[aria-label="${viCommon.pagination.goToPage}"]`)
    expect(mobilePages.querySelectorAll("button")).toHaveLength(3)
    expect(Array.from(mobilePages.querySelectorAll("button"), (button) => button.textContent.trim()))
      .toEqual(["1", "", "9"])

    act(() => jump.click())
    let dialog = document.querySelector('[role="dialog"]')
    expect(Array.from(dialog.querySelectorAll("button"), (button) => button.textContent.trim()))
      .toEqual([viCommon.cancel, viCommon.pagination.goToPage])
    expect(dialog.querySelector("input").getAttribute("aria-label")).toBe(viCommon.pagination.pageNumber)
    expect(dialog.textContent).toContain(viCommon.pagination.pageRange.replace("{{total}}", "9"))
    clickByText(dialog, viCommon.cancel)
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(mocks.catalogCalls.at(-1).page).toBe(1)

    act(() => jump.click())
    dialog = document.querySelector('[role="dialog"]')
    const input = dialog.querySelector("input")
    const submit = dialog.querySelector('button[type="submit"]')
    const setPage = (value) => act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value)
      input.dispatchEvent(new Event("input", { bubbles: true }))
    })
    setPage("10")
    expect(submit.disabled).toBe(true)
    setPage("8")
    expect(submit.disabled).toBe(false)
    act(() => submit.click())

    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(mocks.catalogCalls.at(-1).page).toBe(8)
    expect(container.querySelector('[data-testid="url-search"]').textContent).toContain("page=8")
  })

  it("skips the teachers query unless the teachers tab is active", () => {
    renderToStaticMarkup(renderPage())
    expect(mocks.teacherSkips[0]).toEqual({ skip: true })

    mocks.searchParams = new URLSearchParams("type=teachers")
    mocks.teachers = [{ id: 1, name: "Teacher One" }]
    renderToStaticMarkup(renderPage())

    expect(mocks.teacherSkips.at(-1)).toEqual({ skip: false })
  })
})

describe("TASK-187: active filter chips", () => {
  it("shows a removable language chip and clears ?language= on click", () => {
    mocks.searchParams = new URLSearchParams("type=all&language=en")

    const container = mount()

    expect(mocks.catalogCalls[0].language).toBe("english")

    expect(container.textContent).not.toContain("Bộ lọc đang áp dụng")
    clickByText(container, "Xóa Ngôn ngữ: English")

    expect(mocks.setSearchParams).toHaveBeenCalled()
    expect(mocks.catalogCalls.at(-1).language).toBeUndefined()
  })

  it("shows separate removable chips for enrollment status and sort", () => {
    const container = mount()
    clickByText(container, "apply-english-language")
    expect(mocks.catalogCalls.at(-1)).toMatchObject({
      enrollmentStatus: "open",
      sort: "price_asc",
      language: "english",
    })

    clickByText(container, "Xóa Trạng thái đăng ký Đang mở đăng ký")
    expect(mocks.catalogCalls.at(-1)).toMatchObject({
      enrollmentStatus: undefined,
      sort: "price_asc",
      language: "english",
    })
    clickByText(container, "Xóa Sắp xếp theo Giá thấp đến cao")
    expect(mocks.catalogCalls.at(-1)).toMatchObject({
      enrollmentStatus: undefined,
      sort: undefined,
      language: "english",
    })
  })

  it("keeps a removed chip mounted during its exit", async () => {
    // Motion uses WAAPI finish callbacks; Happy DOM also rejects the finished promise on cancel.
    const animate = Element.prototype.animate
    const animationSpy = vi.spyOn(Element.prototype, "animate").mockImplementation(function (...args) {
      const animation = animate.apply(this, args)
      void animation.finished.catch((error) => {
        if (error.name !== "AbortError") throw error
      })
      return animation
    })
    localStorage.setItem("catspeak_tab_animations_enabled", "true")
    try {
      const container = mount()
      clickByText(container, "apply-english-language")
      const statusChip = Array.from(container.querySelectorAll("button"))
        .find((button) => button.textContent.trim() === "Xóa Trạng thái đăng ký Đang mở đăng ký")

      act(() => statusChip.click())

      expect(mocks.catalogCalls.at(-1).enrollmentStatus).toBeUndefined()
      expect(statusChip.isConnected).toBe(true)
      expect(container.textContent).toContain("Xóa Ngôn ngữ: English")
      await vi.waitFor(() => expect(statusChip.isConnected).toBe(false))
    } finally {
      animationSpy.mockRestore()
    }
  })
})
