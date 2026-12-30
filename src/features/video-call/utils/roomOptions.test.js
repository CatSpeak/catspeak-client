import { describe, expect, test } from "vitest"
import { AudioPresets, VideoPreset, VideoPresets } from "livekit-client"

import { resolveCallPolicy } from "./callPolicy.js"
import { buildRoomOptions } from "./roomOptions.js"

describe("buildRoomOptions", () => {
  test("desktop VN (full) enables speech audio, RED, VP9 SVC L3T3_KEY, and 2-layer screen share", () => {
    const policy = resolveCallPolicy("full", false)
    const opts = buildRoomOptions(policy, { simulcast: true, isMobile: false })

    expect(opts.adaptiveStream).toBe(true)
    expect(opts.dynacast).toBe(true)
    expect(opts.videoCaptureDefaults.resolution).toEqual(
      VideoPresets.h720.resolution,
    )

    expect(opts.publishDefaults.simulcast).toBe(true)
    expect(opts.publishDefaults.audioPreset).toBe(AudioPresets.speech)
    expect(opts.publishDefaults.dtx).toBe(true)
    expect(opts.publishDefaults.red).toBe(true)

    expect(opts.publishDefaults.videoCodec).toBe("vp9")
    expect(opts.publishDefaults.scalabilityMode).toBe("L3T3_KEY")
    expect(opts.publishDefaults.backupCodec).toBe(true)
    expect(opts.publishDefaults.videoEncoding).toEqual({
      maxBitrate: 800_000,
      maxFramerate: 24,
    })
    expect(opts.publishDefaults.videoSimulcastLayers).toEqual([
      VideoPresets.h180,
      VideoPresets.h360,
      VideoPresets.h720,
    ])

    expect(opts.publishDefaults.screenShareEncoding).toEqual({
      maxBitrate: 1_500_000,
      maxFramerate: 12,
    })
    expect(opts.publishDefaults.screenShareSimulcastLayers).toHaveLength(1)
    const lowLayer = opts.publishDefaults.screenShareSimulcastLayers[0]
    expect(lowLayer).toBeInstanceOf(VideoPreset)
    expect(lowLayer.width).toBe(1280)
    expect(lowLayer.height).toBe(720)
    expect(lowLayer.encoding).toEqual({
      maxBitrate: 700_000,
      maxFramerate: 8,
      priority: "medium",
    })
  })

  test("desktop Foreign (standard) disables RED, uses 360k VP9 SVC, and 700k@8fps single-layer screen share", () => {
    const policy = resolveCallPolicy("standard", false)
    const opts = buildRoomOptions(policy, { simulcast: true, isMobile: false })

    expect(opts.videoCaptureDefaults.resolution).toEqual(
      VideoPresets.h360.resolution,
    )
    expect(opts.publishDefaults.audioPreset).toBe(AudioPresets.speech)
    expect(opts.publishDefaults.dtx).toBe(true)
    expect(opts.publishDefaults.red).toBe(false)

    expect(opts.publishDefaults.videoCodec).toBe("vp9")
    expect(opts.publishDefaults.scalabilityMode).toBe("L3T3_KEY")
    expect(opts.publishDefaults.backupCodec).toBe(true)
    expect(opts.publishDefaults.videoEncoding).toEqual({
      maxBitrate: 360_000,
      maxFramerate: 20,
    })
    expect(opts.publishDefaults.videoSimulcastLayers).toEqual([
      VideoPresets.h180,
      VideoPresets.h360,
    ])

    expect(opts.publishDefaults.screenShareEncoding).toEqual({
      maxBitrate: 700_000,
      maxFramerate: 8,
    })
    expect(opts.publishDefaults.screenShareSimulcastLayers).toEqual([])
  })

  test("mobile devices fall back to VP8 encoding without SVC scalabilityMode or backupCodec", () => {
    const fullOpts = buildRoomOptions(resolveCallPolicy("full", false), {
      simulcast: false,
      isMobile: true,
    })
    expect(fullOpts.publishDefaults.simulcast).toBe(false)
    expect(fullOpts.publishDefaults.videoCodec).toBe("vp8")
    expect(fullOpts.publishDefaults.scalabilityMode).toBeUndefined()
    expect(fullOpts.publishDefaults.backupCodec).toBeUndefined()
    expect(fullOpts.publishDefaults.videoEncoding).toEqual({
      maxBitrate: 1_000_000,
      maxFramerate: 24,
    })

    const standardOpts = buildRoomOptions(
      resolveCallPolicy("standard", false),
      { simulcast: false, isMobile: true },
    )
    expect(standardOpts.publishDefaults.videoCodec).toBe("vp8")
    expect(standardOpts.publishDefaults.red).toBe(false)
    expect(standardOpts.publishDefaults.videoEncoding).toEqual({
      maxBitrate: 450_000,
      maxFramerate: 20,
    })
  })

  test("desktop with simulcast=false uses VP8 fallback encoding", () => {
    const opts = buildRoomOptions(resolveCallPolicy("full", false), {
      simulcast: false,
      isMobile: false,
    })
    expect(opts.publishDefaults.videoCodec).toBe("vp8")
    expect(opts.publishDefaults.scalabilityMode).toBeUndefined()
    expect(opts.publishDefaults.videoEncoding).toEqual({
      maxBitrate: 1_000_000,
      maxFramerate: 24,
    })
  })
})
