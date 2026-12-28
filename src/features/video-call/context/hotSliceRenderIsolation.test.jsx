// @vitest-environment happy-dom
import React, {
  memo,
  useEffect,
  useState,
  useSyncExternalStore,
  act,
} from "react"
import { createRoot } from "react-dom/client"
import { RoomEvent } from "livekit-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const providerState = vi.hoisted(() => ({ active: false }))
const providerProbe = vi.hoisted(() => ({
  rttRef: { current: null },
  lifecycleRef: { current: null },
  callbacks: null,
}))

vi.mock("react-redux", () => ({
  useDispatch: () => vi.fn(),
  useSelector: (selector) =>
    selector(
      providerState.active
        ? {
            auth: { user: { accountId: 7 } },
            videoCall: {
              isInCall: true,
              livekitToken: "test-token",
              livekitServerUrl: "ws://livekit.test",
              callInfo: { sessionId: "s1", user: { fullName: "Teacher" } },
            },
          }
        : { auth: {}, videoCall: {} },
    ),
}))

vi.mock("@livekit/components-react", async () => {
  const ReactModule = await import("react")
  return {
    useMaybeRoomContext: () => null,
    RoomContext: ReactModule.createContext(undefined),
    LiveKitRoom: ({ children }) =>
      ReactModule.createElement(
        "div",
        { "data-testid": "livekit-room" },
        children,
      ),
  }
})

vi.mock("@/features/video-call/hooks/useVideoCallAuthHeartbeat", () => ({
  useVideoCallAuthHeartbeat: () => {},
}))

vi.mock("@/features/video-call/services/callBroadcastChannel", () => ({
  subscribeToCallBroadcast: () => () => {},
  broadcastCallEvent: () => {},
  BROADCAST_EVENT_TYPES: {
    PING_ACTIVE_CALL: "ping",
    PONG_ACTIVE_CALL: "pong",
    REQUEST_LEAVE_CALL: "leave",
  },
}))

vi.mock("@/features/video-call/utils/userPreferences", () => ({
  getUserPref: (_accountId, _key, options) => options?.defaultValue ?? null,
  setUserPref: () => {},
}))

vi.mock("./GlobalCallContent", async () => {
  const ReactModule = await import("react")
  const MockGlobalCallContent = ({
    onSync,
    onSyncUplinkStats,
    onSyncActivity,
    onSyncSessionCountdown,
  }) => {
    ReactModule.useEffect(() => {
      const uplinkGuard = { tier: 0 }
      Object.defineProperty(uplinkGuard, "rttMs", {
        enumerable: true,
        configurable: true,
        get() {
          return providerProbe.rttRef.current
        },
      })
      const value = {
        isInCall: true,
        isCallReady: false,
        user: { fullName: "Teacher" },
        sessionId: "s1",
        uplinkGuard,
      }
      Object.defineProperty(value, "closingRemainingSeconds", {
        enumerable: true,
        configurable: true,
        get() {
          return providerProbe.lifecycleRef.current
        },
      })
      onSync({ name: "lk-room" }, value)
      providerProbe.callbacks = {
        onSyncUplinkStats,
        onSyncActivity,
        onSyncSessionCountdown,
      }
    }, [onSync, onSyncUplinkStats, onSyncActivity, onSyncSessionCountdown])
    return null
  }
  return { default: MockGlobalCallContent }
})

