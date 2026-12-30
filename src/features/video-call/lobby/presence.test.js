// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { RoomEvent } from "livekit-client"
import {
  connectPresence,
  decodePoseV3,
  encodePoseV3,
  GLOBAL_MAX_PACKETS_PER_SEC,
  poseTopic,
  poseTopicV3,
  SCENE_LIST,
  V3_PACKET_SIZE,
  V3_TYPE,
} from "./presence"

const pose = [1, 2, 0, 0, 0, 0, "blue"]
const peer = { identity: "student" }
let onEmote, onGesture, room, publish, render, status, session, events

beforeEach(() => {
  vi.useFakeTimers()
  events = new Map()
  publish = vi.fn().mockResolvedValue(undefined)
  room = {
    state: "connected",
    localParticipant: { identity: "local-user", publishData: publish },
    remoteParticipants: new Map([[peer.identity, peer]]),
    on: (event, fn) => events.set(event, fn),
    off: event => events.delete(event),
  }
  render = vi.fn()
  status = vi.fn()
  onGesture = vi.fn()
  onEmote = vi.fn()
  session = connectPresence(room, render, status, onGesture, onEmote, undefined, { jitterMs: 0 })
  session.update(["lobby", ...pose])
})

afterEach(() => {
  session?.dispose()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function receiveV2(data, sender = peer, topic = poseTopic) {
  events.get(RoomEvent.DataReceived)(new TextEncoder().encode(JSON.stringify(data)), sender, 0, topic)
}

function receiveV3(packet, sender = peer, topic = poseTopicV3) {
  events.get(RoomEvent.DataReceived)(encodePoseV3(packet), sender, 0, topic)
}

function lastPublishedDecoded() {
  const [bytes, options] = publish.mock.lastCall
  return { packet: decodePoseV3(bytes), bytes, options }
}

describe("Binary v3 wire codec", () => {
  it("encodes and decodes exact 20-byte Little-Endian packets across all 9 scenes and types", () => {
    expect(SCENE_LIST).toHaveLength(9)
    expect(SCENE_LIST).toEqual(expect.arrayContaining([
      "lobby", "classroom", "studio", "catSpeakRoom",
      "resourcesRoom", "coursesRoom", "aiTutorRoom", "workspaceRoom", "communityRoom",
    ]))

    for (const [sceneIdx, scene] of SCENE_LIST.entries()) {
      const bytes = encodePoseV3({
        type: "pose",
        seq: 100 + sceneIdx,
        scene,
        x: -12.34,
        z: 24.56,
        yaw: Math.PI,
        height: 0.59,
        sit: 0.75,
        lift: -0.25,
        avatar: sceneIdx % 2 ? "pink" : "blue",
        away: sceneIdx % 3 === 0,
      })
      expect(bytes).toBeInstanceOf(Uint8Array)
      expect(bytes.byteLength).toBe(V3_PACKET_SIZE)
      const view = new DataView(bytes.buffer)
      expect(view.getUint8(0)).toBe((3 << 4) | V3_TYPE.POSE)
      expect(view.getUint8(1)).toBe(sceneIdx)
      expect(view.getUint16(2, true)).toBe(100 + sceneIdx)
      expect(view.getInt16(4, true)).toBe(-1234)
      expect(view.getInt16(6, true)).toBe(2456)
      expect(view.getInt16(8, true)).toBe(Math.round(Math.PI * 1000))
      expect(view.getUint16(10, true)).toBe(590)
      expect(view.getUint16(12, true)).toBe(750)
      expect(view.getInt16(14, true)).toBe(-250)
      expect(view.getUint8(17)).toBe(0)
      expect(view.getUint8(18)).toBe(0)
      expect(view.getUint8(19)).toBe(0)

      const decoded = decodePoseV3(bytes)
      expect(decoded).toMatchObject({
        version: 3,
        type: "pose",
        seq: 100 + sceneIdx,
        scene,
        x: -12.34,
        z: 24.56,
        height: 0.59,
        sit: 0.75,
        lift: -0.25,
        avatar: sceneIdx % 2 ? "pink" : "blue",
        away: sceneIdx % 3 === 0,
      })
      expect(decoded.yaw).toBeCloseTo(Math.PI, 3)
    }

    for (const [type, scene, expectedSceneId] of [
      ["request", null, 0xFF],
      ["leave", null, 0xFF],
      ["hands", "catSpeakRoom", SCENE_LIST.indexOf("catSpeakRoom")],
      ["scene", "workspaceRoom", SCENE_LIST.indexOf("workspaceRoom")],
    ]) {
      const bytes = encodePoseV3({ type, seq: 42, scene })
      expect(bytes.byteLength).toBe(20)
      expect(bytes[1]).toBe(expectedSceneId)
      expect(decodePoseV3(bytes)).toMatchObject({ version: 3, type, seq: 42, scene })
    }
  })

  it("rejects malformed, out-of-range, and wrong-version binary packets", () => {
    expect(decodePoseV3(new Uint8Array(19))).toBeNull()
    expect(decodePoseV3(new Uint8Array(21))).toBeNull()

    const badVersion = encodePoseV3({ type: "pose", seq: 1, scene: "lobby" })
    badVersion[0] = (2 << 4) | V3_TYPE.POSE
    expect(decodePoseV3(badVersion)).toBeNull()

    const badType = encodePoseV3({ type: "pose", seq: 1, scene: "lobby" })
    badType[0] = (3 << 4) | 9
    expect(decodePoseV3(badType)).toBeNull()

    const badScene = encodePoseV3({ type: "pose", seq: 1, scene: "lobby" })
    badScene[1] = 99
    expect(decodePoseV3(badScene)).toBeNull()

    const zeroSeq = encodePoseV3({ type: "pose", seq: 1, scene: "lobby" })
    new DataView(zeroSeq.buffer).setUint16(2, 0, true)
    expect(decodePoseV3(zeroSeq)).toBeNull()

    const badX = encodePoseV3({ type: "pose", seq: 1, scene: "lobby", x: 65 })
    expect(decodePoseV3(badX)).toBeNull()

    const badFlags = encodePoseV3({ type: "pose", seq: 1, scene: "lobby" })
    badFlags[16] = 0x04
    expect(decodePoseV3(badFlags)).toBeNull()
  })
})

describe("Presence v3 networking, scoping, tiers & lifecycle", () => {
  it("sends 20-byte v3 packets, scopes motion to same-scene peers at 8 Hz, and settles with 2 lossy sends", () => {
    // Enter broadcast: reliable request + reliable pose
    expect(publish).toHaveBeenCalledTimes(2)
    expect(publish.mock.calls[0][1]).toMatchObject({ reliable: true, topic: poseTopicV3, destinationIdentities: undefined })
    expect(publish.mock.calls[1][1]).toMatchObject({ reliable: true, topic: poseTopicV3, destinationIdentities: undefined })
    expect(publish.mock.calls[1][0].byteLength).toBe(20)

    // Add a 2D viewer and an other-scene 3D peer — neither should receive lobby movement poses
    const viewer2d = { identity: "viewer-2d" }
    const studioPeer = { identity: "studio-peer" }
    room.remoteParticipants.set(viewer2d.identity, viewer2d)
    room.remoteParticipants.set(studioPeer.identity, studioPeer)
    receiveV3({ type: "pose", seq: 1, scene: "studio", x: 2, z: 3 }, studioPeer)
    receiveV3({ type: "pose", seq: 1, scene: "lobby", x: 1, z: 2 }, peer)

    publish.mockClear()
    for (let i = 1; i <= 10; i++) {
      vi.advanceTimersByTime(25)
      session.update(["lobby", i, ...pose.slice(1)])
    }
    // 250ms of motion at 8 Hz (125ms) -> 2 lossy sends targeted ONLY at ["student"]
    expect(publish).toHaveBeenCalledTimes(2)
    for (const [, opts] of publish.mock.calls) {
      expect(opts.reliable).toBe(false)
      expect(opts.topic).toBe(poseTopicV3)
      expect(opts.destinationIdentities).toEqual(["student"])
    }

    // Stop-settle fires 2 LOSSY sends at 120ms and 240ms (zero reliable SCTP spam)
    vi.advanceTimersByTime(120)
    expect(publish).toHaveBeenCalledTimes(3)
    expect(lastPublishedDecoded().options).toMatchObject({
      reliable: false,
      topic: poseTopicV3,
      destinationIdentities: ["student"],
    })
    expect(lastPublishedDecoded().packet.x).toBe(10)

    vi.advanceTimersByTime(120)
    expect(publish).toHaveBeenCalledTimes(4)
    expect(lastPublishedDecoded().options.reliable).toBe(false)
    expect(lastPublishedDecoded().packet.x).toBe(10)
  })

  it("sends zero movement or keepalive packets when no remote peer is in the same scene", () => {
    publish.mockClear()
    for (let i = 1; i <= 6; i++) {
      vi.advanceTimersByTime(125)
      session.update(["lobby", i, 2, 0, 0, 0, 0, "blue"])
    }
    vi.advanceTimersByTime(20_000)
    expect(publish).not.toHaveBeenCalled()
  })

  it("applies distance-tiered Hz (8/3/1 Hz) when same-scene peers exceed 12 and skips empty due buckets", () => {
    const nearIds = []
    const midIds = []
    const farIds = []
    for (let i = 0; i < 5; i++) {
      const n = { identity: `near-${i}` }
      const m = { identity: `mid-${i}` }
      const f = { identity: `far-${i}` }
      nearIds.push(n.identity)
      midIds.push(m.identity)
      farIds.push(f.identity)
      room.remoteParticipants.set(n.identity, n)
      room.remoteParticipants.set(m.identity, m)
      room.remoteParticipants.set(f.identity, f)
      // Local is around (1, 2)
      receiveV3({ type: "pose", seq: 1, scene: "lobby", x: 1 + 4, z: 2 }, n) // 4m -> Near (<12m)
      receiveV3({ type: "pose", seq: 1, scene: "lobby", x: 1 + 18, z: 2 }, m) // 18m -> Mid (12-25m)
      receiveV3({ type: "pose", seq: 1, scene: "lobby", x: 1 + 35, z: 2 }, f) // 35m -> Far (>25m)
    }

    publish.mockClear()
    const counts = { near: 0, mid: 0, far: 0 }
    // Simulate continuous motion at 25ms ticks for 1000ms (keep x near 1 so distances stay in tier)
    for (let t = 25; t <= 1000; t += 25) {
      vi.advanceTimersByTime(25)
      session.update(["lobby", 1 + (t % 50) * 0.01, 2, 0, 0, 0, 0, "blue"])
    }

    for (const [, opts] of publish.mock.calls) {
      expect(opts.reliable).toBe(false)
      if (opts.destinationIdentities.includes("near-0")) counts.near++
      if (opts.destinationIdentities.includes("mid-0")) counts.mid++
      if (opts.destinationIdentities.includes("far-0")) counts.far++
    }
    expect(counts.near).toBe(8)
    expect(counts.mid).toBe(2) // 350ms, 700ms (every >=333ms on 25ms ticks)
    expect(counts.far).toBe(1) // 1000ms

    // Now test skipping empty due buckets when all 15 peers are Far (>25m)
    vi.advanceTimersByTime(300) // finish prior stop-settle timers (sets sentFar = 1240)
    for (const id of [...nearIds, ...midIds]) {
      const p = room.remoteParticipants.get(id)
      receiveV3({ type: "pose", seq: 2, scene: "lobby", x: 40, z: 2 }, p)
    }
    publish.mockClear()
    // Walk continuously at 50ms ticks (20 FPS) for 900ms (< 1000ms Far interval):
    // near & mid buckets are empty, far is not due yet -> 0 publishData calls!
    for (let t = 50; t <= 900; t += 50) {
      vi.advanceTimersByTime(50)
      session.update(["lobby", 1 + t * 0.001, 2, 0, 0, 0, 0, "blue"])
    }
    expect(publish).not.toHaveBeenCalled()
    // Advance past 1000ms since last Far send -> exactly 1 publishData call to all 15 Far peers
    vi.advanceTimersByTime(100)
    session.update(["lobby", 2.5, 2, 0, 0, 0, 0, "blue"])
    expect(publish).toHaveBeenCalledTimes(1)
    expect(publish.mock.lastCall[1].destinationIdentities).toHaveLength(15)
  })

  it("dual-decodes v2 JSON across all 9 scenes and rejects invalid/bot/spoofed senders", () => {
    const data = [5, "lobby", ...pose]
    receiveV2(data, { ...peer })
    receiveV2(data, peer, "chat")
    receiveV2([1, "lobby", 999, ...pose.slice(1)])
    receiveV2([1, "lobby", ...pose, "spoof"])
    receiveV2([2, "lobby", "a".repeat(256)])
    receiveV2([3, "unknown", ...pose])
    const bot = { identity: "ext-agent-1-2-abc" }
    room.remoteParticipants.set(bot.identity, bot)
    receiveV2(data, bot)
    receiveV3({ type: "pose", seq: 1, scene: "lobby", x: 1, z: 2 }, bot)
    expect(render).not.toHaveBeenCalled()

    // Accepts valid v2 pose in lobby AND in newly registered scenes like catSpeakRoom
    receiveV2(data)
    receiveV2([4, "leave"]) // out-of-order seq=4 dropped
    expect(render).toHaveBeenCalledExactlyOnceWith(peer, pose)
    receiveV2([6, "catSpeakRoom", ...pose])
    expect(render).toHaveBeenLastCalledWith(peer, null)
    // Switching local user to catSpeakRoom immediately renders cached peer
    session.update(["catSpeakRoom", ...pose])
    expect(render).toHaveBeenLastCalledWith(peer, pose)
  })

  it("keeps pose, hands, and request sequences independent and handles Uint16 wraparound", () => {
    // Lossy pose seq=10 arrives BEFORE reliable request seq=9 and hands seq=8
    receiveV3({ type: "pose", seq: 10, scene: "lobby", x: 1, z: 2 }, peer)
    publish.mockClear()

    receiveV3({ type: "request", seq: 9 }, peer)
    expect(publish).toHaveBeenCalledTimes(1)
    expect(publish.mock.lastCall[1].destinationIdentities).toEqual(["student"])

    // Duplicate/older request dropped, rate limit also enforced
    receiveV3({ type: "request", seq: 9 }, peer)
    expect(publish).toHaveBeenCalledTimes(1)

    // Hand raise with seq=8 (lower than pose seq=10) still triggers once!
    receiveV3({ type: "hands", seq: 8, scene: "lobby" }, peer)
    receiveV3({ type: "hands", seq: 8, scene: "lobby" }, peer)
    expect(onGesture).toHaveBeenCalledExactlyOnceWith(peer)

    // Uint16 wraparound on a fresh peer (prev=0 accepts 65535 -> 1 -> 2; stale 65535 after 1 dropped)
    const wrapPeer = { identity: "wrap-peer" }
    room.remoteParticipants.set(wrapPeer.identity, wrapPeer)
    render.mockClear()
    receiveV3({ type: "pose", seq: 65535, scene: "lobby", x: 3, z: 4 }, wrapPeer)
    expect(render).toHaveBeenCalledTimes(1)
    receiveV3({ type: "pose", seq: 1, scene: "lobby", x: 4, z: 5 }, wrapPeer)
    expect(render).toHaveBeenCalledTimes(2)
    receiveV3({ type: "pose", seq: 65535, scene: "lobby", x: 9, z: 9 }, wrapPeer)
    expect(render).toHaveBeenCalledTimes(2)
    receiveV3({ type: "pose", seq: 2, scene: "lobby", x: 5, z: 6 }, wrapPeer)
    expect(render).toHaveBeenCalledTimes(3)
  })

  it("prevents Uint16 half-space lockout on gestureSeq and requestSeq after >32,768 poses and multiple wraps", () => {
    const longPeer = { identity: "long-session-peer" }
    room.remoteParticipants.set(longPeer.identity, longPeer)
    onGesture.mockClear()
    publish.mockClear()

    // Initial request (seq=1), pose (seq=2), hands (seq=3)
    receiveV3({ type: "request", seq: 1 }, longPeer)
    receiveV3({ type: "pose", seq: 2, scene: "lobby", x: 1, z: 2 }, longPeer)
    receiveV3({ type: "hands", seq: 3, scene: "lobby" }, longPeer)
    expect(onGesture).toHaveBeenCalledTimes(1)
    expect(publish).toHaveBeenCalledTimes(1)

    // Advance poses >32,768 packets ahead without any hands or request packets
    receiveV3({ type: "pose", seq: 20000, scene: "lobby", x: 2, z: 2 }, longPeer)
    receiveV3({ type: "pose", seq: 32770, scene: "lobby", x: 3, z: 2 }, longPeer)
    vi.advanceTimersByTime(1100)
    publish.mockClear()

    // Both hands (seq=32771) and request (seq=32772) must still be accepted
    receiveV3({ type: "hands", seq: 32771, scene: "lobby" }, longPeer)
    receiveV3({ type: "request", seq: 32772 }, longPeer)
    expect(onGesture).toHaveBeenCalledTimes(2)
    expect(publish).toHaveBeenCalledTimes(1)
    expect(publish.mock.lastCall[1].destinationIdentities).toEqual(["long-session-peer"])

    // Advance across full 16-bit wraparound (>80,000 packets later) and verify hands/request + leave suppression still work
    for (const seq of [52000, 65535, 18000, 38000, 58000, 8000]) {
      receiveV3({ type: "pose", seq, scene: "lobby", x: 4, z: 2 }, longPeer)
    }
    vi.advanceTimersByTime(1100)
    publish.mockClear()

    // Recent out-of-order hands (seq=7995 < pose 8000) still accepted via trailing watermark
    receiveV3({ type: "hands", seq: 7995, scene: "lobby" }, longPeer)
    expect(onGesture).toHaveBeenCalledTimes(3)

    receiveV3({ type: "request", seq: 8001 }, longPeer)
    expect(publish).toHaveBeenCalledTimes(1)

    // Leave at seq=8005 suppresses late hands at seq=8004
    receiveV3({ type: "leave", seq: 8005 }, longPeer)
    receiveV3({ type: "hands", seq: 8004, scene: "lobby" }, longPeer)
    expect(onGesture).toHaveBeenCalledTimes(3)
  })

  it("delivers reliable hand raise only to same-scene peers and ignores gestures after leave", () => {
    receiveV3({ type: "pose", seq: 1, scene: "lobby", x: 1, z: 2 }, peer)
    publish.mockClear()

    session.gesture()
    expect(publish).toHaveBeenCalledTimes(1)
    const { packet, options } = lastPublishedDecoded()
    expect(options).toMatchObject({ reliable: true, topic: poseTopicV3, destinationIdentities: ["student"] })
    expect(packet).toMatchObject({ type: "hands", scene: "lobby" })

    receiveV3({ type: "pose", seq: 3, scene: "lobby", x: 1, z: 2 }, peer)
    receiveV3({ type: "hands", seq: 2, scene: "lobby" }, peer)
    receiveV3({ type: "hands", seq: 2, scene: "lobby" }, peer)
    receiveV3({ type: "hands", seq: 4, scene: "studio" }, peer)
    receiveV3({ type: "leave", seq: 7 }, peer)
    receiveV3({ type: "hands", seq: 6, scene: "lobby" }, peer)
    expect(onGesture).toHaveBeenCalledExactlyOnceWith(peer)
  })

  it("enforces per-peer (24 pkt/s) and global (240 pkt/s) incoming rate limits without spammer starvation", () => {
    // 1. Single peer spammer capped at 24 pkt/s
    for (let seq = 1; seq <= 30; seq++) {
      receiveV3({ type: "pose", seq, scene: "lobby", x: seq * 0.1, z: 2 }, peer)
    }
    expect(render).toHaveBeenCalledTimes(24)

    // Next second resets quota
    vi.advanceTimersByTime(1000)
    render.mockClear()

    // 2. 15 peers each sending 20 pkt/s (= 300 total) capped at GLOBAL_MAX_PACKETS_PER_SEC (240)
    const crowd = []
    for (let i = 0; i < 15; i++) {
      const p = { identity: `crowd-${i}` }
      crowd.push(p)
      room.remoteParticipants.set(p.identity, p)
    }
    for (let seq = 1; seq <= 20; seq++) {
      for (const p of crowd) {
        receiveV3({ type: "pose", seq, scene: "lobby", x: 1, z: 2 }, p)
      }
    }
    expect(render).toHaveBeenCalledTimes(GLOBAL_MAX_PACKETS_PER_SEC)

    // Window resets after 1000ms
    vi.advanceTimersByTime(1000)
    render.mockClear()
    receiveV3({ type: "pose", seq: 21, scene: "lobby", x: 1, z: 2 }, crowd[0])
    expect(render).toHaveBeenCalledTimes(1)
  })

  it("replies to request with random jitter when enabled", () => {
    session.dispose()
    publish.mockClear()
    vi.spyOn(Math, "random").mockReturnValue(0.5)
    session = connectPresence(room, render, status, onGesture, onEmote, undefined, { jitterMs: 350 })
    session.update(["lobby", ...pose])
    publish.mockClear()

    receiveV3({ type: "request", seq: 1 }, peer)
    expect(publish).not.toHaveBeenCalled()

    vi.advanceTimersByTime(174)
    expect(publish).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)
    expect(publish).toHaveBeenCalledTimes(1)
    expect(publish.mock.lastCall[1]).toMatchObject({
      reliable: true,
      topic: poseTopicV3,
      destinationIdentities: ["student"],
    })
  })

  it("uses 20s lossy keepalive, 45s stale timeout, and keeps hidden away peers grounded until disconnect", () => {
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false)
    receiveV3({ type: "pose", seq: 1, scene: "lobby", x: 1, z: 2 }, peer)
    publish.mockClear()

    // 15s: no keepalive yet and peer still alive
    vi.advanceTimersByTime(15_000)
    expect(publish).not.toHaveBeenCalled()
    expect(session.getPeerPose("student")).not.toBeNull()

    // 20s: 1 LOSSY keepalive sent to same-scene peer
    vi.advanceTimersByTime(5_000)
    expect(publish).toHaveBeenCalledTimes(1)
    expect(publish.mock.lastCall[1]).toMatchObject({
      reliable: false,
      topic: poseTopicV3,
      destinationIdentities: ["student"],
    })

    // 45s: still alive; 50s (>45s): expired!
    vi.advanceTimersByTime(25_000)
    expect(session.getPeerPose("student")).not.toBeNull()
    vi.advanceTimersByTime(5_000)
    expect(session.getPeerPose("student")).toBeNull()
    expect(render).toHaveBeenLastCalledWith(peer, null)

    // Hidden local user sends away=true snapshot to same-scene peer, and away remote peer does not expire
    receiveV3({ type: "pose", seq: 2, scene: "lobby", x: 1, z: 2, away: true }, peer)
    session.update(["lobby", 1, 2, 0, 0.45, 0, 0, "blue"])
    hidden.mockReturnValue(true)
    document.dispatchEvent(new Event("visibilitychange"))
    const { packet, options } = lastPublishedDecoded()
    expect(options).toMatchObject({ reliable: true, destinationIdentities: ["student"] })
    expect(packet).toMatchObject({ type: "pose", scene: "lobby", height: 0, away: true })

    // Away remote peer survives >65s
    render.mockClear()
    vi.advanceTimersByTime(65_000)
    expect(render).not.toHaveBeenCalled()
    expect(session.getPeerPose("student")?.away).toBe(true)

    events.get(RoomEvent.ParticipantDisconnected)(peer)
    expect(render).toHaveBeenLastCalledWith(peer, null)
    expect(session.getPeerPose("student")).toBeNull()
  })

  it("supports setSuspended(flag) and resync() cleanly", () => {
    receiveV3({ type: "pose", seq: 1, scene: "lobby", x: 1, z: 2 }, peer)
    publish.mockClear()

    // Suspending pauses movement, keepalive, and request replies
    session.setSuspended(true)
    vi.advanceTimersByTime(200)
    session.update(["lobby", 5, 6, 0, 0, 0, 0, "blue"])
    receiveV3({ type: "request", seq: 2 }, peer)
    vi.advanceTimersByTime(20_000)
    expect(publish).not.toHaveBeenCalled()

    // Resuming re-announces once (request + pose)
    session.setSuspended(false)
    expect(publish).toHaveBeenCalledTimes(2)

    // resync() re-renders cached same-scene peers and re-announces
    render.mockClear()
    publish.mockClear()
    session.resync()
    expect(render).toHaveBeenCalledWith(peer, [1, 2, 0, 0, 0, 0, "blue"])
    expect(publish).toHaveBeenCalledTimes(2)
  })

  it("exposes read-only Spatial Audio API (getPeerPose, getAllPeerPoses, getSameSceneCount, onPeerChange)", () => {
    const eventsSeen = []
    const unsub = session.onPeerChange(ev => eventsSeen.push(ev))

    expect(session.getSameSceneCount()).toBe(0)
    expect(session.getPeerPose("student")).toBeNull()
    expect(session.getAllPeerPoses().size).toBe(0)

    receiveV3({ type: "pose", seq: 1, scene: "lobby", x: 3.5, z: -4.25, yaw: 0.5, height: 0.2 }, peer)
    expect(session.getSameSceneCount()).toBe(1)
    expect(session.getPeerPose("student")).toMatchObject({
      identity: "student",
      scene: "lobby",
      x: 3.5,
      z: -4.25,
      yaw: 0.5,
      height: 0.2,
      away: false,
    })
    expect(session.getAllPeerPoses().get("student")).toMatchObject({ x: 3.5, z: -4.25 })
    expect(eventsSeen.at(-1)).toMatchObject({ type: "join", identity: "student", sameSceneCount: 1 })

    // Update within same scene
    receiveV3({ type: "pose", seq: 2, scene: "lobby", x: 4, z: -4.25 }, peer)
    expect(eventsSeen.at(-1)).toMatchObject({ type: "update", identity: "student", sameSceneCount: 1 })

    // Peer changes scene
    receiveV3({ type: "pose", seq: 3, scene: "classroom", x: 0, z: 0 }, peer)
    expect(session.getSameSceneCount()).toBe(0)
    expect(eventsSeen.at(-1)).toMatchObject({ type: "scene-change", identity: "student", sameSceneCount: 0 })

    // Peer leaves
    receiveV3({ type: "leave", seq: 4 }, peer)
    expect(eventsSeen.at(-1)).toMatchObject({ type: "leave", identity: "student", sameSceneCount: 0 })

    // Unsubscribe stops notifications
    const countBefore = eventsSeen.length
    unsub()
    receiveV3({ type: "pose", seq: 5, scene: "lobby", x: 1, z: 1 }, peer)
    expect(eventsSeen).toHaveLength(countBefore)
  })

  it("handles reconnect, clean disposal (zero dangling timers), and missing data grants", () => {
    receiveV3({ type: "pose", seq: 1, scene: "lobby", x: 1, z: 2 }, peer)
    events.get(RoomEvent.Reconnecting)()
    expect(status).toHaveBeenCalledWith(false)
    expect(render).toHaveBeenLastCalledWith(peer, null)

    events.get(RoomEvent.Reconnected)()
    receiveV3({ type: "pose", seq: 1, scene: "lobby", x: 1, z: 2 }, peer)
    expect(render).toHaveBeenLastCalledWith(peer, [1, 2, 0, 0, 0, 0, "blue"])

    // Missing publish permission reports local-only status without calling publishData
    publish.mockClear()
    status.mockClear()
    room.localParticipant.permissions = { canPublishData: false }
    vi.advanceTimersByTime(20_000)
    expect(status).toHaveBeenCalledWith(false)
    expect(publish).not.toHaveBeenCalled()

    session.dispose()
    expect(events.size).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
  })
})

