// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const storeMock = vi.hoisted(() => ({
  state: { videoCall: { isPiP: true } },
  dispatch: vi.fn(),
  getState: () => storeMock.state,
}))
const returnToCall = vi.hoisted(() => vi.fn())
const exitPiP = vi.hoisted(() => vi.fn())
const dismissShareAutoPiP = vi.hoisted(() => vi.fn())
const navigate = vi.hoisted(() => vi.fn())
const toastSuccess = vi.hoisted(() => vi.fn())
const prepareDocumentPipWindow = vi.hoisted(() => vi.fn())
const syncDocumentPipTheme = vi.hoisted(() => vi.fn())

vi.mock("@store", () => ({ store: storeMock }))
vi.mock("@/store/slices/videoCallSlice", () => ({
  setPiP: (value) => ({ type: "setPiP", payload: value }),
  setPipFallbackMode: (value) => ({ type: "setPipFallbackMode", payload: value }),
}))
vi.mock("@/features/video-call/utils/documentPipStyles", () => ({
  prepareDocumentPipWindow,
  syncDocumentPipTheme,
}))
vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => ({ returnToCall, exitPiP, dismissShareAutoPiP }),
}))
vi.mock("@/features/video-call/hooks/useNavigateRef", () => ({
  getNavigate: () => navigate,
}))
vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      rooms: {
        videoCall: {
          pipFallback:
            "Trình duyệt đã chặn Hình trong Hình — đang hiển thị trình phát mini trong ứng dụng.",
        },
      },
    },
    language: "en",
  }),
}))
vi.mock("react-hot-toast", () => ({
  toast: { success: toastSuccess },
}))

import DocumentPiPWindow from "./DocumentPiPWindow"

const makePipWindow = () => {
  const pipDocument = document.implementation.createHTMLDocument("pip")
  const pipWin = {
    closed: false,
    document: pipDocument,
    listeners: {},
    close: vi.fn(() => {
      pipWin.closed = true
    }),
    addEventListener: (type, handler) => {
      pipWin.listeners[type] = handler
    },
  }
  return pipWin
}

