// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { VideoTilePinContext } from "@/features/video-call/context/videoCallContext"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  videoCallContext: null,
  activeSpeakerIds: [],
  gameState: "idle",
  gameType: null,
  reportLayoutSubscriptionState: vi.fn(),
  setPinnedParticipantId: vi.fn(),
  togglePinParticipant: vi.fn(),
  pinnedParticipantId: null,
  pausedCameraIds: null,
  pauseReason: null,
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => harness.videoCallContext,
}))

vi.mock("@/features/video-call/context/videoCallContext", async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    useActiveSpeakerIds: () => harness.activeSpeakerIds,
  }
})

vi.mock("@/features/games/context/GameContext", () => ({
  useGame: () => ({
    gameState: harness.gameState,
    gameType: harness.gameType,
  }),
}))

vi.mock("@livekit/components-react", () => ({
  useIsSpeaking: () => false,
  useMaybeRoomContext: () => null,
}))

vi.mock("@/store/api/roomsApi", () => ({
  useGetRoomCoHostQuery: () => ({ data: null }),
  useGetRoomStateQuery: () => ({ data: null }),
}))

vi.mock("@/features/video-call/hooks/useScreenAnnotation", () => ({
  useScreenAnnotation: () => ({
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
  }),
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

vi.mock("./annotation/AnnotationCanvas", () => ({ default: () => null }))
vi.mock("./annotation/AnnotationToolbar", () => ({ default: () => null }))
vi.mock("./GameTile", () => ({ default: () => <div data-testid="game-tile" /> }))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      rooms: {
        videoCall: {
          screenShareLabel: "{{name}}'s screen",
          screenShareLabelYou: "{{name}}'s screen (You)",
          videoTile: {
            pin: "Pin",
            unpin: "Unpin",
            bandwidthPaused: "Tạm dừng video để tối ưu mạng",
            audioOnly: "Chỉ âm thanh",
            pinToWatch: "Ghim để xem video",
          },
          participantList: {
            title: "Participants",
            youSuffix: "(You)",
          },
          changeLayout: {
            expandScreenShare: "Phóng to màn hình chia sẻ",
            collapseStrip: "Thu gọn dải camera",
            expandStrip: "Mở rộng dải camera",
            hidePresenterPip: "Ẩn camera người trình bày",
            showPresenterPip: "Hiện camera người trình bày",
            activeSpeakerLabel: "Đang nói: {{name}}",
            noActiveSpeaker: "Đã thu gọn camera",
            overflowParticipants: "+{{count}} người tham gia",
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

import VideoGrid from "./VideoGrid"

const makeParticipant = (identity, overrides = {}) => ({
  identity,
  name: overrides.name ?? `User ${identity}`,
  isLocal: false,
  isMicrophoneEnabled: true,
  isCameraEnabled: false,
  isScreenShareEnabled: false,
  isSpeaking: false,
  connectionQuality: "good",
  metadata: "{}",
  getTrackPublication: () => undefined,
  trackPublications: new Map(),
  on: vi.fn(),
  off: vi.fn(),
  ...overrides,
})

const makeParticipants = (count) => {
  const list = [
    makeParticipant("local-1", { name: "Local Me", isLocal: true }),
  ]
  for (let i = 1; i < count; i += 1) {
    list.push(makeParticipant(`remote-${i}`, { name: `Remote ${i}` }))
  }
  return list
}

const makeScreenShareTrack = (participant, trackSid = "TR_SC_1") => ({
  participant,
  publication: {
    trackSid,
    track: {
      attach: vi.fn(),
      detach: vi.fn(),
    },
  },
})

const setViewportWidth = (width) => {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  })
  window.dispatchEvent(new Event("resize"))
}

describe("VideoGrid", () => {
  let container
  let root
  let origInnerWidth

  const renderGrid = () => {
    act(() => {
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
          <VideoGrid />
        </VideoTilePinContext.Provider>,
      )
    })
  }

  beforeEach(() => {
    origInnerWidth = Object.getOwnPropertyDescriptor(window, "innerWidth")
    setViewportWidth(1440)
    harness.activeSpeakerIds = []
    harness.gameState = "idle"
    harness.gameType = null
    harness.pinnedParticipantId = null
    harness.pausedCameraIds = null
    harness.pauseReason = null
    harness.reportLayoutSubscriptionState.mockClear()
    harness.setPinnedParticipantId.mockClear()
    harness.togglePinParticipant.mockClear()
    harness.videoCallContext = {
      participants: makeParticipants(2),
      screenShareTracks: [],
      layoutMode: "auto",
      maxTiles: 9,
      hideEmptyTiles: false,
      room: { creatorId: "remote-1" },
      user: { accountId: "local-1" },
      isHost: false,
      lkRoom: null,
      apiRoomId: 42,
      id: 42,
      reportLayoutSubscriptionState: harness.reportLayoutSubscriptionState,
    }

    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    if (origInnerWidth) {
      Object.defineProperty(window, "innerWidth", origInnerWidth)
    }
  })

  describe('"auto" layout mode resolution', () => {
    it("renders PiPLayout for 1-on-1 (2 items) without screen share", () => {
      harness.videoCallContext.participants = makeParticipants(2)
      harness.videoCallContext.screenShareTracks = []
      harness.videoCallContext.layoutMode = "auto"

      renderGrid()

      expect(
        container.querySelector('[data-testid="spotlight-strip-collapse"]'),
      ).toBeNull()
      const tiles = Array.from(container.querySelectorAll("[data-tile-state]"))
      expect(tiles).toHaveLength(2)
      // PiPLayout renders main tile full-size (min-h-[100px]) and PiP tile compact (min-h-0)
      expect(
        tiles.filter((el) => el.className.includes("min-h-0")),
      ).toHaveLength(1)
      expect(
        tiles.filter((el) => el.className.includes("min-h-[100px]")),
      ).toHaveLength(1)
      expect(harness.reportLayoutSubscriptionState).toHaveBeenLastCalledWith({
        visibleParticipantIds: ["remote-1"],
        spotlightParticipantId: "remote-1",
        isStripCollapsed: false,
      })
    })

    it("renders NormalVideoLayout when totalItems <= 25 without screen share", () => {
      harness.videoCallContext.participants = makeParticipants(25)
      harness.videoCallContext.screenShareTracks = []
      harness.videoCallContext.layoutMode = "auto"
      harness.videoCallContext.maxTiles = 16

      renderGrid()

      expect(
        container.querySelector('[data-testid="spotlight-strip-collapse"]'),
      ).toBeNull()
      expect(container.querySelector(".grid")).not.toBeNull()
      expect(harness.reportLayoutSubscriptionState).toHaveBeenLastCalledWith(
        expect.objectContaining({
          spotlightParticipantId: null,
          isStripCollapsed: false,
        }),
      )
    })

    it("renders SpotlightLayout (Stage-first) when totalItems > 25 without screen share", () => {
      harness.videoCallContext.participants = makeParticipants(26)
      harness.videoCallContext.screenShareTracks = []
      harness.videoCallContext.layoutMode = "auto"

      renderGrid()

      expect(
        container.querySelector('[data-testid="spotlight-strip-collapse"]'),
      ).not.toBeNull()
      expect(harness.reportLayoutSubscriptionState).toHaveBeenLastCalledWith(
        expect.objectContaining({
          spotlightParticipantId: "remote-1",
          isStripCollapsed: false,
        }),
      )
    })

    it("enters Screen-Share Focus Stage (SpotlightLayout) when screen share is active in auto mode", () => {
      const participants = makeParticipants(3)
      harness.videoCallContext.participants = participants
      harness.videoCallContext.screenShareTracks = [
        makeScreenShareTrack(participants[1]),
      ]
      harness.videoCallContext.layoutMode = "auto"

      renderGrid()

      expect(
        container.querySelector('[data-testid="spotlight-strip-collapse"]'),
      ).not.toBeNull()
      expect(
        container.querySelector('[data-testid="screenshare-expand-focus"]'),
      ).toBeNull()
      expect(container.textContent).toContain("Remote 1's screen")
      expect(harness.reportLayoutSubscriptionState).toHaveBeenLastCalledWith({
        visibleParticipantIds: ["remote-1", "remote-2"],
        spotlightParticipantId: null,
        isStripCollapsed: false,
      })
    })
  })

  describe('explicit "grid" mode with active screen share', () => {
    it('stays in NormalVideoLayout, renders "Phóng to màn hình chia sẻ" button, and expands to SpotlightLayout on click', () => {
      const participants = makeParticipants(3)
      harness.videoCallContext.participants = participants
      harness.videoCallContext.screenShareTracks = [
        makeScreenShareTrack(participants[1]),
      ]
      harness.videoCallContext.layoutMode = "grid"

      renderGrid()

      // Stays in NormalVideoLayout (not hijacked)
      expect(container.querySelector(".grid")).not.toBeNull()
      expect(
        container.querySelector('[data-testid="spotlight-strip-collapse"]'),
      ).toBeNull()

      const expandBtn = container.querySelector(
        '[data-testid="screenshare-expand-focus"]',
      )
      expect(expandBtn).not.toBeNull()
      expect(expandBtn.textContent).toContain("Phóng to màn hình chia sẻ")

      act(() => {
        expandBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      })

      // Expanded to SpotlightLayout
      expect(
        container.querySelector('[data-testid="spotlight-strip-collapse"]'),
      ).not.toBeNull()
      expect(
        container.querySelector('[data-testid="screenshare-expand-focus"]'),
      ).toBeNull()
    })
  })

  describe("Desktop (>= 1280px) collapsible strip", () => {
    it("collapses strip, hides remote camera tiles, shows active speaker pill, reports subscription state, and restores on expand", () => {
      setViewportWidth(1440)
      const participants = [
        makeParticipant("local-1", { name: "Local Me", isLocal: true }),
        makeParticipant("remote-1", { name: "Alice", isSpeaking: true }),
        makeParticipant("remote-2", { name: "Bob" }),
      ]
      harness.activeSpeakerIds = ["remote-1"]
      harness.videoCallContext.participants = participants
      harness.videoCallContext.screenShareTracks = [
        makeScreenShareTrack(participants[1]),
      ]
      harness.videoCallContext.layoutMode = "auto"

      renderGrid()

      // Strip initially visible with remote camera tiles
      const collapseBtn = container.querySelector(
        '[data-testid="spotlight-strip-collapse"]',
      )
      expect(collapseBtn).not.toBeNull()
      expect(container.querySelectorAll("[data-tile-state]")).toHaveLength(3)
      expect(
        container.querySelector('[data-testid="spotlight-collapsed-pill"]'),
      ).toBeNull()

      act(() => {
        collapseBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      })

      // Remote camera tiles hidden; pill displays active speaker label
      expect(container.querySelectorAll("[data-tile-state]")).toHaveLength(0)
      const pill = container.querySelector(
        '[data-testid="spotlight-collapsed-pill"]',
      )
      expect(pill).not.toBeNull()
      expect(pill.textContent).toContain("Đang nói: Alice")
      expect(harness.reportLayoutSubscriptionState).toHaveBeenLastCalledWith({
        visibleParticipantIds: [],
        spotlightParticipantId: null,
        isStripCollapsed: true,
      })

      // Clicking expand restores strip
      const expandBtn = container.querySelector(
        '[data-testid="spotlight-strip-expand"]',
      )
      expect(expandBtn).not.toBeNull()

      act(() => {
        expandBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      })

      expect(
        container.querySelector('[data-testid="spotlight-collapsed-pill"]'),
      ).toBeNull()
      expect(
        container.querySelector('[data-testid="spotlight-strip-collapse"]'),
      ).not.toBeNull()
      expect(container.querySelectorAll("[data-tile-state]")).toHaveLength(3)
      expect(harness.reportLayoutSubscriptionState).toHaveBeenLastCalledWith({
        visibleParticipantIds: ["remote-1", "remote-2"],
        spotlightParticipantId: null,
        isStripCollapsed: false,
      })
    })
  })

  describe("Mobile (< 768px) screen share Presenter PiP & strip expand", () => {
    it("renders floating Presenter PiP for remote presenter (not local self-view), hides/restores PiP, and expands bottom strip", () => {
      setViewportWidth(390)
      const participants = [
        makeParticipant("local-1", { name: "Local Me", isLocal: true }),
        makeParticipant("remote-1", { name: "Presenter Bob" }),
        makeParticipant("remote-2", { name: "Viewer Carol" }),
      ]
      harness.videoCallContext.participants = participants
      harness.videoCallContext.screenShareTracks = [
        makeScreenShareTrack(participants[1]),
      ]
      harness.videoCallContext.layoutMode = "auto"

      renderGrid()

      const presenterPip = container.querySelector(
        '[data-testid="mobile-presenter-pip"]',
      )
      expect(presenterPip).not.toBeNull()
      expect(presenterPip.textContent).toContain("Presenter Bob")
      expect(presenterPip.textContent).not.toContain("Local Me")
      expect(harness.reportLayoutSubscriptionState).toHaveBeenLastCalledWith({
        visibleParticipantIds: ["remote-1"],
        spotlightParticipantId: null,
        isStripCollapsed: false,
      })

      // Hide Presenter PiP
      const hideBtn = container.querySelector(
        '[data-testid="mobile-presenter-pip-hide"]',
      )
      expect(hideBtn).not.toBeNull()

      act(() => {
        hideBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      })

      expect(
        container.querySelector('[data-testid="mobile-presenter-pip"]'),
      ).toBeNull()
      const showBtn = container.querySelector(
        '[data-testid="mobile-presenter-pip-show"]',
      )
      expect(showBtn).not.toBeNull()
      expect(harness.reportLayoutSubscriptionState).toHaveBeenLastCalledWith({
        visibleParticipantIds: [],
        spotlightParticipantId: null,
        isStripCollapsed: true,
      })

      // Restore Presenter PiP
      act(() => {
        showBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      })

      expect(
        container.querySelector('[data-testid="mobile-presenter-pip"]'),
      ).not.toBeNull()
      expect(harness.reportLayoutSubscriptionState).toHaveBeenLastCalledWith({
        visibleParticipantIds: ["remote-1"],
        spotlightParticipantId: null,
        isStripCollapsed: false,
      })

      // Expand bottom strip
      const expandStripBtn = container.querySelector(
        '[data-testid="mobile-strip-expand"]',
      )
      expect(expandStripBtn).not.toBeNull()

      act(() => {
        expandStripBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      })

      expect(
        container.querySelector('[data-testid="mobile-presenter-pip"]'),
      ).toBeNull()
      expect(
        container.querySelector('[data-testid="spotlight-strip-collapse"]'),
      ).not.toBeNull()
      expect(container.textContent).toContain("Presenter Bob")
      expect(container.textContent).toContain("Viewer Carol")
      expect(harness.reportLayoutSubscriptionState).toHaveBeenLastCalledWith({
        visibleParticipantIds: ["remote-1", "remote-2"],
        spotlightParticipantId: null,
        isStripCollapsed: false,
      })
    })
  })

  describe("Pin preservation across screen share lifecycle", () => {
    it("does not overwrite pinnedParticipantId or call setPinnedParticipantId when screen share starts and stops", () => {
      const participants = makeParticipants(4)
      harness.pinnedParticipantId = "remote-2"
      harness.videoCallContext.participants = participants
      harness.videoCallContext.screenShareTracks = []
      harness.videoCallContext.layoutMode = "auto"

      renderGrid()
      expect(harness.setPinnedParticipantId).not.toHaveBeenCalled()
      expect(harness.togglePinParticipant).not.toHaveBeenCalled()

      // Screen share starts
      harness.videoCallContext = {
        ...harness.videoCallContext,
        screenShareTracks: [makeScreenShareTrack(participants[1])],
      }
      renderGrid()
      expect(harness.setPinnedParticipantId).not.toHaveBeenCalled()
      expect(harness.togglePinParticipant).not.toHaveBeenCalled()

      // Screen share stops
      harness.videoCallContext = {
        ...harness.videoCallContext,
        screenShareTracks: [],
      }
      renderGrid()
      expect(harness.setPinnedParticipantId).not.toHaveBeenCalled()
      expect(harness.togglePinParticipant).not.toHaveBeenCalled()
      expect(harness.pinnedParticipantId).toBe("remote-2")
    })
  })
})
