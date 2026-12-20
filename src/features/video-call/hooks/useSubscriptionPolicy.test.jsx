// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { RoomEvent, Track, TrackPublication } from "livekit-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useSubscriptionPolicy } from "./useSubscriptionPolicy"

describe("useSubscriptionPolicy — re-evaluates subscriptions on Connected & Reconnected (RC-2E)", () => {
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

  it("subscribes to remote video tracks when RoomEvent.Connected fires after join response", async () => {
    const listeners = new Map()
    const setSubscribed = vi.fn()
    const setVideoQuality = vi.fn()

    const room = {
      remoteParticipants: new Map(),
      activeSpeakers: [],
      localParticipant: { connectionQuality: "excellent" },
      on(evt, fn) {
        if (!listeners.has(evt)) listeners.set(evt, new Set())
        listeners.get(evt).add(fn)
      },
      off(evt, fn) {
        listeners.get(evt)?.delete(fn)
      },
      emit(evt, ...args) {
        for (const fn of Array.from(listeners.get(evt) || [])) {
          fn(...args)
        }
      },
    }

    function Harness() {
      useSubscriptionPolicy({
        room,
        egressProfile: "full",
        highQuality: false,
        pinnedParticipantId: null,
      })
      return null
    }

    await act(async () => {
      root.render(<Harness />)
    })

    // Simulate applyJoinResponse populating remoteParticipants without ParticipantConnected
    const pub = {
      kind: Track.Kind.Video,
      trackSid: "TR_1",
      source: Track.Source.Camera,
      subscriptionStatus: TrackPublication.SubscriptionStatus.Unsubscribed,
      videoQuality: undefined,
      setSubscribed,
      setVideoQuality,
    }
    room.remoteParticipants.set("42", {
      identity: "42",
      trackPublications: new Map([["TR_1", pub]]),
    })

    await act(async () => {
      room.emit(RoomEvent.Connected)
    })

    expect(setSubscribed).toHaveBeenCalledWith(true)
  })
})
