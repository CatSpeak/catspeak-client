import { useCallback, useRef, useSyncExternalStore } from "react"
import { useMaybeRoomContext } from "@livekit/components-react"
import { ConnectionState, RoomEvent } from "livekit-client"

const EMPTY_PARTICIPANTS = Object.freeze([])

const CONNECTION_STATE_EVENTS = [
  RoomEvent.ConnectionStateChanged,
  RoomEvent.Connected,
  RoomEvent.Reconnected,
  RoomEvent.Reconnecting,
  RoomEvent.SignalReconnecting,
  RoomEvent.SignalConnected,
  RoomEvent.Disconnected,
]

const PARTICIPANT_SYNC_EVENTS = [
  RoomEvent.ParticipantConnected,
  RoomEvent.ParticipantDisconnected,
  RoomEvent.ConnectionStateChanged,
  RoomEvent.Connected,
  RoomEvent.Reconnected,
  RoomEvent.SignalConnected,
  RoomEvent.RoomMoved,
  RoomEvent.TrackPublished,
  RoomEvent.TrackUnpublished,
  RoomEvent.TrackSubscribed,
  RoomEvent.TrackUnsubscribed,
  RoomEvent.TrackMuted,
  RoomEvent.TrackUnmuted,
  RoomEvent.TrackStreamStateChanged,
  RoomEvent.TrackSubscriptionStatusChanged,
  RoomEvent.ParticipantMetadataChanged,
  RoomEvent.ParticipantNameChanged,
  RoomEvent.ParticipantPermissionsChanged,
  RoomEvent.LocalTrackPublished,
  RoomEvent.LocalTrackUnpublished,
  RoomEvent.LocalTrackSubscribed,
]

const getParticipantPublications = (participant) => {
  const publications = participant?.trackPublications
  if (!publications) return []
  if (Array.isArray(publications)) return publications
  if (publications instanceof Map) return Array.from(publications.values())
  if (typeof publications.values === "function") {
    try {
      return Array.from(publications.values())
    } catch {
      return []
    }
  }
  if (typeof publications === "object") return Object.values(publications)
  return []
}

const serializeParticipantForSignature = (participant) => {
  if (!participant) return null
  const permissions = participant.permissions ?? null
  const canPublishSources = Array.isArray(permissions?.canPublishSources)
    ? [...permissions.canPublishSources]
    : (permissions?.canPublishSources ?? null)
  const publications = getParticipantPublications(participant)
    .map((publication) => {
      if (!publication) return null
      return [
        publication.trackSid ?? "",
        publication.source ?? "",
        publication.kind ?? "",
        publication.isMuted ? 1 : 0,
        publication.isSubscribed ? 1 : 0,
        publication.isEnabled ? 1 : 0,
      ]
    })
    .filter(Boolean)
    .sort((a, b) => {
      const left = String(a[0])
      const right = String(b[0])
      return left < right ? -1 : left > right ? 1 : 0
    })
  return [
    participant.identity ?? "",
    participant.name ?? "",
    participant.metadata ?? "",
    permissions?.canPublish ? 1 : 0,
    permissions?.canPublishData ? 1 : 0,
    permissions?.canSubscribe ? 1 : 0,
    permissions?.canUpdateMetadata ? 1 : 0,
    permissions?.hidden ? 1 : 0,
    canPublishSources,
    publications,
  ]
}

/**
 * Builds a deterministic signature of structural participant/track state.
 * Transient fields (isSpeaking, connectionQuality) are intentionally excluded
 * so they do not force new participant array references.
 */
export function computeParticipantsSignature(local, remotes = []) {
  const parts = []
  const localPart = serializeParticipantForSignature(local)
  if (localPart) parts.push(localPart)
  const remoteList = Array.isArray(remotes)
    ? remotes
    : remotes && typeof remotes.values === "function"
      ? Array.from(remotes.values())
      : []
  for (let i = 0; i < remoteList.length; i++) {
    const part = serializeParticipantForSignature(remoteList[i])
    if (part) parts.push(part)
  }
  return JSON.stringify(parts)
}

export function isLiveKitReconnectingState(connectionState) {
  return (
    connectionState === ConnectionState.Reconnecting ||
    connectionState === ConnectionState.SignalReconnecting
  )
}

