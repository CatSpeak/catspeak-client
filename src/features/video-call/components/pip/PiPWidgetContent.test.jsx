// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  context: null,
  dominant: null,
  reportLayoutSubscriptionState: vi.fn(),
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => harness.context,
}))

vi.mock("../../context/videoCallHotContexts", () => ({
  useSessionCountdown: (fallback) => fallback,
}))

vi.mock("@/features/video-call/hooks/useDominantSpeaker", () => ({
  useDominantSpeaker: () => harness.dominant,
}))

vi.mock("@/features/video-call/hooks/useSessionTimer", () => ({
  useSessionTimer: () => ({ formattedRemaining: "10:00", hasDuration: true }),
}))

vi.mock("@/store/api/livekitApi", () => ({
  useRaiseHandMutation: () => [vi.fn()],
}))

vi.mock("@livekit/components-react", () => ({
  useIsSpeaking: () => false,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      rooms: {
        videoCall: {
          participantList: { youSuffix: "(You)" },
          screenShare: { pipSharingBadge: "Sharing" },
        },
      },
    },
  }),
}))

vi.mock("./PiPControlBar", () => ({
  default: () => <div data-testid="pip-control-bar" />,
}))

vi.mock("@/features/video-call/components/chat/ChatBox", () => ({
  default: () => <div data-testid="chat-box" />,
}))

import PiPWidgetContent from "./PiPWidgetContent"

const makeTrack = () => ({
  attach: vi.fn(),
  detach: vi.fn(),
})

const makeParticipant = ({
  identity,
  name,
  isLocal = false,
  cameraTrack = null,
} = {}) => ({
  identity,
  name,
  isLocal,
  isCameraEnabled: Boolean(cameraTrack),
  isMicrophoneEnabled: true,
  isScreenShareEnabled: false,
  metadata: "",
  getTrackPublication: () => (cameraTrack ? { track: cameraTrack } : null),
})

describe("PiPWidgetContent ROOM-02 local screen-share exclusion", () => {
  let container
  let root

  beforeEach(() => {
    harness.reportLayoutSubscriptionState.mockClear()
    harness.dominant = null

    const localParticipant = makeParticipant({
      identity: "local-1",
      name: "Me",
      isLocal: true,
    })

    harness.context = {
      participants: [localParticipant],
      localParticipant,
      session: { name: "English Room" },
      room: { name: "English Room" },
      closingRemainingSeconds: null,
      micOn: true,
      cameraOn: true,
      handleToggleMic: vi.fn(),
      handleToggleCam: vi.fn(),
      returnToCall: vi.fn(),
      promptLeaveCall: vi.fn(),
      screenShareTracks: [],
      isLocalScreenShare: false,
      handleToggleScreenShare: vi.fn(),
      canShareScreen: true,
      isHandRaised: false,
      sessionId: 1,
      unreadRoomChat: 0,
      unreadAiChat: 0,
      setUnreadRoomChat: vi.fn(),
      setUnreadAiChat: vi.fn(),
      user: { accountId: 1 },
      messages: [],
      handleSendMessage: vi.fn(),
      isConnected: true,
      lkRoom: null,
      isPiP: true,
      reportLayoutSubscriptionState: harness.reportLayoutSubscriptionState,
    }

    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("never attaches the local screen-share track inside PiP", async () => {
    const localShareTrack = makeTrack()
    harness.context.isLocalScreenShare = true
    harness.context.screenShareTracks = [
      {
        participant: harness.context.localParticipant,
        publication: { track: localShareTrack },
      },
    ]

    await act(async () => {
      root.render(<PiPWidgetContent isNativeWindow={true} />)
    })

    expect(localShareTrack.attach).not.toHaveBeenCalled()
    expect(container.textContent).toContain("Sharing")
  })

  it("prioritizes a remote screen-share track over local screen share", async () => {
    const localShareTrack = makeTrack()
    const remoteShareTrack = makeTrack()
    const remoteParticipant = makeParticipant({
      identity: "remote-1",
      name: "Alice",
      isLocal: false,
    })

    harness.context.participants = [
      harness.context.localParticipant,
      remoteParticipant,
    ]
    harness.context.isLocalScreenShare = true
    harness.context.screenShareTracks = [
      {
        participant: harness.context.localParticipant,
        publication: { track: localShareTrack },
      },
      {
        participant: remoteParticipant,
        publication: { track: remoteShareTrack },
      },
    ]

    await act(async () => {
      root.render(<PiPWidgetContent isNativeWindow={true} />)
    })

    expect(localShareTrack.attach).not.toHaveBeenCalled()
    expect(remoteShareTrack.attach).toHaveBeenCalledTimes(1)
    expect(harness.reportLayoutSubscriptionState).toHaveBeenCalledWith({
      source: "pip",
      visibleParticipantIds: [],
      spotlightParticipantId: null,
      isStripCollapsed: false,
    })
  })

  it("picks the first remote participant during local screen share and reports its identity", async () => {
    const remoteCamTrack = makeTrack()
    const remoteParticipant = makeParticipant({
      identity: "remote-42",
      name: "Bob",
      isLocal: false,
      cameraTrack: remoteCamTrack,
    })

    harness.dominant = harness.context.localParticipant
    harness.context.participants = [
      harness.context.localParticipant,
      remoteParticipant,
    ]
    harness.context.isLocalScreenShare = true
    harness.context.screenShareTracks = [
      {
        participant: harness.context.localParticipant,
        publication: { track: makeTrack() },
      },
    ]

    await act(async () => {
      root.render(<PiPWidgetContent isNativeWindow={true} />)
    })

    expect(remoteCamTrack.attach).toHaveBeenCalledTimes(1)
    expect(container.textContent).toContain("Bob")
    expect(container.textContent).not.toContain("Sharing")
    expect(harness.reportLayoutSubscriptionState).toHaveBeenCalledWith({
      source: "pip",
      visibleParticipantIds: ["remote-42"],
      spotlightParticipantId: "remote-42",
      isStripCollapsed: false,
    })
  })

  it("renders local participant with pipSharingBadge when sharing alone", async () => {
    const localCamTrack = makeTrack()
    const localParticipant = makeParticipant({
      identity: "local-1",
      name: "Solo Host",
      isLocal: true,
      cameraTrack: localCamTrack,
    })

    harness.context.localParticipant = localParticipant
    harness.context.participants = [localParticipant]
    harness.dominant = localParticipant
    harness.context.isLocalScreenShare = true
    harness.context.screenShareTracks = []

    await act(async () => {
      root.render(<PiPWidgetContent isNativeWindow={true} />)
    })

    expect(localCamTrack.attach).toHaveBeenCalledTimes(1)
    expect(container.textContent).toContain("Solo Host")
    expect(container.textContent).toContain("Sharing")
    expect(harness.reportLayoutSubscriptionState).toHaveBeenCalledWith({
      source: "pip",
      visibleParticipantIds: [],
      spotlightParticipantId: null,
      isStripCollapsed: false,
    })
  })
})
