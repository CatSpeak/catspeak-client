import { RoomEvent } from "livekit-client"
import { isHumanParticipant } from "../../utils/participantIdentity"
import { getSavedParticipantVolume } from "../../utils/participantVolumePreferences"
import {
  DEFAULT_LOCATION,
  LOCATION_RATE_LIMIT,
  LOCATION_TOPIC,
  MAX_LOCATION_BYTES,
  POSE_STALE_MS,
} from "./constants"
import {
  decodeLocationPacket,
  encodeLocationPacket,
  encodeLocationRequest,
  evaluatePeerAudio,
  isMicrophonePublication,
  normalizeLocation,
} from "./policy"

const managers = new WeakMap()

function sameLocation(a, b) {
  return a?.mode === b?.mode && a?.scene === b?.scene
}

function getParticipantPublications(participant) {
  const pubs = participant?.audioTrackPublications
  if (!pubs) return []
  if (typeof pubs.values === "function") return Array.from(pubs.values())
  if (Array.isArray(pubs)) return pubs
  return []
}

function createProximityVoiceManager(room) {
  const local = room?.localParticipant
  let seq = 0
  let closed = false
  let connected = room?.state === "connected"
  let localLocation = { ...DEFAULT_LOCATION }
  let localPose = null
  const peerLocations = new Map() // identity -> { mode, scene, seq, start, count, replied }
  const peerPoses = new Map() // identity -> { scene, x, z, yaw, seen, away }
  const subscribedState = new Map() // `${identity}:${trackSid}` -> boolean
  const listeners = new Set()
  let snapshot = buildSnapshot()
  let staleTimer = null

  function buildSnapshot() {
    const locations = {}
    if (local?.identity) {
      locations[local.identity] = { ...localLocation }
    }
    for (const [identity, entry] of peerLocations) {
      locations[identity] = { mode: entry.mode, scene: entry.scene }
    }
    return {
      localLocation: { ...localLocation },
      locations,
    }
  }

  function emit() {
    snapshot = buildSnapshot()
    for (const listener of listeners) {
      try {
        listener()
      } catch {
        // Keep other subscribers running.
      }
    }
  }

  function publishPacket(bytes, to) {
    if (!connected || closed || !bytes || !local?.publishData) return
    if (local.permissions?.canPublishData === false) return
    local
      .publishData(bytes, {
        reliable: true,
        topic: LOCATION_TOPIC,
        destinationIdentities: to ? [to] : undefined,
      })
      .catch(() => {})
  }

  function announceLocation(to) {
    const nextSeq = ++seq
    const bytes = encodeLocationPacket(nextSeq, localLocation)
    publishPacket(bytes, to)
  }

  function requestLocations() {
    const nextSeq = ++seq
    const bytes = encodeLocationRequest(nextSeq)
    publishPacket(bytes)
  }

  function applyPeerAudio(peer, now = performance.now()) {
    if (!peer || peer.isLocal || !isHumanParticipant(peer)) return
    const identity = peer.identity
    if (!identity) return

    const peerLocEntry = peerLocations.get(identity)
    const peerLoc = peerLocEntry
      ? { mode: peerLocEntry.mode, scene: peerLocEntry.scene }
      : null
    const peerPose = peerPoses.get(identity) ?? null

    const decision = evaluatePeerAudio({
      localLocation,
      localPose,
      peerLocation: peerLoc,
      peerPose,
      now,
      staleMs: POSE_STALE_MS,
    })

    const savedVolume = getSavedParticipantVolume(peer)
    const baseVolume = typeof savedVolume === "number" ? savedVolume : 1
    const finalVolume = decision.subscribe
      ? Math.max(0, Math.min(1, decision.gain * baseVolume))
      : 0

    const pubs = getParticipantPublications(peer)
    for (const pub of pubs) {
      if (!isMicrophonePublication(pub)) continue
      const key = `${identity}:${pub.trackSid ?? pub.source ?? "mic"}`
      const prevSub = subscribedState.get(key)
      if (prevSub !== decision.subscribe) {
        subscribedState.set(key, decision.subscribe)
        try {
          pub.setSubscribed?.(decision.subscribe)
        } catch {
          // Publication may have been removed concurrently.
        }
      }
      if (pub.track && typeof pub.track.setVolume === "function") {
        try {
          pub.track.setVolume(finalVolume)
        } catch {
          // Track may be tearing down.
        }
      }
    }
  }

  function reconcileAll(now = performance.now()) {
    const remotes = room?.remoteParticipants
    if (!remotes || typeof remotes.values !== "function") return
    for (const peer of remotes.values()) {
      applyPeerAudio(peer, now)
    }
  }

  function handleDataReceived(bytes, peer, _kind, topic) {
    if (topic !== LOCATION_TOPIC || !connected || closed) return
    if (!peer || !bytes || bytes.byteLength > MAX_LOCATION_BYTES) return
    if (room.remoteParticipants?.get(peer.identity) !== peer) return
    if (!isHumanParticipant(peer)) return

    const now = performance.now()
    let entry = peerLocations.get(peer.identity)
    if (!entry) {
      entry = {
        mode: "2d",
        scene: null,
        seq: 0,
        start: now,
        count: 0,
        replied: -Infinity,
      }
      peerLocations.set(peer.identity, entry)
    }

    if (now - entry.start >= 1000) {
      entry.start = now
      entry.count = 0
    }
    if (++entry.count > LOCATION_RATE_LIMIT) return

    const decoded = decodeLocationPacket(bytes)
    if (!decoded) return

    if (decoded.type === "request") {
      if (now - entry.replied >= 1000) {
        entry.replied = now
        announceLocation(peer.identity)
      }
      return
    }

    if (decoded.seq <= entry.seq) return
    entry.seq = decoded.seq
    const changed = entry.mode !== decoded.mode || entry.scene !== decoded.scene
    entry.mode = decoded.mode
    entry.scene = decoded.scene
    if (decoded.mode === "2d") {
      peerPoses.delete(peer.identity)
    }
    if (changed) emit()
    applyPeerAudio(peer, now)
  }

  function handleParticipantConnected(peer) {
    if (!peer || !isHumanParticipant(peer)) return
    announceLocation(peer.identity)
    applyPeerAudio(peer)
  }

  function handleParticipantDisconnected(peer) {
    if (!peer) return
    const identity = peer.identity
    if (!identity) return
    peerLocations.delete(identity)
    peerPoses.delete(identity)
    for (const key of subscribedState.keys()) {
      if (key.startsWith(`${identity}:`)) {
        subscribedState.delete(key)
      }
    }
    emit()
  }

  function handleTrackEvent(_pub, peer) {
    if (!peer || peer.isLocal) return
    applyPeerAudio(peer)
  }

  function handleOffline() {
    connected = false
    peerPoses.clear()
    reconcileAll()
  }

  function handleOnline() {
    connected = true
    requestLocations()
    announceLocation()
    reconcileAll()
  }

  const roomListeners = [
    [RoomEvent.DataReceived, handleDataReceived],
    [RoomEvent.ParticipantConnected, handleParticipantConnected],
    [RoomEvent.ParticipantDisconnected, handleParticipantDisconnected],
    [RoomEvent.TrackPublished, handleTrackEvent],
    [RoomEvent.TrackSubscribed, handleTrackEvent],
    [RoomEvent.Reconnecting, handleOffline],
    [RoomEvent.Disconnected, handleOffline],
    [RoomEvent.Reconnected, handleOnline],
    [RoomEvent.Connected, handleOnline],
  ]

  if (typeof room?.on === "function") {
    for (const [event, handler] of roomListeners) {
      room.on(event, handler)
    }
  }

  staleTimer = setInterval(() => {
    if (!closed && localLocation.mode === "3d") {
      reconcileAll(performance.now())
    }
  }, 5000)

  function setLocalLocation(next) {
    const normalized = normalizeLocation(next)
    if (sameLocation(localLocation, normalized)) return
    localLocation = normalized
    if (normalized.mode === "2d") {
      localPose = null
    }
    emit()
    announceLocation()
    reconcileAll()
  }

  function setLocalPose(data) {
    if (!Array.isArray(data) || data.length < 4) {
      localPose = null
      reconcileAll()
      return
    }
    const [scene, x, z, yaw] = data
    const nextLoc = normalizeLocation({ mode: "3d", scene })
    const locChanged = !sameLocation(localLocation, nextLoc)
    if (locChanged) {
      localLocation = nextLoc
      emit()
      announceLocation()
    }
    localPose = {
      scene: nextLoc.scene,
      x,
      z,
      yaw,
      seen: performance.now(),
      away: false,
    }
    reconcileAll(localPose.seen)
  }

  function setRemotePose(peer, scene, pose, away = false) {
    if (!peer?.identity || !isHumanParticipant(peer)) return
    if (!pose) {
      peerPoses.delete(peer.identity)
      applyPeerAudio(peer)
      return
    }
    const [x, z, yaw] = pose
    peerPoses.set(peer.identity, {
      scene,
      x,
      z,
      yaw,
      seen: performance.now(),
      away: Boolean(away),
    })
    applyPeerAudio(peer)
  }

  function clearRemotePoses() {
    peerPoses.clear()
    reconcileAll()
  }

  function dispose() {
    closed = true
    clearInterval(staleTimer)
    listeners.clear()
    subscribedState.clear()
    if (typeof room?.off === "function") {
      for (const [event, handler] of roomListeners) {
        room.off(event, handler)
      }
    }
    managers.delete(room)
  }

  return {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    setLocalLocation,
    setLocalPose,
    setRemotePose,
    clearRemotePoses,
    reconcileAll,
    announceLocation,
    dispose,
  }
}

export function getProximityVoiceManager(room) {
  if (!room || typeof room !== "object") return null
  let manager = managers.get(room)
  if (!manager) {
    manager = createProximityVoiceManager(room)
    managers.set(room, manager)
  }
  return manager
}

export function peekProximityVoiceManager(room) {
  if (!room || typeof room !== "object") return null
  return managers.get(room) ?? null
}
