import { BackupCodecPolicy, VideoPreset } from "livekit-client"
import { test } from "vitest"

import assert from "@/shared/test-utils/nodeAssertStrict"

import {
  CAMERA_CODEC_H264,
  CAMERA_CODEC_VP8,
  CAMERA_CODEC_VP9,
  CONNECTION_QUALITY_LOST,
  CONNECTION_QUALITY_POOR,
  DEFAULT_MEDIA_FLAGS,
  EGRESS_PROFILE_FULL,
  EGRESS_PROFILE_STANDARD,
  LARGE_ROOM_PARTICIPANT_THRESHOLD,
  MAX_FOREIGN_VIDEO_TILES,
  TRACK_SOURCE_CAMERA,
  TRACK_SOURCE_SCREEN_SHARE,
  VIDEO_QUALITY_HIGH,
  VIDEO_QUALITY_LOW,
  extractEgressProfileFromJwt,
  normalizeCameraCodec,
  normalizeConnectionQuality,
  normalizeEgressProfile,
  normalizeMediaFlags,
  resolveCallPolicy,
  resolveEffectiveSubscriptionPlan,
  resolveScreenShareProfile,
  resolveSubscriptionPlan,
} from "./callPolicy.js"
import { buildRoomOptions } from "./roomOptions.js"