/**
 * Race-free LiveKit connection state hook using useSyncExternalStore.
 *
 * Unlike @livekit/components-react's useConnectionState (which freezes
 * `startWith(room.state)` inside useMemo at render time and misses state
 * transitions that occur before passive useEffect subscribes — especially when
 * GlobalCallContent is lazy-loaded inside <Suspense>), this hook always reads
 * the live `room.state` snapshot and reconciles on foreground/online resume.
 */
export function useLiveKitConnectionState(roomOverride) {
  const contextRoom = useMaybeRoomContext()
  const room = roomOverride ?? contextRoom ?? null

  const subscribe = useCallback(
    (onStoreChange) => {
      if (!room || typeof room.on !== "function") {
        return () => {}
      }

      const handleUpdate = () => onStoreChange()
      CONNECTION_STATE_EVENTS.forEach((evt) => room.on(evt, handleUpdate))

      const handleVisibility = () => {
        if (
          typeof document === "undefined" ||
          document.visibilityState === "visible"
        ) {
          onStoreChange()
        }
      }
      if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", handleVisibility)
      }
      if (typeof window !== "undefined") {
        window.addEventListener("online", handleUpdate)
      }

      // Immediately notify once in case room.state flipped between render and subscribe
      onStoreChange()

      return () => {
        CONNECTION_STATE_EVENTS.forEach((evt) => room.off?.(evt, handleUpdate))
        if (typeof document !== "undefined") {
          document.removeEventListener("visibilitychange", handleVisibility)
        }
        if (typeof window !== "undefined") {
          window.removeEventListener("online", handleUpdate)
        }
      }
    },
    [room],
  )

  const getSnapshot = useCallback(
    () => room?.state ?? ConnectionState.Disconnected,
    [room],
  )

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

/**
 * Race-free LiveKit participant list hook returning [localParticipant, ...remoteParticipants].
 *
 * LiveKit's `applyJoinResponse` populates `room.remoteParticipants` for users
 * already in the room WITHOUT emitting `RoomEvent.ParticipantConnected`. Using
 * useSyncExternalStore with SignalConnected/Connected/Reconnected/RoomMoved
 * guarantees existing remote participants always render immediately on join
 * without requiring a page refresh.
 */
export function useLiveKitParticipants(roomOverride) {
  const contextRoom = useMaybeRoomContext()
  const room = roomOverride ?? contextRoom ?? null
  const cacheRef = useRef({
    room: null,
    signature: "",
    local: null,
    snapshot: EMPTY_PARTICIPANTS,
  })

  const subscribe = useCallback(
    (onStoreChange) => {
      if (!room || typeof room.on !== "function") {
        return () => {}
      }

      const handleUpdate = () => {
        onStoreChange()
      }

      PARTICIPANT_SYNC_EVENTS.forEach((evt) => room.on(evt, handleUpdate))

      const handleVisibility = () => {
        if (
          typeof document === "undefined" ||
          document.visibilityState === "visible"
        ) {
          handleUpdate()
        }
      }
      if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", handleVisibility)
      }
      if (typeof window !== "undefined") {
        window.addEventListener("online", handleUpdate)
      }

      // Reconcile if remoteParticipants were populated between render and subscribe
      onStoreChange()

      return () => {
        PARTICIPANT_SYNC_EVENTS.forEach((evt) => room.off?.(evt, handleUpdate))
        if (typeof document !== "undefined") {
          document.removeEventListener("visibilitychange", handleVisibility)
        }
        if (typeof window !== "undefined") {
          window.removeEventListener("online", handleUpdate)
        }
      }
    },
    [room],
  )

  const getSnapshot = useCallback(() => {
    if (!room) return EMPTY_PARTICIPANTS

    const local = room.localParticipant ?? null
    const remotes = room.remoteParticipants
      ? Array.from(room.remoteParticipants.values())
      : []

    const signature = computeParticipantsSignature(local, remotes)
    const cached = cacheRef.current
    if (
      cached.room === room &&
      cached.local === local &&
      cached.signature === signature
    ) {
      return cached.snapshot
    }

    const nextSnapshot = local ? [local, ...remotes] : remotes
    cacheRef.current = {
      room,
      local,
      signature,
      snapshot: nextSnapshot,
    }
    return nextSnapshot
  }, [room])

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
