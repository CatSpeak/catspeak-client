import { useEffect, useState } from "react"
import { useMaybeRoomContext } from "@livekit/components-react"
import { ParticipantEvent, RoomEvent } from "livekit-client"
import { normalizeConnectionQuality } from "@/features/video-call/utils/callPolicy"

const KNOWN_QUALITIES = new Set(["excellent", "good", "poor", "lost"])

const toKnownQuality = (raw) => {
  const normalized = normalizeConnectionQuality(raw)
  return KNOWN_QUALITIES.has(normalized) ? normalized : null
}

const snapshotRoomQualities = (room) => {
  const map = {}
  if (!room) return map

  const local = room.localParticipant
  if (local?.identity) {
    const q = toKnownQuality(local.connectionQuality)
    if (q) map[local.identity] = q
  }

  room.remoteParticipants?.forEach?.((participant) => {
    if (participant?.identity) {
      const q = toKnownQuality(participant.connectionQuality)
      if (q) map[participant.identity] = q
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
 * Tracks per-participant LiveKit ConnectionQuality from RoomEvent and direct
 * ParticipantEvent listeners without making any backend requests.
 * Unknown/uninitialized qualities are omitted so they never shadow live updates.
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

    const participantListeners = new Map()

    const handleQualityUpdate = (quality, participant) => {
      const identity = participant?.identity
      if (!identity) return
      const nextKnown = toKnownQuality(quality ?? participant.connectionQuality)
      setQualities((prev) => {
        if (!nextKnown) {
          if (!(identity in prev)) return prev
          const next = { ...prev }
          delete next[identity]
          return next
        }
        return prev[identity] === nextKnown
          ? prev
          : { ...prev, [identity]: nextKnown }
      })
    }

    const bindParticipant = (participant) => {
      if (
        !participant ||
        typeof participant.on !== "function" ||
        participantListeners.has(participant)
      ) {
        return
      }
      const onQualityChanged = (quality) =>
        handleQualityUpdate(quality, participant)
      participant.on(ParticipantEvent.ConnectionQualityChanged, onQualityChanged)
      participantListeners.set(participant, onQualityChanged)
    }

    const unbindParticipant = (participant) => {
      const handler = participantListeners.get(participant)
      if (handler && typeof participant?.off === "function") {
        participant.off(ParticipantEvent.ConnectionQualityChanged, handler)
      }
      participantListeners.delete(participant)
    }

    const syncAll = () => {
      const activeParticipants = new Set()
      if (room.localParticipant) {
        activeParticipants.add(room.localParticipant)
        bindParticipant(room.localParticipant)
      }
      room.remoteParticipants?.forEach?.((participant) => {
        if (participant) {
          activeParticipants.add(participant)
          bindParticipant(participant)
        }
      })

      for (const bound of Array.from(participantListeners.keys())) {
        if (!activeParticipants.has(bound)) {
          unbindParticipant(bound)
        }
      }

      const next = snapshotRoomQualities(room)
      setQualities((prev) => (mapsEqual(prev, next) ? prev : next))
    }

    const handleRoomQualityChanged = (quality, participant) => {
      if (!participant?.identity) {
        syncAll()
        return
      }
      bindParticipant(participant)
      handleQualityUpdate(quality, participant)
    }

    const handleParticipantDisconnected = (participant) => {
      unbindParticipant(participant)
      syncAll()
    }

    // Immediate snapshot + participant listener attachment on mount.
    syncAll()

    const syncEvents = [
      RoomEvent.Connected,
      RoomEvent.Reconnected,
      RoomEvent.SignalConnected,
      RoomEvent.ConnectionStateChanged,
      RoomEvent.ParticipantConnected,
      RoomEvent.TrackSubscribed,
      RoomEvent.TrackPublished,
      RoomEvent.RoomMoved,
    ]

    room.on?.(RoomEvent.ConnectionQualityChanged, handleRoomQualityChanged)
    room.on?.(
      RoomEvent.ParticipantDisconnected,
      handleParticipantDisconnected,
    )
    syncEvents.forEach((evt) => room.on?.(evt, syncAll))

    return () => {
      room.off?.(RoomEvent.ConnectionQualityChanged, handleRoomQualityChanged)
      room.off?.(
        RoomEvent.ParticipantDisconnected,
        handleParticipantDisconnected,
      )
      syncEvents.forEach((evt) => room.off?.(evt, syncAll))
      for (const participant of Array.from(participantListeners.keys())) {
        unbindParticipant(participant)
      }
    }
  }, [room])

  return qualities
}

/**
 * Narrow per-participant hook subscribing directly to ParticipantEvent updates
 * so tiles and list rows update live even without a quality prop or when an
 * earlier snapshot reported "unknown".
 */
export const useParticipantConnectionQuality = (participant, propQuality) => {
  const [liveQuality, setLiveQuality] = useState(() =>
    toKnownQuality(participant?.connectionQuality),
  )
  const [prevParticipant, setPrevParticipant] = useState(participant)

  if (participant !== prevParticipant) {
    setPrevParticipant(participant)
    setLiveQuality(toKnownQuality(participant?.connectionQuality))
  }

  useEffect(() => {
    if (!participant || typeof participant.on !== "function") {
      return undefined
    }

    const syncFromParticipant = (quality) => {
      setLiveQuality(toKnownQuality(quality ?? participant.connectionQuality))
    }

    const handleQualityChanged = (quality) => {
      syncFromParticipant(quality)
    }

    const handleTrackSync = () => {
      syncFromParticipant()
    }

    syncFromParticipant()

    participant.on(
      ParticipantEvent.ConnectionQualityChanged,
      handleQualityChanged,
    )
    participant.on(ParticipantEvent.TrackSubscribed, handleTrackSync)
    participant.on(ParticipantEvent.TrackPublished, handleTrackSync)

    return () => {
      participant.off?.(
        ParticipantEvent.ConnectionQualityChanged,
        handleQualityChanged,
      )
      participant.off?.(ParticipantEvent.TrackSubscribed, handleTrackSync)
      participant.off?.(ParticipantEvent.TrackPublished, handleTrackSync)
    }
  }, [participant])

  const knownProp = toKnownQuality(propQuality)
  if (knownProp) return knownProp

  if (liveQuality) return liveQuality

  const direct = toKnownQuality(participant?.connectionQuality)
  if (direct) return direct

  return normalizeConnectionQuality(propQuality) || "unknown"
}
