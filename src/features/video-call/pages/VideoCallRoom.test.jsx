// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const harness = vi.hoisted(() => ({
  context: null,
  connectionState: "connected",
}))

vi.mock("react-router-dom", () => ({
  Navigate: () => null,
  useParams: () => ({ lang: "en" }),
}))

vi.mock("react-redux", () => ({
  useSelector: (selector) =>
    selector({
      videoCall: {
        isBreakoutActive: false,
        callInfo: { user: { accountId: 1 } },
      },
      auth: { user: { accountId: 1 } },
    }),
  useDispatch: () => vi.fn(),
}))

vi.mock("@/store/slices/authSlice", () => ({
  default: (state = {}) => state,
  logout: Object.assign(() => ({ type: "auth/logout" }), {
    match: (action) => action?.type === "auth/logout",
  }),
  selectCurrentUser: (state) => state?.auth?.user ?? null,
}))

vi.mock("@/store/slices/videoCallSlice", () => ({
  default: (state = {}) => state,
  exitBreakout: () => ({ type: "test/exitBreakout" }),
}))

vi.mock("@/store/api/presentationApi", async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    useGetPresentableClassMaterialsQuery: () => ({
      data: null,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }),
    useGetPresentablePersonalMaterialsQuery: () => ({
      data: null,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }),
  }
})

vi.mock("@/store/api/roomsApi", () => ({
  useStopBreakoutRoomsMutation: () => [
    vi.fn(() => ({ unwrap: () => Promise.resolve() })),
  ],
}))

