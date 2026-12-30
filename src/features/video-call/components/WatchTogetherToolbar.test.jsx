// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  room: { creatorId: 7, roomType: "Custom" },
  user: { accountId: 99 },
  isHost: false,
  apiRoomId: 42,
  id: 42,
  micOn: false,
  cameraOn: false,
  isTogglingMic: false,
  isTogglingCam: false,
  isVoiceRestricted: false,
  handleToggleMic: vi.fn(),
  handleToggleCam: vi.fn(),
  coHostData: null,
  roomStateData: null,
  toastError: vi.fn(),
}))

vi.mock("react-hot-toast", () => ({
  default: { error: (...args) => harness.toastError(...args) },
  toast: { error: (...args) => harness.toastError(...args) },
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => ({
    room: harness.room,
    user: harness.user,
    isHost: harness.isHost,
    apiRoomId: harness.apiRoomId,
    id: harness.id,
    micOn: harness.micOn,
    cameraOn: harness.cameraOn,
    isTogglingMic: harness.isTogglingMic,
    isTogglingCam: harness.isTogglingCam,
    isVoiceRestricted: harness.isVoiceRestricted,
    handleToggleMic: harness.handleToggleMic,
    handleToggleCam: harness.handleToggleCam,
  }),
}))

vi.mock("@/store/api/roomsApi", () => ({
  useGetRoomCoHostQuery: () => ({ data: harness.coHostData }),
  useGetRoomStateQuery: () => ({ data: harness.roomStateData }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      rooms: {
        videoCall: {
          controls: {
            micOn: "Turn microphone on",
            micOff: "Turn microphone off",
            camOn: "Turn camera on",
            camOff: "Turn camera off",
          },
          participantList: {
            selfUnmuteBlocked: "Host disabled self-unmute.",
            selfCameraBlocked: "Host disabled self-camera.",
            voiceRestrictedBlocked: "You are voice-restricted.",
          },
        },
      },
    },
  }),
}))

import WatchTogetherToolbar from "./WatchTogetherToolbar"
import FullscreenMediaControls from "./FullscreenMediaControls"

const translations = {
  rooms: {
    videoCall: {
      watchTogether: {
        fullscreen: "Fullscreen",
        exitFullscreen: "Exit Fullscreen",
        play: "Play",
        pause: "Pause",
        mute: "Mute",
        unmute: "Unmute",
      },
    },
  },
}

let mounted = null

const mountToolbar = async (props = {}) => {
  const container = document.createElement("div")
  const mediaCard = document.createElement("div")
  container.appendChild(mediaCard)
  document.body.appendChild(container)
  const mediaRef = { current: mediaCard }
  const playerRef = {
    current: {
      getCurrentTime: () => 0,
      getDuration: () => 120,
      isMuted: () => false,
      getVolume: () => 100,
    },
  }
  const root = createRoot(mediaCard)
  await act(async () => {
    root.render(
      <WatchTogetherToolbar
        isHost={false}
        mediaTitle="Demo video"
        playerRef={playerRef}
        mediaRef={mediaRef}
        onChangeVideo={vi.fn()}
        onStop={vi.fn()}
        t={translations}
        {...props}
      />,
    )
  })
  return { container, mediaCard, mediaRef, root }
}

beforeEach(() => {
  harness.room = { creatorId: 7, roomType: "Custom" }
  harness.user = { accountId: 99 }
  harness.isHost = false
  harness.apiRoomId = 42
  harness.id = 42
  harness.micOn = false
  harness.cameraOn = false
  harness.isTogglingMic = false
  harness.isTogglingCam = false
  harness.isVoiceRestricted = false
  harness.handleToggleMic = vi.fn()
  harness.handleToggleCam = vi.fn()
  harness.coHostData = null
  harness.roomStateData = null
  harness.toastError = vi.fn()
})

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
  document.body.style.overflow = ""
  delete document.fullscreenElement
})

