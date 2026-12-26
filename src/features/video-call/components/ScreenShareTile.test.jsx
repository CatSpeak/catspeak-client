// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { RoomEvent } from "livekit-client"
import { afterEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  annotationArgs: null,
  user: null,
  apiRoomId: 42,
  id: 42,
  lkRoom: {},
  coHostArgs: [],
  roomStateArgs: [],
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

vi.mock("./annotation/AnnotationCanvas", () => ({ default: () => null }))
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

const renderTile = async (overrideTrackRef = trackRef) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(
      <ScreenShareTile
        trackRef={overrideTrackRef}
        presenterDisplayName="Presenter"
        isLocal={overrideTrackRef.participant.isLocal}
        readOnly={false}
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
  harness.coHostArgs = []
  harness.roomStateArgs = []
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

  it("shows presenter weak-network badge when presenter quality is poor or lost", async () => {
    const listeners = new Map()
    const presenter = {
      isLocal: false,
      identity: "remote-presenter",
      connectionQuality: "good",
      metadata: "{}",
      audioTrackPublications: [],
    }
    harness.lkRoom = {
      localParticipant: { identity: "7", connectionQuality: "excellent" },
      remoteParticipants: new Map([["remote-presenter", presenter]]),
      on: (evt, fn) => {
        if (!listeners.has(evt)) listeners.set(evt, new Set())
        listeners.get(evt).add(fn)
      },
      off: (evt, fn) => listeners.get(evt)?.delete(fn),
      emit: (evt, ...args) => {
        for (const fn of Array.from(listeners.get(evt) || [])) fn(...args)
      },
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
      harness.lkRoom.emit(RoomEvent.ConnectionQualityChanged, "poor", presenter)
    })

    const badge = mounted.container.querySelector(
      '[data-testid="presenter-weak-network-badge"]',
    )
    expect(badge).not.toBeNull()
    expect(badge.textContent).toContain("Presenter's connection is weak")

    await act(async () => {
      presenter.connectionQuality = "lost"
      harness.lkRoom.emit(RoomEvent.ConnectionQualityChanged, "lost", presenter)
    })
    expect(
      mounted.container.querySelector('[data-testid="presenter-weak-network-badge"]'),
    ).not.toBeNull()
  })
})
