// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { Track } from "livekit-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const harness = vi.hoisted(() => ({
  lkRoom: null,
  localParticipant: null,
  syncedValue: null,
  callInfo: {
    roomId: "42",
    apiRoomId: 42,
    sessionId: "s-1",
    egressProfile: "full",
    highQuality: false,
    roomData: { id: 42, name: "Room 42", creatorId: 7 },
    user: { accountId: 7 },
  },
}))

vi.mock("react-redux", () => ({
  useSelector: (selector) =>
    selector({
      auth: { token: "auth-token", user: { accountId: 7 } },
      videoCall: {
        isInCall: true,
        isPiP: false,
        callInfo: harness.callInfo,
        isBreakoutActive: false,
        parentSessionId: null,
      },
    }),
  useDispatch: () => () => {},
}))

vi.mock("@livekit/components-react", () => ({
  useMaybeRoomContext: () => harness.lkRoom,
  useLocalParticipant: () => ({
    localParticipant: harness.localParticipant,
    isScreenShareEnabled: false,
    isMicrophoneEnabled: true,
    isCameraEnabled: true,
  }),
  RoomAudioRenderer: () => null,
}))

vi.mock("@/features/video-call/hooks/useLiveKitRoomState", () => ({
  useLiveKitConnectionState: () => "connected",
  useLiveKitParticipants: () => [],
  isLiveKitReconnectingState: () => false,
}))

vi.mock("@/features/video-call/hooks/useVideoCall", () => ({
  useVideoCall: () => ({
    micOn: true,
    cameraOn: true,
    isTogglingMic: false,
    isTogglingCam: false,
    toggleAudio: vi.fn(),
    toggleVideo: vi.fn(),
    leaveMeeting: vi.fn(),
    isJoined: true,
    switchBeauty: vi.fn(),
    processorStatus: "idle",
    hasVideoEffects: false,
    disableAllEffects: vi.fn(),
  }),
}))

vi.mock("@/features/video-call/hooks/useScreenShare", () => ({
  useScreenShare: () => ({
    screenShareOn: false,
    screenShareTrackRef: null,
    screenShareTracks: [],
    presenterId: null,
    isLocalScreenShare: false,
    isTogglingScreenShare: false,
    canShareScreen: true,
    toggleScreenShare: vi.fn(),
    presenterDisplayName: "",
    showTakeoverModal: false,
    setShowTakeoverModal: vi.fn(),
    confirmTakeoverScreenShare: vi.fn(),
    showScreenPicker: false,
    screenSources: [],
    screenPermission: null,
    isLoadingScreenSources: false,
    screenPickerError: null,
    screenShareSelection: null,
    closeScreenPicker: vi.fn(),
    confirmScreenPicker: vi.fn(),
    refreshScreenSources: vi.fn(),
    openScreenPermissionSettings: vi.fn(),
  }),
}))

vi.mock("@/features/video-call/hooks/useWatchTogether", () => ({
  useWatchTogether: () => ({
    isMediaActive: false,
    videoId: null,
    mediaTitle: "",
    isMediaHost: false,
    isStarting: false,
    isStopping: false,
    startMedia: vi.fn(),
    stopMedia: vi.fn(),
    stopLocal: vi.fn(),
    playerRef: { current: null },
    needsTapToSync: false,
    syncError: null,
    tapToSync: vi.fn(),
    reportError: vi.fn(),
  }),
}))

vi.mock("@/features/video-call/hooks/useRecording", () => ({
  useRecording: () => ({
    isTogglingRecording: false,
    hasPersonalRecordPrivilege: false,
    handleToggleRecording: vi.fn(),
    showStopModal: false,
    confirmStopRecording: vi.fn(),
    cancelStopRecording: vi.fn(),
  }),
}))

vi.mock("@/features/video-call/hooks/useRecordingStatus", () => ({
  useRecordingStatus: () => ({ elapsedSeconds: 0 }),
}))

vi.mock("@/features/video-call/hooks/useVideoChatSignalR", () => ({
  useVideoChatSignalR: () => ({ isConnected: false, connection: null }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: {} }),
}))

vi.mock("@/features/video-call/hooks/useCallActions", () => ({
  useCallActions: () => ({
    enterPiP: vi.fn(),
    exitPiP: vi.fn(),
    returnToCall: vi.fn(),
    isPiPSupported: false,
    handleToggleMic: vi.fn(),
    handleToggleCam: vi.fn(),
    handleSendMessage: vi.fn(),
    handleLeaveSession: vi.fn(),
    handleCopyLink: vi.fn(),
    handleToggleScreenShare: vi.fn(),
  }),
}))

vi.mock("@/features/video-call/hooks/useParticipantList", () => ({
  useParticipantList: () => ({ participants: [], isHandRaised: false }),
  parseMetadata: () => ({}),
}))

vi.mock("@/store/api/recordingsApi", () => ({
  useGetRecordingsBySessionQuery: () => ({ data: undefined }),
}))