vi.mock("react-hot-toast", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

vi.mock("framer-motion", () => ({
  motion: { div: "div" },
  AnimatePresence: ({ children }) => children,
}))

vi.mock("livekit-client", () => ({
  ConnectionState: {
    Connected: "connected",
    Reconnecting: "reconnecting",
    SignalReconnecting: "signal-reconnecting",
    Disconnected: "disconnected",
  },
}))

vi.mock("@/features/video-call/hooks/useLiveKitRoomState", () => ({
  useLiveKitConnectionState: () => harness.connectionState,
}))

vi.mock(
  "@/features/video-call/context/GlobalVideoCallProvider",
  () => ({
    useGlobalVideoCall: () => harness.context,
  }),
)

vi.mock("@/features/video-call/context/VideoCallProvider", () => ({
  VideoCallProvider: ({ children }) => children ?? null,
}))

vi.mock("@/features/games/context/GameContext", () => ({
  GameProvider: ({ children }) => children ?? null,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}))

vi.mock("@/shared/hooks/useMediaQuery", () => ({
  useMediaQuery: () => false,
}))

vi.mock("@/features/video-call/utils/roomTypeHelpers", () => ({
  canViewSpeakingTimeBalance: () => false,
  isBreakoutSupported: () => false,
  isSpeakingTimeBalanceSupported: () => false,
}))

vi.mock("@/features/video-call/hooks/useBreakoutTimer", () => ({
  useBreakoutTimer: () => ({
    countdownSeconds: 0,
    formattedTime: "00:00",
    breakoutStatus: null,
    isSessionBreakoutActive: false,
  }),
}))

vi.mock("@/features/video-call/utils/watchPlayerVars", () => ({
  shouldShowCenterPlay: () => false,
}))

vi.mock("@/features/video-call/utils/watchMediaLayout", () => ({
  getWatchMediaUnitClass: () => "",
}))

vi.mock("@/features/video-call", () => ({
  VideoGrid: () => null,
  ParticipantList: () => null,
  ChatBox: () => null,
  ControlBar: () => null,
  RoomHeader: () => null,
}))

vi.mock("@/features/video-call/components/BackgroundsAndEffectsPanel", () => ({
  default: () => null,
}))
vi.mock("@/features/video-call/components/TroubleshootModal", () => ({
  default: () => null,
}))
vi.mock("@/features/video-call/components/VirtualBackgroundPicker", () => ({
  default: () => null,
}))
vi.mock("@/features/video-call/components/AvatarUrlPicker", () => ({
  default: () => null,
}))
vi.mock("@/features/video-call/components/ChooseLayoutPanel", () => ({
  default: () => null,
}))
vi.mock("@/features/video-call/components/SubtitleOverlay", () => ({
  default: () => null,
}))
vi.mock("@/features/video-call/components/SubtitleOverlayNonAI", () => ({
  default: () => null,
}))
vi.mock("@/features/video-call/components/SyncedYouTubePlayer", () => ({
  default: () => null,
}))
vi.mock("@/features/video-call/components/MediaParticipantStrip", () => ({
  default: () => null,
}))
vi.mock("@/features/video-call/components/WatchTogetherToolbar", () => ({
  default: () => null,
}))
vi.mock("@/features/video-call/components/WatchTogetherPanel", () => ({
  default: () => null,
}))
vi.mock(
  "@/features/video-call/components/breakout-rooms/active/BreakoutBanner",
  () => ({ default: () => null }),
)
vi.mock(
  "@/features/video-call/components/breakout-rooms/BreakoutSidebarPanel",
  () => ({ default: () => null }),
)
vi.mock("@/features/video-call/components/SpeakingTimeBalancePanel", () => ({
  default: () => null,
}))
vi.mock("@/features/video-call/components/VideoCallLoading", () => ({
  default: () => null,
}))

// Smoke test: proves the page (and its lazy import graph) still resolves after
// the second /hubs/videochat connection and the duplicate panel trees were
// removed.
import VideoCallRoom, {
  VideoCallRoomContent,
  default as DefaultExport,
} from "./VideoCallRoom"

describe("VideoCallRoom module", () => {
  it("exports the routed component", () => {
    expect(typeof VideoCallRoom).toBe("function")
    expect(DefaultExport).toBe(VideoCallRoom)
    expect(typeof VideoCallRoomContent).toBe("function")
  })
})

describe("VideoCallRoom reconnect exhausted banner", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    harness.connectionState = "connected"
    harness.context = {
      showChat: false,
      showParticipants: false,
      showLayout: false,
      showSpeakingTimeBalance: false,
      showVirtualBackground: false,
      showAvatarPicker: false,
      showBreakout: false,
      activeSidePanel: null,
      setActiveSidePanel: vi.fn(),
      showTroubleshoot: false,
      setShowTroubleshoot: vi.fn(),
      isAISession: false,
      showCC: false,
      user: { accountId: 1 },
      location: { pathname: "/en/room/42" },
      sessionId: 99,
      room: { id: 42, roomType: "custom" },
      messages: [],
      handleSendMessage: vi.fn(),
      isConnected: true,
      enterPiP: vi.fn(),
      showRoomSubtitles: false,
      participants: [],
      isHost: false,
      mediaActive: false,
      mediaVideoId: null,
      mediaTitle: "",
      isMediaHost: false,
      isStartingMedia: false,
      isStoppingMedia: false,
      startMedia: vi.fn(),
      stopMedia: vi.fn(),
      mediaPlayerRef: { current: null },
      needsTapToSync: false,
      syncError: null,
      tapToSync: vi.fn(),
      reportSyncError: vi.fn(),
      showWatchTogether: false,
      setShowWatchTogether: vi.fn(),
      rejoinExhausted: true,
      manualRejoin: vi.fn(),
    }
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("shows the exhausted banner, hides the reconnecting blocker, and calls manualRejoin", () => {
    act(() => {
      root.render(<VideoCallRoomContent />)
    })

    let banner = container.querySelector(
      '[data-testid="reconnect-exhausted-banner"]',
    )
    expect(banner).not.toBeNull()
    expect(banner.getAttribute("role")).toBe("alert")
    expect(banner.textContent).toContain(
      "Connection lost. Automatic reconnect stopped.",
    )
    const button = banner.querySelector(
      '[data-testid="reconnect-now-button"]',
    )
    expect(button).not.toBeNull()
    expect(button.className).toContain("min-h-[44px]")
    expect(button.textContent).toContain("Reconnect now")

    // Simulate LiveKit reconnecting while recovery is exhausted: the
    // full-screen blocker must not cover the manual reconnect button.
    harness.connectionState = "reconnecting"
    act(() => {
      root.render(<VideoCallRoomContent />)
    })
    banner = container.querySelector(
      '[data-testid="reconnect-exhausted-banner"]',
    )
    expect(banner).not.toBeNull()
    expect(container.textContent).not.toContain("Reconnecting to call...")

    act(() => {
      container.querySelector('[data-testid="reconnect-now-button"]').click()
    })
    expect(harness.context.manualRejoin).toHaveBeenCalledTimes(1)
  })

  it("still shows the full-screen reconnecting overlay when recovery is not exhausted", () => {
    harness.context.rejoinExhausted = false

    act(() => {
      root.render(<VideoCallRoomContent />)
    })
    harness.connectionState = "reconnecting"
    act(() => {
      root.render(<VideoCallRoomContent />)
    })

    expect(
      container.querySelector('[data-testid="reconnect-exhausted-banner"]'),
    ).toBeNull()
    expect(container.textContent).toContain("Reconnecting to call...")
  })
})
