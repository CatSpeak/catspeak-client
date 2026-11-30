import React from "react"
import { MemoryRouter } from "react-router-dom"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import MainHeader from "./MainHeader"

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ isAuthenticated: true }),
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
  })
})
