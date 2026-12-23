// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import ControlBar from "./ControlBar"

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
  useGetRoomCoHostQuery: () => ({ data: undefined }),
  useGetRoomStateQuery: () => ({ data: { settings: {} } }),
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => ({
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
    id: 1,
    isVoiceRestricted: false,
    showChat: false,
    setShowChat: vi.fn(),
    unreadRoomChat: 0,
    unreadAiChat: 0,
  }),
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
})
