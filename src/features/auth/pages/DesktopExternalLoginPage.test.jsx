// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { MemoryRouter, Route, Routes } from "react-router-dom"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  authState: { token: null, isAuthenticated: false, user: null },
  release: {
    data: { protocolScheme: "catspeak-staging" },
    isLoading: false,
    isError: false,
  },
  language: "vi",
  setLanguage: vi.fn(),
  createCode: vi.fn(),
  logout: vi.fn(),
}))

vi.mock("react-redux", () => ({
  useSelector: (selector) => selector({ auth: harness.authState }),
}))

vi.mock("@/store/api/authApi", () => ({
  useCreateDesktopLaunchCodeMutation: () => [
    harness.createCode,
    { isLoading: false },
  ],
  useGetDesktopLatestReleaseQuery: () => harness.release,
  useLogoutMutation: () => [harness.logout, { isLoading: false }],
}))

vi.mock("../components/GoogleSignInButton", () => ({
  default: ({ onSuccess, skipAutoNavigate }) => (
    <button
      type="button"
      data-testid="mock-gis-button"
      data-skip-auto-navigate={String(Boolean(skipAutoNavigate))}
      onClick={() => onSuccess?.()}
    >
      Sign in with Google
    </button>
  ),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: harness.language,
    setLanguage: harness.setLanguage,
    t: {
      auth: {
        backToLogin: "Back to login",
        desktopLogin: {
          badge: "DESKTOP",
          title: "Sign in to CatSpeak Desktop",
          subtitle: "Complete Google sign-in",
          signedInAs: "Signed in as {{name}}",
          roleTeacher: "Teacher",
          roleStudent: "Student",
          continueToDesktop: "Continue to CatSpeak Desktop",
          generatingCode: "Generating code",
          useAnotherAccount: "Use another account",
          handedOffTitle: "Opening CatSpeak Desktop",
          handedOffSubtitle: "Session handed off",
          openAgain: "Open again",
          codeFailed: "Code generation failed",
          rateLimited: "Rate limited error",
          disabled: "Desktop sign-in disabled",
          releaseUnavailable: "Release protocol unavailable",
        },
      },
    },
  }),
}))

import DesktopExternalLoginPage from "./DesktopExternalLoginPage"

let mounted = null
let originalLocation

const renderPage = async (path = "/desktop/login?lang=vi&next=%2Fworkspace%2Fdashboard") => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/desktop/login" element={<DesktopExternalLoginPage />} />
          <Route path="/login" element={<div data-testid="login-route">LoginRoute</div>} />
        </Routes>
      </MemoryRouter>,
    )
  })
  await act(async () => {})
  return { container, root }
}

beforeEach(() => {
  vi.unstubAllEnvs()
  harness.authState = { token: null, isAuthenticated: false, user: null }
  harness.release = {
    data: { protocolScheme: "catspeak-staging" },
    isLoading: false,
    isError: false,
  }
  harness.language = "vi"
  harness.setLanguage.mockReset()
  harness.createCode.mockReset()
  harness.logout.mockReset()
  originalLocation = window.location
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { ...originalLocation, assign: vi.fn() },
  })
})

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
  delete window.catspeakDesktop
  Object.defineProperty(window, "location", {
    configurable: true,
    value: originalLocation,
  })
  vi.unstubAllEnvs()
})