describe("WatchTogetherToolbar fullscreen mic & camera controls", () => {
  it("hides fullscreen media controls inline and renders them in pseudo-fullscreen for both viewer and host across room types", async () => {
    for (const roomType of ["Class", "Custom", "OneToOne", "Group"]) {
      for (const isHost of [false, true]) {
        harness.room = { creatorId: 7, roomType }
        harness.isHost = isHost
        mounted = await mountToolbar({ isHost })

        expect(
          mounted.mediaCard.querySelector(
            '[data-testid="fullscreen-media-controls"]',
          ),
        ).toBeNull()

        const fsButton = mounted.mediaCard.querySelector(
          'button[aria-label="Fullscreen"]',
        )
        await act(async () => {
          fsButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
        })

        expect(
          mounted.mediaCard.classList.contains("watch-pseudo-fullscreen"),
        ).toBe(true)

        const micBtn = mounted.mediaCard.querySelector(
          '[data-testid="fullscreen-mic-toggle"]',
        )
        const camBtn = mounted.mediaCard.querySelector(
          '[data-testid="fullscreen-cam-toggle"]',
        )
        expect(micBtn).not.toBeNull()
        expect(camBtn).not.toBeNull()
        expect(micBtn.className).toContain("min-h-[44px]")
        expect(micBtn.className).toContain("min-w-[44px]")

        const parentClick = vi.fn()
        mounted.container.addEventListener("click", parentClick)

        await act(async () => {
          micBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
          camBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
        })
        expect(harness.handleToggleMic).toHaveBeenCalledTimes(1)
        expect(harness.handleToggleCam).toHaveBeenCalledTimes(1)
        expect(parentClick).not.toHaveBeenCalled()

        await act(async () => mounted.root.unmount())
        mounted.container.remove()
        mounted = null
        harness.handleToggleMic.mockClear()
        harness.handleToggleCam.mockClear()
      }
    }
  })

  it("renders fullscreen media controls in native Fullscreen API mode and hides on exit", async () => {
    mounted = await mountToolbar({ isHost: true })
    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      get: () => mounted.mediaCard,
    })

    await act(async () => {
      document.dispatchEvent(new Event("fullscreenchange"))
    })
    expect(
      mounted.mediaCard.querySelector(
        '[data-testid="fullscreen-media-controls"]',
      ),
    ).not.toBeNull()

    delete document.fullscreenElement
    await act(async () => {
      document.dispatchEvent(new Event("fullscreenchange"))
    })
    expect(
      mounted.mediaCard.querySelector(
        '[data-testid="fullscreen-media-controls"]',
      ),
    ).toBeNull()
  })

  it("enforces host/co-host locks, voice restriction, and host/co-host override bypass", async () => {
    harness.roomStateData = {
      settings: { allowSelfUnmute: false, allowSelfCamera: false },
    }
    harness.coHostData = { coHostAccountId: 99, permissions: [] }

    mounted = await mountToolbar({ isHost: false })
    await act(async () => {
      mounted.mediaCard
        .querySelector('button[aria-label="Fullscreen"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    let micBtn = mounted.mediaCard.querySelector(
      '[data-testid="fullscreen-mic-toggle"]',
    )
    let camBtn = mounted.mediaCard.querySelector(
      '[data-testid="fullscreen-cam-toggle"]',
    )
    expect(micBtn.disabled).toBe(true)
    expect(micBtn.getAttribute("data-locked")).toBe("true")
    expect(camBtn.getAttribute("data-locked")).toBe("true")

    await act(async () => {
      camBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(harness.toastError).toHaveBeenCalledWith("Host disabled self-camera.")
    expect(harness.handleToggleCam).not.toHaveBeenCalled()

    // Grant co-host permissions -> bypasses both locks
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
    mounted = null

    harness.coHostData = {
      coHostAccountId: 99,
      permissions: ["allow_self_unmute", "allow_self_camera"],
    }
    mounted = await mountToolbar({ isHost: false })
    await act(async () => {
      mounted.mediaCard
        .querySelector('button[aria-label="Fullscreen"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    micBtn = mounted.mediaCard.querySelector(
      '[data-testid="fullscreen-mic-toggle"]',
    )
    camBtn = mounted.mediaCard.querySelector(
      '[data-testid="fullscreen-cam-toggle"]',
    )
    expect(micBtn.disabled).toBe(false)
    expect(micBtn.getAttribute("data-locked")).toBe("false")
    expect(camBtn.getAttribute("data-locked")).toBe("false")

    await act(async () => {
      micBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      camBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(harness.handleToggleMic).toHaveBeenCalledTimes(1)
    expect(harness.handleToggleCam).toHaveBeenCalledTimes(1)

    // Voice restriction overrides allow_self_unmute
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
    mounted = null

    harness.isVoiceRestricted = true
    mounted = await mountToolbar({ isHost: false })
    await act(async () => {
      mounted.mediaCard
        .querySelector('button[aria-label="Fullscreen"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    micBtn = mounted.mediaCard.querySelector(
      '[data-testid="fullscreen-mic-toggle"]',
    )
    expect(micBtn.disabled).toBe(true)
    expect(micBtn.getAttribute("aria-label")).toBe("You are voice-restricted.")
  })

  it("supports optional mediaControls prop and standalone FullscreenMediaControls rendering", async () => {
    const customMic = vi.fn()
    const customCam = vi.fn()
    mounted = await mountToolbar({
      isHost: false,
      mediaControls: {
        micOn: true,
        cameraOn: false,
        isMicLocked: false,
        isCamLocked: false,
        isMicDisabled: false,
        isCamDisabled: false,
        micLabel: "Mute custom mic",
        camLabel: "Enable custom cam",
        handleToggleMic: customMic,
        handleToggleCam: customCam,
      },
    })

    await act(async () => {
      mounted.mediaCard
        .querySelector('button[aria-label="Fullscreen"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const micBtn = mounted.mediaCard.querySelector(
      '[data-testid="fullscreen-mic-toggle"]',
    )
    const camBtn = mounted.mediaCard.querySelector(
      '[data-testid="fullscreen-cam-toggle"]',
    )
    expect(micBtn.getAttribute("aria-pressed")).toBe("true")
    expect(micBtn.getAttribute("aria-label")).toBe("Mute custom mic")
    expect(camBtn.getAttribute("aria-pressed")).toBe("false")
    expect(camBtn.getAttribute("aria-label")).toBe("Enable custom cam")

    await act(async () => {
      micBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      camBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(customMic).toHaveBeenCalledTimes(1)
    expect(customCam).toHaveBeenCalledTimes(1)

    await act(async () => mounted.root.unmount())
    mounted.container.remove()
    mounted = null

    // Standalone FullscreenMediaControls without explicit props falls back cleanly
    const standalone = document.createElement("div")
    document.body.appendChild(standalone)
    const root = createRoot(standalone)
    await act(async () => {
      root.render(<FullscreenMediaControls />)
    })
    expect(
      standalone.querySelector('[data-testid="fullscreen-mic-toggle"]'),
    ).not.toBeNull()
    expect(
      standalone.querySelector('[data-testid="fullscreen-cam-toggle"]'),
    ).not.toBeNull()
    await act(async () => root.unmount())
    standalone.remove()
  })
})
