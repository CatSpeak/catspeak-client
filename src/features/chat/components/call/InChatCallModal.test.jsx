// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  localParticipant: {
    identity: "user-1",
    setMicrophoneEnabled: vi.fn().mockResolvedValue(undefined),
    setCameraEnabled: vi.fn().mockResolvedValue(undefined),
    setScreenShareEnabled: vi.fn().mockResolvedValue(undefined),
  },
  isScreenShareEnabled: false,
}))

vi.mock("@livekit/components-react", () => ({
  LiveKitRoom: ({ children }) => <div data-testid="lk-room">{children}</div>,
  RoomAudioRenderer: () => null,
  useParticipants: () => [harness.localParticipant],
  useLocalParticipant: () => ({
    isMicrophoneEnabled: true,
    isCameraEnabled: false,
    isScreenShareEnabled: harness.isScreenShareEnabled,
    localParticipant: harness.localParticipant,
  }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      chat: { call: { videoCall: "Video Call", voiceCall: "Voice Call" } },
      rooms: {
        videoCall: {
          screenShare: {
            error: "Share failed",
            picker: {
              title: "Choose what to share",
              share: "Share",
              cancel: "Cancel",
              screens: "Screens",
              windows: "Windows",
            },
          },
        },
      },
    },
  }),
}))

vi.mock("react-hot-toast", () => ({
  default: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}))

vi.mock("./ParticipantVideoTile", () => ({
  default: () => <div data-testid="participant-tile" />,
}))

vi.mock("./RingingPlaceholderTile", () => ({
  default: () => <div data-testid="ringing-tile" />,
}))

vi.mock("./CallTopBar", () => ({
  default: () => <div data-testid="call-top-bar" />,
}))

vi.mock("./CallBottomDock", () => ({
  default: ({ toggleScreenShare, isScreenShareEnabled }) => (
    <button
      type="button"
      data-testid="toggle-screen-share"
      data-sharing={String(Boolean(isScreenShareEnabled))}
      onClick={toggleScreenShare}
    >
      Share Screen
    </button>
  ),
}))

vi.mock("@/features/video-call/components/DesktopScreenPickerModal", () => ({
  default: ({ open, onConfirm, onClose, sources, overlayClassName }) =>
    open ? (
      <div
        data-testid="desktop-screen-picker"
        data-overlay-class={overlayClassName}
      >
        <button
          type="button"
          data-testid="picker-confirm"
          onClick={() => onConfirm?.(sources[0])}
        >
          Confirm Share
        </button>
        <button
          type="button"
          data-testid="picker-cancel"
          onClick={() => onClose?.()}
        >
          Cancel Share
        </button>
      </div>
    ) : null,
}))

import InChatCallModal from "./InChatCallModal"

let mounted = null

const renderModal = async (props = {}) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(
      <InChatCallModal
        open={true}
        onClose={vi.fn()}
        onEndCall={vi.fn()}
        callSession={{
          token: "lk-token",
          roomName: "chat-room-9",
          callId: "sess-77",
          callType: "video",
        }}
        conversation={{ id: 9, name: "Class Chat", isGroup: true }}
        currentUser={{ accountId: 1 }}
        {...props}
      />,
    )
  })
  await act(async () => {})
  return { container, root }
}

beforeEach(() => {
  harness.isScreenShareEnabled = false
  harness.localParticipant.setScreenShareEnabled.mockReset()
  harness.localParticipant.setScreenShareEnabled.mockResolvedValue(undefined)
})

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
  document.body.innerHTML = ""
  delete window.catspeakDesktop
})

