
import { test } from "vitest"

import assert from "@/shared/test-utils/nodeAssertStrict"

import {
  CONNECTION_QUALITY_LOST,
  CONNECTION_QUALITY_POOR,
  EGRESS_PROFILE_FULL,
  EGRESS_PROFILE_STANDARD,
  FULL_GRID_LOW_QUALITY_THRESHOLD,
  MAX_FOREIGN_VIDEO_TILES,
  TRACK_SOURCE_CAMERA,
  TRACK_SOURCE_SCREEN_SHARE,
  VIDEO_QUALITY_LOW,
  normalizeConnectionQuality,
  normalizeEgressProfile,
  resolveCallPolicy,
  resolveEffectiveSubscriptionPlan,
  resolveSubscriptionPlan,
} from "./callPolicy.js"

test("exports FULL_GRID_LOW_QUALITY_THRESHOLD = 6", () => {
  assert.equal(FULL_GRID_LOW_QUALITY_THRESHOLD, 6)
})

test("standard profile caps publish and subscription settings", () => {
  const policy = resolveCallPolicy("standard", false)

  assert.equal(policy.egressProfile, EGRESS_PROFILE_STANDARD)
  assert.equal(policy.isForeign, true)
  assert.equal(policy.adaptiveStream, true)
  assert.equal(policy.dynacast, true)
  assert.equal(policy.publish.audioPreset, "speech")
  assert.equal(policy.publish.dtx, true)
  assert.equal(policy.publish.red, false)
  assert.equal(policy.publish.cameraPreset, "h360")
  assert.deepEqual(policy.publish.simulcastPresets, ["h180", "h360"])
  assert.deepEqual(policy.publish.videoEncoding, {
    maxBitrate: 450_000,
    maxFramerate: 20,
  })
  assert.deepEqual(policy.publish.vp9VideoEncoding, {
    maxBitrate: 360_000,
    maxFramerate: 20,
  })
  assert.deepEqual(policy.publish.screenShareEncoding, {
    maxBitrate: 700_000,
    maxFramerate: 8,
  })
  assert.deepEqual(policy.publish.screenShareSimulcastPresets, [])
  assert.equal(policy.subscribe.maxVideoTiles, MAX_FOREIGN_VIDEO_TILES)
  assert.equal(policy.subscribe.videoQuality, "low")
})

test("full profile keeps full-quality publish and subscription settings", () => {
  const policy = resolveCallPolicy("full", false)

  assert.equal(policy.egressProfile, EGRESS_PROFILE_FULL)
  assert.equal(policy.isForeign, false)
  assert.equal(policy.publish.audioPreset, "speech")
  assert.equal(policy.publish.dtx, true)
  assert.equal(policy.publish.red, true)
  assert.equal(policy.publish.cameraPreset, "h720")
  assert.deepEqual(policy.publish.simulcastPresets, ["h180", "h360", "h720"])
  assert.deepEqual(policy.publish.videoEncoding, {
    maxBitrate: 1_000_000,
    maxFramerate: 24,
  })
  assert.deepEqual(policy.publish.vp9VideoEncoding, {
    maxBitrate: 800_000,
    maxFramerate: 24,
  })
  assert.deepEqual(policy.publish.screenShareEncoding, {
    maxBitrate: 1_500_000,
    maxFramerate: 12,
  })
  assert.deepEqual(policy.publish.screenShareSimulcastPresets, [
    {
      width: 1280,
      height: 720,
      maxBitrate: 700_000,
      maxFramerate: 8,
      priority: "medium",
    },
  ])
  assert.equal(policy.subscribe.maxVideoTiles, null)
  assert.equal(policy.subscribe.videoQuality, null)
})

test("kill switch off (full profile) removes all caps", () => {
  const policy = resolveCallPolicy("full", true)

  assert.equal(policy.isForeign, false)
  assert.equal(policy.egressProfile, EGRESS_PROFILE_FULL)
  assert.equal(policy.publish.red, true)
  assert.equal(policy.publish.cameraPreset, "h720")
  assert.deepEqual(policy.publish.simulcastPresets, ["h180", "h360", "h720"])
  assert.deepEqual(policy.publish.videoEncoding, {
    maxBitrate: 1_000_000,
    maxFramerate: 24,
  })
  assert.deepEqual(policy.publish.vp9VideoEncoding, {
    maxBitrate: 800_000,
    maxFramerate: 24,
  })
  assert.equal(policy.subscribe.maxVideoTiles, null)
})

