import React, { useMemo } from "react"
import Modal from "@/shared/components/ui/Modal"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"
import { useRecordingStreamUrl } from "../hooks/useRecordingStreamUrl"

/**
 * RecordingPlayer — modal video player for call recordings.
 *
 * Resolves `/api/livekit/recordings/{id}/stream` paths via `stream-url`
 * presigned URLs (falling back to `useAuthenticatedMediaUrl` for legacy URLs),
 * and validates URLs via `getSafeMediaUrl`.
 */
const RecordingPlayer = ({ open, onClose, recording, t }) => {
  const fileUrl = recording?.fileUrl
  const meetingId = recording?.meetingId
  const recordingId = recording?.recordingId

  const safeVideoUrl = useMemo(() => getSafeMediaUrl(fileUrl), [fileUrl])
  const {
    url: resolvedVideoUrl,
    isLoading: isMediaLoading,
    error: mediaAuthError,
  } = useRecordingStreamUrl(fileUrl, { enabled: Boolean(open) })

  if (!recording) return null

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t?.recordings?.player?.title || "Recording"}
      className="md:max-w-3xl"
      bodyClassName="px-4 sm:px-6 pb-4 sm:pb-6 flex flex-col gap-2"
    >
      <div className="relative w-full bg-black rounded-xl overflow-hidden flex items-center justify-center min-h-[300px] max-h-[65vh]">
        {!safeVideoUrl ? (
          <div className="flex h-64 items-center justify-center text-gray-400">
            <p>
              {t?.recordings?.player?.videoNotAvailable ||
                "Video file is not available."}
            </p>
          </div>
        ) : isMediaLoading ? (
          <div
            role="status"
            className="flex h-64 flex-col items-center justify-center gap-3 text-gray-300"
          >
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/80 border-t-transparent" />
            <p className="text-sm">
              {t?.recordings?.player?.loadingVideo || "Loading video..."}
            </p>
          </div>
        ) : mediaAuthError || !resolvedVideoUrl ? (
          <div
            role="alert"
            className="flex h-64 items-center justify-center text-gray-300"
          >
            <p>
              {t?.recordings?.player?.videoLoadError ||
                "Unable to load recording video."}
            </p>
          </div>
        ) : (
          <video
            src={resolvedVideoUrl}
            controls
            autoPlay
            playsInline
            className="w-full max-h-[65vh] object-contain"
            controlsList="nodownload"
          >
            {t?.recordings?.player?.browserNotSupported ||
              "Your browser does not support the video tag."}
          </video>
        )}
      </div>

      {/* Footer info */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 shrink-0">
        <span className="text-xs text-[#606060]">
          {meetingId ||
            t?.recordings?.player?.meetingIdFallback?.replace(
              "{{id}}",
              recordingId,
            ) ||
            `Recording #${recordingId}`}
        </span>
        <span className="text-xs text-[#606060]">
          {t?.recordings?.player?.urlExpiry || "URL expires in 60 min"}
        </span>
      </div>
    </Modal>
  )
}

export default RecordingPlayer
