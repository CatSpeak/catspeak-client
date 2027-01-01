// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { RoomEvent } from "livekit-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useCallTelemetry } from "./useCallTelemetry"
import { MAX_PAYLOAD_BYTES, buildTelemetryBatchPayload, collectRoomStatsSnapshot, extractRtcStatsSummary, isAnomalySession, sanitizeTelemetrySnapshot } from "../utils/callTelemetryUtils"
import { ACTIVE_FEATURE_BITS, HEARTBEAT_STORAGE_KEY } from "../utils/callPerfMetrics"

const flushMicrotasks = async () => { for (let i = 0; i < 6; i += 1) await Promise.resolve() }
const makeStats = (entries) => new Map(entries.map((s, i) => [String(s.id ?? i), s]))
const okFetch = () => vi.fn(async () => ({ ok: true, status: 200 }))
const expectFields = (obj, expected) => { for (const [key, value] of Object.entries(expected)) expect(obj[key]).toBe(value) }
const lastBody = (fetchMock, idx = fetchMock.mock.calls.length - 1) => ({ init: fetchMock.mock.calls[idx][1], body: JSON.parse(fetchMock.mock.calls[idx][1].body) })
const readHeartbeat = () => JSON.parse(window.sessionStorage.getItem(HEARTBEAT_STORAGE_KEY))

const createTelemetryRoom = () => {
  let pubStats = []
  let subStats = []
  const handlers = new Map()
  const pub = { getStats: vi.fn(async () => makeStats(pubStats)) }
  const sub = { getStats: vi.fn(async () => makeStats(subStats)) }
  const room = {
    on: vi.fn((event, handler) => { if (!handlers.has(event)) handlers.set(event, new Set()); handlers.get(event).add(handler) }),
    off: vi.fn((event, handler) => handlers.get(event)?.delete(handler)),
    emit: (event, ...args) => { for (const h of [...(handlers.get(event) ?? [])]) h(...args) },
    localParticipant: { connectionQuality: "good" },
    remoteParticipants: new Map(),
    engine: { pcManager: { publisher: pub, subscriber: sub } },
  }
  return { room, pub, sub, setPubStats: (next) => { pubStats = next }, setSubStats: (next) => { subStats = next } }
}

const setVisibility = (value) => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => value }) }
const advance = async (ms) => { await act(async () => { vi.advanceTimersByTime(ms); await flushMicrotasks() }) }

function TelemetryHarness({ hookProps, onMount }) {
  const telemetryApi = useCallTelemetry(hookProps)
  React.useEffect(() => { onMount(telemetryApi) }, [onMount, telemetryApi])
  return null
}

const renderTelemetry = async (props) => {
  const api = { current: null }
  let renders = 0
  const handleMount = (nextApi) => { api.current = nextApi }
  const onRender = () => { renders += 1 }
  await act(async () => {
    root.render(React.createElement(React.Profiler, { id: "telemetry-perf", onRender },
      React.createElement(TelemetryHarness, { hookProps: props, onMount: handleMount })))
  })
  return { api, getRenders: () => renders }
}

const overrideValue = (target, key, value) => {
  const saved = Object.getOwnPropertyDescriptor(target, key)
  Object.defineProperty(target, key, { configurable: true, writable: true, value })
  return () => {
    if (saved) Object.defineProperty(target, key, saved)
    else { try { delete target[key] } catch { /* ignore */ } }
  }
}

let poStub = null
const installTypedPerformanceObserver = () => {
  const original = globalThis.PerformanceObserver
  const observers = []
  globalThis.PerformanceObserver = class FakePerformanceObserver {
    constructor(cb) { this.cb = cb; this.types = []; observers.push(this) }
    observe(opts = {}) { if (opts.type) this.types.push(opts.type) }
    disconnect() { this.types = [] }
    push(entries) { this.cb?.({ getEntries: () => entries }) }
  }
  poStub = {
    pushLongTasks(entries) { for (const o of observers) if (o.types.includes("longtask")) o.push(entries) },
    pushEvents(entries) { for (const o of observers) if (o.types.includes("event")) o.push(entries) },
    restore() { if (original === undefined) delete globalThis.PerformanceObserver; else globalThis.PerformanceObserver = original },
  }
  return poStub
}

