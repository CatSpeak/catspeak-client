import { useEffect, useState } from "react"
import { useMaybeRoomContext } from "@livekit/components-react"
import { ConnectionState, ParticipantEvent, RoomEvent } from "livekit-client"
import { normalizeConnectionQuality } from "@/features/video-call/utils/callPolicy"

export const NETWORK_QUALITY_TOPIC = "catspeak.net.q"
export const PEER_QUALITY_TTL_MS = 45_000
export const HEARTBEAT_INTERVAL_MS = 15_000
export const MAX_PAYLOAD_BYTES = 128

const PARTICIPANT_JOIN_DEBOUNCE_MS = 300
const KNOWN_QUALITIES = new Set(["excellent", "good", "poor", "lost"])
const roomPeerStores = new WeakMap()

const toKnownQuality = (raw) => {
  const normalized = normalizeConnectionQuality(raw)
  return KNOWN_QUALITIES.has(normalized) ? normalized : null
}

const decodePayloadBytes = (payload) => {
  if (!payload) return null
  if (payload instanceof Uint8Array) return payload
  if (ArrayBuffer.isView(payload)) {
    return new Uint8Array(
      payload.buffer,
      payload.byteOffset,
      payload.byteLength,
    )
  }
  if (payload instanceof ArrayBuffer) return new Uint8Array(payload)
  return null
}

export const getFreshPeerQuality = (store, identity, now = Date.now()) => {
  if (!store || !identity) return null
  const entry = store.peers.get(identity)
  if (!entry) return null
  if (now - entry.updatedAt > PEER_QUALITY_TTL_MS) return null
  return entry.quality
}

const notifyPeerListeners = (store, identity) => {
  const idListeners = store.identityListeners.get(identity)
  if (idListeners) {
    for (const listener of Array.from(idListeners)) {
      listener()
    }
  }
  for (const listener of Array.from(store.fullListeners)) {
    listener()
  }
}

const scheduleNextExpiry = (store) => {
  if (store.expiryTimer !== null) {
    clearTimeout(store.expiryTimer)
    store.expiryTimer = null
  }
  if (store.peers.size === 0 || !store.attached) return

  let earliestUpdatedAt = Infinity
  for (const entry of store.peers.values()) {
    if (entry.updatedAt < earliestUpdatedAt) {
      earliestUpdatedAt = entry.updatedAt
    }
  }
  if (!Number.isFinite(earliestUpdatedAt)) return

  const delay = Math.max(
    1,
    earliestUpdatedAt + PEER_QUALITY_TTL_MS - Date.now() + 1,
  )

  store.expiryTimer = setTimeout(() => {
    store.expiryTimer = null
    const now = Date.now()
    const expiredIds = []
    for (const [id, entry] of store.peers.entries()) {
      if (now - entry.updatedAt > PEER_QUALITY_TTL_MS) {
        store.peers.delete(id)
        expiredIds.push(id)
      }
    }
    scheduleNextExpiry(store)
    for (const id of expiredIds) {
      notifyPeerListeners(store, id)
    }
  }, delay)
}

const getOrCreateStore = (room) => {
  let store = roomPeerStores.get(room)
  if (!store) {
    store = {
      room,
      peers: new Map(),
      refCount: 0,
      fullListeners: new Set(),
      identityListeners: new Map(),
      expiryTimer: null,
      attached: false,
      onDataReceived: null,
      onParticipantDisconnected: null,
    }
    roomPeerStores.set(room, store)
  }
  return store
}

const attachStore = (store) => {
  if (store.attached || !store.room) return
  store.attached = true

  store.onDataReceived = (payload, senderParticipant, _kind, topic) => {
    if (topic !== NETWORK_QUALITY_TOPIC) return
    const senderIdentity = senderParticipant?.identity
    if (!senderIdentity || typeof senderIdentity !== "string") return

    const bytes = decodePayloadBytes(payload)
    if (!bytes || bytes.byteLength === 0 || bytes.byteLength > MAX_PAYLOAD_BYTES) {
      return
    }

    let parsed
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes)
      parsed = JSON.parse(text)
    } catch {
      return
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return
    if (typeof parsed.q !== "string") return
    const quality = toKnownQuality(parsed.q)
    if (!quality) return

    const now = Date.now()
    const prev = store.peers.get(senderIdentity)
    const wasFreshSame =
      prev &&
      prev.quality === quality &&
      now - prev.updatedAt <= PEER_QUALITY_TTL_MS

    store.peers.set(senderIdentity, { quality, updatedAt: now })
    scheduleNextExpiry(store)

    if (!wasFreshSame) {
      notifyPeerListeners(store, senderIdentity)
    }
  }

  store.onParticipantDisconnected = (participant) => {
    const identity = participant?.identity
    if (!identity || !store.peers.has(identity)) return
    store.peers.delete(identity)
    scheduleNextExpiry(store)
    notifyPeerListeners(store, identity)
  }

  store.room.on?.(RoomEvent.DataReceived, store.onDataReceived)
  store.room.on?.(
    RoomEvent.ParticipantDisconnected,
    store.onParticipantDisconnected,
  )
}

