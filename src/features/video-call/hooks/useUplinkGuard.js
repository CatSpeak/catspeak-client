import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Track } from "livekit-client"
import {
  CONNECTION_QUALITY_LOST,
  CONNECTION_QUALITY_POOR,
  normalizeConnectionQuality,
} from "@/features/video-call/utils/callPolicy"
import { normalizeCodec } from "@/features/video-call/utils/callTelemetryUtils"

const DEFAULT_POLL_INTERVAL_MS = 2000
const DEFAULT_REENABLE_COOLDOWN_MS = 15_000
const TIER1_CONGESTED_POLLS = 3
const TIER2_CONGESTED_POLLS = 7
const TIER3_CONGESTED_POLLS = 10
const RECOVERY_HEALTHY_POLLS = 8
const HIGH_RTT_MS = 350
const PACKET_LOSS_THRESHOLD = 0.05
const NACK_RATIO_THRESHOLD = 0.08
const NACK_DELTA_FLOOR = 15
const PACKETS_SENT_FLOOR = 50
const CPU_SEG_P95_DESKTOP_MS = 25
const CPU_SEG_P95_IOS_SAFARI_MS = 40
export const IOS_AUTO_PAUSE_PERSIST_MS = 5000

const svcBaselineBySender = new WeakMap()
const senderQueues = new WeakMap()

/**
 * Serializes getParameters/setParameters operations per RTCRtpSender so
 * overlapping polls and live policy updates never race.
 */
const enqueueSenderOperation = (sender, fn) => {
  const prev = senderQueues.get(sender) ?? Promise.resolve()
  const run = () => {
    try {
      return Promise.resolve(fn()).catch(() => false)
    } catch {
      return false
    }
  }
  const next = prev.then(run, run)
  senderQueues.set(sender, next)
  const cleanup = () => {
    if (senderQueues.get(sender) === next) senderQueues.delete(sender)
  }
  next.then(cleanup, cleanup)
  return next
}

export function isNackCongested({ nackDelta, sentDelta } = {}) {
  if (!Number.isFinite(nackDelta) || !Number.isFinite(sentDelta)) return false
  if (sentDelta < PACKETS_SENT_FLOOR) return false
  if (nackDelta < NACK_DELTA_FLOOR) return false
  return nackDelta / sentDelta > NACK_RATIO_THRESHOLD
}

export function isIosSafari(nav = globalThis.navigator) {
  try {
    if (!nav) return false
    const userAgent = typeof nav.userAgent === "string" ? nav.userAgent : ""
    const platform = typeof nav.platform === "string" ? nav.platform : ""
    const maxTouchPoints = Number(nav.maxTouchPoints ?? 0)
    const isIos =
      /iPad|iPhone|iPod/.test(userAgent) ||
      (platform === "MacIntel" && maxTouchPoints > 1)
    if (!isIos) return false
    return !/CriOS|FxiOS|EdgiOS|OPiOS/.test(userAgent)
  } catch {
    return false
  }
}

const stepDownScalabilityMode = (mode) => {
  if (typeof mode !== "string" || !mode) return mode
  if (mode === "L3T3_KEY" || mode.startsWith("L3")) return "L2T2_KEY"
  if (mode === "L2T2_KEY" || mode === "L2T3_KEY" || mode.startsWith("L2")) {
    return "L1T2"
  }
  return mode
}

const getSenderForSource = (room, source) => {
  const pub = room?.localParticipant?.getTrackPublication?.(source)
  if (!pub) return null
  return pub.track?.sender ?? pub.videoTrack?.sender ?? null
}

const layerKey = (enc, idx) =>
  enc?.rid != null && enc.rid !== "" ? enc.rid : `__idx_${idx}`

const findBaselineEntry = (baseline, enc, idx) => {
  if (!Array.isArray(baseline) || baseline.length === 0) return null
  if (enc?.rid != null && enc.rid !== "") {
    const byRid = baseline.find((entry) => entry && entry.rid === enc.rid)
    if (byRid) return byRid
  }
  return baseline.find((entry) => entry && entry.idx === idx) ?? null
}

const restoreEncodingBaseline = (updated, entry) => {
  if (!entry) return
  if (entry.maxBitrate === undefined) {
    delete updated.maxBitrate
  } else {
    updated.maxBitrate = entry.maxBitrate
  }
  if (entry.maxFramerate === undefined) {
    delete updated.maxFramerate
  } else {
    updated.maxFramerate = entry.maxFramerate
  }
  if (entry.scaleResolutionDownBy === undefined) {
    delete updated.scaleResolutionDownBy
  } else {
    updated.scaleResolutionDownBy = entry.scaleResolutionDownBy
  }
}

const snapshotSenderEncodings = (sender) => {
  if (!sender || typeof sender.getParameters !== "function") {
    return Promise.resolve(null)
  }
  return enqueueSenderOperation(sender, () => {
    try {
      const params = sender.getParameters()
      if (!Array.isArray(params?.encodings) || params.encodings.length === 0) {
        return null
      }
      return params.encodings.map((enc, idx) => ({
        rid: enc.rid ?? null,
        idx,
        maxBitrate: enc.maxBitrate,
        maxFramerate: enc.maxFramerate,
        scaleResolutionDownBy: enc.scaleResolutionDownBy,
      }))
    } catch {
      return null
    }
  })
}

