import { useCallback, useEffect, useMemo, useRef } from "react"
import { RoomEvent } from "livekit-client"
import {
  MAX_BATCH_SNAPSHOTS, buildTelemetryBatchPayload, collectRoomStatsSnapshot,
  deriveRoomTier, detectClientPlatform, getOrCreateClientInstanceId,
  isAnomalySession, normalizeCodec, normalizeTelemetryConfig,
  pickWorstIceType, sanitizeTelemetrySnapshot,
} from "@/features/video-call/utils/callTelemetryUtils"
import { checkAndStartCallHeartbeat, collectDomMediaMetrics, computeActiveFeaturesMask, computeDeviceTier, createBurstRafSampler, markCallHeartbeatCleanLeave, readDeviceHardwareInfo, readJsHeapMb, touchCallHeartbeat } from "@/features/video-call/utils/callPerfMetrics"
import { computeLongTaskTimeRatio } from "@/features/video-call/utils/lowPowerSuggestion"

const ICE_TYPES = ["direct_udp", "direct_tcp", "relay_udp", "relay_tcp_tls", "unknown"]
const TRACK_KINDS = ["cam_out", "cam_in", "screen_out", "screen_in", "audio_out", "audio_in"]

const createEmptyUplinkAccum = () => ({
  qLimitBwMs: 0, qLimitCpuMs: 0, nackDelta: 0, rttMs: null, lossPct: null, uplinkTier: 0,
  camOutKbps: null, camOutFps: null, screenOutKbps: null, screenOutFps: null,
  cameraCodec: null, screenCodec: null, trackKind: null,
})
const createEmptyLatestStats = () => ({
  iceType: "unknown", pubIceType: "unknown", subIceType: "unknown", rttMs: null, lossPct: null,
  audioJitterMs: null, camOutKbps: null, camOutFps: null, camInW: null, camInFps: null,
  camInKbps: null, screenOutKbps: null, screenOutFps: null, screenInW: null, screenInH: null,
  screenInFps: null, screenInKbps: null, screenSourceW: null, audioOutKbps: null, audioInKbps: null,
  qLimitBwMs: 0, qLimitCpuMs: 0, qLimitReason: "none", cameraCodec: null, screenCodec: null,
  trackKind: null, longTaskCount: 0, maxLongTaskMs: null, subscriberPausedCount: 0,
  uplinkTier: 0, connectionQuality: "good",
  encodeMsPerFrame: null, decodeMsPerFrame: null, hwEncoder: null, hwDecoder: null,
  droppedVideoFrameRatio: null, audioConcealmentRatio: null, audioConcealmentEventsDelta: 0, audioJitterBufferDelayMs: null,
  inpMs: null, uiFps: null, longTaskTimeMs: 0, sampleWindowMs: 0, jsHeapMb: null,
  activeVideoElements: 0, activeCanvasElements: 0, abnormalReloadDelta: 0,
  deviceTier: "unknown", osFamily: null, browserFamily: null, activeFeaturesMask: 0,
  longTaskTimeRatio: null, jsHeapPeakMb: null, abnormalReloadCount: 0,
})
const toSessionId = (value) => { const num = typeof value === "number" ? value : Number(value); return Number.isInteger(num) && num > 0 ? num : null }
const firstFinite = (...values) => { for (const value of values) if (typeof value === "number" && Number.isFinite(value)) return value; return null }
const safeInt = (value) => { const num = Number(value); return Number.isFinite(num) && num > 0 ? Math.round(num) : 0 }
const normalizeIceLocal = (value) => { if (typeof value !== "string") return "unknown"; const lower = value.trim().toLowerCase(); return ICE_TYPES.includes(lower) ? lower : "unknown" }
const normalizeTrackKindLocal = (value) => { if (typeof value !== "string") return null; const lower = value.trim().toLowerCase(); return TRACK_KINDS.includes(lower) ? lower : null }
const normalizeQuality = (value) => { if (value == null) return "unknown"; const lower = String(value).trim().toLowerCase(); return lower || "unknown" }
const getTelemetryUrl = () => {
  let base = "/api"
  try {
    const configured = import.meta.env?.VITE_API_BASE_URL
    if (configured) base = configured
  } catch { base = "/api" }
  return `${String(base || "/api").replace(/\/+$/, "")}/livekit/telemetry`
}
const isDocumentHidden = () => typeof document !== "undefined" && document.visibilityState === "hidden"
const applyMetric = (target, key, value) => { if (value === null) target[key] = null; else if (typeof value === "number" && Number.isFinite(value)) target[key] = Math.max(0, value) }

/**
 * Zero-render WebRTC client telemetry collector (Ticket 15).
 * All state lives in refs: no useState, no Redux dispatch, no context writes.
 */
