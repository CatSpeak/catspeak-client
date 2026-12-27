// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { ConnectionState, ParticipantEvent, RoomEvent } from "livekit-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  HEARTBEAT_INTERVAL_MS,
  MAX_PAYLOAD_BYTES,
  NETWORK_QUALITY_TOPIC,
  PEER_QUALITY_TTL_MS,
  useBroadcastLocalNetworkQuality,
  useParticipantConnectionQualities,
  useParticipantConnectionQuality,
} from "./useParticipantConnectionQualities"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const makeParticipant = (
  identity,
  connectionQuality = "unknown",
  extra = {},
) => {
  const listeners = new Map()
  return {
    identity,
    connectionQuality,
    on: vi.fn((evt, fn) => {
      if (!listeners.has(evt)) listeners.set(evt, new Set())
      listeners.get(evt).add(fn)
    }),
    off: vi.fn((evt, fn) => {
      listeners.get(evt)?.delete(fn)
    }),
    emit(evt, ...args) {
      for (const fn of Array.from(listeners.get(evt) || [])) fn(...args)
    },
    ...extra,
  }
}

const makeRoom = ({ localParticipant, remoteParticipants = [], state } = {}) => {
  const roomListeners = new Map()
  return {
    state: state ?? ConnectionState.Connected,
    localParticipant: localParticipant ?? makeParticipant("local-1", "unknown"),
    remoteParticipants: new Map(
      remoteParticipants.map((p) => [p.identity, p]),
    ),
    on: vi.fn((evt, fn) => {
      if (!roomListeners.has(evt)) roomListeners.set(evt, new Set())
      roomListeners.get(evt).add(fn)
    }),
    off: vi.fn((evt, fn) => {
      roomListeners.get(evt)?.delete(fn)
    }),
    emit(evt, ...args) {
      for (const fn of Array.from(roomListeners.get(evt) || [])) fn(...args)
    },
  }
}

const encode = (value) =>
  new TextEncoder().encode(
    typeof value === "string" ? value : JSON.stringify(value),
  )

const decode = (bytes) => JSON.parse(new TextDecoder().decode(bytes))

