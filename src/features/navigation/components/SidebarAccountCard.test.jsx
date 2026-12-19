// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const authState = vi.hoisted(() => ({
  isAuthenticated: true,
  user: {
    accountId: 42,
    fullName: "Nguyễn An",
    username: "nguyenan",
    avatarImageUrl: "https://cdn.example.com/avatar.png",
    accountType: "Teacher",
  },
}))

const roleState = vi.hoisted(() => ({ isTeacher: true }))
const badgeState = vi.hoisted(() => ({ isPro: false, isOnline: false }))
const badgeArgs = vi.hoisted(() => ({ value: null }))
const authModal = vi.hoisted(() => ({ openAuthModal: vi.fn() }))

vi.mock("@/features/auth", () => ({
  useAuth: () => authState,
}))

vi.mock("@/features/courses/components/RoleSwitcher", () => ({
  useRoleOverride: () => roleState,
}))

vi.mock("../hooks/useSidebarBadges", () => ({
  useSidebarBadges: (args) => {
    badgeArgs.value = args
    return badgeState
  },
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      nav: {
        guest: "Khách",
        login: "Đăng nhập",
        proBadge: "PRO",
        roleTeacher: "Giáo viên",
        roleStudent: "Học viên",
        online: "Trực tuyến",
      },
    },
  }),
}))

vi.mock("@/shared/context/AuthModalContext", () => ({
  useAuthModal: () => authModal,
}))

import SidebarAccountCard from "./SidebarAccountCard"

let container
let root

const render = (path = "/workspace/dashboard") => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(
      <MemoryRouter initialEntries={[path]}>
        <SidebarAccountCard />
      </MemoryRouter>,
    )
  })
}

beforeEach(() => {
  authState.isAuthenticated = true
  authState.user = {
    accountId: 42,
    fullName: "Nguyễn An",
    username: "nguyenan",
    avatarImageUrl: "https://cdn.example.com/avatar.png",
    accountType: "Teacher",
  }
  roleState.isTeacher = true
  badgeState.isPro = false
  badgeState.isOnline = false
  badgeArgs.value = null
  authModal.openAuthModal.mockClear()
})

afterEach(() => {
  act(() => root?.unmount())
  document.body.innerHTML = ""
})

describe("SidebarAccountCard authenticated", () => {
  it("links to the account profile with PRO, role and online dot", () => {
    badgeState.isPro = true
    badgeState.isOnline = true

    render("/workspace/dashboard")

    const card = document.querySelector('[data-testid="sidebar-account-card"]')
    expect(card.getAttribute("data-variant")).toBe("authenticated")
    expect(card.getAttribute("href")).toBe("/workspace/profile/42")
    expect(card.textContent).toContain("Nguyễn An")
    expect(
      document.querySelector('[data-testid="sidebar-pro-badge"]').textContent,
    ).toBe("PRO")
    expect(card.textContent).toContain("Giáo viên")
    expect(
      document.querySelector('[data-testid="sidebar-online-dot"]'),
    ).not.toBeNull()
    expect(badgeArgs.value).toEqual({ isAuthenticated: true, isTeacher: true })
  })

  it("marks the card active while inside the profile route", () => {
    badgeState.isPro = true
    badgeState.isOnline = true

    render("/workspace/profile/42")

    const card = document.querySelector('[data-testid="sidebar-account-card"]')
    expect(card.getAttribute("aria-current")).toBe("page")
    expect(card.className).toContain("bg-itemActive")
  })

  it("hides the PRO pill and online dot when not applicable", () => {
    badgeState.isPro = false
    badgeState.isOnline = false

    render()

    expect(
      document.querySelector('[data-testid="sidebar-pro-badge"]'),
    ).toBeNull()
    expect(
      document.querySelector('[data-testid="sidebar-online-dot"]'),
    ).toBeNull()
  })

  it("falls back to the Student role label", () => {
    roleState.isTeacher = false
    authState.user = { ...authState.user, accountType: "Student" }

    render()

    const card = document.querySelector('[data-testid="sidebar-account-card"]')
    expect(card.textContent).toContain("Học viên")
  })
})

describe("SidebarAccountCard guest", () => {
  it("shows a compact guest prompt with a login CTA", () => {
    authState.isAuthenticated = false
    authState.user = null

    render("/workspace/rooms")

    const card = document.querySelector('[data-testid="sidebar-account-card"]')
    expect(card.getAttribute("data-variant")).toBe("guest")
    expect(card.textContent).toContain("Khách")
    expect(
      document.querySelector('[data-testid="sidebar-pro-badge"]'),
    ).toBeNull()

    const loginButton = Array.from(
      document.querySelectorAll("button"),
    ).find((button) => button.textContent.includes("Đăng nhập"))
    act(() => {
      loginButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(authModal.openAuthModal).toHaveBeenCalledWith(
      "login",
      "/workspace/rooms",
    )
  })
})
