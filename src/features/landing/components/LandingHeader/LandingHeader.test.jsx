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
  PillButton: ({ children, ...props }) => (
    <button type="button" {...props}>
      {children}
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

  it("renders the LanguageSwitcher beside the ThemeToggle for logged-in users", () => {
    const container = render()

    expect(container.querySelector('[data-testid="language-switcher"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="theme-toggle"]')).not.toBeNull()
  })

  it("keeps guest settings without the logged-in controls for guests", () => {
    authState.isLoggedIn = false
    const container = render()

    expect(container.querySelector('[data-testid="guest-controls"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="language-switcher"]')).toBeNull()
  })
})
