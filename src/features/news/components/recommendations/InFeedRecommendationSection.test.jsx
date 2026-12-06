// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import InFeedRecommendationSection from "./InFeedRecommendationSection"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const state = vi.hoisted(() => ({
  query: { data: null, isLoading: false, isError: false },
  fetchPage: vi.fn(),
  sendFriendRequest: vi.fn(),
  navigate: vi.fn(),
  openAuthModal: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock("react-router-dom", () => ({
  useNavigate: () => state.navigate,
  useParams: () => ({ lang: "vi" }),
  Link: ({ children, to }) => <a href={to}>{children}</a>,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { news: { recommendations: {} } } }),
}))

vi.mock("@/shared/context/AuthModalContext", () => ({
  useAuthModal: () => ({ openAuthModal: state.openAuthModal }),
}))

vi.mock("@/store/api/social/recommendationsApi", () => ({
  RECOMMENDATION_IN_FEED_PAGE_SIZE: 8,
  useGetRecommendationsQuery: () => state.query,
  useLazyGetRecommendationsQuery: () => [
    state.fetchPage,
    { isFetching: false },
  ],
}))

vi.mock("@/store/api/social/friendshipApi", () => ({
  useSendFriendRequestMutation: () => [state.sendFriendRequest],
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
  languagesTeach: [{ language: "English", level: "C1" }],
  rating: 4.8,
  reviewCount: 42,
  studentCount: 1200,
  isVerified: true,
}

const room = {
  roomId: 9,
  name: "Phòng luyện nói",
  thumbnailUrl: null,
  languageType: "English",
  currentParticipantCount: 3,
  maxParticipants: 10,
  isFull: false,
}

const user = {
  accountId: 77,
  displayName: "Trần Thị B",
  avatarUrl: null,
  roleTag: "Học viên",
  postCount: 12,
  preferredLanguage: "Japanese",
  friendshipStatus: "None",
}

describe("InFeedRecommendationSection", () => {
  let container
  let root

  beforeEach(() => {
    state.query = {
      data: { data: [teacher], page: 1, pageSize: 8, hasMore: false },
      isLoading: false,
      isError: false,
    }
    state.fetchPage = vi.fn()
    state.sendFriendRequest = vi.fn(() => ({
      unwrap: () => Promise.resolve({}),
    }))
    state.navigate = vi.fn()
    state.openAuthModal = vi.fn()
    state.toastError = vi.fn()
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  const render = async (props = {}) => {
    await act(async () => {
      root.render(
        <InFeedRecommendationSection
          type={props.type || "teacher"}
          languageCommunity={4}
          isAuthenticated={props.isAuthenticated ?? true}
          onRequireAuth={props.onRequireAuth}
        />,
      )
    })
  }

  const buttons = () => Array.from(container.querySelectorAll("button"))
  const buttonByText = (text) =>
    buttons().find((button) => button.textContent.trim() === text)

  it("renders nothing when the initial load fails", async () => {
    state.query = { data: null, isLoading: false, isError: true }
    await render()

    expect(container.innerHTML).toBe("")
  })

  it("renders nothing when the recommendation list is empty", async () => {
    state.query = {
      data: { data: [], page: 1, pageSize: 8, hasMore: false },
      isLoading: false,
      isError: false,
    }
    await render()

    expect(container.innerHTML).toBe("")
  })

  it("navigates to the teacher profile when the card is clicked", async () => {
    await render()

    const card = container.querySelector('[data-testid="in-feed-teacher-card"]')
    expect(card).not.toBeNull()

    await act(async () => {
      card.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(state.navigate).toHaveBeenCalledWith("/explore/teachers/cat-speak-5")
  })

  it("optimistically disables the friend button and marks it as sent", async () => {
    state.query = {
      data: { data: [user], page: 1, pageSize: 8, hasMore: false },
      isLoading: false,
      isError: false,
    }
    await render({ type: "user" })

    const addFriend = buttonByText("Kết bạn")
    expect(addFriend).toBeTruthy()

    await act(async () => {
      addFriend.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(state.sendFriendRequest).toHaveBeenCalledWith(77)
    const sentButton = buttonByText("Đã gửi lời mời")
    expect(sentButton).toBeTruthy()
    expect(sentButton.disabled).toBe(true)
  })

  it("rolls the optimistic friend request back when the mutation fails", async () => {
    state.query = {
      data: { data: [user], page: 1, pageSize: 8, hasMore: false },
      isLoading: false,
      isError: false,
    }
    state.sendFriendRequest = vi.fn(() => ({
      unwrap: () => Promise.reject(new Error("network")),
    }))
    await render({ type: "user" })

    await act(async () => {
      buttonByText("Kết bạn").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })

    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(state.toastError).toHaveBeenCalledWith(
      "Không thể thực hiện. Vui lòng thử lại.",
    )
    const retryButton = buttonByText("Kết bạn")
    expect(retryButton).toBeTruthy()
    expect(retryButton.disabled).toBe(false)
  })

  it("opens the auth modal for guests instead of sending a request", async () => {
    state.query = {
      data: { data: [user], page: 1, pageSize: 8, hasMore: false },
      isLoading: false,
      isError: false,
    }
    const onRequireAuth = vi.fn()
    await render({ type: "user", isAuthenticated: false, onRequireAuth })

    await act(async () => {
      buttonByText("Kết bạn").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })

    expect(onRequireAuth).toHaveBeenCalled()
    expect(state.sendFriendRequest).not.toHaveBeenCalled()
  })

  it("navigates to the room when an authenticated user joins", async () => {
    state.query = {
      data: { data: [room], page: 1, pageSize: 8, hasMore: false },
      isLoading: false,
      isError: false,
    }
    await render({ type: "group" })

    await act(async () => {
      buttonByText("Vào phòng").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })

    expect(state.navigate).toHaveBeenCalledWith("/vi/meet/9")
  })

  it("shows a toast when the room is full", async () => {
    state.query = {
      data: {
        data: [{ ...room, isFull: true }],
        page: 1,
        pageSize: 8,
        hasMore: false,
      },
      isLoading: false,
      isError: false,
    }
    await render({ type: "group" })

    await act(async () => {
      buttonByText("Vào phòng").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })

    expect(state.toastError).toHaveBeenCalled()
    expect(state.navigate).not.toHaveBeenCalled()
  })

  it("links to the view-all page for the section type", async () => {
    await render()

    const link = container.querySelector('a[href*="/cat-speak/recommendations?tab="]')
    expect(link).not.toBeNull()
    expect(link.getAttribute("href")).toBe(
      "/vi/cat-speak/recommendations?tab=teacher",
    )
  })
})
