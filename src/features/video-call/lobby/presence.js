import { RoomEvent } from "livekit-client"
import { isHumanParticipant } from "../utils/participantIdentity"
import { extractParticipantAccountId } from "../utils/moderationAuth"
import { scenes } from "./registry"
import { emoteDuration, validEmote } from "./emotes"
import { peekProximityVoiceManager } from "./proximity-voice/manager"

export const SCENE_LIST = Object.keys(scenes)
const SCENE_INDEX = new Map(SCENE_LIST.map((name, index) => [name, index]))

function playerAccountId(peer) {
  const id = peer.identity?.trim() && extractParticipantAccountId(peer)
  const accountId = /^\d+$/.test(id) ? Number(id) : 0
  return Number.isSafeInteger(accountId) && accountId > 0 ? accountId : 0
}

export const poseTopic = "catspeak.lobby.pose.v2"
export const poseTopicV3 = "catspeak.lobby.pose.v3"

export const V3_VERSION = 3
export const V3_PACKET_SIZE = 20
export const V3_TYPE = Object.freeze({
  POSE: 0,
  REQUEST: 1,
  LEAVE: 2,
  HANDS: 3,
  SCENE: 4,
})

const TYPE_NAMES = ["pose", "request", "leave", "hands", "scene"]
const TYPE_CODES = Object.freeze({
  pose: V3_TYPE.POSE,
  request: V3_TYPE.REQUEST,
  leave: V3_TYPE.LEAVE,
  hands: V3_TYPE.HANDS,
  scene: V3_TYPE.SCENE,
})

export const GLOBAL_MAX_PACKETS_PER_SEC = 240
const PEER_MAX_PACKETS_PER_SEC = 24
const STALE_SWEEP_INTERVAL_MS = 5_000
const KEEPALIVE_TICKS = 4 // 4 * 5s = 20s lossy keepalive
const STALE_TIMEOUT_MS = 45_000
const NEAR_INTERVAL_MS = 125
const MID_INTERVAL_MS = 333
const FAR_INTERVAL_MS = 1000
const TIER_PEER_THRESHOLD = 12
const NEAR_DISTANCE = 12
const MID_DISTANCE = 25
const STOP_SETTLE_DELAYS_MS = [120, 240]
const DEFAULT_REQUEST_JITTER_MS = 350

const encoder = new TextEncoder()
const decoder = new TextDecoder("utf-8", { fatal: true })
const sequences = new WeakMap()

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function nextSequence(local) {
  const prev = sequences.get(local) ?? 0
  const next = (prev % 0xffff) + 1
  sequences.set(local, next)
  return next
}

function isNewerSeq(seq, prev) {
  if (!Number.isSafeInteger(seq) || seq < 1) return false
  if (prev === 0) return true
  if (seq > 0xffff || prev > 0xffff) return seq > prev
  const diff = (seq - prev) & 0xffff
  return diff > 0 && diff < 0x8000
}

function advanceTrailingWatermark(currentSeq, trackedSeq) {
  if (trackedSeq === 0 || currentSeq > 0xffff || trackedSeq > 0xffff)
    return trackedSeq
  const gap = (currentSeq - trackedSeq) & 0xffff
  if (gap > 0x4000 && gap < 0x8000) {
    return ((((currentSeq - 1 - 64) % 0xffff) + 0xffff) % 0xffff) + 1
  }
  return trackedSeq
}

function normalizeZero(value) {
  return value === 0 ? 0 : value
}

