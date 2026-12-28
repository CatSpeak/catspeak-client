// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { RoomEvent, Track, TrackPublication, VideoQuality } from "livekit-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useSubscriptionPolicy } from "./useSubscriptionPolicy"

const createFakeRoom = () => {
  const listeners = new Map()
  return {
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
}

const createVideoPub = (trackSid, source = Track.Source.Camera) => {
  const pub = {
    kind: Track.Kind.Video,
    trackSid,
    source,
    subscriptionStatus: TrackPublication.SubscriptionStatus.Subscribed,
    videoQuality: VideoQuality.HIGH,
    setSubscribed: vi.fn((val) => {
      pub.subscriptionStatus = val
        ? TrackPublication.SubscriptionStatus.Subscribed
        : TrackPublication.SubscriptionStatus.Unsubscribed
    }),
    setVideoQuality: vi.fn((q) => {
      pub.videoQuality = q
    }),
  }
  return pub
}

describe("useSubscriptionPolicy", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    act(() => root.unmount())
    container.remove()
  })

  it("subscribes to remote video tracks when RoomEvent.Connected fires after join response (RC-2E)", async () => {
    const room = createFakeRoom()
    const pub = createVideoPub("TR_1", Track.Source.Camera)
    pub.subscriptionStatus = TrackPublication.SubscriptionStatus.Unsubscribed
    pub.videoQuality = undefined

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

    room.remoteParticipants.set("42", {
      identity: "42",
      trackPublications: new Map([["TR_1", pub]]),
    })

    await act(async () => {
      room.emit(RoomEvent.Connected)
    })

    expect(pub.setSubscribed).toHaveBeenCalledWith(true)
  })

  it("pauses remote video after tab stays hidden for 7s and resumes immediately on visible", async () => {
    vi.useFakeTimers()
    const room = createFakeRoom()
    const camPub = createVideoPub("TR_cam", Track.Source.Camera)
    const micPub = {
      kind: Track.Kind.Audio,
      trackSid: "TR_mic",
      source: Track.Source.Microphone,
      subscriptionStatus: TrackPublication.SubscriptionStatus.Subscribed,
      setSubscribed: vi.fn(),
    }
    room.remoteParticipants.set("10", {
      identity: "10",
      trackPublications: new Map([
        ["TR_cam", camPub],
        ["TR_mic", micPub],
      ]),
    })

    const stateRef = { current: null }
    function Harness() {
      const state = useSubscriptionPolicy({
        room,
        egressProfile: "full",
        highQuality: false,
        pinnedParticipantId: null,
      })
      useEffect(() => {
        stateRef.current = state
      })
      return null
    }

    await act(async () => {
      root.render(<Harness />)
    })
    expect(stateRef.current.tabHiddenPaused).toBe(false)

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    })
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
    })
    expect(stateRef.current.tabHiddenPaused).toBe(false)

    await act(async () => {
      vi.advanceTimersByTime(7000)
    })
    expect(stateRef.current.tabHiddenPaused).toBe(true)
    expect(camPub.setSubscribed).toHaveBeenCalledWith(false)
    expect(micPub.setSubscribed).not.toHaveBeenCalled()

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    })
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
    })
    expect(stateRef.current.tabHiddenPaused).toBe(false)
    expect(camPub.setSubscribed).toHaveBeenLastCalledWith(true)
  })

  it("standard profile lets primary stage adapt unrestricted while capping secondary to LOW", async () => {
    const room = createFakeRoom()
    const pubA = createVideoPub("TR_A", Track.Source.Camera)
    const pubB = createVideoPub("TR_B", Track.Source.Camera)
    pubA.videoQuality = VideoQuality.LOW
    room.remoteParticipants.set("alice", {
      identity: "alice",
      trackPublications: new Map([["TR_A", pubA]]),
    })
    room.remoteParticipants.set("bob", {
      identity: "bob",
      trackPublications: new Map([["TR_B", pubB]]),
    })
    room.activeSpeakers = [{ identity: "bob", isLocal: false }]

    function Harness() {
      useSubscriptionPolicy({
        room,
        egressProfile: "standard",
        highQuality: false,
        pinnedParticipantId: null,
        primaryParticipantId: "alice",
      })
      return null
    }

    await act(async () => {
      root.render(<Harness />)
    })

    expect(pubA.setVideoQuality).toHaveBeenCalledWith(undefined)
    expect(pubB.setVideoQuality).toHaveBeenCalledWith(VideoQuality.LOW)
  })

  it("healthy screen share pins the 2-layer VP8 share to VideoQuality.HIGH explicitly (never undefined)", async () => {
    const room = createFakeRoom()
    const camPub = createVideoPub("TR_cam", Track.Source.Camera)
    const ssPub = createVideoPub("TR_ss", Track.Source.ScreenShare)
    camPub.videoQuality = VideoQuality.LOW
    ssPub.videoQuality = undefined
    room.remoteParticipants.set("presenter", {
      identity: "presenter",
      trackPublications: new Map([
        ["TR_cam", camPub],
        ["TR_ss", ssPub],
      ]),
    })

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

    expect(ssPub.setVideoQuality).toHaveBeenCalledWith(VideoQuality.HIGH)
    expect(ssPub.setVideoQuality).not.toHaveBeenCalledWith(undefined)
    expect(camPub.setVideoQuality).toHaveBeenCalledWith(undefined)
  })

  it("POOR during screen share pauses PiP cameras and steps screen share to LOW (540p); LOST pauses all video", async () => {
    const room = createFakeRoom()
    const camPub = createVideoPub("TR_cam", Track.Source.Camera)
    const ssPub = createVideoPub("TR_ss", Track.Source.ScreenShare)
    room.remoteParticipants.set("presenter", {
      identity: "presenter",
      trackPublications: new Map([
        ["TR_cam", camPub],
        ["TR_ss", ssPub],
      ]),
    })
    room.localParticipant.connectionQuality = "poor"

    const stateRef = { current: null }
    function Harness() {
      const state = useSubscriptionPolicy({
        room,
        egressProfile: "full",
        highQuality: false,
        pinnedParticipantId: null,
      })
      useEffect(() => {
        stateRef.current = state
      })
      return null
    }

    await act(async () => {
      root.render(<Harness />)
    })

    expect(stateRef.current.isDownlinkConstrained).toBe(true)
    expect(camPub.setSubscribed).toHaveBeenCalledWith(false)
    expect(ssPub.setVideoQuality).toHaveBeenCalledWith(VideoQuality.LOW)
    expect(ssPub.setVideoQuality).not.toHaveBeenCalledWith(undefined)

    room.localParticipant.connectionQuality = "lost"
    await act(async () => {
      room.emit(RoomEvent.ConnectionQualityChanged, "lost", room.localParticipant)
    })
    expect(camPub.setSubscribed).toHaveBeenCalledWith(false)
    expect(ssPub.setSubscribed).toHaveBeenCalledWith(false)
  })
})
