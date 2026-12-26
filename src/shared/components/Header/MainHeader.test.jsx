import { MemoryRouter } from "react-router-dom"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { LanguageContext } from "@/shared/context/LanguageContext"
import MainHeader from "./MainHeader"

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  Link: ({ children, to, ...props }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useLocation: () => ({ pathname: "/zh/cat-speak/learning-path" }),
}))

vi.mock("@/shared/context/presenceContext", () => ({
  useGlobalPresence: () => ({
    onlineCounts: { chinese: 42 },
    activeLanguageCode: "zh",
  }),
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ isAuthenticated: false }),
}))

vi.mock("./HeaderUserControls", () => ({ default: () => null }))
vi.mock("./HeaderGuestControls", () => ({ default: () => null }))
vi.mock("./GuestSettingsControls", () => ({ default: () => null }))
vi.mock("./CommunitySwitcher", () => ({ default: () => null }))
vi.mock("./OnlinePresence", () => ({ default: () => null }))
vi.mock("./HeaderSearchBar", () => ({ default: () => null }))
vi.mock("@/features/points-and-offers/components/HeaderRewardsWidget", () => ({ default: () => null }))
vi.mock("@/shared/components/ui/LanguageSwitcher", () => ({
  default: () => <div data-testid="language-switcher" />,
}))
vi.mock("@/shared/components/ui/ThemeToggle", () => ({
  default: () => <div data-testid="theme-toggle" />,
}))

describe("MainHeader learning path title", () => {
  it("keeps the 5-day path label readable in dark mode", () => {
    const html = renderToStaticMarkup(<MainHeader />)

    expect(html).toContain("Lộ trình 5 ngày")
    expect(html).toContain("text-gray-900 dark:text-white")
    expect(html).toContain("dark:text-[#FF7A8A]")
  })

  it("keeps accessible mobile touch targets, tight right-cluster gap, and omits standalone LanguageSwitcher/ThemeToggle", () => {
    const html = renderToStaticMarkup(<MainHeader />)

    expect(html).toContain("!h-11 !w-11")
    expect(html).toMatch(/<a href="\/"[^>]*min-h-\[44px\]/)
    expect(html).toContain("gap-0.5 sm:gap-1.5")
    expect(html).not.toContain('data-testid="language-switcher"')
    expect(html).not.toContain('data-testid="theme-toggle"')
  })

  it("renders compact online presence with localized accessibility text and 2xl suffix", async () => {
    const { default: OnlinePresence } = await vi.importActual(
      "./OnlinePresence",
    )
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <OnlinePresence />
      </MemoryRouter>,
    )

    expect(html).toContain(">42<")
    expect(html).toContain('title="42 đang trực tuyến"')
    expect(html).toContain('aria-label="42 đang trực tuyến"')
    expect(html).toContain("bg-green-500")
    expect(html).toContain("hidden 2xl:inline")

    const englishHtml = renderToStaticMarkup(
      <MemoryRouter>
        <LanguageContext.Provider value={{ language: "en", t: {} }}>
          <OnlinePresence />
        </LanguageContext.Provider>
      </MemoryRouter>,
    )

    expect(englishHtml).toContain('title="42 online"')
    expect(englishHtml).not.toContain("đang trực tuyến")
  })
})