export function encodePoseV3(packet) {
  if (!packet || typeof packet !== "object") {
    throw new TypeError("encodePoseV3 expects a packet object")
  }
  const typeCode =
    typeof packet.type === "number"
      ? packet.type
      : TYPE_CODES[packet.type ?? "pose"]
  if (
    !Number.isInteger(typeCode) ||
    typeCode < 0 ||
    typeCode >= TYPE_NAMES.length
  ) {
    throw new RangeError(`Invalid v3 packet type: ${packet.type}`)
  }
  const seq = packet.seq
  if (!Number.isInteger(seq) || seq < 1 || seq > 0xffff) {
    throw new RangeError(`Invalid v3 sequence number: ${seq}`)
  }

  let sceneId = 0xff
  if (packet.scene != null) {
    const resolved = SCENE_INDEX.get(packet.scene)
    if (resolved === undefined) {
      throw new RangeError(`Unknown scene: ${packet.scene}`)
    }
    sceneId = resolved
  } else if (typeCode !== V3_TYPE.REQUEST && typeCode !== V3_TYPE.LEAVE) {
    throw new RangeError(
      `Scene is required for v3 type ${TYPE_NAMES[typeCode]}`,
    )
  }

  const bytes = new Uint8Array(V3_PACKET_SIZE)
  const view = new DataView(bytes.buffer)
  view.setUint8(0, (V3_VERSION << 4) | (typeCode & 0x0f))
  view.setUint8(1, sceneId)
  view.setUint16(2, seq, true)

  if (typeCode === V3_TYPE.POSE) {
    const x = packet.x ?? 0
    const z = packet.z ?? 0
    const yaw = packet.yaw ?? 0
    const height = packet.height ?? 0
    const sit = packet.sit ?? 0
    const lift = packet.lift ?? 0
    view.setInt16(4, Math.round(x * 100), true)
    view.setInt16(6, Math.round(z * 100), true)
    view.setInt16(8, Math.round(yaw * 1000), true)
    view.setUint16(10, Math.round(Math.max(0, height) * 1000), true)
    view.setUint16(12, Math.round(Math.max(0, sit) * 1000), true)
    view.setInt16(14, Math.round(lift * 1000), true)
    const flags =
      (packet.avatar === "pink" ? 0x01 : 0) | (packet.away ? 0x02 : 0)
    view.setUint8(16, flags)
  }

  return bytes
}

export function decodePoseV3(input) {
  let bytes
  if (input instanceof Uint8Array) bytes = input
  else if (input instanceof ArrayBuffer) bytes = new Uint8Array(input)
  else if (ArrayBuffer.isView(input)) {
    bytes = new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
  } else {
    return null
  }
  if (bytes.byteLength !== V3_PACKET_SIZE) return null

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const header = view.getUint8(0)
  if (header >> 4 !== V3_VERSION) return null
  const typeCode = header & 0x0f
  const type = TYPE_NAMES[typeCode]
  if (!type) return null

  const sceneId = view.getUint8(1)
  const seq = view.getUint16(2, true)
  if (seq < 1) return null

  if (typeCode === V3_TYPE.REQUEST || typeCode === V3_TYPE.LEAVE) {
    if (sceneId !== 0xff && sceneId >= SCENE_LIST.length) return null
    const scene = sceneId === 0xff ? null : SCENE_LIST[sceneId]
    return { version: V3_VERSION, type, typeCode, seq, scene }
  }

  const scene = SCENE_LIST[sceneId]
  if (!scene) return null

  if (typeCode === V3_TYPE.HANDS || typeCode === V3_TYPE.SCENE) {
    return { version: V3_VERSION, type, typeCode, seq, scene }
  }

  const x = normalizeZero(view.getInt16(4, true) / 100)
  const z = normalizeZero(view.getInt16(6, true) / 100)
  const rawYaw = view.getInt16(8, true) / 1000
  const height = normalizeZero(view.getUint16(10, true) / 1000)
  const sit = normalizeZero(view.getUint16(12, true) / 1000)
  const lift = normalizeZero(view.getInt16(14, true) / 1000)
  const flags = view.getUint8(16)
  if (flags & ~0x03) return null
  if (
    Math.abs(x) > 64 ||
    Math.abs(z) > 64 ||
    Math.abs(rawYaw) > Math.PI + 0.001 ||
    height < 0 ||
    height > 2 ||
    sit < 0 ||
    sit > 1 ||
    Math.abs(lift) > 1
  ) {
    return null
  }

  const yaw = normalizeZero(clamp(rawYaw, -Math.PI, Math.PI))
  const avatar = flags & 0x01 ? "pink" : "blue"
  const away = Boolean(flags & 0x02)
  return {
    version: V3_VERSION,
    type,
    typeCode,
    seq,
    scene,
    x,
    z,
    yaw,
    height,
    sit,
    lift,
    avatar,
    away,
    pose: [x, z, yaw, height, sit, lift, avatar],
  }
}