describe("DesktopExternalLoginPage", () => {
  it("redirects immediately to /login if opened inside Electron", async () => {
    window.catspeakDesktop = { isDesktop: true }
    mounted = await renderPage()
    expect(mounted.container.textContent).toContain("LoginRoute")
    expect(harness.createCode).not.toHaveBeenCalled()
  })

  it("renders GoogleSignInButton with skipAutoNavigate when unauthenticated and auto-handoffs after fresh login", async () => {
    harness.createCode.mockReturnValue({
      unwrap: () => Promise.resolve({ code: "fresh-code-123" }),
    })

    mounted = await renderPage(
      "/desktop/login?lang=vi&next=%2Fworkspace%2Fdashboard",
    )

    const gisBtn = mounted.container.querySelector('[data-testid="mock-gis-button"]')
    expect(gisBtn).toBeTruthy()
    expect(gisBtn.getAttribute("data-skip-auto-navigate")).toBe("true")
    expect(harness.createCode).not.toHaveBeenCalled()

    await act(async () => gisBtn.click())
    await act(async () => {})

    expect(harness.createCode).toHaveBeenCalledWith({
      purpose: "auth",
      lang: "vi",
      nextPath: "/workspace/dashboard",
    })
    expect(window.location.assign).toHaveBeenCalledWith(
      "catspeak-staging://auth?code=fresh-code-123&lang=vi&next=%2Fworkspace%2Fdashboard",
    )
    expect(mounted.container.textContent).toContain("Opening CatSpeak Desktop")
  })

  it("requires explicit confirmation for pre-authenticated users (CSRF guard — no silent handoff)", async () => {
    harness.authState = {
      token: "jwt-alice",
      isAuthenticated: true,
      user: {
        fullName: "Alice Teacher",
        email: "alice@test.com",
        accountType: "Teacher",
      },
    }
    harness.createCode.mockReturnValue({
      unwrap: () => Promise.resolve({ code: "confirmed-code-77" }),
    })

    mounted = await renderPage("/desktop/login?lang=en")

    expect(harness.createCode).not.toHaveBeenCalled()
    expect(window.location.assign).not.toHaveBeenCalled()
    expect(mounted.container.textContent).toContain("Alice Teacher")
    expect(mounted.container.textContent).toContain("Teacher")

    const confirmBtn = [...mounted.container.querySelectorAll("button")].find(
      (btn) => btn.textContent.includes("Continue to CatSpeak Desktop"),
    )
    expect(confirmBtn).toBeTruthy()
    await act(async () => confirmBtn.click())
    await act(async () => {})

    expect(harness.createCode).toHaveBeenCalledWith({
      purpose: "auth",
      lang: "en",
    })
    expect(window.location.assign).toHaveBeenCalledWith(
      "catspeak-staging://auth?code=confirmed-code-77&lang=en",
    )
  })

  it("fails closed when release protocolScheme is invalid/unavailable", async () => {
    vi.stubEnv("VITE_DESKTOP_PROTOCOL", "")
    harness.authState = {
      token: "jwt-bob",
      isAuthenticated: true,
      user: { fullName: "Bob", accountType: "Student" },
    }
    harness.release = { data: null, isLoading: false, isError: true }

    mounted = await renderPage("/desktop/login?lang=vi")

    expect(mounted.container.textContent).toContain("Release protocol unavailable")
    const confirmBtn = [...mounted.container.querySelectorAll("button")].find(
      (btn) => btn.textContent.includes("Continue to CatSpeak Desktop"),
    )
    expect(confirmBtn?.disabled).toBe(true)
    expect(harness.createCode).not.toHaveBeenCalled()
  })

  it("handles 429 rate-limit and 403 disabled errors cleanly", async () => {
    harness.authState = {
      token: "jwt-bob",
      isAuthenticated: true,
      user: { fullName: "Bob", accountType: "Student" },
    }
    harness.createCode.mockReturnValue({
      unwrap: () => Promise.reject({ status: 429, data: {} }),
    })

    mounted = await renderPage("/desktop/login?lang=vi")
    const findConfirmBtn = () =>
      [...mounted.container.querySelectorAll("button")].find((btn) =>
        btn.textContent.includes("Continue to CatSpeak Desktop"),
      )

    await act(async () => findConfirmBtn().click())
    await act(async () => {})
    expect(mounted.container.textContent).toContain("Rate limited error")

    harness.createCode.mockReturnValue({
      unwrap: () =>
        Promise.reject({
          status: 403,
          data: { errorCode: "AUTH_DESKTOP_ROOM_NOT_ALLOWED" },
        }),
    })
    await act(async () => findConfirmBtn().click())
    await act(async () => {})
    expect(mounted.container.textContent).toContain("Desktop sign-in disabled")
  })

  it("syncs UI language when an explicit valid ?lang= differs from current language", async () => {
    harness.language = "vi"
    mounted = await renderPage("/desktop/login?lang=en&next=%2Fworkspace%2Fdashboard")
    expect(harness.setLanguage).toHaveBeenCalledWith("en")
  })

  it("does not override current UI language when ?lang= is missing or invalid", async () => {
    harness.language = "ja"
    mounted = await renderPage("/desktop/login?lang=fr")
    expect(harness.setLanguage).not.toHaveBeenCalled()
  })
})
