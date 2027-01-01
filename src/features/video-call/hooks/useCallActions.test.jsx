// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const dispatch = vi.hoisted(() => vi.fn())
const navigate = vi.hoisted(() => vi.fn())
const toastSuccess = vi.hoisted(() => vi.fn())
const toastError = vi.hoisted(() => vi.fn())
const toastCustom = vi.hoisted(() => vi.fn())
const toastDismiss = vi.hoisted(() => vi.fn())

vi.mock("react-redux", () => ({ useDispatch: () => dispatch }))
vi.mock("@/store/api/moderationApi", () => ({
  useMaskTextMutation: () => [vi.fn()],
}))
vi.mock("@/store/api/roomsApi", () => ({
  useCreateRoomInviteLinkMutation: () => [vi.fn()],
}))
vi.mock("@/store/slices/videoCallSlice", () => ({
  setPiP: (value) => ({ type: "setPiP", payload: value }),
  setPipFallbackMode: (value) => ({ type: "setPipFallbackMode", payload: value }),
  setPipTrigger: (value) => ({ type: "setPipTrigger", payload: value }),
  leaveCall: () => ({ type: "leaveCall" }),
}))
vi.mock("./useNavigateRef", () => ({ getNavigate: () => navigate }))
vi.mock("react-hot-toast", () => ({
  toast: {
    success: toastSuccess,
    error: toastError,
    custom: toastCustom,
    dismiss: toastDismiss,
  },
}))

import { useCallActions } from "./useCallActions"

const t = {
  rooms: {
    videoCall: {
      pipActivated: "Đã bật Hình trong Hình",
      pipFallback:
        "Trình duyệt đã chặn Hình trong Hình — đang hiển thị trình phát mini trong ứng dụng.",
      pipNotAvailable: "Hình trong Hình không khả dụng trong môi trường này.",
    },
  },
}

const makeCover = (screenShareOverrides = {}, actionOverrides = {}) => {
  const capture = vi.fn()
  const Probe = ({
    screenShareProps = screenShareOverrides,
    hookProps = actionOverrides,
  }) => {
    const actions = useCallActions({
      t,
      language: "en",
      isPiP: false,
      callInfo: { callPath: "/en/meet/room-1" },
      toggleAudioFn: vi.fn(),
      toggleVideoFn: vi.fn(),
      leaveMeetingFn: vi.fn(),
      screenShareState: {
        isLocalScreenShare: false,
        toggleScreenShare: vi.fn(),
        confirmTakeoverScreenShare: vi.fn(),
        ...screenShareProps,
      },
      chatSend: vi.fn(),
      setActiveSidePanel: vi.fn(),
      ...hookProps,
    })
    useEffect(() => {
      capture(actions)
    }, [actions])
    return null
  }
  return { capture, Probe }
}

