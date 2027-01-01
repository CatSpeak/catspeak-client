import { resolveRoomSizeTierCaps } from "./layoutConfig.js"

export const EGRESS_PROFILE_STANDARD = "standard"
export const EGRESS_PROFILE_FULL = "full"

export const MAX_FOREIGN_VIDEO_TILES = 2

export const TRACK_SOURCE_CAMERA = "camera"
export const TRACK_SOURCE_SCREEN_SHARE = "screen_share"
export const VIDEO_QUALITY_LOW = "low"
export const VIDEO_QUALITY_MEDIUM = "medium"
export const VIDEO_QUALITY_HIGH = "high"

export const CONNECTION_QUALITY_POOR = "poor"
export const CONNECTION_QUALITY_LOST = "lost"

export const LARGE_ROOM_PARTICIPANT_THRESHOLD = 25

export const CAMERA_CODEC_H264 = "h264"
export const CAMERA_CODEC_VP8 = "vp8"
export const CAMERA_CODEC_VP9 = "vp9"

export const DEFAULT_MEDIA_FLAGS = Object.freeze({
  cameraCodec: "h264",
  subscriberAllowPause: true,
  layoutAutoDefault: true,
  adaptiveEffectsCaps: true,
  lowPowerSuggestionEnabled: true,
})

export function normalizeEgressProfile(egressProfile) {
  if (typeof egressProfile !== "string") return EGRESS_PROFILE_FULL
  return egressProfile.trim().toLowerCase() === EGRESS_PROFILE_STANDARD
    ? EGRESS_PROFILE_STANDARD
    : EGRESS_PROFILE_FULL
}

const decodeBase64UrlToUtf8 = (segment) => {
  if (typeof segment !== "string" || !segment) return null
  let base64 = segment.replace(/-/g, "+").replace(/_/g, "/")
  const remainder = base64.length % 4
  if (remainder === 1) return null
  if (remainder > 0) {
    base64 += "=".repeat(4 - remainder)
  }

  if (typeof atob === "function") {
    const binary = atob(base64)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i)
    }
    if (typeof TextDecoder !== "undefined") {
      return new TextDecoder().decode(bytes)
    }
    return binary
  }

  if (typeof globalThis !== "undefined" && typeof globalThis.Buffer !== "undefined") {
    return globalThis.Buffer.from(base64, "base64").toString("utf8")
  }

  return null
}

/**
 * Safely parses a LiveKit JWT payload and extracts `metadata.egressProfile`
 * ("standard" | "full", case-insensitive). Returns null on any malformed
 * token, missing metadata, or unrecognized profile.
 */
export function extractEgressProfileFromJwt(token) {
  if (typeof token !== "string" || !token) return null
  const parts = token.split(".")
  if (parts.length !== 3 || !parts[1]) return null

  try {
    const jsonText = decodeBase64UrlToUtf8(parts[1])
    if (!jsonText) return null
    const payload = JSON.parse(jsonText)
    let metadata = payload?.metadata
    if (typeof metadata === "string") {
      metadata = JSON.parse(metadata)
    }
    if (!metadata || typeof metadata !== "object") return null

    const rawProfile = metadata.egressProfile ?? metadata.egress_profile
    if (typeof rawProfile !== "string") return null

    const normalized = rawProfile.trim().toLowerCase()
    if (
      normalized === EGRESS_PROFILE_STANDARD ||
      normalized === EGRESS_PROFILE_FULL
    ) {
      return normalized
    }
    return null
  } catch {
    return null
  }
}

export function normalizeCameraCodec(codec) {
  if (typeof codec !== "string") return CAMERA_CODEC_H264
  const normalized = codec.trim().toLowerCase()
  if (
    normalized === CAMERA_CODEC_H264 ||
    normalized === CAMERA_CODEC_VP8 ||
    normalized === CAMERA_CODEC_VP9
  ) {
    return normalized
  }
  return CAMERA_CODEC_H264
}

const normalizeMediaFlagBoolean = (value) =>
  typeof value === "boolean" ? value : true

