import { describe, expect, it } from "vitest"
import {
  computeGain,
  computePan,
  decodeLocationPacket,
  distanceBetween,
  encodeLocationPacket,
  encodeLocationRequest,
  evaluatePeerAudio,
  isMicrophonePublication,
} from "./policy"

describe("proximity-voice policy", () => {
  it("computes XZ distance and linear gain curve (0-2m full, 2-6m fade, >=6m silent)", () => {
    expect(distanceBetween({ x: 0, z: 0 }, { x: 3, z: 4 })).toBe(5)
    expect(computeGain(0)).toBe(1)
    expect(computeGain(2)).toBe(1)
    expect(computeGain(4)).toBeCloseTo(0.5)
    expect(computeGain(6)).toBe(0)
    expect(computeGain(10)).toBe(0)
  })

  it("computes stereo pan relative to listener yaw", () => {
    expect(computePan({ x: 0, z: 0, yaw: 0 }, { x: 5, z: 0 })).toBeCloseTo(1)
    expect(computePan({ x: 0, z: 0, yaw: 0 }, { x: -5, z: 0 })).toBeCloseTo(-1)
    expect(computePan({ x: 0, z: 0, yaw: 0 }, { x: 0, z: -5 })).toBeCloseTo(0)
    expect(computePan({ x: 0, z: 0, yaw: 0 }, { x: 0, z: 0 })).toBe(0)
  })

  it("isolates 2D and 3D pairs properly", () => {
    const now = 1000
    const freshPose = { x: 0, z: 0, yaw: 0, seen: now }
    expect(
      evaluatePeerAudio({
        localLocation: { mode: "2d", scene: null },
        peerLocation: { mode: "2d", scene: null },
        now,
      }),
    ).toMatchObject({ subscribe: true, gain: 1, reason: "2d" })

    expect(
      evaluatePeerAudio({
        localLocation: { mode: "2d", scene: null },
        peerLocation: { mode: "3d", scene: "lobby" },
        now,
      }),
    ).toMatchObject({ subscribe: false, gain: 0, reason: "mode-mismatch" })

    expect(
      evaluatePeerAudio({
        localLocation: { mode: "3d", scene: "lobby" },
        localPose: freshPose,
        peerLocation: { mode: "2d", scene: null },
        peerPose: freshPose,
        now,
      }),
    ).toMatchObject({ subscribe: false, gain: 0, reason: "mode-mismatch" })
  })

  it("requires same scene, fresh poses and distance < 6m in 3D", () => {
    const now = 20000
    const base = { x: 0, z: 0, yaw: 0, seen: now }
    expect(
      evaluatePeerAudio({
        localLocation: { mode: "3d", scene: "lobby" },
        localPose: base,
        peerLocation: { mode: "3d", scene: "studio" },
        peerPose: base,
        now,
      }),
    ).toMatchObject({ subscribe: false, reason: "scene-mismatch" })

    expect(
      evaluatePeerAudio({
        localLocation: { mode: "3d", scene: "lobby" },
        localPose: base,
        peerLocation: { mode: "3d", scene: "lobby" },
        peerPose: { x: 1, z: 0, yaw: 0, seen: now - 16000 },
        now,
      }),
    ).toMatchObject({ subscribe: false, reason: "stale-pose" })

    expect(
      evaluatePeerAudio({
        localLocation: { mode: "3d", scene: "lobby" },
        localPose: base,
        peerLocation: { mode: "3d", scene: "lobby" },
        peerPose: { x: 1, z: 0, yaw: 0, seen: now, away: true },
        now,
      }),
    ).toMatchObject({ subscribe: false, reason: "stale-pose" })

    expect(
      evaluatePeerAudio({
        localLocation: { mode: "3d", scene: "lobby" },
        localPose: base,
        peerLocation: { mode: "3d", scene: "lobby" },
        peerPose: { x: 6, z: 0, yaw: 0, seen: now },
        now,
      }),
    ).toMatchObject({ subscribe: false, gain: 0, reason: "out-of-range" })

    expect(
      evaluatePeerAudio({
        localLocation: { mode: "3d", scene: "lobby" },
        localPose: base,
        peerLocation: { mode: "3d", scene: "lobby" },
        peerPose: { x: 4, z: 0, yaw: 0, seen: now },
        now,
      }),
    ).toMatchObject({ subscribe: true, gain: 0.5, pan: 1, reason: "proximity" })
  })

  it("targets only microphone publications", () => {
    expect(isMicrophonePublication({ source: "microphone", kind: "audio" })).toBe(true)
    expect(isMicrophonePublication({ source: "screen_share_audio", kind: "audio" })).toBe(false)
    expect(isMicrophonePublication({ source: "camera", kind: "video" })).toBe(false)
  })

  it("encodes and validates location packets strictly", () => {
    expect(decodeLocationPacket(encodeLocationPacket(1, { mode: "2d", scene: null }))).toEqual({
      seq: 1,
      type: "location",
      mode: "2d",
      scene: null,
    })
    expect(decodeLocationPacket(encodeLocationPacket(2, { mode: "3d", scene: "catSpeakRoom" }))).toEqual({
      seq: 2,
      type: "location",
      mode: "3d",
      scene: "catSpeakRoom",
    })
    expect(decodeLocationPacket(encodeLocationRequest(3))).toEqual({
      seq: 3,
      type: "request",
    })
    const invalidScene = new TextEncoder().encode(JSON.stringify([4, "3d", "nope"]))
    expect(decodeLocationPacket(invalidScene)).toBeNull()
    const invalid2d = new TextEncoder().encode(JSON.stringify([5, "2d", "lobby"]))
    expect(decodeLocationPacket(invalid2d)).toBeNull()
  })
})