it("targets a single lossy event to active peers in the same registered scene", () => {
  session.update(["communityRoom", ...pose])
  publish.mockClear()
  session.emote(0)
  expect(publish).not.toHaveBeenCalled()
  vi.advanceTimersByTime(2500)
  for (const [identity, scene, flags] of [["other", "studio", []], ["idle", "communityRoom", ["away"]]]) {
    const other = { identity }
    room.remoteParticipants.set(identity, other)
    receiveV2([1, scene, ...pose, ...flags], other)
  }
  receiveV2([1, "communityRoom", ...pose])
  session.emote(-1)
  session.emote(5)
  session.emote(2)
  expect(publish).toHaveBeenCalledTimes(1)
  const [bytes, options] = publish.mock.lastCall
  expect(options).toEqual({ reliable: false, topic: poseTopic, destinationIdentities: ["student"] })
  expect(JSON.parse(new TextDecoder().decode(bytes))).toEqual([5, "communityRoom", "emote", 5])
})

it("filters invalid, replayed, rapid and cross-scene emotes independently of motion", () => {
  receiveV2([1, "lobby", "emote", 1])
  receiveV2([2, "lobby", ...pose])
  receiveV2([3, "lobby", "emote", 6])
  receiveV2([4, "lobby", "emote", "1"])
  receiveV2([5, "studio", "emote", 1])
  receiveV2([7, "lobby", ...pose])
  receiveV2([6, "lobby", "emote", 0])
  receiveV2([8, "lobby", "emote", 1])
  vi.advanceTimersByTime(2500)
  receiveV2([8, "lobby", "emote", 1])
  receiveV2([9, "studio", ...pose])
  receiveV2([10, "lobby", "emote", 2])
  expect(onEmote).toHaveBeenCalledExactlyOnceWith(peer, 0)
})