vi.mock("react-hot-toast", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

vi.mock("@/store/api/moderationApi", () => ({
  useMaskTextMutation: () => [vi.fn(async () => ({ unwrap: async () => ({}) }))],
}))

vi.mock("@/store/api/roomsApi", () => ({
  useCreateRoomInviteLinkMutation: () => [vi.fn()],
}))

vi.mock("@/features/video-call/hooks/useNavigateRef", () => ({
  getNavigate: () => vi.fn(),
  getLocation: () => ({ pathname: "/vi/meet/42" }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: vi.fn(() => ({ formatTime: () => "10:00" })),
}))

import { useTimezone } from "@/shared/hooks/useTimezone"
import MessageBubble from "../components/chat/MessageBubble"
import {
  CallActivityContext,
  CallUplinkStatsContext,
  SessionCountdownContext,
  useActiveSpeakerIds,
  useCallActivity,
  useCallUplinkStats,
  useSessionCountdown,
} from "./videoCallHotContexts"
import { GlobalVideoCallContext, useGlobalVideoCall } from "./videoCallContext"
import { GlobalVideoCallProvider } from "./GlobalVideoCallProvider"
import { useLiveKitParticipants } from "../hooks/useLiveKitRoomState"
import { useSubscriptionPolicy } from "../hooks/useSubscriptionPolicy"
import { useCallActions } from "../hooks/useCallActions"

// Minimal external-store channel mirroring GlobalVideoCallProvider's hot-slice
// bridge: only listeners of the changed slice are notified.
const createChannel = (initial) => {
  let snapshot = initial
  const listeners = new Set()
  return {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    set: (next) => {
      if (Object.is(snapshot, next)) return
      snapshot = next
      listeners.forEach((listener) => listener())
    },
  }
}

const BridgedHotProvider = memo(function BridgedHotProvider({
  context,
  channel,
  children,
}) {
  const snapshot = useSyncExternalStore(
    channel.subscribe,
    channel.getSnapshot,
    channel.getSnapshot,
  )
  return React.createElement(context.Provider, { value: snapshot }, children)
})

const counts = {
  uplink: 0,
  global: 0,
  activity: 0,
  speakers: 0,
  countdown: 0,
  tile: 0,
  participants: 0,
  policy: 0,
}

const UplinkConsumer = () => {
  const { rttMs } = useCallUplinkStats()
  useEffect(() => {
    counts.uplink += 1
  })
  return <span data-testid="rtt">{rttMs == null ? "null" : String(rttMs)}</span>
}

const GlobalConsumer = () => {
  const value = useGlobalVideoCall()
  useEffect(() => {
    counts.global += 1
  })
  return (
    <span data-testid="global-user">{value.user?.fullName ?? ""}</span>
  )
}

const ActivityConsumer = () => {
  const activity = useCallActivity()
  useEffect(() => {
    counts.activity += 1
  })
  return (
    <span data-testid="activity">{activity.activeSpeakerIds.join(",")}</span>
  )
}

const SpeakerConsumer = () => {
  const ids = useActiveSpeakerIds()
  useEffect(() => {
    counts.speakers += 1
  })
  return <span data-testid="speakers">{ids.join(",")}</span>
}

const CountdownConsumer = () => {
  const { closingRemainingSeconds } = useSessionCountdown()
  useEffect(() => {
    counts.countdown += 1
  })
  return (
    <span data-testid="countdown">
      {closingRemainingSeconds == null
        ? "null"
        : String(closingRemainingSeconds)}
    </span>
  )
}

const MemoTile = memo(function MemoTile({ label }) {
  useEffect(() => {
    counts.tile += 1
  })
  return <div data-testid="tile">{label}</div>
})

const latestGlobal = { value: null }

const LiveGettersProbe = () => {
  const value = useGlobalVideoCall()
  useEffect(() => {
    latestGlobal.value = value
  })
  return (
    <span data-testid="live-getters">
      {`${String(value.closingRemainingSeconds)}:${String(
        value.uplinkGuard?.rttMs,
      )}`}
    </span>
  )
}

const bubbleT = {
  rooms: {
    chatBox: {
      aiAssistant: "Trợ lý Cat Speak",
      you: "Bạn",
      reply: "Trả lời",
    },
  },
}

const summaryMsg = {
  id: "summary-1",
  message: "Tóm tắt cuộc họp",
  status: "done",
  isSummary: true,
  isPublic: false,
  timestamp: 1700000000000,
  from: { name: "Public AI", isAi: true },
}

const allowedBubbleProps = {
  msg: summaryMsg,
  t: bubbleT,
  user: { fullName: "Tester" },
  canManageExternalAgent: true,
  onShareSummary: vi.fn(),
}

const deniedBubbleProps = {
  msg: summaryMsg,
  t: bubbleT,
  user: { fullName: "Tester" },
  canManageExternalAgent: false,
  onShareSummary: vi.fn(),
}

const createAppTree = () => (
  <>
    <UplinkConsumer />
    <GlobalConsumer />
    <ActivityConsumer />
    <SpeakerConsumer />
    <CountdownConsumer />
    <MemoTile label="stable-tile" />
    <MessageBubble {...allowedBubbleProps} />
  </>
)

const globalValue = {
  isInCall: true,
  isCallReady: true,
  user: { fullName: "Teacher" },
}

let activeRoots = []

const mountDom = () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  activeRoots.push({ root, container })
  return { container, root }
}

const mountHotSliceTree = async () => {
  const { container, root } = mountDom()
  const channels = {
    uplink: createChannel({ rttMs: null, tier: 0 }),
    activity: createChannel({
      activeSpeakerIds: [],
      connectionQualityByIdentity: {},
    }),
    countdown: createChannel({ closingRemainingSeconds: null }),
  }
  const appTree = createAppTree()
  await act(async () => {
    root.render(
      <GlobalVideoCallContext.Provider value={globalValue}>
        <BridgedHotProvider
          context={CallUplinkStatsContext}
          channel={channels.uplink}
        >
          <BridgedHotProvider
            context={CallActivityContext}
            channel={channels.activity}
          >
            <BridgedHotProvider
              context={SessionCountdownContext}
              channel={channels.countdown}
            >
              {appTree}
            </BridgedHotProvider>
          </BridgedHotProvider>
        </BridgedHotProvider>
      </GlobalVideoCallContext.Provider>,
    )
  })
  return { container, root, channels }
}

const textOf = (container, testId) =>
  container.querySelector(`[data-testid="${testId}"]`)?.textContent

const makeParticipant = (identity, { muted = false, trackSid } = {}) => {
  const sid = trackSid ?? `track-${identity}`
  return {
    identity,
    name: identity,
    metadata: "{}",
    isSpeaking: false,
    connectionQuality: "excellent",
    permissions: {
      canPublish: true,
      canPublishData: true,
      canSubscribe: true,
      canUpdateMetadata: false,
      hidden: false,
      canPublishSources: [],
    },
    trackPublications: new Map([
      [
        sid,
        {
          trackSid: sid,
          source: "camera",
          kind: "video",
          isMuted: muted,
          isSubscribed: true,
          isEnabled: true,
        },
      ],
    ]),
  }
}

const createEventRoom = ({ localParticipant, remotes = [] } = {}) => {
  const handlers = new Map()
  const remoteParticipants = new Map(
    remotes.map((participant) => [participant.identity, participant]),
  )
  const room = {
    localParticipant,
    remoteParticipants,
    activeSpeakers: [],
    on: vi.fn((event, handler) => {
      if (!handlers.has(event)) handlers.set(event, new Set())
      handlers.get(event).add(handler)
    }),
    off: vi.fn((event, handler) => {
      handlers.get(event)?.delete(handler)
    }),
    lastEmitCount: 0,
    emit: (event, payload) => {
      const eventHandlers = handlers.get(event)
      if (!eventHandlers) return 0
      eventHandlers.forEach((handler) => handler(payload))
      room.lastEmitCount = eventHandlers.size
      return eventHandlers.size
    },
  }
  return room
}

describe("hot-slice render isolation", () => {
  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    providerState.active = false
    providerProbe.rttRef.current = null
    providerProbe.lifecycleRef.current = null
    providerProbe.callbacks = null
    latestGlobal.value = null
    Object.keys(counts).forEach((key) => {
      counts[key] = 0
    })
    vi.clearAllMocks()
  })

  afterEach(() => {
    activeRoots.forEach(({ root, container }) => {
      act(() => root.unmount())
      container.remove()
    })
    activeRoots = []
    vi.restoreAllMocks()
  })

  it("uplink RTT ticks re-render only useCallUplinkStats consumers", async () => {
    const { container, channels } = await mountHotSliceTree()

    expect(counts.uplink).toBe(1)
    expect(counts.global).toBe(1)
    expect(counts.tile).toBe(1)
    expect(textOf(container, "rtt")).toBe("null")
    const bubbleRenderCalls = useTimezone.mock.calls.length
    const baseline = { ...counts }

    // Simulated 2s RTT poll tick #1
    await act(async () => {
      channels.uplink.set({
        ...channels.uplink.getSnapshot(),
        rttMs: 120,
      })
    })

    expect(textOf(container, "rtt")).toBe("120")
    expect(counts.uplink).toBe(baseline.uplink + 1)
    expect(counts.global).toBe(baseline.global)
    expect(counts.activity).toBe(baseline.activity)
    expect(counts.speakers).toBe(baseline.speakers)
    expect(counts.countdown).toBe(baseline.countdown)
    expect(counts.tile).toBe(baseline.tile)
    expect(useTimezone).toHaveBeenCalledTimes(bubbleRenderCalls)

    // Simulated 2s RTT poll tick #2
    await act(async () => {
      channels.uplink.set({
        ...channels.uplink.getSnapshot(),
        rttMs: 240,
      })
    })

    expect(textOf(container, "rtt")).toBe("240")
    expect(counts.uplink).toBe(baseline.uplink + 2)
    expect(counts.global).toBe(baseline.global)
    expect(counts.tile).toBe(baseline.tile)
    expect(useTimezone).toHaveBeenCalledTimes(bubbleRenderCalls)
  })

  it("countdown ticks re-render only useSessionCountdown consumers", async () => {
    const { container, channels } = await mountHotSliceTree()

    const bubbleRenderCalls = useTimezone.mock.calls.length
    const baseline = { ...counts }

    // Simulated 1s closing countdown tick #1
    await act(async () => {
      channels.countdown.set({ closingRemainingSeconds: 30 })
    })

    expect(textOf(container, "countdown")).toBe("30")
    expect(counts.countdown).toBe(baseline.countdown + 1)
    expect(counts.global).toBe(baseline.global)
    expect(counts.uplink).toBe(baseline.uplink)
    expect(counts.activity).toBe(baseline.activity)
    expect(counts.speakers).toBe(baseline.speakers)
    expect(counts.tile).toBe(baseline.tile)
    expect(useTimezone).toHaveBeenCalledTimes(bubbleRenderCalls)

    // Simulated 1s closing countdown tick #2
    await act(async () => {
      channels.countdown.set({ closingRemainingSeconds: 29 })
    })

    expect(textOf(container, "countdown")).toBe("29")
    expect(counts.countdown).toBe(baseline.countdown + 2)
    expect(counts.global).toBe(baseline.global)
    expect(counts.tile).toBe(baseline.tile)
    expect(useTimezone).toHaveBeenCalledTimes(bubbleRenderCalls)
  })

  it("activity updates re-render only call-activity consumers", async () => {
    const { container, channels } = await mountHotSliceTree()

    const bubbleRenderCalls = useTimezone.mock.calls.length
    const baseline = { ...counts }

    await act(async () => {
      channels.activity.set({
        activeSpeakerIds: ["p2"],
        connectionQualityByIdentity: { p2: "poor" },
      })
    })

    expect(textOf(container, "activity")).toBe("p2")
    expect(textOf(container, "speakers")).toBe("p2")
    expect(counts.activity).toBe(baseline.activity + 1)
    expect(counts.speakers).toBe(baseline.speakers + 1)
    expect(counts.global).toBe(baseline.global)
    expect(counts.uplink).toBe(baseline.uplink)
    expect(counts.countdown).toBe(baseline.countdown)
    expect(counts.tile).toBe(baseline.tile)
    expect(useTimezone).toHaveBeenCalledTimes(bubbleRenderCalls)

    await act(async () => {
      channels.activity.set({
        activeSpeakerIds: ["p3"],
        connectionQualityByIdentity: { p3: "good" },
      })
    })

    expect(textOf(container, "activity")).toBe("p3")
    expect(textOf(container, "speakers")).toBe("p3")
    expect(counts.activity).toBe(baseline.activity + 2)
    expect(counts.speakers).toBe(baseline.speakers + 2)
    expect(counts.global).toBe(baseline.global)
    expect(counts.tile).toBe(baseline.tile)
    expect(useTimezone).toHaveBeenCalledTimes(bubbleRenderCalls)
  })

  it("keeps enumerable backward-compatibility getters live without changing object identity", () => {
    const rttRef = { current: null }
    const lifecycleRef = { current: 15 }

    const uplinkGuard = { tier: 0 }
    Object.defineProperty(uplinkGuard, "rttMs", {
      enumerable: true,
      configurable: true,
      get() {
        return rttRef.current
      },
    })

    const snapshot = { uplinkGuard }
    const session = {}
    Object.defineProperty(session, "closingRemainingSeconds", {
      enumerable: true,
      configurable: true,
      get() {
        return lifecycleRef.current
      },
    })

    const rttDescriptor = Object.getOwnPropertyDescriptor(uplinkGuard, "rttMs")
    expect(rttDescriptor.enumerable).toBe(true)
    expect(typeof rttDescriptor.get).toBe("function")
    expect(uplinkGuard.rttMs).toBeNull()
    expect(Object.keys(uplinkGuard)).toContain("rttMs")

    const sessionDescriptor = Object.getOwnPropertyDescriptor(
      session,
      "closingRemainingSeconds",
    )
    expect(sessionDescriptor.enumerable).toBe(true)
    expect(typeof sessionDescriptor.get).toBe("function")
    expect(session.closingRemainingSeconds).toBe(15)
    expect(Object.keys(session)).toContain("closingRemainingSeconds")

    const snapshotRef = snapshot
    const uplinkRef = snapshot.uplinkGuard
    const sessionRef = session

    rttRef.current = 180
    lifecycleRef.current = 14

    expect(snapshot.uplinkGuard.rttMs).toBe(180)
    expect(session.closingRemainingSeconds).toBe(14)
    expect(snapshot).toBe(snapshotRef)
    expect(snapshot.uplinkGuard).toBe(uplinkRef)
    expect(session).toBe(sessionRef)

    rttRef.current = 95
    lifecycleRef.current = 13

    expect(snapshot.uplinkGuard.rttMs).toBe(95)
    expect(session.closingRemainingSeconds).toBe(13)
    expect(snapshot).toBe(snapshotRef)
    expect(session).toBe(sessionRef)
  })

  it("renders MessageBubble without GlobalVideoCallProvider and skips re-renders on unrelated parent state", async () => {
    const { container, root } = mountDom()
    let setTick

    const BubbleParent = () => {
      const [tick, setTickState] = useState(0)
      useEffect(() => {
        setTick = setTickState
      }, [])
      return (
        <div>
          <span data-testid="tick">{tick}</span>
          <MessageBubble {...allowedBubbleProps} />
          <MessageBubble {...deniedBubbleProps} />
        </div>
      )
    }

    useTimezone.mockClear()
    await act(async () => {
      root.render(<BubbleParent />)
    })

    expect(container.textContent).toContain("Tóm tắt cuộc họp")
    const shareOccurrences =
      container.textContent.split("Chia sẻ vào phòng").length - 1
    expect(shareOccurrences).toBe(1)
    expect(useTimezone).toHaveBeenCalledTimes(2)

    await act(async () => {
      setTick(1)
    })

    expect(textOf(container, "tick")).toBe("1")
    expect(container.textContent).toContain("Tóm tắt cuộc họp")
    expect(useTimezone).toHaveBeenCalledTimes(2)
  })

  it("useLiveKitParticipants keeps the same array reference on ActiveSpeakersChanged and transient field changes, but returns a new array on structural changes", async () => {
    const { root } = mountDom()
    const local = makeParticipant("local")
    const remote = makeParticipant("p2")
    const room = createEventRoom({
      localParticipant: local,
      remotes: [remote],
    })
    let latestSnapshot = null

    const ParticipantsProbe = () => {
      const snapshot = useLiveKitParticipants(room)
      useEffect(() => {
        counts.participants += 1
        latestSnapshot = snapshot
      })
      return null
    }

    await act(async () => {
      root.render(<ParticipantsProbe />)
    })

    expect(counts.participants).toBe(1)
    const firstSnapshot = latestSnapshot
    expect(firstSnapshot).toHaveLength(2)

    // ActiveSpeakersChanged alone must not force a new array reference.
    await act(async () => {
      room.emit(RoomEvent.ActiveSpeakersChanged, [remote])
    })
    expect(latestSnapshot).toBe(firstSnapshot)
    expect(counts.participants).toBe(1)

    // Transient fields excluded from the structural signature.
    remote.isSpeaking = true
    remote.connectionQuality = "poor"
    await act(async () => {
      room.emit(RoomEvent.ParticipantMetadataChanged, "{}")
    })
    expect(latestSnapshot).toBe(firstSnapshot)
    expect(counts.participants).toBe(1)

    // Track mute changes the structural signature -> new array.
    remote.trackPublications.get("track-p2").isMuted = true
    await act(async () => {
      room.emit(RoomEvent.TrackMuted, null)
    })
    expect(latestSnapshot).not.toBe(firstSnapshot)
    expect(latestSnapshot).toHaveLength(2)
    const afterMuteSnapshot = latestSnapshot

    // Participant joins -> new array.
    room.remoteParticipants.set("p3", makeParticipant("p3"))
    await act(async () => {
      room.emit(RoomEvent.ParticipantConnected, null)
    })
    expect(latestSnapshot).not.toBe(afterMuteSnapshot)
    expect(latestSnapshot).toHaveLength(3)
    const afterJoinSnapshot = latestSnapshot

    // Participant leaves -> new array.
    room.remoteParticipants.delete("p3")
    await act(async () => {
      room.emit(RoomEvent.ParticipantDisconnected, null)
    })
    expect(latestSnapshot).not.toBe(afterJoinSnapshot)
    expect(latestSnapshot).toHaveLength(2)
  })

  it("useSubscriptionPolicy does not re-render on repeated identical room events", async () => {
    const { root } = mountDom()
    const room = createEventRoom({
      localParticipant: {
        identity: "local",
        connectionQuality: "excellent",
      },
      remotes: [],
    })
    let latestPolicy = null

    const PolicyProbe = () => {
      const policy = useSubscriptionPolicy({
        room,
        egressProfile: "standard",
        highQuality: false,
        pinnedParticipantId: null,
      })
      useEffect(() => {
        counts.policy += 1
        latestPolicy = policy
      })
      return null
    }

    await act(async () => {
      root.render(<PolicyProbe />)
    })

    expect(counts.policy).toBe(1)
    const firstPolicy = latestPolicy

    await act(async () => {
      for (let i = 0; i < 5; i += 1) {
        const invoked = room.emit(RoomEvent.ActiveSpeakersChanged, [])
        expect(invoked).toBeGreaterThan(0)
      }
    })
    expect(counts.policy).toBe(1)
    expect(latestPolicy).toBe(firstPolicy)

    await act(async () => {
      const invoked = room.emit(RoomEvent.ConnectionQualityChanged, [])
      expect(invoked).toBeGreaterThan(0)
    })
    expect(counts.policy).toBe(1)
    expect(latestPolicy).toBe(firstPolicy)
  })

  it("useCallActions does not query document for video elements during render", async () => {
    const { root } = mountDom()
    let latestActions = null

    const ActionsProbe = (props) => {
      const actions = useCallActions(props)
      useEffect(() => {
        latestActions = actions
      })
      return null
    }

    const querySpy = vi.spyOn(document, "querySelectorAll")
    const props = {
      t: {},
      language: "vi",
      isPiP: false,
      callInfo: {},
      toggleAudioFn: vi.fn(),
      toggleVideoFn: vi.fn(),
      leaveMeetingFn: vi.fn(),
      screenShareState: { toggleScreenShare: vi.fn() },
      chatSend: vi.fn(),
      setActiveSidePanel: vi.fn(),
    }

    await act(async () => {
      root.render(<ActionsProbe {...props} />)
    })

    const videoQueries = querySpy.mock.calls.filter(
      ([selector]) => selector === "video",
    )
    expect(videoQueries).toHaveLength(0)
    expect(latestActions).not.toBeNull()
    expect(typeof latestActions.enterPiP).toBe("function")
    querySpy.mockRestore()
  })

  it("GlobalVideoCallProvider preserves live getters and isolates hot-slice syncs", async () => {
    providerState.active = true
    providerProbe.rttRef.current = null
    providerProbe.lifecycleRef.current = 42
    const { container, root } = mountDom()

    await act(async () => {
      root.render(
        <GlobalVideoCallProvider>
          <UplinkConsumer />
          <GlobalConsumer />
          <ActivityConsumer />
          <CountdownConsumer />
          <LiveGettersProbe />
        </GlobalVideoCallProvider>,
      )
    })

    expect(providerProbe.callbacks).not.toBeNull()
    expect(textOf(container, "global-user")).toBe("Teacher")
    expect(textOf(container, "live-getters")).toBe("42:null")
    const initialValue = latestGlobal.value
    expect(initialValue.isCallReady).toBe(true)
    expect(
      typeof Object.getOwnPropertyDescriptor(
        initialValue,
        "closingRemainingSeconds",
      ).get,
    ).toBe("function")
    expect(
      typeof Object.getOwnPropertyDescriptor(initialValue.uplinkGuard, "rttMs")
        .get,
    ).toBe("function")

    const baseline = { ...counts }

    // Getter-backed refs stay live without flattening or a new context object.
    providerProbe.rttRef.current = 180
    providerProbe.lifecycleRef.current = 30
    expect(latestGlobal.value).toBe(initialValue)
    expect(initialValue.closingRemainingSeconds).toBe(30)
    expect(initialValue.uplinkGuard.rttMs).toBe(180)

    await act(async () => {
      providerProbe.callbacks.onSyncUplinkStats({ rttMs: 180, tier: 1 })
    })
    expect(textOf(container, "rtt")).toBe("180")
    expect(textOf(container, "live-getters")).toBe("42:null")
    expect(counts.uplink).toBe(baseline.uplink + 1)
    expect(counts.global).toBe(baseline.global)
    expect(counts.activity).toBe(baseline.activity)
    expect(counts.countdown).toBe(baseline.countdown)

    await act(async () => {
      providerProbe.callbacks.onSyncSessionCountdown({
        closingRemainingSeconds: 30,
      })
    })
    expect(textOf(container, "countdown")).toBe("30")
    expect(counts.countdown).toBe(baseline.countdown + 1)
    expect(counts.global).toBe(baseline.global)
    expect(counts.uplink).toBe(baseline.uplink + 1)

    await act(async () => {
      providerProbe.callbacks.onSyncActivity({
        activeSpeakerIds: ["p2"],
        connectionQualityByIdentity: { p2: "poor" },
      })
    })
    expect(textOf(container, "activity")).toBe("p2")
    expect(counts.activity).toBe(baseline.activity + 1)
    expect(counts.global).toBe(baseline.global)
    expect(counts.uplink).toBe(baseline.uplink + 1)
    expect(counts.countdown).toBe(baseline.countdown + 1)
    expect(latestGlobal.value).toBe(initialValue)
  })
})