export function normalizeMediaFlags(raw) {
  const source = raw && typeof raw === "object" ? raw : {}
  return {
    cameraCodec: normalizeCameraCodec(
      source.cameraCodec ?? source.camera_codec,
    ),
    subscriberAllowPause: normalizeMediaFlagBoolean(
      source.subscriberAllowPause ?? source.subscriber_allow_pause,
    ),
    layoutAutoDefault: normalizeMediaFlagBoolean(
      source.layoutAutoDefault ?? source.layout_auto_default,
    ),
    adaptiveEffectsCaps: normalizeMediaFlagBoolean(
      source.adaptiveEffectsCaps ?? source.adaptive_effects_caps,
    ),
    lowPowerSuggestionEnabled: normalizeMediaFlagBoolean(
      source.lowPowerSuggestionEnabled ?? source.low_power_suggestion_enabled,
    ),
  }
}

/**
 * Resolves the 2-layer VP8 screen-share budgets (1080p primary + 540p lower).
 * Slides use contentHint "detail" at a lower frame rate; video mode uses
 * contentHint "motion" with a higher frame rate and bitrate budget. Large
 * rooms (> 25 participants) tighten the top layer while keeping the 540p
 * fallback identical so weak viewers still receive a readable stream.
 */
export function resolveScreenShareProfile({
  screenShareVideoMode = false,
  participantCount = 0,
} = {}) {
  const isLargeRoom =
    Number(participantCount) > LARGE_ROOM_PARTICIPANT_THRESHOLD
  const contentHint = screenShareVideoMode ? "motion" : "detail"

  let frameRate
  let maxBitrate
  let lowerMaxBitrate
  let lowerMaxFramerate

  if (isLargeRoom) {
    if (screenShareVideoMode) {
      frameRate = 15
      maxBitrate = 1_600_000
      lowerMaxBitrate = 500_000
      lowerMaxFramerate = 8
    } else {
      frameRate = 8
      maxBitrate = 1_100_000
      lowerMaxBitrate = 350_000
      lowerMaxFramerate = 5
    }
  } else if (screenShareVideoMode) {
    frameRate = 20
    maxBitrate = 2_200_000
    lowerMaxBitrate = 500_000
    lowerMaxFramerate = 8
  } else {
    frameRate = 10
    maxBitrate = 1_500_000
    lowerMaxBitrate = 350_000
    lowerMaxFramerate = 5
  }

  return {
    videoCodec: CAMERA_CODEC_VP8,
    backupCodec: false,
    isLargeRoom,
    contentHint,
    resolution: { width: 1920, height: 1080, frameRate },
    maxBitrate,
    maxFramerate: frameRate,
    encoding: { maxBitrate, maxFramerate: frameRate },
    lowerLayer: {
      width: 960,
      height: 540,
      maxBitrate: lowerMaxBitrate,
      maxFramerate: lowerMaxFramerate,
    },
  }
}

