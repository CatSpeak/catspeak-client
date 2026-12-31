import { isCatspeakDesktop } from "./desktopBridge.js"
import { ALLOWED_BROWSER_FAMILIES, ALLOWED_DEVICE_TIERS, ALLOWED_OS_FAMILIES, extractPerfStatsFromEntry, isPerfAnomaly, mergePerfStats, sanitizePerfSnapshotFields } from "./callPerfMetrics.js"
export const MAX_BATCH_SNAPSHOTS = 3
export const MAX_PAYLOAD_BYTES = 8192
const CLIENT_INSTANCE_KEY = "catspeak_rtc_client_instance_id"
const CLIENT_INSTANCE_RE = /^[A-Za-z0-9_-]{8,64}$/
const ID_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-"
const ALLOWED_ICE_TYPES = new Set(["direct_udp", "direct_tcp", "relay_udp", "relay_tcp_tls", "unknown"])
const ALLOWED_CODECS = new Set(["h264", "vp8", "vp9", "av1", "other"])
const ALLOWED_TRACK_KINDS = new Set(["cam_out", "cam_in", "screen_out", "screen_in", "audio_out", "audio_in"])
const ALLOWED_PLATFORMS = new Set(["web", "desktop", "ios", "android"])
const ALLOWED_ROOM_TIERS = new Set(["small", "medium", "large"])
const ICE_RANK = { unknown: 0, direct_udp: 1, direct_tcp: 2, relay_udp: 3, relay_tcp_tls: 4 }
const QLIMIT_RANK = { none: 0, other: 1, cpu: 2, bandwidth: 3 }
let memoryClientInstanceId = null
const isFiniteNumber = (v) => typeof v === "number" && Number.isFinite(v)
const toFiniteNumber = (v) => {
  if (isFiniteNumber(v)) return v
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : NaN
  return Number.isFinite(n) ? n : null
}
const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const roundTo = (v, digits) => Math.round(v * 10 ** digits) / 10 ** digits
const clampNullable = (v, min, max, digits = 2) => { const n = toFiniteNumber(v); return n === null ? null : roundTo(clamp(n, min, max), digits) }
const clampNullableInt = (v, min, max) => { const n = toFiniteNumber(v); return n === null ? null : Math.round(clamp(n, min, max)) }
const clampIntDefault = (v, min, max, fallback = 0) => { const n = toFiniteNumber(v); return n === null ? fallback : Math.round(clamp(n, min, max)) }
const normalizeAllowed = (v, allowed, fallback) => { if (typeof v !== "string") return fallback; const lower = v.trim().toLowerCase(); return allowed.has(lower) ? lower : fallback }
const normalizeNullableAllowed = (v, allowed) => { if (typeof v !== "string") return null; const lower = v.trim().toLowerCase(); return allowed.has(lower) ? lower : null }
const normalizeTrackKindValue = (v) => { if (typeof v !== "string") return null; const lower = v.trim().toLowerCase(); return ALLOWED_TRACK_KINDS.has(lower) ? lower : null }
const normalizeNullableCodec = (v) => { if (typeof v !== "string" || !v.trim()) return null; const codec = normalizeCodec(v); return ALLOWED_CODECS.has(codec) ? codec : "other" }
const utf8ByteLength = (str) => {
  if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(str).length
  let bytes = 0
  for (let i = 0; i < str.length; i += 1) {
    const c = str.charCodeAt(i)
    if (c < 0x80) bytes += 1
    else if (c < 0x800) bytes += 2
    else if (c >= 0xd800 && c <= 0xdbff) { bytes += 4; i += 1 } else bytes += 3
  }
  return bytes
}
export function getOrCreateClientInstanceId() {
  let storage = null
  try {
    if (typeof window !== "undefined" && window.sessionStorage) storage = window.sessionStorage
    else if (typeof sessionStorage !== "undefined") storage = sessionStorage
  } catch { storage = null }
  try {
    const existing = storage?.getItem(CLIENT_INSTANCE_KEY)
    if (typeof existing === "string" && CLIENT_INSTANCE_RE.test(existing)) return existing
  } catch { /* ignore */ }
  let id = ""
  try {
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
      const bytes = new Uint8Array(24)
      crypto.getRandomValues(bytes)
      for (let i = 0; i < bytes.length; i += 1) id += ID_ALPHABET[bytes[i] % ID_ALPHABET.length]
    }
  } catch { id = "" }
  if (!id) for (let i = 0; i < 24; i += 1) id += ID_ALPHABET[Math.floor(Math.random() * ID_ALPHABET.length)]
  let stored = false
  try { if (storage) { storage.setItem(CLIENT_INSTANCE_KEY, id); stored = true } } catch { stored = false }
  if (!stored) {
    if (!memoryClientInstanceId) memoryClientInstanceId = id
    return memoryClientInstanceId
  }
  return id
}
export function detectClientPlatform() {
  try { return isCatspeakDesktop() ? "desktop" : "web" } catch { return "web" }
}
export function deriveRoomTier(participantCount) {
  const count = toFiniteNumber(participantCount)
  if (count === null || count <= 12) return "small"
  return count <= 25 ? "medium" : "large"
}
export function normalizeTelemetryConfig(raw) {
  const r = raw && typeof raw === "object" ? raw : {}
  const rate = toFiniteNumber(r.sampleRate), sample = toFiniteNumber(r.sampleIntervalMs)
  const flush = toFiniteNumber(r.flushIntervalMs)
  return {
    enabled: r.enabled !== false,
    sampleRate: rate === null ? 1 : clamp(rate, 0, 1),
    sampleIntervalMs: sample === null ? 10000 : Math.max(1000, sample),
    flushIntervalMs: flush === null ? 30000 : Math.max(5000, flush),
  }
}
export function normalizeCodec(mimeType) {
  if (typeof mimeType !== "string" || !mimeType.trim()) return null
  const lower = mimeType.toLowerCase()
  if (lower.includes("h264")) return "h264"
  if (lower.includes("vp8")) return "vp8"
  if (lower.includes("vp9")) return "vp9"
  if (lower.includes("av1") || lower.includes("av01")) return "av1"
  return "other"
}
export function classifyIceType(pair, localCandidate, remoteCandidate) {
  const lc = localCandidate ?? pair?.localCandidate ?? null
  const rc = remoteCandidate ?? pair?.remoteCandidate ?? null
  if (!lc && !rc) return "unknown"
  const lType = typeof lc?.candidateType === "string" ? lc.candidateType.toLowerCase() : ""
  const rType = typeof rc?.candidateType === "string" ? rc.candidateType.toLowerCase() : ""
  const lProto = typeof lc?.protocol === "string" ? lc.protocol.toLowerCase() : ""
  const rProto = typeof rc?.protocol === "string" ? rc.protocol.toLowerCase() : ""
  if (lType === "relay" || rType === "relay") {
    const relayProto = typeof lc?.relayProtocol === "string"
      ? lc.relayProtocol.toLowerCase()
      : typeof rc?.relayProtocol === "string" ? rc.relayProtocol.toLowerCase() : ""
    return [relayProto, lProto, rProto].some((p) => p === "tcp" || p === "tls") ? "relay_tcp_tls" : "relay_udp"
  }
  if (lType || rType || lProto || rProto) return lProto === "tcp" || rProto === "tcp" ? "direct_tcp" : "direct_udp"
  return "unknown"
}
export function pickWorstIceType(pubIce, subIce) {
  const a = normalizeAllowed(pubIce, ALLOWED_ICE_TYPES, "unknown")
  const b = normalizeAllowed(subIce, ALLOWED_ICE_TYPES, "unknown")
  return (ICE_RANK[a] ?? 0) >= (ICE_RANK[b] ?? 0) ? a : b
}
export function isAnomalySession({ uplinkTier, connectionQuality, iceType, pubIceType, subIceType, participantCount, deviceTier, uiFps, droppedVideoFrameRatio, audioConcealmentRatio, abnormalReloadCount, abnormalReloadDelta } = {}) {
  const tier = toFiniteNumber(uplinkTier)
  if (tier !== null && tier >= 1) return true
  if (typeof connectionQuality === "string") {
    const q = connectionQuality.trim().toLowerCase()
    if (q === "poor" || q === "lost") return true
  }
  for (const ice of [iceType, pubIceType, subIceType]) {
    if (typeof ice !== "string") continue
    const lower = ice.trim().toLowerCase()
    if (lower === "relay_udp" || lower === "relay_tcp_tls") return true
  }
  if (isPerfAnomaly({ deviceTier, uiFps, droppedVideoFrameRatio, audioConcealmentRatio, abnormalReloadCount, abnormalReloadDelta })) return true
  const count = toFiniteNumber(participantCount)
  return count !== null && count > 25
}
const iterateStatsReport = (report) => {
  if (!report) return []
  if (typeof report.forEach === "function") { const out = []; report.forEach((v) => out.push(v)); return out }
  if (Array.isArray(report)) return report
  if (typeof report.values === "function") { try { return Array.from(report.values()) } catch { return [] } }
  if (typeof report === "object" && typeof report[Symbol.iterator] === "function" && typeof report !== "string") {
    const out = []
    for (const entry of report) {
      if (Array.isArray(entry)) out.push(entry[1])
      else if (entry && typeof entry === "object") out.push(entry)
    }
    return out
  }
  return typeof report === "object" ? Object.values(report) : []
}
const stateKey = (scope, stat) => {
  const base = stat?.id ?? stat?.ssrc ?? stat?.type ?? "stat"
  return scope ? `${scope}:${base}` : String(base)
}
const lookupRole = (roleMap, ids, allowed) => {
  if (!roleMap || !allowed) return null
  for (const id of ids) {
    if (id == null || id === "") continue
    const key = String(id)
    const role = roleMap instanceof Map ? roleMap.get(key) ?? null : roleMap[key] ?? null
    if (role && allowed.includes(role)) return role
  }
  return null
}
const addNullableKbps = (current, value) => (value === null ? current : roundTo((current ?? 0) + value, 2))
const maxNullableNumber = (current, value) => (value === null ? current : current === null ? value : Math.max(current, value))
/**
 * Extracts a privacy-safe RTC stats summary from an RTCStatsReport.
 * Never reads or emits IP addresses, ports, ICE foundations, SDP, URLs, usernames, or identifiers.
 */
