// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import ControlBar from "./ControlBar"

const contextState = vi.hoisted(() => ({
  value: null,
  coHostArgs: [],
  roomStateArgs: [],
  coHostData: undefined,
  roomStateData: { settings: {} },
  toastError: vi.fn(),
}))

vi.mock("react-hot-toast", () => ({
  default: { error: (...args) => contextState.toastError(...args) },
  toast: { error: (...args) => contextState.toastError(...args) },
}))

vi.mock("react-redux", () => ({
  useSelector: (selector) =>
    selector({
      videoCall: {
        isBreakoutActive: false,
        parentSessionId: null,
      },
    }),
}))

vi.mock("@/store/api/livekitApi", () => ({
  useRaiseHandMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/store/api/roomsApi", () => ({
  useGetBreakoutStatusQuery: () => ({ data: undefined }),
  useGetRoomCoHostQuery: (arg, opts) => {
    contextState.coHostArgs.push({ arg, opts })
    return { data: contextState.coHostData }
  },
  useGetRoomStateQuery: (arg, opts) => {
    contextState.roomStateArgs.push({ arg, opts })
    return { data: contextState.roomStateData }
  },
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => contextState.value,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}))

vi.mock("./ControlBarMoreMenu", () => ({
  default: () => <div data-testid="more-menu" />,
}))

vi.mock("./RightSideControls", () => ({
  default: () => <div data-testid="right-side-controls" />,
}))

vi.mock("./RecordingButton", () => ({
  default: () => <div data-testid="recording-button" />,
}))

vi.mock("./StopRecordingModal", () => ({
  default: () => null,
}))

vi.mock("./LeaveCallModal", () => ({
  default: () => null,
}))

describe("ControlBar layout", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    contextState.coHostArgs = []
    contextState.roomStateArgs = []
    contextState.coHostData = undefined
    contextState.roomStateData = { settings: {} }
    contextState.toastError.mockClear()
    contextState.value = {
      micOn: false,
      cameraOn: false,
      isLocalScreenShare: true,
      isTogglingMic: false,
      isTogglingCam: false,
      isTogglingScreenShare: false,
      canShareScreen: true,
      showBreakout: false,
      setShowBreakout: vi.fn(),
      handleToggleMic: vi.fn(),
      handleToggleCam: vi.fn(),
      handleToggleScreenShare: vi.fn(),
      handleLeaveSession: vi.fn(),
      showLeaveModal: false,
      promptLeaveCall: vi.fn(),
      cancelLeaveCall: vi.fn(),
      isRecording: false,
      isTogglingRecording: false,
      handleToggleRecording: vi.fn(),
      showStopModal: false,
      confirmStopRecording: vi.fn(),
      cancelStopRecording: vi.fn(),
      isHandRaised: false,
      sessionId: "s-1",
      room: { id: 1, roomType: "Public" },
      lkRoom: null,
      user: { accountId: 10 },
      isAISession: false,
      isHost: false,
      apiRoomId: 1,
      id: 1,
      isVoiceRestricted: false,
      showChat: false,
      setShowChat: vi.fn(),
      unreadRoomChat: 0,
      unreadAiChat: 0,
    }
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
  })

  it("uses safe-area padding on all viewports without md:pb-0 or rigid calc height", () => {
    act(() => {
      root.render(<ControlBar />)
    })

    const bar = container.firstElementChild
    expect(bar.className).toContain(
      "pb-[calc(0.25rem+env(safe-area-inset-bottom,0px))]",
    )
    expect(bar.className).not.toContain("md:pb-0")
    expect(bar.className).not.toContain(
      "h-[calc(56px+env(safe-area-inset-bottom,0px))]",
    )
    expect(bar.className).not.toContain("z-20")
  })

  it("aligns centered controls and RightSideControls inside an inner min-h-[48px] row", () => {
    act(() => {
      root.render(<ControlBar />)
    })

    const bar = container.firstElementChild
    const row = bar.firstElementChild
    const rightControls = container.querySelector(
      '[data-testid="right-side-controls"]',
    )

    expect(row.className).toContain("min-h-[48px]")
    expect(row.className).toContain("relative")
    expect(row.contains(rightControls)).toBe(true)
    expect(rightControls.parentElement.className).toContain("right-0")
  })

  it("never passes class-<id> to coHost or roomState queries", () => {
    contextState.value.apiRoomId = null
    contextState.value.id = "class-42"
    contextState.value.room = { id: "class-42", roomType: "Class" }

    act(() => {
      root.render(<ControlBar />)
    })

    expect(contextState.coHostArgs.at(-1)).toEqual({ arg: null, opts: { skip: true } })
    expect(contextState.roomStateArgs.at(-1)).toEqual({ arg: null, opts: { skip: true } })
  })

  it("keeps bottom ControlBar clean without screen-share-video-mode-toggle or network-status-trigger", () => {
    act(() => {
      root.render(<ControlBar />)
    })

    expect(
      container.querySelector('[data-testid="screen-share-video-mode-toggle"]'),
    ).toBeNull()
    expect(
      container.querySelector('[data-testid="network-status-trigger"]'),
    ).toBeNull()
  })

  it("enforces allowSelfUnmute, allowSelfCamera, isVoiceRestricted, and host/co-host override via shared hook", () => {
    contextState.roomStateData = {
      settings: { allowSelfUnmute: false, allowSelfCamera: false },
    }
    contextState.coHostData = { coHostAccountId: 10, permissions: [] }

    act(() => {
      root.render(<ControlBar />)
    })

    const micBtn = container.querySelector('button[aria-pressed]')
    const buttons = Array.from(container.querySelectorAll('button[aria-pressed]'))
    expect(buttons.length).toBeGreaterThanOrEqual(2)
    const [micButton, camButton] = buttons
    expect(micButton).toBe(micBtn)
    expect(micButton.disabled).toBe(true)

    act(() => {
      camButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(contextState.toastError).toHaveBeenCalledTimes(1)
    expect(contextState.value.handleToggleCam).not.toHaveBeenCalled()

    // Co-host with allow_self_unmute + allow_self_camera bypasses both locks
    contextState.coHostData = {
      coHostAccountId: 10,
      permissions: ["allow_self_unmute", "allow_self_camera"],
    }
    act(() => {
      root.render(<ControlBar />)
    })
    const [unlockedMic, unlockedCam] = Array.from(
      container.querySelectorAll('button[aria-pressed]'),
    )
    expect(unlockedMic.disabled).toBe(false)

    act(() => {
      unlockedMic.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      unlockedCam.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(contextState.value.handleToggleMic).toHaveBeenCalledTimes(1)
    expect(contextState.value.handleToggleCam).toHaveBeenCalledTimes(1)

    // Voice restriction still blocks mic even with allow_self_unmute
    contextState.value.isVoiceRestricted = true
    act(() => {
      root.render(<ControlBar />)
    })
    const [restrictedMic] = Array.from(
      container.querySelectorAll('button[aria-pressed]'),
    )
    expect(restrictedMic.disabled).toBe(true)
  })
})
