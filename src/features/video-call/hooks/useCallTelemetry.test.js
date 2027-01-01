// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { RoomEvent, Track } from "livekit-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useCallTelemetry } from "./useCallTelemetry"
import { useUplinkGuard } from "./useUplinkGuard"
import {
  MAX_BATCH_SNAPSHOTS,
  MAX_PAYLOAD_BYTES,
  buildTelemetryBatchPayload,
  collectRoomStatsSnapshot,
  detectClientPlatform,
  extractRtcStatsSummary,
  getOrCreateClientInstanceId,
  isAnomalySession,
} from "../utils/callTelemetryUtils"

const flushMicrotasks = async () => {
  for (let i = 0; i < 6; i += 1) await Promise.resolve()
}

const makeStats = (entries) => new Map(entries.map((s, i) => [String(s.id ?? i), s]))

const okFetch = () => vi.fn(async () => ({ ok: true, status: 200 }))

const createFakePc = (initial = "new") => {
  let state = initial
  const listeners = new Set()
  return {
    get iceConnectionState() { return state },
    addEventListener: vi.fn((type, fn) => { if (type === "iceconnectionstatechange") listeners.add(fn) }),
    removeEventListener: vi.fn((type, fn) => listeners.delete(fn)),
    setState(next) { state = next; for (const fn of [...listeners]) fn() },
  }
}

const createTelemetryRoom = ({ pc = null, localParticipant = {} } = {}) => {
  let pubStats = []
  let subStats = []
  const handlers = new Map()
  const pub = { getStats: vi.fn(async () => makeStats(pubStats)) }
  const sub = { getStats: vi.fn(async () => makeStats(subStats)) }
  if (pc) pub.pc = pc
  const room = {
    on: vi.fn((event, handler) => {
      if (!handlers.has(event)) handlers.set(event, new Set())
      handlers.get(event).add(handler)
    }),
    off: vi.fn((event, handler) => handlers.get(event)?.delete(handler)),
    emit: (event, ...args) => { for (const h of [...(handlers.get(event) ?? [])]) h(...args) },
    localParticipant: { connectionQuality: "good", ...localParticipant },
    remoteParticipants: new Map(),
    engine: { pcManager: { publisher: pub, subscriber: sub } },
  }
  return {
    room, pub, sub,
    setPubStats: (next) => { pubStats = next },
    setSubStats: (next) => { subStats = next },
  }
}

const relayStats = (protocol) => [
  { id: "lc", type: "local-candidate", candidateType: "relay", protocol, relayProtocol: protocol },
  { id: "pair", type: "candidate-pair", nominated: true, state: "succeeded", localCandidateId: "lc", currentRoundTripTime: 0.05 },
]

let container
let root
let performanceObserverStub = null

const installPerformanceObserver = () => {
  let callback = null
  const original = globalThis.PerformanceObserver
  globalThis.PerformanceObserver = class FakePerformanceObserver {
    constructor(cb) { callback = cb }
    observe() {}
    disconnect() {}
  }
  performanceObserverStub = {
    push(entries) { callback?.({ getEntries: () => entries }) },
    restore() { if (original === undefined) delete globalThis.PerformanceObserver; else globalThis.PerformanceObserver = original },
  }
  return performanceObserverStub
}

const setVisibility = (value) => {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => value })
}

const advance = async (ms) => {
  await act(async () => {
    vi.advanceTimersByTime(ms)
    await flushMicrotasks()
  })
}

const renderTelemetry = async (props) => {
  const api = { current: null }
  let renders = 0
  const handleMount = (nextApi) => { api.current = nextApi }
  const onRender = () => { renders += 1 }
  function Harness({ hookProps, onMount }) {
    const telemetryApi = useCallTelemetry(hookProps)
    React.useEffect(() => { onMount(telemetryApi) }, [onMount, telemetryApi])
    return null
  }
  await act(async () => {
    root.render(
      React.createElement(
        React.Profiler,
        { id: "telemetry", onRender },
        React.createElement(Harness, { hookProps: props, onMount: handleMount }),
      ),
    )
  })
  return { api, getRenders: () => renders }
}

const lastBody = (fetchMock, callIndex = fetchMock.mock.calls.length - 1) => {
  const init = fetchMock.mock.calls[callIndex][1]
  return { init, body: JSON.parse(init.body) }
}

const collectKeys = (value, out = []) => {
  if (Array.isArray(value)) value.forEach((v) => collectKeys(v, out))
  else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) { out.push(k); collectKeys(v, out) }
  }
  return out
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"))
  performanceObserverStub = null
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
  performanceObserverStub?.restore()
  delete document.visibilityState
  delete window.catspeakDesktop
  container.remove()
})

