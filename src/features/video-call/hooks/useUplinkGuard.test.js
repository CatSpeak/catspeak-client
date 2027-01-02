// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { Track } from "livekit-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  applyLiveSenderEncodings,
  isIosSafari,
  isNackCongested,
  useUplinkGuard,
} from "./useUplinkGuard"

let navigatorOriginals = null
const overrideNavigator = (key, value) => {
  if (!navigatorOriginals) navigatorOriginals = {}
  if (!(key in navigatorOriginals)) {
    navigatorOriginals[key] = Object.getOwnPropertyDescriptor(navigator, key)
  }
  Object.defineProperty(navigator, key, {
    configurable: true,
    get: () => value,
  })
}
const restoreNavigatorOverrides = () => {
  if (!navigatorOriginals) return
  for (const [key, descriptor] of Object.entries(navigatorOriginals)) {
    if (descriptor) {
      Object.defineProperty(navigator, key, descriptor)
    } else {
      delete navigator[key]
    }
  }
  navigatorOriginals = null
}

const createFakeSender = (initialEncodings, initialStats = [], options = {}) => {
  let params = {
    encodings: initialEncodings.map((enc) => ({ ...enc })),
  }
  let currentStats = initialStats
  const setParametersCalls = []

  return {
    getParameters: vi.fn(() => ({
      encodings: params.encodings.map((enc) => ({ ...enc })),
    })),
    setParameters: vi.fn(async (nextParams) => {
      if (
        options.rejectScalabilityModeChange &&
        nextParams.encodings.some(
          (enc, idx) =>
            enc.scalabilityMode !== params.encodings[idx]?.scalabilityMode,
        )
      ) {
        throw new Error("InvalidModificationError: scalabilityMode read-only")
      }
      params = {
        encodings: nextParams.encodings.map((enc) => ({ ...enc })),
      }
      setParametersCalls.push(params.encodings)
    }),
    getStats: vi.fn(async () => new Map(currentStats.map((r, i) => [String(i), r]))),
    setStats(nextStats) {
      currentStats = nextStats
    },
    getCurrentEncodings() {
      return params.encodings
    },
    setParametersCalls,
  }
}

const createFakeRoom = ({ camSender, ssSender = null, connectionQuality = "good" } = {}) => {
  const pubs = new Map()
  if (camSender) {
    pubs.set(Track.Source.Camera, {
      source: Track.Source.Camera,
      track: { sender: camSender, mediaStreamTrack: { getSettings: () => ({ height: 720 }) } },
    })
  }
  if (ssSender) {
    pubs.set(Track.Source.ScreenShare, {
      source: Track.Source.ScreenShare,
      track: { sender: ssSender },
    })
  }

  return {
    localParticipant: {
      connectionQuality,
      getTrackPublication: (source) => pubs.get(source) ?? null,
      setCameraEnabled: vi.fn(async () => {}),
    },
  }
}

const flushPolls = async (count, pollIntervalMs = 2000) => {
  for (let i = 0; i < count; i += 1) {
    await act(async () => {
      vi.advanceTimersByTime(pollIntervalMs)
      await Promise.resolve()
      await Promise.resolve()
    })
  }
}

