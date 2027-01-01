import { describe, expect, it } from "vitest"

import {
  CAMERA_CODEC_H264,
  CAMERA_CODEC_VP8,
  CAMERA_CODEC_VP9,
  EGRESS_PROFILE_FULL,
  EGRESS_PROFILE_STANDARD,
  TRACK_SOURCE_CAMERA,
  TRACK_SOURCE_SCREEN_SHARE,
  VIDEO_QUALITY_HIGH,
  VIDEO_QUALITY_LOW,
  normalizeMediaFlags,
  resolveCallPolicy,
  resolveSubscriptionPlan,
} from "./callPolicy.js"
import {
  ADR_0026_BUDGETS,
  LOW_POWER_CONSECUTIVE_SAMPLES,
  computeLongTaskTimeRatio,
  createLowPowerOverloadTracker,
  evaluatePerfBudgets,
  isOverloadedTelemetrySample,
} from "./lowPowerSuggestion.js"

describe("normalizeMediaFlags", () => {
  it("defaults lowPowerSuggestionEnabled to true", () => {
    expect(normalizeMediaFlags(null).lowPowerSuggestionEnabled).toBe(true)
    expect(normalizeMediaFlags({}).lowPowerSuggestionEnabled).toBe(true)
  })

  it("accepts camelCase and snake_case lowPowerSuggestionEnabled false", () => {
    expect(
      normalizeMediaFlags({ lowPowerSuggestionEnabled: false })
        .lowPowerSuggestionEnabled,
    ).toBe(false)
    expect(
      normalizeMediaFlags({ low_power_suggestion_enabled: false })
        .lowPowerSuggestionEnabled,
    ).toBe(false)
  })

  it("preserves all four existing media flags", () => {
    const flags = normalizeMediaFlags({
      cameraCodec: CAMERA_CODEC_VP9,
      subscriberAllowPause: false,
      layoutAutoDefault: false,
      adaptiveEffectsCaps: false,
      lowPowerSuggestionEnabled: false,
    })
    expect(flags).toEqual({
      cameraCodec: CAMERA_CODEC_VP9,
      subscriberAllowPause: false,
      layoutAutoDefault: false,
      adaptiveEffectsCaps: false,
      lowPowerSuggestionEnabled: false,
    })

    const snake = normalizeMediaFlags({
      camera_codec: CAMERA_CODEC_VP8,
      subscriber_allow_pause: false,
      layout_auto_default: false,
      adaptive_effects_caps: false,
    })
    expect(snake).toEqual({
      cameraCodec: CAMERA_CODEC_VP8,
      subscriberAllowPause: false,
      layoutAutoDefault: false,
      adaptiveEffectsCaps: false,
      lowPowerSuggestionEnabled: true,
    })

    expect(normalizeMediaFlags({}).cameraCodec).toBe(CAMERA_CODEC_H264)
  })
})

describe("resolveCallPolicy low-power mode", () => {
  it("caps local camera to h360 at 350kbps/15fps with 2 simulcast layers", () => {
    const policy = resolveCallPolicy(EGRESS_PROFILE_FULL, false, {
      isLowPower: true,
    })
    expect(policy.isLowPower).toBe(true)
    expect(policy.publish.cameraPreset).toBe("h360")
    expect(policy.publish.videoEncoding).toEqual({
      maxBitrate: 350_000,
      maxFramerate: 15,
    })
    expect(policy.publish.simulcastPresets).toEqual(["h180", "h360"])
  })

  it("leaves screen-share publish budgets identical to non-low-power (ROOM-03)", () => {
    for (const profile of [EGRESS_PROFILE_FULL, EGRESS_PROFILE_STANDARD]) {
      const normal = resolveCallPolicy(profile, false)
      const lowPower = resolveCallPolicy(profile, false, { isLowPower: true })
      expect(lowPower.publish.screenShareEncoding).toEqual(
        normal.publish.screenShareEncoding,
      )
      expect(lowPower.publish.screenShareSimulcastLayers).toEqual(
        normal.publish.screenShareSimulcastLayers,
      )
      expect(lowPower.publish.screenShare).toEqual(normal.publish.screenShare)
      // Presenter 1080p VP8 2-layer invariant.
      expect(lowPower.publish.screenShare.videoCodec).toBe(CAMERA_CODEC_VP8)
      expect(lowPower.publish.screenShare.resolution).toEqual({
        width: 1920,
        height: 1080,
        frameRate: 10,
      })
      expect(lowPower.publish.screenShare.simulcastLayers).toHaveLength(1)
    }
  })

  it("keeps h720 default on desktop non-screen-sharing when isLowPower is false", () => {
    const policy = resolveCallPolicy(EGRESS_PROFILE_FULL, false, {
      isLowPower: false,
    })
    expect(policy.isLowPower).toBe(false)
    expect(policy.publish.cameraPreset).toBe("h720")
    expect(policy.publish.simulcastPresets).toEqual(["h180", "h360", "h720"])
  })
})

