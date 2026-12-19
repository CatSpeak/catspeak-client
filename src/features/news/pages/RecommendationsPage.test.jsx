// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import RecommendationsPage from "./RecommendationsPage"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const state = vi.hoisted(() => ({
  searchParams: new URLSearchParams(),
  setSearchParams: vi.fn(),
  query: { data: null, isLoading: false, isError: false },
  lastQueryArgs: null,
  fetchPage: vi.fn(),
  navigate: vi.fn(),
  openAuthModal: vi.fn(),
  toastError: vi.fn(),
  observers: [],
}))

vi.mock("react-router-dom", () => ({
  useNavigate: () => state.navigate,
  useParams: () => ({ lang: "vi" }),
  useSearchParams: () => [state.searchParams, state.setSearchParams],
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { news: { recommendations: {} } } }),
}))

vi.mock("@/features/auth/hooks/useAuth", () => ({
  useAuth: () => ({ isAuthenticated: true }),
}))

vi.mock("@/shared/context/AuthModalContext", () => ({
  useAuthModal: () => ({ openAuthModal: state.openAuthModal }),
}))

vi.mock("@/store/api/social/recommendationsApi", () => ({
  RECOMMENDATION_PAGE_SIZE: 20,
  useGetRecommendationsQuery: (args) => {
    state.lastQueryArgs = args
    return state.query
  },
  useLazyGetRecommendationsQuery: () => [
    state.fetchPage,
    { isFetching: false },
  ],
}))

vi.mock("react-hot-toast", () => ({
  toast: { error: (...args) => state.toastError(...args) },
}))

const teacher = {
  accountId: 5,
  slug: "cat-speak-5",
  fullName: "Nguyễn Văn A",
  avatarUrl: null,
  headline: "IELTS 8.0",
  introduction: "Giáo viên nhiều năm kinh nghiệm.",
  languagesTeach: [{ language: "English", level: "C1" }],
  rating: 4.8,
  reviewCount: 42,
  studentCount: 1200,
  isVerified: true,
}

describe("RecommendationsPage", () => {
  let container
  let root
  let OriginalIntersectionObserver

  beforeEach(() => {
    state.searchParams = new URLSearchParams()
    state.setSearchParams = vi.fn()
    state.query = {
      data: { data: [teacher], page: 1, pageSize: 20, hasMore: false },
      isLoading: false,
      isError: false,
    }
    state.lastQueryArgs = null
    state.fetchPage = vi.fn()
    state.navigate = vi.fn()
    state.openAuthModal = vi.fn()
    state.toastError = vi.fn()
    state.observers = []

    OriginalIntersectionObserver = globalThis.IntersectionObserver
    globalThis.IntersectionObserver = class {
      constructor(callback) {
        this.callback = callback
        state.observers.push(this)
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    }

    Object.defineProperty(window.history, "length", {
      configurable: true,
      value: 1,
    })

    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
    globalThis.IntersectionObserver = OriginalIntersectionObserver
  })

  const render = async () => {
    await act(async () => {
      root.render(<RecommendationsPage />)
    })
  }

  const buttons = () => Array.from(container.querySelectorAll("button"))
  const buttonByText = (text) =>
    buttons().find((button) => button.textContent.includes(text))

  it("renders the page title and teacher cards", async () => {
    await render()

    expect(container.textContent).toContain("Đề xuất dành cho bạn")
    expect(
      container.querySelector('[data-testid="recommendation-teacher-card"]'),
    ).not.toBeNull()
    expect(container.textContent).toContain("Nguyễn Văn A")
  })

  it("navigates to the teacher profile when a card is clicked", async () => {
    await render()

    await act(async () => {
      container
        .querySelector('[data-testid="recommendation-teacher-card"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(state.navigate).toHaveBeenCalledWith("/explore/teachers/cat-speak-5")
  })

  it("syncs tab switching with the ?tab query param", async () => {
    await render()

    await act(async () => {
      buttonByText("Phòng học").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })

    expect(state.setSearchParams).toHaveBeenCalledTimes(1)
    const nextParams = state.setSearchParams.mock.calls[0][0]
    expect(nextParams.get("tab")).toBe("group")
  })

  it("requests the selected language community", async () => {
    await render()

    expect(state.lastQueryArgs.languageCommunity).toBe(0)

    await act(async () => {
      buttonByText("Tiếng Nhật").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })

    expect(state.lastQueryArgs.languageCommunity).toBe(3)
    expect(state.lastQueryArgs.type).toBe("teacher")
    expect(state.lastQueryArgs.pageSize).toBe(20)
  })

  it("shows the skeleton while the first page loads", async () => {
    state.query = { data: null, isLoading: true, isError: false }
    await render()

    expect(
      container.querySelector('[data-testid="recommendations-skeleton"]'),
    ).not.toBeNull()
  })

  it("shows the empty state when there are no recommendations", async () => {
    state.query = {
      data: { data: [], page: 1, pageSize: 20, hasMore: false },
      isLoading: false,
      isError: false,
    }
    await render()

    expect(
      container.querySelector('[data-testid="recommendations-empty"]'),
    ).not.toBeNull()
    expect(container.textContent).toContain("Chưa có đề xuất nào")
  })

  it("loads the next page when the sentinel becomes visible", async () => {
    state.query = {
      data: { data: [teacher], page: 1, pageSize: 20, hasMore: true },
      isLoading: false,
      isError: false,
    }
    state.fetchPage = vi.fn(() => ({
      unwrap: () =>
        Promise.resolve({
          data: [
            {
              ...teacher,
              accountId: 99,
              slug: "cat-speak-99",
              fullName: "Người mới",
            },
          ],
          hasMore: false,
        }),
    }))

    await render()
    expect(state.observers.length).toBeGreaterThan(0)

    await act(async () => {
      state.observers[state.observers.length - 1].callback([
        { isIntersecting: true },
      ])
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(state.fetchPage).toHaveBeenCalledWith({
      type: "teacher",
      languageCommunity: 0,
      page: 2,
      pageSize: 20,
    })
    expect(container.textContent).toContain("Người mới")
    expect(container.textContent).toContain("Bạn đã xem hết đề xuất.")
  })

  it("navigates back to the news feed when there is no browser history", async () => {
    await render()

    await act(async () => {
      buttonByText("Quay lại Bản tin").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })

    expect(state.navigate).toHaveBeenCalledWith("/vi/cat-speak/global-news")
  })
})
