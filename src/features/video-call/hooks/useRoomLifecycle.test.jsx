// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { Provider } from "react-redux"
import { configureStore } from "@reduxjs/toolkit"
import { ConnectionState, RoomEvent, DisconnectReason } from "livekit-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import authReducer, { setCredentials } from "@/store/slices/authSlice"
import videoCallReducer, {
  enterCall,
  enterBreakout,
  leaveCall,
} from "@/store/slices/videoCallSlice"

const mocks = vi.hoisted(() => ({
  getLivekitTokenResult: vi.fn(),
  navigate: vi.fn(),
  location: { pathname: "/vi/meet/42" },
}))

vi.mock("react-hot-toast", () => ({
  toast: Object.assign(vi.fn(), {
    error: vi.fn(),
    success: vi.fn(),
    loading: vi.fn(),
    dismiss: vi.fn(),
    custom: vi.fn(),
  }),
}))

vi.mock("@/features/video-call/hooks/useNavigateRef", () => ({
  getNavigate: () => mocks.navigate,
  getLocation: () => mocks.location,
}))

vi.mock("@/store/api/roomsApi", () => ({
  roomsApi: {
    util: { invalidateTags: () => ({ type: "rooms/invalidate" }) },
    endpoints: {
      getBreakoutStatus: {
        initiate: () => () => ({ unwrap: async () => ({ isBreakoutActive: false }) }),
      },
    },
  },
}))

vi.mock("@/store/api/livekitApi", () => ({
  livekitApi: {
    endpoints: {
      getLivekitToken: {
        initiate: (args) => () => ({
          unwrap: () => mocks.getLivekitTokenResult(args),
        }),
      },
    },
  },
}))

vi.mock("@/features/video-call/utils/endLiveIntent", () => ({
  consumeLocalEndLive: () => false,
  isLocalEndLive: () => false,
}))

vi.mock("@/shared/utils/audioUnlockUtils", () => ({
  suspendSharedAudioContext: vi.fn(),
}))

import { useRoomLifecycle } from "./useRoomLifecycle"

function createMockRoom() {
  const listeners = new Map()
  return {
    state: "connected",
    on(event, handler) {
      if (!listeners.has(event)) listeners.set(event, new Set())
      listeners.get(event).add(handler)
      return this
    },
    off(event, handler) {
      listeners.get(event)?.delete(handler)
      return this
    },
    emit(event, ...args) {
      for (const handler of Array.from(listeners.get(event) || [])) {
        handler(...args)
      }
    },
    disconnect: vi.fn(),
  }
}

function createStoreWithActiveCall() {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      videoCall: videoCallReducer,
    },
  })
  store.dispatch(
    setCredentials({
      token: "header.eyJleHAiOjk5OTk5OTk5OTl9.sig",
      refreshToken: "rt-1",
      user: { accountId: 5, username: "quang" },
    }),
  )
  store.dispatch(
    enterCall({
      livekitToken: "lk-initial-token",
      livekitServerUrl: "wss://livekit.test",
      roomId: "42",
      apiRoomId: 42,
      sessionId: 1001,
      callPath: "/vi/meet/42",
      roomData: { id: 42, name: "Test Room" },
      user: { accountId: 5, username: "quang" },
    }),
  )
  return store
}

function Harness({ lkRoom, activeSessionId, onState }) {
  const lifecycle = useRoomLifecycle({
    lkRoom,
    activeSessionId,
    language: "vi",
    t: {},
  })
  if (onState) onState(lifecycle)
  return null
}

