// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { Track } from "livekit-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const harness = vi.hoisted(() => ({
  lkRoom: null,
  localParticipant: null,
  syncedValue: null,
  participants: [],
  disableAllEffects: null,
  videoCallState: null,
  videoCallOptions: null,
  telemetryProps: null,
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
  useLiveKitParticipants: () => harness.participants,
  isLiveKitReconnectingState: () => false,
}))

vi.mock("@/features/video-call/hooks/useVideoCall", () => ({
  useVideoCall: (_t, options) => {
    harness.videoCallOptions = options
    if (!harness.disableAllEffects) harness.disableAllEffects = vi.fn()
    return {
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
      ...(harness.videoCallState ?? {}),
      disableAllEffects: harness.disableAllEffects,
    }
  },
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

vi.mock("@/features/video-call/hooks/usePresentation", () => ({
  usePresentation: () => ({
    activeState: null,
    isPresentationActive: false,
    showPicker: false,
    setShowPicker: vi.fn(),
    takeoverRequest: null,
    confirmTakeover: vi.fn(),
    cancelTakeover: vi.fn(),
    isUploading: false,
    isPreparing: false,
    uploadError: null,
    clearUploadError: vi.fn(),
    uploadAndStartDeck: vi.fn(),
    startFromMaterial: vi.fn(),
    goToPage: vi.fn(),
    closePresentation: vi.fn(),
    stopLocalPresentationState: vi.fn(),
    handleSignalRPresentationState: vi.fn(),
    activePageUrl: null,
    activePageLoading: false,
    activePageError: null,
    activePageDimensions: null,
    retryActivePage: vi.fn(),
    isClassRoom: false,
    classId: null,
    isTeacher: false,
    canStartPresentation: false,
    canControlPresentation: false,
    isPresentationPresenter: false,
    isActionBusy: false,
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
  computeServerClockOffsetMs: (serverNow, localNow = Date.now()) => {
    if (!serverNow) return 0
    const ms = Date.parse(serverNow)
    return Number.isFinite(ms) ? ms - localNow : 0
  },
}))

vi.mock("@/features/video-call/hooks/useVideoChatSignalR", () => ({
  useVideoChatSignalR: (_sessionId, _token, onEvent) => {
    harness.signalRHandler = onEvent
    return {
      isConnected: Boolean(harness.signalRConnectSeq),
      connection: null,
      connectSeq: harness.signalRConnectSeq ?? 0,
    }
  },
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
  recordingsApi: {
    util: {
      invalidateTags: (tags) => ({ type: "recordingsApi/invalidateTags", payload: tags }),
    },
  },
  useGetRecordingsBySessionQuery: () => ({
    data: harness.sessionRecordings,
    refetch: harness.refetchSessionRecordings ?? (() => {}),
  }),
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

vi.mock("@/features/video-call/hooks/useCallTelemetry", () => {
  const api = {
    ingestUplinkSample: vi.fn(),
    flushNow: vi.fn(),
    getLatestStats: () => ({}),
  }
  return {
    useCallTelemetry: (args) => {
      harness.telemetryProps = args
      return api
    },
  }
})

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
    harness.participants = []
    harness.disableAllEffects = vi.fn()
    harness.videoCallState = null
    harness.videoCallOptions = null
    harness.telemetryProps = null
    delete document.documentElement.dataset.lowPower
    harness.callInfo = {
      roomId: "42",
      apiRoomId: 42,
      sessionId: "s-1",
      egressProfile: "full",
      highQuality: false,
      roomData: { id: 42, name: "Room 42", creatorId: 7 },
      user: { accountId: 7 },
    }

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
        mediaStreamTrack: {
          id: "cam-track-1",
          applyConstraints: vi.fn(async () => {}),
          getSettings: () => ({ width: 1280, height: 720 }),
        },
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
    vi.useRealTimers()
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
      maxBitrate: 1_800_000,
      maxFramerate: 30,
    })
    expect(harness.lkRoom.options.publishDefaults.videoEncoding).toEqual({
      maxBitrate: 1_800_000,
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

    // 3 congested polls -> uplinkGuard enters Tier 1
    for (let i = 0; i < 3; i += 1) {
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
      maxBitrate: 1_800_000,
      maxFramerate: 30,
    })
    expect(camSender.setParameters).not.toHaveBeenCalled()
    vi.useRealTimers()
  })

  const renderContent = async (extraProps = {}) => {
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
          {...extraProps}
        />,
      )
    })
  }

  const emitTelemetrySample = async (sample) => {
    await act(async () => {
      harness.telemetryProps.onTelemetrySample(sample)
    })
  }

  const emitOverloadedSample = async () => {
    await emitTelemetrySample({ qLimitCpuMs: 4000 })
  }

  const flushMicrotasks = async () => {
    for (let i = 0; i < 10; i += 1) await Promise.resolve()
  }

  const getCameraVideoTrack = () =>
    harness.localParticipant.getTrackPublication(Track.Source.Camera).videoTrack

  it("does not resize camera on initial mount or on screenShareVideoMode change", async () => {
    const videoTrack = getCameraVideoTrack()
    await renderContent()

    expect(videoTrack.mediaStreamTrack.applyConstraints).not.toHaveBeenCalled()
    expect(videoTrack.restartTrack).not.toHaveBeenCalled()

    await act(async () => {
      harness.syncedValue.setScreenShareVideoMode(true)
    })

    expect(videoTrack.mediaStreamTrack.applyConstraints).not.toHaveBeenCalled()
    expect(videoTrack.restartTrack).not.toHaveBeenCalled()
  })

  it("does not resize camera when uplinkGuard.tier changes", async () => {
    vi.useFakeTimers()
    const videoTrack = getCameraVideoTrack()
    const camSender = harness.localParticipant.getTrackPublication(
      Track.Source.Camera,
    ).track.sender
    camSender.getStats = vi.fn(async () =>
      new Map([["0", { type: "outbound-rtp", kind: "video", qualityLimitationReason: "bandwidth" }]]),
    )

    await renderContent()
    for (let i = 0; i < 3; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(2000)
        await Promise.resolve()
        await Promise.resolve()
      })
    }

    expect(harness.syncedValue.uplinkGuard.tier).toBe(1)
    expect(videoTrack.mediaStreamTrack.applyConstraints).not.toHaveBeenCalled()
    expect(videoTrack.restartTrack).not.toHaveBeenCalled()
    vi.useRealTimers()
  })

  it("resizes camera with applyConstraints on h720 -> h360 and skips restartTrack on success", async () => {
    const videoTrack = getCameraVideoTrack()
    await renderContent()

    // Enter a large room as a non-host/non-presenter -> cameraPreset becomes h360.
    harness.callInfo = {
      ...harness.callInfo,
      user: { accountId: 9 },
    }
    harness.participants = Array.from({ length: 26 }, (_, i) => ({
      identity: String(100 + i),
      metadata: "{}",
    }))
    await renderContent()

    expect(videoTrack.mediaStreamTrack.applyConstraints).toHaveBeenCalledTimes(1)
    expect(videoTrack.mediaStreamTrack.applyConstraints).toHaveBeenCalledWith({
      width: { ideal: 640 },
      height: { ideal: 360 },
    })
    expect(videoTrack.restartTrack).not.toHaveBeenCalled()
  })

  it("reuses applyConstraints on repeated h720 -> h360 -> h720 -> h360 transitions on the same track", async () => {
    const videoTrack = getCameraVideoTrack()
    await renderContent()

    // Enter a large room as a non-host -> cameraPreset becomes h360.
    harness.callInfo = {
      ...harness.callInfo,
      user: { accountId: 9 },
    }
    const largeRoomParticipants = Array.from({ length: 26 }, (_, i) => ({
      identity: String(100 + i),
      metadata: "{}",
    }))
    harness.participants = largeRoomParticipants

    // h720 -> h360
    await renderContent()
    // h360 -> h720
    harness.participants = []
    await renderContent()
    // h720 -> h360 again
    harness.participants = largeRoomParticipants
    await renderContent()

    expect(videoTrack.mediaStreamTrack.applyConstraints).toHaveBeenCalledTimes(3)
    expect(videoTrack.mediaStreamTrack.applyConstraints.mock.calls).toEqual([
      [{ width: { ideal: 640 }, height: { ideal: 360 } }],
      [{ width: { ideal: 1280 }, height: { ideal: 720 } }],
      [{ width: { ideal: 640 }, height: { ideal: 360 } }],
    ])
    expect(videoTrack.restartTrack).not.toHaveBeenCalled()
  })

  it("falls back to restartTrack preserving deviceId/facingMode and never retries an attempted preset", async () => {
    const videoTrack = getCameraVideoTrack()
    const { VideoPresets } = await import("livekit-client")
    videoTrack.mediaStreamTrack.applyConstraints = vi.fn(() =>
      Promise.reject(new Error("OverconstrainedError")),
    )
    videoTrack.mediaStreamTrack.getSettings = () => ({
      width: 1280,
      height: 720,
      deviceId: "cam-device-1",
      facingMode: "user",
    })

    await renderContent()
    expect(videoTrack.restartTrack).not.toHaveBeenCalled()

    harness.callInfo = {
      ...harness.callInfo,
      user: { accountId: 9 },
    }
    const largeRoomParticipants = Array.from({ length: 26 }, (_, i) => ({
      identity: String(100 + i),
      metadata: "{}",
    }))
    harness.participants = largeRoomParticipants
    await renderContent()
    await act(async () => {
      await Promise.resolve()
    })

    expect(videoTrack.restartTrack).toHaveBeenCalledTimes(1)
    expect(videoTrack.restartTrack).toHaveBeenLastCalledWith({
      resolution: VideoPresets.h360.resolution,
      deviceId: "cam-device-1",
      facingMode: "user",
    })

    // Transition h360 -> h720 -> h360 -> h720; already-attempted presets must not
    // trigger restartTrack again on the same track.id.
    harness.participants = []
    await renderContent()
    await act(async () => {
      await Promise.resolve()
    })
    expect(videoTrack.restartTrack).toHaveBeenCalledTimes(2)
    expect(videoTrack.restartTrack).toHaveBeenLastCalledWith({
      resolution: VideoPresets.h720.resolution,
      deviceId: "cam-device-1",
      facingMode: "user",
    })

    harness.participants = largeRoomParticipants
    await renderContent()
    harness.participants = []
    await renderContent()
    await act(async () => {
      await Promise.resolve()
    })
    expect(videoTrack.restartTrack).toHaveBeenCalledTimes(2)
  })

  it("disables effects and marks document low-power on false -> true without disabling the camera", async () => {
    const setIsLowPower = vi.fn()
    await renderContent({ isLowPower: false, setIsLowPower })
    expect(harness.disableAllEffects).not.toHaveBeenCalled()
    expect(document.documentElement.dataset.lowPower).toBeUndefined()

    await renderContent({ isLowPower: true, setIsLowPower })

    expect(harness.disableAllEffects).toHaveBeenCalledTimes(1)
    expect(document.documentElement.dataset.lowPower).toBe("true")
    expect(harness.localParticipant.setCameraEnabled).not.toHaveBeenCalledWith(false)
  })

  it("does not invoke disableAllEffects when mounted with isLowPower already true", async () => {
    await renderContent({ isLowPower: true })

    expect(document.documentElement.dataset.lowPower).toBe("true")
    expect(harness.disableAllEffects).not.toHaveBeenCalled()
  })

  it("shows the low-power suggestion in the status card after 3 consecutive overloaded samples", async () => {
    await renderContent()

    await emitOverloadedSample()
    await emitOverloadedSample()
    expect(
      document.querySelector('[data-testid="banner-low-power-suggestion"]'),
    ).toBeNull()

    // A healthy sample resets the consecutive overload counter.
    await emitTelemetrySample({ qLimitCpuMs: 0, uiFps: 60 })
    await emitOverloadedSample()
    await emitOverloadedSample()
    expect(
      document.querySelector('[data-testid="banner-low-power-suggestion"]'),
    ).toBeNull()

    await emitOverloadedSample()
    const card = document.querySelector('[data-testid="call-status-banners"]')
    expect(card).not.toBeNull()
    expect(
      card.querySelector('[data-testid="banner-low-power-suggestion"]'),
    ).not.toBeNull()
    expect(
      document.querySelectorAll('[data-testid="call-status-banners"]'),
    ).toHaveLength(1)
  })

  it("does not show the low-power suggestion when mediaFlags.lowPowerSuggestionEnabled is false", async () => {
    harness.callInfo = {
      ...harness.callInfo,
      mediaFlags: { lowPowerSuggestionEnabled: false },
    }
    await renderContent()

    await emitOverloadedSample()
    await emitOverloadedSample()
    await emitOverloadedSample()

    expect(
      document.querySelector('[data-testid="banner-low-power-suggestion"]'),
    ).toBeNull()
    expect(
      document.querySelector('[data-testid="call-status-banners"]'),
    ).toBeNull()
  })

  it("does not show the low-power suggestion again after dismissal within the same session", async () => {
    await renderContent()
    await emitOverloadedSample()
    await emitOverloadedSample()
    await emitOverloadedSample()
    expect(
      document.querySelector('[data-testid="banner-low-power-suggestion"]'),
    ).not.toBeNull()

    await act(async () => {
      document.querySelector('[data-testid="low-power-suggest-dismiss"]').click()
    })
    expect(
      document.querySelector('[data-testid="banner-low-power-suggestion"]'),
    ).toBeNull()

    await emitOverloadedSample()
    await emitOverloadedSample()
    await emitOverloadedSample()
    expect(
      document.querySelector('[data-testid="banner-low-power-suggestion"]'),
    ).toBeNull()
    expect(
      document.querySelector('[data-testid="call-status-banners"]'),
    ).toBeNull()
  })

  it("yields the banner slot to banner-cpu-effects while uplinkGuard.cpuNotice is active", async () => {
    vi.useFakeTimers()
    harness.videoCallState = { hasVideoEffects: true }
    await renderContent()

    harness.videoCallOptions.onTimingUpdate({
      segP95Ms: 500,
      beautyAvgMs: 10,
      lastSegMs: 10,
      sampleCount: 3,
    })
    await act(async () => {
      vi.advanceTimersByTime(2000)
      await flushMicrotasks()
    })

    await emitOverloadedSample()
    await emitOverloadedSample()
    await emitOverloadedSample()

    const card = document.querySelector('[data-testid="call-status-banners"]')
    expect(card).not.toBeNull()
    expect(
      card.querySelector('[data-testid="banner-cpu-effects"]'),
    ).not.toBeNull()
    expect(
      document.querySelector('[data-testid="banner-low-power-suggestion"]'),
    ).toBeNull()
  })

  it("accepting the low-power suggestion calls setIsLowPower(true) and hides the banner", async () => {
    const setIsLowPower = vi.fn()
    await renderContent({ setIsLowPower })
    await emitOverloadedSample()
    await emitOverloadedSample()
    await emitOverloadedSample()
    expect(
      document.querySelector('[data-testid="banner-low-power-suggestion"]'),
    ).not.toBeNull()

    await act(async () => {
      document.querySelector('[data-testid="low-power-suggest-accept"]').click()
    })

    expect(setIsLowPower).toHaveBeenCalledWith(true)
    expect(
      document.querySelector('[data-testid="banner-low-power-suggestion"]'),
    ).toBeNull()
  })

  it("syncs active recording two-way, refetches on SignalR connect, and avoids storage-limit toast for class Partial Completed", async () => {
    const { toast } = await import("react-hot-toast")
    const errSpy = vi.spyOn(toast, "error").mockImplementation(() => {})
    const infoSpy = vi.spyOn(toast, "info").mockImplementation(() => {})
    const refetchSpy = vi.fn()
    sessionStorage.clear()

    harness.callInfo = {
      ...harness.callInfo,
      roomData: { id: 42, name: "Class 42", creatorId: 7, roomType: "Class", isClassRoom: true },
    }
    harness.refetchSessionRecordings = refetchSpy
    harness.signalRConnectSeq = 1
    harness.sessionRecordings = [
      {
        recordingId: 101,
        egressId: "EG_CLASS_LIVE",
        status: "active",
        startedByAccountId: 7,
        isClassRecording: true,
        createdAt: "2026-12-30T03:00:00.000Z",
        serverNow: "2026-12-30T03:00:10.000Z",
      },
    ]

    try {
      await renderContent()
      expect(refetchSpy).toHaveBeenCalledTimes(1)
      expect(harness.syncedValue.isRecording).toBe(true)
      expect(harness.syncedValue.egressId).toBe("EG_CLASS_LIVE")

      // Refetch returns a Partial Completed class recording with no active recording -> resets isRecording to false
      // and shows class auto-stop message instead of personal storage-limit warning.
      harness.sessionRecordings = [
        {
          recordingId: 102,
          egressId: "EG_CLASS_STOPPED",
          status: "Partial Completed",
          startedByAccountId: 7,
          isClassRecording: true,
          createdAt: "2026-12-30T03:00:00.000Z",
        },
      ]
      await renderContent()
      expect(harness.syncedValue.isRecording).toBe(false)
      expect(errSpy).toHaveBeenCalledWith(
        expect.stringContaining("lớp học"),
        expect.any(Object),
      )
      expect(errSpy).not.toHaveBeenCalledWith(
        expect.stringContaining("dung lượng lưu trữ"),
        expect.any(Object),
      )
    } finally {
      errSpy.mockRestore()
      infoSpy.mockRestore()
      harness.sessionRecordings = undefined
      harness.refetchSessionRecordings = undefined
      harness.signalRConnectSeq = 0
      harness.signalRHandler = null
      sessionStorage.clear()
    }
  })
})
