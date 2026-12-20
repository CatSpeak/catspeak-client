// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { ConnectionState, RoomEvent } from "livekit-client"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import {
  useLiveKitConnectionState,
  useLiveKitParticipants,
} from "./useLiveKitRoomState"

function createMockLiveKitRoom({
  initialState = ConnectionState.Disconnected,
  localParticipant = { identity: "5", isLocal: true, name: "Me" },
  initialRemotes = [],
} = {}) {
  const listeners = new Map()
  const remoteParticipants = new Map(
    initialRemotes.map((p) => [p.identity, p]),
  )

  return {
    state: initialState,
    localParticipant,
    remoteParticipants,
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
    listenerCount(event) {
      return listeners.get(event)?.size ?? 0
    },
  }
}

describe("useLiveKitRoomState — prevents stuck connecting and missing remote participants", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("syncs to Connected even if room.state flips between render and effect subscription (RC-1A)", async () => {
    const room = createMockLiveKitRoom({
      initialState: ConnectionState.Connecting,
    })

    // Simulate room finishing connect between render and passive useEffect subscribe
    // (the exact window where GlobalCallContent's useLayoutEffect runs before useEffect).
    const flipState = () => {
      room.state = ConnectionState.Connected
    }

    function RaceFlipper({ onLayout }) {
      React.useLayoutEffect(() => {
        onLayout()
      }, [onLayout])
      return null
    }

    function Probe() {
      const state = useLiveKitConnectionState(room)
      return (
        <>
          <RaceFlipper onLayout={flipState} />
          <div data-testid="state">{state}</div>
        </>
      )
    }

    await act(async () => {
      root.render(<Probe />)
    })

    expect(container.querySelector('[data-testid="state"]').textContent).toBe(
      ConnectionState.Connected,
    )
  })

  it("tracks SignalReconnecting -> Connected and reconciles on visibilitychange (RC-1B)", async () => {
    const room = createMockLiveKitRoom({
      initialState: ConnectionState.Connected,
    })

    function Probe() {
      const state = useLiveKitConnectionState(room)
      return <div data-testid="state">{state}</div>
    }

    await act(async () => {
      root.render(<Probe />)
    })
    expect(container.querySelector('[data-testid="state"]').textContent).toBe(
      ConnectionState.Connected,
    )

    await act(async () => {
      room.state = ConnectionState.SignalReconnecting
      room.emit(RoomEvent.ConnectionStateChanged, ConnectionState.SignalReconnecting)
    })
    expect(container.querySelector('[data-testid="state"]').textContent).toBe(
      ConnectionState.SignalReconnecting,
    )

    // Simulate missed event while iOS Safari tab was suspended, then foreground resume
    await act(async () => {
      room.state = ConnectionState.Connected
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        value: "visible",
      })
      document.dispatchEvent(new Event("visibilitychange"))
    })
    expect(container.querySelector('[data-testid="state"]').textContent).toBe(
      ConnectionState.Connected,
    )
  })

  it("returns remote participants already in room at join time without ParticipantConnected event (RC-2E)", async () => {
    const existingRemote = { identity: "42", isLocal: false, name: "Alice" }
    const room = createMockLiveKitRoom({
      initialState: ConnectionState.Connected,
      initialRemotes: [existingRemote],
    })

    function Probe() {
      const participants = useLiveKitParticipants(room)
      return (
        <div data-testid="ids">
          {participants.map((p) => p.identity).join(",")}
        </div>
      )
    }

    await act(async () => {
      root.render(<Probe />)
    })

    expect(container.querySelector('[data-testid="ids"]').textContent).toBe(
      "5,42",
    )
  })

  it("syncs remote participants populated via applyJoinResponse + SignalConnected/Connected/RoomMoved (RC-2E)", async () => {
    const room = createMockLiveKitRoom({
      initialState: ConnectionState.Connecting,
      initialRemotes: [],
    })

    function Probe() {
      const participants = useLiveKitParticipants(room)
      return (
        <div data-testid="ids">
          {participants.map((p) => p.identity).join(",")}
        </div>
      )
    }

    await act(async () => {
      root.render(<Probe />)
    })
    expect(container.querySelector('[data-testid="ids"]').textContent).toBe("5")

    // applyJoinResponse populates remoteParticipants and emits SignalConnected (NO ParticipantConnected)
    await act(async () => {
      room.remoteParticipants.set("99", {
        identity: "99",
        isLocal: false,
        name: "Bob",
      })
      room.emit(RoomEvent.SignalConnected)
    })

    expect(container.querySelector('[data-testid="ids"]').textContent).toBe(
      "5,99",
    )

    // RoomMoved replaces remote participants without ParticipantConnected
    await act(async () => {
      room.remoteParticipants.set("100", {
        identity: "100",
        isLocal: false,
        name: "Carol",
      })
      room.emit(RoomEvent.RoomMoved)
    })

    expect(container.querySelector('[data-testid="ids"]').textContent).toBe(
      "5,99,100",
    )
  })
})
