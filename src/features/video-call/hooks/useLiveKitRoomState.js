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
  RoomEvent.ActiveSpeakersChanged,
  RoomEvent.LocalTrackPublished,
  RoomEvent.LocalTrackUnpublished,
  RoomEvent.LocalTrackSubscribed,
]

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
  const revisionRef = useRef(0)
  const cacheRef = useRef({
    room: null,
    revision: -1,
    local: null,
    remoteIdsKey: "",
    snapshot: EMPTY_PARTICIPANTS,
  })

  const subscribe = useCallback(
    (onStoreChange) => {
      if (!room || typeof room.on !== "function") {
        return () => {}
      }

      const handleUpdate = () => {
        revisionRef.current += 1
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

    let remoteIdsKey = ""
    for (let i = 0; i < remotes.length; i++) {
      remoteIdsKey += (i > 0 ? "\0" : "") + (remotes[i]?.identity ?? "")
    }

    const rev = revisionRef.current
    const cached = cacheRef.current
    if (
      cached.room === room &&
      cached.revision === rev &&
      cached.local === local &&
      cached.remoteIdsKey === remoteIdsKey
    ) {
      return cached.snapshot
    }

    const nextSnapshot = local ? [local, ...remotes] : remotes
    cacheRef.current = {
      room,
      revision: rev,
      local,
      remoteIdsKey,
      snapshot: nextSnapshot,
    }
    return nextSnapshot
  }, [room])

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