export function useCallTelemetry({
  room, sessionId, authToken, telemetryConfig, participantCount = 0,
  uplinkMetricsRef, effectsTimingRef, hasBeauty = false, hasVirtualBg = false,
  subscriberPausedCountRef, joinMetricsRef, enabled = true, fetchImpl = null,
  isNativePiP = false, isWatchTogether = false, watchTogetherActiveRef = null,
  isScreenSharing = false, isAnnotating = false, isLowPower = false, isDataSaver = false, onTelemetrySample = null,
}) {
  const normalizedConfig = normalizeTelemetryConfig(telemetryConfig)
  const sid = toSessionId(sessionId)

  const propsRef = useRef({})
  propsRef.current = {
    room, sessionId, authToken, telemetryConfig, participantCount, uplinkMetricsRef,
    effectsTimingRef, hasBeauty, hasVirtualBg, subscriberPausedCountRef, joinMetricsRef,
    enabled, fetchImpl, isNativePiP, isWatchTogether, watchTogetherActiveRef,
    isScreenSharing, isAnnotating, isLowPower, isDataSaver, onTelemetrySample,
  }
  const configRef = useRef(normalizedConfig)
  configRef.current = normalizedConfig
  const isSamplingPaused = () => isDocumentHidden() && !propsRef.current.isNativePiP

  const sessionRef = useRef({ sessionId: null, room: null, joinStartedAt: null })
  const sampledInRef = useRef(false)
  const forceReportRef = useRef(false)
  const snapshotsRef = useRef([])
  const uplinkAccumRef = useRef(createEmptyUplinkAccum())
  const latestStatsRef = useRef(createEmptyLatestStats())
  const prevStatsStateRef = useRef({})
  const qualityRef = useRef("good")
  const reconnectCountRef = useRef(0)
  const iceRestartCountRef = useRef(0)
  const firstRemoteVideoMsRef = useRef(null)
  const joinStartedAtRef = useRef(null)
  const longTaskCountRef = useRef(0)
  const maxLongTaskMsRef = useRef(null)
  const disabled403Ref = useRef(false)
  const backoffUntilRef = useRef(0)
  const finalFlushedRef = useRef(false)
  const finalFlushInFlightRef = useRef(false)
  const disconnectedRef = useRef(false)
  const prevIceStateRef = useRef(null)
  const boundIcePcRef = useRef(null)
  const boundIceHandlerRef = useRef(null)
  const hardwareRef = useRef(null), playbackMapRef = useRef(null), inpMsRef = useRef(null), longTaskTimeMsRef = useRef(0)
  const uiFpsRef = useRef(null), lastSampleAtRef = useRef(Date.now()), abnormalReloadDeltaRef = useRef(0), hasAnnotationCanvasRef = useRef(false), jsHeapPeakMbRef = useRef(null), abnormalReloadTotalRef = useRef(0)
  const pageHidingRef = useRef(false), syncSamplingRef = useRef(null)

  const evaluateAnomaly = useCallback((overrides = {}) => {
    const props = propsRef.current, acc = uplinkAccumRef.current, latest = latestStatsRef.current
    const anomaly = isAnomalySession({
      uplinkTier: overrides.uplinkTier ?? acc.uplinkTier ?? latest.uplinkTier ?? 0,
      connectionQuality: overrides.connectionQuality ?? qualityRef.current ?? latest.connectionQuality,
      iceType: overrides.iceType ?? latest.iceType,
      pubIceType: overrides.pubIceType ?? latest.pubIceType,
      subIceType: overrides.subIceType ?? latest.subIceType,
      participantCount: overrides.participantCount ?? props.participantCount,
      deviceTier: overrides.deviceTier ?? latest.deviceTier, uiFps: overrides.uiFps ?? latest.uiFps,
      droppedVideoFrameRatio: overrides.droppedVideoFrameRatio ?? latest.droppedVideoFrameRatio, audioConcealmentRatio: overrides.audioConcealmentRatio ?? latest.audioConcealmentRatio,
      abnormalReloadCount: overrides.abnormalReloadCount ?? abnormalReloadDeltaRef.current, abnormalReloadDelta: overrides.abnormalReloadDelta ?? abnormalReloadDeltaRef.current,
    })
    if (anomaly) forceReportRef.current = true
    return anomaly
  }, [])

  const updateIceState = useCallback((pc) => {
    try {
      const state = typeof pc?.iceConnectionState === "string" ? pc.iceConnectionState.toLowerCase() : null
      if (!state) return
      const prev = prevIceStateRef.current
      if (
        (prev === "connected" || prev === "completed" || prev === "disconnected" || prev === "failed") &&
        state === "checking"
      ) {
        iceRestartCountRef.current += 1
      }
      prevIceStateRef.current = state
    } catch { /* ignore pc state read errors */ }
  }, [])

  const detachIceListener = useCallback(() => {
    const pc = boundIcePcRef.current
    const handler = boundIceHandlerRef.current
    if (pc && handler) {
      try { if (typeof pc.removeEventListener === "function") pc.removeEventListener("iceconnectionstatechange", handler) } catch { /* ignore */ }
    }
    boundIcePcRef.current = null
    boundIceHandlerRef.current = null
  }, [])

  const syncIceListener = useCallback(() => {
    let pc = null
    try { pc = propsRef.current.room?.engine?.pcManager?.publisher?.pc ?? null } catch { pc = null }
    if (boundIcePcRef.current === pc) return pc
    detachIceListener()
    prevIceStateRef.current = null
    if (!pc || typeof pc.addEventListener !== "function") return pc
    const handler = () => { updateIceState(pc) }
    try {
      pc.addEventListener("iceconnectionstatechange", handler)
      boundIcePcRef.current = pc
      boundIceHandlerRef.current = handler
    } catch { /* ignore listener attach errors */ }
    return pc
  }, [detachIceListener, updateIceState])

  const checkIceRestartTransition = useCallback(() => {
    try {
      const pc = syncIceListener()
      if (!pc) return
      updateIceState(pc)
    } catch { /* ignore pc state read errors */ }
  }, [syncIceListener, updateIceState])

  const composeSnapshotRaw = useCallback((stats = null, drainLongTasks = false) => {
    const props = propsRef.current
    const acc = uplinkAccumRef.current
    const latest = latestStatsRef.current
    const s = stats || {}
    const effects = props.effectsTimingRef?.current ?? null
    const uplink = props.uplinkMetricsRef?.current ?? null
    const segP95 = firstFinite(effects?.segP95Ms, uplink?.segP95Ms)
    const beautyAvg = firstFinite(effects?.beautyAvgMs, uplink?.beautyAvgMs)
    const longTaskCount = longTaskCountRef.current
    const maxLongTaskMs = maxLongTaskMsRef.current
    const longTaskTimeMs = longTaskTimeMsRef.current
    const inpMs = inpMsRef.current
    const abnormalReloadDelta = abnormalReloadDeltaRef.current
    abnormalReloadDeltaRef.current = 0
    if (drainLongTasks) {
      longTaskCountRef.current = 0; maxLongTaskMsRef.current = null
      longTaskTimeMsRef.current = 0; inpMsRef.current = null
    }
    return {
      iceType: latest.iceType ?? "unknown",
      rttMs: firstFinite(acc.rttMs, s.rttMs, latest.rttMs),
      lossPct: firstFinite(acc.lossPct, s.lossPct, latest.lossPct),
      audioJitterMs: firstFinite(s.audioJitterMs, latest.audioJitterMs),
      camOutKbps: firstFinite(acc.camOutKbps, s.camOutKbps, latest.camOutKbps),
      camOutFps: firstFinite(acc.camOutFps, s.camOutFps, latest.camOutFps),
      camInW: firstFinite(s.camInW, latest.camInW),
      camInFps: firstFinite(s.camInFps, latest.camInFps),
      camInKbps: firstFinite(s.camInKbps, latest.camInKbps),
      camOutW: firstFinite(s.camOutW, latest.camOutW),
      camOutH: firstFinite(s.camOutH, latest.camOutH),
      screenOutKbps: firstFinite(acc.screenOutKbps, s.screenOutKbps, latest.screenOutKbps),
      screenOutFps: firstFinite(acc.screenOutFps, s.screenOutFps, latest.screenOutFps),
      screenInW: firstFinite(s.screenInW, latest.screenInW),
      screenInH: firstFinite(s.screenInH, latest.screenInH),
      screenInFps: firstFinite(s.screenInFps, latest.screenInFps),
      screenInKbps: firstFinite(s.screenInKbps, latest.screenInKbps),
      screenSourceW: firstFinite(s.screenSourceW, latest.screenSourceW),
      screenOutW: firstFinite(s.screenOutW, latest.screenOutW),
      screenOutH: firstFinite(s.screenOutH, latest.screenOutH),
      audioOutKbps: firstFinite(s.audioOutKbps, latest.audioOutKbps),
      audioInKbps: firstFinite(s.audioInKbps, latest.audioInKbps),
      freezeCountDelta: stats ? safeInt(s.freezeCountDelta) : 0,
      freezeDurMsDelta: stats ? safeInt(s.freezeDurMsDelta) : 0,
      nackDelta: Math.max(safeInt(acc.nackDelta), stats ? safeInt(s.nackDelta) : 0),
      pliDelta: stats ? safeInt(s.pliDelta) : 0,
      qLimitBwMs: Math.max(safeInt(acc.qLimitBwMs), stats ? safeInt(s.qLimitBwMs) : 0),
      qLimitCpuMs: Math.max(safeInt(acc.qLimitCpuMs), stats ? safeInt(s.qLimitCpuMs) : 0),
      qLimitReason: latest.qLimitReason ?? "none",
      trackKind: acc.trackKind ?? latest.trackKind ?? null,
      longTaskCount, maxLongTaskMs,
      encodeMsPerFrame: stats ? firstFinite(s.encodeMsPerFrame) : null, decodeMsPerFrame: stats ? firstFinite(s.decodeMsPerFrame) : null,
      hwEncoder: s.hwEncoder ?? latest.hwEncoder ?? null, hwDecoder: s.hwDecoder ?? latest.hwDecoder ?? null,
      droppedVideoFrameRatio: firstFinite(s.droppedVideoFrameRatio, latest.droppedVideoFrameRatio),
      audioConcealmentRatio: stats ? firstFinite(s.audioConcealmentRatio) : null,
      audioConcealmentEventsDelta: stats ? safeInt(s.audioConcealmentEventsDelta) : 0,
      audioJitterBufferDelayMs: stats ? firstFinite(s.audioJitterBufferDelayMs) : null,
      inpMs, uiFps: uiFpsRef.current, longTaskTimeMs, sampleWindowMs: firstFinite(latest.sampleWindowMs) ?? 0,
      jsHeapMb: firstFinite(latest.jsHeapMb), activeVideoElements: firstFinite(latest.activeVideoElements) ?? 0, activeCanvasElements: firstFinite(latest.activeCanvasElements) ?? 0,
      abnormalReloadDelta,
      effectsSegP95Ms: segP95, effectsBeautyAvgMs: beautyAvg,
      subscriberPausedCount: Number(props.subscriberPausedCountRef?.current ?? 0),
      uplinkTier: acc.uplinkTier ?? latest.uplinkTier ?? 0,
    }
  }, [])

  const buildPayloadFromSnapshots = useCallback((snapshots, props, active) => {
    const acc = uplinkAccumRef.current
    const latest = latestStatsRef.current
    const join = props.joinMetricsRef?.current ?? {}
    const hw = hardwareRef.current ?? {}
    const activeFeaturesMask = computeActiveFeaturesMask({
      isAnnotating: Boolean(props.isAnnotating) || hasAnnotationCanvasRef.current,
      isWatchTogether: Boolean(props.isWatchTogether || props.watchTogetherActiveRef?.current),
      isFloatingCallWindow: Boolean(props.isNativePiP), hasVirtualBg: Boolean(props.hasVirtualBg),
      hasBeauty: Boolean(props.hasBeauty), isScreenSharing: Boolean(props.isScreenSharing),
      isLowPower: Boolean(props.isLowPower), isDataSaver: Boolean(props.isDataSaver),
    })
    return buildTelemetryBatchPayload({
      sessionId: active.sessionId,
      clientInstanceId: getOrCreateClientInstanceId(),
      platform: detectClientPlatform(),
      roomTier: deriveRoomTier(props.participantCount),
      cameraCodec: acc.cameraCodec ?? latest.cameraCodec ?? null,
      screenCodec: acc.screenCodec ?? latest.screenCodec ?? null,
      hasBeauty: Boolean(props.hasBeauty),
      hasVirtualBg: Boolean(props.hasVirtualBg),
      joinMs: firstFinite(join.joinMs),
      firstRemoteVideoMs: firstFinite(firstRemoteVideoMsRef.current, join.firstRemoteVideoMs),
      reconnectCount: reconnectCountRef.current,
      iceRestartCount: iceRestartCountRef.current,
      autoRejoinCount: firstFinite(join.autoRejoinCount) ?? 0,
      deviceTier: latest.deviceTier ?? "unknown",
      osFamily: latest.osFamily ?? hw.osFamily ?? null,
      browserFamily: latest.browserFamily ?? hw.browserFamily ?? null,
      hwEncoder: latest.hwEncoder ?? null, hwDecoder: latest.hwDecoder ?? null,
      activeFeaturesMask,
      snapshots,
    })
  }, [])

  const getFetch = (props) => props.fetchImpl || (typeof fetch === "function" ? fetch : null)

  const performPeriodicFlush = useCallback(async () => {
    try {
      const props = propsRef.current
      const cfg = normalizeTelemetryConfig(props.telemetryConfig)
      if (!props.enabled || !cfg.enabled) return
      const active = sessionRef.current
      if (!active?.sessionId || !active?.room || isSamplingPaused()) return
      if (disabled403Ref.current || Date.now() < backoffUntilRef.current) return
      evaluateAnomaly()
      if (!sampledInRef.current && !forceReportRef.current) return
      const pending = snapshotsRef.current.slice(-MAX_BATCH_SNAPSHOTS)
      if (pending.length === 0 || !props.authToken) return
      const fetchFn = getFetch(props)
      if (!fetchFn) return
      const payload = buildPayloadFromSnapshots(pending, props, active)
      if (!payload) return
      snapshotsRef.current = []
      const res = await fetchFn(getTelemetryUrl(), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${props.authToken}` },
        body: JSON.stringify(payload),
      })
      if (res?.status === 403) disabled403Ref.current = true
      else if (res?.status === 429 || (res && res.ok === false)) {
        if (res?.status === 429) backoffUntilRef.current = Date.now() + cfg.flushIntervalMs + 1
        snapshotsRef.current = [...pending, ...snapshotsRef.current].slice(-MAX_BATCH_SNAPSHOTS)
      }
    } catch { /* telemetry network errors must never surface to callers */ }
  }, [buildPayloadFromSnapshots, evaluateAnomaly])

  const performFinalFlush = useCallback(async ({ keepalive = true, cleanLeave = false } = {}) => {
    try {
      const props = propsRef.current
      const cfg = normalizeTelemetryConfig(props.telemetryConfig)
      const active = sessionRef.current
      if (cleanLeave && !pageHidingRef.current && active?.sessionId) markCallHeartbeatCleanLeave(active.sessionId)
      if (!props.enabled || !cfg.enabled) return
      if (!active?.sessionId || !active?.room || disabled403Ref.current || finalFlushedRef.current || finalFlushInFlightRef.current) return
      evaluateAnomaly()
      if (!sampledInRef.current && !forceReportRef.current) return
      let pending = snapshotsRef.current.slice(-MAX_BATCH_SNAPSHOTS)
      snapshotsRef.current = []
      if (pending.length === 0) pending = [sanitizeTelemetrySnapshot(composeSnapshotRaw(null, false))]
      if (!props.authToken) { snapshotsRef.current = pending.slice(-MAX_BATCH_SNAPSHOTS); return }
      const fetchFn = getFetch(props)
      if (!fetchFn) { snapshotsRef.current = pending.slice(-MAX_BATCH_SNAPSHOTS); return }
      const payload = buildPayloadFromSnapshots(pending, props, active)
      if (!payload) { snapshotsRef.current = pending.slice(-MAX_BATCH_SNAPSHOTS); return }
      finalFlushInFlightRef.current = true
      try {
        const res = await fetchFn(getTelemetryUrl(), {
          method: "POST",
          keepalive: Boolean(keepalive),
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${props.authToken}` },
          body: JSON.stringify(payload),
        })
        if (res?.status === 403) {
          disabled403Ref.current = true
          if (sessionRef.current === active) finalFlushedRef.current = true
        } else if (res?.ok) {
          if (sessionRef.current === active) finalFlushedRef.current = true
        } else {
          // Transient failure (e.g. 5xx): retain pending snapshots so the next leave/unmount flush can retry.
          snapshotsRef.current = [...pending, ...snapshotsRef.current].slice(-MAX_BATCH_SNAPSHOTS)
        }
      } catch {
        snapshotsRef.current = [...pending, ...snapshotsRef.current].slice(-MAX_BATCH_SNAPSHOTS)
      } finally {
        finalFlushInFlightRef.current = false
      }
    } catch { /* telemetry network errors must never surface to callers */ }
  }, [buildPayloadFromSnapshots, composeSnapshotRaw, evaluateAnomaly])

  const ingestUplinkSample = useCallback((sample) => {
    if (!sample || typeof sample !== "object") return
    if (isSamplingPaused()) return
    const props = propsRef.current
    if (!props.enabled || !configRef.current.enabled) return
    const active = sessionRef.current
    if (!active?.sessionId || !active?.room) return
    const acc = uplinkAccumRef.current
    const nack = firstFinite(sample.nackDelta), qBw = firstFinite(sample.qLimitBwMs), qCpu = firstFinite(sample.qLimitCpuMs)
    if (nack !== null && nack > 0) acc.nackDelta += nack
    if (qBw !== null && qBw > 0) acc.qLimitBwMs += qBw
    if (qCpu !== null && qCpu > 0) acc.qLimitCpuMs += qCpu
    const rtt = firstFinite(sample.rttMs)
    if (rtt !== null && rtt >= 0) acc.rttMs = rtt
    const loss = firstFinite(sample.lossPct)
    if (loss !== null) acc.lossPct = Math.min(100, Math.max(0, loss))
    const tier = firstFinite(sample.uplinkTier)
    if (tier !== null) acc.uplinkTier = Math.min(3, Math.max(0, Math.round(tier)))
    for (const key of ["camOutKbps", "camOutFps", "screenOutKbps", "screenOutFps"]) if (key in sample) applyMetric(acc, key, sample[key])
    if ("cameraCodec" in sample) acc.cameraCodec = sample.cameraCodec == null ? null : normalizeCodec(sample.cameraCodec)
    if ("screenCodec" in sample) acc.screenCodec = sample.screenCodec == null ? null : normalizeCodec(sample.screenCodec)
    if ("trackKind" in sample) acc.trackKind = normalizeTrackKindLocal(sample.trackKind)
    const latest = latestStatsRef.current
    latestStatsRef.current = {
      ...latest,
      rttMs: acc.rttMs ?? latest.rttMs,
      lossPct: acc.lossPct ?? latest.lossPct,
      camOutKbps: acc.camOutKbps, camOutFps: acc.camOutFps,
      screenOutKbps: acc.screenOutKbps, screenOutFps: acc.screenOutFps,
      cameraCodec: acc.cameraCodec ?? latest.cameraCodec,
      screenCodec: acc.screenCodec ?? latest.screenCodec,
      trackKind: acc.trackKind ?? latest.trackKind,
      uplinkTier: acc.uplinkTier,
    }
    checkIceRestartTransition()
    evaluateAnomaly({ uplinkTier: acc.uplinkTier })
  }, [checkIceRestartTransition, evaluateAnomaly])

  const flushNow = useCallback(
    (options = {}) => performFinalFlush({ keepalive: options?.keepalive !== false, cleanLeave: options?.cleanLeave !== false }),
    [performFinalFlush],
  )
  const getLatestStats = useCallback(() => latestStatsRef.current, [])

  // Session lifecycle reset.
  useEffect(() => {
    if (!room || !sid) {
      detachIceListener()
      sessionRef.current = { sessionId: null, room: null, joinStartedAt: null }
      return undefined
    }
    const join = propsRef.current.joinMetricsRef?.current
    const joinStartedAt = firstFinite(join?.joinStartedAt) ?? Date.now()
    sessionRef.current = { sessionId: sid, room, joinStartedAt }; joinStartedAtRef.current = joinStartedAt
    snapshotsRef.current = []; uplinkAccumRef.current = createEmptyUplinkAccum()
    latestStatsRef.current = createEmptyLatestStats(); prevStatsStateRef.current = {}; jsHeapPeakMbRef.current = null; abnormalReloadTotalRef.current = 0
    qualityRef.current = normalizeQuality(room?.localParticipant?.connectionQuality)
    reconnectCountRef.current = 0; iceRestartCountRef.current = 0; firstRemoteVideoMsRef.current = null
    longTaskCountRef.current = 0; maxLongTaskMsRef.current = null
    disabled403Ref.current = false; backoffUntilRef.current = 0
    finalFlushedRef.current = false; finalFlushInFlightRef.current = false; disconnectedRef.current = false; forceReportRef.current = false; prevIceStateRef.current = null
    inpMsRef.current = null; longTaskTimeMsRef.current = 0; uiFpsRef.current = null
    playbackMapRef.current = new WeakMap(); hasAnnotationCanvasRef.current = false; pageHidingRef.current = false
    lastSampleAtRef.current = Date.now()
    const { abnormalReload } = checkAndStartCallHeartbeat(sid); abnormalReloadDeltaRef.current = abnormalReload ? 1 : 0; if (abnormalReload) { abnormalReloadTotalRef.current += 1; forceReportRef.current = true }
    hardwareRef.current = readDeviceHardwareInfo()
    const hw = hardwareRef.current
    latestStatsRef.current = { ...latestStatsRef.current, deviceTier: computeDeviceTier({ ...hw, hwEncoder: null, hwDecoder: null }), osFamily: hw.osFamily, browserFamily: hw.browserFamily }
    sampledInRef.current = Math.random() < configRef.current.sampleRate
    evaluateAnomaly()
    syncIceListener()
    return () => { detachIceListener() }
  }, [room, sid, evaluateAnomaly, syncIceListener, detachIceListener])

  // Room lifecycle events and final leave flush.
  useEffect(() => {
    if (!room || !sid) return undefined
    const localParticipant = room.localParticipant ?? null
    const subscriptions = []
    const on = (event, handler) => {
      try { if (typeof room.on === "function") { room.on(event, handler); subscriptions.push([event, handler]) } } catch { /* ignore */ }
    }
    const onReconnecting = () => { reconnectCountRef.current += 1 }
    const onTrackSubscribed = (track, publication) => {
      const kind = track?.kind ?? publication?.kind
      if (kind != null && String(kind).toLowerCase() !== "video") return
      if (firstRemoteVideoMsRef.current != null) return
      const join = propsRef.current.joinMetricsRef?.current
      const startedAt = firstFinite(join?.joinStartedAt, joinStartedAtRef.current)
      if (startedAt === null) return
      const elapsed = Date.now() - startedAt
      if (elapsed >= 0) firstRemoteVideoMsRef.current = Math.round(elapsed)
    }
    const onConnectionQualityChanged = (qualityArg, participantArg) => {
      let quality = qualityArg, participant = participantArg
      if (quality && typeof quality === "object") { const tmp = quality; quality = participant; participant = tmp }
      const local = propsRef.current.room?.localParticipant ?? localParticipant
      if (participant && local && participant !== local) return
      const next = normalizeQuality(quality)
      qualityRef.current = next
      latestStatsRef.current = { ...latestStatsRef.current, connectionQuality: next }
      evaluateAnomaly({ connectionQuality: next })
    }
    const onDisconnected = () => {
      disconnectedRef.current = true
      try { void performFinalFlush({ keepalive: true, cleanLeave: !pageHidingRef.current }) } catch { /* ignore */ }
    }
    const onBeforeUnload = () => { pageHidingRef.current = true }
    const onPageHide = (event) => { if (event?.persisted) return; pageHidingRef.current = true; try { void performFinalFlush({ keepalive: true, cleanLeave: false }) } catch { /* ignore */ } }
    const onPageShow = () => { pageHidingRef.current = false }
    const winListeners = [["beforeunload", onBeforeUnload], ["pagehide", onPageHide], ["pageshow", onPageShow]]
    on(RoomEvent.Reconnecting, onReconnecting)
    on(RoomEvent.TrackSubscribed, onTrackSubscribed)
    on(RoomEvent.ConnectionQualityChanged, onConnectionQualityChanged)
    on(RoomEvent.Disconnected, onDisconnected)
    if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
      for (const [ev, fn] of winListeners) window.addEventListener(ev, fn, true)
    }
    return () => {
      for (const [event, handler] of subscriptions) {
        try {
          if (typeof room.off === "function") room.off(event, handler)
          else if (typeof room.removeListener === "function") room.removeListener(event, handler)
        } catch { /* ignore listener cleanup errors */ }
      }
      if (typeof window !== "undefined" && typeof window.removeEventListener === "function") {
        for (const [ev, fn] of winListeners) window.removeEventListener(ev, fn, true)
      }
      try { void performFinalFlush({ keepalive: true, cleanLeave: false }) } catch { /* ignore */ }
    }
  }, [room, sid, evaluateAnomaly, performFinalFlush])

  // 10s stats sampling + observers, paused while hidden unless native PiP.
  useEffect(() => {
    if (!room || !sid || !enabled || !normalizedConfig.enabled) return undefined
    const sampleIntervalMs = normalizedConfig.sampleIntervalMs
    let disposed = false, sampleTimer = null, observer = null, eventObserver = null
    const stopObserver = (obs) => { if (obs) { try { obs.disconnect() } catch { /* ignore */ } } }
    const disconnectObserver = () => { stopObserver(observer); observer = null }
    const disconnectEventObserver = () => { stopObserver(eventObserver); eventObserver = null }
    const readEntries = (list) => (typeof list?.getEntries === "function" ? list.getEntries() : Array.isArray(list) ? list : [])
    const startEventObserver = () => {
      if (eventObserver || typeof PerformanceObserver === "undefined") return
      try {
        const obs = new PerformanceObserver((list) => {
          try {
            for (const entry of readEntries(list)) {
              if (!(Number(entry?.interactionId) > 0)) continue
              const duration = Number(entry?.duration); if (!Number.isFinite(duration) || duration < 0) continue
              const capped = Math.min(duration, 60000), prev = inpMsRef.current
              inpMsRef.current = prev == null ? capped : Math.max(prev, capped)
            }
          } catch { /* ignore */ }
        })
        obs.observe({ type: "event", durationThreshold: 40, buffered: false })
        eventObserver = obs
      } catch { eventObserver = null }
    }
    const startObserver = () => {
      if (observer || typeof PerformanceObserver === "undefined") return
      try {
        const obs = new PerformanceObserver((list) => {
          try {
            for (const entry of readEntries(list)) {
              longTaskCountRef.current += 1
              const duration = Number(entry?.duration); if (!Number.isFinite(duration)) continue
              const capped = Math.min(Math.max(duration, 0), 60000), prevMax = maxLongTaskMsRef.current
              maxLongTaskMsRef.current = prevMax == null ? capped : Math.max(prevMax, capped)
              longTaskTimeMsRef.current = Math.min(600000, longTaskTimeMsRef.current + capped)
            }
          } catch { /* ignore */ }
        })
        obs.observe({ type: "longtask", buffered: false })
        observer = obs
      } catch { observer = null }
    }
    const sampler = createBurstRafSampler({
      getHostWindow: () => {
        if (isDocumentHidden() && propsRef.current.isNativePiP) { try { const pipWin = window.documentPictureInPicture?.window; if (pipWin) return pipWin } catch { /* ignore */ } }
        return typeof window !== "undefined" ? window : globalThis
      },
      onResult: (fps) => { if (!disposed) uiFpsRef.current = fps },
    })
    const stopTimer = () => { if (sampleTimer != null) { clearInterval(sampleTimer); sampleTimer = null } }
    const runSample = async () => {
      if (disposed || disconnectedRef.current || isSamplingPaused()) return
      const props = propsRef.current, cfg = normalizeTelemetryConfig(props.telemetryConfig); if (!props.enabled || !cfg.enabled) return
      const active = sessionRef.current
      if (!active?.sessionId || active.sessionId !== sid || !active.room) return
      checkIceRestartTransition()
      let summary = null; try { summary = await collectRoomStatsSnapshot(active.room, prevStatsStateRef.current) } catch { summary = null }
      if (disposed || disconnectedRef.current || isSamplingPaused() || sessionRef.current !== active) return
      const stats = summary && typeof summary === "object" ? summary : {}
      if (stats.nextState && typeof stats.nextState === "object") prevStatsStateRef.current = stats.nextState
      const pubIceType = normalizeIceLocal(stats.pubIceType ?? stats.publisher?.iceType ?? "unknown")
      const subIceType = normalizeIceLocal(stats.subIceType ?? stats.subscriber?.iceType ?? "unknown"); const iceType = pickWorstIceType(pubIceType, subIceType)
      const latest = latestStatsRef.current
      const statsSummary = { ...stats }; delete statsSummary.publisher; delete statsSummary.subscriber; delete statsSummary.nextState
      const longTaskCount = longTaskCountRef.current, maxLongTaskMs = maxLongTaskMsRef.current
      const subscriberPausedCount = Number(props.subscriberPausedCountRef?.current ?? 0)
      const now = Date.now(), sampleWindowMs = Math.round(Math.min(600000, Math.max(0, now - (lastSampleAtRef.current ?? now)))); lastSampleAtRef.current = now
      const dom = collectDomMediaMetrics(typeof document !== "undefined" ? document : null, playbackMapRef.current)
      playbackMapRef.current = dom.nextPlaybackMap; hasAnnotationCanvasRef.current = Boolean(dom.hasAnnotationCanvas)
      const jsHeapMb = readJsHeapMb(); touchCallHeartbeat(sid); pageHidingRef.current = false; if (typeof jsHeapMb === "number" && Number.isFinite(jsHeapMb)) jsHeapPeakMbRef.current = jsHeapPeakMbRef.current === null ? jsHeapMb : Math.max(jsHeapPeakMbRef.current, jsHeapMb)
      const hw = hardwareRef.current ?? {}, hwEncoder = statsSummary.hwEncoder ?? latest.hwEncoder ?? null, hwDecoder = statsSummary.hwDecoder ?? latest.hwDecoder ?? null, deviceTier = computeDeviceTier({ ...hw, hwEncoder, hwDecoder }), uiFps = uiFpsRef.current, sampleQLimitCpuMs = uplinkAccumRef.current.qLimitCpuMs ?? 0, longTaskTimeRatio = computeLongTaskTimeRatio(longTaskTimeMsRef.current, sampleWindowMs)
      latestStatsRef.current = {
        ...latest, ...statsSummary, pubIceType, subIceType, iceType,
        cameraCodec: statsSummary.cameraCodec ?? latest.cameraCodec, screenCodec: statsSummary.screenCodec ?? latest.screenCodec,
        uplinkTier: uplinkAccumRef.current.uplinkTier ?? 0, longTaskCount, maxLongTaskMs, subscriberPausedCount,
        longTaskTimeMs: longTaskTimeMsRef.current, inpMs: inpMsRef.current, droppedVideoFrameRatio: dom.droppedVideoFrameRatio, jsHeapMb, activeVideoElements: dom.activeVideoElements,
        activeCanvasElements: dom.activeCanvasElements, sampleWindowMs, hwEncoder, hwDecoder, deviceTier, osFamily: hw.osFamily ?? null, browserFamily: hw.browserFamily ?? null, uiFps, abnormalReloadDelta: abnormalReloadDeltaRef.current,
        qLimitCpuMs: sampleQLimitCpuMs, longTaskTimeRatio, jsHeapPeakMb: jsHeapPeakMbRef.current, abnormalReloadCount: abnormalReloadTotalRef.current, activeFeaturesMask: computeActiveFeaturesMask({ isAnnotating: Boolean(props.isAnnotating) || hasAnnotationCanvasRef.current, isWatchTogether: Boolean(props.isWatchTogether || props.watchTogetherActiveRef?.current), isFloatingCallWindow: Boolean(props.isNativePiP), hasVirtualBg: Boolean(props.hasVirtualBg), hasBeauty: Boolean(props.hasBeauty), isScreenSharing: Boolean(props.isScreenSharing), isLowPower: Boolean(props.isLowPower), isDataSaver: Boolean(props.isDataSaver) }),
      }
      try { propsRef.current.onTelemetrySample?.(latestStatsRef.current) } catch { /* ignore telemetry callback errors */ }
      evaluateAnomaly({
        iceType, pubIceType, subIceType, deviceTier, uiFps, droppedVideoFrameRatio: dom.droppedVideoFrameRatio,
        audioConcealmentRatio: statsSummary.audioConcealmentRatio ?? latest.audioConcealmentRatio, abnormalReloadDelta: abnormalReloadDeltaRef.current,
      })
      const snapshot = sanitizeTelemetrySnapshot(composeSnapshotRaw(summary, true))
      snapshotsRef.current = [...snapshotsRef.current, snapshot].slice(-MAX_BATCH_SNAPSHOTS)
      finalFlushedRef.current = false
      const acc = uplinkAccumRef.current
      acc.qLimitBwMs = 0; acc.qLimitCpuMs = 0; acc.nackDelta = 0
      sampler.startBurst()
    }
    const startTimer = () => { if (disposed || isSamplingPaused() || sampleTimer != null) return; sampleTimer = setInterval(() => { void runSample() }, sampleIntervalMs) }
    const startSampling = () => { startEventObserver(); startObserver(); startTimer(); if (!sampler.isRunning()) sampler.startBurst() }
    const syncSampling = () => { if (disposed) return; if (isSamplingPaused()) { stopTimer(); disconnectObserver(); disconnectEventObserver(); sampler.cancel() } else startSampling() }
    syncSamplingRef.current = syncSampling
    const handleVisibility = () => { syncSampling(); if (!isSamplingPaused()) void runSample() }
    if (!isSamplingPaused()) startSampling()
    if (typeof document !== "undefined" && typeof document.addEventListener === "function") document.addEventListener("visibilitychange", handleVisibility)
    return () => {
      disposed = true; stopTimer(); disconnectObserver(); disconnectEventObserver(); sampler.cancel()
      if (syncSamplingRef.current === syncSampling) syncSamplingRef.current = null
      if (typeof document !== "undefined" && typeof document.removeEventListener === "function") document.removeEventListener("visibilitychange", handleVisibility)
    }
  }, [room, sid, enabled, normalizedConfig.enabled, normalizedConfig.sampleIntervalMs, checkIceRestartTransition, composeSnapshotRaw, evaluateAnomaly])
  useEffect(() => { syncSamplingRef.current?.() }, [isNativePiP])

  // 30s periodic batch flush.
  useEffect(() => {
    if (!room || !sid || !enabled || !normalizedConfig.enabled) return undefined
    const timer = setInterval(() => { void performPeriodicFlush() }, normalizedConfig.flushIntervalMs)
    return () => clearInterval(timer)
  }, [room, sid, enabled, normalizedConfig.enabled, normalizedConfig.flushIntervalMs, performPeriodicFlush])
  // Participant count anomaly check (large rooms force reporting).
  useEffect(() => {
    if (!room || !sid) return
    evaluateAnomaly({ participantCount })
  }, [participantCount, room, sid, evaluateAnomaly])
  return useMemo(() => ({ ingestUplinkSample, flushNow, getLatestStats }), [ingestUplinkSample, flushNow, getLatestStats])
}
