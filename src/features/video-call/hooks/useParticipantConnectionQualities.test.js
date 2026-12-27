// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { ParticipantEvent, RoomEvent } from "livekit-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  useParticipantConnectionQualities,
  useParticipantConnectionQuality,
} from "./useParticipantConnectionQualities"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const makeParticipant = (identity, connectionQuality = "unknown") => {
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
  }
}

describe("useParticipantConnectionQualities & useParticipantConnectionQuality", () => {
  let container
  let root

  beforeEach(() => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("syncs on mount, omits unknown, and updates on RoomEvent + ParticipantEvent", () => {
    const roomListeners = new Map()
    const localP = makeParticipant("local-1", "unknown")
    const remoteP = makeParticipant("remote-2", "unknown")
    const room = {
      localParticipant: localP,
      remoteParticipants: new Map(),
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

    const stateRef = { current: null }
    function Harness() {
      const map = useParticipantConnectionQualities(room)
      const single = useParticipantConnectionQuality(remoteP, map["remote-2"])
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
})
