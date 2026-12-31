import { isCatspeakDesktop } from "./desktopBridge.js"
const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const roundTo = (v, digits) => Math.round(v * 10 ** digits) / 10 ** digits
const toFiniteNumber = (v) => {
  if (typeof v === "number" && Number.isFinite(v)) return v
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : NaN
  return Number.isFinite(n) ? n : null
}
const positiveFinite = (v) => { const n = toFiniteNumber(v); return n !== null && n > 0 ? n : null }
export const ACTIVE_FEATURE_BITS = {
  ANNOTATION: 1, WATCH_TOGETHER: 2, FLOATING_CALL_WINDOW: 4, VIRTUAL_BG: 8,
  BEAUTY: 16, SCREEN_SHARE: 32, LOW_POWER: 64, DATA_SAVER: 128,
}
export function computeActiveFeaturesMask({
  isAnnotating, isWatchTogether, isFloatingCallWindow, hasVirtualBg,
  hasBeauty, isScreenSharing, isLowPower, isDataSaver,
} = {}) {
  let mask = 0
  const flags = [
    [ACTIVE_FEATURE_BITS.ANNOTATION, isAnnotating], [ACTIVE_FEATURE_BITS.WATCH_TOGETHER, isWatchTogether],
    [ACTIVE_FEATURE_BITS.FLOATING_CALL_WINDOW, isFloatingCallWindow], [ACTIVE_FEATURE_BITS.VIRTUAL_BG, hasVirtualBg],
    [ACTIVE_FEATURE_BITS.BEAUTY, hasBeauty], [ACTIVE_FEATURE_BITS.SCREEN_SHARE, isScreenSharing],
    [ACTIVE_FEATURE_BITS.LOW_POWER, isLowPower], [ACTIVE_FEATURE_BITS.DATA_SAVER, isDataSaver],
  ]
  for (const [bit, on] of flags) if (on) mask |= bit
  return Math.round(clamp(mask, 0, 1023))
}
export const ALLOWED_DEVICE_TIERS = new Set(["low", "mid", "high", "unknown"])
export const ALLOWED_OS_FAMILIES = new Set(["windows", "macos", "linux", "ios", "android", "chromeos", "other"])
export const ALLOWED_BROWSER_FAMILIES = new Set(["chrome", "edge", "safari", "firefox", "electron", "other"])
const safeIsCatspeakDesktop = () => {
  try { return Boolean(isCatspeakDesktop()) } catch { return false }
}
export function detectOsFamily(nav = globalThis.navigator) {
  if (!nav || typeof nav !== "object") return null
  const ua = typeof nav.userAgent === "string" ? nav.userAgent : ""
  const platform = String(nav.userAgentData?.platform ?? nav.platform ?? "")
  if (!ua && !platform) return null
  const all = `${platform} ${ua}`.toLowerCase()
  const plat = platform.toLowerCase()
  if (all.includes("android")) return "android"
  if (all.includes("iphone") || all.includes("ipad") || all.includes("ipod") ||
    ((all.includes("mac") || plat === "macos") && Number(nav.maxTouchPoints) > 1)) return "ios"
  if (all.includes("cros") || all.includes("chromeos") || plat.includes("chrome os")) return "chromeos"
  if (all.includes("windows") || all.includes("win32") || all.includes("win64") || plat === "windows") return "windows"
  if (all.includes("macintosh") || all.includes("mac os") || all.includes("macos") || all.includes("macintel") || plat === "mac") return "macos"
  if (all.includes("linux") || all.includes("x11")) return "linux"
  return "other"
}