describe("InChatCallModal desktop screen share & call.setActive", () => {
  it("reports call.setActive on mount and clears on unmount, and uses DesktopScreenPickerModal with audio:false on darwin", async () => {
    const setActive = vi.fn().mockResolvedValue({ ok: true })
    const getScreenSources = vi.fn().mockResolvedValue({
      ok: true,
      sources: [
        {
          id: "screen:1:0",
          name: "Built-in Display",
          type: "screen",
          displayId: "1",
          thumbnailDataUrl: "",
        },
      ],
    })
    const selectScreenSource = vi.fn().mockResolvedValue({ ok: true })
    const clearScreenSource = vi.fn().mockResolvedValue({ ok: true })

    window.catspeakDesktop = {
      isDesktop: true,
      platform: "darwin",
      getScreenSources,
      selectScreenSource,
      clearScreenSource,
      call: { setActive },
    }

    mounted = await renderModal()

    expect(setActive).toHaveBeenCalledWith({
      active: true,
      roomId: "chat-room-9",
      sessionId: "sess-77",
      isRecording: false,
    })

    const shareBtn = document.querySelector('[data-testid="toggle-screen-share"]')
    await act(async () => shareBtn.click())
    await act(async () => {})

    const picker = document.querySelector('[data-testid="desktop-screen-picker"]')
    expect(picker).toBeTruthy()
    expect(picker.getAttribute("data-overlay-class")).toBe("z-[1350]")
    expect(getScreenSources).toHaveBeenCalledTimes(1)

    const confirmBtn = document.querySelector('[data-testid="picker-confirm"]')
    await act(async () => confirmBtn.click())
    await act(async () => {})

    expect(selectScreenSource).toHaveBeenCalledWith({
      sourceId: "screen:1:0",
      audio: false,
    })
    expect(harness.localParticipant.setScreenShareEnabled).toHaveBeenCalledWith(
      true,
      { audio: false, contentHint: "detail" },
    )

    // Unmount clears screen source and marks call inactive
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
    mounted = null

    expect(clearScreenSource).toHaveBeenCalled()
    expect(setActive).toHaveBeenLastCalledWith({ active: false })
  })

  it("clears pending screen source on picker cancel and on share failure", async () => {
    const clearScreenSource = vi.fn().mockResolvedValue({ ok: true })
    const selectScreenSource = vi.fn().mockResolvedValue({ ok: true })
    window.catspeakDesktop = {
      isDesktop: true,
      platform: "win32",
      getScreenSources: vi.fn().mockResolvedValue({
        ok: true,
        sources: [{ id: "window:10:0", name: "Slides", type: "window" }],
      }),
      selectScreenSource,
      clearScreenSource,
    }

    mounted = await renderModal()
    clearScreenSource.mockClear()

    // Cancel flow
    await act(async () =>
      document.querySelector('[data-testid="toggle-screen-share"]').click(),
    )
    await act(async () => {})
    await act(async () =>
      document.querySelector('[data-testid="picker-cancel"]').click(),
    )
    expect(clearScreenSource).toHaveBeenCalledTimes(1)

    // Error flow
    clearScreenSource.mockClear()
    harness.localParticipant.setScreenShareEnabled.mockRejectedValueOnce(
      new Error("capture denied"),
    )
    await act(async () =>
      document.querySelector('[data-testid="toggle-screen-share"]').click(),
    )
    await act(async () => {})
    await act(async () =>
      document.querySelector('[data-testid="picker-confirm"]').click(),
    )
    await act(async () => {})

    expect(selectScreenSource).toHaveBeenCalledWith({
      sourceId: "window:10:0",
      audio: true,
    })
    expect(clearScreenSource).toHaveBeenCalledTimes(1)
  })

  it("uses direct LiveKit setScreenShareEnabled on Web without desktop picker", async () => {
    mounted = await renderModal()

    await act(async () =>
      document.querySelector('[data-testid="toggle-screen-share"]').click(),
    )
    await act(async () => {})

    expect(document.querySelector('[data-testid="desktop-screen-picker"]')).toBeNull()
    expect(harness.localParticipant.setScreenShareEnabled).toHaveBeenCalledWith(
      true,
    )
  })
})