const detachStore = (store) => {
  if (store.expiryTimer !== null) {
    clearTimeout(store.expiryTimer)
    store.expiryTimer = null
  }
  if (store.attached && store.room) {
    store.room.off?.(RoomEvent.DataReceived, store.onDataReceived)
    store.room.off?.(
      RoomEvent.ParticipantDisconnected,
      store.onParticipantDisconnected,
    )
    store.attached = false
  }
  store.peers.clear()
}

const acquireRoomStore = (room) => {
  const store = getOrCreateStore(room)
  store.refCount += 1
  attachStore(store)
  return store
}

const releaseRoomStore = (room) => {
  const store = roomPeerStores.get(room)
  if (!store) return
  store.refCount = Math.max(0, store.refCount - 1)
  if (store.refCount === 0) {
    detachStore(store)
  }
}

const snapshotRoomQualities = (room, store) => {
  const map = {}
  if (!room) return map
  const now = Date.now()

  const addParticipant = (participant) => {
    if (!participant?.identity) return
    const q =
      toKnownQuality(participant.connectionQuality) ??
      getFreshPeerQuality(store, participant.identity, now)
    if (q) map[participant.identity] = q
  }

  addParticipant(room.localParticipant)
  room.remoteParticipants?.forEach?.(addParticipant)

  if (store) {
    for (const identity of store.peers.keys()) {
      if (!(identity in map)) {
        const q = getFreshPeerQuality(store, identity, now)
        if (q) map[identity] = q
      }
    }
  }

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
 * Tracks per-participant LiveKit ConnectionQuality from RoomEvent, direct
 * ParticipantEvent listeners, and lossy peer broadcasts (`catspeak.net.q`)
 * without making any backend requests.
 * Unknown/uninitialized qualities are omitted so they never shadow live updates.
 */
export const useParticipantConnectionQualities = (roomOverride) => {
  const contextRoom = useMaybeRoomContext()
  const room = roomOverride ?? contextRoom

  const [qualities, setQualities] = useState(() =>
    snapshotRoomQualities(room, room ? roomPeerStores.get(room) : null),
  )
  const [prevRoom, setPrevRoom] = useState(room)

  if (room !== prevRoom) {
    setPrevRoom(room)
    setQualities(
      snapshotRoomQualities(room, room ? roomPeerStores.get(room) : null),
    )
  }

  useEffect(() => {
    if (!room) return undefined

    const store = acquireRoomStore(room)
    const participantListeners = new Map()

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

      const next = snapshotRoomQualities(room, store)
      setQualities((prev) => (mapsEqual(prev, next) ? prev : next))
    }

    const handleQualityUpdate = (quality, participant) => {
      const identity = participant?.identity
      if (!identity) return
      const nextKnown =
        toKnownQuality(quality ?? participant.connectionQuality) ??
        getFreshPeerQuality(store, identity)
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

    store.fullListeners.add(syncAll)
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
      store.fullListeners.delete(syncAll)
      room.off?.(RoomEvent.ConnectionQualityChanged, handleRoomQualityChanged)
      room.off?.(
        RoomEvent.ParticipantDisconnected,
        handleParticipantDisconnected,
      )
      syncEvents.forEach((evt) => room.off?.(evt, syncAll))
      for (const participant of Array.from(participantListeners.keys())) {
        unbindParticipant(participant)
      }
      releaseRoomStore(room)
    }
  }, [room])

  return qualities
}

/**
 * Narrow per-participant hook subscribing ONLY to this participant's
 * ParticipantEvent updates and this identity's peer-broadcast slot in the
 * per-room store, preserving React.memo isolation across tiles/rows.
 */
