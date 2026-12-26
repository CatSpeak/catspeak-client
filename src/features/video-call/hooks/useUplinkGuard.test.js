// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { Track } from "livekit-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useUplinkGuard } from "./useUplinkGuard"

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
    if (origHardwareConcurrency) {
      Object.defineProperty(navigator, "hardwareConcurrency", origHardwareConcurrency)
    }
    act(() => root.unmount())
    container.remove()
  })

  it("escalates Tier 1 -> Tier 2 -> Tier 3 (camera-only never pauses) and recovers step-by-step", async () => {
    const camSender = createFakeSender(
      [
        { rid: "q", active: true, maxBitrate: 160_000, maxFramerate: 20 },
        { rid: "h", active: true, maxBitrate: 450_000, maxFramerate: 20 },
        { rid: "f", active: true, maxBitrate: 1_200_000, maxFramerate: 24 },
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

    // 1 poll is not enough (hysteresis >= 2)
    await flushPolls(1)
    expect(guardRef.current.tier).toBe(0)
    expect(guardRef.current.rttMs).toBe(420)

    // 2nd poll -> Tier 1: upper layers disabled, lowest active, screen share FPS 8 -> 5
    await flushPolls(1)
    expect(guardRef.current.tier).toBe(1)
    expect(guardRef.current.uplinkStatus).toBe("poor")
    expect(guardRef.current.uplinkNotice).toBe(false)
    expect(camSender.getCurrentEncodings().map((e) => e.active)).toEqual([true, false, false])
    expect(ssSender.getCurrentEncodings()[0].maxFramerate).toBe(5)

    // Polls 3, 4 -> stay Tier 1; poll 5 -> Tier 2 (180p @ 10fps, 150kbps, notice)
    await flushPolls(3)
    expect(guardRef.current.tier).toBe(2)
    expect(guardRef.current.uplinkNotice).toBe(true)
    expect(guardRef.current.targetEffectMaxDim).toBe(320)
    expect(camSender.getCurrentEncodings()[0]).toMatchObject({
      active: true,
      maxBitrate: 150_000,
      maxFramerate: 10,
      scaleResolutionDownBy: 4,
    })

    // Polls 6, 7, 8 -> Tier 3 camera-only: hold 180p @ 8fps, NEVER turn off camera
    await flushPolls(3)
    expect(guardRef.current.tier).toBe(3)
    expect(guardRef.current.cameraAutoPaused).toBe(false)
    expect(room.localParticipant.setCameraEnabled).not.toHaveBeenCalled()
    expect(camSender.getCurrentEncodings()[0]).toMatchObject({
      maxBitrate: 120_000,
      maxFramerate: 8,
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

    // Next 8 healthy polls -> Tier 0 (layers re-enabled, screen share FPS restored 8)
    await flushPolls(8)
    expect(guardRef.current.tier).toBe(0)
    expect(guardRef.current.uplinkStatus).toBe("good")
    expect(guardRef.current.uplinkNotice).toBe(false)
    expect(camSender.getCurrentEncodings().map((e) => e.active)).toEqual([true, true, true])
    expect(ssSender.getCurrentEncodings()[0].maxFramerate).toBe(8)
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

    // 2 congested polls -> Tier 1 steps L3T3_KEY -> L2T2_KEY and caps maxBitrate <= 350kbps
    await flushPolls(2)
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
    await flushPolls(2)
    expect(strictGuardRef.current.tier).toBe(1)
    expect(strictSender.getCurrentEncodings()[0]).toMatchObject({
      scalabilityMode: "L3T3_KEY",
      maxBitrate: 350_000,
    })
  })

  it("co-publish Tier 3 auto-pauses local camera and reEnableCamera enforces 15s cooldown", async () => {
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

    // Poll 2 -> Tier 1 steps video-mode screen share 15 -> 8
    await flushPolls(2)
    expect(guardRef.current.tier).toBe(1)
    expect(ssSender.getCurrentEncodings()[0].maxFramerate).toBe(8)

    // Poll 8 -> Tier 3 auto-pauses local camera
    await flushPolls(6)
    expect(guardRef.current.tier).toBe(3)
    expect(guardRef.current.cameraAutoPaused).toBe(true)
    expect(room.localParticipant.setCameraEnabled).toHaveBeenCalledWith(false)

    // 1-click re-enable drops back to Tier 2 and blocks Tier 3 for 15s cooldown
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
})