it("reports concurrent players across all 3D rooms with inRoom, scene, away, avatar and accountId", () => {
  const onPlayers = vi.fn()
  const roomSession = connectPresence(room, render, status, onGesture, onEmote, onPlayers)
  try {
    roomSession.update(["coursesRoom", ...pose])
    expect(onPlayers.mock.lastCall[0]).toEqual([
      { id: "local-user", name: "local-user", scene: "coursesRoom", inRoom: true, avatar: "blue", accountId: 0, mine: true, away: false },
    ])
    const alex = { identity: "user_42", name: "Alex" }
    const other = { identity: "99", name: "Other Room" }
    room.remoteParticipants.set(alex.identity, alex)
    room.remoteParticipants.set(other.identity, other)
    receiveV2([1, "coursesRoom", 1, 2, 0, 0, 0, 0, "pink", "away"], alex)
    receiveV2([1, "lobby", ...pose], other)
    expect(onPlayers.mock.lastCall[0]).toEqual([
      { id: "local-user", name: "local-user", scene: "coursesRoom", inRoom: true, avatar: "blue", accountId: 0, mine: true, away: false },
      { id: "user_42", name: "Alex", scene: "coursesRoom", inRoom: true, avatar: "pink", accountId: 42, mine: false, away: true },
      { id: "99", name: "Other Room", scene: "lobby", inRoom: false, avatar: "blue", accountId: 99, mine: false, away: false },
    ])
    roomSession.update(["lobby", ...pose])
    expect(onPlayers.mock.lastCall[0]).toEqual([
      { id: "local-user", name: "local-user", scene: "lobby", inRoom: true, avatar: "blue", accountId: 0, mine: true, away: false },
      { id: "99", name: "Other Room", scene: "lobby", inRoom: true, avatar: "blue", accountId: 99, mine: false, away: false },
      { id: "user_42", name: "Alex", scene: "coursesRoom", inRoom: false, avatar: "pink", accountId: 42, mine: false, away: true },
    ])
    events.get(RoomEvent.ParticipantDisconnected)(other)
    expect(onPlayers.mock.lastCall[0]).toEqual([
      { id: "local-user", name: "local-user", scene: "lobby", inRoom: true, avatar: "blue", accountId: 0, mine: true, away: false },
      { id: "user_42", name: "Alex", scene: "coursesRoom", inRoom: false, avatar: "pink", accountId: 42, mine: false, away: true },
    ])
    events.get(RoomEvent.Reconnecting)()
    expect(onPlayers.mock.lastCall[0]).toEqual([])
  } finally {
    roomSession.dispose()
  }
})
