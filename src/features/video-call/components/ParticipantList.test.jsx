// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { ParticipantEvent } from "livekit-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  context: null,
  coHostArgs: [],
  roomStateArgs: [],
  waitingQueueArgs: [],
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => harness.context,
}))

vi.mock("@/store/api/roomsApi", () => ({
  useGetRoomCoHostQuery: (arg, opts) => {
    harness.coHostArgs.push({ arg, opts })
    return { data: null }
  },
  useGetRoomStateQuery: (arg, opts) => {
    harness.roomStateArgs.push({ arg, opts })
    return { data: { settings: { requireApproval: true } } }
  },
  useGetWaitingQueueQuery: (arg, opts) => {
    harness.waitingQueueArgs.push({ arg, opts })
    return { data: { pending: [] } }
  },
}))

vi.mock("@livekit/components-react", () => ({
  useIsSpeaking: () => false,
  useMaybeRoomContext: () => harness.context?.lkRoom ?? null,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      rooms: {
        videoCall: {
          participantList: {
            title: "Participants",
            membersTab: "Members",
            you: "You",
            youSuffix: "(You)",
            micOn: "Mic on",
            micOff: "Mic off",
            camOn: "Cam on",
            camOff: "Cam off",
          },
          network: {
            statusExcellent: "Excellent",
            statusGood: "Good",
            statusPoor: "Weak",
            statusLost: "Lost",
            statusUnknown: "Unknown",
            participantDegraded: "{{name}}: {{status}}",
          },
        },
      },
    },
  }),
}))

vi.mock("./ParticipantActionPopover", () => ({
  ParticipantActionPopover: ({ children }) => <div>{children}</div>,
}))
vi.mock("./AdvancedModerationActions", () => ({ default: () => null }))
vi.mock("./InviteParticipantModal", () => ({ default: () => null }))
vi.mock("./waiting/WaitingQueueTab", () => ({ default: () => null }))
vi.mock("./settings/BannedListTab", () => ({ default: () => null }))
vi.mock("./settings/RoomPoliciesTab", () => ({ default: () => null }))

import ParticipantList from "./ParticipantList"

describe("ParticipantList ADR-0022", () => {
  let container
  let root

  beforeEach(() => {
    harness.coHostArgs = []
    harness.roomStateArgs = []
    harness.waitingQueueArgs = []
    const pLocal = {
      identity: "7",
      name: "Teacher",
      isLocal: true,
      isMicrophoneEnabled: true,
      isCameraEnabled: true,
      connectionQuality: "excellent",
      metadata: JSON.stringify({ accountId: 7 }),
    }
    const pRemote = {
      identity: "8",
      name: "Student",
      isLocal: false,
      isMicrophoneEnabled: true,
      isCameraEnabled: false,
      connectionQuality: "poor",
      metadata: JSON.stringify({ accountId: 8 }),
    }
    harness.context = {
      apiRoomId: 42,
      id: "class-42",
      room: { id: "class-42", creatorId: 7 },
      lkRoom: {
        localParticipant: pLocal,
        remoteParticipants: new Map([["8", pRemote]]),
        on: vi.fn(),
        off: vi.fn(),
      },
      user: { accountId: 7 },
      isHost: true,
      micOn: true,
      cameraOn: true,
      restrictionByAccountId: {},
      participants: [pLocal, pRemote],
    }
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("uses numeric apiRoomId (never class-<id>) and renders per-participant signal badges", () => {
    act(() => {
      root.render(<ParticipantList />)
    })

    expect(harness.coHostArgs.at(-1)).toEqual({ arg: 42, opts: { skip: false } })
    expect(harness.roomStateArgs.at(-1)).toEqual({ arg: 42, opts: { skip: false } })
    expect(harness.waitingQueueArgs.at(-1)).toEqual({
      arg: 42,
      opts: { skip: false },
    })

    expect(container.querySelector('[data-quality="excellent"]')).not.toBeNull()
    const poorBadge = container.querySelector('[data-quality="poor"]')
    expect(poorBadge).not.toBeNull()
    expect(poorBadge.getAttribute("aria-label")).toBe("Student: Weak")
  })

  it("updates participant row badge live when ParticipantEvent.ConnectionQualityChanged fires after unknown", () => {
    const listeners = new Map()
    const remote = harness.context.participants[1]
    remote.connectionQuality = "unknown"
    remote.on = vi.fn((evt, fn) => {
      if (!listeners.has(evt)) listeners.set(evt, new Set())
      listeners.get(evt).add(fn)
    })
    remote.off = vi.fn((evt, fn) => {
      listeners.get(evt)?.delete(fn)
    })

    act(() => {
      root.render(<ParticipantList />)
    })

    expect(container.querySelector('[data-quality="unknown"]')).not.toBeNull()

    act(() => {
      remote.connectionQuality = "lost"
      for (const fn of Array.from(
        listeners.get(ParticipantEvent.ConnectionQualityChanged) || [],
      )) {
        fn("lost")
      }
    })

    const lostBadge = container.querySelector('[data-quality="lost"]')
    expect(lostBadge).not.toBeNull()
    expect(lostBadge.getAttribute("aria-label")).toBe("Student: Lost")
  })

  it("skips queries when apiRoomId is missing on a class-<id> route", () => {
    harness.context.apiRoomId = null

    act(() => {
      root.render(<ParticipantList />)
    })

    expect(harness.coHostArgs.at(-1)).toEqual({ arg: null, opts: { skip: true } })
    expect(harness.roomStateArgs.at(-1)).toEqual({ arg: null, opts: { skip: true } })
    expect(harness.waitingQueueArgs.at(-1)).toEqual({
      arg: null,
      opts: { skip: true },
    })
  })
})
