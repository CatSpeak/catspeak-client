// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import {
  RoomEvent,
  Track,
  TrackPublication,
  VideoQuality,
} from "livekit-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useSubscriptionPolicy } from "./useSubscriptionPolicy"

function createMockRoom(connectionQuality = "excellent") {
  const listeners = new Map()
  return {
    remoteParticipants: new Map(),
    activeSpeakers: [],
    localParticipant: { connectionQuality },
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
}

function makePub({
  trackSid,
  source = Track.Source.Camera,
  subscriptionStatus = TrackPublication.SubscriptionStatus.Subscribed,
  videoQuality = VideoQuality.HIGH,
} = {}) {
  const pub = {
    kind: Track.Kind.Video,
    trackSid,
    source,
    subscriptionStatus,
    videoQuality,
    setSubscribed: vi.fn((sub) => {
      pub.subscriptionStatus = sub
        ? TrackPublication.SubscriptionStatus.Subscribed
        : TrackPublication.SubscriptionStatus.Unsubscribed
    }),
    setVideoQuality: vi.fn((q) => {
      pub.videoQuality = q ?? VideoQuality.HIGH
    }),
    setEnabled: vi.fn(),
  }
  return pub
}

describe("useSubscriptionPolicy — egress caps, full-grid LOW cap & RC-2E reconnect", () => {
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
    const room = createMockRoom()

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

    const pub = makePub({
      trackSid: "TR_1",
      subscriptionStatus: TrackPublication.SubscriptionStatus.Unsubscribed,
      videoQuality: undefined,
    })
    room.remoteParticipants.set("42", {
      identity: "42",
      trackPublications: new Map([["TR_1", pub]]),
    })

    await act(async () => {
      room.emit(RoomEvent.Connected)
    })

    expect(pub.setSubscribed).toHaveBeenCalledWith(true)
    expect(pub.setEnabled).not.toHaveBeenCalled()
  })

  it("caps standard (foreign) viewers to 2 LOW cameras and LOW screen share without touching setEnabled", async () => {
    const room = createMockRoom()
    const camAlice = makePub({ trackSid: "TR_alice" })
    const camBob = makePub({ trackSid: "TR_bob" })
    const camCarol = makePub({ trackSid: "TR_carol" })
    const screenBob = makePub({
      trackSid: "TR_SS_bob",
      source: Track.Source.ScreenShare,
    })

    room.remoteParticipants.set("alice", {
      identity: "alice",
      trackPublications: new Map([["TR_alice", camAlice]]),
    })
    room.remoteParticipants.set("bob", {
      identity: "bob",
      trackPublications: new Map([
        ["TR_bob", camBob],
        ["TR_SS_bob", screenBob],
      ]),
    })
    room.remoteParticipants.set("carol", {
      identity: "carol",
      trackPublications: new Map([["TR_carol", camCarol]]),
    })
    room.activeSpeakers = [{ identity: "alice", isLocal: false }]

    function Harness() {
      useSubscriptionPolicy({
        room,
        egressProfile: "standard",
        highQuality: false,
        pinnedParticipantId: "bob",
      })
      return null
    }

    await act(async () => {
      root.render(<Harness />)
    })

    expect(camAlice.setVideoQuality).toHaveBeenCalledWith(VideoQuality.LOW)
    expect(camBob.setVideoQuality).toHaveBeenCalledWith(VideoQuality.LOW)
    expect(camCarol.setSubscribed).toHaveBeenCalledWith(false)
    expect(screenBob.setVideoQuality).toHaveBeenCalledWith(VideoQuality.LOW)
    expect(screenBob.setSubscribed).not.toHaveBeenCalledWith(false)
    expect(camAlice.setEnabled).not.toHaveBeenCalled()
    expect(camCarol.setEnabled).not.toHaveBeenCalled()
    expect(screenBob.setEnabled).not.toHaveBeenCalled()
  })

  it("caps non-essential cameras to LOW in full profile when remote cameras exceed 6 and releases back to auto at 6", async () => {
    const room = createMockRoom()
    const pubs = {}
    for (let i = 1; i <= 7; i += 1) {
      const id = `u${i}`
      const pub = makePub({ trackSid: `TR_${id}` })
      pubs[id] = pub
      room.remoteParticipants.set(id, {
        identity: id,
        trackPublications: new Map([[pub.trackSid, pub]]),
      })
    }
    room.activeSpeakers = [{ identity: "u1", isLocal: false }]

    function Harness() {
      useSubscriptionPolicy({
        room,
        egressProfile: "full",
        highQuality: false,
        pinnedParticipantId: "u2",
      })
      return null
    }

    await act(async () => {
      root.render(<Harness />)
    })

    expect(pubs.u1.setVideoQuality).not.toHaveBeenCalledWith(VideoQuality.LOW)
    expect(pubs.u2.setVideoQuality).not.toHaveBeenCalledWith(VideoQuality.LOW)
    for (let i = 3; i <= 7; i += 1) {
      expect(pubs[`u${i}`].setVideoQuality).toHaveBeenCalledWith(
        VideoQuality.LOW,
      )
      expect(pubs[`u${i}`].setSubscribed).not.toHaveBeenCalledWith(false)
    }

    // Drop back to 6 remote cameras: non-essential tracks return to adaptiveStream auto (undefined)
    room.remoteParticipants.delete("u7")
    await act(async () => {
      room.emit(RoomEvent.ParticipantDisconnected)
    })

    for (let i = 3; i <= 6; i += 1) {
      expect(pubs[`u${i}`].setVideoQuality).toHaveBeenLastCalledWith(undefined)
    }
  })

  it("keeps screen share at LOW on POOR connection quality and restores on excellent", async () => {
    const room = createMockRoom("poor")
    const camAlice = makePub({ trackSid: "TR_alice" })
    const camBob = makePub({ trackSid: "TR_bob" })
    const screenBob = makePub({
      trackSid: "TR_SS_bob",
      source: Track.Source.ScreenShare,
    })

    room.remoteParticipants.set("alice", {
      identity: "alice",
      trackPublications: new Map([["TR_alice", camAlice]]),
    })
    room.remoteParticipants.set("bob", {
      identity: "bob",
      trackPublications: new Map([
        ["TR_bob", camBob],
        ["TR_SS_bob", screenBob],
      ]),
    })
    room.activeSpeakers = [{ identity: "alice", isLocal: false }]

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

    expect(camAlice.setVideoQuality).toHaveBeenCalledWith(VideoQuality.LOW)
    expect(camBob.setSubscribed).toHaveBeenCalledWith(false)
    expect(screenBob.setVideoQuality).toHaveBeenCalledWith(VideoQuality.LOW)

    room.localParticipant.connectionQuality = "excellent"
    await act(async () => {
      room.emit(RoomEvent.ConnectionQualityChanged)
    })

    expect(camBob.setSubscribed).toHaveBeenLastCalledWith(true)
    expect(screenBob.setVideoQuality).toHaveBeenLastCalledWith(undefined)
  })
})
