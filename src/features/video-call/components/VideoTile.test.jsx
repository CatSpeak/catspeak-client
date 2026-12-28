// @vitest-environment happy-dom
import React, { act, useState } from "react"
import { createRoot } from "react-dom/client"
import { ParticipantEvent, RoomEvent, Track } from "livekit-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { VideoTilePinContext } from "@/features/video-call/context/videoCallContext"
import { NETWORK_QUALITY_TOPIC } from "@/features/video-call/hooks/useParticipantConnectionQualities"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  setPinnedParticipantId: vi.fn(),
  togglePinParticipant: undefined,
  pinnedParticipantId: null,
  pausedCameraIds: null,
  pauseReason: null,
  lkRoom: null,
}))

vi.mock("@livekit/components-react", () => ({
  useIsSpeaking: () => false,
  useMaybeRoomContext: () => harness.lkRoom,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      rooms: {
        videoCall: {
          videoTile: { pin: "Pin", unpin: "Unpin" },
          participantList: { youSuffix: "(You)" },
          network: {
            statusExcellent: "Excellent connection",
            statusGood: "Good connection",
            statusPoor: "Weak connection",
            statusLost: "Connection lost",
            statusUnknown: "Connection quality unknown",
            participantDegraded: "{{name}}: {{status}}",
          },
        },
      },
    },
  }),
}))

import VideoTile from "./VideoTile"

const makeParticipant = (overrides = {}) => {
  const listeners = new Map()
  return {
    identity: "remote-2",
    name: "Remote Two",
    isLocal: false,
    isMicrophoneEnabled: true,
    isCameraEnabled: false,
    isScreenShareEnabled: false,
    connectionQuality: "unknown",
    metadata: "{}",
    getTrackPublication: () => undefined,
    trackPublications: new Map(),
    on: vi.fn((evt, fn) => {
      if (!listeners.has(evt)) listeners.set(evt, new Set())
      listeners.get(evt).add(fn)
    }),
    off: vi.fn((evt, fn) => {
      listeners.get(evt)?.delete(fn)
    }),
    emit(evt, ...args) {
      for (const fn of Array.from(listeners.get(evt) || [])) fn(...args)
    },
    ...overrides,
  }
}

const renderWithPinContext = (node) =>
  root.render(
    <VideoTilePinContext.Provider
      value={{
        pinnedParticipantId: harness.pinnedParticipantId,
        setPinnedParticipantId: harness.setPinnedParticipantId,
        togglePinParticipant: harness.togglePinParticipant,
        pausedCameraIds: harness.pausedCameraIds,
        pauseReason: harness.pauseReason,
      }}
    >
      {node}
    </VideoTilePinContext.Provider>,
  )

let container
let root

beforeEach(() => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  harness.pinnedParticipantId = null
  harness.pausedCameraIds = null
  harness.pauseReason = null
  harness.togglePinParticipant = undefined
  harness.lkRoom = null
  harness.setPinnedParticipantId.mockClear()
})

afterEach(() => {
  vi.useRealTimers()
  act(() => root.unmount())
  container.remove()
})