export const useParticipantConnectionQuality = (
  participant,
  propQuality,
  roomOverride,
) => {
  const contextRoom = useMaybeRoomContext()
  const room = roomOverride ?? contextRoom
  const identity = participant?.identity ?? null

  const [liveQuality, setLiveQuality] = useState(() =>
    toKnownQuality(participant?.connectionQuality),
  )
  const [prevParticipant, setPrevParticipant] = useState(participant)

  if (participant !== prevParticipant) {
    setPrevParticipant(participant)
    setLiveQuality(toKnownQuality(participant?.connectionQuality))
  }

  const [peerQuality, setPeerQuality] = useState(() => {
    if (!room || !identity) return null
    return getFreshPeerQuality(roomPeerStores.get(room), identity)
  })
  const [prevPeerKey, setPrevPeerKey] = useState({ room, identity })

  if (prevPeerKey.room !== room || prevPeerKey.identity !== identity) {
    setPrevPeerKey({ room, identity })
    setPeerQuality(
      room && identity
        ? getFreshPeerQuality(roomPeerStores.get(room), identity)
        : null,
    )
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

  useEffect(() => {
    if (!room || !identity) return undefined

    const store = acquireRoomStore(room)
    const syncPeer = () => {
      setPeerQuality(getFreshPeerQuality(store, identity))
    }

    let listeners = store.identityListeners.get(identity)
    if (!listeners) {
      listeners = new Set()
      store.identityListeners.set(identity, listeners)
    }
    listeners.add(syncPeer)
    syncPeer()

    return () => {
      const current = store.identityListeners.get(identity)
      if (current) {
        current.delete(syncPeer)
        if (current.size === 0) {
          store.identityListeners.delete(identity)
        }
      }
      releaseRoomStore(room)
    }
  }, [room, identity])

  const knownProp = toKnownQuality(propQuality)
  if (knownProp) return knownProp

  const nativeQuality =
    liveQuality ?? toKnownQuality(participant?.connectionQuality)
  if (nativeQuality) return nativeQuality

  if (peerQuality) return peerQuality

  return normalizeConnectionQuality(propQuality) || "unknown"
}

/**
 * Broadcasts localParticipant's LiveKit connectionQuality over a lossy
 * data channel (`catspeak.net.q`) so muted/unsubscribed remote peers
 * still see this participant's accurate signal indicator.
 * Mount ONCE per call (in GlobalCallContent).
 */
export const useBroadcastLocalNetworkQuality = (room) => {
  useEffect(() => {
    if (!room) return undefined

    const encoder = new TextEncoder()
    let debounceTimer = null
    let boundLocalParticipant = null
    let onLocalQualityChanged = null

    const broadcastNow = (explicitQuality) => {
      const state = room.state
      if (state !== ConnectionState.Connected && state !== "connected") return

      const lp = room.localParticipant
      if (!lp || typeof lp.publishData !== "function") return
      if (lp.permissions?.canPublishData === false) return

      const q = toKnownQuality(explicitQuality ?? lp.connectionQuality)
      if (!q) return

      try {
        const bytes = encoder.encode(JSON.stringify({ q }))
        Promise.resolve(
          lp.publishData(bytes, {
            reliable: false,
            topic: NETWORK_QUALITY_TOPIC,
          }),
        ).catch(() => {})
      } catch {
        // Ignore transient publish errors on disconnect/reconnect
      }
    }

    const unbindLocalParticipant = () => {
      if (boundLocalParticipant && onLocalQualityChanged) {
        boundLocalParticipant.off?.(
          ParticipantEvent.ConnectionQualityChanged,
          onLocalQualityChanged,
        )
      }
      boundLocalParticipant = null
      onLocalQualityChanged = null
    }

    const attachLocalParticipant = () => {
      const lp = room.localParticipant
      if (!lp || typeof lp.on !== "function") return
      if (boundLocalParticipant === lp) return
      unbindLocalParticipant()
      boundLocalParticipant = lp
      onLocalQualityChanged = (quality) => broadcastNow(quality)
      lp.on(ParticipantEvent.ConnectionQualityChanged, onLocalQualityChanged)
    }

    const onConnected = () => {
      attachLocalParticipant()
      broadcastNow()
    }

    const onConnectionStateChanged = (state) => {
      if (state === ConnectionState.Connected || state === "connected") {
        onConnected()
      }
    }

    const onRoomQualityChanged = (quality, participant) => {
      const lp = room.localParticipant
      if (
        !participant ||
        participant === lp ||
        (lp?.identity && participant.identity === lp.identity)
      ) {
        broadcastNow(quality)
      }
    }

    const onParticipantConnected = () => {
      if (debounceTimer !== null) clearTimeout(debounceTimer)
      debounceTimer = setTimeout(() => {
        debounceTimer = null
        broadcastNow()
      }, PARTICIPANT_JOIN_DEBOUNCE_MS)
    }

    attachLocalParticipant()
    broadcastNow()

    room.on?.(RoomEvent.Connected, onConnected)
    room.on?.(RoomEvent.Reconnected, onConnected)
    room.on?.(RoomEvent.ConnectionStateChanged, onConnectionStateChanged)
    room.on?.(RoomEvent.ConnectionQualityChanged, onRoomQualityChanged)
    room.on?.(RoomEvent.ParticipantConnected, onParticipantConnected)

    const heartbeatId = setInterval(() => {
      broadcastNow()
    }, HEARTBEAT_INTERVAL_MS)

    return () => {
      if (debounceTimer !== null) clearTimeout(debounceTimer)
      clearInterval(heartbeatId)
      unbindLocalParticipant()
      room.off?.(RoomEvent.Connected, onConnected)
      room.off?.(RoomEvent.Reconnected, onConnected)
      room.off?.(RoomEvent.ConnectionStateChanged, onConnectionStateChanged)
      room.off?.(RoomEvent.ConnectionQualityChanged, onRoomQualityChanged)
      room.off?.(RoomEvent.ParticipantConnected, onParticipantConnected)
    }
  }, [room])
}