export function extractRtcStatsSummary(report, prevState = {}, options = {}) {
  const entries = iterateStatsReport(report)
  const prev = prevState && typeof prevState === "object" ? prevState : {}
  const nextState = { ...prev }
  const scope = typeof options.scope === "string" ? options.scope : ""
  const roleMap = options.roleMap ?? null
  const outRoleMap = options.outRoleMap ?? roleMap
  const inRoleMap = options.inRoleMap ?? roleMap
  const localCandidates = new Map(), remoteCandidates = new Map(), codecs = new Map()
  for (const stat of entries) {
    if (!stat || typeof stat !== "object" || stat.id == null) continue
    const id = String(stat.id)
    if (stat.type === "local-candidate") localCandidates.set(id, stat)
    else if (stat.type === "remote-candidate") remoteCandidates.set(id, stat)
    else if (stat.type === "codec") { const codec = normalizeCodec(stat.mimeType); if (codec) codecs.set(id, codec) }
  }
  const out = {
    iceType: "unknown", rttMs: null, lossPct: null, audioJitterMs: null,
    camOutKbps: null, camOutFps: null, camOutW: null, camOutH: null,
    screenOutKbps: null, screenOutFps: null, screenOutW: null, screenOutH: null,
    camInW: null, camInFps: null, camInKbps: null,
    screenInW: null, screenInH: null, screenInFps: null, screenInKbps: null, screenSourceW: null,
    audioOutKbps: null, audioInKbps: null, freezeCountDelta: 0, freezeDurMsDelta: 0,
    camFreezeCountDelta: 0, camFreezeDurMsDelta: 0, screenFreezeCountDelta: 0, screenFreezeDurMsDelta: 0,
    nackDelta: 0, pliDelta: 0,
    qLimitBwMs: 0, qLimitCpuMs: 0, qLimitReason: "none", cameraCodec: null, screenCodec: null,
    encodeMsPerFrame: null, decodeMsPerFrame: null, hwEncoder: null, hwDecoder: null,
    audioConcealmentRatio: null, audioConcealmentEventsDelta: 0, audioJitterBufferDelayMs: null,
  }
  const perf = { encTime: 0, encFrames: 0, hwEncoder: null, decTime: 0, decFrames: 0, hwDecoder: null, concealed: 0, totalSamples: 0, concealmentEvents: 0, jbDelay: 0, jbEmitted: 0 }
  const roleState = { camOutSeen: false, screenOutSeen: false, camInSeen: false, screenInSeen: false }
  const pickVideoRole = (dir, stat) => {
    const allowed = dir === "out" ? ["cam_out", "screen_out"] : ["cam_in", "screen_in"]
    const activeRoleMap = dir === "out" ? outRoleMap : inRoleMap
    const mapped = lookupRole(activeRoleMap, [stat.trackIdentifier, stat.trackId, stat.ssrc, stat.id, stat.mid], allowed)
    if (mapped) return mapped
    if (dir === "out") {
      if (options.hasCameraOut === false && options.hasScreenOut !== false) return "screen_out"
      if (options.hasScreenOut === false && options.hasCameraOut !== false) return "cam_out"
      return roleState.camOutSeen && !roleState.screenOutSeen ? "screen_out" : "cam_out"
    }
    if (options.hasCameraIn === false && options.hasScreenIn !== false) return "screen_in"
    if (options.hasScreenIn === false && options.hasCameraIn !== false) return "cam_in"
    return roleState.camInSeen && !roleState.screenInSeen ? "screen_in" : "cam_in"
  }
  const addNackPli = (stat, p) => {
    const nackCount = toFiniteNumber(stat.nackCount), pliCount = toFiniteNumber(stat.pliCount)
    if (nackCount !== null && p && toFiniteNumber(p.nackCount) !== null) out.nackDelta += Math.max(0, Math.round(nackCount - p.nackCount))
    if (pliCount !== null && p && toFiniteNumber(p.pliCount) !== null) out.pliDelta += Math.max(0, Math.round(pliCount - p.pliCount))
  }
  const addLoss = (candidate) => {
    if (candidate === null) return
    out.lossPct = out.lossPct === null ? candidate : Math.max(out.lossPct, candidate)
  }
  for (const stat of entries) {
    if (!stat || typeof stat !== "object") continue
    const type = stat.type
    if (type === "candidate-pair") {
      if (!(stat.nominated === true || stat.state === "succeeded" || isFiniteNumber(stat.currentRoundTripTime))) continue
      const local = localCandidates.get(String(stat.localCandidateId)) ?? stat.localCandidate ?? null
      const remote = remoteCandidates.get(String(stat.remoteCandidateId)) ?? stat.remoteCandidate ?? null
      const pairIce = classifyIceType(stat, local, remote)
      if (stat.nominated === true || stat.state === "succeeded") out.iceType = pickWorstIceType(out.iceType, pairIce)
      else if (out.iceType === "unknown" && pairIce !== "unknown") out.iceType = pairIce
      if (isFiniteNumber(stat.currentRoundTripTime)) {
        const cand = Math.round(Math.max(0, stat.currentRoundTripTime) * 1000)
        if (out.rttMs === null || cand > out.rttMs) out.rttMs = cand
      }
      continue
    }
    if (type === "remote-inbound-rtp") {
      if (isFiniteNumber(stat.roundTripTime)) {
        const cand = Math.round(Math.max(0, stat.roundTripTime) * 1000)
        if (out.rttMs === null || cand > out.rttMs) out.rttMs = cand
      }
      let lossCand = isFiniteNumber(stat.fractionLost) ? roundTo(clamp(stat.fractionLost * 100, 0, 100), 2) : null
      const key = stateKey(scope, stat), p = prev[key] ?? null
      const lost = toFiniteNumber(stat.packetsLost), recv = toFiniteNumber(stat.packetsReceived)
      if (lost !== null && recv !== null && p && toFiniteNumber(p.packetsLost) !== null && toFiniteNumber(p.packetsReceived) !== null) {
        const ld = Math.max(0, lost - p.packetsLost), rd = Math.max(0, recv - p.packetsReceived)
        if (ld + rd > 0) {
          const ratio = roundTo(clamp((ld / (ld + rd)) * 100, 0, 100), 2)
          if (lossCand === null || ratio > lossCand) lossCand = ratio
        }
      }
      addLoss(lossCand)
      nextState[key] = { ...(p ?? {}), ts: toFiniteNumber(stat.timestamp), packetsLost: lost ?? toFiniteNumber(p?.packetsLost) ?? null, packetsReceived: recv ?? toFiniteNumber(p?.packetsReceived) ?? null }
      continue
    }
    if (type !== "outbound-rtp" && type !== "inbound-rtp") continue
    const kind = stat.kind || stat.mediaType
    const isVideo = kind === "video", isAudio = kind === "audio"
    if (!isVideo && !isAudio) continue
    const key = stateKey(scope, stat), p = prev[key] ?? null
    const ts = toFiniteNumber(stat.timestamp)
    const dtMs = ts !== null && p && toFiniteNumber(p.ts) !== null && ts > p.ts ? ts - p.ts : 0
    const isOut = type === "outbound-rtp"
    const byteField = isOut ? "bytesSent" : "bytesReceived"
    const bytes = toFiniteNumber(stat[byteField]), prevBytes = toFiniteNumber(p?.[byteField])
    const kbps = dtMs > 0 && bytes !== null && prevBytes !== null ? roundTo(Math.max(0, ((bytes - prevBytes) * 8) / dtMs), 2) : null
    const storedBytes = bytes ?? prevBytes ?? null
    const perfEntry = { ...(p ?? {}) }
    const perfDelta = extractPerfStatsFromEntry(stat, p, isOut, isAudio, perfEntry)
    if (perfDelta.encFramesDelta > 0) { perf.encTime += perfDelta.encTimeDelta; perf.encFrames += perfDelta.encFramesDelta }
    if (perfDelta.decFramesDelta > 0) { perf.decTime += perfDelta.decTimeDelta; perf.decFrames += perfDelta.decFramesDelta }
    if (perfDelta.totalSamplesDelta > 0) { perf.concealed += perfDelta.concealedDelta; perf.totalSamples += perfDelta.totalSamplesDelta }
    if (perfDelta.concealmentEventsDelta > 0) perf.concealmentEvents += perfDelta.concealmentEventsDelta
    if (perfDelta.jbEmittedDelta > 0) { perf.jbDelay += perfDelta.jbDelayDelta; perf.jbEmitted += perfDelta.jbEmittedDelta }
    if (perfDelta.hwEncoder !== null) perf.hwEncoder = perf.hwEncoder === false ? false : perfDelta.hwEncoder
    if (perfDelta.hwDecoder !== null) perf.hwDecoder = perf.hwDecoder === false ? false : perfDelta.hwDecoder
    const lost = toFiniteNumber(stat.packetsLost), recv = toFiniteNumber(stat.packetsReceived)
    const deltaLoss = () => {
      if (lost === null || recv === null || !p) return null
      if (toFiniteNumber(p.packetsLost) === null || toFiniteNumber(p.packetsReceived) === null) return null
      const ld = Math.max(0, lost - p.packetsLost), rd = Math.max(0, recv - p.packetsReceived)
      return ld + rd <= 0 ? null : roundTo(clamp((ld / (ld + rd)) * 100, 0, 100), 2)
    }
    if (isAudio) {
      if (kbps !== null) {
        if (isOut) out.audioOutKbps = roundTo((out.audioOutKbps ?? 0) + kbps, 2)
        else out.audioInKbps = roundTo((out.audioInKbps ?? 0) + kbps, 2)
      }
      if (!isOut) {
        const jitter = toFiniteNumber(stat.jitter)
        if (jitter !== null) out.audioJitterMs = roundTo(clamp(jitter * 1000, 0, 5000), 1)
        addLoss(deltaLoss())
      }
      nextState[key] = { ...perfEntry, ts, [byteField]: storedBytes, packetsLost: lost ?? toFiniteNumber(p?.packetsLost) ?? null, packetsReceived: recv ?? toFiniteNumber(p?.packetsReceived) ?? null }
      continue
    }
    const role = pickVideoRole(isOut ? "out" : "in", stat)
    if (role === "screen_out") roleState.screenOutSeen = true
    else if (role === "cam_out") roleState.camOutSeen = true
    else if (role === "screen_in") roleState.screenInSeen = true
    else roleState.camInSeen = true
    const framesField = isOut ? "framesSent" : "framesDecoded"
    const frames = toFiniteNumber(stat[framesField])
    let fps = null
    const reportedFps = toFiniteNumber(stat.framesPerSecond)
    if (reportedFps !== null) fps = roundTo(Math.max(0, reportedFps), 1)
    else if (dtMs > 0 && frames !== null && toFiniteNumber(p?.[framesField]) !== null) {
      fps = roundTo(Math.max(0, ((frames - p[framesField]) * 1000) / dtMs), 1)
    }
    const w = toFiniteNumber(stat.frameWidth), h = toFiniteNumber(stat.frameHeight)
    const codec = codecs.get(String(stat.codecId)) ?? null
    if (role === "cam_out") {
      out.camOutKbps = addNullableKbps(out.camOutKbps, kbps)
      out.camOutFps = maxNullableNumber(out.camOutFps, fps)
      if (w !== null) out.camOutW = Math.max(out.camOutW ?? 0, Math.round(Math.max(0, w)))
      if (h !== null) out.camOutH = Math.max(out.camOutH ?? 0, Math.round(Math.max(0, h)))
      if (codec) out.cameraCodec = codec
    } else if (role === "screen_out") {
      out.screenOutKbps = addNullableKbps(out.screenOutKbps, kbps)
      out.screenOutFps = maxNullableNumber(out.screenOutFps, fps)
      if (w !== null) { const rw = Math.round(Math.max(0, w)); out.screenSourceW = Math.max(out.screenSourceW ?? 0, rw); out.screenOutW = Math.max(out.screenOutW ?? 0, rw) }
      if (h !== null) out.screenOutH = Math.max(out.screenOutH ?? 0, Math.round(Math.max(0, h)))
      if (codec) out.screenCodec = codec
    } else if (role === "screen_in") {
      if (w !== null) out.screenInW = Math.max(out.screenInW ?? 0, Math.round(Math.max(0, w)))
      if (h !== null) out.screenInH = Math.max(out.screenInH ?? 0, Math.round(Math.max(0, h)))
      out.screenInFps = maxNullableNumber(out.screenInFps, fps)
      out.screenInKbps = addNullableKbps(out.screenInKbps, kbps)
      if (codec) out.screenCodec = codec
    } else {
      if (w !== null) out.camInW = Math.max(out.camInW ?? 0, Math.round(Math.max(0, w)))
      out.camInFps = maxNullableNumber(out.camInFps, fps)
      out.camInKbps = addNullableKbps(out.camInKbps, kbps)
      if (codec) out.cameraCodec = codec
    }
    if (!isOut) addLoss(deltaLoss())
    const nextEntry = { ...perfEntry, ts, [byteField]: storedBytes, [framesField]: frames ?? toFiniteNumber(p?.[framesField]) ?? null }
    if (isOut) {
      const reasonRaw = typeof stat.qualityLimitationReason === "string" ? stat.qualityLimitationReason.trim().toLowerCase() : ""
      if (reasonRaw === "bandwidth" || reasonRaw === "cpu" || reasonRaw === "other") {
        if ((QLIMIT_RANK[reasonRaw] ?? 0) > (QLIMIT_RANK[out.qLimitReason] ?? 0)) out.qLimitReason = reasonRaw
      }
      let bwSec = toFiniteNumber(p?.qLimitBwSec) ?? 0, cpuSec = toFiniteNumber(p?.qLimitCpuSec) ?? 0
      const qd = stat.qualityLimitationDurations
      if (qd && typeof qd === "object") {
        bwSec = toFiniteNumber(qd.bandwidth) ?? 0; cpuSec = toFiniteNumber(qd.cpu) ?? 0
        if (p) {
          out.qLimitBwMs += Math.max(0, Math.round((bwSec - (toFiniteNumber(p.qLimitBwSec) ?? 0)) * 1000))
          out.qLimitCpuMs += Math.max(0, Math.round((cpuSec - (toFiniteNumber(p.qLimitCpuSec) ?? 0)) * 1000))
        }
      } else if (p && reasonRaw === "bandwidth") {
        out.qLimitBwMs += Math.max(0, Math.round(toFiniteNumber(options.pollIntervalMs) ?? 0))
      } else if (p && reasonRaw === "cpu") {
        out.qLimitCpuMs += Math.max(0, Math.round(toFiniteNumber(options.pollIntervalMs) ?? 0))
      }
      nextEntry.qLimitBwSec = bwSec; nextEntry.qLimitCpuSec = cpuSec
    } else {
      const freezeCount = toFiniteNumber(stat.freezeCount)
      const fcDelta = freezeCount !== null && p && toFiniteNumber(p.freezeCount) !== null ? Math.max(0, Math.round(freezeCount - p.freezeCount)) : 0
      const totalFreeze = toFiniteNumber(stat.totalFreezeDuration) ?? toFiniteNumber(stat.totalFreezesDuration)
      const fdDelta = totalFreeze !== null && p && toFiniteNumber(p.totalFreezeDuration) !== null ? Math.max(0, Math.round((totalFreeze - p.totalFreezeDuration) * 1000)) : 0
      if (role === "screen_in") {
        // Static screen-share (e.g. Slides contentHint="detail" at ~1 fps) fires
        // false-positive WebRTC freezeCount events; track separately so camera
        // freeze metrics stay unpolluted.
        out.screenFreezeCountDelta += fcDelta
        out.screenFreezeDurMsDelta += fdDelta
      } else {
        out.camFreezeCountDelta += fcDelta
        out.camFreezeDurMsDelta += fdDelta
        out.freezeCountDelta += fcDelta
        out.freezeDurMsDelta += fdDelta
      }
      nextEntry.freezeCount = freezeCount ?? toFiniteNumber(p?.freezeCount) ?? null
      nextEntry.totalFreezeDuration = totalFreeze ?? toFiniteNumber(p?.totalFreezeDuration) ?? null
    }
    addNackPli(stat, p)
    nextEntry.nackCount = toFiniteNumber(stat.nackCount) ?? toFiniteNumber(p?.nackCount) ?? null
    nextEntry.pliCount = toFiniteNumber(stat.pliCount) ?? toFiniteNumber(p?.pliCount) ?? null
    nextState[key] = nextEntry
  }
  out.encodeMsPerFrame = perf.encFrames > 0 ? roundTo(clamp((perf.encTime / perf.encFrames) * 1000, 0, 5000), 2) : null
  out.decodeMsPerFrame = perf.decFrames > 0 ? roundTo(clamp((perf.decTime / perf.decFrames) * 1000, 0, 5000), 2) : null
  out.hwEncoder = perf.hwEncoder
  out.hwDecoder = perf.hwDecoder
  out.audioConcealmentRatio = perf.totalSamples > 0 ? roundTo(clamp((perf.concealed / perf.totalSamples) * 100, 0, 100), 2) : null
  out.audioConcealmentEventsDelta = Math.max(0, Math.min(100000, Math.round(perf.concealmentEvents)))
  out.audioJitterBufferDelayMs = perf.jbEmitted > 0 ? roundTo(clamp((perf.jbDelay / perf.jbEmitted) * 1000, 0, 10000), 2) : null
  out.iceType = normalizeAllowed(out.iceType, ALLOWED_ICE_TYPES, "unknown")
  out.nextState = nextState
  return out
}
export function sanitizeTelemetrySnapshot(raw) {
  const r = raw && typeof raw === "object" ? raw : {}
  return {
    iceType: normalizeAllowed(r.iceType, ALLOWED_ICE_TYPES, "unknown"),
    rttMs: clampNullable(r.rttMs, 0, 60000, 1), lossPct: clampNullable(r.lossPct, 0, 100, 2),
    audioJitterMs: clampNullable(r.audioJitterMs, 0, 5000, 1),
    camOutKbps: clampNullable(r.camOutKbps, 0, 100000, 2), camOutFps: clampNullable(r.camOutFps, 0, 240, 1),
    camInW: clampNullableInt(r.camInW, 0, 7680), camInFps: clampNullable(r.camInFps, 0, 240, 1),
    camInKbps: clampNullable(r.camInKbps, 0, 100000, 2),
    screenOutKbps: clampNullable(r.screenOutKbps, 0, 100000, 2), screenOutFps: clampNullable(r.screenOutFps, 0, 240, 1),
    screenInW: clampNullableInt(r.screenInW, 0, 7680), screenInH: clampNullableInt(r.screenInH, 0, 4320),
    screenInFps: clampNullable(r.screenInFps, 0, 240, 1), screenInKbps: clampNullable(r.screenInKbps, 0, 100000, 2),
    screenSourceW: clampNullableInt(r.screenSourceW, 0, 7680),
    audioOutKbps: clampNullable(r.audioOutKbps, 0, 10000, 2), audioInKbps: clampNullable(r.audioInKbps, 0, 10000, 2),
    freezeCountDelta: clampIntDefault(r.freezeCountDelta, 0, 1000), freezeDurMsDelta: clampIntDefault(r.freezeDurMsDelta, 0, 600000),
    nackDelta: clampIntDefault(r.nackDelta, 0, 1000000), pliDelta: clampIntDefault(r.pliDelta, 0, 100000),
    qLimitBwMs: clampIntDefault(r.qLimitBwMs, 0, 600000), qLimitCpuMs: clampIntDefault(r.qLimitCpuMs, 0, 600000),
    trackKind: normalizeTrackKindValue(r.trackKind), longTaskCount: clampIntDefault(r.longTaskCount, 0, 10000),
    maxLongTaskMs: clampNullable(r.maxLongTaskMs, 0, 60000, 1),
    effectsSegP95Ms: clampNullable(r.effectsSegP95Ms, 0, 10000, 1),
    effectsBeautyAvgMs: clampNullable(r.effectsBeautyAvgMs, 0, 10000, 1),
    subscriberPausedCount: clampIntDefault(r.subscriberPausedCount, 0, 500),
    uplinkTier: clampIntDefault(r.uplinkTier, 0, 3),
    ...sanitizePerfSnapshotFields(r, { clampNullable, clampIntDefault }),
  }
}
export function buildTelemetryBatchPayload(batch, maxBytes = MAX_PAYLOAD_BYTES) {
  const b = batch && typeof batch === "object" ? batch : {}
  const sessionId = toFiniteNumber(b.sessionId)
  if (sessionId === null || !Number.isInteger(sessionId) || sessionId <= 0) return null
  const rawSnapshots = Array.isArray(b.snapshots) ? b.snapshots : []
  let snapshots = rawSnapshots.slice(-MAX_BATCH_SNAPSHOTS).map((s) => sanitizeTelemetrySnapshot(s))
  if (snapshots.length === 0) return null
  const clientInstanceId = typeof b.clientInstanceId === "string" && CLIENT_INSTANCE_RE.test(b.clientInstanceId) ? b.clientInstanceId : getOrCreateClientInstanceId()
  const base = {
    sessionId, clientInstanceId,
    platform: normalizeAllowed(b.platform, ALLOWED_PLATFORMS, "web"),
    roomTier: normalizeAllowed(b.roomTier, ALLOWED_ROOM_TIERS, "small"),
    cameraCodec: normalizeNullableCodec(b.cameraCodec), screenCodec: normalizeNullableCodec(b.screenCodec),
    hasBeauty: Boolean(b.hasBeauty), hasVirtualBg: Boolean(b.hasVirtualBg),
    joinMs: clampNullableInt(b.joinMs, 0, 300000), firstRemoteVideoMs: clampNullableInt(b.firstRemoteVideoMs, 0, 300000),
    reconnectCount: clampIntDefault(b.reconnectCount, 0, 1000), iceRestartCount: clampIntDefault(b.iceRestartCount, 0, 1000),
    autoRejoinCount: clampIntDefault(b.autoRejoinCount, 0, 1000),
    deviceTier: normalizeAllowed(b.deviceTier, ALLOWED_DEVICE_TIERS, "unknown"),
    osFamily: normalizeNullableAllowed(b.osFamily, ALLOWED_OS_FAMILIES),
    browserFamily: normalizeNullableAllowed(b.browserFamily, ALLOWED_BROWSER_FAMILIES),
    hwEncoder: typeof b.hwEncoder === "boolean" ? b.hwEncoder : null,
    hwDecoder: typeof b.hwDecoder === "boolean" ? b.hwDecoder : null,
    activeFeaturesMask: clampIntDefault(b.activeFeaturesMask, 0, 1023),
  }
  const limit = typeof maxBytes === "number" && Number.isFinite(maxBytes) && maxBytes > 0 ? maxBytes : MAX_PAYLOAD_BYTES
  while (snapshots.length > 0) {
    const candidate = { ...base, snapshots }
    if (utf8ByteLength(JSON.stringify(candidate)) <= limit) return candidate
    snapshots = snapshots.slice(1)
  }
  return null
}
const collectPubIds = (roleMap, role, pub) => {
  if (!pub || typeof pub !== "object") return
  for (const id of [pub.trackSid, pub.sid, pub.track?.sid, pub.track?.trackSid, pub.track?.mediaStreamTrack?.id]) {
    if (id != null && id !== "") roleMap.set(String(id), role)
  }
}
const iteratePublications = (participant) => {
  const pubs = []
  for (const coll of [participant?.trackPublications, participant?.videoTrackPublications]) {
    if (!coll) continue
    try {
      if (typeof coll.forEach === "function") coll.forEach((v) => pubs.push(v))
      else if (typeof coll === "object") for (const v of Object.values(coll)) pubs.push(v)
    } catch { /* ignore */ }
  }
  return pubs
}
const sourceKind = (value) => {
  if (typeof value !== "string") return null
  const lower = value.trim().toLowerCase()
  if (lower === "camera" || lower === "cam") return "camera"
  if (lower === "screen_share" || lower === "screenshare" || lower === "screen") return "screen"
  return null
}
const buildRoleMap = (room, dir) => {
  const map = new Map()
  let hasCamera = false, hasScreen = false, screenSourceW = null
  const register = (pub, kind, role) => {
    collectPubIds(map, role, pub)
    if (dir === "in" && pub?.isSubscribed === false) return
    if (kind === "camera") hasCamera = true
    else {
      hasScreen = true
      if (dir === "in") {
        const dimW = toFiniteNumber(pub?.dimensions?.width ?? pub?.trackInfo?.width)
        if (dimW !== null && dimW > 0) screenSourceW = Math.max(screenSourceW ?? 0, Math.round(dimW))
      }
    }
  }
  const registerParticipant = (participant, roles) => {
    if (!participant) return
    try {
      if (typeof participant.getTrackPublication === "function") {
        for (const [source, kind] of [["camera", "camera"], ["screen_share", "screen"]]) {
          const pub = participant.getTrackPublication(source)
          if (pub) register(pub, kind, roles[kind])
        }
      }
    } catch { /* ignore */ }
    for (const pub of iteratePublications(participant)) {
      const kind = sourceKind(pub?.source ?? pub?.track?.source)
      if (kind) register(pub, kind, roles[kind])
    }
  }
  if (dir === "out") {
    registerParticipant(room?.localParticipant, { camera: "cam_out", screen: "screen_out" })
    return { map, hasCamera, hasScreen, screenSourceW }
  }
  const remotes = room?.remoteParticipants
  const participants = remotes instanceof Map ? [...remotes.values()] : remotes && typeof remotes === "object" ? Object.values(remotes) : []
  for (const participant of participants) registerParticipant(participant, { camera: "cam_in", screen: "screen_in" })
  return { map, hasCamera, hasScreen, screenSourceW }
}
const maxNullable = (a, b) => (a == null ? b ?? null : b == null ? a : Math.max(a, b))
const mergeSummaries = (pub, sub) => {
  const p = pub ?? {}, s = sub ?? {}
  return {
    iceType: p.iceType ?? s.iceType ?? "unknown", rttMs: maxNullable(p.rttMs, s.rttMs),
    lossPct: maxNullable(p.lossPct, s.lossPct), audioJitterMs: s.audioJitterMs ?? p.audioJitterMs ?? null,
    camOutKbps: p.camOutKbps ?? null, camOutFps: p.camOutFps ?? null, camOutW: p.camOutW ?? null, camOutH: p.camOutH ?? null,
    camInW: s.camInW ?? p.camInW ?? null, camInFps: s.camInFps ?? p.camInFps ?? null, camInKbps: s.camInKbps ?? p.camInKbps ?? null,
    screenOutKbps: p.screenOutKbps ?? null, screenOutFps: p.screenOutFps ?? null, screenOutW: p.screenOutW ?? null, screenOutH: p.screenOutH ?? null,
    screenInW: s.screenInW ?? p.screenInW ?? null, screenInH: s.screenInH ?? p.screenInH ?? null,
    screenInFps: s.screenInFps ?? p.screenInFps ?? null, screenInKbps: s.screenInKbps ?? p.screenInKbps ?? null,
    screenSourceW: p.screenSourceW ?? s.screenSourceW ?? null, audioOutKbps: p.audioOutKbps ?? null,
    audioInKbps: s.audioInKbps ?? p.audioInKbps ?? null,
    freezeCountDelta: (p.freezeCountDelta ?? 0) + (s.freezeCountDelta ?? 0), freezeDurMsDelta: (p.freezeDurMsDelta ?? 0) + (s.freezeDurMsDelta ?? 0),
    camFreezeCountDelta: (p.camFreezeCountDelta ?? 0) + (s.camFreezeCountDelta ?? 0), camFreezeDurMsDelta: (p.camFreezeDurMsDelta ?? 0) + (s.camFreezeDurMsDelta ?? 0),
    screenFreezeCountDelta: (p.screenFreezeCountDelta ?? 0) + (s.screenFreezeCountDelta ?? 0), screenFreezeDurMsDelta: (p.screenFreezeDurMsDelta ?? 0) + (s.screenFreezeDurMsDelta ?? 0),
    nackDelta: (p.nackDelta ?? 0) + (s.nackDelta ?? 0), pliDelta: (p.pliDelta ?? 0) + (s.pliDelta ?? 0),
    qLimitBwMs: (p.qLimitBwMs ?? 0) + (s.qLimitBwMs ?? 0), qLimitCpuMs: (p.qLimitCpuMs ?? 0) + (s.qLimitCpuMs ?? 0),
    qLimitReason: (QLIMIT_RANK[p.qLimitReason] ?? 0) > 0 ? p.qLimitReason : s.qLimitReason ?? "none",
    cameraCodec: p.cameraCodec ?? s.cameraCodec ?? null, screenCodec: p.screenCodec ?? s.screenCodec ?? null,
    ...mergePerfStats(p, s),
  }
}
/** Safe duck-typed stats reader shared by useCallTelemetry and StatsForNerdsPanel. */
export async function collectRoomStatsSnapshot(room, prevState = {}) {
  const pcManager = room?.engine?.pcManager
  const readStats = async (target) => {
    try { if (target && typeof target.getStats === "function") return await target.getStats() } catch { /* ignore */ }
    return null
  }
  const isSinglePc = !pcManager?.subscriber && Boolean(pcManager?.publisher)
  const [pubRaw, subRaw] = await Promise.all([readStats(pcManager?.publisher), readStats(pcManager?.subscriber)])
  const prev = prevState && typeof prevState === "object" ? prevState : {}
  const outRoles = buildRoleMap(room, "out"), inRoles = buildRoleMap(room, "in")
  const pubSummary = pubRaw
    ? extractRtcStatsSummary(pubRaw, prev, {
        scope: "pub",
        direction: "out",
        roleMap: outRoles.map,
        outRoleMap: outRoles.map,
        inRoleMap: inRoles.map,
        hasCameraOut: outRoles.hasCamera,
        hasScreenOut: outRoles.hasScreen,
        hasCameraIn: inRoles.hasCamera,
        hasScreenIn: inRoles.hasScreen,
      })
    : null
  const subSummary = subRaw
    ? extractRtcStatsSummary(subRaw, prev, {
        scope: "sub",
        direction: "in",
        roleMap: inRoles.map,
        inRoleMap: inRoles.map,
        hasCameraIn: inRoles.hasCamera,
        hasScreenIn: inRoles.hasScreen,
      })
    : null
  const pubIceType = normalizeAllowed(pubSummary?.iceType, ALLOWED_ICE_TYPES, "unknown")
  const subIceType = isSinglePc
    ? pubIceType
    : normalizeAllowed(subSummary?.iceType, ALLOWED_ICE_TYPES, "unknown")
  const merged = mergeSummaries(pubSummary, subSummary)
  if (merged.screenInW > 0 && inRoles.screenSourceW > 0) {
    // Prefer incoming remote source width over local outgoing screen_out width
    // when both participants share simultaneously (e.g. 1920 out vs 1726 in).
    merged.screenSourceW = inRoles.screenSourceW
  }
  return {
    ...merged,
    iceType: pickWorstIceType(pubIceType, subIceType), pubIceType, subIceType,
    publisher: pubSummary, subscriber: subSummary,
    nextState: { ...(pubSummary?.nextState ?? {}), ...(subSummary?.nextState ?? {}) },
  }
}
