import { useEffect, useState } from "react"
import { useMaybeRoomContext } from "@livekit/components-react"
import { RoomEvent } from "livekit-client"
import { normalizeConnectionQuality } from "@/features/video-call/utils/callPolicy"

const KNOWN_QUALITIES = new Set([
  "excellent",
  "good",
  "poor",
  "lost",
  "unknown",
])

const toQualityLabel = (raw) => {
  const normalized = normalizeConnectionQuality(raw)
  return KNOWN_QUALITIES.has(normalized) ? normalized : "unknown"
}

const snapshotRoomQualities = (room) => {
  const map = {}
  if (!room) return map

  const local = room.localParticipant
  if (local?.identity) {
    map[local.identity] = toQualityLabel(local.connectionQuality)
  }

  room.remoteParticipants?.forEach?.((participant) => {
    if (participant?.identity) {
      map[participant.identity] = toQualityLabel(participant.connectionQuality)
    }
  })

  return map
}

const mapsEqual = (a, b) => {
  const keysA = Object.keys(a)
  const keysB = Object.keys(b)
  if (keysA.length !== keysB.length) return false
  for (const key of keysA) {
    if (a[key] !== b[key]) return false
  }
  return true
}

/**
 * Tracks per-participant LiveKit ConnectionQuality purely from RoomEvent
 * updates without making any backend requests.
 */
export const useParticipantConnectionQualities = (roomOverride) => {
  const contextRoom = useMaybeRoomContext()
  const room = roomOverride ?? contextRoom

  const [qualities, setQualities] = useState(() => snapshotRoomQualities(room))
  const [prevRoom, setPrevRoom] = useState(room)

  if (room !== prevRoom) {
    setPrevRoom(room)
    setQualities(snapshotRoomQualities(room))
  }

  useEffect(() => {
    if (!room) return undefined

    const syncAll = () => {
      const next = snapshotRoomQualities(room)
      setQualities((prev) => (mapsEqual(prev, next) ? prev : next))
    }

    const handleQualityChanged = (quality, participant) => {
      const identity = participant?.identity
      if (!identity) {
        syncAll()
        return
      }
      const nextLabel = toQualityLabel(quality)
      setQualities((prev) =>
        prev[identity] === nextLabel ? prev : { ...prev, [identity]: nextLabel },
      )
    }

    room.on?.(RoomEvent.ConnectionQualityChanged, handleQualityChanged)
    room.on?.(RoomEvent.ParticipantConnected, syncAll)
    room.on?.(RoomEvent.ParticipantDisconnected, syncAll)
    room.on?.(RoomEvent.Connected, syncAll)
    room.on?.(RoomEvent.Reconnected, syncAll)

    return () => {
      room.off?.(RoomEvent.ConnectionQualityChanged, handleQualityChanged)
      room.off?.(RoomEvent.ParticipantConnected, syncAll)
      room.off?.(RoomEvent.ParticipantDisconnected, syncAll)
      room.off?.(RoomEvent.Connected, syncAll)
      room.off?.(RoomEvent.Reconnected, syncAll)
    }
  }, [room])

  return qualities
}
