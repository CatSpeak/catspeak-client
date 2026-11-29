// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { MemoryRouter, Route, Routes } from "react-router-dom"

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
          backToRoom: "Back to room",
          backToHome: "Back home",
          newCodeHint: "Get a new code",
        },
      },
    },
  }),
}))

import DesktopAuthHandoffPage from "./DesktopAuthHandoffPage"

const renderPage = async (code) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(
      <MemoryRouter
        initialEntries={[
          `/desktop/handoff?code=${code}&roomId=room_1&lang=vi`,
        ]}
      >
        <Routes>
          <Route path="/desktop/handoff" element={<DesktopAuthHandoffPage />} />
          <Route path="/:lang/meet/:id" element={<div>Meeting</div>} />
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
  })
})