describe("ISS-85: enterPiP never silently no-ops", () => {
  let container
  let root

  beforeEach(() => {
    dispatch.mockClear()
    navigate.mockClear()
    toastSuccess.mockClear()
    toastError.mockClear()
    toastCustom.mockClear()
    toastDismiss.mockClear()
    delete window.documentPictureInPicture
    delete window.__pipWindow
    delete window.__activePipWindow

    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    document.body.innerHTML = ""
    delete window.documentPictureInPicture
    delete window.catspeakDesktop
    delete window.__pipWindow
    delete window.__activePipWindow
    vi.restoreAllMocks()
  })

  const renderHook = async (
    screenShareOverrides = {},
    actionOverrides = {},
  ) => {
    const { capture, Probe } = makeCover(screenShareOverrides, actionOverrides)
    await act(async () => {
      root.render(<Probe />)
    })
    return {
      actions: capture.mock.calls.at(-1)[0],
      rerender: async (nextScreenShare = {}, nextAction = {}) => {
        await act(async () => {
          root.render(
            <Probe
              screenShareProps={{
                ...screenShareOverrides,
                ...nextScreenShare,
              }}
              hookProps={{ ...actionOverrides, ...nextAction }}
            />,
          )
        })
        return capture.mock.calls.at(-1)[0]
      },
    }
  }

  it("returns to the community page through the in-app fallback when the window is already closed", async () => {
    window.documentPictureInPicture = {
      requestWindow: vi.fn().mockResolvedValue({ closed: true }),
    }
    const { actions } = await renderHook()

    await act(async () => {
      await actions.enterPiP("/en/community")
    })

    expect(dispatch).toHaveBeenCalledWith({
      type: "setPipFallbackMode",
      payload: true,
    })
    expect(dispatch).toHaveBeenCalledWith({ type: "setPiP", payload: true })
    expect(navigate).toHaveBeenCalledWith("/en/community")
    expect(toastSuccess).toHaveBeenCalledWith(
      t.rooms.videoCall.pipFallback,
      expect.any(Object),
    )
  })

  it("returns to the community page through the in-app fallback when requestWindow throws", async () => {
    window.documentPictureInPicture = {
      requestWindow: vi.fn().mockRejectedValue(new Error("denied")),
    }
    const { actions } = await renderHook()

    await act(async () => {
      await actions.enterPiP()
    })

    expect(dispatch).toHaveBeenCalledWith({
      type: "setPipFallbackMode",
      payload: true,
    })
    expect(navigate).toHaveBeenCalledWith("/en/community")
    expect(toastSuccess).toHaveBeenCalledWith(
      t.rooms.videoCall.pipFallback,
      expect.any(Object),
    )
  })

  it("activates PiP, shows the toast and keeps the explicit target", async () => {
    const pipWin = { closed: false }
    window.documentPictureInPicture = {
      requestWindow: vi.fn().mockResolvedValue(pipWin),
    }
    const { actions } = await renderHook()

    await act(async () => {
      await actions.enterPiP("/en/community")
    })

    expect(dispatch).toHaveBeenCalledWith({
      type: "setPipFallbackMode",
      payload: false,
    })
    expect(dispatch).toHaveBeenCalledWith({ type: "setPiP", payload: true })
    expect(navigate).toHaveBeenCalledWith("/en/community")
    expect(window.__activePipWindow).toBe(pipWin)
    expect(toastSuccess).toHaveBeenCalledWith(
      t.rooms.videoCall.pipActivated,
      expect.any(Object),
    )
  })

  it("opens the Electron floating PiP window without navigating away and supports silent auto-PiP", async () => {
    const pipWin = {
      closed: false,
      document: document.implementation.createHTMLDocument("pip"),
    }
    const focusMeeting = vi.fn().mockResolvedValue({ ok: true })
    const openSpy = vi.spyOn(window, "open").mockReturnValue(pipWin)
    window.catspeakDesktop = {
      isDesktop: true,
      supportsWindowPiP: true,
      focusMeeting,
    }

    const { actions } = await renderHook()
    expect(actions.isPiPSupported).toBe(true)

    await act(async () => {
      const ok = await actions.enterPiP("/en/community", { silent: true })
      expect(ok).toBe(true)
    })

    expect(openSpy).toHaveBeenCalledWith(
      "about:blank",
      "catspeak-pip",
      "width=400,height=300",
    )
    expect(window.__activePipWindow).toBe(pipWin)
    expect(dispatch).toHaveBeenCalledWith({
      type: "setPipTrigger",
      payload: "manual",
    })
    expect(dispatch).toHaveBeenCalledWith({
      type: "setPipFallbackMode",
      payload: false,
    })
    expect(dispatch).toHaveBeenCalledWith({ type: "setPiP", payload: true })
    expect(navigate).not.toHaveBeenCalled()
    expect(toastSuccess).not.toHaveBeenCalled()
    expect(toastError).not.toHaveBeenCalled()

    window.history.replaceState(null, "", "/en/meet/room-1")
    act(() => {
      actions.returnToCall()
    })

    expect(focusMeeting).toHaveBeenCalledTimes(1)
    expect(dispatch).toHaveBeenCalledWith({ type: "setPiP", payload: false })
    expect(navigate).not.toHaveBeenCalled()
  })

  it("auto-opens Document PiP silently without navigation or toast when screen share starts", async () => {
    const pipWin = { closed: false }
    window.documentPictureInPicture = {
      requestWindow: vi.fn().mockResolvedValue(pipWin),
    }
    const toggleScreenShare = vi.fn().mockResolvedValue(true)
    const { actions } = await renderHook({
      isLocalScreenShare: false,
      toggleScreenShare,
    })

    await act(async () => {
      await actions.handleToggleScreenShare()
    })

    expect(toggleScreenShare).toHaveBeenCalledTimes(1)
    expect(window.documentPictureInPicture.requestWindow).toHaveBeenCalledTimes(1)
    expect(dispatch).toHaveBeenCalledWith({
      type: "setPipFallbackMode",
      payload: false,
    })
    expect(dispatch).toHaveBeenCalledWith({ type: "setPiP", payload: true })
    expect(navigate).not.toHaveBeenCalled()
    expect(toastSuccess).not.toHaveBeenCalled()
    expect(toastError).not.toHaveBeenCalled()
  })

  it("stays silent without fallback navigation or toast when auto-PiP requestWindow rejects", async () => {
    window.documentPictureInPicture = {
      requestWindow: vi.fn().mockRejectedValue(new Error("user activation expired")),
    }
    const toggleScreenShare = vi.fn().mockResolvedValue(true)
    const { actions } = await renderHook({
      isLocalScreenShare: false,
      toggleScreenShare,
    })

    await act(async () => {
      await actions.handleToggleScreenShare()
    })

    expect(window.documentPictureInPicture.requestWindow).toHaveBeenCalledTimes(1)
    expect(dispatch).not.toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
    expect(toastSuccess).not.toHaveBeenCalled()
    expect(toastError).not.toHaveBeenCalled()
  })

  it("opens PiP in parallel via onCaptureReady before publishTrack resolves", async () => {
    const pipWin = { closed: false }
    window.documentPictureInPicture = {
      requestWindow: vi.fn().mockResolvedValue(pipWin),
    }

    let resolvePublish
    const publishDeferred = new Promise((res) => {
      resolvePublish = res
    })
    let requestCalledBeforePublishResolved = false

    const toggleScreenShare = vi.fn(async ({ onCaptureReady }) => {
      onCaptureReady()
      requestCalledBeforePublishResolved =
        window.documentPictureInPicture.requestWindow.mock.calls.length === 1
      await publishDeferred
      return true
    })

    const { actions } = await renderHook({
      isLocalScreenShare: false,
      toggleScreenShare,
    })

    let sharePromise
    await act(async () => {
      sharePromise = actions.handleToggleScreenShare()
    })

    expect(requestCalledBeforePublishResolved).toBe(true)
    expect(dispatch).toHaveBeenCalledWith({
      type: "setPipTrigger",
      payload: "auto-share",
    })
    expect(dispatch).toHaveBeenCalledWith({ type: "setPiP", payload: true })

    await act(async () => {
      resolvePublish(true)
      await sharePromise
    })
  })

  it("triggers auto-share PiP when handleConfirmTakeoverScreenShare runs", async () => {
    const pipWin = { closed: false }
    window.documentPictureInPicture = {
      requestWindow: vi.fn().mockResolvedValue(pipWin),
    }
    const confirmTakeoverScreenShare = vi.fn(async ({ onCaptureReady }) => {
      onCaptureReady?.()
      return true
    })

    const { actions } = await renderHook({
      isLocalScreenShare: false,
      confirmTakeoverScreenShare,
    })

    await act(async () => {
      await actions.handleConfirmTakeoverScreenShare()
    })

    expect(confirmTakeoverScreenShare).toHaveBeenCalledTimes(1)
    expect(dispatch).toHaveBeenCalledWith({
      type: "setPipTrigger",
      payload: "auto-share",
    })
    expect(dispatch).toHaveBeenCalledWith({ type: "setPiP", payload: true })
    expect(navigate).not.toHaveBeenCalled()
  })

  it("shows 1-click custom toast on auto-share NotAllowedError without navigating or calling toast.error", async () => {
    const notAllowed = new Error("Permission denied")
    notAllowed.name = "NotAllowedError"
    window.documentPictureInPicture = {
      requestWindow: vi.fn().mockRejectedValue(notAllowed),
    }
    const toggleScreenShare = vi.fn(async ({ onCaptureReady }) => {
      onCaptureReady?.()
      return true
    })

    const { actions } = await renderHook({
      isLocalScreenShare: false,
      toggleScreenShare,
    })

    await act(async () => {
      await actions.handleToggleScreenShare()
    })

    expect(toastCustom).toHaveBeenCalledTimes(1)
    expect(toastCustom).toHaveBeenCalledWith(expect.any(Function), {
      id: "pip-gesture-expired",
      duration: 8000,
    })
    expect(navigate).not.toHaveBeenCalled()
    expect(toastError).not.toHaveBeenCalled()
    expect(toastSuccess).not.toHaveBeenCalled()
  })

  it("auto-closes auto-share PiP when isLocalScreenShare transitions true -> false", async () => {
    const onClearShareAutoPiP = vi.fn()
    const { rerender } = await renderHook(
      { isLocalScreenShare: true },
      { isPiP: true, pipTrigger: "auto-share", onClearShareAutoPiP },
    )

    dispatch.mockClear()

    await rerender(
      { isLocalScreenShare: false },
      { isPiP: true, pipTrigger: "auto-share", onClearShareAutoPiP },
    )

    expect(onClearShareAutoPiP).toHaveBeenCalledTimes(1)
    expect(dispatch).toHaveBeenCalledWith({
      type: "setPipFallbackMode",
      payload: false,
    })
    expect(dispatch).toHaveBeenCalledWith({ type: "setPiP", payload: false })
  })

  it("stays silent without navigating or toasting when auto-tab requestWindow rejects", async () => {
    const err = new Error("Auto-PiP blocked")
    err.name = "NotAllowedError"
    window.documentPictureInPicture = {
      requestWindow: vi.fn().mockRejectedValue(err),
    }

    const { actions } = await renderHook()

    await act(async () => {
      const ok = await actions.enterPiP(undefined, {
        silent: true,
        trigger: "auto-tab",
      })
      expect(ok).toBe(false)
    })

    expect(dispatch).not.toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
    expect(toastSuccess).not.toHaveBeenCalled()
    expect(toastError).not.toHaveBeenCalled()
    expect(toastCustom).not.toHaveBeenCalled()
  })
})
