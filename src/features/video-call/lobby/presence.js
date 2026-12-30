import { RoomEvent } from "livekit-client"
import { isHumanParticipant } from "../utils/participantIdentity"
import { isValidScene } from "./registry"
import { peekProximityVoiceManager } from "./proximity-voice/manager"

export const poseTopic = "catspeak.lobby.pose.v2"
const encoder = new TextEncoder()
const decoder = new TextDecoder("utf-8", { fatal: true })
const sequences = new WeakMap()

function decode(bytes) {
  try {
    const packet = JSON.parse(decoder.decode(bytes))
    if (!Array.isArray(packet)) return
    const [seq, scene, x, z, yaw, height, sit, lift, avatar] = packet
    if (!Number.isSafeInteger(seq) || seq < 1) return
    if (packet.length === 2 && (scene === "request" || scene === "leave")) return packet
    if (!isValidScene(scene)) return
    if (packet.length === 3 && x === "hands") return packet
    if (packet.length !== 9 && !(packet.length === 10 && packet[9] === "away")) return
    if (![x, z, yaw, height, sit, lift].every(Number.isFinite)) return
    if (Math.abs(x) > 64 || Math.abs(z) > 64 || Math.abs(yaw) > Math.PI ||
      height < 0 || height > 2 || sit < 0 || sit > 1 ||
      Math.abs(lift) > 1 || !["blue", "pink"].includes(avatar)) return
    return packet
  } catch {
    return
  }
}

// One listener per mounted renderer. Sequence numbers survive scene remounts.
export function connectPresence(room, render, status, onGesture) {
  const local = room.localParticipant
  const peers = new Map()
  let current
  let sent = -Infinity
  let finalTimer
  let closed = false
  let connected = room.state === "connected"

  function send(data, reliable = true, to) {
    if (!connected || closed || !data) return
    if (local.permissions?.canPublishData === false) return status(false)
    const seq = (sequences.get(local) ?? 0) + 1
    sequences.set(local, seq)
    const bytes = encoder.encode(JSON.stringify([seq, ...data]))
    local.publishData(bytes, { reliable, topic: poseTopic, destinationIdentities: to ? [to] : undefined })
      .then(() => { if (!closed && connected) status(true) })
      .catch(() => { if (!closed) status(false) })
  }

  // Hidden tabs can suspend timers. Keep the last grounded pose until the
  // participant resumes, leaves the scene or disconnects from LiveKit.
  function snapshot() {
    if (!current || !document.hidden) return current
    const pose = [...current, "away"]
    pose[4] = 0
    return pose
  }

  function remove(peer) {
    peers.delete(peer)
    peekProximityVoiceManager(room)?.setRemotePose(peer, null, null)
    render(peer, null)
  }

  function receive(bytes, peer, kind, topic) {
    if (topic !== poseTopic || !connected || !peer || bytes.byteLength > 256 ||
      room.remoteParticipants.get(peer.identity) !== peer || !isHumanParticipant(peer)) return
    const now = performance.now()
    let entry = peers.get(peer)
    if (!entry) {
      entry = { seq: 0, gestureSeq: 0, start: now, count: 0, replied: -Infinity, seen: null }
      peers.set(peer, entry)
    }
    if (now - entry.start >= 1000) Object.assign(entry, { start: now, count: 0 })
    if (++entry.count > 24) return
    const packet = decode(bytes)
    if (!packet) return
    const [seq, scene, ...pose] = packet
    // A lossy movement update can arrive ahead of a reliable hand raise.
    if (pose[0] === "hands") {
      if (seq <= entry.gestureSeq) return
      entry.gestureSeq = seq
      if (scene === current?.[0] && entry.seen !== null) onGesture?.(peer)
      return
    }
    if (seq <= entry.seq) return
    entry.seq = seq
    if (scene === "request") {
      if (now - entry.replied >= 1000 && current) {
        entry.replied = now
        send(snapshot(), true, peer.identity)
      }
      return
    }
    if (scene !== current?.[0]) entry.gestureSeq = Math.max(entry.gestureSeq, seq)
    entry.away = pose.at(-1) === "away"
    if (entry.away) pose.pop()
    entry.seen = scene === "leave" ? null : now
    peekProximityVoiceManager(room)?.setRemotePose(
      peer,
      scene === "leave" ? null : scene,
      scene === "leave" ? null : pose,
      entry.away,
    )
    render(peer, scene === current?.[0] ? pose : null)
  }

  function announce() {
    if (!document.hidden) send(["request"])
    send(snapshot())
  }

  function offline() {
    connected = false
    status(false)
    for (const peer of peers.keys()) remove(peer)
    peekProximityVoiceManager(room)?.clearRemotePoses()
  }

  function online() {
    connected = true
    announce()
  }

  const listeners = [
    [RoomEvent.DataReceived, receive], [RoomEvent.ParticipantDisconnected, remove],
    [RoomEvent.Reconnecting, offline], [RoomEvent.Disconnected, offline],
    [RoomEvent.Reconnected, online], [RoomEvent.Connected, online],
  ]
  for (const [event, handler] of listeners) room.on(event, handler)
  document.addEventListener("visibilitychange", announce)
  const heartbeat = setInterval(() => {
    if (!document.hidden) send(current)
    for (const [peer, entry] of peers) {
      if (!entry.away && entry.seen !== null && performance.now() - entry.seen > 15000) {
        entry.seen = null
        peekProximityVoiceManager(room)?.setRemotePose(peer, null, null)
        render(peer, null)
      }
    }
  }, 5000)
  if (!connected) status(false)

  return {
    gesture() {
      if (current && !document.hidden) send([current[0], "hands"])
    },
    update(data) {
      if (current && data.every((v, i) => v === current[i])) return
      const entering = current?.[0] !== data[0]
      current = data
      peekProximityVoiceManager(room)?.setLocalPose(data)
      clearTimeout(finalTimer)
      const now = performance.now()
      if (entering) {
        sent = now
        announce()
      } else if (!document.hidden) {
        if (now - sent >= 125) {
          sent = now
          send(current, false)
        }
        finalTimer = setTimeout(() => { if (!document.hidden) send(current) }, 150)
      }
    },
    dispose() {
      send(["leave"])
      closed = true
      clearTimeout(finalTimer)
      clearInterval(heartbeat)
      document.removeEventListener("visibilitychange", announce)
      for (const [event, handler] of listeners) room.off(event, handler)
    },
  }
}