let container
let root

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"))
  poStub = null
  try { window.sessionStorage.clear() } catch { /* ignore */ }
  delete window.catspeakDesktop
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  try { act(() => root.unmount()) } catch { /* ignore */ }
  vi.useRealTimers()
  vi.restoreAllMocks()
  poStub?.restore()
  delete document.visibilityState
  delete window.catspeakDesktop
  document.body.innerHTML = ""
})

describe("call perf telemetry utilities", () => {
  it("extracts outbound encode ms/frame weighted across tracks, hwEncoder precedence, and null when missing", () => {
    const prev = {
      "pub:out1": { ts: 1000, bytesSent: 1000, framesSent: 100, totalEncodeTime: 1.0, framesEncoded: 100 },
      "pub:out2": { ts: 1000, bytesSent: 1000, framesSent: 50, totalEncodeTime: 0.5, framesEncoded: 50 },
    }
    const report = makeStats([
      { id: "out1", type: "outbound-rtp", kind: "video", timestamp: 2000, bytesSent: 2000, framesSent: 124, totalEncodeTime: 1.48, framesEncoded: 124, powerEfficientEncoder: true },
      { id: "out2", type: "outbound-rtp", kind: "video", timestamp: 2000, bytesSent: 1500, framesSent: 110, totalEncodeTime: 1.1, framesEncoded: 110, powerEfficientEncoder: false },
    ])
    const pub = extractRtcStatsSummary(report, prev, { scope: "pub", outRoleMap: new Map([["out1", "cam_out"], ["out2", "cam_out"]]) })
    expectFields(pub, { encodeMsPerFrame: 12.86, hwEncoder: false, decodeMsPerFrame: null, hwDecoder: null })
    const single = extractRtcStatsSummary(makeStats([{ ...report.get("out1") }]), prev, { scope: "pub" })
    expectFields(single, { encodeMsPerFrame: 20, hwEncoder: true })
    const missing = extractRtcStatsSummary(makeStats([{ id: "out1", type: "outbound-rtp", kind: "video", timestamp: 2000 }]), {}, { scope: "pub" })
    expectFields(missing, { encodeMsPerFrame: null, hwEncoder: null })
  })

  it("extracts inbound decode ms/frame and hwDecoder precedence, null when missing", () => {
    const prev = {
      "sub:in1": { ts: 1000, bytesReceived: 1000, framesDecoded: 100, totalDecodeTime: 1.0 },
      "sub:in2": { ts: 1000, bytesReceived: 1000, framesDecoded: 10, totalDecodeTime: 0.1 },
    }
    const report = makeStats([
      { id: "in1", type: "inbound-rtp", kind: "video", timestamp: 2000, bytesReceived: 2000, framesDecoded: 124, totalDecodeTime: 1.36, powerEfficientDecoder: true },
      { id: "in2", type: "inbound-rtp", kind: "video", timestamp: 2000, bytesReceived: 1200, framesDecoded: 20, totalDecodeTime: 0.16, powerEfficientDecoder: false },
    ])
    const sub = extractRtcStatsSummary(report, prev, { scope: "sub", inRoleMap: new Map([["in1", "cam_in"], ["in2", "cam_in"]]) })
    expectFields(sub, { decodeMsPerFrame: 12.35, hwDecoder: false, encodeMsPerFrame: null, hwEncoder: null })
    const single = extractRtcStatsSummary(makeStats([{ ...report.get("in1") }]), prev, { scope: "sub" })
    expectFields(single, { decodeMsPerFrame: 15, hwDecoder: true })
    const missing = extractRtcStatsSummary(makeStats([{ id: "in1", type: "inbound-rtp", kind: "video", timestamp: 2000 }]), {}, { scope: "sub" })
    expectFields(missing, { decodeMsPerFrame: null, hwDecoder: null })
  })

  it("extracts inbound audio concealment percent, event delta and jitter buffer delay ms", () => {
    const prev = { "sub:a1": { ts: 1000, bytesReceived: 1000, concealedSamples: 100, totalSamplesReceived: 1000, concealmentEvents: 2, jitterBufferDelay: 1.0, jitterBufferEmittedCount: 100 } }
    const report = makeStats([{ id: "a1", type: "inbound-rtp", kind: "audio", timestamp: 2000, bytesReceived: 2000, concealedSamples: 350, totalSamplesReceived: 2000, concealmentEvents: 5, jitterBufferDelay: 3.5, jitterBufferEmittedCount: 200 }])
    const summary = extractRtcStatsSummary(report, prev, { scope: "sub" })
    expect(summary.audioConcealmentRatio).toBe(25)
    expect(summary.audioConcealmentRatio).not.toBe(0.25)
    expect(summary.audioConcealmentEventsDelta).toBe(3)
    expect(summary.audioJitterBufferDelayMs).toBe(25)
    const first = extractRtcStatsSummary(report, {}, { scope: "sub" })
    expectFields(first, { audioConcealmentRatio: null, audioConcealmentEventsDelta: 0, audioJitterBufferDelayMs: null })
  })

  it("collectRoomStatsSnapshot merges perf deltas across publisher and subscriber", async () => {
    const room = {
      engine: { pcManager: {
        publisher: { getStats: vi.fn(async () => makeStats([{ id: "out1", type: "outbound-rtp", kind: "video", timestamp: 2000, bytesSent: 2000, framesSent: 124, totalEncodeTime: 1.48, framesEncoded: 124, powerEfficientEncoder: true }])) },
        subscriber: { getStats: vi.fn(async () => makeStats([
          { id: "in1", type: "inbound-rtp", kind: "video", timestamp: 2000, bytesReceived: 2000, framesDecoded: 124, totalDecodeTime: 1.36, powerEfficientDecoder: true },
          { id: "a1", type: "inbound-rtp", kind: "audio", timestamp: 2000, bytesReceived: 2000, concealedSamples: 350, totalSamplesReceived: 2000, concealmentEvents: 5, jitterBufferDelay: 3.5, jitterBufferEmittedCount: 200 },
        ])) },
      } },
      localParticipant: {},
      remoteParticipants: new Map(),
    }
    const prev = {
      "pub:out1": { ts: 1000, bytesSent: 1000, framesSent: 100, totalEncodeTime: 1.0, framesEncoded: 100 },
      "sub:in1": { ts: 1000, bytesReceived: 1000, framesDecoded: 100, totalDecodeTime: 1.0 },
      "sub:a1": { ts: 1000, bytesReceived: 1000, concealedSamples: 100, totalSamplesReceived: 1000, concealmentEvents: 2, jitterBufferDelay: 1.0, jitterBufferEmittedCount: 100 },
    }
    const snap = await collectRoomStatsSnapshot(room, prev)
    expectFields(snap, { encodeMsPerFrame: 20, decodeMsPerFrame: 15, hwEncoder: true, hwDecoder: true, audioConcealmentRatio: 25, audioConcealmentEventsDelta: 3, audioJitterBufferDelayMs: 25 })
  })

  it("preserves ROOM-02 single-PC subIceType mirroring and ROOM-03 static screen_in freeze exclusion", async () => {
    const pubStats = [
      { id: "lc", type: "local-candidate", candidateType: "host", protocol: "udp" },
      { id: "rc", type: "remote-candidate", candidateType: "host", protocol: "udp" },
      { id: "pair", type: "candidate-pair", nominated: true, state: "succeeded", localCandidateId: "lc", remoteCandidateId: "rc", currentRoundTripTime: 0.02 },
      { id: "in-screen", type: "inbound-rtp", kind: "video", trackIdentifier: "ss-in", timestamp: 2000, bytesReceived: 12000, framesDecoded: 6, freezeCount: 7, totalFreezeDuration: 6.5 },
      { id: "in-cam", type: "inbound-rtp", kind: "video", trackIdentifier: "cam-in", timestamp: 2000, bytesReceived: 40000, framesDecoded: 60, freezeCount: 3, totalFreezeDuration: 0.9 },
    ]
    const prev = {
      "pub:in-screen": { ts: 1000, bytesReceived: 10000, framesDecoded: 5, freezeCount: 2, totalFreezeDuration: 1.5 },
      "pub:in-cam": { ts: 1000, bytesReceived: 20000, framesDecoded: 30, freezeCount: 1, totalFreezeDuration: 0.4 },
    }
    const room = {
      engine: { pcManager: { publisher: { getStats: vi.fn(async () => makeStats(pubStats)) } } },
      localParticipant: {},
      remoteParticipants: new Map([["r1", { trackPublications: new Map([
        ["ss-in", { trackSid: "ss-in", source: "screen_share", isSubscribed: true, dimensions: { width: 1920, height: 1080 } }],
        ["cam-in", { trackSid: "cam-in", source: "camera", isSubscribed: true }],
      ]) }]]),
    }
    const snap = await collectRoomStatsSnapshot(room, prev)
    expectFields(snap, {
      pubIceType: "direct_udp", subIceType: "direct_udp", iceType: "direct_udp",
      screenFreezeCountDelta: 5, screenFreezeDurMsDelta: 5000, camFreezeCountDelta: 2,
      camFreezeDurMsDelta: 500, freezeCountDelta: 2, freezeDurMsDelta: 500,
    })
  })

  it("sanitizes snapshot fields with nulls, clamping and NaN/Infinity stripping", () => {
    const empty = sanitizeTelemetrySnapshot({})
    for (const key of ["encodeMsPerFrame", "decodeMsPerFrame", "droppedVideoFrameRatio", "audioConcealmentRatio", "audioJitterBufferDelayMs", "inpMs", "uiFps", "jsHeapMb"]) {
      expect(empty[key]).toBeNull()
    }
    expectFields(empty, { activeVideoElements: 0, activeCanvasElements: 0, abnormalReloadDelta: 0, audioConcealmentEventsDelta: 0 })
    const clamped = sanitizeTelemetrySnapshot({
      droppedVideoFrameRatio: 150, audioConcealmentRatio: -1, lossPct: 120, jsHeapMb: 99999,
      activeVideoElements: 999, activeCanvasElements: -3, abnormalReloadDelta: 150,
    })
    expectFields(clamped, { droppedVideoFrameRatio: 100, audioConcealmentRatio: 0, lossPct: 100, jsHeapMb: 32768, activeVideoElements: 500, activeCanvasElements: 0, abnormalReloadDelta: 100 })
    expectFields(sanitizeTelemetrySnapshot({ jsHeapMb: -50, activeVideoElements: 12.6 }), { jsHeapMb: 0, activeVideoElements: 13 })
    const bad = sanitizeTelemetrySnapshot({
      encodeMsPerFrame: NaN, decodeMsPerFrame: Infinity, droppedVideoFrameRatio: NaN, audioConcealmentRatio: Infinity,
      jsHeapMb: -Infinity, uiFps: NaN, inpMs: NaN, activeVideoElements: NaN, activeCanvasElements: Infinity,
      abnormalReloadDelta: NaN, audioConcealmentEventsDelta: Infinity, longTaskCount: NaN,
    })
    for (const key of ["encodeMsPerFrame", "decodeMsPerFrame", "droppedVideoFrameRatio", "audioConcealmentRatio", "jsHeapMb", "uiFps", "inpMs"]) expect(bad[key]).toBeNull()
    expectFields(bad, { activeVideoElements: 0, activeCanvasElements: 0, abnormalReloadDelta: 0, audioConcealmentEventsDelta: 0, longTaskCount: 0 })
  })

  it("builds payload with perf/device fields and enforces the 8192 byte cap", () => {
    expect(MAX_PAYLOAD_BYTES).toBe(8192)
    const batch = {
      sessionId: 42, clientInstanceId: "client-ABC_12345", platform: "web", roomTier: "small",
      deviceTier: "high", osFamily: "macos", browserFamily: "safari",
      hwEncoder: true, hwDecoder: false, activeFeaturesMask: 255,
      snapshots: [{ camOutKbps: 1 }, { camOutKbps: 2 }, { camOutKbps: 3 }],
    }
    const full = buildTelemetryBatchPayload(batch)
    expectFields(full, { deviceTier: "high", osFamily: "macos", browserFamily: "safari", hwEncoder: true, hwDecoder: false, activeFeaturesMask: 255 })
    expect(full.snapshots).toHaveLength(3)
    const fullBytes = new TextEncoder().encode(JSON.stringify(full)).length
    expect(fullBytes).toBeLessThanOrEqual(8192)
    expect(buildTelemetryBatchPayload({ ...batch, activeFeaturesMask: 9999 }).activeFeaturesMask).toBe(1023)
    expect(buildTelemetryBatchPayload({ ...batch, activeFeaturesMask: -5 }).activeFeaturesMask).toBe(0)
    expect(buildTelemetryBatchPayload(batch, fullBytes).snapshots).toHaveLength(3)
    const tighter = buildTelemetryBatchPayload(batch, fullBytes - 1)
    expect(tighter.snapshots.map((s) => s.camOutKbps)).toEqual([2, 3])
    const single = buildTelemetryBatchPayload({ ...batch, snapshots: [{ camOutKbps: 3 }] })
    const singleBytes = new TextEncoder().encode(JSON.stringify(single)).length
    const atSingle = buildTelemetryBatchPayload(batch, singleBytes)
    expect(atSingle.snapshots.map((s) => s.camOutKbps)).toEqual([3])
    expect(buildTelemetryBatchPayload(batch, singleBytes - 1)).toBeNull()
  })

  it("flags perf anomalies and leaves healthy or null dimensions unflagged", () => {
    expect(isAnomalySession({ deviceTier: "low", uiFps: 60, droppedVideoFrameRatio: 0, audioConcealmentRatio: 0 })).toBe(true)
    expect(isAnomalySession({ deviceTier: "mid", uiFps: 20 })).toBe(true)
    expect(isAnomalySession({ deviceTier: "mid", droppedVideoFrameRatio: 5.1 })).toBe(true)
    expect(isAnomalySession({ deviceTier: "mid", audioConcealmentRatio: 2.1 })).toBe(true)
    expect(isAnomalySession({ deviceTier: "high", abnormalReloadDelta: 1 })).toBe(true)
    expect(isAnomalySession({ deviceTier: "high", abnormalReloadCount: 1 })).toBe(true)
    const healthy = { uiFps: 60, droppedVideoFrameRatio: 1, audioConcealmentRatio: 0.5, abnormalReloadDelta: 0, abnormalReloadCount: 0 }
    expect(isAnomalySession({ deviceTier: "mid", ...healthy })).toBe(false)
    expect(isAnomalySession({ deviceTier: "high", ...healthy })).toBe(false)
    expect(isAnomalySession({ deviceTier: "unknown", uiFps: null, droppedVideoFrameRatio: null, audioConcealmentRatio: null, abnormalReloadDelta: null, abnormalReloadCount: null })).toBe(false)
    expect(isAnomalySession({ deviceTier: "mid", uiFps: 25, droppedVideoFrameRatio: 5, audioConcealmentRatio: 2, abnormalReloadDelta: 0 })).toBe(false)
  })
})

