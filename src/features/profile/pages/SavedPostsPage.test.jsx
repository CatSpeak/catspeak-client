// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import SavedPostsPage from "./SavedPostsPage"

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  refetch: vi.fn(),
  queryArgs: [],
  observerCallback: null,
}))

vi.mock("@/store/api/social/postsApi", () => ({
  useGetSavedPostsQuery: (args) => {
    mocks.queryArgs.push(args)
    return mocks.query(args)
  },
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      nav: { savedPosts: "Đã lưu" },
      profile: { post: {} },
      common: { retry: "Thử lại" },
    },
  }),
}))

vi.mock("../components/PostFeedList", () => ({
  default: ({ posts = [], onSavedPostChange }) => (
    <div>
      <div data-testid="saved-post-count">{posts.length}</div>
      <button
        type="button"
        data-testid="unsave-post"
        onClick={() => onSavedPostChange?.()}
      >
        Bỏ lưu
      </button>
    </div>
  ),
}))

const makePosts = (start, count) =>
  Array.from({ length: count }, (_, index) => ({
    postId: start + index,
  }))

describe("SavedPostsPage infinite scroll", () => {
  let container
  let root

  beforeEach(() => {
    mocks.queryArgs = []
    mocks.refetch.mockReset()
    mocks.query.mockImplementation(({ page }) => ({
      data: {
        data: page === 1 ? makePosts(1, 10) : [...makePosts(1, 10), ...makePosts(11, 10)],
        hasMore: page === 1,
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: mocks.refetch,
    }))

    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback) {
          mocks.observerCallback = callback
        }

        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )

    container = document.createElement("div")
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    vi.unstubAllGlobals()
  })

  it("loads the next batch on scroll and returns to the first batch after unsaving", async () => {
    await act(async () => root.render(<SavedPostsPage />))

    expect(container.querySelector('[data-testid="saved-post-count"]').textContent).toBe(
      "10",
    )
    expect(mocks.queryArgs.at(-1)).toMatchObject({ page: 1, pageSize: 10 })

    await act(async () => {
      mocks.observerCallback([{ isIntersecting: true }])
    })

    expect(mocks.queryArgs.at(-1)).toMatchObject({ page: 2, pageSize: 10 })
    expect(container.querySelector('[data-testid="saved-post-count"]').textContent).toBe(
      "20",
    )

    await act(async () => {
      container
        .querySelector('[data-testid="unsave-post"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(mocks.queryArgs.at(-1)).toMatchObject({ page: 1, pageSize: 10 })
    expect(container.querySelector('[data-testid="saved-post-count"]').textContent).toBe(
      "10",
    )
  })
})
