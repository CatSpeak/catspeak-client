import { useCallback, useState } from "react"
import { isHumanParticipant } from "../utils/participantIdentity"
import { getProximityVoiceManager } from "./proximity-voice/manager"

// A call can outlive the meeting route. Keep the room reference and local camera data for its lifetime.
const activeVisits = new WeakMap()

// Concentric spawn rings inside the valid circular lobby floor:
// - inner radius >= 4.2m clears the center table (2.71m) and all 12 surrounding stools (3.71m)
// - outer radius <= 8.2m stays inside clearRadius for both 5-room (8.88m) and 6-room (11.39m) lobbies
// Total primary capacity: 14 + 18 + 22 + 24 + 28 = 106 unique non-overlapping spawn slots.
const SPAWN_RINGS = [
  { radius: 4.2, slots: 14 },
  { radius: 5.2, slots: 18 },
  { radius: 6.2, slots: 22 },
  { radius: 7.2, slots: 24 },
  { radius: 8.2, slots: 28 },
]

export function lobbySpawnForIndex(index) {
  let remaining = Math.max(0, Math.floor(index))
  for (let ringIdx = 0; ringIdx < SPAWN_RINGS.length; ringIdx++) {
    const { radius, slots } = SPAWN_RINGS[ringIdx]
    if (remaining < slots) {
      const stagger = ringIdx % 2 ? Math.PI / slots : 0
      const angle = (remaining * 2 * Math.PI) / slots + stagger
      const x = Number((radius * Math.sin(angle)).toFixed(3))
      const z = Number((radius * Math.cos(angle)).toFixed(3))
      const yaw = Number(Math.atan2(x, z).toFixed(4))
      return { x, z, yaw, pitch: -.055 }
    }
    remaining -= slots
  }
  // Overflow (>106 players): wrap smoothly onto secondary staggered sub-rings still within [3.95m, 8.2m].
  const ringIdx = remaining % SPAWN_RINGS.length
  const { radius, slots } = SPAWN_RINGS[ringIdx]
  const lap = Math.floor(remaining / SPAWN_RINGS.length)
  const angle = ((lap % slots) * 2 * Math.PI) / slots + Math.PI / (slots * 2)
  const subRadius = radius - .25
  const x = Number((subRadius * Math.sin(angle)).toFixed(3))
  const z = Number((subRadius * Math.cos(angle)).toFixed(3))
  const yaw = Number(Math.atan2(x, z).toFixed(4))
  return { x, z, yaw, pitch: -.055 }
}

export function createVisit(room) {
  const poses = {}
  if (room?.remoteParticipants?.size && room.localParticipant?.identity != null) {
    const remoteHumanIds = []
    for (const [identity, participant] of room.remoteParticipants.entries()) {
      const candidate = participant && participant.identity == null
        ? { ...participant, identity }
        : participant
      if (isHumanParticipant(candidate)) {
        remoteHumanIds.push(identity)
      }
    }
    if (remoteHumanIds.length > 0) {
      const localId = room.localParticipant.identity
      const identities = [localId, ...remoteHumanIds].sort()
      const index = identities.indexOf(localId)
      poses.lobby = lobbySpawnForIndex(index)
    }
  }
  return { room, scene: "lobby", poses }
}

export function useLoungeVisit(room) {
  const [visit, setVisit] = useState(() => activeVisits.get(room))
  const toggle = useCallback(() => {
    const next = visit && visit.room === room ? undefined : createVisit(room)
    if (room) {
      if (next) activeVisits.set(room, next)
      else activeVisits.delete(room)
      getProximityVoiceManager(room)?.setLocalLocation(
        next ? { mode: "3d", scene: next.scene } : { mode: "2d", scene: null },
      )
    }
    setVisit(next)
  }, [room, visit])
  return [visit?.room === room ? visit : undefined, toggle]
}
