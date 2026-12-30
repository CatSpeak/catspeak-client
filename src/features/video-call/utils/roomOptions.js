import {
  AudioPresets,
  BackupCodecPolicy,
  VideoPreset,
  VideoPresets,
} from "livekit-client"
import {
  LARGE_ROOM_PARTICIPANT_THRESHOLD,
  normalizeCameraCodec,
  resolveScreenShareProfile,
} from "./callPolicy"

export const FAST_RECONNECT_DELAYS_MS = [0, 300, 1000, 2000, 4000, 7000]

export function createFastReconnectPolicy() {
  return {
    nextRetryDelayInMs(context) {
      const retryCount = context?.retryCount ?? 0
      if (
        !Number.isInteger(retryCount) ||
        retryCount < 0 ||
        retryCount >= FAST_RECONNECT_DELAYS_MS.length
      ) {
        return null
      }
      return FAST_RECONNECT_DELAYS_MS[retryCount]
    },
  }
}

/**
 * Maps an egress call policy to LiveKit RoomOptions.
 *
 * Shared by the initial connect (GlobalVideoCallProvider) and the live
 * high-quality / co-publish effects (GlobalCallContent) so both paths apply
 * the same capture, codec, SVC/simulcast and screen-share caps.
 */
export function buildRoomOptions(
  callPolicy,
  {
    simulcast = true,
    isMobile = false,
    isScreenSharing = false,
    screenShareVideoMode = false,
    participantCount = 0,
  } = {},
) {
  const cameraCodec = normalizeCameraCodec(callPolicy?.publish?.videoCodec)
  const backupCodec = cameraCodec === "vp8" ? false : true
  const scalabilityMode =
    cameraCodec === "vp9"
      ? callPolicy?.publish?.scalabilityMode ||
        (isScreenSharing || isMobile ? "L2T2_KEY" : "L3T3_KEY")
      : undefined

  const publishDefaults = {
    audioPreset: { ...AudioPresets.speech, maxBitrate: 20_000 },
    dtx: true,
    red: true,
    videoCodec: cameraCodec,
    backupCodec,
    backupCodecPolicy: BackupCodecPolicy.PREFER_REGRESSION,
    simulcast: Boolean(simulcast),
    ...(scalabilityMode ? { scalabilityMode } : {}),
  }

  const policyLayers = callPolicy?.publish?.simulcastLayers
  if (Array.isArray(policyLayers) && policyLayers.length > 0) {
    publishDefaults.videoSimulcastLayers = policyLayers.map(
      (layer) =>
        new VideoPreset(
          layer.width,
          layer.height,
          layer.maxBitrate,
          layer.maxFramerate,
        ),
    )
  } else if (isMobile || isScreenSharing) {
    publishDefaults.videoSimulcastLayers = [
      VideoPresets.h180,
      VideoPresets.h360,
    ]
  } else if (Array.isArray(callPolicy?.publish?.simulcastPresets)) {
    publishDefaults.videoSimulcastLayers =
      callPolicy.publish.simulcastPresets
        .map((preset) => VideoPresets[preset])
        .filter(Boolean)
  }

  if (callPolicy?.publish?.videoEncoding) {
    publishDefaults.videoEncoding = callPolicy.publish.videoEncoding
  }

  // Prefer the call policy's screen-share profile when it matches the current
  // room mode/participant count; otherwise resolve from the explicit options so
  // both paths share the exact same budgets.
  const policyScreenShare = callPolicy?.publish?.screenShare
  const expectedContentHint = screenShareVideoMode ? "motion" : "detail"
  const expectedLargeRoom =
    Number(participantCount) > LARGE_ROOM_PARTICIPANT_THRESHOLD
  const policyScreenShareMatches =
    Boolean(policyScreenShare?.resolution) &&
    policyScreenShare?.contentHint === expectedContentHint &&
    Boolean(callPolicy?.isLargeRoom) === expectedLargeRoom &&
    Array.isArray(policyScreenShare?.simulcastLayers) &&
    policyScreenShare.simulcastLayers.length > 0

  const resolvedScreenShare = resolveScreenShareProfile({
    screenShareVideoMode,
    participantCount,
  })
  const screenShareProfile = policyScreenShareMatches
    ? {
        resolution: policyScreenShare.resolution,
        contentHint: policyScreenShare.contentHint,
        maxBitrate: policyScreenShare.maxBitrate,
        maxFramerate: policyScreenShare.maxFramerate,
        lowerLayer: policyScreenShare.simulcastLayers[0],
      }
    : resolvedScreenShare

  publishDefaults.screenShareEncoding = {
    maxBitrate: screenShareProfile.maxBitrate,
    maxFramerate: screenShareProfile.maxFramerate,
  }
  // livekit-client v2.18 LocalParticipant.ts:1089-1105 overrides VP9 screen
  // share scalabilityMode to 'L1T3' and forces contentHint='motion'. Screen
  // share explicitly uses 2-layer VP8 simulcast (1080p + 540p) in useScreenShare.
  publishDefaults.screenShareSimulcastLayers = [
    new VideoPreset(
      screenShareProfile.lowerLayer.width,
      screenShareProfile.lowerLayer.height,
      screenShareProfile.lowerLayer.maxBitrate,
      screenShareProfile.lowerLayer.maxFramerate,
    ),
  ]

  const cameraPreset =
    callPolicy?.publish?.cameraPreset ||
    (isScreenSharing || isMobile ? "h360" : "h720")
  const cameraResolution =
    VideoPresets[cameraPreset]?.resolution ?? VideoPresets.h720.resolution

  return {
    adaptiveStream: callPolicy?.adaptiveStream ?? true,
    dynacast: callPolicy?.dynacast ?? true,
    reconnectPolicy: createFastReconnectPolicy(),
    videoCaptureDefaults: {
      resolution: cameraResolution,
    },
    screenShareCaptureDefaults: {
      resolution: screenShareProfile.resolution,
      contentHint: screenShareProfile.contentHint,
    },
    publishDefaults,
  }
}
