import {
  AudioPresets,
  BackupCodecPolicy,
  VideoPreset,
  VideoPresets,
} from "livekit-client"
import { supportsVp9Encoding } from "./callPolicy"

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
    vp9Supported = supportsVp9Encoding(),
  } = {},
) {
  const effectiveSimulcast = Boolean(simulcast)
  const scalabilityMode = vp9Supported
    ? isScreenSharing || isMobile
      ? "L2T2_KEY"
      : "L3T3_KEY"
    : undefined

  const publishDefaults = {
    audioPreset: { ...AudioPresets.speech, maxBitrate: 20_000 },
    dtx: true,
    red: true,
    videoCodec: vp9Supported ? "vp9" : "vp8",
    backupCodec: vp9Supported ? true : false,
    backupCodecPolicy: BackupCodecPolicy.PREFER_REGRESSION,
    simulcast: effectiveSimulcast,
    ...(scalabilityMode ? { scalabilityMode } : {}),
  }

  if (isMobile || isScreenSharing) {
    publishDefaults.videoSimulcastLayers = [
      VideoPresets.h180,
      VideoPresets.h360,
    ]
  } else if (callPolicy?.publish?.simulcastPresets) {
    publishDefaults.videoSimulcastLayers =
      callPolicy.publish.simulcastPresets
        .map((preset) => VideoPresets[preset])
        .filter(Boolean)
  }

  if (callPolicy?.publish?.videoEncoding) {
    publishDefaults.videoEncoding = callPolicy.publish.videoEncoding
  }

  const screenShareFrameRate = screenShareVideoMode ? 15 : 8
  const screenShareMaxBitrate = screenShareVideoMode ? 1_500_000 : 900_000

  publishDefaults.screenShareEncoding = {
    maxBitrate: screenShareMaxBitrate,
    maxFramerate: screenShareFrameRate,
  }
  // livekit-client v2.18 LocalParticipant.ts:1089-1105 overrides VP9 screen
  // share scalabilityMode to 'L1T3' and forces contentHint='motion'. Screen
  // share explicitly uses 2-layer VP8 simulcast (1080p + 540p) in useScreenShare.
  publishDefaults.screenShareSimulcastLayers = [
    new VideoPreset(
      960,
      540,
      screenShareVideoMode ? 450_000 : 300_000,
      screenShareVideoMode ? 8 : 5,
    ),
  ]

  const cameraPreset =
    isScreenSharing || isMobile
      ? "h360"
      : callPolicy?.publish?.cameraPreset || "h720"
  const cameraResolution =
    VideoPresets[cameraPreset]?.resolution ?? VideoPresets.h720.resolution

  return {
    adaptiveStream: callPolicy?.adaptiveStream ?? true,
    dynacast: callPolicy?.dynacast ?? true,
    videoCaptureDefaults: {
      resolution: cameraResolution,
    },
    screenShareCaptureDefaults: {
      resolution: {
        width: 1920,
        height: 1080,
        frameRate: screenShareFrameRate,
      },
      contentHint: screenShareVideoMode ? "motion" : "detail",
    },
    publishDefaults,
  }
}
