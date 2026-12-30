import { DataPacket_Kind, RoomEvent } from "livekit-client"
import { isHumanParticipant } from "../../utils/participantIdentity"

export const chatTopic = "catspeak.lobby.chat.v1"
export const maxLength = 240
const membershipTopic = "catspeak.lobby.chat.members.v1"
const JOIN = 1, PRESENT = 2, LEAVE = 3
const encoder = new TextEncoder()
const decoder = new TextDecoder("utf-8", { fatal: true })
const sequences = new WeakMap()

function cleanText(value) {
  if (typeof value !== "string" || value.length > maxLength || /[\p{Cc}\u2028\u2029]/u.test(value)) return ""
  return value.trim()
}

// Allow a short burst, then one message per second. No timers or queued retries.
function takeToken(limit, now) {
  limit.tokens = Math.min(3, limit.tokens + (now - limit.time) / 1000)
  limit.time = now
  if (limit.tokens < 1) return false
  limit.tokens--
  return true
}

export function connectLobbyChat(room) {
  const local = room.localParticipant
  const outgoing = { tokens: 3, time: 0 }
  const incoming = new WeakMap()
  const listeners = new Set()
  let snapshot = { messages: [], unread: 0 }
  let reading = false
  let id = 0
  let closed = false
  let pending = false

  const members = new Set()
  const replies = new WeakMap()

  function eligible(peer) {
    return peer?.identity && room.remoteParticipants.get(peer.identity) === peer && isHumanParticipant(peer)
  }

  // Only membership signals go to the room. Chat text is always targeted.
  function signal(code, peer) {
    if (room.state !== "connected" || local.permissions?.canPublishData === false) return
    local.publishData(Uint8Array.of(code), {
      reliable: true, topic: membershipTopic,
      destinationIdentities: peer ? [peer.identity] : undefined,
    }).catch(() => {}) // Never fall back to broadcasting text.
  }

  function announce() {
    members.clear()
    signal(JOIN)
  }

  function membership(peer, code, now) {
    if (code === LEAVE) {
      members.delete(peer)
      return
    }
    if (code !== JOIN && code !== PRESENT) return
    members.add(peer)
    if (code !== JOIN) return
    const limit = replies.get(peer) ?? { tokens: 3, time: now }
    replies.set(peer, limit)
    if (takeToken(limit, now)) signal(PRESENT, peer)
  }

  function update(messages, unread) {
    snapshot = { messages, unread }
    for (const notify of listeners) notify()
  }

  function append(peer, text) {
    const name = (peer.name || peer.identity).slice(0, 64)
    const mine = peer === local
    const message = { id: ++id, text, name, mine, receivedAt: performance.now() }
    update([...snapshot.messages.slice(-49), message], snapshot.unread + (reading || mine ? 0 : 1))
  }

  function receive(bytes, peer, kind, topic) {
    if ((topic !== chatTopic && topic !== membershipTopic) || kind !== DataPacket_Kind.RELIABLE || closed ||
      room.state !== "connected" || bytes.byteLength > 1024) return
    const now = performance.now()
    if (!eligible(peer)) return
    if (topic === membershipTopic) {
      if (bytes.byteLength === 1) membership(peer, bytes[0], now)
      return
    }
    if (!members.has(peer)) return
    let limit = incoming.get(peer)
    if (!limit) {
      limit = { tokens: 3, time: now, sequence: 0 }
      incoming.set(peer, limit)
    }
    if (!takeToken(limit, now)) return
    let packet
    try {
      packet = JSON.parse(decoder.decode(bytes))
    } catch {
      return
    }
    if (!Array.isArray(packet) || packet.length !== 2) return
    const [sequence, value] = packet
    if (!Number.isSafeInteger(sequence) || sequence <= limit.sequence) return
    const text = cleanText(value)
    if (!text) return
    limit.sequence = sequence
    append(peer, text)
  }

  async function send(value) {
    const text = cleanText(value)
    if (!text || closed || room.state !== "connected" || local.permissions?.canPublishData === false) return "failed"
    const now = performance.now()
    if (pending) return "slow"
    const destinationIdentities = []
    for (const peer of members) {
      if (eligible(peer)) destinationIdentities.push(peer.identity)
    }
    // Empty LiveKit destinations would broadcast to the entire call.
    if (!takeToken(outgoing, now)) return "slow"
    if (!destinationIdentities.length) {
      append(local, text)
      return
    }
    const sequence = (sequences.get(local) ?? 0) + 1
    sequences.set(local, sequence)
    const bytes = encoder.encode(JSON.stringify([sequence, text]))
    pending = true
    try {
      await local.publishData(bytes, { reliable: true, topic: chatTopic, destinationIdentities })
    } catch {
      return "failed"
    } finally {
      pending = false
    }
    if (!closed) append(local, text)
  }

  const events = [
    [RoomEvent.DataReceived, receive],
    [RoomEvent.ParticipantDisconnected, peer => members.delete(peer)],
    [RoomEvent.Reconnecting, () => members.clear()],
    [RoomEvent.Disconnected, () => members.clear()],
    [RoomEvent.Connected, announce],
    [RoomEvent.Reconnected, announce],
  ]
  for (const [event, handler] of events) room.on(event, handler)
  announce()
  return {
    send,
    getSnapshot: () => snapshot,
    setReading(active) {
      reading = active
      if (active && snapshot.unread) update(snapshot.messages, 0)
    },
    subscribe(notify) {
      listeners.add(notify)
      return () => listeners.delete(notify)
    },
    dispose() {
      if (closed) return
      closed = true
      signal(LEAVE)
      for (const [event, handler] of events) room.off(event, handler)
      members.clear()
      listeners.clear()
      snapshot = { messages: [], unread: 0 }
    },
  }
}