const makeJwt = (payloadObj) => {
  const encode = (obj) => {
    const bytes = new TextEncoder().encode(JSON.stringify(obj))
    let binary = ""
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i])
    }
    return btoa(binary)
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/g, "")
  }
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode(payloadObj)}.sig`
}

test("extractEgressProfileFromJwt parses base64url metadata (string or object, case-insensitive)", () => {
  assert.equal(
    extractEgressProfileFromJwt(
      makeJwt({ metadata: JSON.stringify({ egressProfile: "STANDARD" }) }),
    ),
    EGRESS_PROFILE_STANDARD,
  )
  assert.equal(
    extractEgressProfileFromJwt(
      makeJwt({ metadata: { egressProfile: "Full" } }),
    ),
    EGRESS_PROFILE_FULL,
  )
  // Non-ASCII characters in metadata verify UTF-8 base64url decoding
  assert.equal(
    extractEgressProfileFromJwt(
      makeJwt({ metadata: JSON.stringify({ name: "Nguyễn Văn Á", egressProfile: "standard" }) }),
    ),
    EGRESS_PROFILE_STANDARD,
  )
  assert.equal(extractEgressProfileFromJwt(makeJwt({ metadata: "{bad json" })), null)
  assert.equal(extractEgressProfileFromJwt(makeJwt({ metadata: { egressProfile: "vip" } })), null)
  assert.equal(extractEgressProfileFromJwt("not-a-jwt"), null)
  assert.equal(extractEgressProfileFromJwt(null), null)
})

test("standard and full profiles publish 720p H.264 simulcast by default", () => {
  const standard = resolveCallPolicy("standard", false)
  assert.equal(standard.egressProfile, EGRESS_PROFILE_STANDARD)
  assert.equal(standard.isForeign, true)
  assert.equal(standard.adaptiveStream, true)
  assert.equal(standard.dynacast, true)
  assert.equal(standard.isLargeRoom, false)
  assert.equal(standard.isPresenter, false)
  assert.deepEqual(standard.mediaFlags, DEFAULT_MEDIA_FLAGS)
  assert.equal(standard.publish.cameraPreset, "h720")
  assert.equal(standard.publish.videoCodec, CAMERA_CODEC_H264)
  assert.equal(standard.publish.backupCodec, true)
  assert.equal(standard.publish.backupCodecPolicy, "prefer_regression")
  assert.equal(standard.publish.scalabilityMode, undefined)
  assert.deepEqual(standard.publish.simulcastPresets, ["h180", "h360", "h720"])
  assert.deepEqual(standard.publish.simulcastLayers, [
    { rid: "q", width: 320, height: 180, maxBitrate: 150_000, maxFramerate: 15 },
    { rid: "h", width: 640, height: 360, maxBitrate: 400_000, maxFramerate: 20 },
    { rid: "f", width: 1280, height: 720, maxBitrate: 850_000, maxFramerate: 24 },
  ])
  assert.deepEqual(standard.publish.videoEncoding, {
    maxBitrate: 850_000,
    maxFramerate: 24,
  })
  assert.equal(standard.subscribe.maxVideoTiles, MAX_FOREIGN_VIDEO_TILES)
  assert.equal(standard.subscribe.videoQuality, VIDEO_QUALITY_LOW)

  const full = resolveCallPolicy("full", false)
  assert.equal(full.egressProfile, EGRESS_PROFILE_FULL)
  assert.equal(full.isForeign, false)
  assert.equal(full.publish.cameraPreset, "h720")
  assert.equal(full.publish.videoCodec, CAMERA_CODEC_H264)
  assert.deepEqual(full.publish.simulcastPresets, ["h180", "h360", "h720"])
  assert.deepEqual(full.publish.simulcastLayers, [
    { rid: "q", width: 320, height: 180, maxBitrate: 150_000, maxFramerate: 15 },
    { rid: "h", width: 640, height: 360, maxBitrate: 450_000, maxFramerate: 20 },
    { rid: "f", width: 1280, height: 720, maxBitrate: 1_350_000, maxFramerate: 24 },
  ])
  assert.deepEqual(full.publish.videoEncoding, {
    maxBitrate: 1_350_000,
    maxFramerate: 24,
  })
  assert.equal(full.subscribe.maxVideoTiles, null)
  assert.equal(full.subscribe.videoQuality, null)
})

test("normalizeCameraCodec and normalizeMediaFlags handle defaults, snake_case and invalid values", () => {
  assert.equal(normalizeCameraCodec(undefined), CAMERA_CODEC_H264)
  assert.equal(normalizeCameraCodec(null), CAMERA_CODEC_H264)
  assert.equal(normalizeCameraCodec(""), CAMERA_CODEC_H264)
  assert.equal(normalizeCameraCodec("bogus"), CAMERA_CODEC_H264)
  assert.equal(normalizeCameraCodec(" VP8 "), CAMERA_CODEC_VP8)
  assert.equal(normalizeCameraCodec("VP9"), CAMERA_CODEC_VP9)
  assert.equal(normalizeCameraCodec("H264"), CAMERA_CODEC_H264)
  assert.equal(normalizeCameraCodec(42), CAMERA_CODEC_H264)

  assert.deepEqual(normalizeMediaFlags(null), DEFAULT_MEDIA_FLAGS)
  assert.deepEqual(normalizeMediaFlags({}), DEFAULT_MEDIA_FLAGS)
  assert.deepEqual(
    normalizeMediaFlags({
      camera_codec: "vp9",
      subscriber_allow_pause: false,
      layout_auto_default: false,
      adaptive_effects_caps: false,
      low_power_suggestion_enabled: false,
    }),
    {
      cameraCodec: CAMERA_CODEC_VP9,
      subscriberAllowPause: false,
      layoutAutoDefault: false,
      adaptiveEffectsCaps: false,
      lowPowerSuggestionEnabled: false,
    },
  )
  assert.deepEqual(
    normalizeMediaFlags({
      cameraCodec: "vp8",
      subscriberAllowPause: true,
      layoutAutoDefault: "not-a-boolean",
      adaptiveEffectsCaps: undefined,
    }),
    {
      cameraCodec: CAMERA_CODEC_VP8,
      subscriberAllowPause: true,
      layoutAutoDefault: true,
      adaptiveEffectsCaps: true,
      lowPowerSuggestionEnabled: true,
    },
  )
})

test("mediaFlags.cameraCodec selects H.264 default, VP8 (no backup) or VP9 SVC kill-switch", () => {
  const vp8 = resolveCallPolicy("full", false, {
    mediaFlags: { cameraCodec: "vp8" },
  })
  assert.equal(vp8.publish.videoCodec, "vp8")
  assert.equal(vp8.publish.backupCodec, false)
  assert.equal(vp8.publish.scalabilityMode, undefined)
  const vp8Room = buildRoomOptions(vp8)
  assert.equal(vp8Room.publishDefaults.videoCodec, "vp8")
  assert.equal(vp8Room.publishDefaults.backupCodec, false)
  assert.equal("scalabilityMode" in vp8Room.publishDefaults, false)

  const vp9 = resolveCallPolicy("full", false, {
    mediaFlags: { cameraCodec: "vp9" },
  })
  assert.equal(vp9.publish.videoCodec, "vp9")
  assert.equal(vp9.publish.backupCodec, true)
  assert.equal(vp9.publish.scalabilityMode, "L3T3_KEY")
  const vp9Room = buildRoomOptions(vp9)
  assert.equal(vp9Room.publishDefaults.videoCodec, "vp9")
  assert.equal(vp9Room.publishDefaults.backupCodec, true)
  assert.equal(vp9Room.publishDefaults.scalabilityMode, "L3T3_KEY")

  const vp9Mobile = resolveCallPolicy("full", false, {
    isMobile: true,
    mediaFlags: { cameraCodec: "vp9" },
  })
  assert.equal(vp9Mobile.publish.scalabilityMode, "L2T2_KEY")
})

test("co-publishing with screen share caps camera to 360p (350kbps) for both profiles", () => {
  for (const profile of [EGRESS_PROFILE_STANDARD, EGRESS_PROFILE_FULL]) {
    const policy = resolveCallPolicy(profile, true, { isScreenSharing: true })
    assert.equal(policy.publish.cameraPreset, "h360")
    assert.deepEqual(policy.publish.simulcastPresets, ["h180", "h360"])
    assert.deepEqual(policy.publish.simulcastLayers, [
      { rid: "q", width: 320, height: 180, maxBitrate: 120_000, maxFramerate: 12 },
      { rid: "h", width: 640, height: 360, maxBitrate: 350_000, maxFramerate: 15 },
    ])
    assert.deepEqual(policy.publish.videoEncoding, {
      maxBitrate: 350_000,
      maxFramerate: 15,
    })
    assert.equal(policy.publish.scalabilityMode, undefined)
  }

  const vp9CoPublish = resolveCallPolicy(EGRESS_PROFILE_FULL, false, {
    isScreenSharing: true,
    mediaFlags: { cameraCodec: "vp9" },
  })
  assert.equal(vp9CoPublish.publish.scalabilityMode, "L2T2_KEY")
})

test("mobile profile caps camera to 360p (450kbps) with 2-layer simulcast or VP9 SVC", () => {
  const mobile = resolveCallPolicy(EGRESS_PROFILE_FULL, false, {
    isMobile: true,
  })
  assert.equal(mobile.publish.cameraPreset, "h360")
  assert.deepEqual(mobile.publish.simulcastPresets, ["h180", "h360"])
  assert.deepEqual(mobile.publish.simulcastLayers, [
    { rid: "q", width: 320, height: 180, maxBitrate: 140_000, maxFramerate: 15 },
    { rid: "h", width: 640, height: 360, maxBitrate: 450_000, maxFramerate: 20 },
  ])
  assert.deepEqual(mobile.publish.videoEncoding, {
    maxBitrate: 450_000,
    maxFramerate: 20,
  })
  assert.equal(mobile.publish.scalabilityMode, undefined)

  const vp9Mobile = resolveCallPolicy(EGRESS_PROFILE_FULL, false, {
    isMobile: true,
    mediaFlags: { cameraCodec: "vp9" },
  })
  assert.equal(vp9Mobile.publish.videoCodec, "vp9")
  assert.equal(vp9Mobile.publish.scalabilityMode, "L2T2_KEY")
})

test("large rooms (>25 participants) cap non-presenters to 360p while presenters keep full budgets", () => {
  assert.equal(LARGE_ROOM_PARTICIPANT_THRESHOLD, 25)

  for (const profile of [EGRESS_PROFILE_STANDARD, EGRESS_PROFILE_FULL]) {
    const atThreshold = resolveCallPolicy(profile, false, {
      participantCount: 25,
    })
    assert.equal(atThreshold.isLargeRoom, false)
    assert.equal(atThreshold.publish.cameraPreset, "h720")
  }

  const standardNonPresenter = resolveCallPolicy(
    EGRESS_PROFILE_STANDARD,
    false,
    { participantCount: 26 },
  )
  assert.equal(standardNonPresenter.isLargeRoom, true)
  assert.equal(standardNonPresenter.isPresenter, false)
  assert.equal(standardNonPresenter.publish.cameraPreset, "h360")
  assert.deepEqual(standardNonPresenter.publish.simulcastPresets, ["h180", "h360"])
  assert.deepEqual(standardNonPresenter.publish.simulcastLayers, [
    { rid: "q", width: 320, height: 180, maxBitrate: 150_000, maxFramerate: 15 },
    { rid: "h", width: 640, height: 360, maxBitrate: 400_000, maxFramerate: 20 },
  ])
  assert.deepEqual(standardNonPresenter.publish.videoEncoding, {
    maxBitrate: 400_000,
    maxFramerate: 20,
  })

  const fullNonPresenter = resolveCallPolicy(EGRESS_PROFILE_FULL, false, {
    participantCount: 40,
  })
  assert.equal(fullNonPresenter.isLargeRoom, true)
  assert.deepEqual(fullNonPresenter.publish.videoEncoding, {
    maxBitrate: 450_000,
    maxFramerate: 20,
  })

  const presenter = resolveCallPolicy(EGRESS_PROFILE_FULL, false, {
    participantCount: 40,
    isPresenter: true,
  })
  assert.equal(presenter.isLargeRoom, true)
  assert.equal(presenter.isPresenter, true)
  assert.equal(presenter.publish.cameraPreset, "h720")
  assert.deepEqual(presenter.publish.videoEncoding, {
    maxBitrate: 1_350_000,
    maxFramerate: 24,
  })

  const vp9NonPresenter = resolveCallPolicy(EGRESS_PROFILE_FULL, false, {
    participantCount: 40,
    mediaFlags: { cameraCodec: "vp9" },
  })
  assert.equal(vp9NonPresenter.publish.scalabilityMode, "L2T2_KEY")
})

test("resolveScreenShareProfile switches to large-room (>25) screen share budgets", () => {
  const normal = resolveScreenShareProfile()
  assert.equal(normal.isLargeRoom, false)
  assert.equal(normal.videoCodec, "vp8")
  assert.equal(normal.backupCodec, false)
  assert.equal(normal.contentHint, "detail")
  assert.deepEqual(normal.resolution, { width: 1920, height: 1080, frameRate: 10 })
  assert.deepEqual(normal.encoding, { maxBitrate: 1_500_000, maxFramerate: 10 })
  assert.deepEqual(normal.lowerLayer, {
    width: 960,
    height: 540,
    maxBitrate: 350_000,
    maxFramerate: 5,
  })

  const largeSlides = resolveScreenShareProfile({
    screenShareVideoMode: false,
    participantCount: 26,
  })
  assert.equal(largeSlides.isLargeRoom, true)
  assert.equal(largeSlides.contentHint, "detail")
  assert.deepEqual(largeSlides.resolution, { width: 1920, height: 1080, frameRate: 8 })
  assert.equal(largeSlides.maxBitrate, 1_100_000)
  assert.equal(largeSlides.maxFramerate, 8)
  assert.deepEqual(largeSlides.encoding, { maxBitrate: 1_100_000, maxFramerate: 8 })
  assert.deepEqual(largeSlides.lowerLayer, {
    width: 960,
    height: 540,
    maxBitrate: 350_000,
    maxFramerate: 5,
  })

  const largeVideo = resolveScreenShareProfile({
    screenShareVideoMode: true,
    participantCount: 26,
  })
  assert.equal(largeVideo.contentHint, "motion")
  assert.deepEqual(largeVideo.resolution, { width: 1920, height: 1080, frameRate: 15 })
  assert.equal(largeVideo.maxBitrate, 1_600_000)
  assert.deepEqual(largeVideo.encoding, { maxBitrate: 1_600_000, maxFramerate: 15 })
  assert.deepEqual(largeVideo.lowerLayer, {
    width: 960,
    height: 540,
    maxBitrate: 500_000,
    maxFramerate: 8,
  })

  const policy = resolveCallPolicy(EGRESS_PROFILE_FULL, false, {
    participantCount: 30,
    screenShareVideoMode: true,
  })
  assert.equal(policy.isLargeRoom, true)
  assert.deepEqual(policy.publish.screenShareEncoding, {
    maxBitrate: 1_600_000,
    maxFramerate: 15,
  })
})

test("screen share budgets use VP8 2-layer 1080p+540p simulcast for slides vs video mode", () => {
  const slides = resolveCallPolicy(EGRESS_PROFILE_FULL, false, {
    screenShareVideoMode: false,
  })
  assert.deepEqual(slides.publish.screenShareEncoding, {
    maxBitrate: 1_500_000,
    maxFramerate: 10,
  })
  assert.deepEqual(slides.publish.screenShare, {
    videoCodec: "vp8",
    scalabilityMode: undefined,
    backupCodec: false,
    resolution: { width: 1920, height: 1080, frameRate: 10 },
    maxBitrate: 1_500_000,
    maxFramerate: 10,
    contentHint: "detail",
    simulcastLayers: [
      { width: 960, height: 540, maxBitrate: 350_000, maxFramerate: 5 },
    ],
  })
  assert.deepEqual(slides.publish.screenShareSimulcastLayers, [
    { width: 960, height: 540, maxBitrate: 350_000, maxFramerate: 5 },
  ])

  const video = resolveCallPolicy(EGRESS_PROFILE_FULL, false, {
    screenShareVideoMode: true,
  })
  assert.deepEqual(video.publish.screenShareEncoding, {
    maxBitrate: 2_200_000,
    maxFramerate: 20,
  })
  assert.equal(video.publish.screenShare.contentHint, "motion")
  assert.equal(video.publish.screenShare.videoCodec, "vp8")
  assert.deepEqual(video.publish.screenShareSimulcastLayers, [
    { width: 960, height: 540, maxBitrate: 500_000, maxFramerate: 8 },
  ])

  const slidesRoomOpts = buildRoomOptions(slides, { screenShareVideoMode: false })
  assert.equal(slidesRoomOpts.adaptiveStream, true)
  assert.equal("pixelDensity" in slidesRoomOpts, false)
  assert.equal(slidesRoomOpts.dynacast, true)
  assert.equal(slidesRoomOpts.publishDefaults.audioPreset.maxBitrate, 20_000)
  assert.equal(slidesRoomOpts.publishDefaults.dtx, true)
  assert.equal(slidesRoomOpts.publishDefaults.red, true)
  assert.equal(slidesRoomOpts.publishDefaults.videoCodec, "h264")
  assert.equal(slidesRoomOpts.publishDefaults.backupCodec, true)
  assert.equal(
    slidesRoomOpts.publishDefaults.backupCodecPolicy,
    BackupCodecPolicy.PREFER_REGRESSION,
  )
  assert.equal(slidesRoomOpts.publishDefaults.simulcast, true)
  assert.equal("scalabilityMode" in slidesRoomOpts.publishDefaults, false)
  assert.deepEqual(slidesRoomOpts.screenShareCaptureDefaults, {
    resolution: { width: 1920, height: 1080, frameRate: 10 },
    contentHint: "detail",
  })
  assert.deepEqual(slidesRoomOpts.publishDefaults.screenShareEncoding, {
    maxBitrate: 1_500_000,
    maxFramerate: 10,
  })
  assert.equal(slidesRoomOpts.publishDefaults.screenShareSimulcastLayers.length, 1)
  assert.ok(slidesRoomOpts.publishDefaults.screenShareSimulcastLayers[0] instanceof VideoPreset)
  assert.equal(slidesRoomOpts.publishDefaults.screenShareSimulcastLayers[0].width, 960)
  assert.equal(slidesRoomOpts.publishDefaults.screenShareSimulcastLayers[0].height, 540)
  assert.equal(slidesRoomOpts.publishDefaults.screenShareSimulcastLayers[0].encoding.maxBitrate, 350_000)
  assert.equal(slidesRoomOpts.publishDefaults.screenShareSimulcastLayers[0].encoding.maxFramerate, 5)

  // Mismatched screen-share mode falls back to resolving from explicit options.
  const videoRoomOpts = buildRoomOptions(slides, { screenShareVideoMode: true })
  assert.deepEqual(videoRoomOpts.publishDefaults.screenShareEncoding, {
    maxBitrate: 2_200_000,
    maxFramerate: 20,
  })
  assert.equal(videoRoomOpts.screenShareCaptureDefaults.contentHint, "motion")
  assert.equal(videoRoomOpts.publishDefaults.screenShareSimulcastLayers[0].encoding.maxBitrate, 500_000)
  assert.equal(videoRoomOpts.publishDefaults.screenShareSimulcastLayers[0].encoding.maxFramerate, 8)

  const largePolicy = resolveCallPolicy(EGRESS_PROFILE_FULL, false, {
    screenShareVideoMode: true,
    participantCount: 30,
  })
  const largeRoomOpts = buildRoomOptions(largePolicy, {
    screenShareVideoMode: true,
    participantCount: 30,
  })
  assert.deepEqual(largeRoomOpts.publishDefaults.screenShareEncoding, {
    maxBitrate: 1_600_000,
    maxFramerate: 15,
  })
  assert.equal(largeRoomOpts.publishDefaults.screenShareSimulcastLayers[0].encoding.maxBitrate, 500_000)
  assert.equal(largeRoomOpts.publishDefaults.screenShareSimulcastLayers[0].encoding.maxFramerate, 8)

  // Missing call policy still falls back to H.264 + default screen-share budget.
  const fallbackOpts = buildRoomOptions(undefined)
  assert.equal(fallbackOpts.publishDefaults.videoCodec, "h264")
  assert.equal(fallbackOpts.publishDefaults.backupCodec, true)
  assert.equal(fallbackOpts.publishDefaults.screenShareSimulcastLayers.length, 1)
  assert.equal(fallbackOpts.publishDefaults.screenShareSimulcastLayers[0].encoding.maxBitrate, 350_000)
})

test("buildRoomOptions preserves exact per-profile camera simulcast layers", () => {
  const full = resolveCallPolicy("full", false)
  const opts = buildRoomOptions(full)
  assert.equal(opts.adaptiveStream, true)
  assert.equal(opts.dynacast, true)
  assert.equal(opts.videoCaptureDefaults.resolution.width, 1280)
  assert.equal(opts.videoCaptureDefaults.resolution.height, 720)
  assert.equal(opts.publishDefaults.videoSimulcastLayers.length, 3)
  assert.ok(opts.publishDefaults.videoSimulcastLayers.every((layer) => layer instanceof VideoPreset))
  assert.deepEqual(
    opts.publishDefaults.videoSimulcastLayers.map((layer) => ({
      width: layer.width,
      height: layer.height,
      maxBitrate: layer.encoding.maxBitrate,
      maxFramerate: layer.encoding.maxFramerate,
    })),
    [
      { width: 320, height: 180, maxBitrate: 150_000, maxFramerate: 15 },
      { width: 640, height: 360, maxBitrate: 450_000, maxFramerate: 20 },
      { width: 1280, height: 720, maxBitrate: 1_350_000, maxFramerate: 24 },
    ],
  )
  assert.deepEqual(opts.publishDefaults.videoEncoding, {
    maxBitrate: 1_350_000,
    maxFramerate: 24,
  })
})

test("2-layer VP8 screen share dependency: no backup, one 540p lower layer + 1080p top, HIGH pinned on healthy links", () => {
  const policy = resolveCallPolicy(EGRESS_PROFILE_FULL, false, {
    screenShareVideoMode: false,
    participantCount: 10,
  })
  assert.equal(policy.publish.screenShare.videoCodec, "vp8")
  assert.equal(policy.publish.screenShare.backupCodec, false)
  assert.equal(policy.publish.screenShare.scalabilityMode, undefined)
  assert.equal(policy.publish.screenShare.resolution.width, 1920)
  assert.equal(policy.publish.screenShare.resolution.height, 1080)
  assert.equal(policy.publish.screenShare.simulcastLayers.length, 1)

  const roomOpts = buildRoomOptions(policy, {
    screenShareVideoMode: false,
    participantCount: 10,
  })
  assert.equal(roomOpts.publishDefaults.screenShareSimulcastLayers.length, 1)
  assert.equal(roomOpts.publishDefaults.screenShareSimulcastLayers[0].width, 960)
  assert.equal(roomOpts.publishDefaults.screenShareSimulcastLayers[0].height, 540)
  // 1080p top + a single 540p lower layer = 2 total layers (no HIGH layer).
  assert.equal(roomOpts.publishDefaults.screenShareEncoding.maxFramerate, 10)
  assert.equal(roomOpts.screenShareCaptureDefaults.resolution.height, 1080)

  const publications = [camera("alice"), screenShare("erin")]
  const basePlan = resolveSubscriptionPlan(
    publications,
    "alice",
    null,
    MAX_FOREIGN_VIDEO_TILES,
    EGRESS_PROFILE_FULL,
  )
  const healthyPlan = resolveEffectiveSubscriptionPlan("excellent", basePlan)
  assert.equal(decisionOf(healthyPlan, "TR_SS_erin").subscribed, true)
  assert.equal(decisionOf(healthyPlan, "TR_SS_erin").quality, VIDEO_QUALITY_HIGH)
  assert.equal(decisionOf(healthyPlan, "TR_alice").quality, null)

  const poorPlan = resolveEffectiveSubscriptionPlan(CONNECTION_QUALITY_POOR, basePlan)
  assert.equal(decisionOf(poorPlan, "TR_SS_erin").quality, VIDEO_QUALITY_LOW)
  assert.equal(decisionOf(poorPlan, "TR_alice").subscribed, false)

  const lostPlan = resolveEffectiveSubscriptionPlan(CONNECTION_QUALITY_LOST, basePlan)
  assert.equal(decisionOf(lostPlan, "TR_SS_erin").subscribed, false)
  assert.equal(decisionOf(lostPlan, "TR_SS_erin").quality, null)
  assert.equal(decisionOf(lostPlan, "TR_alice").subscribed, false)
})

test("high-quality room lifts camera publish bitrate to 1.8Mbps/30fps without lifting foreign subscription cap", () => {
  const foreign = resolveCallPolicy("standard", true)
  assert.equal(foreign.highQuality, true)
  assert.equal(foreign.publish.cameraPreset, "h720")
  assert.deepEqual(foreign.publish.simulcastPresets, ["h180", "h360", "h720"])
  assert.deepEqual(foreign.publish.simulcastLayers, [
    { rid: "q", width: 320, height: 180, maxBitrate: 160_000, maxFramerate: 20 },
    { rid: "h", width: 640, height: 360, maxBitrate: 450_000, maxFramerate: 20 },
    { rid: "f", width: 1280, height: 720, maxBitrate: 1_800_000, maxFramerate: 30 },
  ])
  assert.deepEqual(foreign.publish.videoEncoding, {
    maxBitrate: 1_800_000,
    maxFramerate: 30,
  })
  assert.equal(foreign.subscribe.maxVideoTiles, MAX_FOREIGN_VIDEO_TILES)
  assert.equal(foreign.subscribe.videoQuality, VIDEO_QUALITY_LOW)

  const domestic = resolveCallPolicy("full", true)
  assert.equal(domestic.highQuality, true)
  assert.deepEqual(domestic.publish.videoEncoding, {
    maxBitrate: 1_800_000,
    maxFramerate: 30,
  })
  assert.equal(domestic.subscribe.maxVideoTiles, null)
  assert.equal(domestic.subscribe.videoQuality, null)
})

test("missing or unknown egress profile falls back to full", () => {
  assert.equal(normalizeEgressProfile(undefined), "full")
  assert.equal(normalizeEgressProfile(null), "full")
  assert.equal(normalizeEgressProfile(""), "full")
  assert.equal(normalizeEgressProfile("bogus"), "full")
  assert.equal(normalizeEgressProfile("standard"), "standard")

  const policy = resolveCallPolicy(undefined, false)
  assert.equal(policy.egressProfile, EGRESS_PROFILE_FULL)
  assert.equal(policy.publish.cameraPreset, "h720")
})

const camera = (participantId, trackSid = `TR_${participantId}`) => ({
  trackSid,
  participantId,
  source: TRACK_SOURCE_CAMERA,
  isLocal: false,
})

const screenShare = (participantId, trackSid = `TR_SS_${participantId}`) => ({
  trackSid,
  participantId,
  source: TRACK_SOURCE_SCREEN_SHARE,
  isLocal: false,
})

const microphone = (participantId, trackSid = `TR_mic_${participantId}`) => ({
  trackSid,
  participantId,
  source: "microphone",
  isLocal: false,
})

const cameraSubscriptions = (plan) =>
  plan.filter(
    (decision) =>
      decision.source === TRACK_SOURCE_CAMERA && decision.subscribed,
  )

const decisionOf = (plan, trackSid) =>
  plan.find((decision) => decision.trackSid === trackSid)

test("standard plan without screen share leaves primary tile unrestricted and caps secondary tile at LOW", () => {
  const publications = [
    camera("alice"),
    camera("bob"),
    camera("carol"),
    camera("dave"),
  ]

  const plan = resolveSubscriptionPlan(
    publications,
    "carol",
    "bob",
    MAX_FOREIGN_VIDEO_TILES,
    EGRESS_PROFILE_STANDARD,
  )

  assert.deepEqual(
    cameraSubscriptions(plan)
      .map((decision) => decision.participantId)
      .sort(),
    ["bob", "carol"],
  )
  // Pinned participant "bob" is primary -> unrestricted (undefined)
  assert.equal(decisionOf(plan, "TR_bob").quality, undefined)
  // Active speaker "carol" is secondary -> capped to LOW
  assert.equal(decisionOf(plan, "TR_carol").quality, VIDEO_QUALITY_LOW)

  const alice = decisionOf(plan, "TR_alice")
  assert.equal(alice.subscribed, false)
  assert.equal(alice.quality, null)
})

test("standard plan prioritizes pinnedId > primaryParticipantId > activeSpeakerId > first camera", () => {
  const publications = [camera("alice"), camera("bob"), camera("carol")]

  const byPrimary = resolveSubscriptionPlan(
    publications,
    "carol",
    null,
    2,
    EGRESS_PROFILE_STANDARD,
    { primaryParticipantId: "bob", hasActiveScreenShare: false },
  )
  assert.equal(decisionOf(byPrimary, "TR_bob").quality, undefined)
  assert.equal(decisionOf(byPrimary, "TR_carol").quality, VIDEO_QUALITY_LOW)

  const byFirstCamera = resolveSubscriptionPlan(
    publications,
    null,
    null,
    2,
    EGRESS_PROFILE_STANDARD,
  )
  assert.deepEqual(
    cameraSubscriptions(byFirstCamera).map((d) => d.participantId),
    ["alice"],
  )
  assert.equal(decisionOf(byFirstCamera, "TR_alice").quality, undefined)

  // Unknown speaker/pinned identities fall back to first camera (not ghost/nobody)
  const unknownIds = resolveSubscriptionPlan(
    publications,
    "ghost",
    "nobody",
    MAX_FOREIGN_VIDEO_TILES,
    EGRESS_PROFILE_STANDARD,
  )
  assert.deepEqual(
    cameraSubscriptions(unknownIds).map((d) => d.participantId),
    ["alice"],
  )
  assert.equal(decisionOf(unknownIds, "TR_alice").quality, undefined)
})

test("high-quality foreign room still caps remote subscription to MAX_FOREIGN_VIDEO_TILES", () => {
  const publications = [
    camera("alice"),
    camera("bob"),
    camera("carol"),
    camera("dave"),
  ]
  const policy = resolveCallPolicy(EGRESS_PROFILE_STANDARD, true)
  const plan = resolveSubscriptionPlan(
    publications,
    "carol",
    "bob",
    policy.subscribe.maxVideoTiles,
    policy.egressProfile,
  )
  assert.equal(cameraSubscriptions(plan).length, MAX_FOREIGN_VIDEO_TILES)
  assert.equal(decisionOf(plan, "TR_bob").quality, undefined)
  assert.equal(decisionOf(plan, "TR_carol").quality, VIDEO_QUALITY_LOW)
  assert.equal(decisionOf(plan, "TR_alice").subscribed, false)
  assert.equal(decisionOf(plan, "TR_dave").subscribed, false)
})

test("standard plan recomputes when the active speaker or pinned participant changes", () => {
  const publications = [camera("alice"), camera("bob"), camera("carol")]

  const before = resolveSubscriptionPlan(
    publications,
    "alice",
    "carol",
    2,
    EGRESS_PROFILE_STANDARD,
  )
  assert.deepEqual(
    cameraSubscriptions(before)
      .map((decision) => decision.participantId)
      .sort(),
    ["alice", "carol"],
  )

  const after = resolveSubscriptionPlan(
    publications,
    "bob",
    "carol",
    2,
    EGRESS_PROFILE_STANDARD,
  )
  assert.deepEqual(
    cameraSubscriptions(after)
      .map((decision) => decision.participantId)
      .sort(),
    ["bob", "carol"],
  )
  assert.equal(decisionOf(after, "TR_alice").subscribed, false)
  assert.equal(decisionOf(after, "TR_carol").quality, undefined)
  assert.equal(decisionOf(after, "TR_bob").quality, VIDEO_QUALITY_LOW)
})

test("standard plan never exceeds the camera tile cap", () => {
  const publications = [
    camera("alice"),
    camera("bob"),
    camera("carol"),
    camera("dave"),
  ]

  const capped = resolveSubscriptionPlan(
    publications,
    "carol",
    "bob",
    MAX_FOREIGN_VIDEO_TILES,
    EGRESS_PROFILE_STANDARD,
  )
  assert.equal(cameraSubscriptions(capped).length, MAX_FOREIGN_VIDEO_TILES)

  const pinnedOnly = resolveSubscriptionPlan(
    publications,
    "carol",
    "bob",
    1,
    EGRESS_PROFILE_STANDARD,
  )
  assert.deepEqual(
    cameraSubscriptions(pinnedOnly).map((decision) => decision.participantId),
    ["bob"],
  )

  const sameTile = resolveSubscriptionPlan(
    publications,
    "carol",
    "carol",
    MAX_FOREIGN_VIDEO_TILES,
    EGRESS_PROFILE_STANDARD,
  )
  assert.equal(cameraSubscriptions(sameTile).length, 1)
})

test("standard plan keeps screen share sharp and caps cameras to LOW while screen share is active", () => {
  const publications = [
    camera("alice"),
    screenShare("bob"),
    microphone("alice"),
  ]

  const plan = resolveSubscriptionPlan(
    publications,
    "alice",
    null,
    MAX_FOREIGN_VIDEO_TILES,
    EGRESS_PROFILE_STANDARD,
  )

  const screen = decisionOf(plan, "TR_SS_bob")
  assert.equal(screen.subscribed, true)
  assert.equal(screen.quality, VIDEO_QUALITY_HIGH)

  const cam = decisionOf(plan, "TR_alice")
  assert.equal(cam.subscribed, true)
  assert.equal(cam.quality, VIDEO_QUALITY_LOW)

  const mic = decisionOf(plan, "TR_mic_alice")
  assert.equal(mic.subscribed, true)
  assert.equal(mic.quality, null)
})

test("standard plan leaves the local self-view publication untouched", () => {
  const publications = [
    {
      trackSid: "TR_local_cam",
      participantId: "me",
      source: TRACK_SOURCE_CAMERA,
      isLocal: true,
    },
    camera("alice"),
    camera("bob"),
  ]

  const plan = resolveSubscriptionPlan(
    publications,
    "alice",
    null,
    MAX_FOREIGN_VIDEO_TILES,
    EGRESS_PROFILE_STANDARD,
  )

  const local = decisionOf(plan, "TR_local_cam")
  assert.equal(local.subscribed, true)
  assert.equal(local.quality, null)
})

test("missing, unknown or empty profile keeps the full grid", () => {
  const publications = [
    camera("alice"),
    camera("bob"),
    screenShare("carol"),
  ]

  for (const profile of [
    undefined,
    null,
    "",
    "bogus",
    EGRESS_PROFILE_FULL,
  ]) {
    const plan = resolveSubscriptionPlan(
      publications,
      "alice",
      "bob",
      null,
      profile,
    )
    assert.equal(decisionOf(plan, "TR_SS_carol").subscribed, true)
    assert.equal(decisionOf(plan, "TR_SS_carol").quality, VIDEO_QUALITY_HIGH)
    assert.ok(
      plan
        .filter((decision) => decision.source !== TRACK_SOURCE_SCREEN_SHARE)
        .every(
          (decision) =>
            decision.subscribed === true && decision.quality === null,
        ),
      `profile ${String(profile)} should keep every non-screen-share publication subscribed`,
    )
  }
})

test("normalizeConnectionQuality lowercases and trims unknown values", () => {
  assert.equal(normalizeConnectionQuality("POOR"), CONNECTION_QUALITY_POOR)
  assert.equal(normalizeConnectionQuality(" Lost "), CONNECTION_QUALITY_LOST)
  assert.equal(normalizeConnectionQuality(undefined), "")
  assert.equal(normalizeConnectionQuality(null), "")
  assert.equal(normalizeConnectionQuality("bogus"), "bogus")
})

test("POOR without screen share keeps essentials at LOW and drops non-essential video", () => {
  const publications = [
    camera("alice"),
    camera("bob"),
    camera("carol"),
    camera("dave"),
    microphone("alice"),
  ]
  const base = resolveSubscriptionPlan(
    publications,
    "carol",
    "bob",
    MAX_FOREIGN_VIDEO_TILES,
    EGRESS_PROFILE_FULL,
  )

  const plan = resolveEffectiveSubscriptionPlan(
    CONNECTION_QUALITY_POOR,
    base,
  )

  for (const trackSid of ["TR_carol", "TR_bob"]) {
    const decision = decisionOf(plan, trackSid)
    assert.equal(decision.subscribed, true)
    assert.equal(decision.quality, VIDEO_QUALITY_LOW)
  }
  for (const trackSid of ["TR_alice", "TR_dave"]) {
    const decision = decisionOf(plan, trackSid)
    assert.equal(decision.subscribed, false)
    assert.equal(decision.quality, null)
  }
  assert.equal(decisionOf(plan, "TR_mic_alice").subscribed, true)
})

test("POOR with active screen share pauses PiP cameras and requests LOW (540p) on 2-layer screen share", () => {
  const publications = [
    camera("alice"),
    camera("bob"),
    screenShare("erin"),
    microphone("erin"),
  ]
  const base = resolveSubscriptionPlan(
    publications,
    "alice",
    "bob",
    MAX_FOREIGN_VIDEO_TILES,
    EGRESS_PROFILE_FULL,
  )

  const poorPlan = resolveEffectiveSubscriptionPlan(CONNECTION_QUALITY_POOR, base)
  assert.equal(decisionOf(poorPlan, "TR_SS_erin").subscribed, true)
  assert.equal(decisionOf(poorPlan, "TR_SS_erin").quality, VIDEO_QUALITY_LOW)
  assert.equal(decisionOf(poorPlan, "TR_alice").subscribed, false)
  assert.equal(decisionOf(poorPlan, "TR_bob").subscribed, false)
  assert.equal(decisionOf(poorPlan, "TR_mic_erin").subscribed, true)
})

test("LOST switches every video subscription to audio-only and recovers when healthy", () => {
  const publications = [
    camera("alice"),
    camera("bob"),
    screenShare("carol"),
    microphone("carol"),
  ]
  const base = resolveSubscriptionPlan(
    publications,
    "alice",
    "bob",
    MAX_FOREIGN_VIDEO_TILES,
    EGRESS_PROFILE_FULL,
  )

  const lost = resolveEffectiveSubscriptionPlan(CONNECTION_QUALITY_LOST, base)
  for (const trackSid of ["TR_alice", "TR_bob", "TR_SS_carol"]) {
    assert.equal(decisionOf(lost, trackSid).subscribed, false)
  }
  assert.equal(decisionOf(lost, "TR_mic_carol").subscribed, true)

  const recovered = resolveEffectiveSubscriptionPlan("excellent", base)
  assert.deepEqual(recovered, base)
})

test("degenerate base plans resolve to an empty plan", () => {
  for (const base of [undefined, null, "bogus"]) {
    assert.deepEqual(
      resolveEffectiveSubscriptionPlan(CONNECTION_QUALITY_POOR, base),
      [],
    )
    assert.deepEqual(
      resolveEffectiveSubscriptionPlan(CONNECTION_QUALITY_LOST, base),
      [],
    )
  }
})