describe("ISS-85: premature Document PiP close falls back instead of returning silently", () => {
  let container
  let root
  let pipWin

  beforeEach(() => {
    storeMock.state = { videoCall: { isPiP: true } }
    storeMock.dispatch.mockClear()
    returnToCall.mockClear()
    exitPiP.mockClear()
    dismissShareAutoPiP.mockClear()
    navigate.mockClear()
    toastSuccess.mockClear()
    prepareDocumentPipWindow.mockClear()
    syncDocumentPipTheme.mockClear()
    delete window.__pipWindowPromise
    delete window.__activePipWindow
    delete window.__pipWindow

    pipWin = makePipWindow()
    window.documentPictureInPicture = {
      requestWindow: vi.fn().mockResolvedValue(pipWin),
    }

    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    document.body.innerHTML = ""
    delete window.documentPictureInPicture
    delete window.catspeakDesktop
    delete window.__activePipWindow
    delete window.__pipWindow
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  const renderPiP = async () => {
    await act(async () => {
      root.render(
        <DocumentPiPWindow>
          <span>call</span>
        </DocumentPiPWindow>,
      )
    })
  }

  it("shows the in-app fallback and leaves /meet when the OS window closes immediately", async () => {
    window.history.replaceState(null, "", "/en/meet/room-1")
    await renderPiP()
    expect(prepareDocumentPipWindow).toHaveBeenCalledWith(pipWin)
    expect(pipWin.listeners.pagehide).toBeTypeOf("function")

    pipWin.closed = true
    act(() => {
      pipWin.listeners.pagehide()
    })

    expect(storeMock.dispatch).toHaveBeenCalledWith({
      type: "setPipFallbackMode",
      payload: true,
    })
    expect(navigate).toHaveBeenCalledWith("/en/community")
    expect(toastSuccess).toHaveBeenCalledWith(
      "Trình duyệt đã chặn Hình trong Hình — đang hiển thị trình phát mini trong ứng dụng.",
      expect.any(Object),
    )
    expect(returnToCall).not.toHaveBeenCalled()
  })

  it("returns to the call when the user closes a window that was working", async () => {
    window.history.replaceState(null, "", "/en/community")
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"))
    await renderPiP()

    vi.setSystemTime(new Date("2026-01-01T00:00:02Z"))
    pipWin.closed = true
    act(() => {
      pipWin.listeners.pagehide()
    })

    expect(returnToCall).toHaveBeenCalledTimes(1)
    expect(storeMock.dispatch).not.toHaveBeenCalledWith({
      type: "setPipFallbackMode",
      payload: true,
    })
    expect(toastSuccess).not.toHaveBeenCalled()
  })

  it("supports Electron window PiP without documentPictureInPicture, prepares styles, and returns once", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"))
    delete window.documentPictureInPicture
    window.catspeakDesktop = { isDesktop: true, supportsWindowPiP: true }

    const desktopPipWin = makePipWindow()
    const openSpy = vi.spyOn(window, "open").mockReturnValue(desktopPipWin)

    await renderPiP()

    expect(openSpy).toHaveBeenCalledWith(
      "about:blank",
      "catspeak-pip",
      "width=400,height=300",
    )
    expect(prepareDocumentPipWindow).toHaveBeenCalledWith(desktopPipWin)
    expect(desktopPipWin.listeners.beforeunload).toBeTypeOf("function")
    expect(desktopPipWin.listeners.pagehide).toBeTypeOf("function")

    vi.setSystemTime(new Date("2026-01-01T00:00:02Z"))
    desktopPipWin.closed = true
    act(() => {
      desktopPipWin.listeners.beforeunload()
      desktopPipWin.listeners.pagehide()
    })

    expect(returnToCall).toHaveBeenCalledTimes(1)
  })

  it("resets silently via setPiP(false) without fallback/navigate/toast when auto-tab closes <500ms", async () => {
    storeMock.state = { videoCall: { isPiP: true, pipTrigger: "auto-tab" } }
    window.history.replaceState(null, "", "/en/meet/room-1")
    await renderPiP()

    pipWin.closed = true
    act(() => {
      pipWin.listeners.pagehide()
    })

    expect(storeMock.dispatch).toHaveBeenCalledWith({
      type: "setPiP",
      payload: false,
    })
    expect(storeMock.dispatch).not.toHaveBeenCalledWith({
      type: "setPipFallbackMode",
      payload: true,
    })
    expect(navigate).not.toHaveBeenCalled()
    expect(toastSuccess).not.toHaveBeenCalled()
    expect(returnToCall).not.toHaveBeenCalled()
    expect(window.__activePipWindow).toBeNull()
    expect(window.__pipWindow).toBeNull()
  })

  it("resets silently via setPiP(false) without fallback/navigate/toast when auto-share closes <500ms", async () => {
    storeMock.state = { videoCall: { isPiP: true, pipTrigger: "auto-share" } }
    window.history.replaceState(null, "", "/en/meet/room-1")
    await renderPiP()

    pipWin.closed = true
    act(() => {
      pipWin.listeners.pagehide()
    })

    expect(storeMock.dispatch).toHaveBeenCalledWith({
      type: "setPiP",
      payload: false,
    })
    expect(storeMock.dispatch).not.toHaveBeenCalledWith({
      type: "setPipFallbackMode",
      payload: true,
    })
    expect(navigate).not.toHaveBeenCalled()
    expect(toastSuccess).not.toHaveBeenCalled()
    expect(returnToCall).not.toHaveBeenCalled()
    expect(dismissShareAutoPiP).not.toHaveBeenCalled()
  })

  it("calls dismissShareAutoPiP and exitPiP without returnToCall on normal auto-share close while on /meet/", async () => {
    storeMock.state = { videoCall: { isPiP: true, pipTrigger: "auto-share" } }
    window.history.replaceState(null, "", "/en/meet/room-1")
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"))
    await renderPiP()

    vi.setSystemTime(new Date("2026-01-01T00:00:02Z"))
    pipWin.closed = true
    act(() => {
      pipWin.listeners.pagehide()
    })

    expect(dismissShareAutoPiP).toHaveBeenCalledTimes(1)
    expect(exitPiP).toHaveBeenCalledTimes(1)
    expect(returnToCall).not.toHaveBeenCalled()
  })
})