describe("useCallTelemetry perf integration", () => {
  it("populates getLatestStats with compute, UI, memory, DOM and INP fields", async () => {
    const po = installTypedPerformanceObserver()
    const restores = [
      overrideValue(navigator, "hardwareConcurrency", 8),
      overrideValue(navigator, "deviceMemory", 8),
      overrideValue(navigator, "userAgent", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15"),
      overrideValue(navigator, "platform", "MacIntel"),
      overrideValue(navigator, "maxTouchPoints", 0),
      overrideValue(performance, "memory", { usedJSHeapSize: 24 * 1048576 }),
    ]
    const origin = Date.now()
    restores.push(overrideValue(performance, "now", () => Date.now() - origin))
    restores.push(overrideValue(window, "requestAnimationFrame", (cb) => setTimeout(() => cb(performance.now()), 16)))
    restores.push(overrideValue(window, "cancelAnimationFrame", (id) => clearTimeout(id)))
    const quality = { total: 100, dropped: 5 }
    const video = document.createElement("video")
    video.getVideoPlaybackQuality = () => ({ totalVideoFrames: quality.total, droppedVideoFrames: quality.dropped })
    document.body.append(video, document.createElement("video"), document.createElement("canvas"))
    try {
      const bundle = createTelemetryRoom()
      const fetchMock = okFetch()
      const basePub = [{ id: "out-cam", type: "outbound-rtp", kind: "video", timestamp: 1000, bytesSent: 1000, framesSent: 10, totalEncodeTime: 1.0, framesEncoded: 100, frameWidth: 1280, frameHeight: 720, framesPerSecond: 24, powerEfficientEncoder: true }]
      const baseSub = [
        { id: "in-cam", type: "inbound-rtp", kind: "video", timestamp: 1000, bytesReceived: 1000, framesDecoded: 100, totalDecodeTime: 1.0, frameWidth: 640, frameHeight: 360, framesPerSecond: 24, powerEfficientDecoder: true },
        { id: "in-audio", type: "inbound-rtp", kind: "audio", timestamp: 1000, bytesReceived: 100, concealedSamples: 100, totalSamplesReceived: 1000, concealmentEvents: 1, jitterBufferDelay: 1.0, jitterBufferEmittedCount: 100 },
      ]
      bundle.setPubStats(basePub)
      bundle.setSubStats(baseSub)
      const { api } = await renderTelemetry({ room: bundle.room, sessionId: 42, authToken: "tok", telemetryConfig: { sampleIntervalMs: 10000 }, fetchImpl: fetchMock })
      await advance(10000)
      expect(api.current.getLatestStats().encodeMsPerFrame).toBeNull()
      bundle.setPubStats([{ ...basePub[0], timestamp: 2000, bytesSent: 2000, framesSent: 34, totalEncodeTime: 1.48, framesEncoded: 124 }])
      bundle.setSubStats([
        { ...baseSub[0], timestamp: 2000, bytesReceived: 2000, framesDecoded: 124, totalDecodeTime: 1.36 },
        { ...baseSub[1], timestamp: 2000, bytesReceived: 200, concealedSamples: 350, totalSamplesReceived: 2000, concealmentEvents: 4, jitterBufferDelay: 3.5, jitterBufferEmittedCount: 200 },
      ])
      quality.total = 200
      quality.dropped = 10
      act(() => { po.pushEvents([{ interactionId: 9, duration: 64.5 }]) })
      await advance(10000)
      const latest = api.current.getLatestStats()
      expectFields(latest, {
        deviceTier: "high", osFamily: "macos", browserFamily: "safari", encodeMsPerFrame: 20, decodeMsPerFrame: 15,
        droppedVideoFrameRatio: 5, audioConcealmentRatio: 25, inpMs: 64.5, uiFps: 62.5, jsHeapMb: 24,
        activeVideoElements: 2, activeCanvasElements: 1,
      })
      expect("activeFeaturesMask" in latest).toBe(true)
      expect(Number.isFinite(latest.activeFeaturesMask)).toBe(true)
    } finally {
      for (const restore of restores.reverse()) restore()
    }
  })

  it("emits null never 0 when performance.memory, observers and getVideoPlaybackQuality are unsupported", async () => {
    const restores = [overrideValue(globalThis, "PerformanceObserver", undefined), overrideValue(performance, "memory", undefined)]
    const video = document.createElement("video")
    video.getVideoPlaybackQuality = undefined
    document.body.appendChild(video)
    try {
      const bundle = createTelemetryRoom()
      const fetchMock = okFetch()
      const { api } = await renderTelemetry({ room: bundle.room, sessionId: 42, authToken: "tok", telemetryConfig: { sampleIntervalMs: 1000, sampleRate: 1 }, fetchImpl: fetchMock })
      await advance(1000)
      const latest = api.current.getLatestStats()
      expectFields(latest, { jsHeapMb: null, inpMs: null, droppedVideoFrameRatio: null, activeVideoElements: 1 })
      await act(async () => { await api.current.flushNow() })
      const snapshot = lastBody(fetchMock).body.snapshots.at(-1)
      expectFields(snapshot, { jsHeapMb: null, inpMs: null, droppedVideoFrameRatio: null })
      expect(snapshot.jsHeapMb).not.toBe(0)
      expect(snapshot.inpMs).not.toBe(0)
      expect(snapshot.droppedVideoFrameRatio).not.toBe(0)
    } finally {
      for (const restore of restores.reverse()) restore()
    }
  })

  it("accumulates longtask count, max duration, total time and sample window", async () => {
    poStub = installTypedPerformanceObserver()
    const bundle = createTelemetryRoom()
    const fetchMock = okFetch()
    const { api } = await renderTelemetry({ room: bundle.room, sessionId: 42, authToken: "tok", telemetryConfig: { sampleIntervalMs: 1000, sampleRate: 1 }, fetchImpl: fetchMock })
    act(() => { poStub.pushLongTasks([{ duration: 120 }]) })
    act(() => { poStub.pushLongTasks([{ duration: 260.5 }, { duration: 80.5 }]) })
    await advance(1000)
    expectFields(api.current.getLatestStats(), { longTaskCount: 3, maxLongTaskMs: 260.5, longTaskTimeMs: 461, sampleWindowMs: 1000 })
    act(() => { poStub.pushLongTasks([{ duration: 50 }]) })
    await advance(1000)
    expectFields(api.current.getLatestStats(), { longTaskCount: 1, maxLongTaskMs: 50, longTaskTimeMs: 50, sampleWindowMs: 1000 })
    await act(async () => { await api.current.flushNow() })
    const { snapshots } = lastBody(fetchMock).body
    expect(snapshots).toHaveLength(2)
    expectFields(snapshots[0], { longTaskCount: 3, maxLongTaskMs: 260.5, longTaskTimeMs: 461, sampleWindowMs: 1000 })
    expectFields(snapshots[1], { longTaskCount: 1, longTaskTimeMs: 50, sampleWindowMs: 1000 })
  })

  it("tracks max inpMs only for event entries with interactionId > 0", async () => {
    poStub = installTypedPerformanceObserver()
    const bundle = createTelemetryRoom()
    const fetchMock = okFetch()
    const { api } = await renderTelemetry({ room: bundle.room, sessionId: 42, authToken: "tok", telemetryConfig: { sampleIntervalMs: 1000, sampleRate: 1 }, fetchImpl: fetchMock })
    act(() => {
      poStub.pushEvents([
        { interactionId: 0, duration: 999 }, { interactionId: 5, duration: 80 }, { interactionId: 7, duration: 120.5 },
        { interactionId: 0, duration: 500 }, { interactionId: 3, duration: 40 },
      ])
    })
    await advance(1000)
    expect(api.current.getLatestStats().inpMs).toBe(120.5)
    await act(async () => { await api.current.flushNow() })
    expect(lastBody(fetchMock).body.snapshots.at(-1).inpMs).toBe(120.5)
  })

  it("flags abnormal reload on the first snapshot only and forces reporting with sampleRate 0", async () => {
    window.sessionStorage.setItem(HEARTBEAT_STORAGE_KEY, JSON.stringify({ activeSessionId: 42, lastAliveAt: Date.now() - 5000, cleanLeave: false }))
    const bundle = createTelemetryRoom()
    const fetchMock = okFetch()
    const { api } = await renderTelemetry({ room: bundle.room, sessionId: 42, authToken: "tok", telemetryConfig: { sampleIntervalMs: 1000, sampleRate: 0 }, fetchImpl: fetchMock })
    await advance(1000)
    await advance(1000)
    await act(async () => { await api.current.flushNow() })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const { snapshots } = lastBody(fetchMock).body
    expect(snapshots).toHaveLength(2)
    expect(snapshots[0].abnormalReloadDelta).toBe(1)
    expect(snapshots[1].abnormalReloadDelta).toBe(0)
  })

  it("keeps heartbeat cleanLeave false on pagehide", async () => {
    const bundle = createTelemetryRoom()
    const fetchMock = okFetch()
    await renderTelemetry({ room: bundle.room, sessionId: 42, authToken: "tok", telemetryConfig: { sampleIntervalMs: 1000, sampleRate: 1 }, fetchImpl: fetchMock })
    expect(readHeartbeat().cleanLeave).toBe(false)
    await advance(1000)
    await act(async () => { window.dispatchEvent(new Event("pagehide")); await flushMicrotasks() })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][1].keepalive).toBe(true)
    expectFields(readHeartbeat(), { activeSessionId: 42, cleanLeave: false })
  })

  it("applies cleanLeave true on flushNow when not page hiding", async () => {
    const bundle = createTelemetryRoom()
    const fetchMock = okFetch()
    const { api } = await renderTelemetry({ room: bundle.room, sessionId: 42, authToken: "tok", telemetryConfig: { sampleIntervalMs: 1000, sampleRate: 1 }, fetchImpl: fetchMock })
    await advance(1000)
    expect(readHeartbeat().cleanLeave).toBe(false)
    await act(async () => { await api.current.flushNow({ keepalive: true, cleanLeave: true }) })
    expect(readHeartbeat().cleanLeave).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("keeps sampling and flushing under native PiP while hidden and preserves state when PiP turns off", async () => {
    setVisibility("hidden")
    const bundle = createTelemetryRoom()
    const fetchMock = okFetch()
    const baseProps = {
      room: bundle.room, sessionId: 42, authToken: "tok", fetchImpl: fetchMock,
      telemetryConfig: { sampleIntervalMs: 10000, flushIntervalMs: 30000 }, isNativePiP: true,
    }
    await renderTelemetry(baseProps)
    await act(async () => { bundle.room.emit(RoomEvent.Reconnecting); bundle.room.emit(RoomEvent.Reconnecting) })
    await advance(10000)
    expect(bundle.pub.getStats).toHaveBeenCalledTimes(1)
    expect(fetchMock).not.toHaveBeenCalled()
    await renderTelemetry({ ...baseProps, isNativePiP: false })
    await advance(30000)
    expect(bundle.pub.getStats).toHaveBeenCalledTimes(1)
    expect(fetchMock).not.toHaveBeenCalled()
    await renderTelemetry({ ...baseProps, isNativePiP: true })
    await advance(10000)
    expect(bundle.pub.getStats).toHaveBeenCalledTimes(2)
    await advance(20000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const { body } = lastBody(fetchMock)
    expect(body.sessionId).toBe(42)
    expect(body.reconnectCount).toBe(2)
    expect(body.snapshots.length).toBeGreaterThanOrEqual(2)
  })

  it("sets WATCH_TOGETHER in activeFeaturesMask from watchTogetherActiveRef without re-rendering", async () => {
    const bundle = createTelemetryRoom()
    const fetchMock = okFetch()
    const watchTogetherActiveRef = { current: false }
    const { api, getRenders } = await renderTelemetry({
      room: bundle.room, sessionId: 42, authToken: "tok",
      telemetryConfig: { sampleRate: 1 }, fetchImpl: fetchMock, watchTogetherActiveRef,
    })
    expect(getRenders()).toBe(1)
    watchTogetherActiveRef.current = true
    await act(async () => { await api.current.flushNow() })
    expect(getRenders()).toBe(1)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const { body } = lastBody(fetchMock)
    expect(body.activeFeaturesMask).toBe(ACTIVE_FEATURE_BITS.WATCH_TOGETHER)
    expect(body.activeFeaturesMask & ACTIVE_FEATURE_BITS.WATCH_TOGETHER).toBe(ACTIVE_FEATURE_BITS.WATCH_TOGETHER)
  })
})