test("high-quality room lifts the publish cap but never the foreign subscription cap", () => {
  const foreign = resolveCallPolicy("standard", true)
  assert.equal(foreign.highQuality, true)
  assert.equal(foreign.publish.red, false)
  assert.equal(foreign.publish.cameraPreset, "h720")
  assert.deepEqual(foreign.publish.simulcastPresets, ["h180", "h360", "h720"])
  assert.deepEqual(foreign.publish.videoEncoding, {
    maxBitrate: 1_000_000,
    maxFramerate: 24,
  })
  assert.deepEqual(foreign.publish.vp9VideoEncoding, {
    maxBitrate: 800_000,
    maxFramerate: 24,
  })
  assert.deepEqual(foreign.publish.screenShareEncoding, {
    maxBitrate: 1_500_000,
    maxFramerate: 12,
  })
  assert.equal(foreign.publish.screenShareSimulcastPresets.length, 1)
  assert.equal(foreign.subscribe.maxVideoTiles, MAX_FOREIGN_VIDEO_TILES)
  assert.equal(foreign.subscribe.videoQuality, "low")

  const domestic = resolveCallPolicy("full", true)
  assert.equal(domestic.highQuality, true)
  assert.equal(domestic.publish.red, true)
  assert.equal(domestic.publish.cameraPreset, "h720")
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

test("policy is driven by the server egress profile, not the client country list", () => {
  // The server resolves the profile; the client must not re-classify by
  // country. A standard profile is capped even for Vietnam, and a full
  // profile stays uncapped for a foreign country.
  const standard = resolveCallPolicy(EGRESS_PROFILE_STANDARD, false)
  assert.equal(standard.isForeign, true)
  assert.equal(standard.subscribe.maxVideoTiles, MAX_FOREIGN_VIDEO_TILES)
  assert.equal(standard.subscribe.videoQuality, VIDEO_QUALITY_LOW)

  const full = resolveCallPolicy(EGRESS_PROFILE_FULL, false)
  assert.equal(full.isForeign, false)
  assert.equal(full.subscribe.maxVideoTiles, null)
  assert.equal(full.subscribe.videoQuality, null)

  // Missing/unknown profile keeps the full grid (server said nothing cap-worthy).
  const unknown = resolveCallPolicy("bogus", false)
  assert.equal(unknown.isForeign, false)
  assert.equal(unknown.subscribe.maxVideoTiles, null)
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

const cameraSubscriptions = (plan) =>
  plan.filter(
    (decision) =>
      decision.source === TRACK_SOURCE_CAMERA && decision.subscribed,
  )

const decisionOf = (plan, trackSid) =>
  plan.find((decision) => decision.trackSid === trackSid)

test("standard plan subscribes active speaker and pinned camera tiles at LOW", () => {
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
  assert.equal(decisionOf(plan, "TR_bob").quality, VIDEO_QUALITY_LOW)
  assert.equal(decisionOf(plan, "TR_carol").quality, VIDEO_QUALITY_LOW)

  const alice = decisionOf(plan, "TR_alice")
  assert.equal(alice.subscribed, false)
  assert.equal(alice.quality, null)
})

test("standard plan recomputes when the active speaker changes", () => {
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
  assert.equal(decisionOf(after, "TR_bob").quality, VIDEO_QUALITY_LOW)
})

test("standard plan recomputes when the pinned participant changes", () => {
  const publications = [camera("alice"), camera("bob"), camera("carol")]

  const before = resolveSubscriptionPlan(
    publications,
    "carol",
    "alice",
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
    "carol",
    "bob",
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

  const defaulted = resolveSubscriptionPlan(
    publications,
    "carol",
    "bob",
    null,
    EGRESS_PROFILE_STANDARD,
  )
  assert.equal(cameraSubscriptions(defaulted).length, MAX_FOREIGN_VIDEO_TILES)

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

test("standard plan subscribes screen shares at LOW and keeps audio untouched", () => {
  const publications = [
    camera("alice"),
    screenShare("bob"),
    {
      trackSid: "TR_mic_alice",
      participantId: "alice",
      source: "microphone",
      isLocal: false,
    },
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
  assert.equal(screen.quality, VIDEO_QUALITY_LOW)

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

test("standard plan ignores unknown speaker and pinned identities", () => {
  const publications = [camera("alice"), camera("bob")]

  const plan = resolveSubscriptionPlan(
    publications,
    "ghost",
    "nobody",
    MAX_FOREIGN_VIDEO_TILES,
    EGRESS_PROFILE_STANDARD,
  )

  assert.equal(cameraSubscriptions(plan).length, 0)
})

test("missing, unknown or empty country/profile keeps the full grid", () => {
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

  const emptyCountryPolicy = resolveCallPolicy(undefined, false)
  assert.equal(emptyCountryPolicy.egressProfile, EGRESS_PROFILE_FULL)
  assert.equal(emptyCountryPolicy.subscribe.maxVideoTiles, null)

  const plan = resolveSubscriptionPlan(
    publications,
    "alice",
    "bob",
    emptyCountryPolicy.subscribe.maxVideoTiles,
    emptyCountryPolicy.egressProfile,
  )
  assert.equal(cameraSubscriptions(plan).length, 2)
})

const microphone = (participantId, trackSid = `TR_mic_${participantId}`) => ({
  trackSid,
  participantId,
  source: "microphone",
  isLocal: false,
})

test("subscription plan flags essential tiles independently of the profile", () => {
  const publications = [
    camera("alice"),
    camera("bob"),
    camera("carol"),
    screenShare("dave"),
    microphone("alice"),
  ]

  const standard = resolveSubscriptionPlan(
    publications,
    "alice",
    "bob",
    MAX_FOREIGN_VIDEO_TILES,
    EGRESS_PROFILE_STANDARD,
  )
  assert.equal(decisionOf(standard, "TR_alice").essential, true)
  assert.equal(decisionOf(standard, "TR_bob").essential, true)
  assert.equal(decisionOf(standard, "TR_carol").essential, false)
  assert.equal(decisionOf(standard, "TR_SS_dave").essential, true)
  assert.equal(decisionOf(standard, "TR_mic_alice").essential, true)

  const full = resolveSubscriptionPlan(
    publications,
    "alice",
    "bob",
    MAX_FOREIGN_VIDEO_TILES,
    EGRESS_PROFILE_FULL,
  )
  assert.equal(decisionOf(full, "TR_alice").essential, true)
  assert.equal(decisionOf(full, "TR_bob").essential, true)
  assert.equal(decisionOf(full, "TR_carol").essential, false)
  assert.equal(decisionOf(full, "TR_SS_dave").essential, true)
  assert.equal(decisionOf(full, "TR_carol").subscribed, true)
})

test("normalizeConnectionQuality lowercases and trims unknown values", () => {
  assert.equal(normalizeConnectionQuality("POOR"), CONNECTION_QUALITY_POOR)
  assert.equal(normalizeConnectionQuality(" Lost "), CONNECTION_QUALITY_LOST)
  assert.equal(normalizeConnectionQuality(undefined), "")
  assert.equal(normalizeConnectionQuality(null), "")
  assert.equal(normalizeConnectionQuality("bogus"), "bogus")
})

test("effective plan is the base plan while the connection is not degraded", () => {
  const publications = [
    camera("alice"),
    camera("bob"),
    camera("carol"),
    screenShare("dave"),
    microphone("alice"),
  ]
  const base = resolveSubscriptionPlan(
    publications,
    "alice",
    "bob",
    MAX_FOREIGN_VIDEO_TILES,
    EGRESS_PROFILE_STANDARD,
  )
  const snapshot = JSON.parse(JSON.stringify(base))

  for (const quality of ["excellent", "good", "unknown", undefined, null, ""]) {
    assert.deepEqual(resolveEffectiveSubscriptionPlan(quality, base), base)
  }

  assert.deepEqual(base, snapshot, "base plan must not be mutated")
})

test("POOR keeps essentials at LOW and drops non-essential video for every profile", () => {
  const publications = [
    camera("alice"),
    camera("bob"),
    camera("carol"),
    camera("dave"),
    screenShare("erin"),
    microphone("erin"),
  ]
  const base = resolveSubscriptionPlan(
    publications,
    "carol",
    "bob",
    MAX_FOREIGN_VIDEO_TILES,
    EGRESS_PROFILE_FULL,
  )
  assert.equal(
    base.filter((decision) => decision.subscribed).length,
    publications.length,
  )

  const plan = resolveEffectiveSubscriptionPlan(
    CONNECTION_QUALITY_POOR,
    base,
  )

  for (const trackSid of ["TR_carol", "TR_bob"]) {
    const decision = decisionOf(plan, trackSid)
    assert.equal(decision.subscribed, true, `${trackSid} stays subscribed`)
    assert.equal(decision.quality, VIDEO_QUALITY_LOW, `${trackSid} is LOW`)
  }

  const screen = decisionOf(plan, "TR_SS_erin")
  assert.equal(screen.subscribed, true, "TR_SS_erin stays subscribed")
  assert.equal(
    screen.quality,
    VIDEO_QUALITY_LOW,
    "TR_SS_erin degrades to 720p@700k LOW layer on POOR",
  )

  for (const trackSid of ["TR_alice", "TR_dave"]) {
    const decision = decisionOf(plan, trackSid)
    assert.equal(decision.subscribed, false, `${trackSid} is dropped`)
    assert.equal(decision.quality, null)
  }

  const mic = decisionOf(plan, "TR_mic_erin")
  assert.equal(mic.subscribed, true)
  assert.equal(mic.quality, null)
})

test("POOR keeps the standard subscription cap untouched", () => {
  const publications = [camera("alice"), camera("bob"), camera("carol")]
  const base = resolveSubscriptionPlan(
    publications,
    "carol",
    "bob",
    MAX_FOREIGN_VIDEO_TILES,
    EGRESS_PROFILE_STANDARD,
  )

  const plan = resolveEffectiveSubscriptionPlan(
    CONNECTION_QUALITY_POOR,
    base,
  )
  assert.deepEqual(
    cameraSubscriptions(plan)
      .map((decision) => decision.participantId)
      .sort(),
    ["bob", "carol"],
  )
  assert.ok(
    cameraSubscriptions(plan).every(
      (decision) => decision.quality === VIDEO_QUALITY_LOW,
    ),
  )
  assert.equal(decisionOf(plan, "TR_alice").subscribed, false)
})

test("LOST switches every video subscription to audio-only", () => {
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

  const plan = resolveEffectiveSubscriptionPlan(
    CONNECTION_QUALITY_LOST,
    base,
  )

  for (const trackSid of ["TR_alice", "TR_bob", "TR_SS_carol"]) {
    const decision = decisionOf(plan, trackSid)
    assert.equal(decision.subscribed, false, `${trackSid} is dropped`)
    assert.equal(decision.quality, null)
  }

  const mic = decisionOf(plan, "TR_mic_carol")
  assert.equal(mic.subscribed, true)
  assert.equal(mic.quality, null)
})

test("audio-only recovers when the connection quality improves", () => {
  const publications = [
    camera("alice"),
    camera("bob"),
    camera("carol"),
    screenShare("dave"),
    microphone("alice"),
  ]
  const base = resolveSubscriptionPlan(
    publications,
    "alice",
    "bob",
    MAX_FOREIGN_VIDEO_TILES,
    EGRESS_PROFILE_FULL,
  )

  const lost = resolveEffectiveSubscriptionPlan(CONNECTION_QUALITY_LOST, base)
  assert.equal(cameraSubscriptions(lost).length, 0)

  const poor = resolveEffectiveSubscriptionPlan(CONNECTION_QUALITY_POOR, lost)
  assert.deepEqual(
    cameraSubscriptions(poor)
      .map((decision) => decision.participantId)
      .sort(),
    ["alice", "bob"],
  )
  assert.equal(decisionOf(poor, "TR_alice").quality, VIDEO_QUALITY_LOW)
  assert.equal(decisionOf(poor, "TR_SS_dave").subscribed, true)

  const recovered = resolveEffectiveSubscriptionPlan("excellent", base)
  assert.deepEqual(recovered, base)
  assert.equal(decisionOf(recovered, "TR_alice").subscribed, true)
  assert.equal(decisionOf(recovered, "TR_alice").quality, null)
  assert.equal(decisionOf(recovered, "TR_carol").subscribed, true)
  assert.equal(decisionOf(recovered, "TR_mic_alice").subscribed, true)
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

test("high-quality foreign plan still caps at two low-quality camera tiles", () => {
  const publications = [
    camera("alice"),
    camera("bob"),
    camera("carol"),
    camera("dave"),
    screenShare("carol"),
  ]

  const policy = resolveCallPolicy("standard", true)
  assert.equal(policy.highQuality, true)

  const plan = resolveSubscriptionPlan(
    publications,
    "carol",
    "bob",
    policy.subscribe.maxVideoTiles,
    policy.egressProfile,
  )

  assert.deepEqual(
    cameraSubscriptions(plan)
      .map((decision) => decision.participantId)
      .sort(),
    ["bob", "carol"],
  )
  assert.equal(decisionOf(plan, "TR_bob").quality, VIDEO_QUALITY_LOW)
  assert.equal(decisionOf(plan, "TR_carol").quality, VIDEO_QUALITY_LOW)
  assert.equal(decisionOf(plan, "TR_alice").subscribed, false)
  assert.equal(decisionOf(plan, "TR_dave").subscribed, false)

  // Screen shares stay subscribed at the 720p@8fps@700k LOW layer for foreign viewers.
  assert.equal(decisionOf(plan, "TR_SS_carol").subscribed, true)
  assert.equal(decisionOf(plan, "TR_SS_carol").quality, VIDEO_QUALITY_LOW)
})

test("full profile caps non-essential remote cameras to LOW when count exceeds FULL_GRID_LOW_QUALITY_THRESHOLD", () => {
  const sixRemote = Array.from({ length: FULL_GRID_LOW_QUALITY_THRESHOLD }, (_, i) =>
    camera(`p${i + 1}`),
  )
  const localCam = {
    trackSid: "TR_local",
    participantId: "me",
    source: TRACK_SOURCE_CAMERA,
    isLocal: true,
  }

  // At exactly threshold (6 remote cameras + 1 local), every tile stays at adaptiveStream auto (null)
  const atThreshold = resolveSubscriptionPlan(
    [localCam, ...sixRemote, screenShare("p1")],
    "p1",
    "p2",
    null,
    EGRESS_PROFILE_FULL,
  )
  assert.ok(
    atThreshold.every((d) => d.subscribed === true && d.quality === null),
    "<= 6 remote cameras keeps all tiles at auto quality",
  )

  // Above threshold (7 remote cameras), non-essential cameras cap to LOW while
  // active speaker, pinned, local, and screen share stay at auto (null)
  const sevenRemote = [...sixRemote, camera("p7")]
  const aboveThreshold = resolveSubscriptionPlan(
    [localCam, ...sevenRemote, screenShare("p3")],
    "p1",
    "p2",
    null,
    EGRESS_PROFILE_FULL,
  )
  assert.ok(
    aboveThreshold.every((d) => d.subscribed === true),
    "all tiles stay subscribed in full profile",
  )
  assert.equal(decisionOf(aboveThreshold, "TR_local").quality, null)
  assert.equal(decisionOf(aboveThreshold, "TR_p1").quality, null)
  assert.equal(decisionOf(aboveThreshold, "TR_p2").quality, null)
  assert.equal(decisionOf(aboveThreshold, "TR_SS_p3").quality, null)
  for (const sid of ["TR_p3", "TR_p4", "TR_p5", "TR_p6", "TR_p7"]) {
    assert.equal(
      decisionOf(aboveThreshold, sid).quality,
      VIDEO_QUALITY_LOW,
      `${sid} capped to LOW in large full grid`,
    )
  }
})

test("POOR keeps standard screen share at LOW (never upgrades to null)", () => {
  const publications = [camera("alice"), screenShare("bob")]
  const base = resolveSubscriptionPlan(
    publications,
    "alice",
    null,
    MAX_FOREIGN_VIDEO_TILES,
    EGRESS_PROFILE_STANDARD,
  )
  const poor = resolveEffectiveSubscriptionPlan(CONNECTION_QUALITY_POOR, base)
  assert.equal(decisionOf(poor, "TR_SS_bob").subscribed, true)
  assert.equal(decisionOf(poor, "TR_SS_bob").quality, VIDEO_QUALITY_LOW)
})

test("high-quality domestic plan keeps the full grid", () => {
  const publications = [
    camera("alice"),
    camera("bob"),
    camera("carol"),
    screenShare("dave"),
  ]

  const policy = resolveCallPolicy("full", true)
  assert.equal(policy.highQuality, true)

  const plan = resolveSubscriptionPlan(
    publications,
    "carol",
    "bob",
    policy.subscribe.maxVideoTiles,
    policy.egressProfile,
  )

  assert.ok(
    plan.every(
      (decision) => decision.subscribed === true && decision.quality === null,
    ),
  )
})
