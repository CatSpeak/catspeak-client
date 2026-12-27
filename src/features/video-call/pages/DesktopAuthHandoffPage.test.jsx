// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  exchange: vi.fn(),
  dispatch: vi.fn(),
}))

vi.mock("react-redux", () => ({
  useDispatch: () => harness.dispatch,
}))

vi.mock("@/store/api/authApi", () => ({
  useExchangeDesktopLaunchCodeMutation: () => [harness.exchange],
}))

vi.mock("@/store/api/baseApi", () => ({
  baseApi: {
    util: { resetApiState: () => ({ type: "baseApi/resetApiState" }) },
  },
}))

vi.mock("@/store/api/social/socialApi", () => ({
  socialApi: {
    util: { resetApiState: () => ({ type: "socialApi/resetApiState" }) },
  },
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      rooms: {
        desktopHandoff: {
          badge: "DESKTOP",
          title: "Handoff",
          exchanging: "Exchanging",
          redirecting: "Redirecting",
          redirectingApp: "Opening desktop app",
          invalidTitle: "Invalid",
          invalidMessage: "Invalid message",
          expiredTitle: "Expired",
          expiredMessage: "Expired message",
          usedTitle: "Used",
          usedMessage: "Used message",
          notAllowedTitle: "Room blocked",
          notAllowedMessage: "Open the room in your browser",
          openWebRoom: "Open on web",
          rateLimitedTitle: "Rate limited",
          rateLimitedMessage: "Slow down",
          networkTitle: "Network",
          networkMessage: "Network message",
          serverTitle: "Server",
          serverMessage: "Server message",
          unknownTitle: "Unknown",
          unknownMessage: "Unknown message",
          retry: "Retry",
          trySignInAgain: "Try signing in again",
          backToLogin: "Back to login",
          backToRoom: "Back to room",
          backToHome: "Back home",
          newCodeHint: "Get a new code",
        },
      },
    },
  }),
}))

import DesktopAuthHandoffPage from "./DesktopAuthHandoffPage"

const RouteProbe = ({ label }) => {
  const loc = useLocation()
  return (
    <div
      data-testid="route-probe"
      data-route-state={JSON.stringify(loc.state)}
    >
      {label}
    </div>
  )
}

const readRouteState = (container) => {
  const probe = container.querySelector('[data-testid="route-probe"]')
  return probe ? JSON.parse(probe.getAttribute("data-route-state")) : undefined
}

const renderPage = async (searchOrCode) => {
  const url = String(searchOrCode).startsWith("?")
    ? `/desktop/handoff${searchOrCode}`
    : `/desktop/handoff?code=${searchOrCode}&roomId=room_1&lang=vi`
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/desktop/handoff" element={<DesktopAuthHandoffPage />} />
          <Route path="/:lang/meet/:id" element={<RouteProbe label="Meeting" />} />
          <Route path="/workspace/dashboard" element={<RouteProbe label="TeacherDashboard" />} />
          <Route path="/:lang/community" element={<RouteProbe label="Community" />} />
          <Route path="/login" element={<RouteProbe label="Login" />} />
        </Routes>
      </MemoryRouter>,
    )
  })
  await act(async () => {})
  return { container, root }
}

let mounted = null

beforeEach(() => {
  harness.exchange.mockReset()
  harness.dispatch.mockReset()
})

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
  delete window.catspeakDesktop
})

