// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import CurrentTrendingWidget from "./CurrentTrendingWidget"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const state = vi.hoisted(() => ({
  data: [],
  isLoading: false,
  isError: false,
  isFetching: false,
  refetch: vi.fn(),
  navigate: vi.fn(),
  formatTimeAgo: vi.fn(() => "2 giờ trước"),
}))

vi.mock("react-router-dom", () => ({
  useNavigate: () => state.navigate,
  useParams: () => ({ lang: "vi" }),
  useSearchParams: () => [new URLSearchParams(), vi.fn()],
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      news: {
        trendingTitle: "Xu hướng hiện tại",
        trendingPast24h: "24h qua",
        trendingLoadError: "Không thể tải dữ liệu xu hướng. Vui lòng thử lại.",
        trendingEmptyTitle: "Chưa có xu hướng nổi bật",
        trendingEmptyDesc: "Hãy tham gia thảo luận.",
        trendingFeaturedTopic: "Chủ đề nổi bật",
        postsCount: "{{count}} bài viết",
        retry: "Thử lại",
      },
    },
  }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatTimeAgo: state.formatTimeAgo }),
}))

vi.mock("@/shared/utils/imageUtils", () => ({
  getImageUrl: (src) => src,
}))

vi.mock("@/store/api/social/searchApi", () => ({
  useGetTrendingTopicsQuery: () => ({
    data: state.data,
    isLoading: state.isLoading,
    isError: state.isError,
    isFetching: state.isFetching,
    refetch: state.refetch,
  }),
}))

describe("CurrentTrendingWidget", () => {
  let container
  let root

  beforeEach(() => {
    state.data = []
    state.isLoading = false
    state.isError = false
    state.isFetching = false
    state.refetch = vi.fn()
    state.navigate = vi.fn()
    state.formatTimeAgo = vi.fn(() => "2 giờ trước")
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  const render = async () => {
    await act(async () => {
      root.render(<CurrentTrendingWidget languageCommunity={4} />)
    })
  }

  it("shows the localized empty state", async () => {
    await render()
    expect(container.textContent).toContain("Chưa có xu hướng nổi bật")
  })

  it("renders at most three trends with stats and title tooltip", async () => {
    state.data = [1, 2, 3, 4].map((rank) => ({
      keyword: `#trend${rank}`,
      title: `Trend title ${rank}`,
      category: "Grammar",
      postCount: 1250,
      trendingSince: "2026-12-06T00:00:00Z",
      topAvatars: ["https://cdn.example/a.png"],
    }))

    await render()

    const buttons = container.querySelectorAll("button")
    expect(buttons).toHaveLength(3)
    expect(container.textContent).toContain("Trend title 1")
    expect(container.textContent).not.toContain("Trend title 4")
    expect(buttons[0].getAttribute("title")).toBe("Trend title 1")
    expect(container.textContent).toContain("1.3K bài viết")
    expect(container.textContent).toContain("2 giờ trước")
    expect(container.textContent).toContain("Grammar")
  })

  it("prefers top1PostCreatedAt over trendingSince for the relative time", async () => {
    state.data = [
      {
        keyword: "#recent",
        title: "Recent topic",
        top1PostCreatedAt: "2026-12-06T00:00:00Z",
        trendingSince: "2020-01-01T00:00:00Z",
      },
    ]

    await render()

    expect(state.formatTimeAgo).toHaveBeenCalledWith("2026-12-06T00:00:00Z")
    expect(state.formatTimeAgo).not.toHaveBeenCalledWith(
      "2020-01-01T00:00:00Z",
    )
  })

  it("renders a subtle icon badge instead of an empty 'U' avatar", async () => {
    state.data = [
      { keyword: "#solo", title: "Solo topic", postCount: 3 },
    ]

    await render()

    expect(container.querySelectorAll("img")).toHaveLength(0)
    expect(container.textContent).toContain("Solo topic")
    expect(container.textContent).not.toContain("U")
  })

  it("falls back to the Users icon instead of 'U' when an avatar image fails to load", async () => {
    state.data = [
      {
        keyword: "#broken",
        title: "Broken avatar topic",
        postCount: 2,
        avatars: ["https://cdn.example/missing.png"],
      },
    ]

    await render()

    const img = container.querySelector("img")
    expect(img).not.toBeNull()

    await act(async () => {
      img.dispatchEvent(new Event("error"))
    })

    expect(container.querySelector("img")).toBeNull()
    expect(container.textContent).not.toContain("U")
  })

  it("navigates with trend, topPostId and trendTitle on click", async () => {
    state.data = [
      {
        keyword: "#catspeak",
        title: "Cat Speak & Friends",
        top1PostId: 99,
      },
    ]

    await render()

    await act(async () => {
      container.querySelector("button").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })

    expect(state.navigate).toHaveBeenCalledWith(
      "/vi/cat-speak/global-news?trend=%23catspeak&topPostId=99&trendTitle=Cat+Speak+%26+Friends",
    )
  })

  it("shows the error state and disables retry while refetching", async () => {
    state.isError = true
    state.isFetching = true

    await render()

    expect(container.textContent).toContain(
      "Không thể tải dữ liệu xu hướng. Vui lòng thử lại.",
    )
    const retry = container.querySelector("button")
    expect(retry).not.toBeNull()
    expect(retry.disabled).toBe(true)
  })
})
