import React from "react"
import {
  Play,
  Download,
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
import { getSafeExternalHttpUrl } from "@/shared/utils/safeUrl"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"
import { downloadAuthenticatedFile } from "@/shared/utils/authenticatedMedia"

/**
 * RecordingCard — displays a single recording with metadata and action buttons.
 */
const RecordingCard = ({ recording, onPlay, onDelete, t }) => {
  const { formatDateTime } = useTimezone()
  const {
    recordingId,
    meetingId,
    status,
    fileUrl,
    fileSizeBytes,
    durationSeconds,
    createdAt,
  } = recording

  const isCompleted =
    status === RECORDING_STATUS.COMPLETED ||
    status === RECORDING_STATUS.PARTIAL_COMPLETED
  const hasFileSizeBytes = fileSizeBytes > 0
  const hasFile = isCompleted && fileUrl && hasFileSizeBytes

  const handleDownload = async (e) => {
    e.stopPropagation()
    const safeUrl = getSafeMediaUrl(fileUrl)
    if (!safeUrl) return

    const dateStr = createdAt
      ? new Date(createdAt).toISOString().slice(0, 10)
      : "recording"
    const fallbackName = `recording-${meetingId || recordingId}-${dateStr}.mp4`

    try {
      await downloadAuthenticatedFile(safeUrl, fallbackName)
    } catch (err) {
      console.error("[Recording] Download failed:", err?.message || err)
      const externalUrl = getSafeExternalHttpUrl(fileUrl)
      if (externalUrl) {
        window.open(externalUrl, "_blank", "noopener,noreferrer")
      } else {
        toast.error(
          t?.recordings?.actions?.downloadFailed ||
            "Failed to download recording.",
        )
      }
    }
  }

  return (
    <RecordingCardFrame>
      {/* Left: metadata */}
      <div className="flex min-w-0 flex-col gap-4 break-words sm:gap-0">
        {/* Top row: meeting ID & potential status badge */}
        <div className="flex items-center gap-2 flex-wrap">
          <span title={meetingId}>{meetingId}</span>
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
          title={
            hasFile
              ? t?.recordings?.actions?.play || "Play recording"
              : t?.recordings?.actions?.playUnavailable || "File not available"
          }
        >
          <Play />
        </IconButton>

        {/* Download */}
        <IconButton
          onClick={handleDownload}
          disabled={!hasFile}
          title={
            hasFile
              ? t?.recordings?.actions?.download || "Download recording"
              : t?.recordings?.actions?.downloadUnavailable ||
                "File not available"
          }
        >
          <Download />
        </IconButton>

        {/* Delete */}
        <IconButton
          onClick={() => onDelete?.(recording)}
          title={t?.recordings?.actions?.delete || "Delete recording"}
        >
          <Trash2 />
        </IconButton>
      </div>
    </RecordingCardFrame>
  )
}

export default RecordingCard