describe("Bug 1 room call stability — useRoomLifecycle", () => {
  let container
  let root
  let fetchSpy

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    localStorage.clear()
    sessionStorage.clear()
    mocks.navigate.mockReset()
    mocks.getLivekitTokenResult.mockReset()
    mocks.location = { pathname: "/vi/meet/42" }
    fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("{}", { status: 200 }))
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("auto-rejoins with a fresh LiveKit token instead of leaving call on recoverable SIGNAL_CLOSE", async () => {
    vi.useFakeTimers()
    const store = createStoreWithActiveCall()
    const lkRoom = createMockRoom()

    mocks.getLivekitTokenResult.mockResolvedValue({
      participantToken: "lk-fresh-rejoin-token",
      serverUrl: "wss://livekit.test",
      sessionId: 1001,
    })

    await act(async () => {
      root.render(
        <Provider store={store}>
          <Harness lkRoom={lkRoom} activeSessionId={1001} />
        </Provider>,
      )
    })

    await act(async () => {
      lkRoom.state = "disconnected"
      lkRoom.emit(RoomEvent.Disconnected, DisconnectReason.SIGNAL_CLOSE)
      await vi.advanceTimersByTimeAsync(1200)
    })

    expect(store.getState().videoCall.isInCall).toBe(true)
    expect(store.getState().videoCall.livekitToken).toBe("lk-fresh-rejoin-token")
    expect(mocks.getLivekitTokenResult).toHaveBeenCalledWith({
      roomId: 42,
      sessionId: 1001,
    })
    // Must NOT have called POST /api/livekit/leave during recoverable drop
    expect(fetchSpy).not.toHaveBeenCalled()

    // Simulate LiveKit finishing reconnect
    await act(async () => {
      lkRoom.state = "connected"
      lkRoom.emit(RoomEvent.Connected)
    })
    expect(store.getState().videoCall.isInCall).toBe(true)
  })

  it("leaves call immediately and sends explicit leave on CLIENT_INITIATED disconnect", async () => {
    const store = createStoreWithActiveCall()
    const lkRoom = createMockRoom()

    await act(async () => {
      root.render(
        <Provider store={store}>
          <Harness lkRoom={lkRoom} activeSessionId={1001} />
        </Provider>,
      )
    })

    await act(async () => {
      lkRoom.emit(RoomEvent.Disconnected, DisconnectReason.CLIENT_INITIATED)
    })

    expect(store.getState().videoCall.isInCall).toBe(false)
    expect(mocks.getLivekitTokenResult).not.toHaveBeenCalled()
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining("/livekit/leave"),
      expect.objectContaining({ method: "POST" }),
    )
  })

  it("leaves call immediately without auto-rejoin on terminal ROOM_DELETED", async () => {
    const store = createStoreWithActiveCall()
    const lkRoom = createMockRoom()

    await act(async () => {
      root.render(
        <Provider store={store}>
          <Harness lkRoom={lkRoom} activeSessionId={1001} />
        </Provider>,
      )
    })

    await act(async () => {
      lkRoom.emit(RoomEvent.Disconnected, DisconnectReason.ROOM_DELETED)
    })

    expect(store.getState().videoCall.isInCall).toBe(false)
    expect(mocks.getLivekitTokenResult).not.toHaveBeenCalled()
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it("does NOT send POST /api/livekit/leave when unmounting during a breakout session swap", async () => {
    const store = createStoreWithActiveCall()
    const lkRoom = createMockRoom()

    await act(async () => {
      root.render(
        <Provider store={store}>
          <Harness lkRoom={lkRoom} activeSessionId={1001} />
        </Provider>,
      )
    })

    // Transition to a breakout sub-session changes callInfo.sessionId -> LiveKitRoom key unmounts old hook
    await act(async () => {
      store.dispatch(
        enterBreakout({
          subSessionId: 2002,
          roomName: "Breakout 1",
          token: "lk-breakout-token",
        }),
      )
      root.unmount()
    })
    root = createRoot(container)

    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it("does NOT send POST /api/livekit/leave when unmounting while the same session is still active in Redux (StrictMode/HMR)", async () => {
    const store = createStoreWithActiveCall()
    const lkRoom = createMockRoom()

    await act(async () => {
      root.render(
        <Provider store={store}>
          <Harness lkRoom={lkRoom} activeSessionId={1001} />
        </Provider>,
      )
    })

    await act(async () => {
      root.unmount()
    })
    root = createRoot(container)
    expect(fetchSpy).not.toHaveBeenCalled()

    await act(async () => {
      root.render(
        <Provider store={store}>
          <Harness lkRoom={lkRoom} activeSessionId={1001} />
        </Provider>,
      )
    })

    await act(async () => {
      store.dispatch(leaveCall())
      root.unmount()
    })
    root = createRoot(container)

    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining("/livekit/leave"),
      expect.objectContaining({ method: "POST" }),
    )
  })

  it("falls back to leaveCall when auto-rejoin token request rejects with terminal 404", async () => {
    vi.useFakeTimers()
    const store = createStoreWithActiveCall()
    const lkRoom = createMockRoom()

    mocks.getLivekitTokenResult.mockRejectedValue({ status: 404 })

    await act(async () => {
      root.render(
        <Provider store={store}>
          <Harness lkRoom={lkRoom} activeSessionId={1001} />
        </Provider>,
      )
    })

    await act(async () => {
      lkRoom.state = "disconnected"
      lkRoom.emit(RoomEvent.Disconnected, DisconnectReason.CONNECTION_TIMEOUT)
      await vi.advanceTimersByTimeAsync(1500)
    })

    expect(mocks.getLivekitTokenResult).toHaveBeenCalledTimes(1)
    expect(store.getState().videoCall.isInCall).toBe(false)
  })

  it("updates callInfo.sessionId when auto-rejoin receives a new active sessionId from backend (RC-2A)", async () => {
    vi.useFakeTimers()
    const store = createStoreWithActiveCall()
    const lkRoom = createMockRoom()

    mocks.getLivekitTokenResult.mockResolvedValue({
      participantToken: "lk-new-session-token",
      serverUrl: "wss://livekit.test",
      sessionId: 2055,
    })

    await act(async () => {
      root.render(
        <Provider store={store}>
          <Harness lkRoom={lkRoom} activeSessionId={1001} />
        </Provider>,
      )
    })

    await act(async () => {
      lkRoom.state = "disconnected"
      lkRoom.emit(RoomEvent.Disconnected, DisconnectReason.SIGNAL_CLOSE)
      await vi.advanceTimersByTimeAsync(1200)
    })

    expect(store.getState().videoCall.isInCall).toBe(true)
    expect(store.getState().videoCall.livekitToken).toBe("lk-new-session-token")
    expect(store.getState().videoCall.callInfo.sessionId).toBe(2055)
  })

  it("retries recoverable connect timeouts then surfaces the inline rejoin-exhausted state instead of leaving a zombie call (RC-1C)", async () => {
    vi.useFakeTimers()
    const store = createStoreWithActiveCall()
    const lkRoom = createMockRoom()
    const lifecycleRef = { current: null }

    let callCount = 0
    mocks.getLivekitTokenResult.mockImplementation(async () => {
      callCount += 1
      return {
        participantToken: `lk-retry-token-${callCount}`,
        serverUrl: "wss://livekit.test",
        sessionId: 1001,
      }
    })

    await act(async () => {
      root.render(
        <Provider store={store}>
          <Harness
            lkRoom={lkRoom}
            activeSessionId={1001}
            onState={(state) => {
              lifecycleRef.current = state
            }}
          />
        </Provider>,
      )
    })

    await act(async () => {
      lkRoom.state = "disconnected"
      lkRoom.emit(RoomEvent.Disconnected, DisconnectReason.SIGNAL_CLOSE)
      // Advance past all 3 backoff delays + connect verification timeouts
      await vi.advanceTimersByTimeAsync(35000)
    })

    expect(mocks.getLivekitTokenResult).toHaveBeenCalledTimes(3)
    expect(store.getState().videoCall.isInCall).toBe(true)
    expect(lifecycleRef.current.rejoinExhausted).toBe(true)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it("ignores persisted pagehide (iOS Safari app switch / bfcache) so session is not closed prematurely (RC-2B)", async () => {
    vi.useFakeTimers()
    const store = createStoreWithActiveCall()
    const lkRoom = createMockRoom()

    mocks.getLivekitTokenResult.mockResolvedValue({
      participantToken: "lk-foreground-rejoin-token",
      serverUrl: "wss://livekit.test",
      sessionId: 1001,
    })

    await act(async () => {
      root.render(
        <Provider store={store}>
          <Harness lkRoom={lkRoom} activeSessionId={1001} />
        </Provider>,
      )
    })

    // Simulate iOS Safari app switch / bfcache freeze: pagehide with persisted = true
    await act(async () => {
      const evt = new Event("pagehide")
      Object.defineProperty(evt, "persisted", { value: true })
      window.dispatchEvent(evt)
    })

    expect(fetchSpy).not.toHaveBeenCalled()

    // Returning to foreground when room dropped while backgrounded should auto-rejoin
    await act(async () => {
      lkRoom.state = "disconnected"
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        value: "visible",
      })
      document.dispatchEvent(new Event("visibilitychange"))
      await vi.advanceTimersByTimeAsync(1200)
    })

    expect(store.getState().videoCall.isInCall).toBe(true)
    expect(store.getState().videoCall.livekitToken).toBe(
      "lk-foreground-rejoin-token",
    )
  })

  it("calls lkRoom.disconnect() before fetching a refreshed token on signal_stalled", async () => {
    vi.useFakeTimers()
    const store = createStoreWithActiveCall()
    const lkRoom = createMockRoom()
    const callOrder = []

    lkRoom.disconnect.mockImplementation(async () => {
      callOrder.push("disconnect")
      lkRoom.state = ConnectionState.Disconnected
      lkRoom.emit(RoomEvent.Disconnected, DisconnectReason.CLIENT_INITIATED)
    })
    mocks.getLivekitTokenResult.mockImplementation(async () => {
      callOrder.push("token")
      return {
        participantToken: "lk-refreshed-after-stall",
        serverUrl: "wss://livekit.test",
        sessionId: 1001,
      }
    })

    await act(async () => {
      root.render(
        <Provider store={store}>
          <Harness lkRoom={lkRoom} activeSessionId={1001} />
        </Provider>,
      )
    })

    await act(async () => {
      lkRoom.state = ConnectionState.SignalReconnecting
      lkRoom.emit(
        RoomEvent.ConnectionStateChanged,
        ConnectionState.SignalReconnecting,
      )
      await vi.advanceTimersByTimeAsync(15000)
    })

    expect(lkRoom.disconnect).toHaveBeenCalledTimes(1)
    expect(callOrder).toEqual(["disconnect"])

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1200)
    })

    expect(callOrder).toEqual(["disconnect", "token"])
    expect(store.getState().videoCall.isInCall).toBe(true)
    expect(store.getState().videoCall.livekitToken).toBe(
      "lk-refreshed-after-stall",
    )
    expect(mocks.getLivekitTokenResult).toHaveBeenCalledTimes(1)
  })

  it("preserves live initMicOn/initCamOn across a sessionId remount on auto-rejoin", async () => {
    vi.useFakeTimers()
    const store = createStoreWithActiveCall()
    const lkRoom = createMockRoom()
    lkRoom.localParticipant = {
      identity: "5",
      isLocal: true,
      trackPublications: new Map(),
    }

    mocks.getLivekitTokenResult.mockResolvedValue({
      participantToken: "lk-new-session-token",
      serverUrl: "wss://livekit.test",
      sessionId: 2055,
    })

    await act(async () => {
      root.render(
        <Provider store={store}>
          <Harness lkRoom={lkRoom} activeSessionId={1001} />
        </Provider>,
      )
    })

    await act(async () => {
      lkRoom.emit(
        RoomEvent.LocalTrackPublished,
        { kind: "audio", source: "microphone", isMuted: false, trackSid: "mic-1" },
        lkRoom.localParticipant,
      )
      lkRoom.emit(
        RoomEvent.TrackUnmuted,
        { kind: "video", source: "camera", isMuted: true, trackSid: "cam-1" },
        lkRoom.localParticipant,
      )
    })

    await act(async () => {
      lkRoom.state = "disconnected"
      lkRoom.emit(RoomEvent.Disconnected, DisconnectReason.SIGNAL_CLOSE)
      await vi.advanceTimersByTimeAsync(1200)
    })

    expect(store.getState().videoCall.isInCall).toBe(true)
    expect(store.getState().videoCall.callInfo.sessionId).toBe(2055)
    expect(store.getState().videoCall.callInfo.initMicOn).toBe(true)
    expect(store.getState().videoCall.callInfo.initCamOn).toBe(true)
  })

  it("sets rejoinExhausted on recoverable retry exhaustion and manualRejoin clears it and retries", async () => {
    vi.useFakeTimers()
    const store = createStoreWithActiveCall()
    const lkRoom = createMockRoom()
    const lifecycleRef = { current: null }

    mocks.getLivekitTokenResult.mockRejectedValue({ status: 503 })

    await act(async () => {
      root.render(
        <Provider store={store}>
          <Harness
            lkRoom={lkRoom}
            activeSessionId={1001}
            onState={(state) => {
              lifecycleRef.current = state
            }}
          />
        </Provider>,
      )
    })

    await act(async () => {
      lkRoom.state = "disconnected"
      lkRoom.emit(RoomEvent.Disconnected, DisconnectReason.SIGNAL_CLOSE)
      await vi.advanceTimersByTimeAsync(10000)
    })

    expect(mocks.getLivekitTokenResult).toHaveBeenCalledTimes(3)
    expect(store.getState().videoCall.isInCall).toBe(true)
    expect(lifecycleRef.current.rejoinExhausted).toBe(true)

    mocks.getLivekitTokenResult.mockReset()
    mocks.getLivekitTokenResult.mockResolvedValue({
      participantToken: "lk-manual-rejoin-token",
      serverUrl: "wss://livekit.test",
      sessionId: 1001,
    })

    await act(async () => {
      lifecycleRef.current.manualRejoin()
    })
    expect(lifecycleRef.current.rejoinExhausted).toBe(false)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1200)
    })

    expect(mocks.getLivekitTokenResult).toHaveBeenCalledTimes(1)
    expect(store.getState().videoCall.livekitToken).toBe(
      "lk-manual-rejoin-token",
    )
  })
})
