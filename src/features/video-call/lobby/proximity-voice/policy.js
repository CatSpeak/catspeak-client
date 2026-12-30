import { isValidScene } from "../registry"
import {
  FULL_VOLUME_DISTANCE,
  POSE_STALE_MS,
  SILENCE_DISTANCE,
} from "./constants"

const encoder = new TextEncoder()
const decoder = new TextDecoder("utf-8", { fatal: true })

export function normalizeLocation(input) {
  if (!input || input.mode !== "3d") {
    return { mode: "2d", scene: null }
  }
  const scene = isValidScene(input.scene) ? input.scene : null
  return { mode: "3d", scene }
}

export function distanceBetween(a, b) {
  if (!a || !b) return Infinity
  const dx = a.x - b.x
  const dz = a.z - b.z
  if (!Number.isFinite(dx) || !Number.isFinite(dz)) return Infinity
  return Math.hypot(dx, dz)
}

export function computeGain(
  distance,
  fullDistance = FULL_VOLUME_DISTANCE,
  silenceDistance = SILENCE_DISTANCE,
) {
  if (!Number.isFinite(distance) || distance >= silenceDistance) return 0
  if (distance <= fullDistance) return 1
  return (silenceDistance - distance) / (silenceDistance - fullDistance)
}

/**
 * Returns stereo pan in [-1, 1] relative to the listener's yaw.
 * Follows the lobby's XZ plane convention where forward is (-sin(yaw), -cos(yaw))
 * and right is (cos(yaw), -sin(yaw)).
 */
export function computePan(listener, speaker) {
  if (!listener || !speaker) return 0
  const dx = speaker.x - listener.x
  const dz = speaker.z - listener.z
  const dist = Math.hypot(dx, dz)
  if (!Number.isFinite(dist) || dist < 1e-4) return 0
  const yaw = Number.isFinite(listener.yaw) ? listener.yaw : 0
  const rightX = Math.cos(yaw)
  const rightZ = -Math.sin(yaw)
  const pan = (dx * rightX + dz * rightZ) / dist
  return Math.max(-1, Math.min(1, pan))
}

export function isPoseFresh(pose, now, staleMs = POSE_STALE_MS) {
  if (!pose || pose.away) return false
  if (!Number.isFinite(pose.x) || !Number.isFinite(pose.z)) return false
  if (!Number.isFinite(pose.seen)) return false
  return now - pose.seen <= staleMs
}

export function isMicrophonePublication(publication) {
  if (!publication) return false
  const source = publication.source
  if (source != null) {
    return source === "microphone"
  }
  return publication.kind === "audio"
}

export function evaluatePeerAudio({
  localLocation,
  localPose,
  peerLocation,
  peerPose,
  now = performance.now(),
  staleMs = POSE_STALE_MS,
}) {
  const localLoc = normalizeLocation(localLocation)
  const peerLoc = peerLocation ? normalizeLocation(peerLocation) : null

  if (localLoc.mode === "2d") {
    if (!peerLoc || peerLoc.mode === "2d") {
      return { subscribe: true, gain: 1, pan: 0, reason: "2d" }
    }
    return { subscribe: false, gain: 0, pan: 0, reason: "mode-mismatch" }
  }

  // Local user is in 3D mode.
  if (!peerLoc || peerLoc.mode !== "3d") {
    return { subscribe: false, gain: 0, pan: 0, reason: "mode-mismatch" }
  }

  if (!localLoc.scene || !peerLoc.scene || localLoc.scene !== peerLoc.scene) {
    return { subscribe: false, gain: 0, pan: 0, reason: "scene-mismatch" }
  }

  if (!isPoseFresh(localPose, now, staleMs) || !isPoseFresh(peerPose, now, staleMs)) {
    return { subscribe: false, gain: 0, pan: 0, reason: "stale-pose" }
  }

  const distance = distanceBetween(localPose, peerPose)
  if (distance >= SILENCE_DISTANCE) {
    return { subscribe: false, gain: 0, pan: 0, reason: "out-of-range", distance }
  }

  return {
    subscribe: true,
    gain: computeGain(distance),
    pan: computePan(localPose, peerPose),
    reason: "proximity",
    distance,
  }
}

export function encodeLocationPacket(seq, location) {
  if (!Number.isSafeInteger(seq) || seq < 1) return null
  const normalized = normalizeLocation(location)
  if (normalized.mode === "3d" && !normalized.scene) {
    return encoder.encode(JSON.stringify([seq, "3d", null]))
  }
  if (normalized.mode === "2d") {
    return encoder.encode(JSON.stringify([seq, "2d", null]))
  }
  return encoder.encode(JSON.stringify([seq, "3d", normalized.scene]))
}

export function encodeLocationRequest(seq) {
  if (!Number.isSafeInteger(seq) || seq < 1) return null
  return encoder.encode(JSON.stringify([seq, "request"]))
}

export function decodeLocationPacket(bytes) {
  try {
    const packet = JSON.parse(decoder.decode(bytes))
    if (!Array.isArray(packet)) return null
    const [seq, mode, scene] = packet
    if (!Number.isSafeInteger(seq) || seq < 1) return null
    if (packet.length === 2 && mode === "request") {
      return { seq, type: "request" }
    }
    if (packet.length !== 3) return null
    if (mode === "2d") {
      if (scene !== null) return null
      return { seq, type: "location", mode: "2d", scene: null }
    }
    if (mode === "3d") {
      if (scene !== null && !isValidScene(scene)) return null
      return { seq, type: "location", mode: "3d", scene }
    }
    return null
  } catch {
    return null
  }
}
