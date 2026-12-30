export const EGRESS_PROFILE_STANDARD = "standard"
export const EGRESS_PROFILE_FULL = "full"

export const MAX_FOREIGN_VIDEO_TILES = 2
export const FULL_GRID_LOW_QUALITY_THRESHOLD = 6

export const TRACK_SOURCE_CAMERA = "camera"
export const TRACK_SOURCE_SCREEN_SHARE = "screen_share"
export const VIDEO_QUALITY_LOW = "low"

export const CONNECTION_QUALITY_POOR = "poor"
export const CONNECTION_QUALITY_LOST = "lost"

export function normalizeEgressProfile(egressProfile) {
  return egressProfile === EGRESS_PROFILE_STANDARD
    ? EGRESS_PROFILE_STANDARD
    : EGRESS_PROFILE_FULL
}

// The server's egressProfile is authoritative: the client does not classify
// countries itself. `country` stays informational only (token metadata/UI).
export function resolveCallPolicy(egressProfile, highQuality = false) {
  const profile = normalizeEgressProfile(egressProfile)
  const capped = profile === EGRESS_PROFILE_STANDARD
  // Ticket 04: a high-quality room lifts the publish cap only. The foreign
  // subscription cap below is never lifted by this flag.
  const publishCapped = capped && !highQuality

  return {
    egressProfile: profile,
    isForeign: capped,
    highQuality: Boolean(highQuality),
    adaptiveStream: true,
    dynacast: true,
    publish: {
      audioPreset: "speech",
      dtx: true,
      red: !capped,
      cameraPreset: publishCapped ? "h360" : "h720",
      simulcastPresets: publishCapped
        ? ["h180", "h360"]
        : ["h180", "h360", "h720"],
      videoEncoding: publishCapped
        ? { maxBitrate: 450_000, maxFramerate: 20 }
        : { maxBitrate: 1_000_000, maxFramerate: 24 },
      vp9VideoEncoding: publishCapped
        ? { maxBitrate: 360_000, maxFramerate: 20 }
        : { maxBitrate: 800_000, maxFramerate: 24 },
      screenShareEncoding: publishCapped
        ? { maxBitrate: 700_000, maxFramerate: 8 }
        : { maxBitrate: 1_500_000, maxFramerate: 12 },
      screenShareSimulcastPresets: publishCapped
        ? []
        : [
            {
              width: 1280,
              height: 720,
              maxBitrate: 700_000,
              maxFramerate: 8,
              priority: "medium",
            },
          ],
    },
    subscribe: {
      maxVideoTiles: capped ? MAX_FOREIGN_VIDEO_TILES : null,
      videoQuality: capped ? VIDEO_QUALITY_LOW : null,
    },
  }
}

export function resolveSubscriptionPlan(
  publications,
  activeSpeakerId,
  pinnedId,
  maxTiles,
  profile,
) {
  const list = Array.isArray(publications) ? publications : []
  const isStandard = normalizeEgressProfile(profile) === EGRESS_PROFILE_STANDARD

  const essentialParticipantIds = []
  const cap =
    Number.isInteger(maxTiles) && maxTiles > 0
      ? maxTiles
      : MAX_FOREIGN_VIDEO_TILES

  for (const candidate of [pinnedId, activeSpeakerId]) {
    if (typeof candidate !== "string" || !candidate) continue
    if (essentialParticipantIds.includes(candidate)) continue
    if (essentialParticipantIds.length >= cap) break
    essentialParticipantIds.push(candidate)
  }

  let remoteCameraCount = 0
  for (const publication of list) {
    if (!publication.isLocal && publication.source === TRACK_SOURCE_CAMERA) {
      remoteCameraCount += 1
    }
  }
  const capFullGridNonEssential =
    !isStandard && remoteCameraCount > FULL_GRID_LOW_QUALITY_THRESHOLD

  return list.map((publication) => {
    const decision = {
      trackSid: publication.trackSid,
      participantId: publication.participantId,
      source: publication.source,
      essential: true,
      subscribed: true,
      quality: null,
    }

    if (publication.isLocal) return decision

    if (publication.source === TRACK_SOURCE_SCREEN_SHARE) {
      // Standard (foreign) viewers receive the 720p@8fps@700k LOW simulcast
      // layer so slides remain readable while protecting international pipe.
      if (isStandard) {
        decision.quality = VIDEO_QUALITY_LOW
      }
      return decision
    }

    if (publication.source !== TRACK_SOURCE_CAMERA) return decision

    decision.essential = essentialParticipantIds.includes(
      publication.participantId,
    )

    if (isStandard) {
      decision.subscribed = decision.essential
      if (decision.subscribed) decision.quality = VIDEO_QUALITY_LOW
    } else if (capFullGridNonEssential && !decision.essential) {
      decision.quality = VIDEO_QUALITY_LOW
    }

    return decision
  })
}

export function normalizeConnectionQuality(connectionQuality) {
  if (typeof connectionQuality !== "string") return ""
  return connectionQuality.trim().toLowerCase()
}

const isVideoDecision = (decision) =>
  decision !== null &&
  typeof decision === "object" &&
  (decision.source === TRACK_SOURCE_CAMERA ||
    decision.source === TRACK_SOURCE_SCREEN_SHARE)

/**
 * Applies the local connection-quality fallback on top of a subscription plan.
 *
 * POOR drops non-essential video (the plan's `essential` tiles — active
 * speaker, pinned camera and screen share — are kept) and lowers whatever
 * remains to LOW. LOST switches to audio-only. Any other quality (including
 * unknown) returns the base plan untouched, which is also how subscriptions
 * recover automatically once the network improves.
 */
export function resolveEffectiveSubscriptionPlan(connectionQuality, basePlan) {
  const plan = Array.isArray(basePlan) ? basePlan : []
  const quality = normalizeConnectionQuality(connectionQuality)

  if (
    quality !== CONNECTION_QUALITY_POOR &&
    quality !== CONNECTION_QUALITY_LOST
  ) {
    return plan
  }

  const audioOnly = quality === CONNECTION_QUALITY_LOST

  return plan.map((decision) => {
    if (!isVideoDecision(decision)) return decision

    if (audioOnly || !decision.essential) {
      if (!decision.subscribed && !decision.quality) return decision
      return { ...decision, subscribed: false, quality: null }
    }

    // On POOR, keep essential video (active speaker, pinned camera, and screen
    // share) subscribed at LOW (720p@8fps@700k for screen share) so slides stay
    // readable without saturating degraded links or upgrading foreign viewers.
    if (decision.subscribed && decision.quality === VIDEO_QUALITY_LOW) {
      return decision
    }

    return { ...decision, subscribed: true, quality: VIDEO_QUALITY_LOW }
  })
}
