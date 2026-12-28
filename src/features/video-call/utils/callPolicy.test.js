import { VideoPreset } from "livekit-client"
import { test } from "vitest"

import assert from "@/shared/test-utils/nodeAssertStrict"

import {
  CONNECTION_QUALITY_LOST,
  CONNECTION_QUALITY_POOR,
  EGRESS_PROFILE_FULL,
  EGRESS_PROFILE_STANDARD,
  MAX_FOREIGN_VIDEO_TILES,
  TRACK_SOURCE_CAMERA,
  TRACK_SOURCE_SCREEN_SHARE,
  VIDEO_QUALITY_LOW,
  extractEgressProfileFromJwt,
  normalizeConnectionQuality,
  normalizeEgressProfile,
  resolveCallPolicy,
  resolveEffectiveSubscriptionPlan,
  resolveSubscriptionPlan,
  supportsVp9Encoding,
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

test("supportsVp9Encoding detects VP9 codec support and defaults true when unavailable", () => {
  assert.equal(supportsVp9Encoding(undefined), true)
  assert.equal(supportsVp9Encoding({}), true)
  assert.equal(
    supportsVp9Encoding({
      getCapabilities: () => ({ codecs: [{ mimeType: "video/VP9" }, { mimeType: "video/VP8" }] }),
    }),
    true,
  )
  assert.equal(
    supportsVp9Encoding({
      getCapabilities: () => ({ codecs: [{ mimeType: "video/VP8" }, { mimeType: "video/H264" }] }),
    }),
    false,
  )
})

test("standard and full profiles both publish 720p VP9 SVC when not screen-sharing", () => {
  const standard = resolveCallPolicy("standard", false)
  assert.equal(standard.egressProfile, EGRESS_PROFILE_STANDARD)
  assert.equal(standard.isForeign, true)
  assert.equal(standard.adaptiveStream, true)
  assert.equal(standard.dynacast, true)
  assert.equal(standard.publish.cameraPreset, "h720")
  assert.equal(standard.publish.videoCodec, "vp9")
  assert.equal(standard.publish.scalabilityMode, "L3T3_KEY")
  assert.deepEqual(standard.publish.videoEncoding, {
    maxBitrate: 700_000,
    maxFramerate: 24,
  })
  assert.equal(standard.subscribe.maxVideoTiles, MAX_FOREIGN_VIDEO_TILES)
  assert.equal(standard.subscribe.videoQuality, VIDEO_QUALITY_LOW)

  const full = resolveCallPolicy("full", false)
  assert.equal(full.egressProfile, EGRESS_PROFILE_FULL)
  assert.equal(full.isForeign, false)
  assert.equal(full.publish.cameraPreset, "h720")
  assert.equal(full.publish.videoCodec, "vp9")
  assert.equal(full.publish.scalabilityMode, "L3T3_KEY")
  assert.deepEqual(full.publish.videoEncoding, {
    maxBitrate: 1_200_000,
    maxFramerate: 24,
  })
  assert.equal(full.subscribe.maxVideoTiles, null)
  assert.equal(full.subscribe.videoQuality, null)
})

test("co-publishing with screen share caps camera to 360p (280kbps) for both profiles", () => {
  for (const profile of [EGRESS_PROFILE_STANDARD, EGRESS_PROFILE_FULL]) {
    const policy = resolveCallPolicy(profile, true, { isScreenSharing: true })
    assert.equal(policy.publish.cameraPreset, "h360")
    assert.deepEqual(policy.publish.simulcastPresets, ["h180", "h360"])
    assert.deepEqual(policy.publish.videoEncoding, {
      maxBitrate: 280_000,
      maxFramerate: 15,
    })
    assert.equal(policy.publish.scalabilityMode, "L2T2_KEY")
  }
})

test("mobile profile caps camera to 360p (350kbps) with 2-layer VP9 SVC or VP8 simulcast", () => {
  const vp9Mobile = resolveCallPolicy(EGRESS_PROFILE_FULL, false, {
    isMobile: true,
    vp9Supported: true,
  })
  assert.equal(vp9Mobile.publish.cameraPreset, "h360")
  assert.deepEqual(vp9Mobile.publish.simulcastPresets, ["h180", "h360"])
  assert.deepEqual(vp9Mobile.publish.videoEncoding, {
    maxBitrate: 350_000,
    maxFramerate: 20,
  })
  assert.equal(vp9Mobile.publish.scalabilityMode, "L2T2_KEY")

  const vp8Mobile = resolveCallPolicy(EGRESS_PROFILE_FULL, false, {
    isMobile: true,
    vp9Supported: false,
  })
  assert.equal(vp8Mobile.publish.videoCodec, "vp8")
  assert.equal(vp8Mobile.publish.scalabilityMode, undefined)
  assert.deepEqual(vp8Mobile.publish.simulcastPresets, ["h180", "h360"])
})

test("screen share budgets use VP8 2-layer 1080p+540p simulcast for slides vs video mode", () => {
  const slides = resolveCallPolicy(EGRESS_PROFILE_FULL, false, {
    screenShareVideoMode: false,
    vp9Supported: true,
  })
  assert.deepEqual(slides.publish.screenShareEncoding, {
    maxBitrate: 900_000,
    maxFramerate: 8,
  })
  assert.deepEqual(slides.publish.screenShare, {
    videoCodec: "vp8",
    scalabilityMode: undefined,
    resolution: { width: 1920, height: 1080, frameRate: 8 },
    maxBitrate: 900_000,
    maxFramerate: 8,
    contentHint: "detail",
    simulcastLayers: [
      { width: 960, height: 540, maxBitrate: 300_000, maxFramerate: 5 },
    ],
  })

  const video = resolveCallPolicy(EGRESS_PROFILE_FULL, false, {
    screenShareVideoMode: true,
    vp9Supported: true,
  })
  assert.deepEqual(video.publish.screenShareEncoding, {
    maxBitrate: 1_500_000,
    maxFramerate: 15,
  })
  assert.equal(video.publish.screenShare.contentHint, "motion")
  assert.equal(video.publish.screenShare.videoCodec, "vp8")

  const slidesRoomOpts = buildRoomOptions(slides, { screenShareVideoMode: false })
  assert.equal(slidesRoomOpts.publishDefaults.audioPreset.maxBitrate, 20_000)
  assert.equal(slidesRoomOpts.publishDefaults.videoCodec, "vp9")
  assert.equal(slidesRoomOpts.publishDefaults.screenShareSimulcastLayers.length, 1)
  assert.ok(slidesRoomOpts.publishDefaults.screenShareSimulcastLayers[0] instanceof VideoPreset)
  assert.equal(slidesRoomOpts.publishDefaults.screenShareSimulcastLayers[0].width, 960)
  assert.equal(slidesRoomOpts.publishDefaults.screenShareSimulcastLayers[0].height, 540)
  assert.equal(slidesRoomOpts.publishDefaults.screenShareSimulcastLayers[0].encoding.maxBitrate, 300_000)
  assert.equal(slidesRoomOpts.publishDefaults.screenShareSimulcastLayers[0].encoding.maxFramerate, 5)
})

test("high-quality room lifts camera publish bitrate to 1.7Mbps without lifting foreign subscription cap", () => {
  const foreign = resolveCallPolicy("standard", true)
  assert.equal(foreign.highQuality, true)
  assert.equal(foreign.publish.cameraPreset, "h720")
  assert.deepEqual(foreign.publish.simulcastPresets, ["h180", "h360", "h720"])
  assert.deepEqual(foreign.publish.videoEncoding, {
    maxBitrate: 1_700_000,
    maxFramerate: 30,
  })
  assert.equal(foreign.subscribe.maxVideoTiles, MAX_FOREIGN_VIDEO_TILES)
  assert.equal(foreign.subscribe.videoQuality, VIDEO_QUALITY_LOW)

  const domestic = resolveCallPolicy("full", true)
  assert.equal(domestic.highQuality, true)
  assert.deepEqual(domestic.publish.videoEncoding, {
    maxBitrate: 1_700_000,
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
  assert.equal(screen.quality, null)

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
    assert.ok(
      plan.every(
        (decision) => decision.subscribed === true && decision.quality === null,
      ),
      `profile ${String(profile)} should keep every publication subscribed`,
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