describe("useParticipantConnectionQualities, useParticipantConnectionQuality & useBroadcastLocalNetworkQuality", () => {
  let container
  let root

  beforeEach(() => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    vi.useRealTimers()
    act(() => root.unmount())
    container.remove()
  })

  it("syncs on mount, omits unknown, and updates on RoomEvent + ParticipantEvent", () => {
    const localP = makeParticipant("local-1", "unknown")
    const remoteP = makeParticipant("remote-2", "unknown")
    const room = makeRoom({ localParticipant: localP })

    const stateRef = { current: null }
    function Harness() {
      const map = useParticipantConnectionQualities(room)
      const single = useParticipantConnectionQuality(remoteP, map["remote-2"], room)
      useEffect(() => {
        stateRef.current = { map, single }
      })
      return null
    }

    act(() => {
      root.render(React.createElement(Harness))
    })

    // "unknown" is omitted from map so it never shadows live participant updates
    expect(stateRef.current.map).toEqual({})
    expect(stateRef.current.single).toBe("unknown")

    // Remote joins during connecting/connected -> ParticipantConnected syncs and binds listener
    act(() => {
      room.remoteParticipants.set("remote-2", remoteP)
      room.emit(RoomEvent.ParticipantConnected, remoteP)
    })

    // Direct ParticipantEvent on remote updates both map & single hook
    act(() => {
      remoteP.connectionQuality = "poor"
      remoteP.emit(ParticipantEvent.ConnectionQualityChanged, "poor")
    })
    expect(stateRef.current.map["remote-2"]).toBe("poor")
    expect(stateRef.current.single).toBe("poor")

    // RoomEvent.Connected re-syncs local participant quality
    act(() => {
      localP.connectionQuality = "excellent"
      room.emit(RoomEvent.Connected)
    })
    expect(stateRef.current.map["local-1"]).toBe("excellent")
  })

  it("broadcasts local quality on initial known quality, change, ParticipantConnected debounce, and 15s heartbeat", () => {
    vi.useFakeTimers()
    const publishData = vi.fn()
    const localP = makeParticipant("local-1", "excellent", {
      publishData,
      permissions: { canPublishData: true },
    })
    const room = makeRoom({ localParticipant: localP })

    function Broadcaster() {
      useBroadcastLocalNetworkQuality(room)
      return null
    }

    act(() => {
      root.render(React.createElement(Broadcaster))
    })

    expect(publishData).toHaveBeenCalledTimes(1)
    expect(decode(publishData.mock.calls[0][0])).toEqual({ q: "excellent" })
    expect(publishData.mock.calls[0][1]).toEqual({
      reliable: false,
      topic: NETWORK_QUALITY_TOPIC,
    })

    // Local quality change broadcasts immediately
    act(() => {
      localP.connectionQuality = "poor"
      localP.emit(ParticipantEvent.ConnectionQualityChanged, "poor")
    })
    expect(publishData).toHaveBeenCalledTimes(2)
    expect(decode(publishData.mock.calls[1][0])).toEqual({ q: "poor" })

    // Remote joins -> debounced broadcast (~300ms)
    act(() => {
      room.emit(RoomEvent.ParticipantConnected, makeParticipant("remote-9"))
      room.emit(RoomEvent.ParticipantConnected, makeParticipant("remote-10"))
    })
    expect(publishData).toHaveBeenCalledTimes(2)
    act(() => {
      vi.advanceTimersByTime(350)
    })
    expect(publishData).toHaveBeenCalledTimes(3)
    expect(decode(publishData.mock.calls[2][0])).toEqual({ q: "poor" })

    // Quiet 15s heartbeat
    act(() => {
      vi.advanceTimersByTime(HEARTBEAT_INTERVAL_MS)
    })
    expect(publishData).toHaveBeenCalledTimes(4)
  })

  it("skips broadcasting when canPublishData is false or local quality is unknown", () => {
    const publishData = vi.fn()
    const localNoPerm = makeParticipant("local-1", "excellent", {
      publishData,
      permissions: { canPublishData: false },
    })
    const roomNoPerm = makeRoom({ localParticipant: localNoPerm })

    function Broadcaster({ room }) {
      useBroadcastLocalNetworkQuality(room)
      return null
    }

    act(() => {
      root.render(React.createElement(Broadcaster, { room: roomNoPerm }))
    })
    expect(publishData).not.toHaveBeenCalled()

    const localUnknown = makeParticipant("local-2", "unknown", {
      publishData,
      permissions: { canPublishData: true },
    })
    const roomUnknown = makeRoom({ localParticipant: localUnknown })
    act(() => {
      root.render(React.createElement(Broadcaster, { room: roomUnknown }))
    })
    expect(publishData).not.toHaveBeenCalled()
  })

  it("updates muted remote participant from catspeak.net.q DataReceived, keeps native SFU authoritative, validates payloads, and cleans up on disconnect/TTL", () => {
    vi.useFakeTimers()
    const remoteMuted = makeParticipant("remote-muted", "unknown")
    const remoteNative = makeParticipant("remote-native", "poor")
    const room = makeRoom({
      remoteParticipants: [remoteMuted, remoteNative],
    })

    const stateRef = { current: null }
    function Receiver() {
      const map = useParticipantConnectionQualities(room)
      const mutedSingle = useParticipantConnectionQuality(
        remoteMuted,
        undefined,
        room,
      )
      const nativeSingle = useParticipantConnectionQuality(
        remoteNative,
        undefined,
        room,
      )
      useEffect(() => {
        stateRef.current = { map, mutedSingle, nativeSingle }
      })
      return null
    }

    act(() => {
      root.render(React.createElement(Receiver))
    })

    expect(stateRef.current.mutedSingle).toBe("unknown")
    expect(stateRef.current.nativeSingle).toBe("poor")

    // Peer reports "excellent" over catspeak.net.q while muted/unknown -> updates immediately
    act(() => {
      room.emit(
        RoomEvent.DataReceived,
        encode({ q: "excellent", identity: "spoofed-other" }),
        remoteMuted,
        undefined,
        NETWORK_QUALITY_TOPIC,
      )
    })
    expect(stateRef.current.map["remote-muted"]).toBe("excellent")
    expect(stateRef.current.map["spoofed-other"]).toBeUndefined()
    expect(stateRef.current.mutedSingle).toBe("excellent")

    // Peer updates to "poor"
    act(() => {
      room.emit(
        RoomEvent.DataReceived,
        encode({ q: "poor" }),
        remoteMuted,
        undefined,
        NETWORK_QUALITY_TOPIC,
      )
    })
    expect(stateRef.current.map["remote-muted"]).toBe("poor")
    expect(stateRef.current.mutedSingle).toBe("poor")

    // Native SFU quality ("poor") takes precedence over peer-reported "excellent"
    act(() => {
      room.emit(
        RoomEvent.DataReceived,
        encode({ q: "excellent" }),
        remoteNative,
        undefined,
        NETWORK_QUALITY_TOPIC,
      )
    })
    expect(stateRef.current.map["remote-native"]).toBe("poor")
    expect(stateRef.current.nativeSingle).toBe("poor")

    // Ignores malformed JSON, oversized payload, unknown quality, wrong topic, missing identity
    act(() => {
      room.emit(
        RoomEvent.DataReceived,
        encode("{not-json"),
        remoteMuted,
        undefined,
        NETWORK_QUALITY_TOPIC,
      )
      room.emit(
        RoomEvent.DataReceived,
        new Uint8Array(MAX_PAYLOAD_BYTES + 1).fill(97),
        remoteMuted,
        undefined,
        NETWORK_QUALITY_TOPIC,
      )
      room.emit(
        RoomEvent.DataReceived,
        encode({ q: "bogus" }),
        remoteMuted,
        undefined,
        NETWORK_QUALITY_TOPIC,
      )
      room.emit(
        RoomEvent.DataReceived,
        encode({ q: "good" }),
        remoteMuted,
        undefined,
        "other.topic",
      )
      room.emit(
        RoomEvent.DataReceived,
        encode({ q: "good" }),
        {},
        undefined,
        NETWORK_QUALITY_TOPIC,
      )
    })
    expect(stateRef.current.mutedSingle).toBe("poor")

    // TTL expiry after 45s clears stale peer entry
    act(() => {
      vi.advanceTimersByTime(PEER_QUALITY_TTL_MS + 100)
    })
    expect(stateRef.current.map["remote-muted"]).toBeUndefined()
    expect(stateRef.current.mutedSingle).toBe("unknown")

    // Re-populate and verify ParticipantDisconnected clears cached quality
    act(() => {
      room.emit(
        RoomEvent.DataReceived,
        encode({ q: "good" }),
        remoteMuted,
        undefined,
        NETWORK_QUALITY_TOPIC,
      )
    })
    expect(stateRef.current.mutedSingle).toBe("good")

    act(() => {
      room.remoteParticipants.delete("remote-muted")
      room.emit(RoomEvent.ParticipantDisconnected, remoteMuted)
    })
    expect(stateRef.current.map["remote-muted"]).toBeUndefined()
    expect(stateRef.current.mutedSingle).toBe("unknown")
  })
})
