// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { ParticipantEvent } from "livekit-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { VideoTilePinContext } from "@/features/video-call/context/videoCallContext"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  context: null,
  coHostArgs: [],
  roomStateArgs: [],
  waitingQueueArgs: [],
  pinnedParticipantId: null,
  setPinnedParticipantId: vi.fn(),
  togglePinParticipant: undefined,
}))

vi.mock("react-redux", () => ({
  useSelector: () => ({ accountId: 7 }),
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
  useKickParticipantMutation: () => [vi.fn(), { isLoading: false }],
  useMuteParticipantMutation: () => [vi.fn(), { isLoading: false }],
  useAssignRoomCoHostMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateRoomCoHostMutation: () => [vi.fn(), { isLoading: false }],
  useRevokeRoomCoHostMutation: () => [vi.fn(), { isLoading: false }],
  useRestrictChatMutation: () => [vi.fn(), { isLoading: false }],
  useUnrestrictChatMutation: () => [vi.fn(), { isLoading: false }],
  useRestrictVoiceMutation: () => [vi.fn(), { isLoading: false }],
  useUnrestrictVoiceMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@livekit/components-react", () => ({
  useIsSpeaking: () => false,
  useMaybeRoomContext: () => harness.context?.lkRoom ?? null,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      confirm: "Confirm",
      rooms: {
        videoCall: {
          videoTile: {
            pinned: "Đã ghim",
            pinToScreen: "Ghim lên màn hình",
            unpinFromScreen: "Bỏ ghim khỏi màn hình",
          },
          participantList: {
            title: "Participants",
            membersTab: "Members",
            you: "You",
            youSuffix: "(You)",
            micOn: "Mic on",
            micOff: "Mic off",
            camOn: "Cam on",
            camOff: "Cam off",
            viewProfile: "Xem hồ sơ",
            volume: "Volume",
            adjustVolume: "Adjust volume",
            mute: "Mute",
            unmute: "Unmute",
            muteCam: "Mute cam",
            unmuteCam: "Unmute cam",
            restrictChat: "Restrict chat",
            unrestrictChat: "Unrestrict chat",
            restrictVoice: "Restrict voice",
            unrestrictVoice: "Unrestrict voice",
            stopScreenShare: "Stop share",
            kick: "Kick",
            ban: "Ban",
            confirmBan: "Ban {name}",
            confirmKick: "Kick {name}",
            confirmBanTitle: "Ban",
            confirmKickTitle: "Kick",
            confirmRestrictChat: "Restrict chat {name}",
            confirmUnrestrictChat: "Unrestrict chat {name}",
            confirmRestrictVoice: "Restrict voice {name}",
            confirmUnrestrictVoice: "Unrestrict voice {name}",
            confirmRestrictChatTitle: "Restrict chat",
            confirmUnrestrictChatTitle: "Unrestrict chat",
            confirmRestrictVoiceTitle: "Restrict voice",
            confirmUnrestrictVoiceTitle: "Unrestrict voice",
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

vi.mock("@/features/co-host/CoHostModal", () => ({ default: () => null }))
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
    harness.pinnedParticipantId = null
    harness.setPinnedParticipantId = vi.fn()
    harness.togglePinParticipant = undefined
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

describe("ParticipantList pinning badge & action popover", () => {
  let container
  let root

  const renderWithPin = () => {
    act(() => {
      root.render(
        <VideoTilePinContext.Provider
          value={{
            pinnedParticipantId: harness.pinnedParticipantId,
            setPinnedParticipantId: harness.setPinnedParticipantId,
            togglePinParticipant: harness.togglePinParticipant,
          }}
        >
          <ParticipantList />
        </VideoTilePinContext.Provider>,
      )
    })
  }

  beforeEach(() => {
    harness.coHostArgs = []
    harness.roomStateArgs = []
    harness.waitingQueueArgs = []
    harness.pinnedParticipantId = null
    harness.setPinnedParticipantId = vi.fn()
    harness.togglePinParticipant = vi.fn()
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
      connectionQuality: "good",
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

  it("renders participant-pinned-badge only on the pinned remote participant", () => {
    harness.pinnedParticipantId = null
    renderWithPin()
    expect(
      container.querySelector('[data-testid="participant-pinned-badge"]'),
    ).toBeNull()

    harness.pinnedParticipantId = "8"
    renderWithPin()
    const badges = container.querySelectorAll(
      '[data-testid="participant-pinned-badge"]',
    )
    expect(badges).toHaveLength(1)
    expect(badges[0].closest("li")?.textContent).toContain("Student")
  })

  it('opens action popover for a remote participant with "Ghim lên màn hình" and calls togglePinParticipant', () => {
    harness.pinnedParticipantId = null
    renderWithPin()

    const remoteTrigger = Array.from(
      container.querySelectorAll('[role="button"][aria-haspopup="true"]'),
    ).find((el) => el.textContent.includes("Student"))
    expect(remoteTrigger).toBeTruthy()

    act(() => {
      remoteTrigger.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const portal = document.body.querySelector("[data-popover-portal]")
    expect(portal).not.toBeNull()
    const pinMenuItem = Array.from(portal.querySelectorAll("button, div")).find(
      (el) => el.textContent.trim() === "Ghim lên màn hình",
    )
    expect(pinMenuItem).toBeTruthy()

    act(() => {
      pinMenuItem.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(harness.togglePinParticipant).toHaveBeenCalledWith("8")
  })

  it('shows "Bỏ ghim khỏi màn hình" when already pinned and calls setPinnedParticipantId(null) when togglePinParticipant is absent', () => {
    harness.pinnedParticipantId = "8"
    harness.togglePinParticipant = undefined
    renderWithPin()

    const remoteTrigger = Array.from(
      container.querySelectorAll('[role="button"][aria-haspopup="true"]'),
    ).find((el) => el.textContent.includes("Student"))
    expect(remoteTrigger).toBeTruthy()

    act(() => {
      remoteTrigger.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const portal = document.body.querySelector("[data-popover-portal]")
    expect(portal).not.toBeNull()
    const unpinMenuItem = Array.from(
      portal.querySelectorAll("button, div"),
    ).find((el) => el.textContent.trim() === "Bỏ ghim khỏi màn hình")
    expect(unpinMenuItem).toBeTruthy()

    act(() => {
      unpinMenuItem.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(harness.setPinnedParticipantId).toHaveBeenCalledWith(null)
  })

  it("shows a raised-hand participant once in the queue and keeps pin/host/audio indicators", () => {
    harness.pinnedParticipantId = "7"
    const teacher = harness.context.participants[0]
    teacher.metadata = JSON.stringify({ accountId: 7, handRaised: true })
    renderWithPin()

    const teacherRows = Array.from(container.querySelectorAll("li")).filter(
      (li) => li.textContent.includes("Teacher"),
    )
    expect(teacherRows).toHaveLength(1)

    const row = teacherRows[0]
    expect(row.textContent).toContain("Chủ phòng")
    expect(
      row.querySelector('[data-testid="participant-pinned-badge"]'),
    ).not.toBeNull()
    expect(row.querySelector('[title="Mic on"]')).not.toBeNull()
    expect(row.querySelector('[data-quality="excellent"]')).not.toBeNull()

    expect(container.textContent).toContain("Đang giơ tay (1)")
    expect(container.textContent).toContain("Members (1)")
    const studentRows = Array.from(container.querySelectorAll("li")).filter(
      (li) => li.textContent.includes("Student"),
    )
    expect(studentRows).toHaveLength(1)
  })

  it("lazily mounts participant popover hooks and opens the menu on the first trigger click", () => {
    renderWithPin()

    // Only ParticipantList's own co-host query runs while popovers are closed.
    expect(harness.coHostArgs).toHaveLength(1)

    const remoteTrigger = Array.from(
      container.querySelectorAll('[role="button"][aria-haspopup="true"]'),
    ).find((el) => el.textContent.includes("Student"))
    expect(remoteTrigger).toBeTruthy()
    expect(document.body.querySelector("[data-popover-portal]")).toBeNull()

    act(() => {
      remoteTrigger.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(harness.coHostArgs).toHaveLength(2)
    const portal = document.body.querySelector("[data-popover-portal]")
    expect(portal).not.toBeNull()
    const menuLabels = Array.from(
      portal.querySelectorAll("button, div"),
    ).map((el) => el.textContent.trim())
    expect(menuLabels).toContain("Xem hồ sơ")
    expect(menuLabels).toContain("Ghim lên màn hình")
    expect(menuLabels).toContain("Kick")
  })
})
