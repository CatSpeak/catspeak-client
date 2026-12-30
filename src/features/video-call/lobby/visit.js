import { useCallback, useState } from "react"
import { getProximityVoiceManager } from "./proximity-voice/manager"

// A call can outlive the meeting route. Keep the room reference and local camera data for its lifetime.
const activeVisits = new WeakMap()

export function createVisit(room) {
  const poses = {}
  if (room?.remoteParticipants?.size) {
    const identities = [room.localParticipant.identity, ...room.remoteParticipants.keys()].sort()
    const index = identities.indexOf(room.localParticipant.identity)
    const side = index % 2 ? 1 : -1
    poses.lobby = { x: side * .85, z: 4.65 + .8 * Math.floor(index / 2), yaw: side * Math.PI / 2, pitch: -.12 }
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