// The server's egressProfile is authoritative: the client does not classify
// countries itself. `country` stays informational only (token metadata/UI).
export function resolveCallPolicy(
  egressProfile,
  highQuality = false,
  {
    isScreenSharing = false,
    isMobile = false,
    screenShareVideoMode = false,
    participantCount = 0,
    isPresenter = false,
    mediaFlags = null,
    isLowPower = false,
  } = {},
) {
  const profile = normalizeEgressProfile(egressProfile)
  const isStandard = profile === EGRESS_PROFILE_STANDARD
  const hq = Boolean(highQuality)
  const flags = normalizeMediaFlags(mediaFlags)
  const videoCodec = flags.cameraCodec
  const backupCodec = videoCodec !== CAMERA_CODEC_VP8
  const isLargeRoom =
    Number(participantCount) > LARGE_ROOM_PARTICIPANT_THRESHOLD
  const isCappedNonPresenter =
    isLargeRoom && !isPresenter && !isScreenSharing
  const scalabilityMode =
    videoCodec === CAMERA_CODEC_VP9
      ? isScreenSharing || isMobile || isCappedNonPresenter || isLowPower
        ? "L2T2_KEY"
        : "L3T3_KEY"
      : undefined

  const layer = (rid, width, height, maxBitrate, maxFramerate) => ({
    rid,
    width,
    height,
    maxBitrate,
    maxFramerate,
  })

  let cameraPreset
  let simulcastPresets
  let simulcastLayers
  let videoEncoding

  if (isScreenSharing || isLowPower) {
    // Universal co-publish budget when sharing screen or in low-power mode:
    // 360p @ 15fps cap, max 2 layers.
    cameraPreset = "h360"
    simulcastPresets = ["h180", "h360"]
    simulcastLayers = [
      layer("q", 320, 180, 120_000, 12),
      layer("h", 640, 360, 350_000, 15),
    ]
    videoEncoding = { maxBitrate: 350_000, maxFramerate: 15 }
  } else if (isMobile) {
    cameraPreset = "h360"
    simulcastPresets = ["h180", "h360"]
    simulcastLayers = [
      layer("q", 320, 180, 140_000, 15),
      layer("h", 640, 360, 450_000, 20),
    ]
    videoEncoding = { maxBitrate: 450_000, maxFramerate: 20 }
  } else if (isCappedNonPresenter) {
    // Large-room non-presenters publish at most 360p.
    const topBitrate = isStandard ? 400_000 : 450_000
    cameraPreset = "h360"
    simulcastPresets = ["h180", "h360"]
    simulcastLayers = [
      layer("q", 320, 180, 150_000, 15),
      layer("h", 640, 360, topBitrate, 20),
    ]
    videoEncoding = { maxBitrate: topBitrate, maxFramerate: 20 }
  } else {
    // Both standard and full publish up to 720p when not screen-sharing.
    cameraPreset = "h720"
    simulcastPresets = ["h180", "h360", "h720"]
    if (hq) {
      simulcastLayers = [
        layer("q", 320, 180, 160_000, 20),
        layer("h", 640, 360, 450_000, 20),
        layer("f", 1280, 720, 1_800_000, 30),
      ]
      videoEncoding = { maxBitrate: 1_800_000, maxFramerate: 30 }
    } else if (isStandard) {
      simulcastLayers = [
        layer("q", 320, 180, 150_000, 15),
        layer("h", 640, 360, 400_000, 20),
        layer("f", 1280, 720, 850_000, 24),
      ]
      videoEncoding = { maxBitrate: 850_000, maxFramerate: 24 }
    } else {
      simulcastLayers = [
        layer("q", 320, 180, 150_000, 15),
        layer("h", 640, 360, 450_000, 20),
        layer("f", 1280, 720, 1_350_000, 24),
      ]
      videoEncoding = { maxBitrate: 1_350_000, maxFramerate: 24 }
    }
  }

  const screenShareProfile = resolveScreenShareProfile({
    screenShareVideoMode,
    participantCount,
  })

  return {
    egressProfile: profile,
    isForeign: isStandard,
    highQuality: hq,
    isScreenSharing: Boolean(isScreenSharing),
    isMobile: Boolean(isMobile),
    isLowPower: Boolean(isLowPower),
    isLargeRoom,
    isPresenter: Boolean(isPresenter),
    mediaFlags: flags,
    adaptiveStream: true,
    dynacast: true,
    publish: {
      videoCodec,
      backupCodec,
      backupCodecPolicy: "prefer_regression",
      scalabilityMode,
      cameraPreset,
      simulcastPresets,
      simulcastLayers,
      videoEncoding,
      screenShareEncoding: screenShareProfile.encoding,
      screenShareSimulcastLayers: [screenShareProfile.lowerLayer],
      screenShare: {
        videoCodec: screenShareProfile.videoCodec,
        scalabilityMode: undefined,
        backupCodec: screenShareProfile.backupCodec,
        resolution: screenShareProfile.resolution,
        maxBitrate: screenShareProfile.maxBitrate,
        maxFramerate: screenShareProfile.maxFramerate,
        contentHint: screenShareProfile.contentHint,
        simulcastLayers: [screenShareProfile.lowerLayer],
      },
    },
    subscribe: {
      maxVideoTiles: isStandard ? MAX_FOREIGN_VIDEO_TILES : null,
      videoQuality: isStandard ? VIDEO_QUALITY_LOW : null,
    },
  }
}

export function resolveRoomSizeTierCameraCap(participantCount, profile) {
  return resolveRoomSizeTierCaps(
    participantCount,
    normalizeEgressProfile(profile),
  )
}

const toParticipantIdList = (ids) => {
  if (!ids) return []
  const iterable = ids instanceof Set || Array.isArray(ids) ? ids : []
  const result = []
  for (const id of iterable) {
    if (typeof id === "string" && id && !result.includes(id)) {
      result.push(id)
    }
  }
  return result
}

