import React, { useState } from "react"
import {
  Play,
  Download,
  Share2,
  Trash2,
  Clock,
  HardDrive,
  Calendar,
  AlertCircle,
  Loader2,
} from "lucide-react"
import { formatDuration, formatFileSize } from "../utils/formatUtils"
import { useTimezone } from "@/shared/hooks/useTimezone"
import toast from "react-hot-toast"
import { RECORDING_STATUS } from "../constants/recordingStatus"
import RecordingCardFrame from "./RecordingCardFrame"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import { useLazyGetRecordingDownloadUrlQuery } from "@/store/api/recordingsApi"
import { triggerNativePresignedDownload } from "../utils/nativeDownload"

/**
 * RecordingCard — displays a single recording with metadata and action buttons.
 */
const RecordingCard = ({ recording, onPlay, onShare, onDelete, t }) => {
  const { formatDateTime } = useTimezone()
  const [triggerDownloadUrl] = useLazyGetRecordingDownloadUrlQuery()
  const [isDownloading, setIsDownloading] = useState(false)

  const {
    recordingId,
    meetingId,
    title,
    status,
    fileUrl,
    fileSizeBytes,
    durationSeconds,
    createdAt,
    isPublic,
    isShareActive,
    shareExpiresAt,
  } = recording

  const isCompleted =
    status === RECORDING_STATUS.COMPLETED ||
    status === RECORDING_STATUS.PARTIAL_COMPLETED
  const hasFileSizeBytes = fileSizeBytes > 0
  const hasFile = isCompleted && fileUrl && hasFileSizeBytes

  const formattedCreatedAt = formatDateTime(createdAt)
  const trimmedTitle = typeof title === "string" ? title.trim() : ""
  const untitledTemplate = t?.recordings?.list?.untitledRecording
  const untitledFallback =
    formattedCreatedAt && untitledTemplate
      ? untitledTemplate.replace("{{date}}", formattedCreatedAt)
      : meetingId || "Recording"
  const displayTitle = trimmedTitle || untitledFallback

  const shareExpiresTime = shareExpiresAt ? new Date(shareExpiresAt).getTime() : null
  const isShareExpired =
    shareExpiresTime !== null &&
    !Number.isNaN(shareExpiresTime) &&
    shareExpiresTime <= Date.now()
  const showSharedBadge = Boolean(isPublic) && Boolean(isShareActive)
  const showShareExpiredBadge =
    Boolean(isPublic) && !isShareActive && isShareExpired

  const downloadTitle = !hasFile
    ? t?.recordings?.actions?.downloadUnavailable || "File not available"
    : isDownloading
      ? t?.recordings?.actions?.downloadPreparing || "Preparing download…"
      : t?.recordings?.actions?.download || "Download recording"

  const shareTitle = hasFile
    ? t?.recordings?.actions?.share || "Share recording"
    : t?.recordings?.actions?.shareUnavailable || "Sharing not available"

  const handleDownload = async (e) => {
    e.stopPropagation()
    if (!hasFile || isDownloading) return

    const dateStr = createdAt
      ? new Date(createdAt).toISOString().slice(0, 10)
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

  return (
    <RecordingCardFrame>
      {/* Left: metadata */}
      <div className="flex min-w-0 flex-col gap-4 break-words sm:gap-0">
        {/* Top row: title & share status badge */}
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className="min-w-0 truncate font-medium text-foreground"
            title={trimmedTitle ? displayTitle : meetingId || displayTitle}
          >
            {displayTitle}
          </span>
          {showSharedBadge && (
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
              {t?.recordings?.list?.sharedBadge || "Shared"}
            </span>
          )}
          {showShareExpiredBadge && (
            <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
              {t?.recordings?.list?.shareExpiredBadge || "Share expired"}
            </span>
          )}
        </div>

        {/* Meta row: date, duration, size */}
        <div className="flex flex-col text-sm text-secondary sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
          <span className="flex items-center gap-2">
            <Calendar size={18} />
            {formatDateTime(createdAt)}
          </span>
          <span className="flex items-center gap-2">
            <Clock size={18} />
            {formatDuration(durationSeconds)}
          </span>
          {hasFileSizeBytes && (
            <span className="flex items-center gap-2">
              <HardDrive size={18} />
              {formatFileSize(fileSizeBytes)}
            </span>
          )}
        </div>

        {/* File unavailable warning */}
        {isCompleted && !fileUrl && (
          <div className="flex items-center gap-1.5 text-xs text-amber-600">
            <AlertCircle className="h-3.5 w-3.5" />
            <span>
              {t?.recordings?.list?.fileUnavailable ||
                "File unavailable — recording may still be processing"}
            </span>
          </div>
        )}

        {/* Processing status warning */}
        {(status === "started" || status === "stopping") && (
          <div className="flex items-center gap-1.5 text-xs text-blue-600 font-medium mt-1">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>
              {t?.recordings?.list?.processing ||
                "Đang đóng gói và lưu trữ video... (Có thể mất vài phút)"}
            </span>
          </div>
        )}
      </div>

      {/* Right: action buttons */}
      <div className="mt-auto flex shrink-0 items-center self-end sm:mt-0 sm:self-center">
        {/* Play */}
        <IconButton
          onClick={() => hasFile && onPlay?.(recording)}
          disabled={!hasFile}
          aria-label={
            hasFile
              ? t?.recordings?.actions?.play || "Play recording"
              : t?.recordings?.actions?.playUnavailable || "File not available"
          }
          title={
            hasFile
              ? t?.recordings?.actions?.play || "Play recording"
              : t?.recordings?.actions?.playUnavailable || "File not available"
          }
        >
          <Play />
        </IconButton>

        {/* Share */}
        <IconButton
          onClick={() => onShare?.(recording)}
          disabled={!hasFile}
          aria-label={shareTitle}
          title={shareTitle}
        >
          <Share2 />
        </IconButton>

        {/* Download */}
        <IconButton
          onClick={handleDownload}
          disabled={!hasFile || isDownloading}
          aria-label={downloadTitle}
          title={downloadTitle}
        >
          {isDownloading ? <Loader2 className="animate-spin" /> : <Download />}
        </IconButton>

        {/* Delete */}
        <IconButton
          onClick={() => onDelete?.(recording)}
          aria-label={t?.recordings?.actions?.delete || "Delete recording"}
          title={t?.recordings?.actions?.delete || "Delete recording"}
        >
          <Trash2 />
        </IconButton>
      </div>
    </RecordingCardFrame>
  )
}

export default RecordingCard
