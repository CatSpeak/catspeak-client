// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { RoomEvent } from "livekit-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useCallTelemetry } from "./useCallTelemetry"
import {
  MAX_PAYLOAD_BYTES,
  buildTelemetryBatchPayload,
  collectRoomStatsSnapshot,
  extractRtcStatsSummary,
  isAnomalySession,
  sanitizeTelemetrySnapshot,
} from "../utils/callTelemetryUtils"
import { ACTIVE_FEATURE_BITS, HEARTBEAT_STORAGE_KEY } from "../utils/callPerfMetrics"
const flushMicrotasks = async () => { for (let i = 0; i < 6; i += 1) await Promise.resolve() }
const makeStats = (entries) => new Map(entries.map((s) => [String(s.id), s]))
const okFetch = () => vi.fn(async () => ({ ok: true, status: 200 }))
const lastBody = (fetchMock, index = fetchMock.mock.calls.length - 1) => ({
  init: fetchMock.mock.calls[index][1],
  body: JSON.parse(fetchMock.mock.calls[index][1].body),
})
const outVideoStat = (id, timestamp, totalEncodeTime, framesEncoded, extra = {}) => ({
  id, type: "outbound-rtp", kind: "video", timestamp, totalEncodeTime, framesEncoded,
  framesSent: framesEncoded, bytesSent: framesEncoded * 1000, ...extra,
})
const inVideoStat = (id, timestamp, totalDecodeTime, framesDecoded, extra = {}) => ({
  id, type: "inbound-rtp", kind: "video", timestamp, totalDecodeTime, framesDecoded,
  bytesReceived: framesDecoded * 1000, ...extra,
})
const inAudioStat = (id, timestamp, concealedSamples, totalSamplesReceived, concealmentEvents, jitterBufferDelay, jitterBufferEmittedCount, extra = {}) => ({
  id, type: "inbound-rtp", kind: "audio", timestamp, concealedSamples, totalSamplesReceived,
  concealmentEvents, jitterBufferDelay, jitterBufferEmittedCount, bytesReceived: totalSamplesReceived, ...extra,
})
const createRoom = ({ localParticipant = {}, remoteParticipants = new Map(), singlePc = false, pubStats = [], subStats = [] } = {}) => {
  let pubData = pubStats
  let subData = subStats
  const handlers = new Map()
  const pub = { getStats: vi.fn(async () => makeStats(pubData)) }
  const sub = singlePc ? null : { getStats: vi.fn(async () => makeStats(subData)) }
  const room = {
    on: vi.fn((event, handler) => {
      if (!handlers.has(event)) handlers.set(event, new Set())
      handlers.get(event).add(handler)
    }),
    off: vi.fn((event, handler) => handlers.get(event)?.delete(handler)),
    emit: (event, ...args) => { for (const h of [...(handlers.get(event) ?? [])]) h(...args) },
    localParticipant: { connectionQuality: "good", ...localParticipant },
    remoteParticipants,
    engine: { pcManager: sub ? { publisher: pub, subscriber: sub } : { publisher: pub } },
  }
  return { room, pub, sub, setPubStats: (next) => { pubData = next }, setSubStats: (next) => { subData = next } }
}
const setVisibility = (value) => Object.defineProperty(document, "visibilityState", { configurable: true, get: () => value })
const advance = async (ms) => {
  await act(async () => { vi.advanceTimersByTime(ms); await flushMicrotasks() })
}
const hookProps = (bundle, fetchMock, extra = {}) => ({
  room: bundle.room, sessionId: 42, authToken: "tok",
  telemetryConfig: { sampleIntervalMs: 1000 }, fetchImpl: fetchMock, ...extra,
})
let container
let root
let performanceObserverStub = null
const originalMemoryDescriptor = Object.getOwnPropertyDescriptor(performance, "memory")
const defineMemory = (value) => Object.defineProperty(performance, "memory", { configurable: true, value })
const restoreMemory = () => {
  if (originalMemoryDescriptor) Object.defineProperty(performance, "memory", originalMemoryDescriptor)
  else { try { delete performance.memory } catch { /* ignore */ } }
}
const installPerformanceObserver = () => {
  const original = globalThis.PerformanceObserver
  const records = []
  globalThis.PerformanceObserver = class FakePerformanceObserver {
    constructor(cb) { this.cb = cb; this.type = null; this.disconnected = false; records.push(this) }
    observe(options = {}) { this.type = options.type ?? null }
    disconnect() { this.disconnected = true }
  }
  performanceObserverStub = {
    push(type, entries) {
      for (const record of records) {
        if (!record.disconnected && record.type === type) record.cb({ getEntries: () => entries })
      }
    },
    restore() {
      if (original === undefined) delete globalThis.PerformanceObserver
      else globalThis.PerformanceObserver = original
    },
  }
  return performanceObserverStub
}
const renderTelemetry = async (initialProps) => {
  const api = { current: null }
  let renders = 0
  const onRender = () => { renders += 1 }
  function Harness({ hookProps: currentProps }) {
    const telemetryApi = useCallTelemetry(currentProps)
    React.useEffect(() => { api.current = telemetryApi }, [telemetryApi])
    return null
  }
  const draw = async (currentProps) => {
    await act(async () => {
      root.render(React.createElement(React.Profiler, { id: "telemetry", onRender }, React.createElement(Harness, { hookProps: currentProps })))
      await flushMicrotasks()
    })
  }
  await draw(initialProps)
  return { api, getRenders: () => renders, rerender: draw }
}
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"))
  performanceObserverStub = null
  restoreMemory()
  try { window.sessionStorage.clear() } catch { /* ignore */ }
  delete window.catspeakDesktop
  setVisibility("visible")
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
})
afterEach(() => {
  try { act(() => root.unmount()) } catch { /* ignore */ }
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  performanceObserverStub?.restore()
  restoreMemory()
  delete document.visibilityState
  delete window.catspeakDesktop
  container.remove()
})
describe("buildTelemetryBatchPayload perf fields and byte cap", () => {
  it("includes device/browser/feature fields and enforces the 8192 byte cap", () => {
    expect(MAX_PAYLOAD_BYTES).toBe(8192)
    const base = {
      sessionId: 42, clientInstanceId: "client-ABC_12345", platform: "web", roomTier: "small",
      deviceTier: "high", osFamily: "macos", browserFamily: "safari",
      hwEncoder: true, hwDecoder: false, activeFeaturesMask: 77,
      snapshots: [{ camOutKbps: 1 }, { camOutKbps: 2 }, { camOutKbps: 3 }],
    }
    const payload = buildTelemetryBatchPayload(base)
    expect(payload.deviceTier).toBe("high")
    expect(payload.osFamily).toBe("macos")
    expect(payload.browserFamily).toBe("safari")
    expect(payload.hwEncoder).toBe(true)
    expect(payload.hwDecoder).toBe(false)
    expect(payload.activeFeaturesMask).toBe(77)
    expect(new TextEncoder().encode(JSON.stringify(payload)).length).toBeLessThanOrEqual(8192)
    expect(buildTelemetryBatchPayload({ ...base, activeFeaturesMask: 5000 }).activeFeaturesMask).toBe(1023)
    expect(buildTelemetryBatchPayload({ ...base, activeFeaturesMask: -1 }).activeFeaturesMask).toBe(0)
    const single = buildTelemetryBatchPayload({ ...base, snapshots: [{ camOutKbps: 3 }] })
    const singleBytes = new TextEncoder().encode(JSON.stringify(single)).length
    const capped = buildTelemetryBatchPayload(base, singleBytes)
    expect(capped.snapshots).toHaveLength(1)
    expect(capped.snapshots[0].camOutKbps).toBe(3)
    expect(buildTelemetryBatchPayload(base, 10)).toBeNull()
  })
})
describe("extractRtcStatsSummary perf metrics", () => {
  it("computes weighted outbound encodeMsPerFrame across tracks and null when unavailable", () => {
    const first = extractRtcStatsSummary(makeStats([
      outVideoStat("out-a", 1000, 1, 100),
      outVideoStat("out-b", 1000, 2, 100),
    ]))
    expect(first.encodeMsPerFrame).toBeNull()
    const second = extractRtcStatsSummary(makeStats([
      outVideoStat("out-a", 2000, 1.2, 110),
      outVideoStat("out-b", 2000, 2.2, 130),
    ]), first.nextState)
    expect(second.encodeMsPerFrame).toBe(10)
    const missing = extractRtcStatsSummary(makeStats([
      { id: "out-missing", type: "outbound-rtp", kind: "video", timestamp: 1000, totalEncodeTime: 1 },
    ]))
    expect(missing.encodeMsPerFrame).toBeNull()
  })
  it("computes inbound decodeMsPerFrame in ms/frame and null when unavailable", () => {
    const first = extractRtcStatsSummary(makeStats([inVideoStat("in-v", 1000, 0.5, 50)]))
    expect(first.decodeMsPerFrame).toBeNull()
    const second = extractRtcStatsSummary(makeStats([inVideoStat("in-v", 2000, 0.65, 80)]), first.nextState)
    expect(second.decodeMsPerFrame).toBe(5)
    const missing = extractRtcStatsSummary(makeStats([
      { id: "in-missing", type: "inbound-rtp", kind: "video", timestamp: 1000, framesDecoded: 10 },
    ]))
    expect(missing.decodeMsPerFrame).toBeNull()
  })
  it("maps powerEfficient flags with false taking precedence and null when absent", () => {
    const mixed = extractRtcStatsSummary(makeStats([
      outVideoStat("out-a", 1000, 1, 100, { powerEfficientEncoder: true }),
      outVideoStat("out-b", 1000, 1, 100, { powerEfficientEncoder: false }),
      inVideoStat("in-a", 1000, 0.5, 50, { powerEfficientDecoder: false }),
      inVideoStat("in-b", 1000, 0.5, 50, { powerEfficientDecoder: true }),
    ]))
    expect(mixed.hwEncoder).toBe(false)
    expect(mixed.hwDecoder).toBe(false)
    const enabled = extractRtcStatsSummary(makeStats([
      outVideoStat("out-y", 1000, 1, 100, { powerEfficientEncoder: true }),
      inVideoStat("in-y", 1000, 0.5, 50, { powerEfficientDecoder: true }),
    ]))
    expect(enabled.hwEncoder).toBe(true)
    expect(enabled.hwDecoder).toBe(true)
    const absent = extractRtcStatsSummary(makeStats([
      outVideoStat("out-n", 1000, 1, 100),
      inVideoStat("in-n", 1000, 0.5, 50),
    ]))
    expect(absent.hwEncoder).toBeNull()
    expect(absent.hwDecoder).toBeNull()
  })
  it("computes inbound audio concealment percent/events and jitter buffer delay in ms", () => {
    const first = extractRtcStatsSummary(makeStats([inAudioStat("in-a", 1000, 100, 1000, 2, 1, 100)]))
    expect(first.audioConcealmentRatio).toBeNull()
    expect(first.audioConcealmentEventsDelta).toBe(0)
    expect(first.audioJitterBufferDelayMs).toBeNull()
    const second = extractRtcStatsSummary(
      makeStats([inAudioStat("in-a", 2000, 150, 2000, 5, 1.5, 150)]), first.nextState,
    )
    expect(second.audioConcealmentRatio).toBe(5)
    expect(second.audioConcealmentEventsDelta).toBe(3)
    expect(second.audioJitterBufferDelayMs).toBe(10)
  })
  it("keeps audioConcealmentRatio null when totalSamplesReceived is present without concealedSamples", () => {
    const first = extractRtcStatsSummary(makeStats([
      { id: "in-a", type: "inbound-rtp", kind: "audio", timestamp: 1000, totalSamplesReceived: 1000, bytesReceived: 1000 },
    ]))
    const second = extractRtcStatsSummary(makeStats([
      { id: "in-a", type: "inbound-rtp", kind: "audio", timestamp: 2000, totalSamplesReceived: 2000, bytesReceived: 2000 },
    ]), first.nextState)
    expect(second.audioConcealmentRatio).toBeNull()
  })
  it("collectRoomStatsSnapshot carries perf fields across pub/sub samples", async () => {
    const bundle = createRoom({
      pubStats: [outVideoStat("out-v", 1000, 1, 100)],
      subStats: [inVideoStat("in-v", 1000, 0.5, 50), inAudioStat("in-a", 1000, 100, 1000, 1, 1, 100)],
    })
    const first = await collectRoomStatsSnapshot(bundle.room)
    expect(first.encodeMsPerFrame).toBeNull()
    expect(first.decodeMsPerFrame).toBeNull()
    expect(first.audioConcealmentRatio).toBeNull()
    bundle.setPubStats([outVideoStat("out-v", 2000, 1.2, 110, { powerEfficientEncoder: true })])
    bundle.setSubStats([
      inVideoStat("in-v", 2000, 0.65, 80, { powerEfficientDecoder: true }),
      inAudioStat("in-a", 2000, 150, 2000, 3, 1.5, 150),
    ])
    const second = await collectRoomStatsSnapshot(bundle.room, first.nextState)
    expect(second.encodeMsPerFrame).toBe(20)
    expect(second.decodeMsPerFrame).toBe(5)
    expect(second.hwEncoder).toBe(true)
    expect(second.hwDecoder).toBe(true)
    expect(second.audioConcealmentRatio).toBe(5)
    expect(second.audioConcealmentEventsDelta).toBe(2)
    expect(second.audioJitterBufferDelayMs).toBe(10)
  })
  it("keeps single-PC subIceType equal to pubIceType (ROOM-02)", async () => {
    const bundle = createRoom({
      singlePc: true,
      pubStats: [
        { id: "lc", type: "local-candidate", candidateType: "relay", protocol: "udp" },
        { id: "pair", type: "candidate-pair", nominated: true, state: "succeeded", localCandidateId: "lc", currentRoundTripTime: 0.03 },
      ],
    })
    const summary = await collectRoomStatsSnapshot(bundle.room)
    expect(summary.pubIceType).toBe("relay_udp")
    expect(summary.subIceType).toBe("relay_udp")
    expect(summary.iceType).toBe("relay_udp")
    expect(summary.subscriber).toBeNull()
  })
  it("excludes static screen_in freeze deltas from freezeCountDelta (ROOM-03)", async () => {
    const screenPub = { trackSid: "track-screen", source: "screen_share", isSubscribed: true }
    const remoteParticipants = new Map([["remote-1", { trackPublications: new Map([["track-screen", screenPub]]) }]])
    const bundle = createRoom({
      remoteParticipants,
      subStats: [{ id: "stat-screen", type: "inbound-rtp", kind: "video", trackIdentifier: "track-screen", timestamp: 1000, freezeCount: 0, totalFreezeDuration: 0 }],
    })
    const first = await collectRoomStatsSnapshot(bundle.room)
    bundle.setSubStats([{ id: "stat-screen", type: "inbound-rtp", kind: "video", trackIdentifier: "track-screen", timestamp: 2000, freezeCount: 5, totalFreezeDuration: 2.5 }])
    const second = await collectRoomStatsSnapshot(bundle.room, first.nextState)
    expect(second.freezeCountDelta).toBe(0)
    expect(second.freezeDurMsDelta).toBe(0)
    expect(second.screenFreezeCountDelta).toBe(5)
    expect(second.screenFreezeDurMsDelta).toBe(2500)
  })
})
describe("sanitizeTelemetrySnapshot perf bounds", () => {
  it("clamps bounds and preserves null on unsupported fields", () => {
    const out = sanitizeTelemetrySnapshot({
      encodeMsPerFrame: null, decodeMsPerFrame: null, droppedVideoFrameRatio: 250,
      audioConcealmentRatio: -5, lossPct: 150, jsHeapMb: 40000,
      activeVideoElements: 999, activeCanvasElements: -4, abnormalReloadDelta: 1000,
      inpMs: null, uiFps: null,
    })
    expect(out.droppedVideoFrameRatio).toBe(100)
    expect(out.audioConcealmentRatio).toBe(0)
    expect(out.lossPct).toBe(100)
    expect(out.jsHeapMb).toBe(32768)
    expect(out.activeVideoElements).toBe(500)
    expect(out.activeCanvasElements).toBe(0)
    expect(out.abnormalReloadDelta).toBe(100)
    expect(out.encodeMsPerFrame).toBeNull()
    expect(out.decodeMsPerFrame).toBeNull()
    expect(out.inpMs).toBeNull()
    expect(out.uiFps).toBeNull()
  })
  it("strips NaN/Infinity to null or int defaults and clamps lower bounds", () => {
    const out = sanitizeTelemetrySnapshot({
      lossPct: -10, audioConcealmentRatio: 150, droppedVideoFrameRatio: -1,
      jsHeapMb: -4, activeVideoElements: -2, activeCanvasElements: 900, abnormalReloadDelta: -5,
      uiFps: NaN, inpMs: Infinity, encodeMsPerFrame: -Infinity, decodeMsPerFrame: NaN,
      longTaskCount: NaN, longTaskTimeMs: Infinity, sampleWindowMs: NaN,
    })
    expect(out.lossPct).toBe(0)
    expect(out.audioConcealmentRatio).toBe(100)
    expect(out.droppedVideoFrameRatio).toBe(0)
    expect(out.jsHeapMb).toBe(0)
    expect(out.activeVideoElements).toBe(0)
    expect(out.activeCanvasElements).toBe(500)
    expect(out.abnormalReloadDelta).toBe(0)
    expect(out.uiFps).toBeNull()
    expect(out.inpMs).toBeNull()
    expect(out.encodeMsPerFrame).toBeNull()
    expect(out.decodeMsPerFrame).toBeNull()
    expect(out.longTaskCount).toBe(0)
    expect(out.longTaskTimeMs).toBe(0)
    expect(out.sampleWindowMs).toBe(0)
  })
})
describe("isAnomalySession perf thresholds", () => {
  const healthy = { deviceTier: "mid", uiFps: 60, droppedVideoFrameRatio: 1, audioConcealmentRatio: 0.5, abnormalReloadDelta: 0, abnormalReloadCount: 0 }
  it("flags each perf anomaly condition", () => {
    expect(isAnomalySession({ ...healthy, deviceTier: "low" })).toBe(true)
    expect(isAnomalySession({ ...healthy, uiFps: 20 })).toBe(true)
    expect(isAnomalySession({ ...healthy, droppedVideoFrameRatio: 5.1 })).toBe(true)
    expect(isAnomalySession({ ...healthy, audioConcealmentRatio: 2.1 })).toBe(true)
    expect(isAnomalySession({ ...healthy, abnormalReloadDelta: 1 })).toBe(true)
    expect(isAnomalySession({ ...healthy, abnormalReloadCount: 1 })).toBe(true)
  })
  it("returns false for healthy mid/high, threshold boundaries and null metrics", () => {
    expect(isAnomalySession(healthy)).toBe(false)
    expect(isAnomalySession({ ...healthy, deviceTier: "high" })).toBe(false)
    expect(isAnomalySession({ deviceTier: "unknown", uiFps: 25, droppedVideoFrameRatio: 5, audioConcealmentRatio: 2, abnormalReloadDelta: 0, abnormalReloadCount: 0 })).toBe(false)
    expect(isAnomalySession({ deviceTier: "unknown", uiFps: null, droppedVideoFrameRatio: null, audioConcealmentRatio: null, abnormalReloadDelta: null, abnormalReloadCount: null })).toBe(false)
  })
})
describe("useCallTelemetry perf integration", () => {
  it("keeps 10s sampling and 30s flush running while hidden in native PiP without resetting reconnectCount (ROOM-10)", async () => {
    const bundle = createRoom()
    const fetchMock = okFetch()
    setVisibility("hidden")
    const props = { ...hookProps(bundle, fetchMock, { telemetryConfig: {} }), isNativePiP: true }
    const { api, rerender } = await renderTelemetry(props)
    await act(async () => {
      bundle.room.emit(RoomEvent.Reconnecting)
      bundle.room.emit(RoomEvent.Reconnecting)
    })
    for (let i = 0; i < 30; i += 1) await advance(1000)
    expect(bundle.pub.getStats).toHaveBeenCalledTimes(3)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const callsWhileHiddenPip = bundle.pub.getStats.mock.calls.length
    await rerender({ ...props, isNativePiP: false })
    for (let i = 0; i < 30; i += 1) await advance(1000)
    expect(bundle.pub.getStats).toHaveBeenCalledTimes(callsWhileHiddenPip)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await act(async () => { await api.current.flushNow() })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const { body, init } = lastBody(fetchMock)
    expect(body.reconnectCount).toBe(2)
    expect(init.keepalive).toBe(true)
  })
  it("keeps unsupported memory/INP/video-quality APIs null instead of 0", async () => {
    defineMemory(undefined)
    vi.stubGlobal("PerformanceObserver", class {
      constructor(cb) { this.cb = cb }
      observe(options) { if (options?.type === "event") throw new TypeError("event entry unsupported") }
      disconnect() {}
    })
    const video = document.createElement("video")
    Object.defineProperty(video, "getVideoPlaybackQuality", { configurable: true, value: undefined })
    const bundle = createRoom()
    const fetchMock = okFetch()
    const { api } = await renderTelemetry(hookProps(bundle, fetchMock))
    container.appendChild(video)
    await advance(1000)
    const latest = api.current.getLatestStats()
    expect(latest.jsHeapMb).toBeNull()
    expect(latest.inpMs).toBeNull()
    expect(latest.droppedVideoFrameRatio).toBeNull()
    expect(latest.activeVideoElements).toBe(1)
    await act(async () => { await api.current.flushNow() })
    const snapshot = lastBody(fetchMock).body.snapshots[0]
    expect(snapshot.jsHeapMb).toBeNull()
    expect(snapshot.inpMs).toBeNull()
    expect(snapshot.droppedVideoFrameRatio).toBeNull()
  })
  it("accumulates longTaskCount, maxLongTaskMs, longTaskTimeMs and sampleWindowMs", async () => {
    const po = installPerformanceObserver()
    const bundle = createRoom()
    const fetchMock = okFetch()
    const { api } = await renderTelemetry(hookProps(bundle, fetchMock))
    act(() => { po.push("longtask", [{ duration: 120 }, { duration: 260 }]) })
    await advance(1000)
    const latest = api.current.getLatestStats()
    expect(latest.longTaskCount).toBe(2)
    expect(latest.maxLongTaskMs).toBe(260)
    expect(latest.longTaskTimeMs).toBe(380)
    expect(latest.sampleWindowMs).toBe(1000)
    await act(async () => { await api.current.flushNow() })
    const snapshot = lastBody(fetchMock).body.snapshots[0]
    expect(snapshot.longTaskCount).toBe(2)
    expect(snapshot.maxLongTaskMs).toBe(260)
    expect(snapshot.longTaskTimeMs).toBe(380)
    expect(snapshot.sampleWindowMs).toBe(1000)
  })
  it("tracks max inpMs only from event entries with interactionId > 0", async () => {
    const po = installPerformanceObserver()
    const bundle = createRoom()
    const fetchMock = okFetch()
    const { api } = await renderTelemetry(hookProps(bundle, fetchMock))
    act(() => {
      po.push("event", [
        { interactionId: 0, duration: 999 },
        { interactionId: 5, duration: 80 },
        { interactionId: 7, duration: 140 },
        { interactionId: 9, duration: 60 },
      ])
    })
    await advance(1000)
    expect(api.current.getLatestStats().inpMs).toBe(140)
    await act(async () => { await api.current.flushNow() })
    expect(lastBody(fetchMock).body.snapshots[0].inpMs).toBe(140)
  })
  it("reports abnormalReloadDelta once and forces reporting with sampleRate 0", async () => {
    const sessionId = 42
    window.sessionStorage.setItem(HEARTBEAT_STORAGE_KEY, JSON.stringify({
      activeSessionId: sessionId, lastAliveAt: Date.now() - 5000, cleanLeave: false,
    }))
    const bundle = createRoom()
    const fetchMock = okFetch()
    const { api } = await renderTelemetry(hookProps(bundle, fetchMock, {
      sessionId, telemetryConfig: { sampleRate: 0, sampleIntervalMs: 1000 },
    }))
    await advance(1000)
    await advance(1000)
    await act(async () => { await api.current.flushNow() })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const { body } = lastBody(fetchMock)
    expect(body.snapshots).toHaveLength(2)
    expect(body.snapshots[0].abnormalReloadDelta).toBe(1)
    expect(body.snapshots[1].abnormalReloadDelta).toBe(0)
  })
  it("keeps cleanLeave false in sessionStorage on pagehide", async () => {
    const bundle = createRoom()
    const fetchMock = okFetch()
    await renderTelemetry(hookProps(bundle, fetchMock, { telemetryConfig: {} }))
    await act(async () => { window.dispatchEvent(new Event("pagehide")); await flushMicrotasks() })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][1].keepalive).toBe(true)
    expect(JSON.parse(window.sessionStorage.getItem(HEARTBEAT_STORAGE_KEY)).cleanLeave).toBe(false)
  })
  it("keeps cleanLeave false across beforeunload+Disconnected and bubble pagehide, while ignoring persisted pagehide", async () => {
    const b1 = createRoom(), f1 = okFetch()
    await renderTelemetry(hookProps(b1, f1, { telemetryConfig: {} }))
    await act(async () => { window.dispatchEvent(new Event("beforeunload")); b1.room.emit(RoomEvent.Disconnected); await flushMicrotasks() })
    expect(f1).toHaveBeenCalledTimes(1)
    expect(JSON.parse(window.sessionStorage.getItem(HEARTBEAT_STORAGE_KEY)).cleanLeave).toBe(false)

    const b2 = createRoom(), f2 = okFetch()
    const { api: api2 } = await renderTelemetry(hookProps(b2, f2, { sessionId: 43, telemetryConfig: {} }))
    await act(async () => { window.dispatchEvent(Object.assign(new Event("pagehide"), { persisted: true })); await flushMicrotasks() })
    expect(f2).not.toHaveBeenCalled()
    await act(async () => { await api2.current.flushNow({ cleanLeave: true }) })
    expect(f2).toHaveBeenCalledTimes(1)
    expect(JSON.parse(window.sessionStorage.getItem(HEARTBEAT_STORAGE_KEY)).cleanLeave).toBe(true)

    const b3 = createRoom(), f3 = okFetch()
    const { api: api3 } = await renderTelemetry(hookProps(b3, f3, { sessionId: 44, telemetryConfig: {} }))
    const bubbleLeave = () => { void api3.current.flushNow({ cleanLeave: true }) }
    window.addEventListener("pagehide", bubbleLeave)
    try {
      await act(async () => { window.dispatchEvent(new Event("pagehide")); await flushMicrotasks() })
      expect(f3).toHaveBeenCalledTimes(1)
      expect(JSON.parse(window.sessionStorage.getItem(HEARTBEAT_STORAGE_KEY)).cleanLeave).toBe(false)
    } finally { window.removeEventListener("pagehide", bubbleLeave) }
    const b4 = createRoom(), f4 = okFetch()
    const { api: api4 } = await renderTelemetry(hookProps(b4, f4, { sessionId: 45, telemetryConfig: {} }))
    await act(async () => { window.dispatchEvent(new Event("beforeunload")); window.dispatchEvent(new Event("pageshow")); await api4.current.flushNow({ cleanLeave: true }) })
    expect(JSON.parse(window.sessionStorage.getItem(HEARTBEAT_STORAGE_KEY)).cleanLeave).toBe(true)
    const b5 = createRoom({ pubStats: [{ id: "o", type: "outbound-rtp", kind: "video", totalEncodeTime: 0.1, framesEncoded: 10, timestamp: 1000 }] }), f5 = okFetch()
    const { api: api5 } = await renderTelemetry(hookProps(b5, f5, { sessionId: 46, telemetryConfig: { sampleIntervalMs: 1000 } }))
    await advance(1000)
    b5.setPubStats([{ id: "o", type: "outbound-rtp", kind: "video", totalEncodeTime: 0.26, framesEncoded: 20, timestamp: 2000 }])
    await advance(1000)
    b5.room.engine.pcManager.publisher.getStats = vi.fn().mockRejectedValue(new Error("boom"))
    b5.room.engine.pcManager.subscriber.getStats = vi.fn().mockRejectedValue(new Error("boom"))
    await advance(1000)
    await act(async () => { await api5.current.flushNow() })
    const snaps = lastBody(f5).body.snapshots
    expect(snaps[1].encodeMsPerFrame).toBe(16)
    expect(snaps[2].encodeMsPerFrame).toBeNull()
  })
  it("flushNow({ keepalive: true, cleanLeave: true }) marks heartbeat cleanLeave true", async () => {
    const bundle = createRoom()
    const fetchMock = okFetch()
    const { api } = await renderTelemetry(hookProps(bundle, fetchMock, { telemetryConfig: {} }))
    await act(async () => { await api.current.flushNow({ keepalive: true, cleanLeave: true }) })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][1].keepalive).toBe(true)
    expect(JSON.parse(window.sessionStorage.getItem(HEARTBEAT_STORAGE_KEY)).cleanLeave).toBe(true)
  })
  it("exposes compute/UI/memory/device fields from getLatestStats", async () => {
    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36",
      platform: "Win32", hardwareConcurrency: 8, deviceMemory: 8, maxTouchPoints: 0,
    })
    defineMemory({ usedJSHeapSize: 5 * 1048576 })
    const po = installPerformanceObserver()
    const bundle = createRoom({
      pubStats: [outVideoStat("out-v", 1000, 1, 100)],
      subStats: [inVideoStat("in-v", 1000, 0.5, 50), inAudioStat("in-a", 1000, 100, 1000, 1, 1, 100)],
    })
    const fetchMock = okFetch()
    const video = document.createElement("video")
    let qualityCalls = 0
    Object.defineProperty(video, "getVideoPlaybackQuality", { configurable: true, value: () => {
      qualityCalls += 1
      return qualityCalls === 1 ? { totalVideoFrames: 100, droppedVideoFrames: 2 } : { totalVideoFrames: 200, droppedVideoFrames: 7 }
    } })
    const rafQueue = []
    let fakeNow = 0
    let rafId = 0
    const originalRaf = window.requestAnimationFrame
    const originalCancelRaf = window.cancelAnimationFrame
    window.requestAnimationFrame = (cb) => { rafQueue.push(cb); rafId += 1; return rafId }
    window.cancelAnimationFrame = () => {}
    const nowSpy = vi.spyOn(performance, "now").mockImplementation(() => fakeNow)
    const driveBurst = () => {
      let steps = 0
      while (rafQueue.length > 0 && steps < 70) {
        fakeNow += 1000 / 60
        rafQueue.shift()(fakeNow)
        steps += 1
      }
    }
    try {
      const { api } = await renderTelemetry(hookProps(bundle, fetchMock))
      container.appendChild(video)
      container.appendChild(document.createElement("canvas"))
      container.appendChild(document.createElement("canvas"))
      driveBurst()
      await advance(1000)
      driveBurst()
      bundle.setPubStats([outVideoStat("out-v", 2000, 1.2, 110, { powerEfficientEncoder: true })])
      bundle.setSubStats([
        inVideoStat("in-v", 2000, 0.65, 80, { powerEfficientDecoder: true }),
        inAudioStat("in-a", 2000, 150, 2000, 3, 1.5, 150),
      ])
      act(() => { po.push("event", [{ interactionId: 1, duration: 75 }]) })
      await advance(1000)
      const latest = api.current.getLatestStats()
      expect(latest.deviceTier).toBe("high")
      expect(latest.osFamily).toBe("windows")
      expect(latest.browserFamily).toBe("chrome")
      expect(latest.encodeMsPerFrame).toBe(20)
      expect(latest.decodeMsPerFrame).toBe(5)
      expect(latest.droppedVideoFrameRatio).toBe(5)
      expect(latest.audioConcealmentRatio).toBe(5)
      expect(latest.inpMs).toBe(75)
      expect(latest.uiFps).toBe(60)
      expect(latest.jsHeapMb).toBe(5)
      expect(latest.activeVideoElements).toBe(1)
      expect(latest.activeCanvasElements).toBe(2)
      expect(latest.activeFeaturesMask).toBe(0)
    } finally {
      nowSpy.mockRestore()
      if (originalRaf === undefined) delete window.requestAnimationFrame
      else window.requestAnimationFrame = originalRaf
      if (originalCancelRaf === undefined) delete window.cancelAnimationFrame
      else window.cancelAnimationFrame = originalCancelRaf
    }
  })
  it("sets ACTIVE_FEATURE_BITS.WATCH_TOGETHER from watchTogetherActiveRef without re-rendering", async () => {
    const bundle = createRoom()
    const fetchMock = okFetch()
    const watchTogetherActiveRef = { current: false }
    const { api, getRenders } = await renderTelemetry(hookProps(bundle, fetchMock, { watchTogetherActiveRef }))
    const rendersBefore = getRenders()
    watchTogetherActiveRef.current = true
    await advance(1000)
    await act(async () => { await api.current.flushNow() })
    expect(getRenders()).toBe(rendersBefore)
    const { body } = lastBody(fetchMock)
    expect(body.activeFeaturesMask & ACTIVE_FEATURE_BITS.WATCH_TOGETHER).toBe(ACTIVE_FEATURE_BITS.WATCH_TOGETHER)
    expect(body.activeFeaturesMask).toBe(ACTIVE_FEATURE_BITS.WATCH_TOGETHER)
  })
})
