// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { ParticipantEvent, RoomEvent } from "livekit-client"
import { afterEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  annotationArgs: null,
  user: null,
  apiRoomId: 42,
  id: 42,
  lkRoom: {},
  screenShareVideoMode: false,
  setScreenShareVideoMode: vi.fn(),
  coHostArgs: [],
  roomStateArgs: [],
  canvasRenderCount: 0,
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => ({
    room: { creatorId: 7 },
    lkRoom: harness.lkRoom,
    user: harness.user,
    isHost: true,
    isPiP: false,
    apiRoomId: harness.apiRoomId,
    id: harness.id,
    screenShareSelection: null,
    screenShareVideoMode: harness.screenShareVideoMode,
    setScreenShareVideoMode: harness.setScreenShareVideoMode,
  }),
}))

vi.mock("@/features/video-call/hooks/useScreenAnnotation", () => ({
  useScreenAnnotation: (args) => {
    harness.annotationArgs = args
    return {
      items: [],
      liveStrokes: [],
      draftShape: null,
      lasers: [],
      presenterLocked: false,
      canAnnotate: false,
      canModerateAnnotation: false,
      canTogglePresenterLock: false,
      beginStroke: vi.fn(),
      extendStroke: vi.fn(),
      endStroke: vi.fn(),
      beginShape: vi.fn(),
      extendShape: vi.fn(),
      endShape: vi.fn(),
      commitText: vi.fn(),
      sendLaserMove: vi.fn(),
      eraseAt: vi.fn(),
      undo: vi.fn(),
      redo: vi.fn(),
      setPresenterLock: vi.fn(),
      clearScope: vi.fn(),
    }
  },
}))

vi.mock("@/features/video-call/hooks/useDesktopOverlay", () => ({
  useDesktopOverlay: () => ({
    active: false,
    error: null,
    suppressed: false,
    reopen: vi.fn(),
    mode: "mouse",
  }),
}))

vi.mock("@/store/api/roomsApi", () => ({
  useGetRoomCoHostQuery: (arg, opts) => {
    harness.coHostArgs.push({ arg, opts })
    return { data: null }
  },
  useGetRoomStateQuery: (arg, opts) => {
    harness.roomStateArgs.push({ arg, opts })
    return { data: null }
  },
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      rooms: {
        videoCall: {
          screenShareLabel: "{{name}}'s screen",
          screenShareLabelYou: "{{name}}'s screen (You)",
          annotation: {},
          screenShareMode: {
            slidesLabel: "Slides (8 fps)",
            videoLabel: "Video (15 fps)",
            slidesTooltip: "Slides mode (8 fps crisp text)",
            videoTooltip: "Video mode (15 fps smooth motion)",
          },
          network: {
            presenterWeak: "{{name}}'s connection is weak",
            participantDegraded: "{{name}}: {{status}}",
            statusPoor: "Weak connection",
            statusLost: "Connection lost",
          },
        },
      },
    },
  }),
}))

vi.mock("./annotation/AnnotationCanvas", () => ({
  default: () => {
    harness.canvasRenderCount += 1
    return null
  },
}))
vi.mock("./annotation/AnnotationToolbar", () => ({ default: () => null }))

import ScreenShareTile from "./ScreenShareTile"

const trackRef = {
  participant: {
    isLocal: true,
    identity: "7",
    metadata: "{}",
    audioTrackPublications: [],
  },
  publication: { trackSid: "TR_screen_1", track: null },
  isMockScreen: false,
}

const renderTile = async (overrideTrackRef = trackRef, { readOnly = false } = {}) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(
      <ScreenShareTile
        trackRef={overrideTrackRef}
        presenterDisplayName="Presenter"
        isLocal={overrideTrackRef.participant.isLocal}
        readOnly={readOnly}
      />,
    )
  })
  return { container, root }
}

let mounted = null

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
  harness.annotationArgs = null
  harness.apiRoomId = 42
  harness.id = 42
  harness.lkRoom = {}
  harness.screenShareVideoMode = false
  harness.setScreenShareVideoMode = vi.fn()
  harness.coHostArgs = []
  harness.roomStateArgs = []
  harness.canvasRenderCount = 0
})

