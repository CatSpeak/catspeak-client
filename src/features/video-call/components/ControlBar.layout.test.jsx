// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import ControlBar from "./ControlBar"

const contextState = vi.hoisted(() => ({
  value: null,
  coHostArgs: [],
  roomStateArgs: [],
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
    return { data: undefined }
  },
  useGetRoomStateQuery: (arg, opts) => {
    contextState.roomStateArgs.push({ arg, opts })
    return { data: { settings: {} } }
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

describe("ControlBar layout & ADR-0022 controls", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    contextState.coHostArgs = []
    contextState.roomStateArgs = []
    contextState.value = {
      micOn: false,
      cameraOn: false,
      isLocalScreenShare: false,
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
      screenShareVideoMode: false,
      setScreenShareVideoMode: vi.fn(),
      isDownlinkConstrained: false,
      tabHiddenPaused: false,
      disableVideoEffects: vi.fn(),
      uplinkGuard: {
        tier: 2,
        rttMs: 145,
        uplinkStatus: "poor",
        downlinkStatus: "good",
        cpuConstrained: true,
        cameraAutoPaused: true,
        reEnableCamera: vi.fn(),
      },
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

  it("opens NetworkStatusPopover with RTT, status, recovery actions, and >=44px touch targets", () => {
    act(() => {
      root.render(<ControlBar />)
    })

    const trigger = container.querySelector('[data-testid="network-status-trigger"]')
    expect(trigger).not.toBeNull()
    expect(trigger.className).toContain("min-h-[44px]")
    expect(trigger.className).toContain("min-w-[44px]")
    expect(trigger.getAttribute("aria-expanded")).toBe("false")

    act(() => {
      trigger.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const popover = container.querySelector('[data-testid="network-status-popover"]')
    expect(popover).not.toBeNull()
    expect(trigger.getAttribute("aria-expanded")).toBe("true")
    expect(
      popover.querySelector('[data-testid="network-rtt-value"]').textContent,
    ).toBe("145 ms")
    expect(popover.textContent).toContain("Tier 2")

    const buttons = Array.from(popover.querySelectorAll("button"))
    const disableBtn = buttons.find((b) =>
      b.textContent.includes("Disable effects"),
    )
    const reEnableBtn = buttons.find((b) =>
      b.textContent.includes("Re-enable camera"),
    )
    expect(disableBtn).toBeTruthy()
    expect(disableBtn.className).toContain("min-h-[44px]")
    expect(reEnableBtn).toBeTruthy()
    expect(reEnableBtn.className).toContain("min-h-[44px]")

    act(() => {
      disableBtn.click()
      reEnableBtn.click()
    })
    expect(contextState.value.disableVideoEffects).toHaveBeenCalled()
    expect(contextState.value.uplinkGuard.reEnableCamera).toHaveBeenCalled()

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
    })
    expect(
      container.querySelector('[data-testid="network-status-popover"]'),
    ).toBeNull()
  })

  it("renders >=44px screen-share video-mode toggle and calls setScreenShareVideoMode", () => {
    contextState.value.isLocalScreenShare = true
    act(() => {
      root.render(<ControlBar />)
    })

    const toggle = container.querySelector(
      '[data-testid="screen-share-video-mode-toggle"]',
    )
    expect(toggle).not.toBeNull()
    expect(toggle.className).toContain("min-h-[44px]")
    expect(toggle.getAttribute("aria-pressed")).toBe("false")

    act(() => {
      toggle.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(contextState.value.setScreenShareVideoMode).toHaveBeenCalledWith(true)
  })
})
