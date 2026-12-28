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

/**
 * Checks whether VP9 video encoding is advertised by RTCRtpSender.getCapabilities.
 * Defaults to `true` when capability probing is unavailable so modern browsers
 * select VP9 SVC unless explicitly unsupported.
 */
export function supportsVp9Encoding(senderApi = globalThis.RTCRtpSender) {
  try {
    const getCaps = senderApi?.getCapabilities
    if (typeof getCaps !== "function") return true
    const caps = getCaps.call(senderApi, "video")
    if (!Array.isArray(caps?.codecs)) return true
    return caps.codecs.some(
      (codec) =>
        typeof codec?.mimeType === "string" &&
        codec.mimeType.toLowerCase() === "video/vp9",
    )
  } catch {
    return true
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
    vp9Supported = true,
    screenShareVideoMode = false,
  } = {},
) {
  const profile = normalizeEgressProfile(egressProfile)
  const isStandard = profile === EGRESS_PROFILE_STANDARD
  const hq = Boolean(highQuality)
  const vp9 = Boolean(vp9Supported)

  let cameraPreset = "h720"
  let simulcastPresets = ["h180", "h360", "h720"]
  let videoEncoding
  let scalabilityMode = vp9 ? "L3T3_KEY" : undefined

  if (isScreenSharing) {
    // Universal co-publish budget when sharing screen: 360p, max 2 layers.
    cameraPreset = "h360"
    simulcastPresets = ["h180", "h360"]
    videoEncoding = { maxBitrate: 280_000, maxFramerate: 15 }
    scalabilityMode = vp9 ? "L2T2_KEY" : undefined
  } else if (isMobile) {
    cameraPreset = "h360"
    simulcastPresets = ["h180", "h360"]
    videoEncoding = { maxBitrate: 350_000, maxFramerate: 20 }
    scalabilityMode = vp9 ? "L2T2_KEY" : undefined
  } else {
    // Both standard and full publish up to 720p when not screen-sharing.
    const maxBitrate = hq
      ? 1_700_000
      : isStandard
        ? 700_000
        : 1_200_000
    videoEncoding = { maxBitrate, maxFramerate: hq ? 30 : 24 }
  }

  const screenShareFrameRate = screenShareVideoMode ? 15 : 8
  const screenShareMaxBitrate = screenShareVideoMode ? 1_500_000 : 900_000
  const screenShareContentHint = screenShareVideoMode ? "motion" : "detail"
  const screenShareEncoding = {
    maxBitrate: screenShareMaxBitrate,
    maxFramerate: screenShareFrameRate,
  }
  const screenShareLowerLayer = {
    width: 960,
    height: 540,
    maxBitrate: screenShareVideoMode ? 450_000 : 300_000,
    maxFramerate: screenShareVideoMode ? 8 : 5,
  }

  return {
    egressProfile: profile,
    isForeign: isStandard,
    highQuality: hq,
    isScreenSharing: Boolean(isScreenSharing),
    isMobile: Boolean(isMobile),
    vp9Supported: vp9,
    adaptiveStream: true,
    dynacast: true,
    publish: {
      videoCodec: vp9 ? "vp9" : "vp8",
      scalabilityMode,
      cameraPreset,
      simulcastPresets,
      videoEncoding,
      screenShareEncoding,
      screenShareSimulcastLayers: [screenShareLowerLayer],
      screenShare: {
        videoCodec: "vp8",
        scalabilityMode: undefined,
        resolution: {
          width: 1920,
          height: 1080,
          frameRate: screenShareFrameRate,
        },
        maxBitrate: screenShareMaxBitrate,
        maxFramerate: screenShareFrameRate,
        contentHint: screenShareContentHint,
        simulcastLayers: [screenShareLowerLayer],
      },
    },
    subscribe: {
      maxVideoTiles: isStandard ? MAX_FOREIGN_VIDEO_TILES : null,
      videoQuality: isStandard ? VIDEO_QUALITY_LOW : null,
    },
  }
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

  const cap =
    Number.isInteger(maxTiles) && maxTiles > 0
      ? maxTiles
      : MAX_FOREIGN_VIDEO_TILES

  const remoteCameras = list.filter(
    (pub) => pub && !pub.isLocal && pub.source === TRACK_SOURCE_CAMERA,
  )
  const remoteCameraIds = new Set(
    remoteCameras.map((pub) => pub.participantId).filter(Boolean),
  )

  const screenShareActive =
    typeof options?.hasActiveScreenShare === "boolean"
      ? options.hasActiveScreenShare
      : list.some(
          (pub) =>
            pub && !pub.isLocal && pub.source === TRACK_SOURCE_SCREEN_SHARE,
        )

  // Priority: pinnedId > primaryParticipantId > activeSpeakerId > first camera
  const candidates = [
    pinnedId,
    options?.primaryParticipantId,
    activeSpeakerId,
  ]

  const essentialParticipantIds = []
  for (const candidate of candidates) {
    if (typeof candidate !== "string" || !candidate) continue
    if (!remoteCameraIds.has(candidate)) continue
    if (essentialParticipantIds.includes(candidate)) continue
    if (essentialParticipantIds.length >= cap) break
    essentialParticipantIds.push(candidate)
  }

  if (essentialParticipantIds.length === 0 && remoteCameras.length > 0 && cap > 0) {
    const firstId = remoteCameras[0].participantId
    if (typeof firstId === "string" && firstId) {
      essentialParticipantIds.push(firstId)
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
      // Keep screen share sharp across profiles so text/slides stay readable.
      return decision
    }

    if (publication.source !== TRACK_SOURCE_CAMERA) return decision

    decision.essential = essentialParticipantIds.includes(
      publication.participantId,
    )

    if (isStandard) {
      decision.subscribed = decision.essential
      if (decision.subscribed) {
        // When no screen share is active, let the primary tile adapt freely
        // (undefined -> AdaptiveStream selects MEDIUM/HIGH up to tile size).
        decision.quality =
          !screenShareActive &&
          publication.participantId === primaryParticipantId
            ? undefined
            : VIDEO_QUALITY_LOW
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