describe("useUplinkGuard", () => {
  let container
  let root
  let origHardwareConcurrency

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    vi.useFakeTimers()
    origHardwareConcurrency = Object.getOwnPropertyDescriptor(
      navigator,
      "hardwareConcurrency",
    )
    Object.defineProperty(navigator, "hardwareConcurrency", {
      configurable: true,
      get: () => 8,
    })
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    vi.useRealTimers()
    restoreNavigatorOverrides()
    if (origHardwareConcurrency) {
      Object.defineProperty(navigator, "hardwareConcurrency", origHardwareConcurrency)
    }
    act(() => root.unmount())
    container.remove()
  })

  const renderGuard = async (props) => {
    const guardRef = { current: null }
    function Harness() {
      const state = useUplinkGuard(props)
      useEffect(() => {
        guardRef.current = state
      })
      return null
    }
    await act(async () => {
      root.render(React.createElement(Harness))
    })
    return guardRef
  }

  it("escalates Tier 1 -> Tier 2 -> Tier 3 (camera-only never pauses) and recovers step-by-step", async () => {
    const camSender = createFakeSender(
      [
        { rid: "q", active: true, maxBitrate: 160_000, maxFramerate: 20, scaleResolutionDownBy: 4 },
        { rid: "h", active: true, maxBitrate: 450_000, maxFramerate: 20, scaleResolutionDownBy: 2 },
        { rid: "f", active: true, maxBitrate: 1_200_000, maxFramerate: 24, scaleResolutionDownBy: 1 },
      ],
      [
        { type: "outbound-rtp", kind: "video", qualityLimitationReason: "bandwidth", nackCount: 0, packetsSent: 100 },
        { type: "candidate-pair", nominated: true, currentRoundTripTime: 0.42 },
      ],
    )
    const ssSender = createFakeSender([
      { active: true, maxBitrate: 900_000, maxFramerate: 8 },
    ])
    const room = createFakeRoom({ camSender, ssSender, connectionQuality: "good" })

    const guardRef = { current: null }
    function Harness({ isScreenSharing = false }) {
      const state = useUplinkGuard({
        room,
        isScreenSharing,
        isCameraEnabled: true,
        hasVideoEffects: true,
        pollIntervalMs: 2000,
      })
      useEffect(() => {
        guardRef.current = state
      })
      return null
    }

    await act(async () => {
      root.render(React.createElement(Harness, { isScreenSharing: false }))
    })

    // 2 polls are not enough (hysteresis >= 3)
    await flushPolls(2)
    expect(guardRef.current.tier).toBe(0)
    expect(guardRef.current.rttMs).toBe(420)

    // 3rd poll -> Tier 1: upper layers disabled, lowest active, screen share FPS 8 -> 5
    await flushPolls(1)
    expect(guardRef.current.tier).toBe(1)
    expect(guardRef.current.uplinkStatus).toBe("poor")
    expect(guardRef.current.uplinkNotice).toBe(false)
    expect(camSender.getCurrentEncodings().map((e) => e.active)).toEqual([true, false, false])
    expect(ssSender.getCurrentEncodings()[0].maxFramerate).toBe(5)

    // Polls 4, 5, 6 -> stay Tier 1; poll 7 -> Tier 2 (q capped 120kbps @ 12fps, notice)
    await flushPolls(4)
    expect(guardRef.current.tier).toBe(2)
    expect(guardRef.current.uplinkNotice).toBe(true)
    expect(guardRef.current.targetEffectMaxDim).toBe(320)
    expect(camSender.getCurrentEncodings()[0]).toMatchObject({
      active: true,
      maxBitrate: 120_000,
      maxFramerate: 12,
      // Clamped to 1 while effects already cap frame to 320p (prevents 320/4 = 80px crush).
      scaleResolutionDownBy: 1,
    })

    // Polls 8, 9, 10 -> Tier 3 camera-only: hold q at 100kbps @ 8fps, NEVER turn off camera
    await flushPolls(3)
    expect(guardRef.current.tier).toBe(3)
    expect(guardRef.current.cameraAutoPaused).toBe(false)
    expect(room.localParticipant.setCameraEnabled).not.toHaveBeenCalled()
    expect(camSender.getCurrentEncodings()[0]).toMatchObject({
      maxBitrate: 100_000,
      maxFramerate: 8,
      scaleResolutionDownBy: 1,
    })

    // Recover: switch stats to healthy
    camSender.setStats([
      { type: "outbound-rtp", kind: "video", qualityLimitationReason: "none", nackCount: 0, packetsSent: 200 },
      { type: "candidate-pair", nominated: true, currentRoundTripTime: 0.05 },
    ])

    // 7 healthy polls -> still Tier 3; 8th -> Tier 2
    await flushPolls(7)
    expect(guardRef.current.tier).toBe(3)
    await flushPolls(1)
    expect(guardRef.current.tier).toBe(2)

    // Next 8 healthy polls -> Tier 1
    await flushPolls(8)
    expect(guardRef.current.tier).toBe(1)

    // Next 8 healthy polls -> Tier 0 (layers re-enabled, screen share FPS restored 10)
    await flushPolls(8)
    expect(guardRef.current.tier).toBe(0)
    expect(guardRef.current.uplinkStatus).toBe("good")
    expect(guardRef.current.uplinkNotice).toBe(false)
    expect(camSender.getCurrentEncodings().map((e) => e.active)).toEqual([true, true, true])
    expect(ssSender.getCurrentEncodings()[0].maxFramerate).toBe(10)
  })

  it("handles single-encoding VP9 SVC Tier 1 step-down (L3T3_KEY -> L2T2_KEY) + bitrate cap + Tier 0 restore, and falls back when scalabilityMode is rejected", async () => {
    const camSender = createFakeSender(
      [{ active: true, scalabilityMode: "L3T3_KEY", maxBitrate: 1_200_000, maxFramerate: 24 }],
      [{ type: "outbound-rtp", kind: "video", qualityLimitationReason: "bandwidth" }],
    )
    const room = createFakeRoom({ camSender, connectionQuality: "good" })

    const guardRef = { current: null }
    function Harness() {
      const state = useUplinkGuard({
        room,
        isScreenSharing: false,
        isCameraEnabled: true,
        pollIntervalMs: 2000,
      })
      useEffect(() => {
        guardRef.current = state
      })
      return null
    }

    await act(async () => {
      root.render(React.createElement(Harness))
    })

    // 3 congested polls -> Tier 1 steps L3T3_KEY -> L2T2_KEY and caps maxBitrate <= 350kbps
    await flushPolls(3)
    expect(guardRef.current.tier).toBe(1)
    expect(camSender.getCurrentEncodings()[0]).toMatchObject({
      active: true,
      scalabilityMode: "L2T2_KEY",
      maxBitrate: 350_000,
    })

    // Healthy polls -> Tier 0 restores baseline L3T3_KEY + 1_200_000
    camSender.setStats([
      { type: "outbound-rtp", kind: "video", qualityLimitationReason: "none" },
    ])
    await flushPolls(8)
    expect(guardRef.current.tier).toBe(0)
    expect(camSender.getCurrentEncodings()[0]).toMatchObject({
      active: true,
      scalabilityMode: "L3T3_KEY",
      maxBitrate: 1_200_000,
    })

    // Fallback when browser rejects scalabilityMode mutation: retries with maxBitrate cap only
    const strictSender = createFakeSender(
      [{ active: true, scalabilityMode: "L3T3_KEY", maxBitrate: 1_200_000, maxFramerate: 24 }],
      [{ type: "outbound-rtp", kind: "video", qualityLimitationReason: "bandwidth" }],
      { rejectScalabilityModeChange: true },
    )
    const strictRoom = createFakeRoom({ camSender: strictSender, connectionQuality: "good" })
    const strictGuardRef = { current: null }
    function StrictHarness() {
      const state = useUplinkGuard({
        room: strictRoom,
        isScreenSharing: false,
        isCameraEnabled: true,
        pollIntervalMs: 2000,
      })
      useEffect(() => {
        strictGuardRef.current = state
      })
      return null
    }

    await act(async () => {
      root.render(React.createElement(StrictHarness))
    })
    await flushPolls(3)
    expect(strictGuardRef.current.tier).toBe(1)
    expect(strictSender.getCurrentEncodings()[0]).toMatchObject({
      scalabilityMode: "L3T3_KEY",
      maxBitrate: 350_000,
    })
  })

  it("co-publish Tier 3 caps camera lowest layer to 100k/8fps without auto-pausing and reEnableCamera enforces 15s cooldown", async () => {
    const camSender = createFakeSender(
      [{ active: true, maxBitrate: 280_000, maxFramerate: 15 }],
      [{ type: "outbound-rtp", kind: "video", qualityLimitationReason: "bandwidth" }],
    )
    const ssSender = createFakeSender([
      { active: true, maxBitrate: 1_500_000, maxFramerate: 15 },
    ])
    const room = createFakeRoom({ camSender, ssSender, connectionQuality: "poor" })

    const guardRef = { current: null }
    function Harness() {
      const state = useUplinkGuard({
        room,
        isScreenSharing: true,
        isCameraEnabled: true,
        screenShareVideoMode: true,
        pollIntervalMs: 2000,
        reEnableCooldownMs: 15_000,
      })
      useEffect(() => {
        guardRef.current = state
      })
      return null
    }

    await act(async () => {
      root.render(React.createElement(Harness))
    })

    // Poll 3 -> Tier 1 steps video-mode screen share 20 -> 10
    await flushPolls(3)
    expect(guardRef.current.tier).toBe(1)
    expect(ssSender.getCurrentEncodings()[0].maxFramerate).toBe(10)

    // Poll 10 -> Tier 3 caps camera lowest layer to 100k/8fps without auto-pausing camera
    await flushPolls(7)
    expect(guardRef.current.tier).toBe(3)
    expect(guardRef.current.cameraAutoPaused).toBe(false)
    expect(room.localParticipant.setCameraEnabled).not.toHaveBeenCalledWith(false)
    expect(camSender.getCurrentEncodings()[0]).toMatchObject({
      maxBitrate: 100_000,
      maxFramerate: 8,
    })
    expect(ssSender.getCurrentEncodings()[0]).toMatchObject({
      maxBitrate: 1_200_000,
      maxFramerate: 10,
    })

    // 1-click re-enable drops back to Tier 2, calls setCameraEnabled(true), and blocks Tier 3 for 15s cooldown
    await act(async () => {
      await guardRef.current.reEnableCamera()
    })
    expect(guardRef.current.cameraAutoPaused).toBe(false)
    expect(guardRef.current.tier).toBe(2)
    expect(room.localParticipant.setCameraEnabled).toHaveBeenCalledWith(true)

    // Even with more congested polls during 15s cooldown, Tier 3 does not re-trigger
    await flushPolls(4)
    expect(guardRef.current.tier).toBe(2)

    // After cooldown expires (>15s total elapsed), Tier 3 can re-evaluate
    await flushPolls(5)
    expect(guardRef.current.tier).toBe(3)
  })

  it("detects CPU limitation with video effects and computes targetEffectMaxDim=480 without changing codec", async () => {
    const camSender = createFakeSender(
      [{ active: true, maxBitrate: 1_200_000, maxFramerate: 24 }],
      [{ type: "outbound-rtp", kind: "video", qualityLimitationReason: "cpu" }],
    )
    const room = createFakeRoom({ camSender, connectionQuality: "good" })

    const guardRef = { current: null }
    function Harness() {
      const state = useUplinkGuard({
        room,
        isScreenSharing: false,
        isCameraEnabled: true,
        hasVideoEffects: true,
        pollIntervalMs: 2000,
      })
      useEffect(() => {
        guardRef.current = state
      })
      return null
    }

    await act(async () => {
      root.render(React.createElement(Harness))
    })

    await flushPolls(1)
    expect(guardRef.current.cpuConstrained).toBe(false)

    await flushPolls(1)
    expect(guardRef.current.cpuConstrained).toBe(true)
    expect(guardRef.current.cpuNotice).toBe(true)
    expect(guardRef.current.targetEffectMaxDim).toBe(480)
  })

  it("Fix 1: two-layer screen share updates h only and never inflates q (caps via Math.min)", async () => {
    const ssSender = createFakeSender([
      { rid: "q", active: true, maxBitrate: 600_000, maxFramerate: 15 },
      { rid: "h", active: true, maxBitrate: 2_500_000, maxFramerate: 10 },
    ])
    const room = createFakeRoom({ ssSender })

    await applyLiveSenderEncodings(room, {
      screenShareEncoding: { maxBitrate: 900_000 },
      screenShareMaxFramerate: 5,
    })
    let encodings = ssSender.getCurrentEncodings()
    expect(encodings[0]).toMatchObject({
      rid: "q",
      maxBitrate: 600_000,
      maxFramerate: 15,
    })
    expect(encodings[1]).toMatchObject({
      rid: "h",
      maxBitrate: 900_000,
      maxFramerate: 5,
    })

    // Lower layer cap is Math.min(existing, cap): never inflates q.
    await applyLiveSenderEncodings(room, {
      screenShareEncoding: { maxBitrate: 1_500_000 },
      screenShareMaxFramerate: 20,
      lowerMaxBitrate: 800_000,
      lowerMaxFramerate: 14,
    })
    encodings = ssSender.getCurrentEncodings()
    expect(encodings[0]).toMatchObject({
      maxBitrate: 600_000,
      maxFramerate: 14,
    })
    expect(encodings[1]).toMatchObject({
      maxBitrate: 1_500_000,
      maxFramerate: 20,
    })

    await applyLiveSenderEncodings(room, {
      lowerMaxBitrate: 2_000_000,
      lowerMaxFramerate: 30,
    })
    expect(ssSender.getCurrentEncodings()[0]).toMatchObject({
      maxBitrate: 600_000,
      maxFramerate: 14,
    })

    const single = createFakeSender([
      { active: true, maxBitrate: 500_000, maxFramerate: 10 },
    ])
    await applyLiveSenderEncodings(createFakeRoom({ ssSender: single }), {
      screenShareEncoding: { maxBitrate: 1_000_000 },
      screenShareMaxFramerate: 20,
    })
    expect(single.getCurrentEncodings()[0]).toMatchObject({
      maxBitrate: 1_000_000,
      maxFramerate: 20,
    })
  })

  it("Fix 2 + Fix 3: per-rid baseline preserves q/h/f and restores q + screen-share h on Tier 2 -> 1", async () => {
    const camSender = createFakeSender([
      { rid: "q", active: true, maxBitrate: 160_000, maxFramerate: 20, scaleResolutionDownBy: 4 },
      { rid: "h", active: true, maxBitrate: 450_000, maxFramerate: 20, scaleResolutionDownBy: 2 },
      { rid: "f", active: true, maxBitrate: 1_200_000, maxFramerate: 24, scaleResolutionDownBy: 1 },
    ])
    const ssSender = createFakeSender([
      { rid: "q", active: true, maxBitrate: 600_000, maxFramerate: 15 },
      { rid: "h", active: true, maxBitrate: 2_500_000, maxFramerate: 10 },
    ])
    const room = createFakeRoom({ camSender, ssSender, connectionQuality: "poor" })
    const guardRef = await renderGuard({
      room,
      isScreenSharing: true,
      isCameraEnabled: true,
      screenShareVideoMode: false,
      pollIntervalMs: 2000,
    })

    await flushPolls(3)
    expect(guardRef.current.tier).toBe(1)
    expect(camSender.getCurrentEncodings().map((e) => e.active)).toEqual([true, false, false])
    expect(camSender.getCurrentEncodings()[0]).toMatchObject({
      maxBitrate: 160_000,
      maxFramerate: 20,
      scaleResolutionDownBy: 4,
    })
    expect(camSender.getCurrentEncodings()[1]).toMatchObject({
      maxBitrate: 450_000,
      maxFramerate: 20,
      scaleResolutionDownBy: 2,
    })
    expect(camSender.getCurrentEncodings()[2]).toMatchObject({
      maxBitrate: 1_200_000,
      maxFramerate: 24,
      scaleResolutionDownBy: 1,
    })
    expect(ssSender.getCurrentEncodings()[0]).toMatchObject({
      maxBitrate: 600_000,
      maxFramerate: 15,
    })
    expect(ssSender.getCurrentEncodings()[1]).toMatchObject({
      maxBitrate: 2_500_000,
      maxFramerate: 5,
    })

    await flushPolls(4)
    expect(guardRef.current.tier).toBe(2)
    expect(camSender.getCurrentEncodings()[0]).toMatchObject({
      active: true,
      maxBitrate: 120_000,
      maxFramerate: 12,
      scaleResolutionDownBy: 4,
    })
    expect(camSender.getCurrentEncodings()[1].active).toBe(false)
    expect(camSender.getCurrentEncodings()[2].active).toBe(false)
    expect(camSender.getCurrentEncodings()[1].maxBitrate).toBe(450_000)
    expect(camSender.getCurrentEncodings()[2].maxBitrate).toBe(1_200_000)
    expect(ssSender.getCurrentEncodings()[0]).toMatchObject({
      maxBitrate: 600_000,
      maxFramerate: 15,
    })
    expect(ssSender.getCurrentEncodings()[1]).toMatchObject({
      maxBitrate: 900_000,
      maxFramerate: 5,
    })

    // Healthy recovery: Tier 2 -> Tier 1 restores baseline bitrate/framerate
    // while keeping upper camera layers disabled and Tier 1 screen FPS.
    room.localParticipant.connectionQuality = "good"
    await flushPolls(8)
    expect(guardRef.current.tier).toBe(1)
    expect(guardRef.current.uplinkNotice).toBe(false)
    expect(camSender.getCurrentEncodings()[0]).toMatchObject({
      active: true,
      maxBitrate: 160_000,
      maxFramerate: 20,
      scaleResolutionDownBy: 4,
    })
    expect(camSender.getCurrentEncodings()[1].active).toBe(false)
    expect(camSender.getCurrentEncodings()[2].active).toBe(false)
    expect(ssSender.getCurrentEncodings()[0]).toMatchObject({
      maxBitrate: 600_000,
      maxFramerate: 15,
    })
    expect(ssSender.getCurrentEncodings()[1]).toMatchObject({
      maxBitrate: 2_500_000,
      maxFramerate: 5,
    })

    // Tier 1 -> Tier 0 restores all per-rid baselines and full screen FPS.
    await flushPolls(8)
    expect(guardRef.current.tier).toBe(0)
    expect(camSender.getCurrentEncodings().map((e) => e.active)).toEqual([true, true, true])
    const cam = camSender.getCurrentEncodings()
    expect(cam[0]).toMatchObject({ maxBitrate: 160_000, maxFramerate: 20, scaleResolutionDownBy: 4 })
    expect(cam[1]).toMatchObject({ maxBitrate: 450_000, maxFramerate: 20, scaleResolutionDownBy: 2 })
    expect(cam[2]).toMatchObject({ maxBitrate: 1_200_000, maxFramerate: 24, scaleResolutionDownBy: 1 })
    expect(ssSender.getCurrentEncodings()[1]).toMatchObject({
      maxBitrate: 2_500_000,
      maxFramerate: 10,
    })
  })

  it("Fix 4: guardDisabledRids re-enables only layers it disabled (dynacast stays inactive)", async () => {
    const camSender = createFakeSender([
      { rid: "q", active: true, maxBitrate: 160_000, maxFramerate: 20 },
      { rid: "h", active: false, maxBitrate: 450_000, maxFramerate: 20 },
      { rid: "f", active: true, maxBitrate: 1_200_000, maxFramerate: 24 },
    ])
    const room = createFakeRoom({ camSender, connectionQuality: "poor" })
    const guardRef = await renderGuard({
      room,
      isScreenSharing: false,
      isCameraEnabled: true,
      pollIntervalMs: 2000,
    })

    await flushPolls(3)
    expect(guardRef.current.tier).toBe(1)
    expect(camSender.getCurrentEncodings().map((e) => e.active)).toEqual([true, false, false])

    room.localParticipant.connectionQuality = "good"
    await flushPolls(8)
    expect(guardRef.current.tier).toBe(0)
    // h was already paused by dynacast before Tier 1: never override it.
    expect(camSender.getCurrentEncodings().map((e) => e.active)).toEqual([true, false, true])
  })

  it("Fix 5: concurrent applyLiveSenderEncodings calls serialize per sender without overlapping setParameters", async () => {
    let params = {
      encodings: [{ rid: "q", active: true, maxBitrate: 500_000, maxFramerate: 20 }],
    }
    let pendingSet = null
    let inFlight = 0
    let maxInFlight = 0
    let setCount = 0

    const getParameters = vi.fn(() => ({
      encodings: params.encodings.map((enc) => ({ ...enc })),
    }))
    const setParameters = vi.fn((nextParams) => {
      setCount += 1
      inFlight += 1
      maxInFlight = Math.max(maxInFlight, inFlight)
      return new Promise((resolve) => {
        pendingSet = () => {
          params = { encodings: nextParams.encodings.map((enc) => ({ ...enc })) }
          inFlight -= 1
          resolve()
        }
      })
    })
    const sender = { getParameters, setParameters }
    const room = createFakeRoom({ camSender: sender })
    const flushMicrotasks = async () => {
      for (let i = 0; i < 12; i += 1) {
        await Promise.resolve()
      }
    }

    const p1 = applyLiveSenderEncodings(room, { cameraEncoding: { maxBitrate: 100_000 } })
    const p2 = applyLiveSenderEncodings(room, { cameraEncoding: { maxBitrate: 200_000 } })

    await flushMicrotasks()
    expect(getParameters).toHaveBeenCalledTimes(1)
    expect(setCount).toBe(1)
    expect(pendingSet).toBeTruthy()

    pendingSet()
    await flushMicrotasks()
    expect(getParameters).toHaveBeenCalledTimes(2)
    expect(setCount).toBe(2)

    pendingSet()
    const results = await Promise.all([p1, p2])
    expect(results).toEqual([true, true])
    expect(maxInFlight).toBe(1)
    expect(params.encodings[0].maxBitrate).toBe(200_000)
  })

  it("NACK ratio-with-floor requires both floors and >8% ratio", () => {
    expect(isNackCongested({ nackDelta: 12, sentDelta: 100 })).toBe(false)
    expect(isNackCongested({ nackDelta: 20, sentDelta: 40 })).toBe(false)
    expect(isNackCongested({ nackDelta: 15, sentDelta: 200 })).toBe(false)
    expect(isNackCongested({ nackDelta: 17, sentDelta: 200 })).toBe(true)
    expect(isNackCongested({ nackDelta: 15, sentDelta: 50 })).toBe(true)
    expect(isNackCongested({})).toBe(false)
  })

  for (const scenario of [
    { label: "Slides", videoMode: false, largeRoom: false, tier1Fps: 5, fullFps: 10 },
    { label: "Video", videoMode: true, largeRoom: false, tier1Fps: 10, fullFps: 20 },
    { label: "Large-Room Slides", videoMode: false, largeRoom: true, tier1Fps: 5, fullFps: 8 },
    { label: "Large-Room Video", videoMode: true, largeRoom: true, tier1Fps: 8, fullFps: 15 },
  ]) {
    it(`H.264 Tier 1 drops screen-share FPS for ${scenario.label} (${scenario.fullFps} -> ${scenario.tier1Fps})`, async () => {
      const ssSender = createFakeSender([
        { rid: "q", active: true, maxBitrate: 600_000, maxFramerate: scenario.fullFps },
        { rid: "h", active: true, maxBitrate: 2_500_000, maxFramerate: scenario.fullFps },
      ])
      const room = createFakeRoom({ ssSender, connectionQuality: "poor" })
      const guardRef = await renderGuard({
        room,
        isScreenSharing: true,
        isCameraEnabled: false,
        screenShareVideoMode: scenario.videoMode,
        isLargeRoom: scenario.largeRoom,
        pollIntervalMs: 2000,
      })

      await flushPolls(3)
      expect(guardRef.current.tier).toBe(1)
      expect(ssSender.getCurrentEncodings()[0].maxFramerate).toBe(scenario.fullFps)
      expect(ssSender.getCurrentEncodings()[1].maxFramerate).toBe(scenario.tier1Fps)

      room.localParticipant.connectionQuality = "good"
      await flushPolls(8)
      expect(guardRef.current.tier).toBe(0)
      expect(ssSender.getCurrentEncodings()[1].maxFramerate).toBe(scenario.fullFps)
    })
  }

  for (const scenario of [
    { label: "Slides", videoMode: false, cap: 900_000, tier1Fps: 5, fullFps: 10 },
    { label: "Video", videoMode: true, cap: 1_200_000, tier1Fps: 10, fullFps: 20 },
  ]) {
    it(`H.264 Tier 2 caps camera q to 120k/12fps and screen-share h to ${scenario.label} budget`, async () => {
      const camSender = createFakeSender([
        { rid: "q", active: true, maxBitrate: 160_000, maxFramerate: 20, scaleResolutionDownBy: 4 },
        { rid: "h", active: true, maxBitrate: 450_000, maxFramerate: 20, scaleResolutionDownBy: 2 },
        { rid: "f", active: true, maxBitrate: 1_200_000, maxFramerate: 24, scaleResolutionDownBy: 1 },
      ])
      const ssSender = createFakeSender([
        { rid: "q", active: true, maxBitrate: 600_000, maxFramerate: 15 },
        { rid: "h", active: true, maxBitrate: 2_500_000, maxFramerate: scenario.fullFps },
      ])
      const room = createFakeRoom({ camSender, ssSender, connectionQuality: "poor" })
      const guardRef = await renderGuard({
        room,
        isScreenSharing: true,
        isCameraEnabled: true,
        screenShareVideoMode: scenario.videoMode,
        pollIntervalMs: 2000,
      })

      await flushPolls(7)
      expect(guardRef.current.tier).toBe(2)
      const cam = camSender.getCurrentEncodings()
      expect(cam[0]).toMatchObject({
        active: true,
        maxBitrate: 120_000,
        maxFramerate: 12,
        scaleResolutionDownBy: 4,
      })
      expect(cam[1].active).toBe(false)
      expect(cam[2].active).toBe(false)
      const ss = ssSender.getCurrentEncodings()
      expect(ss[0]).toMatchObject({ maxBitrate: 600_000, maxFramerate: 15 })
      expect(ss[1]).toMatchObject({
        maxBitrate: scenario.cap,
        maxFramerate: scenario.tier1Fps,
      })
    })
  }

  it("Fix 6: CPU gating ignores static hardwareConcurrency and requires runtime strain", async () => {
    overrideNavigator("hardwareConcurrency", 4)
    const camSender = createFakeSender(
      [{ active: true, maxBitrate: 1_200_000, maxFramerate: 24 }],
      [{ type: "outbound-rtp", kind: "video", qualityLimitationReason: "none" }],
    )
    const room = createFakeRoom({ camSender, connectionQuality: "good" })
    const guardRef = await renderGuard({
      room,
      isScreenSharing: false,
      isCameraEnabled: true,
      hasVideoEffects: true,
      pollIntervalMs: 2000,
    })

    await flushPolls(3)
    expect(guardRef.current.cpuConstrained).toBe(false)
    expect(guardRef.current.cpuNotice).toBe(false)
    expect(guardRef.current.targetEffectMaxDim).toBeNull()
  })

  it("Fix 6: CPU stats require both camera enabled and video effects", async () => {
    const cpuStats = [
      { type: "outbound-rtp", kind: "video", qualityLimitationReason: "cpu" },
    ]

    const camOffSender = createFakeSender(
      [{ active: true, maxBitrate: 1_200_000, maxFramerate: 24 }],
      cpuStats,
    )
    const camOffRef = await renderGuard({
      room: createFakeRoom({ camSender: camOffSender, connectionQuality: "good" }),
      isScreenSharing: false,
      isCameraEnabled: false,
      hasVideoEffects: true,
      pollIntervalMs: 2000,
    })
    await flushPolls(3)
    expect(camOffRef.current.cpuConstrained).toBe(false)
    expect(camOffRef.current.cpuNotice).toBe(false)

    const noEffectsSender = createFakeSender(
      [{ active: true, maxBitrate: 1_200_000, maxFramerate: 24 }],
      cpuStats,
    )
    const noEffectsRef = await renderGuard({
      room: createFakeRoom({ camSender: noEffectsSender, connectionQuality: "good" }),
      isScreenSharing: false,
      isCameraEnabled: true,
      hasVideoEffects: false,
      pollIntervalMs: 2000,
    })
    await flushPolls(3)
    expect(noEffectsRef.current.cpuConstrained).toBe(false)
    expect(noEffectsRef.current.cpuNotice).toBe(false)
  })

  it("Fix 6: CPU seg p95 uses 25ms desktop / 40ms iOS Safari thresholds", async () => {
    overrideNavigator("userAgent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36")
    overrideNavigator("platform", "Win32")
    overrideNavigator("maxTouchPoints", 0)
    expect(isIosSafari()).toBe(false)

    const desktopSender = createFakeSender(
      [{ active: true, maxBitrate: 1_200_000, maxFramerate: 24 }],
      [{ type: "outbound-rtp", kind: "video", qualityLimitationReason: "none" }],
    )
    const desktopRef = await renderGuard({
      room: createFakeRoom({ camSender: desktopSender, connectionQuality: "good" }),
      isScreenSharing: false,
      isCameraEnabled: true,
      hasVideoEffects: true,
      segP95Ms: 30,
      pollIntervalMs: 2000,
    })
    expect(desktopRef.current.cpuConstrained).toBe(true)
    expect(desktopRef.current.cpuNotice).toBe(true)
    expect(desktopRef.current.targetEffectMaxDim).toBe(480)

    overrideNavigator(
      "userAgent",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    )
    overrideNavigator("platform", "iPhone")
    overrideNavigator("maxTouchPoints", 5)
    expect(isIosSafari()).toBe(true)
    expect(
      isIosSafari({
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) CriOS/120 Mobile/15E148 Safari/604.1",
        platform: "iPhone",
        maxTouchPoints: 5,
      }),
    ).toBe(false)
    expect(
      isIosSafari({
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/17.0 Safari/605.1.15",
        platform: "MacIntel",
        maxTouchPoints: 5,
      }),
    ).toBe(true)

    const iphone35Sender = createFakeSender(
      [{ active: true, maxBitrate: 1_200_000, maxFramerate: 24 }],
      [{ type: "outbound-rtp", kind: "video", qualityLimitationReason: "none" }],
    )
    const iphone35Ref = await renderGuard({
      room: createFakeRoom({ camSender: iphone35Sender, connectionQuality: "good" }),
      isScreenSharing: false,
      isCameraEnabled: true,
      hasVideoEffects: true,
      segP95Ms: 35,
      pollIntervalMs: 2000,
    })
    expect(iphone35Ref.current.cpuConstrained).toBe(false)

    const iphone45Sender = createFakeSender(
      [{ active: true, maxBitrate: 1_200_000, maxFramerate: 24 }],
      [{ type: "outbound-rtp", kind: "video", qualityLimitationReason: "none" }],
    )
    const iphone45Ref = await renderGuard({
      room: createFakeRoom({ camSender: iphone45Sender, connectionQuality: "good" }),
      isScreenSharing: false,
      isCameraEnabled: true,
      hasVideoEffects: true,
      segP95Ms: 45,
      pollIntervalMs: 2000,
    })
    expect(iphone45Ref.current.cpuConstrained).toBe(true)
    expect(iphone45Ref.current.cpuNotice).toBe(true)
  })

  it("syncRttToState:false updates rttMsRef and onRttChange on polls without re-rendering", async () => {
    const camSender = createFakeSender(
      [{ active: true, maxBitrate: 1_200_000, maxFramerate: 24 }],
      [
        { type: "outbound-rtp", kind: "video", qualityLimitationReason: "none" },
        { type: "candidate-pair", nominated: true, currentRoundTripTime: 0.18 },
      ],
    )
    const room = createFakeRoom({ camSender, connectionQuality: "good" })
    const onRttChange = vi.fn()
    const guardRef = { current: null }
    let renderCount = 0
    function Harness() {
      const state = useUplinkGuard({
        room,
        isScreenSharing: false,
        isCameraEnabled: true,
        pollIntervalMs: 2000,
        syncRttToState: false,
        onRttChange,
      })
      useEffect(() => {
        guardRef.current = state
        renderCount += 1
      })
      return null
    }

    await act(async () => {
      root.render(React.createElement(Harness))
    })
    expect(renderCount).toBe(1)
    expect(guardRef.current.rttMs).toBeNull()
    expect(guardRef.current.rttMsRef.current).toBeNull()

    await flushPolls(1)
    expect(guardRef.current.rttMsRef.current).toBe(180)
    expect(onRttChange).toHaveBeenLastCalledWith(180)
    // No setRttMs state update and no render when syncRttToState is false.
    expect(guardRef.current.rttMs).toBeNull()
    expect(renderCount).toBe(1)

    camSender.setStats([
      { type: "outbound-rtp", kind: "video", qualityLimitationReason: "none" },
      { type: "candidate-pair", nominated: true, currentRoundTripTime: 0.26 },
    ])
    await flushPolls(1)
    expect(guardRef.current.rttMsRef.current).toBe(260)
    expect(onRttChange).toHaveBeenLastCalledWith(260)
    expect(onRttChange).toHaveBeenCalledTimes(2)
    expect(renderCount).toBe(1)
  })

  it("Ticket 12 Minor #2: baselines captured for senders starting while already in Tier 1 restore on Tier 2 -> 1 recovery", async () => {
    const camSender = createFakeSender([
      { rid: "q", active: true, maxBitrate: 160_000, maxFramerate: 20, scaleResolutionDownBy: 4 },
      { rid: "h", active: true, maxBitrate: 450_000, maxFramerate: 20, scaleResolutionDownBy: 2 },
      { rid: "f", active: true, maxBitrate: 1_200_000, maxFramerate: 24, scaleResolutionDownBy: 1 },
    ])
    const ssSender = createFakeSender([
      { rid: "q", active: true, maxBitrate: 600_000, maxFramerate: 15 },
      { rid: "h", active: true, maxBitrate: 2_500_000, maxFramerate: 10 },
    ])
    const pubs = new Map()
    const room = {
      localParticipant: {
        connectionQuality: "poor",
        getTrackPublication: (source) => pubs.get(source) ?? null,
        setCameraEnabled: vi.fn(async () => {}),
      },
    }
    const guardRef = { current: null }
    function Harness({ isCameraEnabled = false, isScreenSharing = false }) {
      const state = useUplinkGuard({
        room,
        isScreenSharing,
        isCameraEnabled,
        screenShareVideoMode: false,
        pollIntervalMs: 2000,
      })
      useEffect(() => {
        guardRef.current = state
      })
      return null
    }

    await act(async () => {
      root.render(React.createElement(Harness))
    })

    // Reach Tier 1 before any camera or screen-share sender exists.
    await flushPolls(3)
    expect(guardRef.current.tier).toBe(1)

    // Camera and screen share start while already in Tier 1.
    pubs.set(Track.Source.Camera, {
      source: Track.Source.Camera,
      track: {
        sender: camSender,
        mediaStreamTrack: { getSettings: () => ({ height: 720 }) },
      },
    })
    pubs.set(Track.Source.ScreenShare, {
      source: Track.Source.ScreenShare,
      track: { sender: ssSender },
    })
    await act(async () => {
      root.render(
        React.createElement(Harness, {
          isCameraEnabled: true,
          isScreenSharing: true,
        }),
      )
    })

    // Poll 7 total -> Tier 2 applies caps to the late-starting senders.
    await flushPolls(4)
    expect(guardRef.current.tier).toBe(2)
    expect(camSender.getCurrentEncodings()[0]).toMatchObject({
      active: true,
      maxBitrate: 120_000,
      maxFramerate: 12,
    })
    expect(ssSender.getCurrentEncodings()[1]).toMatchObject({
      maxBitrate: 900_000,
      maxFramerate: 5,
    })

    // Healthy recovery Tier 2 -> 1 restores the captured baselines (not the
    // Tier 2 caps) while keeping upper camera layers disabled.
    room.localParticipant.connectionQuality = "good"
    await flushPolls(8)
    expect(guardRef.current.tier).toBe(1)
    expect(camSender.getCurrentEncodings()[0]).toMatchObject({
      active: true,
      maxBitrate: 160_000,
      maxFramerate: 20,
      scaleResolutionDownBy: 4,
    })
    expect(camSender.getCurrentEncodings()[1].active).toBe(false)
    expect(camSender.getCurrentEncodings()[2].active).toBe(false)
    expect(ssSender.getCurrentEncodings()[0]).toMatchObject({
      maxBitrate: 600_000,
      maxFramerate: 15,
    })
    expect(ssSender.getCurrentEncodings()[1]).toMatchObject({
      maxBitrate: 2_500_000,
      maxFramerate: 5,
    })
  })

  it("Ticket 12 Minor #4: applyLiveSenderEncodings does not raise lower camera layer fps to top-layer 24/30", async () => {
    for (const topFps of [24, 30]) {
      const camSender = createFakeSender([
        { rid: "q", active: true, maxBitrate: 160_000, maxFramerate: 15, scaleResolutionDownBy: 4 },
        { rid: "h", active: true, maxBitrate: 450_000, maxFramerate: 20, scaleResolutionDownBy: 2 },
        { rid: "f", active: true, maxBitrate: 1_200_000, maxFramerate: topFps, scaleResolutionDownBy: 1 },
      ])
      const room = createFakeRoom({ camSender })

      // Tier 0 default camera encoding applied without a captured cameraBaseline.
      await applyLiveSenderEncodings(room, {
        disableUpperCameraLayers: false,
        cameraEncoding: { maxBitrate: 1_800_000, maxFramerate: topFps },
      })

      const encodings = camSender.getCurrentEncodings()
      expect(encodings[0]).toMatchObject({
        rid: "q",
        maxBitrate: 160_000,
        maxFramerate: 15,
      })
      expect(encodings[1]).toMatchObject({
        rid: "h",
        maxBitrate: 450_000,
        maxFramerate: 20,
      })
      expect(encodings[2]).toMatchObject({
        rid: "f",
        maxBitrate: 1_800_000,
        maxFramerate: topFps,
      })
    }
  })

  it("Ticket 12 Minor #4: restoreEncodingBaseline keeps the single-SVC 350_000 cap during recovery", async () => {
    const camSender = createFakeSender([
      { active: true, scalabilityMode: "L3T3_KEY", maxBitrate: 1_200_000, maxFramerate: 24 },
    ])
    const room = createFakeRoom({ camSender })

    await applyLiveSenderEncodings(room, { disableUpperCameraLayers: true })
    expect(camSender.getCurrentEncodings()[0]).toMatchObject({
      active: true,
      scalabilityMode: "L2T2_KEY",
      maxBitrate: 350_000,
    })

    // Recovery restore with a baseline must not undo the 350kbps SVC cap.
    await applyLiveSenderEncodings(room, {
      disableUpperCameraLayers: true,
      cameraBaseline: [
        { rid: null, idx: 0, maxBitrate: 1_200_000, maxFramerate: 24 },
      ],
    })
    expect(camSender.getCurrentEncodings()[0]).toMatchObject({
      maxBitrate: 350_000,
      maxFramerate: 24,
    })
  })

  it("Ticket 14: reads segP95MsRef on every poll and toggles cpuConstrained without changing props", async () => {
    overrideNavigator("userAgent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36")
    overrideNavigator("platform", "Win32")
    overrideNavigator("maxTouchPoints", 0)

    const segP95MsRef = { current: { segP95Ms: 10 } }
    const camSender = createFakeSender(
      [{ active: true, maxBitrate: 1_200_000, maxFramerate: 24 }],
      [{ type: "outbound-rtp", kind: "video", qualityLimitationReason: "none" }],
    )
    const guardRef = await renderGuard({
      room: createFakeRoom({ camSender, connectionQuality: "good" }),
      isScreenSharing: false,
      isCameraEnabled: true,
      hasVideoEffects: true,
      segP95MsRef,
      pollIntervalMs: 2000,
    })
    expect(guardRef.current.cpuConstrained).toBe(false)
    expect(guardRef.current.targetEffectMaxDim).toBeNull()

    // Mutate the ref in place; props are never re-rendered with new values.
    segP95MsRef.current.segP95Ms = 30
    await flushPolls(1)
    expect(guardRef.current.cpuConstrained).toBe(true)
    expect(guardRef.current.cpuNotice).toBe(true)
    expect(guardRef.current.targetEffectMaxDim).toBe(480)

    segP95MsRef.current.segP95Ms = 10
    await flushPolls(1)
    expect(guardRef.current.cpuConstrained).toBe(false)
    expect(guardRef.current.cpuNotice).toBe(false)
    expect(guardRef.current.targetEffectMaxDim).toBeNull()
  })

  it("Ticket 14: targetEffectMaxDim prefers 480 for co-publish + cpuConstrained, while tier >= 2 returns 320", async () => {
    overrideNavigator("userAgent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36")
    overrideNavigator("platform", "Win32")
    overrideNavigator("maxTouchPoints", 0)

    const camSender = createFakeSender(
      [{ active: true, maxBitrate: 1_200_000, maxFramerate: 24 }],
      [{ type: "outbound-rtp", kind: "video", qualityLimitationReason: "bandwidth" }],
    )
    const segP95MsRef = { current: { segP95Ms: 30 } }
    const guardRef = await renderGuard({
      room: createFakeRoom({ camSender, connectionQuality: "good" }),
      isScreenSharing: true,
      isCameraEnabled: true,
      hasVideoEffects: true,
      segP95MsRef,
      pollIntervalMs: 2000,
    })
    // First poll reads segP95MsRef -> cpuConstrained true; still Tier 0, so
    // co-publish + cpuConstrained wins (480, not 640).
    await flushPolls(1)
    expect(guardRef.current.tier).toBe(0)
    expect(guardRef.current.cpuConstrained).toBe(true)
    expect(guardRef.current.targetEffectMaxDim).toBe(480)

    // 7 congested polls -> Tier 2 -> tier cap wins (320).
    await flushPolls(6)
    expect(guardRef.current.tier).toBe(2)
    expect(guardRef.current.cpuConstrained).toBe(true)
    expect(guardRef.current.targetEffectMaxDim).toBe(320)
  })

  it("Ticket 14: iOS Safari auto-pauses effects when segP95Ms > 40 persists >= 5000ms and dismiss resets notice", async () => {
    overrideNavigator(
      "userAgent",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    )
    overrideNavigator("platform", "iPhone")
    overrideNavigator("maxTouchPoints", 5)
    expect(isIosSafari()).toBe(true)

    const camSender = createFakeSender(
      [{ active: true, maxBitrate: 1_200_000, maxFramerate: 24 }],
      [{ type: "outbound-rtp", kind: "video", qualityLimitationReason: "none" }],
    )
    const segP95MsRef = { current: { segP95Ms: 45 } }
    const disableVideoEffects = vi.fn()
    const guardRef = await renderGuard({
      room: createFakeRoom({ camSender, connectionQuality: "good" }),
      isScreenSharing: false,
      isCameraEnabled: true,
      hasVideoEffects: true,
      segP95MsRef,
      disableVideoEffects,
      pollIntervalMs: 2000,
    })

    await flushPolls(1) // t = 2000: first high sample recorded
    await flushPolls(1) // t = 4000: 2000ms persisted
    await flushPolls(1) // t = 6000: 4000ms persisted
    expect(disableVideoEffects).not.toHaveBeenCalled()
    expect(guardRef.current.iosEffectsAutoPaused).toBe(false)

    await flushPolls(1) // t = 8000: 6000ms persisted >= 5000ms
    expect(disableVideoEffects).toHaveBeenCalledTimes(1)
    expect(guardRef.current.iosEffectsAutoPaused).toBe(true)

    await act(async () => {
      guardRef.current.dismissIosEffectsNotice()
    })
    expect(guardRef.current.iosEffectsAutoPaused).toBe(false)
  })

  it("Ticket 14: iOS Safari transient segP95Ms spike (< 5000ms) resets and does not auto-pause", async () => {
    overrideNavigator(
      "userAgent",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    )
    overrideNavigator("platform", "iPhone")
    overrideNavigator("maxTouchPoints", 5)

    const camSender = createFakeSender(
      [{ active: true, maxBitrate: 1_200_000, maxFramerate: 24 }],
      [{ type: "outbound-rtp", kind: "video", qualityLimitationReason: "none" }],
    )
    const segP95MsRef = { current: { segP95Ms: 45 } }
    const disableVideoEffects = vi.fn()
    const guardRef = await renderGuard({
      room: createFakeRoom({ camSender, connectionQuality: "good" }),
      isScreenSharing: false,
      isCameraEnabled: true,
      hasVideoEffects: true,
      segP95MsRef,
      disableVideoEffects,
      pollIntervalMs: 2000,
    })

    await flushPolls(1) // t = 2000: high starts
    await flushPolls(1) // t = 4000: 2000ms persisted
    segP95MsRef.current.segP95Ms = 10
    await flushPolls(1) // t = 6000: under threshold -> resets persistence timer
    expect(disableVideoEffects).not.toHaveBeenCalled()
    expect(guardRef.current.iosEffectsAutoPaused).toBe(false)

    // High again: must persist a fresh 5000ms from this point.
    segP95MsRef.current.segP95Ms = 45
    await flushPolls(1) // t = 8000: new persistence window starts
    await flushPolls(1) // t = 10000: 2000ms
    await flushPolls(1) // t = 12000: 4000ms
    expect(disableVideoEffects).not.toHaveBeenCalled()
    expect(guardRef.current.iosEffectsAutoPaused).toBe(false)
  })

  it("Ticket 14: adaptiveEffectsCaps:false disables iOS Safari auto-pause even after prolonged high segP95Ms", async () => {
    overrideNavigator(
      "userAgent",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    )
    overrideNavigator("platform", "iPhone")
    overrideNavigator("maxTouchPoints", 5)

    const camSender = createFakeSender(
      [{ active: true, maxBitrate: 1_200_000, maxFramerate: 24 }],
      [{ type: "outbound-rtp", kind: "video", qualityLimitationReason: "none" }],
    )
    const segP95MsRef = { current: { segP95Ms: 45 } }
    const disableVideoEffects = vi.fn()
    const guardRef = await renderGuard({
      room: createFakeRoom({ camSender, connectionQuality: "good" }),
      isScreenSharing: false,
      isCameraEnabled: true,
      hasVideoEffects: true,
      segP95MsRef,
      adaptiveEffectsCaps: false,
      disableVideoEffects,
      pollIntervalMs: 2000,
    })

    // 6 polls = 12000ms persisted (> 5000ms) -> still must not auto-pause.
    await flushPolls(6)
    expect(disableVideoEffects).not.toHaveBeenCalled()
    expect(guardRef.current.iosEffectsAutoPaused).toBe(false)
  })

  it("clamps scaleResolutionDownBy on lowest simulcast layer during Tier 1/2 with video effects and restores on Tier 0", async () => {
    const camSender = createFakeSender(
      [
        { rid: "q", active: true, maxBitrate: 150_000, maxFramerate: 24, scaleResolutionDownBy: 4 },
        { rid: "h", active: true, maxBitrate: 450_000, maxFramerate: 24, scaleResolutionDownBy: 2 },
        { rid: "f", active: true, maxBitrate: 1_350_000, maxFramerate: 24, scaleResolutionDownBy: 1 },
      ],
      [{ type: "outbound-rtp", kind: "video", qualityLimitationReason: "none" }],
    )
    const room = createFakeRoom({ camSender, connectionQuality: "poor" })
    const guardRef = await renderGuard({
      room,
      isScreenSharing: false,
      isCameraEnabled: true,
      hasVideoEffects: true,
      segP95Ms: 10,
      pollIntervalMs: 2000,
    })

    // 3 poor polls -> Tier 1 (effects active, not cpuConstrained): clamp q from 4 -> 2, bitrate unchanged.
    await flushPolls(3)
    expect(guardRef.current.tier).toBe(1)
    let encs = camSender.getCurrentEncodings()
    expect(encs[0].active).toBe(true)
    expect(encs[0].scaleResolutionDownBy).toBe(2)
    expect(encs[0].maxBitrate).toBe(150_000)
    expect(encs[1].active).toBe(false)
    expect(encs[2].active).toBe(false)

    // 4 more poor polls (total 7) -> Tier 2: clamp q to 1 (no extra bitrate).
    await flushPolls(4)
    expect(guardRef.current.tier).toBe(2)
    encs = camSender.getCurrentEncodings()
    expect(encs[0].scaleResolutionDownBy).toBe(1)
    expect(encs[0].maxBitrate).toBe(120_000)

    // Recover step-by-step: Tier 2 -> Tier 1 (8 polls), then Tier 1 -> Tier 0 (8 polls).
    room.localParticipant.connectionQuality = "good"
    await flushPolls(8)
    expect(guardRef.current.tier).toBe(1)
    encs = camSender.getCurrentEncodings()
    expect(encs[0].scaleResolutionDownBy).toBe(2)

    await flushPolls(8)
    expect(guardRef.current.tier).toBe(0)
    encs = camSender.getCurrentEncodings()
    expect(encs[0].scaleResolutionDownBy).toBe(4)
    expect(encs[0].maxBitrate).toBe(150_000)
    expect(encs[1].active).toBe(true)
    expect(encs[2].active).toBe(true)
  })
})