describe("ScreenShareTile annotation identity & ADR-0022", () => {
  it("never exposes user.email as the annotation author name", async () => {
    harness.user = { accountId: 7, email: "secret@catspeak.com.vn" }

    mounted = await renderTile()

    expect(harness.annotationArgs.authorName).toBe("Guest")
    expect(harness.annotationArgs.authorName).not.toContain("@")
  })

  it("prefers the public profile name", async () => {
    harness.user = {
      accountId: 7,
      email: "secret@catspeak.com.vn",
      fullName: "Public Name",
    }

    mounted = await renderTile()

    expect(harness.annotationArgs.authorName).toBe("Public Name")
  })

  it("uses canonical numeric apiRoomId for queries and never leaks class-<id>", async () => {
    harness.apiRoomId = 42
    harness.id = "class-42"

    mounted = await renderTile()

    expect(harness.coHostArgs.at(-1)).toEqual({ arg: 42, opts: { skip: false } })
    expect(harness.roomStateArgs.at(-1)).toEqual({ arg: 42, opts: { skip: false } })

    await act(async () => mounted.root.unmount())
    mounted.container.remove()
    mounted = null

    harness.apiRoomId = null
    harness.id = "class-42"
    mounted = await renderTile()

    expect(harness.coHostArgs.at(-1)).toEqual({ arg: null, opts: { skip: true } })
    expect(harness.roomStateArgs.at(-1)).toEqual({ arg: null, opts: { skip: true } })
  })

  it("shows presenter weak-network badge via ParticipantEvent.ConnectionQualityChanged even after unknown", async () => {
    const presenterListeners = new Map()
    const presenter = {
      isLocal: false,
      identity: "remote-presenter",
      connectionQuality: "unknown",
      metadata: "{}",
      audioTrackPublications: [],
      on: vi.fn((evt, fn) => {
        if (!presenterListeners.has(evt)) presenterListeners.set(evt, new Set())
        presenterListeners.get(evt).add(fn)
      }),
      off: vi.fn((evt, fn) => {
        presenterListeners.get(evt)?.delete(fn)
      }),
    }
    harness.lkRoom = {
      localParticipant: { identity: "7", connectionQuality: "excellent" },
      remoteParticipants: new Map([["remote-presenter", presenter]]),
      on: vi.fn(),
      off: vi.fn(),
    }

    mounted = await renderTile({
      participant: presenter,
      publication: { trackSid: "TR_ss_remote", track: null },
    })

    expect(
      mounted.container.querySelector('[data-testid="presenter-weak-network-badge"]'),
    ).toBeNull()

    await act(async () => {
      presenter.connectionQuality = "poor"
      for (const fn of Array.from(
        presenterListeners.get(ParticipantEvent.ConnectionQualityChanged) || [],
      )) {
        fn("poor")
      }
    })

    const badge = mounted.container.querySelector(
      '[data-testid="presenter-weak-network-badge"]',
    )
    expect(badge).not.toBeNull()
    expect(badge.textContent).toContain("Presenter's connection is weak")

    await act(async () => {
      presenter.connectionQuality = "lost"
      for (const fn of Array.from(
        presenterListeners.get(ParticipantEvent.ConnectionQualityChanged) || [],
      )) {
        fn("lost")
      }
    })
    expect(
      mounted.container.querySelector('[data-testid="presenter-weak-network-badge"]'),
    ).not.toBeNull()
    // Keep RoomEvent imported cleanly
    expect(RoomEvent.ConnectionQualityChanged).toBeTruthy()
  })

  it("renders compact FPS mode toggle only for local presenter and toggles setScreenShareVideoMode", async () => {
    mounted = await renderTile({
      participant: {
        isLocal: false,
        identity: "remote-1",
        metadata: "{}",
        audioTrackPublications: [],
      },
      publication: { trackSid: "TR_ss_remote", track: null },
    })
    expect(
      mounted.container.querySelector('[data-testid="screen-share-video-mode-toggle"]'),
    ).toBeNull()

    await act(async () => mounted.root.unmount())
    mounted.container.remove()
    mounted = null

    mounted = await renderTile(trackRef)
    const toggle = mounted.container.querySelector(
      '[data-testid="screen-share-video-mode-toggle"]',
    )
    expect(toggle).not.toBeNull()
    expect(toggle.getAttribute("aria-pressed")).toBe("false")
    expect(toggle.textContent).toContain("Slides (8 fps)")

    await act(async () => {
      toggle.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(harness.setScreenShareVideoMode).toHaveBeenCalledWith(true)
  })

  it("skips annotation for small read-only tiles and re-enables it at >= 320px", async () => {
    const originalResizeObserver = globalThis.ResizeObserver
    const observers = []
    globalThis.ResizeObserver = class ResizeObserverMock {
      constructor(callback) {
        this.callback = callback
        observers.push(this)
      }
      observe() {}
      disconnect() {}
    }

    try {
      mounted = await renderTile(trackRef, { readOnly: true })
      const observer = observers.at(-1)
      expect(observer).toBeTruthy()

      harness.canvasRenderCount = 0
      await act(async () => {
        observer.callback([{ contentRect: { width: 240 } }])
      })
      expect(harness.annotationArgs.enabled).toBe(false)
      expect(harness.canvasRenderCount).toBe(0)

      await act(async () => {
        observer.callback([{ contentRect: { width: 320 } }])
      })
      expect(harness.annotationArgs.enabled).toBe(true)
      expect(harness.canvasRenderCount).toBeGreaterThan(0)
    } finally {
      if (originalResizeObserver === undefined) {
        delete globalThis.ResizeObserver
      } else {
        globalThis.ResizeObserver = originalResizeObserver
      }
    }
  })
})