vi.mock("@/features/video-call/hooks/useParticipantAudioEffect", () => ({
  useParticipantAudioEffect: () => {},
}))

vi.mock("@/features/video-call/hooks/useSavedParticipantVolumes", () => ({
  useSavedParticipantVolumes: () => {},
}))

vi.mock("@/features/video-call/hooks/useSubscriptionPolicy", () => ({
  useSubscriptionPolicy: () => ({
    isDownlinkConstrained: false,
    tabHiddenPaused: false,
  }),
}))

vi.mock("@/features/video-call/hooks/useNavigateRef", () => ({
  getNavigate: () => vi.fn(),
  getLocation: () => ({ pathname: "/vi/meet/42" }),
}))

vi.mock("@/features/video-call/hooks/useSpeakingStats", () => ({
  useSpeakingStats: () => ({ statsMap: {}, participantsList: [] }),
}))

vi.mock("@/features/video-call/hooks/useRoomLifecycle.jsx", () => ({
  useRoomLifecycle: () => ({ closingRemainingSeconds: null }),
}))

vi.mock("@/store/api/roomsApi", () => ({
  roomsApi: { util: { updateQueryData: vi.fn(), invalidateTags: vi.fn() } },
  useGetRoomCoHostQuery: () => ({ data: null }),
  useGetRoomStateQuery: () => ({ data: null }),
  useGetRoomParticipantsQuery: () => ({ data: [] }),
}))

vi.mock("@/features/video-call/hooks/useChatManager", () => ({
  useChatManager: () => ({
    chatSend: vi.fn(),
    chatMessages: [],
    combinedAiMessages: [],
    addOptimisticAiMessage: vi.fn(),
    updateAiInteraction: vi.fn(),
    isCurrentUserPrompting: false,
    startNewThread: vi.fn(),
    continueThread: vi.fn(),
    appendAssistantTurn: vi.fn(),
    getConversationThread: vi.fn(),
    triggerStarterGreeting: vi.fn(),
    loadMoreMeetingSuggestions: vi.fn(),
    chatPublicAi: vi.fn(),
    chatPrivateAi: vi.fn(),
    unreadRoomChat: 0,
    setUnreadRoomChat: vi.fn(),
    unreadAiChat: 0,
    setUnreadAiChat: vi.fn(),
  }),
}))

vi.mock("@/features/video-call/hooks/useSubtitleControls", () => ({
  useSubtitleControls: () => ({
    isStarting: false,
    isStopping: false,
    subtitleSupportedLangs: ["en", "vi"],
    startSubtitles: vi.fn(),
    stopSubtitles: vi.fn(),
    changeSubtitleLanguage: vi.fn(),
  }),
}))

vi.mock("@/features/video-call/hooks/useExternalAiAgents", () => ({
  useExternalAiAgents: () => ({
    externalAgents: [],
    connectedExternalAgents: [],
    hasConnectedExternalAgent: false,
    myExternalAgent: null,
    lastIssuedCredentials: null,
    showExternalAgentModal: false,
    setShowExternalAgentModal: vi.fn(),
    modalError: null,
    isRegistering: false,
    isRefreshing: false,
    isRemoving: false,
    canRemoveAgent: () => false,
    registerAgent: vi.fn(),
    refreshAgentToken: vi.fn(),
    removeAgent: vi.fn(),
  }),
}))

vi.mock("@/features/rooms/hooks/useDeviceSelection", () => ({
  useDeviceSelection: () => ({ refreshDevices: vi.fn() }),
}))

vi.mock("@/shared/components/ui/ConfirmationModal", () => ({
  default: () => null,
}))
vi.mock("@/features/video-call/components/RoomClosingWarningModal", () => ({
  default: () => null,
}))
vi.mock("@/features/video-call/components/DesktopScreenPickerModal", () => ({
  default: () => null,
}))
vi.mock("@/features/video-call/components/ExternalAiAgentModal", () => ({
  default: () => null,
}))
vi.mock("@/features/video-call/components/settings/RoomSettingsModal", () => ({
  default: () => null,
}))

import GlobalCallContent from "./GlobalCallContent"