function decodePoseV2(bytes) {
  if (!bytes || bytes.byteLength > 256) return null
  try {
    const packet = JSON.parse(decoder.decode(bytes))
    if (!Array.isArray(packet)) return null
    const [seq, scene, x, z, yaw, height, sit, lift, avatar] = packet
    if (!Number.isSafeInteger(seq) || seq < 1) return null
    if (packet.length === 2 && (scene === "request" || scene === "leave")) {
      return {
        version: 2,
        type: scene,
        typeCode: scene === "request" ? V3_TYPE.REQUEST : V3_TYPE.LEAVE,
        seq,
        scene: null,
      }
    }
    if (!SCENE_INDEX.has(scene)) return null
    if (packet.length === 4 && x === "emote" && validEmote(z)) {
      return {
        version: 2,
        type: "emote",
        seq,
        scene,
        emote: z,
      }
    }
    if (packet.length === 3 && x === "hands") {
      return {
        version: 2,
        type: "hands",
        typeCode: V3_TYPE.HANDS,
        seq,
        scene,
      }
    }
    if (packet.length !== 9 && !(packet.length === 10 && packet[9] === "away"))
      return null
    if (![x, z, yaw, height, sit, lift].every(Number.isFinite)) return null
    if (
      Math.abs(x) > 64 ||
      Math.abs(z) > 64 ||
      Math.abs(yaw) > Math.PI ||
      height < 0 ||
      height > 2 ||
      sit < 0 ||
      sit > 1 ||
      Math.abs(lift) > 1 ||
      !["blue", "pink"].includes(avatar)
    ) {
      return null
    }
    const away = packet.length === 10
    return {
      version: 2,
      type: "pose",
      typeCode: V3_TYPE.POSE,
      seq,
      scene,
      x,
      z,
      yaw,
      height,
      sit,
      lift,
      avatar,
      away,
      pose: [x, z, yaw, height, sit, lift, avatar],
    }
  } catch {
    return null
  }
}