describe("DesktopAuthHandoffPage", () => {
  it("maps AUTH_DESKTOP_ROOM_NOT_ALLOWED to a non-retryable web escape hatch", async () => {
    harness.exchange.mockReturnValue({
      unwrap: () =>
        Promise.reject({
          status: 403,
          data: { errorCode: "AUTH_DESKTOP_ROOM_NOT_ALLOWED" },
        }),
    })
    const openWebRoom = vi.fn().mockResolvedValue({ ok: true })
    window.catspeakDesktop = { openWebRoom }
    const replaceState = vi
      .spyOn(window.history, "replaceState")
      .mockImplementation(() => {})

    mounted = await renderPage("not-allowed-code-123")
    await act(async () => {})

    expect(replaceState).toHaveBeenCalledWith(null, "", "/desktop/handoff")
    expect(mounted.container.textContent).toContain("Room blocked")
    expect(mounted.container.textContent).not.toContain("Retry")

    const webButton = [...mounted.container.querySelectorAll("button")].find(
      (node) => node.textContent.includes("Open on web"),
    )
    expect(webButton).toBeTruthy()
    await act(async () => webButton.click())
    expect(openWebRoom).toHaveBeenCalledWith({ roomId: "room_1", lang: "vi" })

    replaceState.mockRestore()
  })

  it("stores credentials and resets both API caches after a successful exchange", async () => {
    harness.exchange.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          token: "jwt",
          refreshToken: "refresh",
          user: { accountId: 7 },
        }),
    })

    mounted = await renderPage("success-code-456")
    await act(async () => {})

    const actionTypes = harness.dispatch.mock.calls.map(([action]) => action?.type)
    expect(actionTypes).toContain("auth/setCredentials")
    expect(actionTypes).toContain("baseApi/resetApiState")
    expect(actionTypes).toContain("socialApi/resetApiState")
    expect(mounted.container.textContent).toContain("Meeting")
    expect(readRouteState(mounted.container)).toEqual({
      fromDesktopRoomHandoff: true,
    })
  })

  it("exchanges purpose=auth, routes Teacher to /workspace/dashboard, and NEVER sets fromDesktopRoomHandoff", async () => {
    harness.exchange.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          token: "jwt-auth",
          refreshToken: "rt-auth",
          user: { accountId: 9, accountType: "Teacher" },
        }),
    })

    mounted = await renderPage("?purpose=auth&code=auth-code-99&lang=vi")
    await act(async () => {})

    expect(harness.exchange).toHaveBeenCalledWith({
      code: "auth-code-99",
      purpose: "auth",
      lang: "vi",
    })
    expect(mounted.container.textContent).toContain("TeacherDashboard")
    expect(readRouteState(mounted.container)).toBeNull()
  })

  it("never sets fromDesktopRoomHandoff when purpose=auth targets a /meet/ next path (F2)", async () => {
    harness.exchange.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          token: "jwt-auth",
          refreshToken: "rt-auth",
          user: { accountId: 10, accountType: "Student" },
        }),
    })

    mounted = await renderPage(
      "?purpose=auth&code=auth-meet-code&lang=vi&next=%2Fvi%2Fmeet%2F999",
    )
    await act(async () => {})

    expect(mounted.container.textContent).toContain("Meeting")
    expect(readRouteState(mounted.container)).toBeNull()
  })

  it("unconditionally scrubs URL history even on invalid handoff links and skips API (F3)", async () => {
    const replaceState = vi
      .spyOn(window.history, "replaceState")
      .mockImplementation(() => {})

    mounted = await renderPage(
      "?purpose=auth&code=leaked-code&lang=vi&next=//evil.com",
    )
    await act(async () => {})

    expect(replaceState).toHaveBeenCalledWith(null, "", "/desktop/handoff")
    expect(harness.exchange).not.toHaveBeenCalled()
    expect(mounted.container.textContent).toContain("Invalid")
    expect(mounted.container.textContent).toContain("Try signing in again")
    expect(mounted.container.textContent).toContain("Back to login")
    expect(mounted.container.textContent).not.toContain("Open on web")

    replaceState.mockRestore()
  })

  it("calls auth.openExternalLogin when clicking Try signing in again on auth handoff error", async () => {
    const openExternalLogin = vi.fn().mockResolvedValue({ ok: true })
    window.catspeakDesktop = { auth: { openExternalLogin } }
    harness.exchange.mockReturnValue({
      unwrap: () =>
        Promise.reject({
          status: 400,
          data: { errorCode: "AUTH_DESKTOP_LAUNCH_CODE_EXPIRED" },
        }),
    })

    mounted = await renderPage("?purpose=auth&code=expired-auth&lang=en")
    await act(async () => {})

    const retrySignInBtn = [...mounted.container.querySelectorAll("button")].find(
      (node) => node.textContent.includes("Try signing in again"),
    )
    expect(retrySignInBtn).toBeTruthy()
    await act(async () => retrySignInBtn.click())

    expect(openExternalLogin).toHaveBeenCalledWith({ lang: "en" })
  })
})