describe("GlobalCallContent module & ADR-0022", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    localStorage.clear()
    harness.syncedValue = null

    const camSender = {
      getParameters: vi.fn(() => ({
        encodings: [{ active: true, maxBitrate: 1_200_000, maxFramerate: 24 }],
      })),
      setParameters: vi.fn(async () => {}),
    }

    const camPub = {
      source: Track.Source.Camera,
      isMuted: false,
      track: { sender: camSender },
      videoTrack: {
        sender: camSender,
        mediaStreamTrack: { getSettings: () => ({ width: 1280, height: 720 }) },
        restartTrack: vi.fn(async () => {}),
      },
    }

    harness.localParticipant = {
      identity: "7",
      metadata: "{}",
      getTrackPublication: (source) =>
        source === Track.Source.Camera ? camPub : null,
      setMicrophoneEnabled: vi.fn(async () => {}),
      setCameraEnabled: vi.fn(async () => {}),
    }

    harness.lkRoom = {
      name: "room-42",
      options: {
        videoCaptureDefaults: {},
        publishDefaults: {},
      },
      localParticipant: harness.localParticipant,
      on: vi.fn(),
      off: vi.fn(),
      startAudio: vi.fn(async () => {}),
    }

    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    vi.clearAllMocks()
  })

  it("exports the component without any dependency on the deleted hook", () => {
    expect(typeof GlobalCallContent).toBe("function")
  })

  it("defaults maxTiles to 9 and updates RTCRtpSender.setParameters on live HighQuality toggle", async () => {
    await act(async () => {
      root.render(
        <GlobalCallContent
          receiveSystemMsgs={true}
          setReceiveSystemMsgs={vi.fn()}
          joinLeaveSound={false}
          setJoinLeaveSound={vi.fn()}
          panelState={{ activeSidePanel: null, setActiveSidePanel: vi.fn() }}
          speakingAssistantEnabled={false}
          setSpeakingAssistantEnabled={vi.fn()}
          onSync={(_room, value) => {
            harness.syncedValue = value
          }}
          onClear={vi.fn()}
        />,
      )
    })

    expect(harness.syncedValue.maxTiles).toBe(9)
    expect(harness.syncedValue.apiRoomId).toBe(42)

    const camSender = harness.localParticipant.getTrackPublication(
      Track.Source.Camera,
    ).track.sender

    camSender.setParameters.mockClear()

    await act(async () => {
      harness.syncedValue.setRoomHighQuality(true)
    })

    expect(camSender.setParameters).toHaveBeenCalled()
    const lastCall = camSender.setParameters.mock.calls.at(-1)[0]
    expect(lastCall.encodings[0]).toMatchObject({
      maxBitrate: 1_700_000,
      maxFramerate: 30,
    })
    expect(harness.lkRoom.options.publishDefaults.videoEncoding).toEqual({
      maxBitrate: 1_700_000,
      maxFramerate: 30,
    })
  })

  it("does not overwrite RTCRtpSender parameters while uplinkGuard.tier >= 1", async () => {
    vi.useFakeTimers()
    const camSender = harness.localParticipant.getTrackPublication(
      Track.Source.Camera,
    ).track.sender
    camSender.getStats = vi.fn(async () =>
      new Map([["0", { type: "outbound-rtp", kind: "video", qualityLimitationReason: "bandwidth" }]]),
    )

    await act(async () => {
      root.render(
        <GlobalCallContent
          receiveSystemMsgs={true}
          setReceiveSystemMsgs={vi.fn()}
          joinLeaveSound={false}
          setJoinLeaveSound={vi.fn()}
          panelState={{ activeSidePanel: null, setActiveSidePanel: vi.fn() }}
          speakingAssistantEnabled={false}
          setSpeakingAssistantEnabled={vi.fn()}
          onSync={(_room, value) => {
            harness.syncedValue = value
          }}
          onClear={vi.fn()}
        />,
      )
    })

    // 2 congested polls -> uplinkGuard enters Tier 1
    for (let i = 0; i < 2; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(2000)
        await Promise.resolve()
        await Promise.resolve()
      })
    }
    expect(harness.syncedValue.uplinkGuard.tier).toBe(1)

    camSender.setParameters.mockClear()

    // Toggling HighQuality while tier >= 1 syncs lkRoom.options but must NOT
    // overwrite active RTCRtpSender parameters.
    await act(async () => {
      harness.syncedValue.setRoomHighQuality(true)
    })

    expect(harness.lkRoom.options.publishDefaults.videoEncoding).toEqual({
      maxBitrate: 1_700_000,
      maxFramerate: 30,
    })
    expect(camSender.setParameters).not.toHaveBeenCalled()
    vi.useRealTimers()
  })

  it("reports call.setActive on mount and resets active:false on unmount for Catspeak Desktop", async () => {
    const setActive = vi.fn().mockResolvedValue({ ok: true })
    window.catspeakDesktop = {
      isDesktop: true,
      call: { setActive },
    }
    try {
      await act(async () => {
        root.render(
          <GlobalCallContent
            receiveSystemMsgs={true}
            setReceiveSystemMsgs={vi.fn()}
            joinLeaveSound={false}
            setJoinLeaveSound={vi.fn()}
            panelState={{ activeSidePanel: null, setActiveSidePanel: vi.fn() }}
            speakingAssistantEnabled={false}
            setSpeakingAssistantEnabled={vi.fn()}
            onSync={vi.fn()}
            onClear={vi.fn()}
          />,
        )
      })

      expect(setActive).toHaveBeenCalledWith({
        active: true,
        roomId: "42",
        sessionId: "s-1",
        isRecording: false,
      })

      await act(async () => {
        root.unmount()
      })
      root = createRoot(container)
      expect(setActive).toHaveBeenLastCalledWith({ active: false })
    } finally {
      delete window.catspeakDesktop
    }
  })
})