describe("resolveSubscriptionPlan low-power and data-saver", () => {
  const cameraPublications = [
    {
      trackSid: "TR_a",
      participantId: "alice",
      source: TRACK_SOURCE_CAMERA,
      isLocal: false,
    },
    {
      trackSid: "TR_b",
      participantId: "bob",
      source: TRACK_SOURCE_CAMERA,
      isLocal: false,
    },
  ]

  it("caps remote cameras to at most 1 at LOW even for the primary participant on a non-standard profile", () => {
    const plan = resolveSubscriptionPlan(
      cameraPublications,
      "bob",
      null,
      null,
      EGRESS_PROFILE_FULL,
      { isLowPower: true, primaryParticipantId: "alice" },
    )
    const cameras = plan.filter((d) => d.source === TRACK_SOURCE_CAMERA)
    const subscribed = cameras.filter((d) => d.subscribed === true)
    expect(subscribed.length).toBeLessThanOrEqual(1)
    expect(subscribed).toHaveLength(1)
    expect(subscribed[0].quality).toBe(VIDEO_QUALITY_LOW)
    expect(cameras.every((d) => d.quality !== undefined)).toBe(true)
  })

  it("caps remote cameras to 0 with active screen share while keeping screen share HIGH", () => {
    const plan = resolveSubscriptionPlan(
      [
        ...cameraPublications,
        {
          trackSid: "TR_ss",
          participantId: "alice",
          source: TRACK_SOURCE_SCREEN_SHARE,
          isLocal: false,
        },
      ],
      "bob",
      null,
      null,
      EGRESS_PROFILE_FULL,
      { isLowPower: true, hasActiveScreenShare: true },
    )
    const cameras = plan.filter((d) => d.source === TRACK_SOURCE_CAMERA)
    expect(cameras).toHaveLength(2)
    expect(cameras.every((d) => d.subscribed === false)).toBe(true)
    const screenShare = plan.find((d) => d.trackSid === "TR_ss")
    expect(screenShare.subscribed).toBe(true)
    expect(screenShare.quality).toBe(VIDEO_QUALITY_HIGH)
  })

  it("lets isDataSaver override isLowPower with cap 0 even without screen share", () => {
    const plan = resolveSubscriptionPlan(
      cameraPublications,
      "bob",
      null,
      null,
      EGRESS_PROFILE_FULL,
      { isLowPower: true, isDataSaver: true },
    )
    const cameras = plan.filter((d) => d.source === TRACK_SOURCE_CAMERA)
    expect(cameras).toHaveLength(2)
    expect(cameras.every((d) => d.subscribed === false)).toBe(true)
  })
})

