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

  it("pauses remote video after tab stays hidden for 7s and resumes in a staggered wave on visible", async () => {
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
    expect(camPub.setSubscribed).toHaveBeenLastCalledWith(false)
    await act(async () => {
      vi.advanceTimersByTime(200)
    })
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
    // Keep ssPub.videoQuality at VideoQuality.HIGH (matches livekit-client@2.26.3
    // getter default when requestedMaxQuality is unset).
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
    expect(ssPub.setVideoQuality).toHaveBeenCalledTimes(1)
    expect(camPub.setVideoQuality).toHaveBeenCalledWith(undefined)

    // Re-reconciling unrelated state should not redundantly re-pin HIGH
    room.activeSpeakers = [{ identity: "presenter", isLocal: false }]
    await act(async () => {
      room.emit(RoomEvent.ActiveSpeakersChanged)
    })
    expect(ssPub.setVideoQuality).toHaveBeenCalledTimes(1)
  })

  it("re-pins screen share HIGH across HIGH->LOW->HIGH and Unsubscribed->Subscribed even when getter reports HIGH", async () => {
    const room = createFakeRoom()
    const ssPub = createVideoPub("TR_ss", Track.Source.ScreenShare)
    // Simulate real livekit-client getter returning VideoQuality.HIGH when unset
    let requestedQuality
    Object.defineProperty(ssPub, "videoQuality", {
      configurable: true,
      get: () => requestedQuality ?? VideoQuality.HIGH,
      set: (v) => {
        requestedQuality = v
      },
    })
    ssPub.setVideoQuality = vi.fn((q) => {
      requestedQuality = q
    })
    room.remoteParticipants.set("presenter", {
      identity: "presenter",
      trackPublications: new Map([["TR_ss", ssPub]]),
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
    expect(ssPub.setVideoQuality).toHaveBeenLastCalledWith(VideoQuality.HIGH)
    expect(ssPub.setVideoQuality).toHaveBeenCalledTimes(1)

    room.localParticipant.connectionQuality = "poor"
    await act(async () => {
      room.emit(RoomEvent.ConnectionQualityChanged, "poor", room.localParticipant)
    })
    expect(ssPub.setVideoQuality).toHaveBeenLastCalledWith(VideoQuality.LOW)
    expect(ssPub.setVideoQuality).toHaveBeenCalledTimes(2)

    room.localParticipant.connectionQuality = "excellent"
    await act(async () => {
      room.emit(RoomEvent.ConnectionQualityChanged, "excellent", room.localParticipant)
    })
    expect(ssPub.setVideoQuality).toHaveBeenLastCalledWith(VideoQuality.HIGH)
    expect(ssPub.setVideoQuality).toHaveBeenCalledTimes(3)

    // LOST unsubscribes and clears applied quality so re-subscribing re-pins HIGH
    room.localParticipant.connectionQuality = "lost"
    await act(async () => {
      room.emit(RoomEvent.ConnectionQualityChanged, "lost", room.localParticipant)
    })
    expect(ssPub.setSubscribed).toHaveBeenLastCalledWith(false)
    requestedQuality = undefined

    room.localParticipant.connectionQuality = "excellent"
    await act(async () => {
      room.emit(RoomEvent.ConnectionQualityChanged, "excellent", room.localParticipant)
    })
    expect(ssPub.setSubscribed).toHaveBeenLastCalledWith(true)
    expect(ssPub.setVideoQuality).toHaveBeenLastCalledWith(VideoQuality.HIGH)
    expect(ssPub.setVideoQuality).toHaveBeenCalledTimes(4)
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
    expect(stateRef.current.pauseReason).toBe("network")
    expect(Array.from(stateRef.current.pausedCameraIds)).toEqual(["presenter"])
  })

  it("enforces 3-tier room-size caps (<=12: 6/2, 13..25: 4/2, >25: 2/1) and reports pausedCameraIds + cap reason", async () => {
    const buildRoomWithRemoteCount = (count) => {
      const room = createFakeRoom()
      const pubs = new Map()
      for (let i = 1; i <= count; i += 1) {
        const id = `u${String(i).padStart(2, "0")}`
        const pub = createVideoPub(`TR_${id}`, Track.Source.Camera)
        pubs.set(id, pub)
        room.remoteParticipants.set(id, {
          identity: id,
          trackPublications: new Map([[`TR_${id}`, pub]]),
        })
      }
      return { room, pubs }
    }

    // <= 12 total participants (8 remote + 1 local = 9) -> full caps at 6, 2 paused
    const small = buildRoomWithRemoteCount(8)
    const stateRef = { current: null }
    function Harness(props) {
      const state = useSubscriptionPolicy({
        pinnedParticipantId: null,
        highQuality: false,
        enforceRoomSizeGuard: true,
        ...props,
      })
      useEffect(() => {
        stateRef.current = state
      })
      return null
    }

    await act(async () => {
      root.render(<Harness room={small.room} egressProfile="full" />)
    })
    const subscribedSmallFull = Array.from(small.pubs.values()).filter(
      (p) => p.subscriptionStatus === TrackPublication.SubscriptionStatus.Subscribed,
    )
    expect(subscribedSmallFull).toHaveLength(6)
    expect(stateRef.current.pauseReason).toBe("cap")
    expect(stateRef.current.pausedCameraIds.size).toBe(2)

    // 13..25 total participants (14 remote + 1 local = 15) -> full caps at 4, standard caps at 2
    const medium = buildRoomWithRemoteCount(14)
    await act(async () => {
      root.render(<Harness room={medium.room} egressProfile="full" />)
    })
    expect(
      Array.from(medium.pubs.values()).filter(
        (p) => p.subscriptionStatus === TrackPublication.SubscriptionStatus.Subscribed,
      ),
    ).toHaveLength(4)

    await act(async () => {
      root.render(<Harness room={medium.room} egressProfile="standard" />)
    })
    expect(
      Array.from(medium.pubs.values()).filter(
        (p) => p.subscriptionStatus === TrackPublication.SubscriptionStatus.Subscribed,
      ),
    ).toHaveLength(2)

    // > 25 total participants (26 remote + 1 local = 27) -> full caps at 2, standard caps at 1
    const large = buildRoomWithRemoteCount(26)
    await act(async () => {
      root.render(<Harness room={large.room} egressProfile="full" />)
    })
    expect(
      Array.from(large.pubs.values()).filter(
        (p) => p.subscriptionStatus === TrackPublication.SubscriptionStatus.Subscribed,
      ),
    ).toHaveLength(2)

    await act(async () => {
      root.render(<Harness room={large.room} egressProfile="standard" />)
    })
    expect(
      Array.from(large.pubs.values()).filter(
        (p) => p.subscriptionStatus === TrackPublication.SubscriptionStatus.Subscribed,
      ),
    ).toHaveLength(1)
  })

  it("filters remote cameras strictly by visibleParticipantIds while keeping screen share subscribed", async () => {
    const room = createFakeRoom()
    const pubA = createVideoPub("TR_a", Track.Source.Camera)
    const pubB = createVideoPub("TR_b", Track.Source.Camera)
    const pubC = createVideoPub("TR_c", Track.Source.Camera)
    const ssC = createVideoPub("TR_ss_c", Track.Source.ScreenShare)
    room.remoteParticipants.set("a", {
      identity: "a",
      trackPublications: new Map([["TR_a", pubA]]),
    })
    room.remoteParticipants.set("b", {
      identity: "b",
      trackPublications: new Map([["TR_b", pubB]]),
    })
    room.remoteParticipants.set("c", {
      identity: "c",
      trackPublications: new Map([
        ["TR_c", pubC],
        ["TR_ss_c", ssC],
      ]),
    })

    const stateRef = { current: null }
    function Harness() {
      const state = useSubscriptionPolicy({
        room,
        egressProfile: "full",
        highQuality: false,
        pinnedParticipantId: "c", // off-page pinned ID must not bypass visibleParticipantIds
        visibleParticipantIds: ["a", "b"],
      })
      useEffect(() => {
        stateRef.current = state
      })
      return null
    }

    await act(async () => {
      root.render(<Harness />)
    })

    expect(pubA.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Subscribed)
    expect(pubB.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Subscribed)
    expect(pubC.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Unsubscribed)
    expect(ssC.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Subscribed)
    expect(Array.from(stateRef.current.pausedCameraIds)).toEqual(["c"])
    expect(stateRef.current.pauseReason).toBe("cap")
  })

  it("pauses all remote cameras on isStripCollapsed and isDataSaver while keeping screen share live", async () => {
    const room = createFakeRoom()
    const pubA = createVideoPub("TR_a", Track.Source.Camera)
    const pubB = createVideoPub("TR_b", Track.Source.Camera)
    const ssB = createVideoPub("TR_ss_b", Track.Source.ScreenShare)
    room.remoteParticipants.set("a", {
      identity: "a",
      trackPublications: new Map([["TR_a", pubA]]),
    })
    room.remoteParticipants.set("b", {
      identity: "b",
      trackPublications: new Map([
        ["TR_b", pubB],
        ["TR_ss_b", ssB],
      ]),
    })

    const stateRef = { current: null }
    function Harness({ isStripCollapsed = false, isDataSaver = false }) {
      const state = useSubscriptionPolicy({
        room,
        egressProfile: "full",
        highQuality: false,
        pinnedParticipantId: null,
        isStripCollapsed,
        isDataSaver,
      })
      useEffect(() => {
        stateRef.current = state
      })
      return null
    }

    await act(async () => {
      root.render(<Harness isStripCollapsed />)
    })
    expect(pubA.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Unsubscribed)
    expect(pubB.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Unsubscribed)
    expect(ssB.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Subscribed)
    expect(stateRef.current.pauseReason).toBe("strip-collapsed")
    expect(Array.from(stateRef.current.pausedCameraIds)).toEqual(["a", "b"])

    await act(async () => {
      root.render(<Harness isDataSaver />)
    })
    expect(pubA.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Unsubscribed)
    expect(pubB.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Unsubscribed)
    expect(ssB.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Subscribed)
    expect(stateRef.current.pauseReason).toBe("data-saver")
    expect(Array.from(stateRef.current.pausedCameraIds)).toEqual(["a", "b"])
  })

  it("applies strict subscription priority order across pinned, spotlight, primary, presenter, host, raisedHand, activeSpeaker", async () => {
    const room = createFakeRoom()
    const ids = [
      "extra",
      "speaker",
      "hand",
      "host",
      "presenter",
      "primary",
      "spotlight",
      "pinned",
    ]
    const pubs = {}
    for (const id of ids) {
      const pub = createVideoPub(`TR_${id}`, Track.Source.Camera)
      pubs[id] = pub
      room.remoteParticipants.set(id, {
        identity: id,
        trackPublications: new Map([[`TR_${id}`, pub]]),
      })
    }
    room.activeSpeakers = [{ identity: "speaker", isLocal: false }]

    // 8 remote + 1 local = 9 -> tier cap on full is 6
    // Priority picks: pinned, spotlight, primary, presenter, host, hand (6 total), pausing speaker & extra
    function Harness() {
      useSubscriptionPolicy({
        room,
        egressProfile: "full",
        highQuality: false,
        pinnedParticipantId: "pinned",
        spotlightParticipantId: "spotlight",
        primaryParticipantId: "primary",
        presenterParticipantId: "presenter",
        hostParticipantId: "host",
        raisedHandIds: ["hand"],
        visibleParticipantIds: ids,
      })
      return null
    }

    await act(async () => {
      root.render(<Harness />)
    })

    for (const id of ["pinned", "spotlight", "primary", "presenter", "host", "hand"]) {
      expect(pubs[id].subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Subscribed)
    }
    expect(pubs.speaker.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Unsubscribed)
    expect(pubs.extra.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Unsubscribed)
  })

  it("isInAppPiP subscribes to at most 1 camera without screen share, and 0 cameras with screen share", async () => {
    const room = createFakeRoom()
    const pubA = createVideoPub("TR_a", Track.Source.Camera)
    const pubB = createVideoPub("TR_b", Track.Source.Camera)
    room.remoteParticipants.set("a", {
      identity: "a",
      trackPublications: new Map([["TR_a", pubA]]),
    })
    room.remoteParticipants.set("b", {
      identity: "b",
      trackPublications: new Map([["TR_b", pubB]]),
    })
    room.activeSpeakers = [{ identity: "b", isLocal: false }]

    function Harness() {
      useSubscriptionPolicy({
        room,
        egressProfile: "full",
        highQuality: false,
        pinnedParticipantId: null,
        isInAppPiP: true,
      })
      return null
    }

    await act(async () => {
      root.render(<Harness />)
    })
    expect(pubB.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Subscribed)
    expect(pubA.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Unsubscribed)

    const ssPub = createVideoPub("TR_ss_a", Track.Source.ScreenShare)
    room.remoteParticipants.get("a").trackPublications.set("TR_ss_a", ssPub)
    await act(async () => {
      room.emit(RoomEvent.TrackPublished)
    })
    expect(ssPub.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Subscribed)
    expect(pubA.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Unsubscribed)
    expect(pubB.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Unsubscribed)
  })

  it("holds active speakers for 4s anti-thrash dwell and bypasses in 0ms on Pin or collapse", async () => {
    vi.useFakeTimers()
    const room = createFakeRoom()
    const pubAlice = createVideoPub("TR_alice", Track.Source.Camera)
    const pubBob = createVideoPub("TR_bob", Track.Source.Camera)
    const pubCarol = createVideoPub("TR_carol", Track.Source.Camera)
    room.remoteParticipants.set("carol", {
      identity: "carol",
      trackPublications: new Map([["TR_carol", pubCarol]]),
    })
    room.remoteParticipants.set("alice", {
      identity: "alice",
      trackPublications: new Map([["TR_alice", pubAlice]]),
    })
    room.remoteParticipants.set("bob", {
      identity: "bob",
      trackPublications: new Map([["TR_bob", pubBob]]),
    })
    room.activeSpeakers = [{ identity: "alice", isLocal: false }]

    function Harness({ pinnedParticipantId = null, isStripCollapsed = false }) {
      useSubscriptionPolicy({
        room,
        egressProfile: "standard", // cap = 2
        highQuality: false,
        pinnedParticipantId,
        isStripCollapsed,
        visibleParticipantIds: ["carol", "alice", "bob"],
      })
      return null
    }

    // t = 0: alice speaks -> subscribed (with carol as fallback). alice enters 4s dwell.
    await act(async () => {
      root.render(<Harness />)
    })
    expect(pubAlice.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Subscribed)

    // t = 1000ms: bob speaks -> bob + held alice stay subscribed; carol is paused.
    await act(async () => {
      vi.advanceTimersByTime(1000)
      room.activeSpeakers = [{ identity: "bob", isLocal: false }]
      room.emit(RoomEvent.ActiveSpeakersChanged)
    })
    expect(pubBob.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Subscribed)
    expect(pubAlice.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Subscribed)
    expect(pubCarol.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Unsubscribed)

    // t = 3999ms: alice is STILL held before 4s expires.
    await act(async () => {
      vi.advanceTimersByTime(2999)
    })
    expect(pubAlice.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Subscribed)

    // t = 4000ms: alice's 4s dwell expires -> carol (first in visibleParticipantIds) replaces alice.
    await act(async () => {
      vi.advanceTimersByTime(1)
    })
    expect(pubBob.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Subscribed)
    expect(pubCarol.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Subscribed)
    expect(pubAlice.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Unsubscribed)

    // Now test 0ms bypass when pinning while bob is in dwell
    await act(async () => {
      room.activeSpeakers = [{ identity: "alice", isLocal: false }]
      room.emit(RoomEvent.ActiveSpeakersChanged)
    })
    expect(pubAlice.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Subscribed)

    // Pinning carol immediately clears bob's dwell at 0ms without waiting 4s
    await act(async () => {
      root.render(<Harness pinnedParticipantId="carol" />)
    })
    expect(pubCarol.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Subscribed)
    expect(pubAlice.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Subscribed)
    expect(pubBob.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Unsubscribed)

    // Collapsing strip also clears dwell at 0ms
    await act(async () => {
      root.render(<Harness isStripCollapsed />)
    })
    expect(pubCarol.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Unsubscribed)
    expect(pubAlice.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Unsubscribed)
    expect(pubBob.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Unsubscribed)
  })

  it("unconditionally counts every managed remote video publication when tabHiddenPaused is active (Ticket 15 Minor #3)", async () => {
    vi.useFakeTimers()
    const room = createFakeRoom()
    const pubSubscribed = createVideoPub("TR_sub", Track.Source.Camera)
    const pubAlreadyUnsub = createVideoPub("TR_unsub", Track.Source.Camera)
    pubAlreadyUnsub.subscriptionStatus = TrackPublication.SubscriptionStatus.Unsubscribed
    pubAlreadyUnsub.isSubscribed = true // stale flag that previously skipped counting

    room.remoteParticipants.set("u1", {
      identity: "u1",
      trackPublications: new Map([["TR_sub", pubSubscribed]]),
    })
    room.remoteParticipants.set("u2", {
      identity: "u2",
      trackPublications: new Map([["TR_unsub", pubAlreadyUnsub]]),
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

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    })
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
    })
    await act(async () => {
      vi.advanceTimersByTime(7000)
    })

    expect(stateRef.current.tabHiddenPaused).toBe(true)
    expect(stateRef.current.pauseReason).toBe("hidden-tab")
    expect(stateRef.current.subscriberPausedCountRef.current).toBe(2)
    expect(Array.from(stateRef.current.pausedCameraIds)).toEqual(["u1", "u2"])
  })

  it("resumes screen share + active speaker/primary cameras at 0ms and stages gallery cameras in 200ms waves of 2", async () => {
    vi.useFakeTimers()
    const room = createFakeRoom()
    const screenPub = createVideoPub("TR_ss", Track.Source.ScreenShare)
    const speakerPub = createVideoPub("TR_speaker", Track.Source.Camera)
    const primaryPub = createVideoPub("TR_primary", Track.Source.Camera)
    const galAPub = createVideoPub("TR_a", Track.Source.Camera)
    const galBPub = createVideoPub("TR_b", Track.Source.Camera)
    const galCPub = createVideoPub("TR_c", Track.Source.Camera)
    room.remoteParticipants.set("presenter", {
      identity: "presenter",
      trackPublications: new Map([["TR_ss", screenPub]]),
    })
    room.remoteParticipants.set("speaker", {
      identity: "speaker",
      trackPublications: new Map([["TR_speaker", speakerPub]]),
    })
    room.remoteParticipants.set("primary", {
      identity: "primary",
      trackPublications: new Map([["TR_primary", primaryPub]]),
    })
    room.remoteParticipants.set("gal_a", {
      identity: "gal_a",
      trackPublications: new Map([["TR_a", galAPub]]),
    })
    room.remoteParticipants.set("gal_b", {
      identity: "gal_b",
      trackPublications: new Map([["TR_b", galBPub]]),
    })
    room.remoteParticipants.set("gal_c", {
      identity: "gal_c",
      trackPublications: new Map([["TR_c", galCPub]]),
    })
    room.activeSpeakers = [{ identity: "speaker", isLocal: false }]

    const stateRef = { current: null }
    function Harness() {
      const state = useSubscriptionPolicy({
        room,
        egressProfile: "full",
        highQuality: false,
        pinnedParticipantId: null,
        primaryParticipantId: "primary",
        visibleParticipantIds: [
          "presenter",
          "speaker",
          "primary",
          "gal_a",
          "gal_b",
          "gal_c",
        ],
      })
      useEffect(() => {
        stateRef.current = state
      })
      return null
    }

    await act(async () => {
      root.render(<Harness />)
    })
    expect(screenPub.subscriptionStatus).toBe(
      TrackPublication.SubscriptionStatus.Subscribed,
    )
    expect(galCPub.subscriptionStatus).toBe(
      TrackPublication.SubscriptionStatus.Subscribed,
    )

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    })
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
      vi.advanceTimersByTime(7000)
    })
    expect(stateRef.current.tabHiddenPaused).toBe(true)
    for (const pub of [
      screenPub,
      speakerPub,
      primaryPub,
      galAPub,
      galBPub,
      galCPub,
    ]) {
      expect(pub.subscriptionStatus).toBe(
        TrackPublication.SubscriptionStatus.Unsubscribed,
      )
    }

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    })
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
    })
    expect(stateRef.current.tabHiddenPaused).toBe(false)
    expect(screenPub.subscriptionStatus).toBe(
      TrackPublication.SubscriptionStatus.Subscribed,
    )
    expect(speakerPub.subscriptionStatus).toBe(
      TrackPublication.SubscriptionStatus.Subscribed,
    )
    expect(primaryPub.subscriptionStatus).toBe(
      TrackPublication.SubscriptionStatus.Subscribed,
    )
    expect(galAPub.subscriptionStatus).toBe(
      TrackPublication.SubscriptionStatus.Unsubscribed,
    )
    expect(galBPub.subscriptionStatus).toBe(
      TrackPublication.SubscriptionStatus.Unsubscribed,
    )
    expect(galCPub.subscriptionStatus).toBe(
      TrackPublication.SubscriptionStatus.Unsubscribed,
    )

    await act(async () => {
      vi.advanceTimersByTime(200)
    })
    expect(galAPub.subscriptionStatus).toBe(
      TrackPublication.SubscriptionStatus.Subscribed,
    )
    expect(galBPub.subscriptionStatus).toBe(
      TrackPublication.SubscriptionStatus.Subscribed,
    )
    expect(galCPub.subscriptionStatus).toBe(
      TrackPublication.SubscriptionStatus.Unsubscribed,
    )

    await act(async () => {
      vi.advanceTimersByTime(200)
    })
    expect(galCPub.subscriptionStatus).toBe(
      TrackPublication.SubscriptionStatus.Subscribed,
    )
  })

  it("clears pending resume waves when the tab hides and pauses again mid-resume", async () => {
    vi.useFakeTimers()
    const room = createFakeRoom()
    const speakerPub = createVideoPub("TR_speaker", Track.Source.Camera)
    const galAPub = createVideoPub("TR_a", Track.Source.Camera)
    const galBPub = createVideoPub("TR_b", Track.Source.Camera)
    const galCPub = createVideoPub("TR_c", Track.Source.Camera)
    room.remoteParticipants.set("speaker", {
      identity: "speaker",
      trackPublications: new Map([["TR_speaker", speakerPub]]),
    })
    room.remoteParticipants.set("gal_a", {
      identity: "gal_a",
      trackPublications: new Map([["TR_a", galAPub]]),
    })
    room.remoteParticipants.set("gal_b", {
      identity: "gal_b",
      trackPublications: new Map([["TR_b", galBPub]]),
    })
    room.remoteParticipants.set("gal_c", {
      identity: "gal_c",
      trackPublications: new Map([["TR_c", galCPub]]),
    })
    room.activeSpeakers = [{ identity: "speaker", isLocal: false }]

    const stateRef = { current: null }
    function Harness() {
      const state = useSubscriptionPolicy({
        room,
        egressProfile: "full",
        highQuality: false,
        pinnedParticipantId: null,
        hiddenTabPauseMs: 100,
        visibleParticipantIds: ["speaker", "gal_a", "gal_b", "gal_c"],
      })
      useEffect(() => {
        stateRef.current = state
      })
      return null
    }

    await act(async () => {
      root.render(<Harness />)
    })
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    })
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
      vi.advanceTimersByTime(100)
    })
    expect(stateRef.current.tabHiddenPaused).toBe(true)

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    })
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
    })
    expect(stateRef.current.tabHiddenPaused).toBe(false)
    await act(async () => {
      vi.advanceTimersByTime(200)
    })
    expect(galAPub.subscriptionStatus).toBe(
      TrackPublication.SubscriptionStatus.Subscribed,
    )
    expect(galBPub.subscriptionStatus).toBe(
      TrackPublication.SubscriptionStatus.Subscribed,
    )
    expect(galCPub.subscriptionStatus).toBe(
      TrackPublication.SubscriptionStatus.Unsubscribed,
    )

    galCPub.setSubscribed.mockClear()
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    })
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
      vi.advanceTimersByTime(100)
    })
    expect(stateRef.current.tabHiddenPaused).toBe(true)
    expect(speakerPub.subscriptionStatus).toBe(
      TrackPublication.SubscriptionStatus.Unsubscribed,
    )

    await act(async () => {
      vi.advanceTimersByTime(500)
    })
    expect(galCPub.setSubscribed).not.toHaveBeenCalledWith(true)
    expect(galCPub.subscriptionStatus).toBe(
      TrackPublication.SubscriptionStatus.Unsubscribed,
    )
  })

  it("exempts active native Document PiP from hidden-tab pause and starts timer when PiP closes while hidden", async () => {
    vi.useFakeTimers()
    const room = createFakeRoom()
    const camPub = createVideoPub("TR_cam", Track.Source.Camera)
    room.remoteParticipants.set("10", {
      identity: "10",
      trackPublications: new Map([["TR_cam", camPub]]),
    })

    const stateRef = { current: null }
    function Harness({ isNativePiP }) {
      const state = useSubscriptionPolicy({
        room,
        egressProfile: "full",
        highQuality: false,
        pinnedParticipantId: null,
        hiddenTabPauseMs: 7000,
        isNativePiP,
      })
      useEffect(() => {
        stateRef.current = state
      })
      return null
    }

    await act(async () => {
      root.render(<Harness isNativePiP={true} />)
    })

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    })
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
      vi.advanceTimersByTime(10000)
    })

    expect(stateRef.current.tabHiddenPaused).toBe(false)
    expect(camPub.subscriptionStatus).toBe(
      TrackPublication.SubscriptionStatus.Subscribed,
    )

    // Closing native PiP while tab is still hidden starts the pause timer
    await act(async () => {
      root.render(<Harness isNativePiP={false} />)
    })
    expect(stateRef.current.tabHiddenPaused).toBe(false)

    await act(async () => {
      vi.advanceTimersByTime(7000)
    })
    expect(stateRef.current.tabHiddenPaused).toBe(true)
    expect(camPub.setSubscribed).toHaveBeenCalledWith(false)
  })

  it("isLowPower caps remote cameras to 1 at LOW without screen share and reports low-power pauseReason", async () => {
    const room = createFakeRoom()
    const pubA = createVideoPub("TR_a", Track.Source.Camera)
    const pubB = createVideoPub("TR_b", Track.Source.Camera)
    room.remoteParticipants.set("a", {
      identity: "a",
      trackPublications: new Map([["TR_a", pubA]]),
    })
    room.remoteParticipants.set("b", {
      identity: "b",
      trackPublications: new Map([["TR_b", pubB]]),
    })
    room.activeSpeakers = [{ identity: "b", isLocal: false }]

    const stateRef = { current: null }
    function Harness() {
      const state = useSubscriptionPolicy({
        room,
        egressProfile: "full",
        highQuality: false,
        pinnedParticipantId: null,
        isLowPower: true,
      })
      useEffect(() => {
        stateRef.current = state
      })
      return null
    }

    await act(async () => {
      root.render(<Harness />)
    })

    expect(pubB.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Subscribed)
    expect(pubA.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Unsubscribed)
    expect(pubB.setVideoQuality).toHaveBeenCalledWith(VideoQuality.LOW)
    expect(stateRef.current.pauseReason).toBe("low-power")
    expect(Array.from(stateRef.current.pausedCameraIds)).toEqual(["a"])
  })

  it("isLowPower with active screen share pauses remote cameras while keeping screen share HIGH", async () => {
    const room = createFakeRoom()
    const presenterCam = createVideoPub("TR_cam", Track.Source.Camera)
    const screenPub = createVideoPub("TR_ss", Track.Source.ScreenShare)
    const viewerCam = createVideoPub("TR_viewer", Track.Source.Camera)
    room.remoteParticipants.set("presenter", {
      identity: "presenter",
      trackPublications: new Map([
        ["TR_cam", presenterCam],
        ["TR_ss", screenPub],
      ]),
    })
    room.remoteParticipants.set("viewer", {
      identity: "viewer",
      trackPublications: new Map([["TR_viewer", viewerCam]]),
    })

    const stateRef = { current: null }
    function Harness() {
      const state = useSubscriptionPolicy({
        room,
        egressProfile: "full",
        highQuality: false,
        pinnedParticipantId: null,
        isLowPower: true,
      })
      useEffect(() => {
        stateRef.current = state
      })
      return null
    }

    await act(async () => {
      root.render(<Harness />)
    })

    expect(presenterCam.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Unsubscribed)
    expect(viewerCam.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Unsubscribed)
    expect(screenPub.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Subscribed)
    expect(screenPub.setVideoQuality).toHaveBeenCalledWith(VideoQuality.HIGH)
    expect(stateRef.current.pauseReason).toBe("low-power")
    expect(Array.from(stateRef.current.pausedCameraIds)).toEqual(["presenter", "viewer"])
  })

  it("gives data-saver precedence over low-power when both are active", async () => {
    const room = createFakeRoom()
    const pubA = createVideoPub("TR_a", Track.Source.Camera)
    const pubB = createVideoPub("TR_b", Track.Source.Camera)
    room.remoteParticipants.set("a", {
      identity: "a",
      trackPublications: new Map([["TR_a", pubA]]),
    })
    room.remoteParticipants.set("b", {
      identity: "b",
      trackPublications: new Map([["TR_b", pubB]]),
    })

    const stateRef = { current: null }
    function Harness() {
      const state = useSubscriptionPolicy({
        room,
        egressProfile: "full",
        highQuality: false,
        pinnedParticipantId: null,
        isLowPower: true,
        isDataSaver: true,
      })
      useEffect(() => {
        stateRef.current = state
      })
      return null
    }

    await act(async () => {
      root.render(<Harness />)
    })

    expect(pubA.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Unsubscribed)
    expect(pubB.subscriptionStatus).toBe(TrackPublication.SubscriptionStatus.Unsubscribed)
    expect(stateRef.current.pauseReason).toBe("data-saver")
    expect(Array.from(stateRef.current.pausedCameraIds)).toEqual(["a", "b"])
  })
})
