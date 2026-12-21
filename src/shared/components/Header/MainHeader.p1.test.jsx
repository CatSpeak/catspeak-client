import React from "react"
import { MemoryRouter } from "react-router-dom"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import MainHeader from "./MainHeader"

const mockAuthState = vi.hoisted(() => ({ isAuthenticated: true }))

vi.mock("@/features/auth", () => ({
  useAuth: () => mockAuthState,
}))

vi.mock("./HeaderUserControls", () => ({
  default: () => <div data-testid="user-controls" />,
}))
vi.mock("./HeaderGuestControls", () => ({
  default: () => <div data-testid="guest-controls" />,
}))
vi.mock("./GuestSettingsControls", () => ({
  default: () => <div data-testid="guest-settings" />,
}))
vi.mock("./CommunitySwitcher", () => ({
  default: () => <div data-testid="community" />,
}))
vi.mock("./OnlinePresence", () => ({
  default: () => <div data-testid="presence" />,
}))
vi.mock("./HeaderSearchBar", () => ({
  default: () => <div data-testid="search" />,
}))
vi.mock("@/features/points-and-offers/components/HeaderRewardsWidget", () => ({
  default: () => <div data-testid="header-rewards" />,
}))
vi.mock("@/shared/components/ui/LanguageSwitcher", () => ({
  default: () => <div data-testid="language" />,
}))
vi.mock("@/shared/components/ui/ThemeToggle", () => ({
  default: () => <div data-testid="theme" />,
}))

describe("MainHeader P1 responsive and theme transition", () => {
  it("uses shadow-only transitions and exposes controls from md up", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MainHeader />
      </MemoryRouter>,
    )

    expect(html).toContain("transition-shadow duration-200")
    expect(html).not.toContain("transition-all duration-300")
    expect(html).toContain('data-testid="language"')
    expect(html).toContain('data-testid="theme"')
    expect(html).toContain("hidden md:block")
    expect(html).toContain("min-w-0 flex-1")
    expect(html).not.toContain("min-w-0 flex-1 overflow-hidden")
    expect(html).toContain("shrink-0")
  })

  it("keeps guest controls shrink-0 so right controls never overlap left brand/search", () => {
    mockAuthState.isAuthenticated = false
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MainHeader />
      </MemoryRouter>,
    )
    mockAuthState.isAuthenticated = true

    expect(html).toContain('data-testid="guest-settings"')
    expect(html).toContain('data-testid="guest-controls"')
    expect(html).toContain("shrink-0")
  })
})