describe("lowPowerSuggestion", () => {
  describe("computeLongTaskTimeRatio", () => {
    it("returns null on missing/invalid/non-positive windows and a rounded 0..100 percent otherwise", () => {
      expect(computeLongTaskTimeRatio(100, 0)).toBeNull()
      expect(computeLongTaskTimeRatio(100, -500)).toBeNull()
      expect(computeLongTaskTimeRatio(100, null)).toBeNull()
      expect(computeLongTaskTimeRatio(undefined, 1000)).toBeNull()
      expect(computeLongTaskTimeRatio(NaN, 1000)).toBeNull()
      expect(computeLongTaskTimeRatio(100, Infinity)).toBeNull()

      expect(computeLongTaskTimeRatio(100, 1000)).toBe(10)
      expect(computeLongTaskTimeRatio(1, 3)).toBe(33.33)
      expect(computeLongTaskTimeRatio(500, 100)).toBe(100)
      expect(computeLongTaskTimeRatio(-50, 100)).toBe(0)
    })
  })

  describe("isOverloadedTelemetrySample", () => {
    it("triggers on each overload threshold", () => {
      expect(isOverloadedTelemetrySample({ qLimitCpuMs: 3001 })).toBe(true)
      expect(isOverloadedTelemetrySample({ decodeMsPerFrame: 20.1 })).toBe(true)
      expect(isOverloadedTelemetrySample({ uiFps: 19 })).toBe(true)
      expect(isOverloadedTelemetrySample({ longTaskTimeRatio: 20.1 })).toBe(true)
      expect(
        isOverloadedTelemetrySample({
          longTaskTimeMs: 201,
          sampleWindowMs: 1000,
        }),
      ).toBe(true)
    })

    it("never triggers on null values or boundary values", () => {
      expect(isOverloadedTelemetrySample(null)).toBe(false)
      expect(isOverloadedTelemetrySample({})).toBe(false)
      expect(
        isOverloadedTelemetrySample({
          qLimitCpuMs: null,
          decodeMsPerFrame: null,
          uiFps: null,
          longTaskTimeRatio: null,
          longTaskTimeMs: null,
          sampleWindowMs: null,
        }),
      ).toBe(false)
      expect(
        isOverloadedTelemetrySample({
          qLimitCpuMs: 3000,
          decodeMsPerFrame: 20,
          uiFps: 20,
          longTaskTimeRatio: 20,
        }),
      ).toBe(false)
      expect(isOverloadedTelemetrySample({ uiFps: 0 })).toBe(false)
      expect(
        isOverloadedTelemetrySample({
          longTaskTimeMs: 200,
          sampleWindowMs: 1000,
        }),
      ).toBe(false)
    })
  })

  describe("createLowPowerOverloadTracker", () => {
    it("triggers on 3 consecutive overloaded samples and resets on healthy or reset()", () => {
      expect(LOW_POWER_CONSECUTIVE_SAMPLES).toBe(3)
      const tracker = createLowPowerOverloadTracker()
      const overloaded = { qLimitCpuMs: 3500 }
      const healthy = { qLimitCpuMs: 100 }

      expect(tracker.record(overloaded)).toEqual({ count: 1, triggered: false })
      expect(tracker.record(overloaded)).toEqual({ count: 2, triggered: false })
      expect(tracker.record(overloaded)).toEqual({ count: 3, triggered: true })
      expect(tracker.record(healthy)).toEqual({ count: 0, triggered: false })
      expect(tracker.record(overloaded)).toEqual({ count: 1, triggered: false })
      expect(tracker.record(overloaded)).toEqual({ count: 2, triggered: false })
      tracker.reset()
      expect(tracker.record(overloaded)).toEqual({ count: 1, triggered: false })
    })
  })

  describe("evaluatePerfBudgets", () => {
    const statuses = (result) =>
      Object.fromEntries(result.metrics.map((metric) => [metric.key, metric.status]))

    it("returns na for null metrics and resolves standard vs low tiers", () => {
      const empty = evaluatePerfBudgets({}, "high")
      expect(empty.tier).toBe("standard")
      expect(empty.isLowTier).toBe(false)
      expect(empty.metrics.every((m) => m.status === "na")).toBe(true)
      expect(empty.metrics.every((m) => m.value === null)).toBe(true)

      const high = evaluatePerfBudgets({ deviceTier: "high" })
      const mid = evaluatePerfBudgets({ deviceTier: "mid" })
      const low = evaluatePerfBudgets({ deviceTier: "low" })
      expect(high.tier).toBe("standard")
      expect(mid.tier).toBe("standard")
      expect(low.tier).toBe("low")
      expect(low.isLowTier).toBe(true)
      expect(evaluatePerfBudgets({ deviceTier: "high" }, "low").tier).toBe("low")
      expect(evaluatePerfBudgets(null).tier).toBe("standard")
    })

    it("compares high/mid against stricter standard budgets than low budgets", () => {
      const stats = {
        audioConcealmentRatio: 1.2,
        droppedVideoFrameRatio: 3,
        encodeMsPerFrame: 20,
        decodeMsPerFrame: 15,
        inpMs: 150,
        uiFps: 40,
        maxLongTaskMs: 200,
        longTaskTimeRatio: 7,
        jsHeapPeakMb: 300,
      }
      const standard = statuses(evaluatePerfBudgets(stats, "high"))
      expect(standard).toEqual({
        audioConcealmentRatio: "fail",
        droppedVideoFrameRatio: "fail",
        encodeMsPerFrame: "fail",
        decodeMsPerFrame: "fail",
        inpMs: "fail",
        uiFps: "fail",
        maxLongTaskMs: "fail",
        longTaskTimeRatio: "fail",
        jsHeapMb: "pass",
      })
      expect(statuses(evaluatePerfBudgets(stats, "mid"))).toEqual(standard)

      const low = statuses(evaluatePerfBudgets(stats, "low"))
      expect(low).toEqual({
        audioConcealmentRatio: "pass",
        droppedVideoFrameRatio: "pass",
        encodeMsPerFrame: "pass",
        decodeMsPerFrame: "pass",
        inpMs: "pass",
        uiFps: "pass",
        maxLongTaskMs: "pass",
        longTaskTimeRatio: "pass",
        jsHeapMb: "fail",
      })
    })

    it("evaluates pass/fail boundaries and derived ratio/heap fields accurately", () => {
      expect(ADR_0026_BUDGETS.standard.encodeMsPerFrame).toBe(16)
      expect(ADR_0026_BUDGETS.low.encodeMsPerFrame).toBe(25)

      const standardBoundary = statuses(
        evaluatePerfBudgets(
          {
            audioConcealmentRatio: 1.0,
            droppedVideoFrameRatio: 2.0,
            encodeMsPerFrame: 16,
            decodeMsPerFrame: 12,
            inpMs: 100,
            uiFps: 50,
            maxLongTaskMs: 150,
            longTaskTimeRatio: 5.0,
            jsHeapMb: 450,
          },
          "high",
        ),
      )
      expect(standardBoundary).toEqual({
        audioConcealmentRatio: "fail",
        droppedVideoFrameRatio: "fail",
        encodeMsPerFrame: "pass",
        decodeMsPerFrame: "pass",
        inpMs: "pass",
        uiFps: "pass",
        maxLongTaskMs: "pass",
        longTaskTimeRatio: "fail",
        jsHeapMb: "fail",
      })

      const derived = evaluatePerfBudgets(
        {
          deviceTier: "high",
          longTaskTimeMs: 60,
          sampleWindowMs: 1000,
          jsHeapMb: 100,
        },
        null,
      )
      const derivedByKey = Object.fromEntries(
        derived.metrics.map((metric) => [metric.key, metric]),
      )
      expect(derivedByKey.longTaskTimeRatio.value).toBe(6)
      expect(derivedByKey.longTaskTimeRatio.status).toBe("fail")
      expect(derivedByKey.jsHeapMb.value).toBe(100)
      expect(derivedByKey.jsHeapMb.status).toBe("pass")
      expect(derivedByKey.uiFps.status).toBe("na")
    })
  })
})
