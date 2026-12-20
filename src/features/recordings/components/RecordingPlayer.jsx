import React, { useEffect, useMemo, useRef, useState } from "react"
import { Download } from "lucide-react"
import toast from "react-hot-toast"
import Modal from "@/shared/components/ui/Modal"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"
import { useLazyGetRecordingDownloadUrlQuery } from "@/store/api/recordingsApi"
import { useRecordingStreamUrl } from "../hooks/useRecordingStreamUrl"
import { triggerNativePresignedDownload } from "../utils/nativeDownload"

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
    expiresAt,
    retry,
  } = useRecordingStreamUrl(fileUrl, { enabled: Boolean(open) })

  const [triggerDownloadUrl] = useLazyGetRecordingDownloadUrlQuery()
  const [isDownloading, setIsDownloading] = useState(false)
  const [showVideoError, setShowVideoError] = useState(false)
  const hasAutoRefreshedRef = useRef(false)

  // Reset bounded auto-refresh state whenever the modal opens or the target changes.
  useEffect(() => {
    hasAutoRefreshedRef.current = false
    setShowVideoError(false)
  }, [open, recordingId])

  // A freshly resolved stream URL clears any previous playback error.
  useEffect(() => {
    if (resolvedVideoUrl) setShowVideoError(false)
  }, [resolvedVideoUrl])

  const urlExpiresText = useMemo(() => {
    if (!expiresAt) return null
    const expiresMs = new Date(expiresAt).getTime()
    if (Number.isNaN(expiresMs)) return null
    const minutes = Math.max(1, Math.ceil((expiresMs - Date.now()) / 60000))
    return (
      t?.recordings?.player?.urlExpiresInMinutes ||
      "URL expires in {{minutes}} min"
    ).replace("{{minutes}}", String(minutes))
  }, [expiresAt, t])

  const handleVideoError = () => {
    if (!hasAutoRefreshedRef.current) {
      hasAutoRefreshedRef.current = true
      retry()
      return
    }
    setShowVideoError(true)
  }

  const handleManualRetry = () => {
    hasAutoRefreshedRef.current = true
    setShowVideoError(false)
    retry()
  }

  const handleDownload = async () => {
    if (!recordingId || isDownloading) return
    const dateStr = recording?.createdAt
      ? new Date(recording.createdAt).toISOString().slice(0, 10)
      : "recording"
    const fallbackName = `recording-${meetingId || recordingId}-${dateStr}.mp4`

    setIsDownloading(true)
    try {
      const data = await triggerDownloadUrl(recordingId).unwrap()
      const ok = triggerNativePresignedDownload(
        data?.url,
        data?.fileName || fallbackName,
      )
      if (!ok) throw new Error("Invalid or missing download URL")
    } catch (err) {
      console.error("[Recording] Download failed:", err?.message || err)
      toast.error(
        t?.recordings?.actions?.downloadFailed ||
          "Failed to download recording.",
      )
    } finally {
      setIsDownloading(false)
    }
  }

  if (!recording) return null

  const hasError =
    Boolean(mediaAuthError) || !resolvedVideoUrl || showVideoError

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
        ) : hasError ? (
          <div
            role="alert"
            className="flex h-64 flex-col items-center justify-center gap-3 px-4 text-center text-gray-300"
          >
            <p>
              {t?.recordings?.player?.videoLoadError ||
                "Unable to load recording video."}
            </p>
            <PillButton
              onClick={handleManualRetry}
              variant="secondary"
              className="w-auto"
            >
              {t?.recordings?.player?.retry || "Retry"}
            </PillButton>
          </div>
        ) : (
          <video
            key={resolvedVideoUrl}
            src={resolvedVideoUrl}
            controls
            autoPlay
            playsInline
            preload="metadata"
            className="w-full max-h-[65vh] object-contain"
            onError={handleVideoError}
          >
            {t?.recordings?.player?.browserNotSupported ||
              "Your browser does not support the video tag."}
          </video>
        )}
      </div>

      {/* Footer info */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 shrink-0">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-xs text-[#606060] truncate">
            {meetingId ||
              t?.recordings?.player?.meetingIdFallback?.replace(
                "{{id}}",
                recordingId,
              ) ||
              `Recording #${recordingId}`}
          </span>
          {urlExpiresText && (
            <span className="text-xs text-[#606060]">{urlExpiresText}</span>
          )}
        </div>
        {recording?.fileUrl && (
          <PillButton
            onClick={handleDownload}
            loading={isDownloading}
            loadingText={
              t?.recordings?.actions?.downloadPreparing ||
              "Preparing download…"
            }
            startIcon={<Download />}
            variant="secondary"
            className="w-auto"
          >
            {t?.recordings?.player?.download ||
              t?.recordings?.actions?.download ||
              "Download"}
          </PillButton>
        )}
      </div>
    </Modal>
  )
}

export default RecordingPlayer
