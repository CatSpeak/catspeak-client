import { useCallback, useEffect, useRef, useState } from "react"
import { Track } from "livekit-client"
import {
  CONNECTION_QUALITY_LOST,
  CONNECTION_QUALITY_POOR,
  normalizeConnectionQuality,
} from "@/features/video-call/utils/callPolicy"

const DEFAULT_POLL_INTERVAL_MS = 2000
const DEFAULT_REENABLE_COOLDOWN_MS = 15_000
const TIER1_CONGESTED_POLLS = 2
const TIER2_CONGESTED_POLLS = 5
const TIER3_CONGESTED_POLLS = 8
const RECOVERY_HEALTHY_POLLS = 8
const HIGH_RTT_MS = 350
const PACKET_LOSS_THRESHOLD = 0.05
const NACK_DELTA_SPIKE = 10

const svcBaselineBySender = new WeakMap()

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

/**
 * Applies live bitrate, framerate, scaleResolutionDownBy, and simulcast layer
 * toggles directly onto active camera and screen-share RTCRtpSenders.
 */
export async function applyLiveSenderEncodings(
  room,
  {
    cameraEncoding,
    screenShareEncoding,
    disableUpperCameraLayers,
    screenShareMaxFramerate,
  } = {},
) {
  if (!room) return

  const camSender = getSenderForSource(room, Track.Source.Camera)
  if (
    camSender &&
    typeof camSender.getParameters === "function" &&
    typeof camSender.setParameters === "function" &&
    (cameraEncoding || disableUpperCameraLayers !== undefined)
  ) {
    try {
      const params = camSender.getParameters()
      if (Array.isArray(params?.encodings) && params.encodings.length > 0) {
        const isSingleSvc = params.encodings.length === 1
        let svcBaseline = svcBaselineBySender.get(camSender)

        if (isSingleSvc && disableUpperCameraLayers === true && !svcBaseline) {
          svcBaseline = {
            scalabilityMode: params.encodings[0].scalabilityMode,
            maxBitrate: params.encodings[0].maxBitrate,
          }
          svcBaselineBySender.set(camSender, svcBaseline)
        } else if (isSingleSvc && disableUpperCameraLayers === false) {
          svcBaselineBySender.delete(camSender)
        }

        const nextEncodings = params.encodings.map((enc, idx) => {
          const updated = { ...enc }
          if (!isSingleSvc) {
            if (disableUpperCameraLayers === true) {
              updated.active = idx === 0
            } else if (disableUpperCameraLayers === false) {
              updated.active = true
            }
          } else if (disableUpperCameraLayers === true) {
            updated.active = true
            if (updated.scalabilityMode) {
              updated.scalabilityMode = stepDownScalabilityMode(
                updated.scalabilityMode,
              )
            }
            if (cameraEncoding?.maxBitrate === undefined) {
              const baseRate = svcBaseline?.maxBitrate ?? updated.maxBitrate
              updated.maxBitrate = Math.min(baseRate || 700_000, 350_000)
            }
          } else if (disableUpperCameraLayers === false) {
            updated.active = true
            if (svcBaseline) {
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
          }

          if (cameraEncoding) {
            const isExplicitDownscale =
              cameraEncoding.scaleResolutionDownBy !== undefined
            if (isExplicitDownscale || isSingleSvc) {
              if (cameraEncoding.maxBitrate !== undefined) {
                updated.maxBitrate =
                  idx === 0 || isSingleSvc
                    ? cameraEncoding.maxBitrate
                    : Math.min(
                        updated.maxBitrate ?? cameraEncoding.maxBitrate,
                        cameraEncoding.maxBitrate,
                      )
              }
              if (cameraEncoding.maxFramerate !== undefined) {
                updated.maxFramerate = cameraEncoding.maxFramerate
              }
              if (isExplicitDownscale && idx === 0) {
                if (cameraEncoding.scaleResolutionDownBy === null) {
                  delete updated.scaleResolutionDownBy
                } else {
                  updated.scaleResolutionDownBy =
                    cameraEncoding.scaleResolutionDownBy
                }
              }
            } else {
              // Multi-layer simulcast live quality update: top layer takes the
              // target bitrate, lower layers are capped not to exceed it.
              const isTopLayer = idx === params.encodings.length - 1
              if (cameraEncoding.maxBitrate !== undefined) {
                updated.maxBitrate = isTopLayer
                  ? cameraEncoding.maxBitrate
                  : Math.min(
                      updated.maxBitrate ?? cameraEncoding.maxBitrate,
                      cameraEncoding.maxBitrate,
                    )
              }
              if (cameraEncoding.maxFramerate !== undefined) {
                updated.maxFramerate = cameraEncoding.maxFramerate
              }
            }
          }

          return updated
        })

        try {
          await camSender.setParameters({ ...params, encodings: nextEncodings })
        } catch {
          // Some browsers reject live scalabilityMode mutations; retry with
          // bitrate/active adjustments only while keeping original scalabilityMode.
          const fallbackEncodings = nextEncodings.map((enc, idx) => {
            const originalMode = params.encodings[idx]?.scalabilityMode
            if (enc.scalabilityMode === originalMode) return enc
            const copy = { ...enc }
            if (originalMode === undefined) {
              delete copy.scalabilityMode
            } else {
              copy.scalabilityMode = originalMode
            }
            return copy
          })
          await camSender.setParameters({
            ...params,
            encodings: fallbackEncodings,
          })
        }
      }
    } catch {
      /* ignore transient RTCRtpSender.setParameters errors */
    }
  }

  const ssSender = getSenderForSource(room, Track.Source.ScreenShare)
  if (
    ssSender &&
    typeof ssSender.getParameters === "function" &&
    typeof ssSender.setParameters === "function" &&
    (screenShareEncoding || screenShareMaxFramerate !== undefined)
  ) {
    try {
      const params = ssSender.getParameters()
      if (Array.isArray(params?.encodings) && params.encodings.length > 0) {
        const targetFps =
          screenShareMaxFramerate ?? screenShareEncoding?.maxFramerate
        const nextEncodings = params.encodings.map((enc) => {
          const updated = { ...enc }
          if (screenShareEncoding?.maxBitrate !== undefined) {
            updated.maxBitrate = screenShareEncoding.maxBitrate
          }
          if (targetFps !== undefined) {
            updated.maxFramerate = targetFps
          }
          return updated
        })
        await ssSender.setParameters({ ...params, encodings: nextEncodings })
      }
    } catch {
      /* ignore transient screen-share setParameters errors */
    }
  }
}

const iterateStatsReports = (stats) => {
  if (!stats) return []
  if (typeof stats.values === "function") {
    return Array.from(stats.values())
  }
  if (Array.isArray(stats)) return stats
  return Object.values(stats)
}

const isLowCoreMachine = () => {
  try {
    return (
      typeof navigator !== "undefined" &&
      typeof navigator.hardwareConcurrency === "number" &&
      navigator.hardwareConcurrency > 0 &&
      navigator.hardwareConcurrency <= 4
    )
  } catch {
    return false
  }
}

/**
 * Monitors outbound RTCRtpSender stats + LiveKit connectionQuality and steps
 * through hysteresis-guarded congestion tiers (Tier 1 -> 2 -> 3) plus CPU
 * throttling for video effects without ever switching VP9 -> VP8.
 */
export const useUplinkGuard = ({
  room,
  isScreenSharing = false,
  isCameraEnabled = false,
  hasVideoEffects = false,
  screenShareVideoMode = false,
  disableVideoEffects,
  pollIntervalMs = DEFAULT_POLL_INTERVAL_MS,
  reEnableCooldownMs = DEFAULT_REENABLE_COOLDOWN_MS,
} = {}) => {
  const [tier, setTier] = useState(0)
  const [rttMs, setRttMs] = useState(null)
  const [uplinkStatus, setUplinkStatus] = useState("good")
  const [downlinkStatus, setDownlinkStatus] = useState("good")
  const [uplinkNotice, setUplinkNotice] = useState(false)
  const [cpuLimitedByStats, setCpuLimitedByStats] = useState(false)
  const [cpuNoticeDismissed, setCpuNoticeDismissed] = useState(false)
  const [cameraAutoPaused, setCameraAutoPaused] = useState(false)
  const [prevHasEffects, setPrevHasEffects] = useState(Boolean(hasVideoEffects))
  if (Boolean(hasVideoEffects) !== prevHasEffects) {
    setPrevHasEffects(Boolean(hasVideoEffects))
    if (!hasVideoEffects) {
      setCpuNoticeDismissed(false)
    }
  }

  const tierRef = useRef(0)
  const congestedCountRef = useRef(0)
  const healthyCountRef = useRef(0)
  const cpuLimitedCountRef = useRef(0)
  const cooldownUntilRef = useRef(0)
  const prevOutboundRef = useRef(new Map())
  const prevRemoteInboundRef = useRef(new Map())
  const baselineCameraRef = useRef(null)

  const stateRef = useRef({
    isScreenSharing,
    isCameraEnabled,
    hasVideoEffects,
    screenShareVideoMode,
    reEnableCooldownMs,
    disableVideoEffects,
  })
  useEffect(() => {
    stateRef.current = {
      isScreenSharing,
      isCameraEnabled,
      hasVideoEffects,
      screenShareVideoMode,
      reEnableCooldownMs,
      disableVideoEffects,
    }
  }, [
    isScreenSharing,
    isCameraEnabled,
    hasVideoEffects,
    screenShareVideoMode,
    reEnableCooldownMs,
    disableVideoEffects,
  ])

  const lowCore = isLowCoreMachine()
  const cpuConstrained = Boolean(
    hasVideoEffects && (lowCore || cpuLimitedByStats),
  )
  const cpuNotice = Boolean(cpuConstrained && !cpuNoticeDismissed)

  const captureCameraBaseline = useCallback(() => {
    if (baselineCameraRef.current) return
    const camSender = getSenderForSource(room, Track.Source.Camera)
    const params = camSender?.getParameters?.()
    const enc0 = params?.encodings?.[0]
    if (enc0) {
      baselineCameraRef.current = {
        maxBitrate: enc0.maxBitrate,
        maxFramerate: enc0.maxFramerate,
        scaleResolutionDownBy: enc0.scaleResolutionDownBy ?? null,
      }
    }
  }, [room])

  const getDownscaleFor180p = useCallback(() => {
    const camPub = room?.localParticipant?.getTrackPublication?.(
      Track.Source.Camera,
    )
    const height =
      camPub?.track?.mediaStreamTrack?.getSettings?.()?.height ??
      camPub?.dimensions?.height ??
      (stateRef.current.isScreenSharing ? 360 : 720)
    return Math.max(1, Math.round((height || 720) / 180))
  }, [room])

  const applyTierTransition = useCallback(
    async (nextTier, prevTier) => {
      const {
        isScreenSharing: sharing,
        isCameraEnabled: camOn,
        screenShareVideoMode: videoMode,
      } = stateRef.current

      const tier1ScreenFps = videoMode ? 8 : 5
      const restoredScreenFps = videoMode ? 15 : 8

      if (nextTier === 1) {
        if (prevTier === 0) captureCameraBaseline()
        setUplinkNotice(false)
        await applyLiveSenderEncodings(room, {
          disableUpperCameraLayers: true,
          cameraEncoding:
            prevTier >= 2 && baselineCameraRef.current
              ? {
                  maxFramerate: baselineCameraRef.current.maxFramerate,
                  scaleResolutionDownBy:
                    baselineCameraRef.current.scaleResolutionDownBy,
                }
              : undefined,
          screenShareMaxFramerate: tier1ScreenFps,
        })
      } else if (nextTier === 2) {
        if (prevTier === 0) captureCameraBaseline()
        setUplinkNotice(true)
        await applyLiveSenderEncodings(room, {
          disableUpperCameraLayers: true,
          cameraEncoding: {
            maxBitrate: 150_000,
            maxFramerate: 10,
            scaleResolutionDownBy: getDownscaleFor180p(),
          },
          screenShareMaxFramerate: tier1ScreenFps,
        })
      } else if (nextTier === 3) {
        if (prevTier === 0) captureCameraBaseline()
        setUplinkNotice(true)
        if (sharing && camOn) {
          setCameraAutoPaused(true)
          try {
            await room?.localParticipant?.setCameraEnabled?.(false)
          } catch {
            /* ignore setCameraEnabled errors */
          }
        } else {
          // Camera-only: hold at 180p @ 8fps and NEVER turn off camera.
          await applyLiveSenderEncodings(room, {
            disableUpperCameraLayers: true,
            cameraEncoding: {
              maxBitrate: 120_000,
              maxFramerate: 8,
              scaleResolutionDownBy: getDownscaleFor180p(),
            },
          })
        }
      } else if (nextTier === 0) {
        setUplinkNotice(false)
        setCameraAutoPaused(false)
        await applyLiveSenderEncodings(room, {
          disableUpperCameraLayers: false,
          cameraEncoding: baselineCameraRef.current ?? undefined,
          screenShareMaxFramerate: restoredScreenFps,
        })
        baselineCameraRef.current = null
      }
    },
    [captureCameraBaseline, getDownscaleFor180p, room],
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

      const senders = [
        getSenderForSource(room, Track.Source.Camera),
        getSenderForSource(room, Track.Source.ScreenShare),
      ].filter((s) => s && typeof s.getStats === "function")

      let measuredRttMs = null
      let bandwidthLimited = false
      let cpuLimited = false
      let highPacketLoss = false
      let nackSpike = false

      const statsList = await Promise.all(
        senders.map((sender) => sender.getStats().catch(() => null)),
      )
      if (cancelled) return

      for (const stats of statsList) {
        const reports = iterateStatsReports(stats)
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
              if (
                nackDelta >= NACK_DELTA_SPIKE ||
                (sentDelta > 0 && nackDelta / sentDelta > PACKET_LOSS_THRESHOLD)
              ) {
                nackSpike = true
              }
            }
            prevOutboundRef.current.set(key, { nackCount, packetsSent })
          } else if (report.type === "remote-inbound-rtp") {
            if (typeof report.roundTripTime === "number") {
              const candidateRtt = Math.round(report.roundTripTime * 1000)
              if (measuredRttMs === null || candidateRtt > measuredRttMs) {
                measuredRttMs = candidateRtt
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
                if (totalDelta > 0 && lostDelta / totalDelta > PACKET_LOSS_THRESHOLD) {
                  highPacketLoss = true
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
              const candidateRtt = Math.round(report.currentRoundTripTime * 1000)
              if (measuredRttMs === null || candidateRtt > measuredRttMs) {
                measuredRttMs = candidateRtt
              }
            }
          }
        }
      }

      if (measuredRttMs !== null) {
        setRttMs(measuredRttMs)
      }

      // CPU limitation check (never switches VP9 -> VP8)
      if (stateRef.current.hasVideoEffects) {
        if (cpuLimited) {
          cpuLimitedCountRef.current += 1
        } else {
          cpuLimitedCountRef.current = 0
        }
        const limitedByStats = cpuLimitedCountRef.current >= 2
        setCpuLimitedByStats(limitedByStats)
        if (limitedByStats) {
          setCpuNoticeDismissed(false)
        }
      } else {
        cpuLimitedCountRef.current = 0
        setCpuLimitedByStats(false)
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
          if (Date.now() >= cooldownUntilRef.current) {
            nextTier = Math.max(currentTier, 3)
          } else {
            nextTier = Math.max(currentTier, 2)
          }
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
      : isScreenSharing
        ? 640
        : cpuConstrained
          ? 480
          : null

  const dismissCpuNotice = useCallback(() => setCpuNoticeDismissed(true), [])

  return {
    tier,
    rttMs,
    uplinkStatus,
    downlinkStatus,
    uplinkNotice,
    cpuConstrained,
    cpuNotice,
    cameraAutoPaused,
    targetEffectMaxDim,
    reEnableCamera,
    dismissCpuNotice,
    disableVideoEffects,
  }
}