const applyCameraSenderEncodings = async (
  sender,
  {
    cameraEncoding,
    cameraBaseline,
    cameraEncodingLayer,
    disableUpperCameraLayers,
    lowestLayerMaxScaleDown,
    guardDisabledRids,
    reEnableRids,
  } = {},
) => {
  try {
    const params = sender.getParameters()
    if (!Array.isArray(params?.encodings) || params.encodings.length === 0) {
      return false
    }
    const isSingleSvc = params.encodings.length === 1
    let svcBaseline = svcBaselineBySender.get(sender)

    if (isSingleSvc && disableUpperCameraLayers === true && !svcBaseline) {
      svcBaseline = {
        scalabilityMode: params.encodings[0].scalabilityMode,
        maxBitrate: params.encodings[0].maxBitrate,
      }
      svcBaselineBySender.set(sender, svcBaseline)
    } else if (isSingleSvc && disableUpperCameraLayers === false) {
      svcBaselineBySender.delete(sender)
    }

    const nextEncodings = params.encodings.map((enc, idx) => {
      const updated = { ...enc }
      const key = layerKey(enc, idx)

      if (!isSingleSvc) {
        if (disableUpperCameraLayers === true) {
          if (idx > 0 && updated.active !== false) {
            guardDisabledRids?.add?.(key)
            updated.active = false
          }
        } else if (
          disableUpperCameraLayers === false &&
          reEnableRids?.has?.(key)
        ) {
          updated.active = true
        }
      } else if (disableUpperCameraLayers === true) {
        updated.active = true
        if (updated.scalabilityMode) {
          updated.scalabilityMode = stepDownScalabilityMode(
            updated.scalabilityMode,
          )
        }
      } else if (disableUpperCameraLayers === false && svcBaseline) {
        if (svcBaseline.scalabilityMode !== undefined) {
          updated.scalabilityMode = svcBaseline.scalabilityMode
        }
        if (
          cameraEncoding?.maxBitrate === undefined &&
          svcBaseline.maxBitrate !== undefined
        ) {
          updated.maxBitrate = svcBaseline.maxBitrate
        }
      }

      const baselineEntry = findBaselineEntry(cameraBaseline, enc, idx)
      if (baselineEntry) restoreEncodingBaseline(updated, baselineEntry)

      // WHY (2027-01-02 / effects-double-downscale): When CombinedVideoTransformer
      // has already capped frames to 640p/480p/320p, keeping scaleResolutionDownBy=4
      // on the sole active lowest simulcast layer crushes video to ~120x68 / 80x45
      // at the same bitrate. Clamp it to keep faces sharp without extra bandwidth.
      if (
        !isSingleSvc &&
        disableUpperCameraLayers === true &&
        idx === 0 &&
        typeof lowestLayerMaxScaleDown === "number" &&
        Number.isFinite(lowestLayerMaxScaleDown) &&
        lowestLayerMaxScaleDown >= 1 &&
        typeof updated.scaleResolutionDownBy === "number" &&
        updated.scaleResolutionDownBy > lowestLayerMaxScaleDown
      ) {
        updated.scaleResolutionDownBy = lowestLayerMaxScaleDown
      }

      // Ticket 12: restoring the baseline must not clobber the single-SVC
      // congestion bitrate cap applied while upper camera layers are disabled.
      if (
        isSingleSvc &&
        disableUpperCameraLayers === true &&
        cameraEncoding?.maxBitrate === undefined
      ) {
        const baseRate = svcBaseline?.maxBitrate ?? updated.maxBitrate
        updated.maxBitrate = Math.min(baseRate || 700_000, 350_000)
      }

      if (cameraEncoding) {
        const targetLowest = cameraEncodingLayer === "lowest"
        const isTop = isSingleSvc || idx === params.encodings.length - 1
        if (targetLowest) {
          if (idx === 0) {
            if (cameraEncoding.maxBitrate !== undefined) {
              updated.maxBitrate = cameraEncoding.maxBitrate
            }
            if (cameraEncoding.maxFramerate !== undefined) {
              updated.maxFramerate = cameraEncoding.maxFramerate
            }
          }
        } else {
          if (cameraEncoding.maxBitrate !== undefined) {
            updated.maxBitrate = isTop
              ? cameraEncoding.maxBitrate
              : Math.min(
                  updated.maxBitrate ?? cameraEncoding.maxBitrate,
                  cameraEncoding.maxBitrate,
                )
          }
          if (cameraEncoding.maxFramerate !== undefined) {
            if (isTop) {
              updated.maxFramerate = cameraEncoding.maxFramerate
            } else if (typeof updated.maxFramerate === "number") {
              updated.maxFramerate = Math.min(
                updated.maxFramerate,
                cameraEncoding.maxFramerate,
              )
            }
          }
        }
      }

      return updated
    })

    try {
      await sender.setParameters({ ...params, encodings: nextEncodings })
      return true
    } catch {
      // Some browsers reject live scalabilityMode or scaleResolutionDownBy mutations;
      // retry with bitrate/active adjustments only while keeping original values.
      const fallbackEncodings = nextEncodings.map((enc, idx) => {
        const original = params.encodings[idx]
        const originalMode = original?.scalabilityMode
        const originalScale = original?.scaleResolutionDownBy
        if (
          enc.scalabilityMode === originalMode &&
          enc.scaleResolutionDownBy === originalScale
        ) {
          return enc
        }
        const copy = { ...enc }
        if (originalMode === undefined) {
          delete copy.scalabilityMode
        } else {
          copy.scalabilityMode = originalMode
        }
        if (originalScale === undefined) {
          delete copy.scaleResolutionDownBy
        } else {
          copy.scaleResolutionDownBy = originalScale
        }
        return copy
      })
      await sender.setParameters({ ...params, encodings: fallbackEncodings })
      return true
    }
  } catch {
    return false
  }
}

