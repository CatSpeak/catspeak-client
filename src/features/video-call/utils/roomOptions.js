import { AudioPresets, VideoPreset, VideoPresets } from "livekit-client"

const AUDIO_PRESET_MAP = {
  speech: AudioPresets.speech,
  telephone: AudioPresets.telephone,
  music: AudioPresets.music,
}

/**
 * Maps an egress call policy to LiveKit RoomOptions.
 *
 * Shared by the initial connect (GlobalVideoCallProvider), live high-quality
 * updates (GlobalCallContent), and in-chat calls (InChatCallModal) so every
 * path applies identical audio, camera SVC/simulcast, and screen-share caps.
 */
export function buildRoomOptions(
  callPolicy,
  { simulcast = true, isMobile = false } = {},
) {
  const publish = callPolicy?.publish ?? {}
  const useDesktopSvc = !isMobile && simulcast

  const publishDefaults = {
    simulcast,
    dtx: publish.dtx ?? true,
    red: publish.red ?? !callPolicy?.isForeign,
    audioPreset: AUDIO_PRESET_MAP[publish.audioPreset] ?? AudioPresets.speech,
  }

  if (useDesktopSvc) {
    publishDefaults.videoCodec = "vp9"
    publishDefaults.scalabilityMode = "L3T3_KEY"
    publishDefaults.backupCodec = true
    if (publish.vp9VideoEncoding) {
      publishDefaults.videoEncoding = publish.vp9VideoEncoding
    } else if (publish.videoEncoding) {
      publishDefaults.videoEncoding = publish.videoEncoding
    }
  } else {
    publishDefaults.videoCodec = "vp8"
    if (publish.videoEncoding) {
      publishDefaults.videoEncoding = publish.videoEncoding
    }
  }

  if (publish.simulcastPresets) {
    publishDefaults.videoSimulcastLayers = publish.simulcastPresets.map(
      (preset) => VideoPresets[preset],
    )
  }

  if (publish.screenShareEncoding) {
    publishDefaults.screenShareEncoding = publish.screenShareEncoding
  }

  if (
    Array.isArray(publish.screenShareSimulcastPresets) &&
    publish.screenShareSimulcastPresets.length > 0
  ) {
    publishDefaults.screenShareSimulcastLayers =
      publish.screenShareSimulcastPresets.map((layer) =>
        typeof layer === "string"
          ? VideoPresets[layer]
          : new VideoPreset(
              layer.width,
              layer.height,
              layer.maxBitrate,
              layer.maxFramerate,
              layer.priority,
            ),
      )
  } else {
    publishDefaults.screenShareSimulcastLayers = []
  }

  return {
    adaptiveStream: callPolicy.adaptiveStream,
    dynacast: callPolicy.dynacast,
    videoCaptureDefaults: {
      resolution: VideoPresets[publish.cameraPreset].resolution,
    },
    publishDefaults,
  }
}