// One listener per mounted renderer. Sequence numbers survive scene remounts.
export function connectPresence(
  room,
  render,
  status,
  onGesture,
  onEmote,
  onPlayers,
  options = {},
) {
  const local = room.localParticipant
  const jitterMs = options.jitterMs ?? DEFAULT_REQUEST_JITTER_MS
  const peers = new Map()
  const changeListeners = new Set()
  const settleTimers = new Set()
  const pendingReplies = new Map()
  let lastEmote = -Infinity
  let rosterKey = ""
  let current = null
  let sentNear = -Infinity
  let sentMid = -Infinity
  let sentFar = -Infinity
  let lastAnnouncedAt = -Infinity
  let globalRateStart = -Infinity
  let globalRateCount = 0
  let keepaliveTick = 0
  let suspended = false
  let closed = false
  let connected = room.state === "connected"

  function emitPlayers() {
    if (!onPlayers || closed) return
    const players = []
    if (connected && current) {
      const activeScene = current[0]
      players.push({
        id: local.identity || "local",
        name: (local.name || local.identity || "").slice(0, 32),
        scene: activeScene,
        inRoom: true,
        avatar: current[7],
        accountId: 0,
        mine: true,
        away: false,
      })
      for (const [peer, entry] of peers) {
        if (
          entry.seen === null ||
          !entry.scene ||
          !Object.hasOwn(scenes, entry.scene)
        )
          continue
        players.push({
          id: peer.identity,
          name: (peer.name || peer.identity).slice(0, 32),
          scene: entry.scene,
          inRoom: entry.scene === activeScene,
          avatar: entry.avatar ?? entry.pose?.[6] ?? "blue",
          accountId: playerAccountId(peer),
          mine: false,
          away: !!entry.away,
        })
      }
      players.sort((a, b) => {
        if (a.mine !== b.mine) return a.mine ? -1 : 1
        if (a.inRoom !== b.inRoom) return a.inRoom ? -1 : 1
        if (a.scene !== b.scene) return a.scene.localeCompare(b.scene)
        return a.name.localeCompare(b.name)
      })
    }
    const key = players
      .map(
        (p) =>
          `${p.id}:${p.name}:${p.scene}:${p.avatar}:${p.away ? 1 : 0}:${p.mine ? 1 : 0}`,
      )
      .join("|")
    if (key === rosterKey) return
    rosterKey = key
    onPlayers(players)
  }

  function clearSettleTimers() {
    for (const id of settleTimers) clearTimeout(id)
    settleTimers.clear()
  }

  function clearPendingReply(identity) {
    const id = pendingReplies.get(identity)
    if (id !== undefined) {
      clearTimeout(id)
      pendingReplies.delete(identity)
    }
  }

  function clearAllPendingReplies() {
    for (const id of pendingReplies.values()) clearTimeout(id)
    pendingReplies.clear()
  }

  function getSameScenePeers() {
    if (!current) return []
    const activeScene = current[0]
    const list = []
    for (const [peer, entry] of peers) {
      if (
        entry.scene === activeScene &&
        entry.seen !== null &&
        room.remoteParticipants.get(peer.identity) === peer
      ) {
        list.push([peer, entry])
      }
    }
    return list
  }

  function getSameSceneIdentities() {
    return getSameScenePeers().map(([peer]) => peer.identity)
  }

  function getKnown3dIdentities() {
    const ids = []
    for (const [peer, entry] of peers) {
      if (
        entry.seen !== null &&
        entry.scene !== null &&
        room.remoteParticipants.get(peer.identity) === peer
      ) {
        ids.push(peer.identity)
      }
    }
    return ids
  }

  function getSameSceneCount() {
    return getSameScenePeers().length
  }

  function toSnapshot(identity, entry) {
    return {
      identity,
      scene: entry.scene,
      x: entry.pose[0],
      z: entry.pose[1],
      yaw: entry.pose[2],
      height: entry.pose[3],
      away: Boolean(entry.away),
      updatedAt: entry.updatedAt,
    }
  }

  function emitPeerChange(type, identity, peer) {
    if (changeListeners.size === 0) return
    const event = { type, identity, peer, sameSceneCount: getSameSceneCount() }
    for (const cb of changeListeners) {
      try {
        cb(event)
      } catch {
        // Isolate subscriber failures so presence networking keeps running.
      }
    }
  }

  function sendPacket(packet, reliable = true, destinationIdentities) {
    if (!connected || closed || !packet) return
    if (local.permissions?.canPublishData === false) return status?.(false)
    const seq = nextSequence(local)
    const bytes = encodePoseV3({ ...packet, seq })
    local
      .publishData(bytes, {
        reliable,
        topic: poseTopicV3,
        destinationIdentities: destinationIdentities?.length
          ? destinationIdentities
          : undefined,
      })
      .then(() => {
        if (!closed && connected) status?.(true)
      })
      .catch(() => {
        if (!closed) status?.(false)
      })
  }

  function sendV2(data, reliable = true, destinationIdentities) {
    if (!connected || closed || !data) return
    if (local.permissions?.canPublishData === false) return status?.(false)
    const seq = nextSequence(local)
    const bytes = encoder.encode(JSON.stringify([seq, ...data]))
    local
      .publishData(bytes, { reliable, topic: poseTopic, destinationIdentities })
      .then(() => {
        if (!closed && connected) status?.(true)
      })
      .catch(() => {
        if (!closed) status?.(false)
      })
  }

  function buildPosePacket(data, away = false) {
    const [scene, x, z, yaw, height, sit, lift, avatar] = data
    return {
      type: "pose",
      scene,
      x: clamp(x, -64, 64),
      z: clamp(z, -64, 64),
      yaw: clamp(yaw, -Math.PI, Math.PI),
      height: away ? 0 : clamp(height, 0, 2),
      sit: clamp(sit, 0, 1),
      lift: clamp(lift, -1, 1),
      avatar,
      away,
    }
  }

  // Hidden tabs can suspend timers. Keep the last grounded pose until the
  // participant resumes, leaves the scene or disconnects from LiveKit.
  function snapshotPacket() {
    if (!current) return null
    return buildPosePacket(current, Boolean(document.hidden))
  }

  function announce() {
    if (closed || !connected || suspended || !current) return
    lastAnnouncedAt = performance.now()
    if (!document.hidden) {
      sendPacket({ type: "request", scene: current[0] }, true)
    }
    sendPacket(snapshotPacket(), true)
  }

  function handleVisibilityChange() {
    if (closed || !connected || suspended || !current) return
    if (document.hidden) {
      clearSettleTimers()
      const targets = getSameSceneIdentities()
      if (targets.length > 0) {
        sendPacket(snapshotPacket(), true, targets)
      }
      return
    }
    announce()
  }

  function remove(peer) {
    const entry = peers.get(peer)
    clearPendingReply(peer.identity)
    peers.delete(peer)
    peekProximityVoiceManager(room)?.setRemotePose(peer, null, null)
    render(peer, null)
    if (entry && entry.seen !== null) {
      emitPeerChange("leave", peer.identity, peer)
    }
    emitPlayers()
  }

  function scheduleRequestReply(peer) {
    if (closed || !connected || suspended || !current) return
    clearPendingReply(peer.identity)
    const delay = jitterMs > 0 ? Math.floor(Math.random() * jitterMs) : 0
    if (delay <= 0) {
      sendPacket(snapshotPacket(), true, [peer.identity])
      return
    }
    const timerId = setTimeout(() => {
      pendingReplies.delete(peer.identity)
      if (
        closed ||
        !connected ||
        suspended ||
        !current ||
        room.remoteParticipants.get(peer.identity) !== peer
      ) {
        return
      }
      sendPacket(snapshotPacket(), true, [peer.identity])
    }, delay)
    pendingReplies.set(peer.identity, timerId)
  }

  function receive(bytes, peer, kind, topic) {
    if (
      (topic !== poseTopicV3 && topic !== poseTopic) ||
      !connected ||
      !peer ||
      !bytes
    )
      return
    if (topic === poseTopicV3 && bytes.byteLength !== V3_PACKET_SIZE) return
    if (topic === poseTopic && bytes.byteLength > 256) return
    if (
      room.remoteParticipants.get(peer.identity) !== peer ||
      !isHumanParticipant(peer)
    )
      return

    const now = performance.now()
    let entry = peers.get(peer)
    if (!entry) {
      entry = {
        seq: 0,
        gestureSeq: 0,
        emoteSeq: 0,
        lastEmote: -Infinity,
        requestSeq: 0,
        start: now,
        count: 0,
        replied: -Infinity,
        seen: null,
        scene: null,
        pose: null,
        avatar: "blue",
        away: false,
        updatedAt: 0,
      }
      peers.set(peer, entry)
    }
    if (now - entry.start >= 1000) {
      entry.start = now
      entry.count = 0
    }
    if (++entry.count > PEER_MAX_PACKETS_PER_SEC) return

    if (now - globalRateStart >= 1000) {
      globalRateStart = now
      globalRateCount = 0
    }
    if (++globalRateCount > GLOBAL_MAX_PACKETS_PER_SEC) return

    const packet =
      topic === poseTopicV3 ? decodePoseV3(bytes) : decodePoseV2(bytes)
    if (!packet) return

    if (packet.type === "emote") {
      if (!isNewerSeq(packet.seq, entry.emoteSeq)) return
      entry.emoteSeq = packet.seq
      // Allow some arrival jitter between sends spaced 2.5 seconds apart.
      if (
        packet.scene !== current?.[0] ||
        entry.scene !== packet.scene ||
        entry.seen === null ||
        entry.away ||
        now - entry.lastEmote < 2000
      ) {
        return
      }
      entry.lastEmote = now
      onEmote?.(peer, packet.emote)
      return
    }

    if (packet.type === "hands") {
      if (!isNewerSeq(packet.seq, entry.gestureSeq)) return
      entry.gestureSeq = packet.seq
      if (
        packet.scene === current?.[0] &&
        entry.seen !== null &&
        entry.scene === packet.scene
      ) {
        onGesture?.(peer)
      }
      return
    }

    if (packet.type === "request") {
      if (!isNewerSeq(packet.seq, entry.requestSeq)) return
      entry.requestSeq = packet.seq
      if (!suspended && now - entry.replied >= 1000 && current) {
        entry.replied = now
        scheduleRequestReply(peer)
      }
      return
    }

    if (!isNewerSeq(packet.seq, entry.seq)) return
    entry.seq = packet.seq
    entry.gestureSeq = advanceTrailingWatermark(packet.seq, entry.gestureSeq)
    entry.emoteSeq = advanceTrailingWatermark(packet.seq, entry.emoteSeq)
    entry.requestSeq = advanceTrailingWatermark(packet.seq, entry.requestSeq)

    if (packet.type === "leave") {
      const wasActive = entry.seen !== null
      if (isNewerSeq(packet.seq, entry.gestureSeq))
        entry.gestureSeq = packet.seq
      entry.seen = null
      entry.scene = null
      entry.pose = null
      entry.away = false
      entry.updatedAt = now
      peekProximityVoiceManager(room)?.setRemotePose(peer, null, null)
      render(peer, null)
      if (wasActive) {
        emitPeerChange("leave", peer.identity, peer)
        emitPlayers()
      }
      return
    }

    if (packet.type === "scene") {
      const wasActive = entry.seen !== null
      const prevScene = entry.scene
      if (
        packet.scene !== current?.[0] &&
        isNewerSeq(packet.seq, entry.gestureSeq)
      ) {
        entry.gestureSeq = packet.seq
      }
      if (
        packet.scene !== entry.scene &&
        isNewerSeq(packet.seq, entry.emoteSeq)
      ) {
        entry.emoteSeq = packet.seq
      }
      entry.scene = packet.scene
      entry.seen = now
      entry.updatedAt = now
      if (packet.scene !== current?.[0]) {
        render(peer, null)
      } else if (entry.pose) {
        render(peer, entry.pose)
      }
      if (!wasActive) {
        emitPeerChange("join", peer.identity, peer)
        emitPlayers()
      } else if (prevScene !== packet.scene) {
        emitPeerChange("scene-change", peer.identity, peer)
        emitPlayers()
      }
      return
    }

    // packet.type === "pose"
    const wasActive = entry.seen !== null
    const prevScene = entry.scene
    const prevAvatar = entry.avatar
    const prevAway = entry.away
    if (
      packet.scene !== current?.[0] &&
      isNewerSeq(packet.seq, entry.gestureSeq)
    ) {
      entry.gestureSeq = packet.seq
    }
    if (
      packet.scene !== entry.scene &&
      isNewerSeq(packet.seq, entry.emoteSeq)
    ) {
      entry.emoteSeq = packet.seq
    }
    entry.scene = packet.scene
    entry.pose = packet.pose
    entry.avatar = packet.avatar
    entry.away = packet.away
    entry.seen = now
    entry.updatedAt = now
    peekProximityVoiceManager(room)?.setRemotePose(
      peer,
      packet.scene,
      packet.pose,
      packet.away,
    )
    render(peer, packet.scene === current?.[0] ? packet.pose : null)
    const changeType = !wasActive
      ? "join"
      : prevScene !== packet.scene
        ? "scene-change"
        : "update"
    emitPeerChange(changeType, peer.identity, peer)
    if (
      !wasActive ||
      prevScene !== packet.scene ||
      prevAvatar !== packet.avatar ||
      prevAway !== packet.away
    ) {
      emitPlayers()
    }
  }

  function sendMovement(now) {
    const sameScene = getSameScenePeers()
    if (sameScene.length === 0) return

    if (sameScene.length <= TIER_PEER_THRESHOLD) {
      if (now - sentNear >= NEAR_INTERVAL_MS) {
        sentNear = now
        sentMid = now
        sentFar = now
        sendPacket(
          buildPosePacket(current, false),
          false,
          sameScene.map(([peer]) => peer.identity),
        )
      }
      return
    }

    const [, lx, lz] = current
    const nearDue = now - sentNear >= NEAR_INTERVAL_MS
    const midDue = now - sentMid >= MID_INTERVAL_MS
    const farDue = now - sentFar >= FAR_INTERVAL_MS
    if (!nearDue && !midDue && !farDue) return

    const nearIds = []
    const midIds = []
    const farIds = []
    for (const [peer, entry] of sameScene) {
      const d = entry.pose
        ? Math.hypot(entry.pose[0] - lx, entry.pose[1] - lz)
        : 0
      if (d < NEAR_DISTANCE) nearIds.push(peer.identity)
      else if (d <= MID_DISTANCE) midIds.push(peer.identity)
      else farIds.push(peer.identity)
    }

    const targets = []
    if (nearDue && nearIds.length > 0) {
      sentNear = now
      targets.push(...nearIds)
    }
    if (midDue && midIds.length > 0) {
      sentMid = now
      targets.push(...midIds)
    }
    if (farDue && farIds.length > 0) {
      sentFar = now
      targets.push(...farIds)
    }
    if (targets.length > 0) {
      sendPacket(buildPosePacket(current, false), false, targets)
    }
  }

  function scheduleStopSettle() {
    clearSettleTimers()
    for (const delay of STOP_SETTLE_DELAYS_MS) {
      const id = setTimeout(() => {
        settleTimers.delete(id)
        if (closed || !connected || document.hidden || suspended || !current)
          return
        const targets = getSameSceneIdentities()
        if (targets.length === 0) return
        const now = performance.now()
        sentNear = now
        sentMid = now
        sentFar = now
        sendPacket(buildPosePacket(current, false), false, targets)
      }, delay)
      settleTimers.add(id)
    }
  }

  function offline() {
    connected = false
    clearSettleTimers()
    clearAllPendingReplies()
    status?.(false)
    for (const peer of [...peers.keys()]) remove(peer)
    emitPlayers()
    peekProximityVoiceManager(room)?.clearRemotePoses()
  }

  function online() {
    connected = true
    if (!suspended) announce()
    emitPlayers()
  }

  const listeners = [
    [RoomEvent.DataReceived, receive],
    [RoomEvent.ParticipantDisconnected, remove],
    [RoomEvent.Reconnecting, offline],
    [RoomEvent.Disconnected, offline],
    [RoomEvent.Reconnected, online],
    [RoomEvent.Connected, online],
  ]
  for (const [event, handler] of listeners) room.on(event, handler)
  document.addEventListener("visibilitychange", handleVisibilityChange)

  const maintenanceTimer = setInterval(() => {
    const now = performance.now()
    keepaliveTick += 1
    if (
      keepaliveTick % KEEPALIVE_TICKS === 0 &&
      !document.hidden &&
      !suspended &&
      current
    ) {
      const targets = getSameSceneIdentities()
      if (targets.length > 0) {
        sendPacket(buildPosePacket(current, false), false, targets)
      }
    }
    let expired = false
    for (const [peer, entry] of peers) {
      if (
        !entry.away &&
        entry.seen !== null &&
        now - entry.seen > STALE_TIMEOUT_MS
      ) {
        entry.seen = null
        entry.scene = null
        entry.pose = null
        peekProximityVoiceManager(room)?.setRemotePose(peer, null, null)
        render(peer, null)
        emitPeerChange("leave", peer.identity, peer)
        expired = true
      }
    }
    if (expired) emitPlayers()
  }, STALE_SWEEP_INTERVAL_MS)

  if (!connected) status?.(false)

  return {
    emote(id) {
      const now = performance.now()
      if (
        !current ||
        document.hidden ||
        suspended ||
        !validEmote(id) ||
        now - lastEmote < emoteDuration
      )
        return
      lastEmote = now
      const recipients = []
      for (const [peer, entry] of peers) {
        if (entry.scene === current[0] && entry.seen !== null && !entry.away)
          recipients.push(peer.identity)
      }
      if (recipients.length)
        sendV2([current[0], "emote", id], false, recipients)
    },
    gesture() {
      if (!current || document.hidden || suspended) return
      const targets = getSameSceneIdentities()
      if (targets.length === 0) return
      sendPacket({ type: "hands", scene: current[0] }, true, targets)
    },
    update(data) {
      if (
        current &&
        data.length === current.length &&
        data.every((v, i) => v === current[i])
      )
        return
      const prevScene = current?.[0]
      const entering = prevScene !== data[0]
      const recolored = current?.[7] !== data[7]
      current = data
      if (entering || recolored) emitPlayers()
      clearSettleTimers()
      peekProximityVoiceManager(room)?.setLocalPose(data)
      const now = performance.now()
      if (entering) {
        sentNear = now
        sentMid = now
        sentFar = now
        for (const [peer, entry] of peers) {
          if (entry.seen === null) continue
          if (entry.scene === data[0] && entry.pose) {
            render(peer, entry.pose)
          } else if (prevScene && entry.scene === prevScene) {
            render(peer, null)
          }
        }
        if (prevScene !== undefined) {
          emitPeerChange("scene-change", local.identity, local)
        }
        if (!suspended) announce()
      } else if (!document.hidden && !suspended) {
        sendMovement(now)
        scheduleStopSettle()
      }
    },
    setSuspended(flag) {
      const next = Boolean(flag)
      if (next === suspended) return
      suspended = next
      if (suspended) {
        clearSettleTimers()
        clearAllPendingReplies()
      } else if (!closed && connected && current && !document.hidden) {
        announce()
      }
    },
    resync() {
      if (closed || !connected || suspended || !current) return
      for (const [peer, entry] of getSameScenePeers()) {
        if (entry.pose) render(peer, entry.pose)
      }
      announce()
    },
    getPeerPose(identity) {
      const peer = room.remoteParticipants.get(identity)
      if (!peer) return null
      const entry = peers.get(peer)
      if (!entry || entry.seen === null || !entry.pose) return null
      return toSnapshot(identity, entry)
    },
    getAllPeerPoses() {
      const result = new Map()
      for (const [peer, entry] of peers) {
        if (
          entry.seen !== null &&
          entry.pose &&
          room.remoteParticipants.get(peer.identity) === peer
        ) {
          result.set(peer.identity, toSnapshot(peer.identity, entry))
        }
      }
      return result
    },
    getSameSceneCount,
    onPeerChange(cb) {
      if (typeof cb !== "function") return () => {}
      changeListeners.add(cb)
      return () => {
        changeListeners.delete(cb)
      }
    },
    dispose() {
      const knownIds = getKnown3dIdentities()
      if (knownIds.length > 0) {
        sendPacket({ type: "leave" }, true, knownIds)
      } else if (
        performance.now() - lastAnnouncedAt < 1000 &&
        room.remoteParticipants.size > 0
      ) {
        sendPacket({ type: "leave" }, true)
      }
      closed = true
      clearSettleTimers()
      clearAllPendingReplies()
      clearInterval(maintenanceTimer)
      changeListeners.clear()
      document.removeEventListener("visibilitychange", handleVisibilityChange)
      for (const [event, handler] of listeners) room.off(event, handler)
    },
  }
}