const applyScreenShareSenderEncodings = async (
  sender,
  {
    screenShareEncoding,
    screenShareMaxFramerate,
    screenShareBaseline,
    lowerMaxBitrate,
    lowerMaxFramerate,
  } = {},
) => {
  try {
    const params = sender.getParameters()
    if (!Array.isArray(params?.encodings) || params.encodings.length === 0) {
      return false
    }
    const targetFps =
      screenShareMaxFramerate ?? screenShareEncoding?.maxFramerate
    const targetBitrate = screenShareEncoding?.maxBitrate
    const isMultiLayer = params.encodings.length > 1

    const nextEncodings = params.encodings.map((enc, idx) => {
      const updated = { ...enc }
      const baselineEntry = findBaselineEntry(screenShareBaseline, enc, idx)
      if (baselineEntry) restoreEncodingBaseline(updated, baselineEntry)

      if (!isMultiLayer) {
        if (targetBitrate !== undefined) {
          updated.maxBitrate = targetBitrate
        }
        if (targetFps !== undefined) {
          updated.maxFramerate = targetFps
        }
        return updated
      }

      const isTop = idx === params.encodings.length - 1
      if (isTop) {
        if (targetBitrate !== undefined) {
          updated.maxBitrate = targetBitrate
        }
        if (targetFps !== undefined) {
          updated.maxFramerate = targetFps
        }
      } else {
        // Lower simulcast layer (q): never inflate, only cap via Math.min.
        if (
          lowerMaxBitrate !== undefined &&
          typeof updated.maxBitrate === "number" &&
          Number.isFinite(updated.maxBitrate)
        ) {
          updated.maxBitrate = Math.min(updated.maxBitrate, lowerMaxBitrate)
        }
        if (
          lowerMaxFramerate !== undefined &&
          typeof updated.maxFramerate === "number" &&
          Number.isFinite(updated.maxFramerate)
        ) {
          updated.maxFramerate = Math.min(updated.maxFramerate, lowerMaxFramerate)
        }
      }
      return updated
    })

    await sender.setParameters({ ...params, encodings: nextEncodings })
    return true
  } catch {
    return false
  }
}

/**
 * Applies live bitrate, framerate, and simulcast layer toggles onto active
 * camera and screen-share RTCRtpSenders. Operations are queued per sender.
 */
export function applyLiveSenderEncodings(room, opts = {}) {
  if (!room) return Promise.resolve(false)
  const {
    cameraEncoding,
    cameraBaseline,
    disableUpperCameraLayers,
    screenShareEncoding,
    screenShareMaxFramerate,
    screenShareBaseline,
    lowerMaxBitrate,
    lowerMaxFramerate,
  } = opts
  const canSet = (sender) =>
    Boolean(
      sender &&
        typeof sender.getParameters === "function" &&
        typeof sender.setParameters === "function",
    )

  const operations = []
  const camSender = getSenderForSource(room, Track.Source.Camera)
  if (
    canSet(camSender) &&
    (cameraEncoding ||
      cameraBaseline ||
      disableUpperCameraLayers !== undefined)
  ) {
    operations.push(
      enqueueSenderOperation(camSender, () =>
        applyCameraSenderEncodings(camSender, opts),
      ),
    )
  }

  const ssSender = getSenderForSource(room, Track.Source.ScreenShare)
  if (
    canSet(ssSender) &&
    (screenShareEncoding ||
      screenShareMaxFramerate !== undefined ||
      screenShareBaseline ||
      lowerMaxBitrate !== undefined ||
      lowerMaxFramerate !== undefined)
  ) {
    operations.push(
      enqueueSenderOperation(ssSender, () =>
        applyScreenShareSenderEncodings(ssSender, opts),
      ),
    )
  }

  return Promise.all(operations).then((results) => results.some(Boolean))
}