describe("VideoTile pin control, network badge & React.memo", () => {
  it("shows a Pin button on a remote desktop tile and pins the participant", () => {
    const participant = makeParticipant()
    act(() => {
      renderWithPinContext(<VideoTile participant={participant} />)
    })

    const pinButton = container.querySelector('button[title="Pin"]')
    expect(pinButton).not.toBeNull()

    act(() => {
      pinButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(harness.setPinnedParticipantId).toHaveBeenCalledWith("remote-2")
  })

  it("does not render the pin control for the local participant", () => {
    act(() => {
      renderWithPinContext(
        <VideoTile participant={makeParticipant({ isLocal: true })} />,
      )
    })
    expect(container.querySelector('button[title="Pin"]')).toBeNull()
    expect(container.querySelector('button[title="Unpin"]')).toBeNull()
  })

  it("unpins when the tile is already pinned", () => {
    harness.pinnedParticipantId = "remote-2"
    act(() => {
      renderWithPinContext(<VideoTile participant={makeParticipant()} />)
    })

    const unpinButton = container.querySelector('button[title="Unpin"]')
    expect(unpinButton).not.toBeNull()
    act(() => {
      unpinButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(harness.setPinnedParticipantId).toHaveBeenCalledWith(null)
  })

  it("renders NetworkQualityBadge with participant-named tooltip on poor/lost", () => {
    act(() => {
      renderWithPinContext(
        <VideoTile participant={makeParticipant()} quality="poor" />,
      )
    })
    const poorBadge = container.querySelector('[data-quality="poor"]')
    expect(poorBadge).not.toBeNull()
    expect(poorBadge.getAttribute("aria-label")).toBe(
      "Remote Two: Weak connection",
    )
    expect(poorBadge.getAttribute("title")).toBe("Remote Two: Weak connection")

    act(() => {
      renderWithPinContext(
        <VideoTile participant={makeParticipant()} quality="lost" />,
      )
    })
    const lostBadge = container.querySelector('[data-quality="lost"]')
    expect(lostBadge).not.toBeNull()
    expect(lostBadge.getAttribute("aria-label")).toBe(
      "Remote Two: Connection lost",
    )
  })

  it("skips re-rendering VideoTile when parent updates unrelated state (React.memo)", () => {
    const participant = makeParticipant()

    function Parent() {
      const [tick, setTick] = useState(0)
      return (
        <div data-tick={tick}>
          <button
            type="button"
            data-testid="inc-tick"
            onClick={() => setTick((v) => v + 1)}
          />
          <VideoTile participant={participant} quality="good" />
        </div>
      )
    }

    act(() => {
      renderWithPinContext(<Parent />)
    })

    // getTrackPublication is called once per VideoTileInner render
    const spy = vi.spyOn(participant, "getTrackPublication")
    spy.mockClear()

    act(() => {
      container.querySelector('[data-testid="inc-tick"]').click()
    })

    expect(container.querySelector('[data-tick="1"]')).not.toBeNull()
    expect(spy).not.toHaveBeenCalled()
  })

  it("updates NetworkQualityBadge live on ParticipantEvent.ConnectionQualityChanged even without quality prop or after unknown", () => {
    const participant = makeParticipant({ connectionQuality: "unknown" })
    act(() => {
      renderWithPinContext(
        <VideoTile participant={participant} quality="unknown" />,
      )
    })

    expect(container.querySelector('[data-quality="unknown"]')).not.toBeNull()

    act(() => {
      participant.connectionQuality = "poor"
      participant.emit(ParticipantEvent.ConnectionQualityChanged, "poor")
    })

    const poorBadge = container.querySelector('[data-quality="poor"]')
    expect(poorBadge).not.toBeNull()
    expect(poorBadge.getAttribute("aria-label")).toBe(
      "Remote Two: Weak connection",
    )

    act(() => {
      participant.connectionQuality = "excellent"
      participant.emit(ParticipantEvent.ConnectionQualityChanged, "excellent")
    })
    expect(container.querySelector('[data-quality="excellent"]')).not.toBeNull()
  })

  it("updates muted remote VideoTile via catspeak.net.q DataReceived without re-rendering sibling tiles", () => {
    const roomListeners = new Map()
    const room = {
      on: vi.fn((evt, fn) => {
        if (!roomListeners.has(evt)) roomListeners.set(evt, new Set())
        roomListeners.get(evt).add(fn)
      }),
      off: vi.fn((evt, fn) => {
        roomListeners.get(evt)?.delete(fn)
      }),
      emit(evt, ...args) {
        for (const fn of Array.from(roomListeners.get(evt) || [])) fn(...args)
      },
    }
    harness.lkRoom = room

    const mutedRemoteA = makeParticipant({
      identity: "remote-muted-a",
      name: "Muted A",
      connectionQuality: "unknown",
    })
    const mutedRemoteB = makeParticipant({
      identity: "remote-muted-b",
      name: "Muted B",
      connectionQuality: "unknown",
    })

    act(() => {
      renderWithPinContext(
        <>
          <VideoTile participant={mutedRemoteA} />
          <VideoTile participant={mutedRemoteB} />
        </>,
      )
    })

    const spyB = vi.spyOn(mutedRemoteB, "getTrackPublication")
    spyB.mockClear()

    act(() => {
      const bytes = new TextEncoder().encode(JSON.stringify({ q: "poor" }))
      room.emit(
        RoomEvent.DataReceived,
        bytes,
        mutedRemoteA,
        undefined,
        NETWORK_QUALITY_TOPIC,
      )
    })

    const poorBadge = container.querySelector('[data-quality="poor"]')
    expect(poorBadge).not.toBeNull()
    expect(poorBadge.getAttribute("aria-label")).toBe("Muted A: Weak connection")
    // Sibling tile B stayed memoized and did not re-render
    expect(spyB).not.toHaveBeenCalled()
  })
})

describe("VideoTile local dead-track guard, unmount timer cleanup & zero blur", () => {
  it("does not render <video> and falls back to avatar when a local camera track is ended or muted", () => {
    const cases = [
      {
        label: "ended MediaStreamTrack",
        track: { kind: "video", mediaStreamTrack: { readyState: "ended" } },
      },
      {
        label: "muted camera track",
        track: {
          kind: "video",
          mediaStreamTrack: { readyState: "live" },
          isMuted: true,
        },
      },
    ]

    cases.forEach(({ track }, index) => {
      const participant = makeParticipant({
        identity: `local-dead-${index}`,
        name: "Local User",
        isLocal: true,
        isCameraEnabled: true,
        getTrackPublication: (source) =>
          source === Track.Source.Camera ? { track } : undefined,
      })
      act(() => {
        renderWithPinContext(<VideoTile participant={participant} />)
      })

      expect(container.querySelector("video")).toBeNull()
      const avatarFallback = Array.from(
        container.querySelectorAll("div"),
      ).find(
        (el) => el.textContent === "L" && el.className.includes("rounded-full"),
      )
      expect(avatarFallback).toBeTruthy()
    })
  })

  it("clears pending 50ms Safari re-attach and 100ms play retry timers on unmount", async () => {
    vi.useFakeTimers()
    const uaDescriptor = Object.getOwnPropertyDescriptor(navigator, "userAgent")
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      get: () =>
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    })
    const mediaProto = globalThis.HTMLMediaElement?.prototype
    const playDescriptor = mediaProto
      ? Object.getOwnPropertyDescriptor(mediaProto, "play")
      : undefined
    const playSpy = vi.fn(() => Promise.reject(new Error("Autoplay blocked")))
    if (mediaProto) {
      Object.defineProperty(mediaProto, "play", {
        configurable: true,
        writable: true,
        value: playSpy,
      })
    }

    try {
      const attach = vi.fn()
      const detach = vi.fn()
      const cameraTrack = {
        kind: "video",
        mediaStreamTrack: { readyState: "live" },
        attach,
        detach,
      }
      const participant = makeParticipant({
        identity: "local-timers",
        name: "Local User",
        isLocal: true,
        isCameraEnabled: true,
        getTrackPublication: (source) =>
          source === Track.Source.Camera ? { track: cameraTrack } : undefined,
      })

      await act(async () => {
        renderWithPinContext(<VideoTile participant={participant} />)
        await Promise.resolve()
      })

      expect(container.querySelector("video")).not.toBeNull()
      expect(attach).toHaveBeenCalledTimes(1)
      expect(playSpy).toHaveBeenCalledTimes(1)
      // Both the 50ms Safari re-attach timer and 100ms retry-play timer are pending.
      expect(vi.getTimerCount()).toBeGreaterThanOrEqual(2)

      await act(async () => {
        root.unmount()
      })
      expect(detach).toHaveBeenCalledTimes(1)
      expect(vi.getTimerCount()).toBe(0)

      await act(async () => {
        vi.advanceTimersByTime(200)
      })
      // Neither pending callback runs after unmount.
      expect(attach).toHaveBeenCalledTimes(1)
      expect(playSpy).toHaveBeenCalledTimes(1)
    } finally {
      if (mediaProto) {
        if (playDescriptor) {
          Object.defineProperty(mediaProto, "play", playDescriptor)
        } else {
          delete mediaProto.play
        }
      }
      if (uaDescriptor) {
        Object.defineProperty(navigator, "userAgent", uaDescriptor)
      } else {
        delete navigator.userAgent
      }
      vi.useRealTimers()
    }
  })

  it("renders overlays and camera-off backdrop without backdrop-blur or blur-[40px] classes", () => {
    const remote = makeParticipant({ identity: "remote-off", name: "Camera Off" })
    const remoteCompact = makeParticipant({
      identity: "remote-off-compact",
      name: "Compact Off",
    })
    const local = makeParticipant({
      identity: "local-off",
      name: "Local Off",
      isLocal: true,
    })

    act(() => {
      renderWithPinContext(
        <>
          <VideoTile key="full" participant={remote} />
          <VideoTile key="compact" participant={remoteCompact} compact />
          <VideoTile key="local" participant={local} />
        </>,
      )
    })

    expect(container.querySelector("video")).toBeNull()
    const html = container.innerHTML
    expect(html).not.toContain("backdrop-blur")
    expect(html).not.toContain("blur-[40px]")
  })
})

describe("VideoTile 3-state rendering (camera-off, bandwidth-paused, camera-live)", () => {
  it("renders camera-off state with avatar + video-off indicator and NO video-tile-bandwidth-paused", () => {
    const participant = makeParticipant({
      identity: "remote-cam-off",
      name: "Cam Off User",
      isCameraEnabled: false,
    })

    act(() => {
      renderWithPinContext(<VideoTile participant={participant} />)
    })

    const rootTile = container.querySelector("[data-tile-state]")
    expect(rootTile?.getAttribute("data-tile-state")).toBe("camera-off")
    expect(container.querySelector("video")).toBeNull()
    expect(
      container.querySelector('[data-testid="video-tile-bandwidth-paused"]'),
    ).toBeNull()

    // Avatar fallback renders initial letter "C"
    const avatarFallback = Array.from(container.querySelectorAll("div")).find(
      (el) => el.textContent === "C" && el.className.includes("rounded-full"),
    )
    expect(avatarFallback).toBeTruthy()
    // VideoOff icon rendered inside the bottom overlay pill
    expect(container.querySelector(".lucide-video-off")).not.toBeNull()
  })

  it('renders bandwidth-paused state with pauseReason="cap", shows "Tạm dừng video để tối ưu mạng" (and "Chỉ âm thanh" on compact), and triggers pin via "Ghim để xem video"', () => {
    const togglePinSpy = vi.fn()
    harness.togglePinParticipant = togglePinSpy
    harness.pausedCameraIds = new Set(["remote-2"])
    harness.pauseReason = "cap"

    const participant = makeParticipant({
      identity: "remote-2",
      name: "Remote Two",
      isCameraEnabled: true,
      getTrackPublication: (source) =>
        source === Track.Source.Camera
          ? {
              track: {
                kind: "video",
                mediaStreamTrack: { readyState: "live" },
                attach: vi.fn(),
                detach: vi.fn(),
              },
            }
          : undefined,
    })

    act(() => {
      renderWithPinContext(<VideoTile participant={participant} />)
    })

    const rootTile = container.querySelector("[data-tile-state]")
    expect(rootTile?.getAttribute("data-tile-state")).toBe("bandwidth-paused")
    expect(container.querySelector("video")).toBeNull()

    const pausedBadge = container.querySelector(
      '[data-testid="video-tile-bandwidth-paused"]',
    )
    expect(pausedBadge).not.toBeNull()
    expect(pausedBadge.textContent).toContain("Tạm dừng video để tối ưu mạng")

    const pinToWatchBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent.includes("Ghim để xem video"),
    )
    expect(pinToWatchBtn).toBeTruthy()

    act(() => {
      pinToWatchBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(togglePinSpy).toHaveBeenCalledWith("remote-2")

    // Compact mode shows "Chỉ âm thanh" and still renders the pin button
    act(() => {
      renderWithPinContext(<VideoTile participant={participant} compact />)
    })
    const compactPausedBadge = container.querySelector(
      '[data-testid="video-tile-bandwidth-paused"]',
    )
    expect(compactPausedBadge).not.toBeNull()
    expect(compactPausedBadge.textContent).toContain("Chỉ âm thanh")
    expect(
      container.querySelector('button[aria-label="Ghim để xem video"]'),
    ).not.toBeNull()
  })

  it.each(["data-saver", "network", "hidden-tab"])(
    'omits "Ghim để xem video" button in bandwidth-paused state when pauseReason="%s"',
    (reason) => {
      harness.pausedCameraIds = new Set(["remote-2"])
      harness.pauseReason = reason

      const participant = makeParticipant({
        identity: "remote-2",
        name: "Remote Two",
        isCameraEnabled: true,
      })

      act(() => {
        renderWithPinContext(<VideoTile participant={participant} />)
      })

      expect(
        container
          .querySelector("[data-tile-state]")
          ?.getAttribute("data-tile-state"),
      ).toBe("bandwidth-paused")
      expect(
        container.querySelector('[data-testid="video-tile-bandwidth-paused"]'),
      ).not.toBeNull()
      expect(
        container.querySelector('button[title="Ghim để xem video"]'),
      ).toBeNull()

      // Also omitted in compact mode
      act(() => {
        renderWithPinContext(<VideoTile participant={participant} compact />)
      })
      expect(
        container.querySelector('button[aria-label="Ghim để xem video"]'),
      ).toBeNull()
    },
  )

  it("renders camera-live state with <video> element when camera is enabled and track is live", () => {
    const attach = vi.fn()
    const detach = vi.fn()
    const participant = makeParticipant({
      identity: "remote-live",
      name: "Live User",
      isCameraEnabled: true,
      getTrackPublication: (source) =>
        source === Track.Source.Camera
          ? {
              track: {
                kind: "video",
                mediaStreamTrack: { readyState: "live" },
                attach,
                detach,
              },
            }
          : undefined,
    })

    act(() => {
      renderWithPinContext(<VideoTile participant={participant} />)
    })

    const rootTile = container.querySelector("[data-tile-state]")
    expect(rootTile?.getAttribute("data-tile-state")).toBe("camera-live")
    expect(container.querySelector("video")).not.toBeNull()
    expect(attach).toHaveBeenCalledTimes(1)
  })
})