export function detectBrowserFamily(nav = globalThis.navigator, isDesktop = null) {
  if (!nav || typeof nav !== "object") return null
  const ua = typeof nav.userAgent === "string" ? nav.userAgent : ""
  const desktop = isDesktop === null || isDesktop === undefined ? safeIsCatspeakDesktop() : Boolean(isDesktop)
  if (desktop || /Electron\//i.test(ua)) return "electron"
  if (/Edg\//i.test(ua) || /Edge\//i.test(ua)) return "edge"
  if (/Firefox\//i.test(ua) || /FxiOS\//i.test(ua)) return "firefox"
  if (/Chrome\//i.test(ua) || /CriOS\//i.test(ua)) return "chrome"
  if (/Safari\//i.test(ua) && !/Android/i.test(ua) && !/wv\)/i.test(ua)) return "safari"
  return "other"
}

export function detectIsMobileWeb(nav = globalThis.navigator) {
  if (!nav || typeof nav !== "object") return false
  const ua = typeof nav.userAgent === "string" ? nav.userAgent : ""
  if (safeIsCatspeakDesktop() || /Electron\//i.test(ua)) return false
  if (nav.userAgentData?.mobile === true) return true
  const os = detectOsFamily(nav)
  return os === "android" || os === "ios"
}
export function readDeviceHardwareInfo(nav = globalThis.navigator) {
  const cores = positiveFinite(nav?.hardwareConcurrency)
  const mem = positiveFinite(nav?.deviceMemory)
  return {
    hardwareConcurrency: cores === null ? null : Math.round(cores), deviceMemory: mem,
    osFamily: detectOsFamily(nav), browserFamily: detectBrowserFamily(nav), isMobileWeb: detectIsMobileWeb(nav),
  }
}

export function computeDeviceTier({
  hardwareConcurrency, deviceMemory, osFamily, browserFamily, hwEncoder, hwDecoder, isMobileWeb,
} = {}) {
  const cores = positiveFinite(hardwareConcurrency)
  const mem = positiveFinite(deviceMemory)
  if (cores === null && mem === null) return "unknown"
  if ((cores !== null && cores <= 4) || (mem !== null && mem <= 4) || isMobileWeb === true) return "low"
  const hwOk = hwEncoder === true && hwDecoder === true
  const appleMemFallback = mem === null && (osFamily === "macos" || browserFamily === "safari")
  if (cores !== null && cores >= 8 && ((mem !== null && mem >= 8) || appleMemFallback) && hwOk) return "high"
  return "mid"
}
export function collectDomMediaMetrics(doc = globalThis.document, prevPlaybackMap = null) {
  const docs = []
  if (doc) docs.push(doc)
  try {
    const pipDoc = globalThis.window?.documentPictureInPicture?.window?.document
    if (pipDoc && !docs.includes(pipDoc)) docs.push(pipDoc)
  } catch { /* ignore PiP read errors */ }
  let activeVideoElements = 0, activeCanvasElements = 0, hasAnnotationCanvas = false
  const videos = []
  for (const d of docs) {
    try {
      const vids = d.querySelectorAll?.("video")
      if (vids) { activeVideoElements += vids.length; for (const v of Array.from(vids)) videos.push(v) }
    } catch { /* ignore */ }
    try { activeCanvasElements += d.querySelectorAll?.("canvas")?.length ?? 0 } catch { /* ignore */ }
    try { if (!hasAnnotationCanvas && d.querySelector?.('[data-annotation-canvas="true"]')) hasAnnotationCanvas = true } catch { /* ignore */ }
  }
  activeVideoElements = Math.round(clamp(activeVideoElements, 0, 500))
  activeCanvasElements = Math.round(clamp(activeCanvasElements, 0, 500))
  const map = prevPlaybackMap instanceof WeakMap ? prevPlaybackMap : new WeakMap()
  let anySupported = false, totalDelta = 0, droppedDelta = 0
  for (const video of videos) {
    if (typeof video?.getVideoPlaybackQuality !== "function") continue
    let quality = null
    try { quality = video.getVideoPlaybackQuality() } catch { continue }
    const total = toFiniteNumber(quality?.totalVideoFrames)
    const dropped = toFiniteNumber(quality?.droppedVideoFrames)
    if (total === null || dropped === null || total < 0 || dropped < 0) continue
    anySupported = true
    const prev = map.get(video)
    map.set(video, { total, dropped })
    if (!prev || total < prev.total || dropped < prev.dropped) continue
    totalDelta += total - prev.total
    droppedDelta += Math.max(0, dropped - prev.dropped)
  }
  const droppedVideoFrameRatio = anySupported && totalDelta > 0
    ? roundTo(clamp((droppedDelta / totalDelta) * 100, 0, 100), 2)
    : null
  return { activeVideoElements, activeCanvasElements, hasAnnotationCanvas, droppedVideoFrameRatio, nextPlaybackMap: map }
}

export function readJsHeapMb(perf = globalThis.performance) {
  const bytes = toFiniteNumber(perf?.memory?.usedJSHeapSize)
  if (bytes === null || bytes < 0) return null
  return clamp(roundTo(bytes / 1048576, 2), 0, 32768)
}
export const HEARTBEAT_STORAGE_KEY = "catspeak_rtc_call_heartbeat"
export const HEARTBEAT_WINDOW_MS = 600000

const resolveStorage = (storage) => {
  if (storage !== undefined) return storage
  try { if (typeof window !== "undefined" && window.sessionStorage) return window.sessionStorage } catch { /* ignore */ }
  try { if (typeof sessionStorage !== "undefined") return sessionStorage } catch { /* ignore */ }
  return null
}
const readHeartbeat = (storage) => {
  try {
    const raw = storage?.getItem?.(HEARTBEAT_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === "object" ? parsed : null
  } catch { return null }
}
const writeHeartbeat = (storage, record) => {
  try { storage?.setItem?.(HEARTBEAT_STORAGE_KEY, JSON.stringify(record)) } catch { /* ignore */ }
}
const normalizeHeartbeatSessionId = (sessionId) => {
  const n = Number(sessionId)
  return Number.isFinite(n) ? n : sessionId
}

export function checkAndStartCallHeartbeat(sessionId, { now = Date.now(), storage } = {}) {
  const store = resolveStorage(storage)
  const sid = normalizeHeartbeatSessionId(sessionId)
  const prev = readHeartbeat(store)
  const lastAliveAt = toFiniteNumber(prev?.lastAliveAt)
  const abnormalReload = Boolean(
    prev && Number(prev.activeSessionId) === Number(sid) && prev.cleanLeave === false &&
    lastAliveAt !== null && now >= lastAliveAt && now - lastAliveAt <= HEARTBEAT_WINDOW_MS,
  )
  writeHeartbeat(store, { activeSessionId: sid, lastAliveAt: now, cleanLeave: false })
  return { abnormalReload }
}
export function touchCallHeartbeat(sessionId, { now = Date.now(), storage } = {}) {
  writeHeartbeat(resolveStorage(storage), { activeSessionId: normalizeHeartbeatSessionId(sessionId), lastAliveAt: now, cleanLeave: false })
}
export function markCallHeartbeatCleanLeave(sessionId, { now = Date.now(), storage } = {}) {
  writeHeartbeat(resolveStorage(storage), { activeSessionId: normalizeHeartbeatSessionId(sessionId), lastAliveAt: now, cleanLeave: true })
}
export function createBurstRafSampler({ getHostWindow, onResult, burstMs = 1000 } = {}) {
  let running = false, done = true, rafId = null, timeoutId = null, host = null
  const cancelInternal = () => {
    try { if (rafId !== null && typeof host?.cancelAnimationFrame === "function") host.cancelAnimationFrame(rafId) } catch { /* ignore */ }
    rafId = null
    if (timeoutId !== null) { clearTimeout(timeoutId); timeoutId = null }
    running = false
    done = true
  }
  const cancel = () => { cancelInternal() }
  const startBurst = () => {
    cancelInternal()
    let win = null
    try { win = getHostWindow?.() ?? globalThis.window } catch { win = null }
    if (!win || typeof win.requestAnimationFrame !== "function") {
      try { onResult?.(null) } catch { /* ignore */ }
      return false
    }
    host = win; running = true; done = false
    const now = () => {
      try {
        const t = host.performance?.now?.()
        return typeof t === "number" && Number.isFinite(t) ? t : Date.now()
      } catch { return Date.now() }
    }
    const start = now()
    let frames = 0
    const finish = (value) => {
      if (done) return
      cancelInternal()
      try { onResult?.(value) } catch { /* ignore */ }
    }
    const tick = () => {
      if (done) return
      frames += 1
      const elapsed = now() - start
      if (elapsed >= burstMs) {
        const valid = elapsed >= burstMs * 0.8 && frames >= 2
        finish(valid ? roundTo(clamp((frames * 1000) / elapsed, 0, 240), 1) : null)
        return
      }
      try { rafId = host.requestAnimationFrame(tick) } catch { finish(null) }
    }
    try { rafId = host.requestAnimationFrame(tick) } catch { finish(null) }
    if (!done) timeoutId = setTimeout(() => finish(null), burstMs + 500)
    return true
  }
  return { startBurst, cancel, isRunning: () => running }
}
const createPerfDelta = () => ({
  encTimeDelta: 0, encFramesDelta: 0, hwEncoder: null,
  decTimeDelta: 0, decFramesDelta: 0, hwDecoder: null,
  concealedDelta: 0, totalSamplesDelta: 0, concealmentEventsDelta: 0,
  jbDelayDelta: 0, jbEmittedDelta: 0,
})
const deltaIfCounter = (current, previous) => {
  const cur = toFiniteNumber(current), prev = toFiniteNumber(previous)
  if (cur === null || prev === null || cur < prev) return null
  return cur - prev
}
export function extractPerfStatsFromEntry(stat, p, isOut, isAudio, nextEntry) {
  const res = createPerfDelta()
  if (!stat || typeof stat !== "object" || !nextEntry || typeof nextEntry !== "object") return res
  if (!isOut && isAudio) {
    const concealed = toFiniteNumber(stat.concealedSamples), totalRecv = toFiniteNumber(stat.totalSamplesReceived)
    if (concealed !== null) nextEntry.concealedSamples = concealed
    if (totalRecv !== null) nextEntry.totalSamplesReceived = totalRecv
    const concealedDelta = deltaIfCounter(concealed, p?.concealedSamples)
    const totalSamplesDelta = deltaIfCounter(totalRecv, p?.totalSamplesReceived)
    if (concealedDelta !== null && totalSamplesDelta !== null && totalSamplesDelta > 0) {
      res.totalSamplesDelta = totalSamplesDelta
      res.concealedDelta = Math.min(concealedDelta, totalSamplesDelta)
    }
    const events = toFiniteNumber(stat.concealmentEvents)
    if (events !== null) {
      nextEntry.concealmentEvents = events
      const eventsDelta = deltaIfCounter(events, p?.concealmentEvents)
      if (eventsDelta !== null) res.concealmentEventsDelta = Math.round(eventsDelta)
    }
    const jbDelay = toFiniteNumber(stat.jitterBufferDelay), jbEmitted = toFiniteNumber(stat.jitterBufferEmittedCount)
    if (jbDelay !== null) nextEntry.jitterBufferDelay = jbDelay
    if (jbEmitted !== null) nextEntry.jitterBufferEmittedCount = jbEmitted
    const jbDelayDelta = deltaIfCounter(jbDelay, p?.jitterBufferDelay)
    const jbEmittedDelta = deltaIfCounter(jbEmitted, p?.jitterBufferEmittedCount)
    if (jbDelayDelta !== null && jbEmittedDelta !== null && jbEmittedDelta > 0) {
      res.jbDelayDelta = jbDelayDelta
      res.jbEmittedDelta = jbEmittedDelta
    }
    return res
  }
  if (isOut && !isAudio) {
    const totalEncodeTime = toFiniteNumber(stat.totalEncodeTime), framesEncoded = toFiniteNumber(stat.framesEncoded)
    if (totalEncodeTime !== null) nextEntry.totalEncodeTime = totalEncodeTime
    if (framesEncoded !== null) nextEntry.framesEncoded = framesEncoded
    const encTimeDelta = deltaIfCounter(totalEncodeTime, p?.totalEncodeTime)
    const encFramesDelta = deltaIfCounter(framesEncoded, p?.framesEncoded)
    if (encTimeDelta !== null && encFramesDelta !== null && encFramesDelta > 0) {
      res.encTimeDelta = encTimeDelta
      res.encFramesDelta = encFramesDelta
    }
    if (typeof stat.powerEfficientEncoder === "boolean") res.hwEncoder = stat.powerEfficientEncoder
    return res
  }
  if (!isOut && !isAudio) {
    const totalDecodeTime = toFiniteNumber(stat.totalDecodeTime), framesDecoded = toFiniteNumber(stat.framesDecoded)
    if (totalDecodeTime !== null) nextEntry.totalDecodeTime = totalDecodeTime
    if (framesDecoded !== null) nextEntry.framesDecoded = framesDecoded
    const decTimeDelta = deltaIfCounter(totalDecodeTime, p?.totalDecodeTime)
    const decFramesDelta = deltaIfCounter(framesDecoded, p?.framesDecoded)
    if (decTimeDelta !== null && decFramesDelta !== null && decFramesDelta > 0) {
      res.decTimeDelta = decTimeDelta
      res.decFramesDelta = decFramesDelta
    }
    if (typeof stat.powerEfficientDecoder === "boolean") res.hwDecoder = stat.powerEfficientDecoder
  }
  return res
}
export function mergePerfStats(pub, sub) {
  const p = pub && typeof pub === "object" ? pub : {}, s = sub && typeof sub === "object" ? sub : {}
  const combineHw = (a, b) => (a === false || b === false ? false : a === true || b === true ? true : null)
  const sumInt = (a, b) => Math.max(0, Math.round((toFiniteNumber(a) ?? 0) + (toFiniteNumber(b) ?? 0)))
  return {
    encodeMsPerFrame: p.encodeMsPerFrame ?? s.encodeMsPerFrame ?? null,
    decodeMsPerFrame: s.decodeMsPerFrame ?? p.decodeMsPerFrame ?? null,
    hwEncoder: combineHw(p.hwEncoder, s.hwEncoder), hwDecoder: combineHw(s.hwDecoder, p.hwDecoder),
    audioConcealmentRatio: s.audioConcealmentRatio ?? p.audioConcealmentRatio ?? null,
    audioConcealmentEventsDelta: sumInt(p.audioConcealmentEventsDelta, s.audioConcealmentEventsDelta),
    audioJitterBufferDelayMs: s.audioJitterBufferDelayMs ?? p.audioJitterBufferDelayMs ?? null,
  }
}

export function sanitizePerfSnapshotFields(r, { clampNullable, clampIntDefault } = {}) {
  const x = r && typeof r === "object" ? r : {}
  const cn = typeof clampNullable === "function"
    ? clampNullable
    : (v, min, max, digits = 2) => { const n = toFiniteNumber(v); return n === null ? null : roundTo(clamp(n, min, max), digits) }
  const ci = typeof clampIntDefault === "function"
    ? clampIntDefault
    : (v, min, max, fallback = 0) => { const n = toFiniteNumber(v); return n === null ? fallback : Math.round(clamp(n, min, max)) }
  return {
    encodeMsPerFrame: cn(x.encodeMsPerFrame, 0, 5000, 2), decodeMsPerFrame: cn(x.decodeMsPerFrame, 0, 5000, 2),
    droppedVideoFrameRatio: cn(x.droppedVideoFrameRatio, 0, 100, 2), audioConcealmentRatio: cn(x.audioConcealmentRatio, 0, 100, 2),
    audioConcealmentEventsDelta: ci(x.audioConcealmentEventsDelta, 0, 100000),
    audioJitterBufferDelayMs: cn(x.audioJitterBufferDelayMs, 0, 10000, 2),
    inpMs: cn(x.inpMs, 0, 60000, 2), uiFps: cn(x.uiFps, 0, 240, 1),
    longTaskTimeMs: ci(x.longTaskTimeMs, 0, 600000), sampleWindowMs: ci(x.sampleWindowMs, 0, 600000),
    jsHeapMb: cn(x.jsHeapMb, 0, 32768, 2),
    activeVideoElements: ci(x.activeVideoElements, 0, 500), activeCanvasElements: ci(x.activeCanvasElements, 0, 500),
    abnormalReloadDelta: ci(x.abnormalReloadDelta, 0, 100),
  }
}

export function isPerfAnomaly({
  deviceTier, uiFps, droppedVideoFrameRatio, audioConcealmentRatio,
  abnormalReloadCount, abnormalReloadDelta,
} = {}) {
  if (deviceTier === "low") return true
  const fps = toFiniteNumber(uiFps)
  if (fps !== null && fps < 25) return true
  const dropRatio = toFiniteNumber(droppedVideoFrameRatio)
  if (dropRatio !== null && dropRatio > 5) return true
  const concealRatio = toFiniteNumber(audioConcealmentRatio)
  if (concealRatio !== null && concealRatio > 2) return true
  const reloadCount = toFiniteNumber(abnormalReloadCount)
  if (reloadCount !== null && reloadCount > 0) return true
  const reloadDelta = toFiniteNumber(abnormalReloadDelta)
  return reloadDelta !== null && reloadDelta > 0
}