export function resolveSubscriptionPlan(
  publications,
  activeSpeakerId,
  pinnedId,
  maxTiles,
  profile,
  options = {},
) {
  const list = Array.isArray(publications) ? publications : []
  const isStandard = normalizeEgressProfile(profile) === EGRESS_PROFILE_STANDARD

  const hasVisibleIds = options?.visibleParticipantIds != null
  const visibleIds = hasVisibleIds
    ? toParticipantIdList(options.visibleParticipantIds)
    : null
  const visibleIdSet = visibleIds ? new Set(visibleIds) : null

  const spotlightParticipantId =
    typeof options?.spotlightParticipantId === "string" &&
    options.spotlightParticipantId
      ? options.spotlightParticipantId
      : null
  const hostParticipantId =
    typeof options?.hostParticipantId === "string" && options.hostParticipantId
      ? options.hostParticipantId
      : null
  const presenterParticipantId =
    typeof options?.presenterParticipantId === "string" &&
    options.presenterParticipantId
      ? options.presenterParticipantId
      : null
  const raisedHandIds = toParticipantIdList(options?.raisedHandIds)
  const heldSpeakerIds = toParticipantIdList(options?.heldSpeakerIds)

  const hasRoomCount =
    typeof options?.roomParticipantCount === "number" &&
    Number.isFinite(options.roomParticipantCount) &&
    options.roomParticipantCount > 0
  const isStripCollapsed = options?.isStripCollapsed === true
  const isDataSaver = options?.isDataSaver === true
  const isLowPower = options?.isLowPower === true
  const isInAppPiP = options?.isInAppPiP === true

  const hasGatingOption =
    hasVisibleIds ||
    spotlightParticipantId !== null ||
    isStripCollapsed ||
    hasRoomCount ||
    hostParticipantId !== null ||
    presenterParticipantId !== null ||
    options?.raisedHandIds != null ||
    isDataSaver ||
    isLowPower ||
    isInAppPiP ||
    options?.heldSpeakerIds != null

  const remoteCameras = list.filter(
    (pub) => pub && !pub.isLocal && pub.source === TRACK_SOURCE_CAMERA,
  )
  const eligibleCameras = visibleIdSet
    ? remoteCameras.filter((pub) => visibleIdSet.has(pub.participantId))
    : remoteCameras
  const eligibleCameraIds = new Set(
    eligibleCameras.map((pub) => pub.participantId).filter(Boolean),
  )

  const screenShareActive =
    typeof options?.hasActiveScreenShare === "boolean"
      ? options.hasActiveScreenShare
      : list.some(
          (pub) =>
            pub && !pub.isLocal && pub.source === TRACK_SOURCE_SCREEN_SHARE,
        )

  const positiveMaxTiles =
    Number.isInteger(maxTiles) && maxTiles > 0 ? maxTiles : null

  let cap
  if (hasRoomCount) {
    const tierCap = resolveRoomSizeTierCameraCap(
      options.roomParticipantCount,
      profile,
    )
    cap =
      positiveMaxTiles !== null ? Math.min(tierCap, positiveMaxTiles) : tierCap
  } else if (hasGatingOption) {
    if (positiveMaxTiles !== null) {
      cap = positiveMaxTiles
    } else if (isStandard) {
      cap = MAX_FOREIGN_VIDEO_TILES
    } else {
      cap = eligibleCameras.length
    }
  } else {
    cap = positiveMaxTiles !== null ? positiveMaxTiles : MAX_FOREIGN_VIDEO_TILES
  }

  if (isDataSaver || isStripCollapsed) {
    cap = 0
  } else if (isInAppPiP || isLowPower) {
    cap = screenShareActive ? 0 : Math.min(cap, 1)
  }

  const essentialParticipantIds = []
  const tryAddEssential = (candidate) => {
    if (essentialParticipantIds.length >= cap) return
    if (typeof candidate !== "string" || !candidate) return
    if (!eligibleCameraIds.has(candidate)) return
    if (essentialParticipantIds.includes(candidate)) return
    essentialParticipantIds.push(candidate)
  }

  if (hasGatingOption) {
    // 1. pinnedId, spotlightParticipantId
    tryAddEssential(pinnedId)
    tryAddEssential(spotlightParticipantId)
    // 2. primaryParticipantId, presenterParticipantId, hostParticipantId
    tryAddEssential(options?.primaryParticipantId)
    tryAddEssential(presenterParticipantId)
    tryAddEssential(hostParticipantId)
    // 3. raisedHandIds, activeSpeakerId, heldSpeakerIds
    for (const id of raisedHandIds) tryAddEssential(id)
    tryAddEssential(activeSpeakerId)
    for (const id of heldSpeakerIds) tryAddEssential(id)
    // 4. Remaining eligible cameras in visibleParticipantIds order, else remoteCameras order
    const fallbackOrder =
      visibleIds ?? remoteCameras.map((pub) => pub.participantId)
    for (const id of fallbackOrder) tryAddEssential(id)
  } else {
    // Legacy priority: pinnedId > primaryParticipantId > activeSpeakerId > first camera
    for (const candidate of [
      pinnedId,
      options?.primaryParticipantId,
      activeSpeakerId,
    ]) {
      tryAddEssential(candidate)
    }
    if (
      essentialParticipantIds.length === 0 &&
      remoteCameras.length > 0 &&
      cap > 0
    ) {
      tryAddEssential(remoteCameras[0].participantId)
    }
  }

  const primaryParticipantId = essentialParticipantIds[0] ?? null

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
      // Pin the 2-layer VP8 screen share (1080p primary + 540p lower) to HIGH
      // so adaptiveStream CSS-px clamping on HiDPI / scaled displays cannot
      // drag it down to 540p. On healthy links the SFU serves the crisp 1080p
      // layer; POOR falls back to LOW (540p).
      decision.quality = VIDEO_QUALITY_HIGH
      return decision
    }

    if (publication.source !== TRACK_SOURCE_CAMERA) return decision

    decision.essential = essentialParticipantIds.includes(
      publication.participantId,
    )

    if (hasGatingOption || isStandard) {
      decision.subscribed = decision.essential
      if (decision.subscribed) {
        if (isLowPower) {
          // ADR-0026: low-power subscribers cap remote gallery cameras at LOW.
          decision.quality = VIDEO_QUALITY_LOW
        } else if (isStandard) {
          // When no screen share is active, let the primary tile adapt freely
          // (undefined -> AdaptiveStream selects MEDIUM/HIGH up to tile size).
          decision.quality =
            !screenShareActive &&
            publication.participantId === primaryParticipantId
              ? undefined
              : VIDEO_QUALITY_LOW
        }
      }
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
 * POOR:
 * - When a screen share is active: pauses PiP/camera subscriptions
 *   (`subscribed: false`) and requests LOW (`VideoQuality.LOW = 0`) on the
 *   2-layer VP8 screen share (1080p + 540p) so the SFU serves 540p to the
 *   weak viewer while strong viewers keep 1080p.
 * - When no screen share is active: drops non-essential cameras and lowers
 *   essential cameras to LOW.
 * LOST switches all remote video to audio-only.
 */
export function resolveEffectiveSubscriptionPlan(
  connectionQuality,
  basePlan,
) {
  const plan = Array.isArray(basePlan) ? basePlan : []
  const quality = normalizeConnectionQuality(connectionQuality)

  if (
    quality !== CONNECTION_QUALITY_POOR &&
    quality !== CONNECTION_QUALITY_LOST
  ) {
    return plan
  }

  const audioOnly = quality === CONNECTION_QUALITY_LOST
  const hasScreenShare = plan.some(
    (decision) =>
      decision?.source === TRACK_SOURCE_SCREEN_SHARE &&
      decision?.subscribed !== false,
  )

  return plan.map((decision) => {
    if (!isVideoDecision(decision) || decision.isLocal) return decision

    if (audioOnly) {
      if (!decision.subscribed && decision.quality === null) return decision
      return { ...decision, subscribed: false, quality: null }
    }

    if (hasScreenShare) {
      if (decision.source === TRACK_SOURCE_SCREEN_SHARE) {
        if (decision.subscribed && decision.quality === VIDEO_QUALITY_LOW) {
          return decision
        }
        return { ...decision, subscribed: true, quality: VIDEO_QUALITY_LOW }
      }

      // Pause PiP / camera subscriptions while screen share is active on POOR.
      if (!decision.subscribed && decision.quality === null) return decision
      return { ...decision, subscribed: false, quality: null }
    }

    if (!decision.essential) {
      if (!decision.subscribed && decision.quality === null) return decision
      return { ...decision, subscribed: false, quality: null }
    }

    if (decision.subscribed && decision.quality === VIDEO_QUALITY_LOW) {
      return decision
    }

    return { ...decision, subscribed: true, quality: VIDEO_QUALITY_LOW }
  })
}
