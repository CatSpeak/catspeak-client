// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import RecommendationSidebarWidget from "./RecommendationSidebarWidget"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const state = vi.hoisted(() => ({
  data: null,
  isLoading: false,
  isError: false,
  isDesktopExpanded: true,
  isAuthenticated: true,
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

vi.mock("@/shared/context/SidebarContext", () => ({
  useSidebar: () => ({ isDesktopExpanded: state.isDesktopExpanded }),
}))

vi.mock("@/features/auth/hooks/useAuth", () => ({
  useAuth: () => ({ isAuthenticated: state.isAuthenticated }),
}))

vi.mock("@/shared/context/AuthModalContext", () => ({
  useAuthModal: () => ({ openAuthModal: state.openAuthModal }),
}))

vi.mock("@/store/api/social/recommendationsApi", () => ({
  useGetSidebarRecommendationsQuery: () => ({
    data: state.data,
    isLoading: state.isLoading,
    isError: state.isError,
  }),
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

const group = {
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
}

describe("RecommendationSidebarWidget", () => {
  let container
  let root

  beforeEach(() => {
    state.data = { teachers: [teacher], groups: [group], users: [user] }
    state.isLoading = false
    state.isError = false
    state.isDesktopExpanded = true
    state.isAuthenticated = true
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

  const render = async () => {
    await act(async () => {
      root.render(<RecommendationSidebarWidget languageCommunity={4} />)
    })
  }

  const buttons = () => Array.from(container.querySelectorAll("button"))
  const buttonByText = (text) =>
    buttons().find((button) => button.textContent.includes(text))

  it("renders only the tabs that have at least one item", async () => {
    state.data = { teachers: [teacher], groups: [], users: [user] }
    await render()

    expect(buttonByText("Giáo viên")).toBeTruthy()
    expect(buttonByText("Cá nhân")).toBeTruthy()
    expect(buttonByText("Nhóm học")).toBeFalsy()
  })

  it("fails silently when the sidebar request errors", async () => {
    state.isError = true
    await render()

    expect(container.querySelector('[data-testid="recommendation-sidebar-widget"]')).toBeNull()
    expect(container.innerHTML).toBe("")
  })

  it("fails silently when all three lists are empty", async () => {
    state.data = { teachers: [], groups: [], users: [] }
    await render()

    expect(container.querySelector('[data-testid="recommendation-sidebar-widget"]')).toBeNull()
  })

  it("hides itself on lg..xl when the desktop sidebar is expanded", async () => {
    await render()

    const widget = container.querySelector(
      '[data-testid="recommendation-sidebar-widget"]',
    )
    expect(widget.className).toContain("hidden xl:flex")
  })

  it("stays visible on lg+ when the desktop sidebar is collapsed", async () => {
    state.isDesktopExpanded = false
    await render()

    const widget = container.querySelector(
      '[data-testid="recommendation-sidebar-widget"]',
    )
    expect(widget.className).toContain("flex")
    expect(widget.className).not.toContain("hidden xl:flex")
  })

  it("navigates to the teacher profile using the slug", async () => {
    await render()

    await act(async () => {
      buttonByText("Nguyễn Văn A").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })

    expect(state.navigate).toHaveBeenCalledWith("/explore/teachers/cat-speak-5")
  })

  it("opens the auth modal for guests joining a room", async () => {
    state.isAuthenticated = false
    await render()

    await act(async () => {
      buttonByText("Nhóm học").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })

    await act(async () => {
      buttonByText("Phòng luyện nói").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })

    expect(state.openAuthModal).toHaveBeenCalledWith("login")
    expect(state.navigate).not.toHaveBeenCalled()
  })

  it("shows a toast instead of navigating when the room is full", async () => {
    state.data = { teachers: [], groups: [{ ...group, isFull: true }], users: [] }
    await render()

    await act(async () => {
      buttonByText("Phòng luyện nói").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })

    expect(state.toastError).toHaveBeenCalled()
    expect(state.navigate).not.toHaveBeenCalled()
  })

  it("links to the view-all page with the effective tab", async () => {
    await render()

    const link = container.querySelector('a[href*="/cat-speak/recommendations?tab="]')
    expect(link).not.toBeNull()
    expect(link.getAttribute("href")).toBe(
      "/vi/cat-speak/recommendations?tab=teacher",
    )
  })

  it("prevents flex shrinking and horizontal negative-margin overflow inside scrollable sidebars", async () => {
    await render()

    const widget = container.querySelector(
      '[data-testid="recommendation-sidebar-widget"]',
    )
    expect(widget.className.split(/\s+/)).toContain("shrink-0")

    const rowButton = buttonByText("Nguyễn Văn A")
    expect(rowButton).toBeTruthy()
    expect(rowButton.className.split(/\s+/)).not.toContain("-mx-1")
  })
})
