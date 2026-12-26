// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const authState = vi.hoisted(() => ({ isLoggedIn: true }))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useLocation: () => ({ pathname: "/", search: "", hash: "", state: null }),
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ isAuthenticated: authState.isLoggedIn }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      landing: {
        header: {
          problem: "Vấn đề",
          solution: "Giải pháp",
          features: "Tính năng",
          howItWorks: "Cách hoạt động",
          faq: "FAQ",
          contact: "Liên hệ",
          joinNow: "Tham gia ngay",
        },
      },
    },
  }),
}))

vi.mock("@/shared/components/ui/buttons", () => ({
  IconButton: ({ children, ...props }) => (
    <button type="button" {...props}>
      {children}
    </button>
  ),
  PillButton: ({ children, innerClassName, endIcon, ...props }) => (
    <button type="button" data-inner-class={innerClassName} {...props}>
      {children}
      {endIcon}
    </button>
  ),
}))

vi.mock("@/shared/components/Header/GuestSettingsControls", () => ({
  default: () => <div data-testid="guest-controls" />,
}))

vi.mock("./LandingHeaderLogo", () => ({
  default: () => <div data-testid="landing-logo" />,
}))

vi.mock("./LandingHeaderUserControls", () => ({
  default: () => <div data-testid="user-controls" />,
}))

vi.mock("@/features/navigation", () => ({
  MobileSidebar: () => null,
}))

vi.mock("@/shared/components/ui/ThemeToggle", () => ({
  default: () => <div data-testid="theme-toggle" />,
}))

vi.mock("@/shared/components/ui/LanguageSwitcher", () => ({
  default: () => <div data-testid="language-switcher" />,
}))

vi.mock("@/features/points-and-offers/components/HeaderRewardsWidget", () => ({
  default: () => <div data-testid="header-rewards" />,
}))

import LandingHeader from "./LandingHeader"

const render = () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(<LandingHeader onGetStarted={vi.fn()} />)
  })
  return container
}

describe("TASK-194 LandingHeader controls", () => {
  beforeEach(() => {
    authState.isLoggedIn = true
  })

  afterEach(() => {
    document.body.innerHTML = ""
  })

  it("omits standalone LanguageSwitcher and ThemeToggle for logged-in users while keeping user controls", () => {
    const container = render()
    const header = container.querySelector("header")
    const languageSwitcher = container.querySelector('[data-testid="language-switcher"]')
    const themeToggle = container.querySelector('[data-testid="theme-toggle"]')
    const userControls = container.querySelector('[data-testid="user-controls"]')
    const rewards = container.querySelector('[data-testid="header-rewards"]')

    expect(header.className).toContain("transition-shadow duration-200")
    expect(languageSwitcher).toBeNull()
    expect(themeToggle).toBeNull()
    expect(userControls).not.toBeNull()
    expect(rewards.parentElement.className).toContain("shrink-0")
    expect(rewards.parentElement.className).not.toContain("min-w-0")
  })

  it("keeps guest settings without standalone LanguageSwitcher or ThemeToggle for guests", () => {
    authState.isLoggedIn = false
    const container = render()
    const joinButton = [...container.querySelectorAll("button")].find((btn) =>
      btn.textContent.includes("Tham gia ngay"),
    )

    expect(container.querySelector('[data-testid="guest-controls"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="language-switcher"]')).toBeNull()
    expect(container.querySelector('[data-testid="theme-toggle"]')).toBeNull()
    expect(joinButton).toBeTruthy()
    expect(joinButton.getAttribute("data-inner-class")).toContain("px-3 sm:px-4")
    expect(joinButton.getAttribute("data-inner-class")).toContain("gap-0 sm:gap-2")
    expect(joinButton.querySelector("svg")?.getAttribute("class")).toContain("hidden sm:block")
  })
})