describe("useCallTelemetry", () => {
  it("batches up to 3 snapshots and flushes on the 30s interval with bearer auth", async () => {
    const bundle = createTelemetryRoom()
    const fetchMock = okFetch()
    await renderTelemetry({
      room: bundle.room, sessionId: 42, authToken: "tok-abc",
      telemetryConfig: { sampleIntervalMs: 1000 }, fetchImpl: fetchMock,
    })
    for (let i = 0; i < 30; i += 1) await advance(1000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toMatch(/\/livekit\/telemetry$/)
    expect(init.method).toBe("POST")
    expect(init.headers.Authorization).toBe("Bearer tok-abc")
    expect(init.headers["Content-Type"]).toBe("application/json")
    const body = JSON.parse(init.body)
    expect(body.sessionId).toBe(42)
    expect(body.snapshots).toHaveLength(MAX_BATCH_SNAPSHOTS)
    expect(new TextEncoder().encode(init.body).length).toBeLessThanOrEqual(MAX_PAYLOAD_BYTES)
  })

  it("flushes with keepalive on RoomEvent.Disconnected and latches after success", async () => {
    const bundle = createTelemetryRoom()
    const fetchMock = okFetch()
    const { api } = await renderTelemetry({ room: bundle.room, sessionId: 42, authToken: "tok", telemetryConfig: {}, fetchImpl: fetchMock })
    await act(async () => { bundle.room.emit(RoomEvent.Disconnected); await flushMicrotasks() })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][1].keepalive).toBe(true)
    await act(async () => { bundle.room.emit(RoomEvent.Disconnected); await flushMicrotasks() })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(typeof api.current.flushNow).toBe("function")
  })

  it("flushes with keepalive on pagehide", async () => {
    const bundle = createTelemetryRoom()
    const fetchMock = okFetch()
    await renderTelemetry({ room: bundle.room, sessionId: 42, authToken: "tok", telemetryConfig: {}, fetchImpl: fetchMock })
    await act(async () => { window.dispatchEvent(new Event("pagehide")); await flushMicrotasks() })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][1].keepalive).toBe(true)
  })

  it("retries final flush after throw/5xx and only latches on success or 403", async () => {
    const bundle = createTelemetryRoom()
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new Error("network down"))
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValue({ ok: true, status: 200 })
    await renderTelemetry({ room: bundle.room, sessionId: 42, authToken: "tok", telemetryConfig: {}, fetchImpl: fetchMock })
    for (let i = 0; i < 3; i += 1) {
      await act(async () => { bundle.room.emit(RoomEvent.Disconnected); await flushMicrotasks() })
    }
    expect(fetchMock).toHaveBeenCalledTimes(3)
    await act(async () => { bundle.room.emit(RoomEvent.Disconnected); await flushMicrotasks() })
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it("guards concurrent final flushes with an in-flight latch", async () => {
    const bundle = createTelemetryRoom()
    let resolveFetch
    const fetchMock = vi.fn(() => new Promise((resolve) => { resolveFetch = resolve }))
    await renderTelemetry({ room: bundle.room, sessionId: 42, authToken: "tok", telemetryConfig: {}, fetchImpl: fetchMock })
    await act(async () => {
      bundle.room.emit(RoomEvent.Disconnected)
      bundle.room.emit(RoomEvent.Disconnected)
      await flushMicrotasks()
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await act(async () => { resolveFetch({ ok: true, status: 200 }); await flushMicrotasks() })
    await act(async () => { bundle.room.emit(RoomEvent.Disconnected); await flushMicrotasks() })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("pauses sampling and periodic flush while hidden and resumes when visible", async () => {
    const bundle = createTelemetryRoom()
    const fetchMock = okFetch()
    await renderTelemetry({ room: bundle.room, sessionId: 42, authToken: "tok", telemetryConfig: {}, fetchImpl: fetchMock })
    setVisibility("hidden")
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); await flushMicrotasks() })
    await advance(65000)
    expect(bundle.pub.getStats).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
    setVisibility("visible")
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); await flushMicrotasks() })
    expect(bundle.pub.getStats).toHaveBeenCalledTimes(1)
    for (let i = 0; i < 3; i += 1) await advance(10000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(bundle.pub.getStats.mock.calls.length).toBeGreaterThan(1)
  })

  it("sends 0 requests when telemetryConfig.enabled is false", async () => {
    const bundle = createTelemetryRoom()
    const fetchMock = okFetch()
    const { api } = await renderTelemetry({
      room: bundle.room, sessionId: 42, authToken: "tok",
      telemetryConfig: { enabled: false }, fetchImpl: fetchMock,
    })
    await advance(90000)
    await act(async () => { await api.current.flushNow() })
    expect(bundle.pub.getStats).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("sends 0 requests for a healthy session when sampleRate is 0", async () => {
    const bundle = createTelemetryRoom()
    const fetchMock = okFetch()
    const { api } = await renderTelemetry({
      room: bundle.room, sessionId: 42, authToken: "tok",
      telemetryConfig: { sampleRate: 0 }, fetchImpl: fetchMock,
    })
    for (let i = 0; i < 9; i += 1) await advance(10000)
    await act(async () => { await api.current.flushNow() })
    expect(bundle.pub.getStats.mock.calls.length).toBeGreaterThan(0)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    {
      name: "uplinkTier >= 1",
      trigger: async ({ api }) => { await act(async () => { api.current.ingestUplinkSample({ uplinkTier: 1 }) }) },
    },
    {
      name: "connectionQuality poor",
      trigger: async ({ room }) => {
        await act(async () => { room.emit(RoomEvent.ConnectionQualityChanged, "poor", room.localParticipant) })
      },
    },
    {
      name: "connectionQuality lost",
      trigger: async ({ room }) => {
        await act(async () => { room.emit(RoomEvent.ConnectionQualityChanged, "lost", room.localParticipant) })
      },
    },
    {
      name: "iceType relay_udp",
      trigger: async ({ setPubStats }) => { setPubStats(relayStats("udp")); await advance(10000) },
    },
    {
      name: "iceType relay_tcp_tls",
      trigger: async ({ setPubStats }) => { setPubStats(relayStats("tcp")); await advance(10000) },
    },
    {
      name: "participantCount > 25",
      mount: { participantCount: 26 },
      trigger: async () => {},
    },
  ])("anomaly overrides sampleRate 0: $name", async ({ trigger, mount = {} }) => {
    const bundle = createTelemetryRoom()
    const fetchMock = okFetch()
    const { api } = await renderTelemetry({
      room: bundle.room, sessionId: 42, authToken: "tok",
      telemetryConfig: { sampleRate: 0 }, fetchImpl: fetchMock, ...mount,
    })
    await trigger({ api, room: bundle.room, setPubStats: bundle.setPubStats })
    await act(async () => { await api.current.flushNow() })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("strips IP/port/foundation/SDP/email/usernameFragment/unknown keys from the POST body", async () => {
    const bundle = createTelemetryRoom()
    const fetchMock = okFetch()
    const rawStats = (bytesSent, framesSent, ts) => [
      { id: "cand-l", type: "local-candidate", candidateType: "host", protocol: "udp", ip: "103.200.22.189", address: "2001:db8::1", port: 54321, foundation: "987654", usernameFragment: "frag-SECRET-abc", url: "https://evil.example" },
      { id: "cand-r", type: "remote-candidate", candidateType: "host", protocol: "udp", ip: "103.200.22.190", address: "2001:db8::2", port: 54322, foundation: "987655", usernameFragment: "frag-SECRET-def" },
      { id: "pair", type: "candidate-pair", nominated: true, state: "succeeded", localCandidateId: "cand-l", remoteCandidateId: "cand-r", currentRoundTripTime: 0.04 },
      { id: "codec-vp8", type: "codec", mimeType: "video/VP8" },
      {
        id: "out-1", type: "outbound-rtp", kind: "video", ssrc: 123456789, bytesSent, framesSent, timestamp: ts,
        frameWidth: 1280, frameHeight: 720, framesPerSecond: 24, codecId: "codec-vp8",
        ip: "103.200.22.189", address: "2001:db8::1", port: 54321, foundation: "987654",
        sdp: "v=0\r\no=- 123 2 IN IP4 103.200.22.189", email: "u@test.com",
        usernameFragment: "frag-SECRET-abc", unknownSecret: "LEAK-ME-NOT",
      },
    ]
    bundle.setPubStats(rawStats(10000, 10, 1000))
    const { api } = await renderTelemetry({ room: bundle.room, sessionId: 42, authToken: "tok", telemetryConfig: {}, fetchImpl: fetchMock })
    await advance(10000)
    bundle.setPubStats(rawStats(16000, 22, 2000))
    await advance(10000)
    await act(async () => { await api.current.flushNow() })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const rawBody = fetchMock.mock.calls[0][1].body
    const body = JSON.parse(rawBody)
    expect(body.snapshots.length).toBeGreaterThanOrEqual(2)
    const latest = body.snapshots[body.snapshots.length - 1]
    expect(latest.camOutKbps).toBe(48)
    expect(latest.camOutFps).toBe(24)
    expect(latest.iceType).toBe("direct_udp")
    expect(api.current.getLatestStats().camOutW).toBe(1280)
    expect(api.current.getLatestStats().camOutH).toBe(720)
    const forbiddenKeys = new Set(["ip", "address", "port", "foundation", "sdp", "email", "usernameFragment", "unknownSecret", "url", "ssrc", "codecId"])
    expect(collectKeys(body).filter((k) => forbiddenKeys.has(k))).toEqual([])
    for (const secret of ["103.200.22.189", "103.200.22.190", "2001:db8::1", "54321", "987654", "v=0", "u@test.com", "frag-SECRET", "LEAK-ME-NOT", "evil.example", "123456789"]) {
      expect(rawBody).not.toContain(secret)
    }
    const latestStats = api.current.getLatestStats()
    expect(JSON.stringify(latestStats)).not.toContain("103.200.22.189")
  })

  it.each([
    { name: "web", desktop: false, expected: "web" },
    { name: "desktop", desktop: true, expected: "desktop" },
  ])("detects platform=$expected for $name and emits a valid clientInstanceId", async ({ desktop, expected }) => {
    if (desktop) window.catspeakDesktop = { version: "1.0.0" }
    expect(detectClientPlatform()).toBe(expected)
    const bundle = createTelemetryRoom()
    const fetchMock = okFetch()
    const { api } = await renderTelemetry({ room: bundle.room, sessionId: 42, authToken: "tok", telemetryConfig: {}, fetchImpl: fetchMock })
    await act(async () => { await api.current.flushNow() })
    const { body } = lastBody(fetchMock)
    expect(body.platform).toBe(expected)
    expect(body.clientInstanceId).toMatch(/^[A-Za-z0-9_-]{8,64}$/)
    expect(body.clientInstanceId).toBe(getOrCreateClientInstanceId())
  })

  it("reuses effect/uplink timings, long tasks, counters, join metrics and keeps latestStats clean", async () => {
    const po = installPerformanceObserver()
    const pc = createFakePc("connected")
    const bundle = createTelemetryRoom({ pc })
    const fetchMock = okFetch()
    const effectsTimingRef = { current: { segP95Ms: 12.5 } }
    const uplinkMetricsRef = { current: { segP95Ms: 99, beautyAvgMs: 3.25 } }
    const subscriberPausedCountRef = { current: 4 }
    const joinMetricsRef = { current: { joinMs: 1500, firstRemoteVideoMs: 2200, autoRejoinCount: 2, joinStartedAt: Date.now() } }
    const { api } = await renderTelemetry({
      room: bundle.room, sessionId: 42, authToken: "tok", telemetryConfig: {}, fetchImpl: fetchMock,
      effectsTimingRef, uplinkMetricsRef, subscriberPausedCountRef, joinMetricsRef, hasBeauty: true,
    })
    act(() => { po.push([{ duration: 120 }, { duration: 260.5 }]) })
    await advance(10000)
    const latest = api.current.getLatestStats()
    expect(latest.longTaskCount).toBe(2)
    expect(latest.maxLongTaskMs).toBe(260.5)
    expect(latest.subscriberPausedCount).toBe(4)
    expect("publisher" in latest).toBe(false)
    expect("subscriber" in latest).toBe(false)
    expect("nextState" in latest).toBe(false)
    act(() => {
      pc.setState("checking")
      pc.setState("checking")
      pc.setState("completed")
      pc.setState("checking")
      pc.setState("connected")
      pc.setState("disconnected")
      pc.setState("checking")
      pc.setState("failed")
      pc.setState("checking")
      bundle.room.emit(RoomEvent.SignalReconnected)
      bundle.room.emit(RoomEvent.Reconnecting)
      bundle.room.emit(RoomEvent.Reconnecting)
    })
    await act(async () => { await api.current.flushNow() })
    const { body } = lastBody(fetchMock)
    expect(body.joinMs).toBe(1500)
    expect(body.firstRemoteVideoMs).toBe(2200)
    expect(body.autoRejoinCount).toBe(2)
    expect(body.reconnectCount).toBe(2)
    expect(body.iceRestartCount).toBe(4)
    expect(body.hasBeauty).toBe(true)
    const snapshot = body.snapshots[body.snapshots.length - 1]
    expect(snapshot.effectsSegP95Ms).toBe(12.5)
    expect(snapshot.effectsBeautyAvgMs).toBe(3.3)
    expect(snapshot.longTaskCount).toBe(2)
    expect(snapshot.maxLongTaskMs).toBe(260.5)
    expect(snapshot.subscriberPausedCount).toBe(4)
  })

  it("permanently disables periodic and final flushes after HTTP 403", async () => {
    const bundle = createTelemetryRoom()
    const fetchMock = vi.fn(async () => ({ ok: false, status: 403 }))
    const { api } = await renderTelemetry({
      room: bundle.room, sessionId: 42, authToken: "tok",
      telemetryConfig: { sampleIntervalMs: 1000, flushIntervalMs: 5000 }, fetchImpl: fetchMock,
    })
    for (let i = 0; i < 5; i += 1) await advance(1000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    for (let i = 0; i < 10; i += 1) await advance(1000)
    await act(async () => { await api.current.flushNow() })
    await act(async () => { bundle.room.emit(RoomEvent.Disconnected); await flushMicrotasks() })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("retains pending snapshots and skips periodic flushes during the HTTP 429 backoff window", async () => {
    const bundle = createTelemetryRoom()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 429 })
      .mockResolvedValue({ ok: true, status: 200 })
    await renderTelemetry({
      room: bundle.room, sessionId: 42, authToken: "tok",
      telemetryConfig: { sampleIntervalMs: 100000, flushIntervalMs: 10000 }, fetchImpl: fetchMock,
    })
    setVisibility("hidden")
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); await flushMicrotasks() })
    setVisibility("visible")
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); await flushMicrotasks() })
    await advance(10000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const first = lastBody(fetchMock).body
    expect(first.snapshots).toHaveLength(1)
    await advance(10000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await advance(10000)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const second = lastBody(fetchMock).body
    expect(second.snapshots).toEqual(first.snapshots)
  })

  it("resets counters, snapshots and the 403 disable latch when sessionId changes", async () => {
    const pc = createFakePc("connected")
    const bundle = createTelemetryRoom({ pc })
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 403 })
      .mockResolvedValue({ ok: true, status: 200 })
    const baseProps = {
      room: bundle.room, authToken: "tok",
      telemetryConfig: { sampleIntervalMs: 1000, flushIntervalMs: 5000 }, fetchImpl: fetchMock,
    }
    const first = await renderTelemetry({ ...baseProps, sessionId: 42 })
    await act(async () => { first.api.current.ingestUplinkSample({ rttMs: 20 }) })
    await act(async () => {
      bundle.room.emit(RoomEvent.Reconnecting)
      bundle.room.emit(RoomEvent.Reconnecting)
      pc.setState("checking")
    })
    for (let i = 0; i < 5; i += 1) await advance(1000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await act(async () => { await first.api.current.flushNow() })
    expect(fetchMock).toHaveBeenCalledTimes(1)

    const second = await renderTelemetry({ ...baseProps, sessionId: 43 })
    await act(async () => { await second.api.current.flushNow() })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const body = lastBody(fetchMock).body
    expect(body.sessionId).toBe(43)
    expect(body.reconnectCount).toBe(0)
    expect(body.iceRestartCount).toBe(0)
    expect(body.snapshots).toHaveLength(1)
  })

  it("ignores an in-flight sample that resolves after RoomEvent.Disconnected", async () => {
    const bundle = createTelemetryRoom()
    let resolveStats
    bundle.pub.getStats.mockImplementationOnce(() => new Promise((resolve) => { resolveStats = resolve }))
    const fetchMock = okFetch()
    const { api } = await renderTelemetry({
      room: bundle.room, sessionId: 42, authToken: "tok",
      telemetryConfig: { sampleIntervalMs: 1000 }, fetchImpl: fetchMock,
    })
    await advance(1000)
    expect(bundle.pub.getStats).toHaveBeenCalledTimes(1)
    await act(async () => { bundle.room.emit(RoomEvent.Disconnected); await flushMicrotasks() })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await act(async () => { resolveStats(makeStats(relayStats("udp"))); await flushMicrotasks() })
    expect(api.current.getLatestStats().iceType).toBe("unknown")
    await act(async () => { await api.current.flushNow() })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("lazily attaches, replaces and detaches the publisher ICE listener when pc is created after mount", async () => {
    const bundle = createTelemetryRoom()
    bundle.pub.pc = null
    const fetchMock = okFetch()
    const { api } = await renderTelemetry({
      room: bundle.room, sessionId: 42, authToken: "tok",
      telemetryConfig: { sampleIntervalMs: 1000 }, fetchImpl: fetchMock,
    })
    const firstPc = createFakePc("checking")
    bundle.pub.pc = firstPc
    await advance(1000)
    expect(firstPc.addEventListener).toHaveBeenCalledTimes(1)
    act(() => {
      firstPc.setState("connected")
      firstPc.setState("checking")
    })
    const secondPc = createFakePc("checking")
    bundle.pub.pc = secondPc
    await advance(1000)
    expect(firstPc.removeEventListener).toHaveBeenCalledWith("iceconnectionstatechange", expect.any(Function))
    expect(secondPc.addEventListener).toHaveBeenCalledTimes(1)
    const secondHandler = secondPc.addEventListener.mock.calls[0][1]
    act(() => {
      secondPc.setState("connected")
      secondPc.setState("checking")
    })
    await act(async () => { await api.current.flushNow() })
    expect(lastBody(fetchMock).body.iceRestartCount).toBe(2)
    await renderTelemetry({
      room: null, sessionId: null, authToken: "tok",
      telemetryConfig: { sampleIntervalMs: 1000 }, fetchImpl: fetchMock,
    })
    expect(secondPc.removeEventListener).toHaveBeenCalledWith("iceconnectionstatechange", secondHandler)
  })

  it("causes zero React re-renders across 2s uplink samples, 10s samples and 30s flush", async () => {
    const bundle = createTelemetryRoom()
    const fetchMock = okFetch()
    const props = { room: bundle.room, sessionId: 42, authToken: "tok", telemetryConfig: {}, fetchImpl: fetchMock }
    const { api, getRenders } = await renderTelemetry(props)
    expect(getRenders()).toBe(1)
    for (let i = 0; i < 4; i += 1) {
      await advance(2000)
      await act(async () => {
        api.current.ingestUplinkSample({ uplinkTier: 0, rttMs: 25 + i, camOutKbps: 400 + i, camOutFps: 24 })
      })
    }
    await advance(2000)
    await advance(20000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(getRenders()).toBe(1)
  })
})

describe("extractRtcStatsSummary simulcast aggregation", () => {
  it("sums kbps and takes max fps/resolution across outbound and inbound streams", () => {
    const prev = {
      "pub:l1": { ts: 1000, bytesSent: 1000, framesSent: 10 },
      "pub:l2": { ts: 1000, bytesSent: 2000, framesSent: 20 },
      "sub:r1": { ts: 1000, bytesReceived: 1000, framesDecoded: 10 },
      "sub:r2": { ts: 1000, bytesReceived: 3000, framesDecoded: 10 },
    }
    const pubReport = makeStats([
      { id: "l1", type: "outbound-rtp", kind: "video", bytesSent: 2000, framesSent: 25, timestamp: 2000, frameWidth: 320, frameHeight: 180, framesPerSecond: 15 },
      { id: "l2", type: "outbound-rtp", kind: "video", bytesSent: 3000, framesSent: 40, timestamp: 2000, frameWidth: 1280, frameHeight: 720, framesPerSecond: 30 },
    ])
    const pub = extractRtcStatsSummary(pubReport, prev, {
      scope: "pub", roleMap: new Map([["l1", "cam_out"], ["l2", "cam_out"]]),
    })
    expect(pub.camOutKbps).toBe(16)
    expect(pub.camOutFps).toBe(30)
    expect(pub.camOutW).toBe(1280)
    expect(pub.camOutH).toBe(720)
    const subReport = makeStats([
      { id: "r1", type: "inbound-rtp", kind: "video", bytesReceived: 2000, framesDecoded: 25, timestamp: 2000, frameWidth: 640, frameHeight: 360, framesPerSecond: 12 },
      { id: "r2", type: "inbound-rtp", kind: "video", bytesReceived: 5000, framesDecoded: 40, timestamp: 2000, frameWidth: 1920, frameHeight: 1080, framesPerSecond: 28 },
    ])
    const sub = extractRtcStatsSummary(subReport, prev, {
      scope: "sub", roleMap: new Map([["r1", "cam_in"], ["r2", "cam_in"]]),
    })
    expect(sub.camInKbps).toBe(24)
    expect(sub.camInFps).toBe(28)
    expect(sub.camInW).toBe(1920)
  })

  it("preserves null kbps/fps on the first sample without a delta baseline", () => {
    const report = makeStats([
      { id: "l1", type: "outbound-rtp", kind: "video", bytesSent: 2000, framesSent: 25, timestamp: 2000, frameWidth: 640, frameHeight: 360 },
      { id: "s1", type: "outbound-rtp", kind: "video", bytesSent: 500, framesSent: 5, timestamp: 2000, frameWidth: 1280, frameHeight: 720 },
    ])
    const summary = extractRtcStatsSummary(report, {}, {
      scope: "pub", roleMap: new Map([["l1", "cam_out"], ["s1", "screen_out"]]),
    })
    expect(summary.camOutKbps).toBeNull()
    expect(summary.camOutFps).toBeNull()
    expect(summary.camOutW).toBe(640)
    expect(summary.screenOutKbps).toBeNull()
    expect(summary.screenOutFps).toBeNull()
    expect(summary.screenSourceW).toBe(1280)
  })

  it("isAnomalySession flags each override condition and ignores healthy dimensions", () => {
    expect(isAnomalySession({ uplinkTier: 1 })).toBe(true)
    expect(isAnomalySession({ connectionQuality: "poor" })).toBe(true)
    expect(isAnomalySession({ connectionQuality: "lost" })).toBe(true)
    expect(isAnomalySession({ iceType: "relay_udp" })).toBe(true)
    expect(isAnomalySession({ iceType: "relay_tcp_tls" })).toBe(true)
    expect(isAnomalySession({ participantCount: 26 })).toBe(true)
    expect(isAnomalySession({ uplinkTier: 0, connectionQuality: "good", iceType: "direct_udp", participantCount: 25 })).toBe(false)
  })

  it("collectRoomStatsSnapshot maps remote screen_share and camera accurately on single PeerConnection", async () => {
    const pubStats = [
      { id: "lc", type: "local-candidate", candidateType: "host", protocol: "udp" },
      { id: "rc", type: "remote-candidate", candidateType: "host", protocol: "udp" },
      { id: "pair", type: "candidate-pair", nominated: true, state: "succeeded", localCandidateId: "lc", remoteCandidateId: "rc", currentRoundTripTime: 0.012 },
      { id: "codec-h264", type: "codec", mimeType: "video/H264" },
      { id: "codec-vp8", type: "codec", mimeType: "video/VP8" },
      {
        id: "out-cam", type: "outbound-rtp", kind: "video", trackIdentifier: "cam-out-sid", codecId: "codec-h264",
        timestamp: 2000, bytesSent: 50000, framesSent: 24, frameWidth: 1280, frameHeight: 720, framesPerSecond: 24,
      },
      {
        id: "in-screen", type: "inbound-rtp", kind: "video", trackIdentifier: "ss-in-sid", codecId: "codec-vp8",
        timestamp: 2000, bytesReceived: 80000, framesDecoded: 10, frameWidth: 1920, frameHeight: 1080, framesPerSecond: 10,
      },
    ]
    const makeSinglePcRoom = (remoteMap) => ({
      engine: { pcManager: { publisher: { getStats: vi.fn(async () => makeStats(pubStats)) } } },
      localParticipant: {
        getTrackPublication: (src) => (src === "camera" ? { trackSid: "cam-out-sid", source: "camera" } : null),
        videoTrackPublications: new Map([["cam-out-sid", { trackSid: "cam-out-sid", source: "camera" }]]),
      },
      remoteParticipants: remoteMap,
    })

    // Screen share only on single PC: must map to screenIn*, never camIn*, and mirror subIceType
    const screenOnlyRoom = makeSinglePcRoom(new Map([
      ["r1", {
        trackPublications: new Map([
          ["ss-in-sid", {
            trackSid: "ss-in-sid", source: "screen_share", isSubscribed: true,
            dimensions: { width: 1920, height: 1080 },
          }],
        ]),
      }],
    ]))
    const snap1 = await collectRoomStatsSnapshot(screenOnlyRoom, {})
    expect(snap1.screenInW).toBe(1920)
    expect(snap1.screenSourceW).toBe(1920)
    expect(snap1.screenCodec).toBe("vp8")
    expect(snap1.camInW).toBeNull()
    expect(snap1.camOutW).toBe(1280)
    expect(snap1.cameraCodec).toBe("h264")
    expect(snap1.pubIceType).toBe("direct_udp")
    expect(snap1.subIceType).toBe("direct_udp")

    // Simultaneous outgoing 1920x1032 + incoming 1726x1080 screen share:
    // screenSourceW must reflect the incoming remote track (1726), not local out (1920).
    const dualShareStats = [
      { id: "codec-vp8", type: "codec", mimeType: "video/VP8" },
      {
        id: "out-screen", type: "outbound-rtp", kind: "video", trackIdentifier: "ss-out-sid", codecId: "codec-vp8",
        timestamp: 2000, bytesSent: 90000, framesSent: 10, frameWidth: 1920, frameHeight: 1032, framesPerSecond: 10,
      },
      {
        id: "in-screen", type: "inbound-rtp", kind: "video", trackIdentifier: "ss-in-sid", codecId: "codec-vp8",
        timestamp: 2000, bytesReceived: 80000, framesDecoded: 10, frameWidth: 1726, frameHeight: 1080, framesPerSecond: 10,
      },
    ]
    const dualShareRoom = {
      engine: { pcManager: { publisher: { getStats: vi.fn(async () => makeStats(dualShareStats)) } } },
      localParticipant: {
        getTrackPublication: (src) => (src === "screen_share" ? { trackSid: "ss-out-sid", source: "screen_share" } : null),
        videoTrackPublications: new Map([["ss-out-sid", { trackSid: "ss-out-sid", source: "screen_share" }]]),
      },
      remoteParticipants: new Map([
        ["r1", {
          trackPublications: new Map([
            ["ss-in-sid", {
              trackSid: "ss-in-sid", source: "screen_share", isSubscribed: true,
              dimensions: { width: 1726, height: 1080 },
            }],
          ]),
        }],
      ]),
    }
    const dualSnap = await collectRoomStatsSnapshot(dualShareRoom, {})
    expect(dualSnap.screenInW).toBe(1726)
    expect(dualSnap.screenOutW).toBe(1920)
    expect(dualSnap.screenSourceW).toBe(1726)

    // Both remote camera and remote screen share on single PC: no cross-contamination
    pubStats.push({
      id: "in-cam", type: "inbound-rtp", kind: "video", trackIdentifier: "cam-in-sid", codecId: "codec-h264",
      timestamp: 2000, bytesReceived: 30000, framesDecoded: 20, frameWidth: 640, frameHeight: 360, framesPerSecond: 20,
    })
    const bothRoom = makeSinglePcRoom(new Map([
      ["r1", {
        trackPublications: new Map([
          ["ss-in-sid", { trackSid: "ss-in-sid", source: "screen_share", isSubscribed: true, dimensions: { width: 1920, height: 1080 } }],
          ["cam-in-sid", { trackSid: "cam-in-sid", source: "camera", isSubscribed: true }],
        ]),
      }],
    ]))
    const snap2 = await collectRoomStatsSnapshot(bothRoom, {})
    expect(snap2.screenInW).toBe(1920)
    expect(snap2.screenInFps).toBe(10)
    expect(snap2.camInW).toBe(640)
    expect(snap2.camInFps).toBe(20)
    expect(snap2.screenCodec).toBe("vp8")
    expect(snap2.cameraCodec).toBe("h264")
  })

  it("separates static screen_in freeze counts from camera freezeCountDelta", () => {
    const prev = {
      "pub:in-screen": { ts: 1000, bytesReceived: 10000, framesDecoded: 5, freezeCount: 2, totalFreezeDuration: 1.5 },
      "pub:in-cam": { ts: 1000, bytesReceived: 20000, framesDecoded: 30, freezeCount: 1, totalFreezeDuration: 0.4 },
    }
    const report = makeStats([
      { id: "in-screen", type: "inbound-rtp", kind: "video", trackIdentifier: "ss-in", ts: 2000, timestamp: 2000, bytesReceived: 12000, framesDecoded: 6, freezeCount: 7, totalFreezeDuration: 6.5 },
      { id: "in-cam", type: "inbound-rtp", kind: "video", trackIdentifier: "cam-in", ts: 2000, timestamp: 2000, bytesReceived: 40000, framesDecoded: 60, freezeCount: 3, totalFreezeDuration: 0.9 },
    ])
    const summary = extractRtcStatsSummary(report, prev, {
      scope: "pub",
      inRoleMap: new Map([["ss-in", "screen_in"], ["cam-in", "cam_in"]]),
    })
    expect(summary.screenFreezeCountDelta).toBe(5)
    expect(summary.screenFreezeDurMsDelta).toBe(5000)
    expect(summary.camFreezeCountDelta).toBe(2)
    expect(summary.camFreezeDurMsDelta).toBe(500)
    expect(summary.freezeCountDelta).toBe(2)
    expect(summary.freezeDurMsDelta).toBe(500)

    const screenOnlyReport = makeStats([
      { id: "in-screen", type: "inbound-rtp", kind: "video", trackIdentifier: "ss-in", timestamp: 2000, bytesReceived: 12000, framesDecoded: 6, freezeCount: 7, totalFreezeDuration: 6.5 },
    ])
    const screenOnlySummary = extractRtcStatsSummary(screenOnlyReport, prev, {
      scope: "pub",
      inRoleMap: new Map([["ss-in", "screen_in"]]),
    })
    expect(screenOnlySummary.screenFreezeCountDelta).toBe(5)
    expect(screenOnlySummary.screenFreezeDurMsDelta).toBe(5000)
    expect(screenOnlySummary.freezeCountDelta).toBe(0)
    expect(screenOnlySummary.freezeDurMsDelta).toBe(0)
  })
})

describe("buildTelemetryBatchPayload byte cap", () => {
  it("enforces <= 4096 bytes and drops oldest snapshots under a tighter cap", () => {
    expect(MAX_PAYLOAD_BYTES).toBe(4096)
    const batchArgs = {
      sessionId: 42, clientInstanceId: "client-ABC_12345", platform: "web", roomTier: "small",
      snapshots: [{ camOutKbps: 1 }, { camOutKbps: 2 }, { camOutKbps: 3 }],
    }
    const full = buildTelemetryBatchPayload(batchArgs)
    expect(full.snapshots).toHaveLength(3)
    expect(full.snapshots[0].camOutKbps).toBe(1)
    expect(full.snapshots[2].camOutKbps).toBe(3)
    expect(new TextEncoder().encode(JSON.stringify(full)).length).toBeLessThanOrEqual(MAX_PAYLOAD_BYTES)
    const single = buildTelemetryBatchPayload({ ...batchArgs, snapshots: [{ camOutKbps: 3 }] })
    const singleBytes = new TextEncoder().encode(JSON.stringify(single)).length
    const capped = buildTelemetryBatchPayload(batchArgs, singleBytes)
    expect(capped.snapshots).toHaveLength(1)
    expect(capped.snapshots[0].camOutKbps).toBe(3)
    expect(buildTelemetryBatchPayload(batchArgs, 10)).toBeNull()
  })
})

describe("useUplinkGuard onStatsSample piggyback", () => {
  it("fires during poll() with nulls on first poll, sums simulcast layers, max fps, and no extra getStats", async () => {
    let stats = [
      { id: "l1", type: "outbound-rtp", kind: "video", bytesSent: 1000, framesSent: 8, timestamp: 1000, nackCount: 0, packetsSent: 10 },
      { id: "l2", type: "outbound-rtp", kind: "video", bytesSent: 2000, framesSent: 8, timestamp: 1000, nackCount: 0, packetsSent: 10 },
    ]
    const sender = {
      getParameters: vi.fn(() => ({ encodings: [{ rid: "q", active: true }, { rid: "h", active: true }] })),
      setParameters: vi.fn(async () => {}),
      getStats: vi.fn(async () => makeStats(stats)),
    }
    const room = {
      localParticipant: {
        connectionQuality: "good",
        getTrackPublication: (source) => (source === Track.Source.Camera
          ? { source, track: { sender, mediaStreamTrack: { getSettings: () => ({ height: 720 }) } } }
          : null),
        setCameraEnabled: vi.fn(async () => {}),
      },
    }
    const onStatsSample = vi.fn()
    function Harness() {
      useUplinkGuard({ room, isCameraEnabled: true, pollIntervalMs: 2000, onStatsSample })
      return null
    }
    await act(async () => { root.render(React.createElement(Harness)) })
    await act(async () => { vi.advanceTimersByTime(2000); await flushMicrotasks() })
    expect(sender.getStats).toHaveBeenCalledTimes(1)
    expect(onStatsSample).toHaveBeenCalledTimes(1)
    const first = onStatsSample.mock.calls[0][0]
    expect(first.camOutKbps).toBeNull()
    expect(first.camOutFps).toBeNull()
    expect(first.screenOutKbps).toBeNull()
    stats = [
      { id: "l1", type: "outbound-rtp", kind: "video", bytesSent: 2000, framesSent: 12, timestamp: 2000, framesPerSecond: 15, nackCount: 0, packetsSent: 20 },
      { id: "l2", type: "outbound-rtp", kind: "video", bytesSent: 3000, framesSent: 16, timestamp: 2000, framesPerSecond: 30, nackCount: 0, packetsSent: 20 },
    ]
    await act(async () => { vi.advanceTimersByTime(2000); await flushMicrotasks() })
    expect(sender.getStats).toHaveBeenCalledTimes(2)
    expect(onStatsSample).toHaveBeenCalledTimes(2)
    const second = onStatsSample.mock.calls[1][0]
    expect(second.camOutKbps).toBe(16)
    expect(second.camOutFps).toBe(30)
  })
})