const iterateStatsReports = (stats) => {
  if (!stats) return []
  if (typeof stats.values === "function") {
    return Array.from(stats.values())
  }
  if (Array.isArray(stats)) return stats
  return Object.values(stats)
}

const resolveScreenShareFps = ({ videoMode, largeRoom, tier = 0 }) => {
  if (tier >= 1) {
    return videoMode ? (largeRoom ? 8 : 10) : 5
  }
  if (videoMode) {
    return largeRoom ? 15 : 20
  }
  return largeRoom ? 8 : 10
}

/**
 * Monitors outbound RTCRtpSender stats + LiveKit connectionQuality and steps
 * through hysteresis-guarded congestion tiers (Tier 1 -> 2 -> 3) plus CPU
 * throttling for video effects without ever switching codecs.
 */
export const useUplinkGuard = ({
  room,
  isScreenSharing = false,
  isCameraEnabled = false,
  hasVideoEffects = false,
  screenShareVideoMode = false,
  isLargeRoom = false,
  segP95Ms = null,
  segP95MsRef = null,
  adaptiveEffectsCaps = true,
  disableVideoEffects,
  pollIntervalMs = DEFAULT_POLL_INTERVAL_MS,
  reEnableCooldownMs = DEFAULT_REENABLE_COOLDOWN_MS,
  syncRttToState = true,
  onRttChange = null,
  onStatsSample = null,
} = {}) => {
  const [tier, setTier] = useState(0)
  const [rttMs, setRttMs] = useState(null)
  const [uplinkStatus, setUplinkStatus] = useState("good")
  const [downlinkStatus, setDownlinkStatus] = useState("good")
  const [uplinkNotice, setUplinkNotice] = useState(false)
  const [cpuLimitedByStats, setCpuLimitedByStats] = useState(false)
  const [cpuNoticeDismissed, setCpuNoticeDismissed] = useState(false)
  const [cameraAutoPaused, setCameraAutoPaused] = useState(false)
  const [segConstrainedByPoll, setSegConstrainedByPoll] = useState(false)
  const [iosEffectsAutoPaused, setIosEffectsAutoPaused] = useState(false)

  const tierRef = useRef(0)
  const congestedCountRef = useRef(0)
  const healthyCountRef = useRef(0)
  const cpuLimitedCountRef = useRef(0)
  const cooldownUntilRef = useRef(0)
  const prevOutboundRef = useRef(new Map())
  const prevRemoteInboundRef = useRef(new Map())
  const cameraBaselineRef = useRef(null)
  const screenShareBaselineRef = useRef(null)
  const guardDisabledRidsRef = useRef(new Set())
  const rttMsRef = useRef(null)
  const rttSyncRef = useRef({ syncRttToState, onRttChange })
  const onStatsSampleRef = useRef(onStatsSample)
  onStatsSampleRef.current = onStatsSample
  const iosHighSegSinceRef = useRef(null)

  const stateRef = useRef({
    isScreenSharing,
    isCameraEnabled,
    hasVideoEffects,
    screenShareVideoMode,
    isLargeRoom,
    reEnableCooldownMs,
    disableVideoEffects,
    segP95Ms,
    segP95MsRef,
    adaptiveEffectsCaps,
  })
  useEffect(() => {
    stateRef.current = {
      isScreenSharing,
      isCameraEnabled,
      hasVideoEffects,
      screenShareVideoMode,
      isLargeRoom,
      reEnableCooldownMs,
      disableVideoEffects,
      segP95Ms,
      segP95MsRef,
      adaptiveEffectsCaps,
    }
  }, [
    isScreenSharing,
    isCameraEnabled,
    hasVideoEffects,
    screenShareVideoMode,
    isLargeRoom,
    reEnableCooldownMs,
    disableVideoEffects,
    segP95Ms,
    segP95MsRef,
    adaptiveEffectsCaps,
  ])

  useEffect(() => {
    rttSyncRef.current = { syncRttToState, onRttChange }
  }, [syncRttToState, onRttChange])

  useEffect(() => {
    setSegConstrainedByPoll(false)
    setIosEffectsAutoPaused(false)
    iosHighSegSinceRef.current = null
    if (rttMsRef.current === null) return
    rttMsRef.current = null
    rttSyncRef.current.onRttChange?.(null)
    if (rttSyncRef.current.syncRttToState !== false) {
      setRttMs(null)
    }
  }, [room])

  const readSegP95Ms = (directVal, refObj) => {
    if (typeof directVal === "number" && Number.isFinite(directVal)) return directVal
    const refVal = refObj?.current
    if (typeof refVal === "number" && Number.isFinite(refVal)) return refVal
    if (refVal && typeof refVal.segP95Ms === "number" && Number.isFinite(refVal.segP95Ms)) {
      return refVal.segP95Ms
    }
    return null
  }

  const segThresholdMs = isIosSafari()
    ? CPU_SEG_P95_IOS_SAFARI_MS
    : CPU_SEG_P95_DESKTOP_MS
  const segConstrained = Boolean(
    adaptiveEffectsCaps !== false &&
      ((typeof segP95Ms === "number" &&
        Number.isFinite(segP95Ms) &&
        segP95Ms > segThresholdMs) ||
        segConstrainedByPoll),
  )
  const cpuConstrained = Boolean(
    isCameraEnabled &&
      hasVideoEffects &&
      (cpuLimitedByStats || segConstrained),
  )
  const cpuConstrainedRef = useRef(cpuConstrained)
  cpuConstrainedRef.current = cpuConstrained
  const cpuNotice = Boolean(cpuConstrained && !cpuNoticeDismissed)

  useEffect(() => {
    if (!cpuConstrained) {
      setCpuNoticeDismissed(false)
    }
  }, [cpuConstrained])

  const captureBaselines = useCallback(async () => {
    const [camSnapshot, ssSnapshot] = await Promise.all([
      cameraBaselineRef.current
        ? Promise.resolve(null)
        : snapshotSenderEncodings(
            getSenderForSource(room, Track.Source.Camera),
          ),
      screenShareBaselineRef.current
        ? Promise.resolve(null)
        : snapshotSenderEncodings(
            getSenderForSource(room, Track.Source.ScreenShare),
          ),
    ])
    if (camSnapshot) cameraBaselineRef.current = camSnapshot
    if (ssSnapshot) screenShareBaselineRef.current = ssSnapshot
  }, [room])

  const applyTierTransition = useCallback(
    async (nextTier, prevTier) => {
      const {
        isScreenSharing: sharing,
        screenShareVideoMode: videoMode,
        isLargeRoom: largeRoom,
      } = stateRef.current
      const tier1ScreenFps = resolveScreenShareFps({
        videoMode,
        largeRoom,
        tier: 1,
      })
      const fullScreenFps = resolveScreenShareFps({
        videoMode,
        largeRoom,
        tier: 0,
      })
      const screenShareTier2Cap = videoMode ? 1_200_000 : 900_000

      if (nextTier > 0) {
        await captureBaselines()
      }

      const hasEffects = Boolean(stateRef.current.hasVideoEffects)
      const isCpu = Boolean(cpuConstrainedRef.current)
      if (nextTier === 1) {
        const recovering = prevTier >= 2
        if (recovering) setUplinkNotice(false)
        await applyLiveSenderEncodings(room, {
          disableUpperCameraLayers: true,
          lowestLayerMaxScaleDown: hasEffects ? (isCpu ? 1 : 2) : undefined,
          guardDisabledRids: guardDisabledRidsRef.current,
          cameraBaseline: recovering ? cameraBaselineRef.current : undefined,
          screenShareBaseline: recovering
            ? screenShareBaselineRef.current
            : undefined,
          screenShareMaxFramerate: tier1ScreenFps,
        })
      } else if (nextTier === 2) {
        setUplinkNotice(true)
        await applyLiveSenderEncodings(room, {
          disableUpperCameraLayers: true,
          lowestLayerMaxScaleDown: hasEffects ? 1 : undefined,
          guardDisabledRids: guardDisabledRidsRef.current,
          cameraEncoding: { maxBitrate: 120_000, maxFramerate: 12 },
          cameraEncodingLayer: "lowest",
          screenShareEncoding: { maxBitrate: screenShareTier2Cap },
          screenShareMaxFramerate: tier1ScreenFps,
        })
      } else if (nextTier === 3) {
        setUplinkNotice(true)
        // Hold lowest camera layer at 180p @ 8fps and NEVER auto-disable camera.
        await applyLiveSenderEncodings(room, {
          disableUpperCameraLayers: true,
          lowestLayerMaxScaleDown: hasEffects ? 1 : undefined,
          guardDisabledRids: guardDisabledRidsRef.current,
          cameraEncoding: { maxBitrate: 100_000, maxFramerate: 8 },
          cameraEncodingLayer: "lowest",
          ...(sharing
            ? {
                screenShareEncoding: { maxBitrate: screenShareTier2Cap },
                screenShareMaxFramerate: tier1ScreenFps,
              }
            : {}),
        })
      } else if (nextTier === 0) {
        setUplinkNotice(false)
        setCameraAutoPaused(false)
        await applyLiveSenderEncodings(room, {
          disableUpperCameraLayers: false,
          reEnableRids: new Set(guardDisabledRidsRef.current),
          cameraBaseline: cameraBaselineRef.current,
          screenShareBaseline: screenShareBaselineRef.current,
          screenShareMaxFramerate: fullScreenFps,
        })
        cameraBaselineRef.current = null
        screenShareBaselineRef.current = null
        guardDisabledRidsRef.current.clear()
      }
    },
    [captureBaselines, room],
  )

  const reEnableCamera = useCallback(async () => {
    cooldownUntilRef.current = Date.now() + stateRef.current.reEnableCooldownMs
    setCameraAutoPaused(false)
    if (tierRef.current >= 3) {
      tierRef.current = 2
      setTier(2)
      congestedCountRef.current = TIER2_CONGESTED_POLLS
    }
    try {
      await room?.localParticipant?.setCameraEnabled?.(true)
    } catch {
      /* ignore setCameraEnabled errors */
    }
  }, [room])

  useEffect(() => {
    if (!room) return undefined

    let cancelled = false
    let pollingInFlight = false

    const poll = async () => {
      if (cancelled || pollingInFlight) return
      pollingInFlight = true
      try {
        const connQuality = normalizeConnectionQuality(
          room.localParticipant?.connectionQuality,
        )
        const nextDownlink =
          connQuality === CONNECTION_QUALITY_LOST
            ? "lost"
            : connQuality === CONNECTION_QUALITY_POOR
              ? "poor"
              : "good"
        setDownlinkStatus(nextDownlink)

        const senderEntries = [
          { kind: "camera", sender: getSenderForSource(room, Track.Source.Camera) },
          { kind: "screen", sender: getSenderForSource(room, Track.Source.ScreenShare) },
        ].filter((entry) => entry.sender && typeof entry.sender.getStats === "function")

        let measuredRttMs = null
        let measuredLossPct = null
        let bandwidthLimited = false
        let cpuLimited = false
        let highPacketLoss = false
        let nackSpike = false
        let sampleNackDelta = 0
        let sampleQLimitBwMs = 0
        let sampleQLimitCpuMs = 0
        const sampleVideo = {
          camera: { kbps: null, fps: null, codec: null, seen: false },
          screen: { kbps: null, fps: null, codec: null, seen: false },
        }

        const statsList = await Promise.all(
          senderEntries.map((entry) => entry.sender.getStats().catch(() => null)),
        )
        if (cancelled) return

        for (let senderIdx = 0; senderIdx < statsList.length; senderIdx += 1) {
          const stats = statsList[senderIdx]
          const senderKind = senderEntries[senderIdx]?.kind === "screen" ? "screen" : "camera"
          const reports = iterateStatsReports(stats)
          const codecMimeById = new Map()
          for (const report of reports) {
            if (report && report.type === "codec" && report.id != null) {
              codecMimeById.set(String(report.id), report.mimeType)
            }
          }
          for (const report of reports) {
            if (!report || typeof report !== "object") continue

            if (
              report.type === "outbound-rtp" &&
              (report.kind === "video" || report.mediaType === "video")
            ) {
              if (report.qualityLimitationReason === "bandwidth") {
                bandwidthLimited = true
              }
              if (report.qualityLimitationReason === "cpu") {
                cpuLimited = true
              }

              const key = String(report.ssrc ?? report.id ?? "default")
              const prev = prevOutboundRef.current.get(key)
              const nackCount = Number(report.nackCount ?? 0)
              const packetsSent = Number(report.packetsSent ?? 0)
              if (prev) {
                const nackDelta = Math.max(0, nackCount - prev.nackCount)
                const sentDelta = Math.max(0, packetsSent - prev.packetsSent)
                sampleNackDelta += nackDelta
                if (isNackCongested({ nackDelta, sentDelta })) {
                  nackSpike = true
                }
              }
              const bytesSent = Number(report.bytesSent)
              const framesSent = Number(report.framesSent)
              const timestamp = Number(report.timestamp)
              const hasTiming =
                Boolean(prev) &&
                Number.isFinite(bytesSent) &&
                Number.isFinite(prev.bytesSent) &&
                Number.isFinite(timestamp) &&
                Number.isFinite(prev.timestamp) &&
                timestamp > prev.timestamp
              const kbps = hasTiming
                ? Math.max(0, ((bytesSent - prev.bytesSent) * 8) / (timestamp - prev.timestamp))
                : null
              const reportedFps = Number(report.framesPerSecond)
              let fps = Number.isFinite(reportedFps) ? Math.max(0, reportedFps) : null
              if (fps === null) {
                fps =
                  hasTiming && Number.isFinite(framesSent) && Number.isFinite(prev.framesSent)
                    ? Math.max(0, ((framesSent - prev.framesSent) * 1000) / (timestamp - prev.timestamp))
                    : null
              }
              const qLimitDurations = report.qualityLimitationDurations
              let nextPrevOutbound
              if (qLimitDurations && typeof qLimitDurations === "object") {
                const bwSec = Number(qLimitDurations.bandwidth ?? 0)
                const cpuSec = Number(qLimitDurations.cpu ?? 0)
                if (prev) {
                  sampleQLimitBwMs += Math.max(
                    0,
                    Math.round((bwSec - (Number(prev.qLimitBwSec) || 0)) * 1000),
                  )
                  sampleQLimitCpuMs += Math.max(
                    0,
                    Math.round((cpuSec - (Number(prev.qLimitCpuSec) || 0)) * 1000),
                  )
                }
                nextPrevOutbound = {
                  nackCount,
                  packetsSent,
                  bytesSent,
                  framesSent,
                  timestamp,
                  qLimitBwSec: bwSec,
                  qLimitCpuSec: cpuSec,
                }
              } else {
                if (report.qualityLimitationReason === "bandwidth") {
                  sampleQLimitBwMs += pollIntervalMs
                } else if (report.qualityLimitationReason === "cpu") {
                  sampleQLimitCpuMs += pollIntervalMs
                }
                nextPrevOutbound = {
                  nackCount,
                  packetsSent,
                  bytesSent,
                  framesSent,
                  timestamp,
                  qLimitBwSec: Number(prev?.qLimitBwSec) || 0,
                  qLimitCpuSec: Number(prev?.qLimitCpuSec) || 0,
                }
              }
              prevOutboundRef.current.set(key, nextPrevOutbound)
              const videoSample = sampleVideo[senderKind]
              videoSample.seen = true
              if (Number.isFinite(kbps)) {
                videoSample.kbps = (videoSample.kbps ?? 0) + kbps
              }
              if (Number.isFinite(fps)) {
                videoSample.fps = videoSample.fps === null ? fps : Math.max(videoSample.fps, fps)
              }
              const codecMime =
                report.codecId != null ? codecMimeById.get(String(report.codecId)) : null
              const normalizedCodec = normalizeCodec(codecMime)
              if (normalizedCodec) videoSample.codec = normalizedCodec
            } else if (report.type === "remote-inbound-rtp") {
              if (typeof report.roundTripTime === "number") {
                const candidateRtt = Math.round(report.roundTripTime * 1000)
                if (measuredRttMs === null || candidateRtt > measuredRttMs) {
                  measuredRttMs = candidateRtt
                }
              }

              if (
                typeof report.fractionLost === "number" &&
                Number.isFinite(report.fractionLost)
              ) {
                const candidateLoss = Math.min(100, Math.max(0, report.fractionLost * 100))
                if (measuredLossPct === null || candidateLoss > measuredLossPct) {
                  measuredLossPct = candidateLoss
                }
              }
              if (
                typeof report.fractionLost === "number" &&
                report.fractionLost > PACKET_LOSS_THRESHOLD
              ) {
                highPacketLoss = true
              } else if (
                typeof report.packetsLost === "number" &&
                typeof report.packetsReceived === "number"
              ) {
                const key = String(report.ssrc ?? report.id ?? "remote")
                const prev = prevRemoteInboundRef.current.get(key)
                if (prev) {
                  const lostDelta = Math.max(
                    0,
                    report.packetsLost - prev.packetsLost,
                  )
                  const recvDelta = Math.max(
                    0,
                    report.packetsReceived - prev.packetsReceived,
                  )
                  const totalDelta = lostDelta + recvDelta
                  if (totalDelta > 0) {
                    const ratio = lostDelta / totalDelta
                    if (ratio > PACKET_LOSS_THRESHOLD) {
                      highPacketLoss = true
                    }
                    const candidateLoss = Math.min(100, Math.max(0, ratio * 100))
                    if (measuredLossPct === null || candidateLoss > measuredLossPct) {
                      measuredLossPct = candidateLoss
                    }
                  }
                }
                prevRemoteInboundRef.current.set(key, {
                  packetsLost: report.packetsLost,
                  packetsReceived: report.packetsReceived,
                })
              }
            } else if (
              report.type === "candidate-pair" &&
              (report.nominated ||
                report.state === "succeeded" ||
                report.currentRoundTripTime !== undefined)
            ) {
              if (typeof report.currentRoundTripTime === "number") {
                const candidateRtt = Math.round(
                  report.currentRoundTripTime * 1000,
                )
                if (measuredRttMs === null || candidateRtt > measuredRttMs) {
                  measuredRttMs = candidateRtt
                }
              }
            }
          }
        }

        if (measuredRttMs !== null) {
          if (rttMsRef.current !== measuredRttMs) {
            rttMsRef.current = measuredRttMs
            rttSyncRef.current.onRttChange?.(measuredRttMs)
          }
          if (rttSyncRef.current.syncRttToState !== false) {
            setRttMs(measuredRttMs)
          }
        }

        // Runtime CPU limitation check (strict: only with camera + effects).
        const effectsActive = Boolean(
          stateRef.current.isCameraEnabled &&
            stateRef.current.hasVideoEffects,
        )
        if (effectsActive) {
          const polledSegP95Ms = readSegP95Ms(
            stateRef.current.segP95Ms,
            stateRef.current.segP95MsRef,
          )
          const pollSegThresholdMs = isIosSafari()
            ? CPU_SEG_P95_IOS_SAFARI_MS
            : CPU_SEG_P95_DESKTOP_MS
          const polledSegOver =
            stateRef.current.adaptiveEffectsCaps !== false &&
            polledSegP95Ms !== null &&
            polledSegP95Ms > pollSegThresholdMs
          setSegConstrainedByPoll((prev) => (prev === polledSegOver ? prev : polledSegOver))
          // iOS Safari thermal guard: pause effects after sustained high frame time.
          const shouldWatchIosAutoPause =
            stateRef.current.adaptiveEffectsCaps !== false &&
            isIosSafari() &&
            polledSegP95Ms !== null &&
            polledSegP95Ms > CPU_SEG_P95_IOS_SAFARI_MS
          if (shouldWatchIosAutoPause) {
            const now = Date.now()
            if (iosHighSegSinceRef.current === null) {
              iosHighSegSinceRef.current = now
            } else if (now - iosHighSegSinceRef.current >= IOS_AUTO_PAUSE_PERSIST_MS) {
              iosHighSegSinceRef.current = null
              setIosEffectsAutoPaused(true)
              stateRef.current.disableVideoEffects?.()
            }
          } else {
            iosHighSegSinceRef.current = null
          }
          if (cpuLimited) {
            cpuLimitedCountRef.current += 1
          } else {
            cpuLimitedCountRef.current = 0
          }
          setCpuLimitedByStats(cpuLimitedCountRef.current >= 2)
        } else {
          cpuLimitedCountRef.current = 0
          setCpuLimitedByStats(false)
          setSegConstrainedByPoll((prev) => (prev ? false : prev))
          iosHighSegSinceRef.current = null
        }

        const congested =
          connQuality === CONNECTION_QUALITY_POOR ||
          connQuality === CONNECTION_QUALITY_LOST ||
          bandwidthLimited ||
          (measuredRttMs !== null && measuredRttMs > HIGH_RTT_MS) ||
          highPacketLoss ||
          nackSpike

        const currentTier = tierRef.current
        let nextTier = currentTier

        if (congested) {
          healthyCountRef.current = 0
          congestedCountRef.current += 1
          const c = congestedCountRef.current

          if (c >= TIER3_CONGESTED_POLLS) {
            nextTier =
              Date.now() >= cooldownUntilRef.current
                ? Math.max(currentTier, 3)
                : Math.max(currentTier, 2)
          } else if (c >= TIER2_CONGESTED_POLLS) {
            nextTier = Math.max(currentTier, 2)
          } else if (c >= TIER1_CONGESTED_POLLS) {
            nextTier = Math.max(currentTier, 1)
          }
        } else {
          congestedCountRef.current = 0
          if (currentTier > 0) {
            healthyCountRef.current += 1
            if (healthyCountRef.current >= RECOVERY_HEALTHY_POLLS) {
              nextTier = currentTier - 1
              healthyCountRef.current = 0
            }
          }
        }

        try {
          const camSample = sampleVideo.camera
          const screenSample = sampleVideo.screen
          onStatsSampleRef.current?.({
            ts: Date.now(),
            rttMs: measuredRttMs,
            lossPct: measuredLossPct,
            nackDelta: sampleNackDelta,
            qLimitBwMs: sampleQLimitBwMs,
            qLimitCpuMs: sampleQLimitCpuMs,
            uplinkTier: nextTier,
            camOutKbps: camSample.seen ? camSample.kbps : null,
            camOutFps: camSample.seen ? camSample.fps : null,
            screenOutKbps: screenSample.seen ? screenSample.kbps : null,
            screenOutFps: screenSample.seen ? screenSample.fps : null,
            cameraCodec: camSample.codec,
            screenCodec: screenSample.codec,
            trackKind: screenSample.seen
              ? "screen_out"
              : camSample.seen
                ? "cam_out"
                : null,
          })
        } catch {
          /* telemetry callback errors must never affect uplink guard */
        }

        if (connQuality === CONNECTION_QUALITY_LOST) {
          setUplinkStatus("lost")
        } else if (
          nextTier >= 1 ||
          connQuality === CONNECTION_QUALITY_POOR ||
          congested
        ) {
          setUplinkStatus("poor")
        } else {
          setUplinkStatus("good")
        }

        if (nextTier !== currentTier) {
          tierRef.current = nextTier
          setTier(nextTier)
          await applyTierTransition(nextTier, currentTier)
        }
      } finally {
        pollingInFlight = false
      }
    }

    const intervalId = setInterval(poll, pollIntervalMs)
    return () => {
      cancelled = true
      clearInterval(intervalId)
    }
  }, [room, pollIntervalMs, applyTierTransition])

  const targetEffectMaxDim =
    tier >= 2
      ? 320
      : cpuConstrained
        ? 480
        : isScreenSharing
          ? 640
          : null

  const dismissCpuNotice = useCallback(() => setCpuNoticeDismissed(true), [])
  const dismissIosEffectsNotice = useCallback(() => setIosEffectsAutoPaused(false), [])

  return useMemo(
    () => ({
      tier,
      rttMs,
      rttMsRef,
      uplinkStatus,
      downlinkStatus,
      uplinkNotice,
      cpuConstrained,
      cpuNotice,
      cameraAutoPaused,
      iosEffectsAutoPaused,
      targetEffectMaxDim,
      reEnableCamera,
      dismissCpuNotice,
      dismissIosEffectsNotice,
      disableVideoEffects,
    }),
    [
      tier,
      rttMs,
      uplinkStatus,
      downlinkStatus,
      uplinkNotice,
      cpuConstrained,
      cpuNotice,
      cameraAutoPaused,
      iosEffectsAutoPaused,
      targetEffectMaxDim,
      reEnableCamera,
      dismissCpuNotice,
      dismissIosEffectsNotice,
      disableVideoEffects,
    ],
  )
}
