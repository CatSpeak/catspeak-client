import React, { useMemo, useState } from "react"
import Modal from "@/shared/components/ui/Modal"
import { Calendar, Clock, HardDrive, RefreshCw, Video, VideoOff } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"
import { useRecordingStreamUrl } from "@/features/recordings/hooks/useRecordingStreamUrl"

const RecordingVideoViewport = ({
  videoUrl,
  safeVideoUrl,
  rp,
  onRetry,
}) => {
  const {
    url: resolvedVideoUrl,
    isLoading: isMediaLoading,
    error: mediaAuthError,
    retry,
  } = useRecordingStreamUrl(videoUrl, { enabled: Boolean(videoUrl) })
  const [hasPlaybackError, setHasPlaybackError] = useState(false)

  if (!safeVideoUrl) {
    return (
      <div className="flex flex-col items-center justify-center text-gray-300 gap-2 p-8 text-center">
        <Video className="w-12 h-12 text-gray-400 opacity-70" />
        <p className="text-sm font-medium">
          {rp.videoNotAvailable || "Đường dẫn video hiện không khả dụng."}
        </p>
      </div>
    )
  }

  if (isMediaLoading) {
    return (
      <div
        role="status"
        className="flex flex-col items-center justify-center text-gray-300 gap-3 p-8 text-center"
      >
        <div className="w-8 h-8 border-2 border-white/80 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-medium">
          {rp.loadingVideo || "Đang tải video..."}
        </p>
      </div>
    )
  }

  if (mediaAuthError || hasPlaybackError || !resolvedVideoUrl) {
    return (
      <div
        role="alert"
        className="flex flex-col items-center justify-center text-gray-200 gap-3 p-8 text-center"
      >
        <VideoOff className="w-12 h-12 text-gray-400 opacity-80" />
        <p className="text-sm font-semibold">
          {rp.videoLoadError || "Không thể phát video bài giảng."}
        </p>
        <button
          type="button"
          onClick={() => {
            setHasPlaybackError(false)
            retry?.()
            onRetry?.()
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/30 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-white/20 transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{rp.retry || "Thử lại"}</span>
        </button>
      </div>
    )
  }

  return (
    <video
      src={resolvedVideoUrl}
      controls
      controlsList="nodownload"
      autoPlay
      playsInline
      onError={() => setHasPlaybackError(true)}
      className="w-full max-h-[70vh] object-contain"
    >
      {rp.browserNotSupported || "Trình duyệt của bạn không hỗ trợ thẻ video."}
    </video>
  )
}

/**
 * RecordingPlayerModal — Trình phát video bài giảng cho lớp học
 */
const RecordingPlayerModal = ({ open, onClose, recording }) => {
  const { t } = useLanguage() || {}
  const rp = t?.recordings?.player || {}
  const [retryNonce, setRetryNonce] = useState(0)
  const [wasOpen, setWasOpen] = useState(Boolean(open))
  const [openNonce, setOpenNonce] = useState(0)

  if (Boolean(open) !== wasOpen) {
    setWasOpen(Boolean(open))
    if (open) {
      setOpenNonce((prev) => prev + 1)
    }
  }

  const videoUrl =
    recording?.videoUrl || recording?.streamUrl || recording?.fileUrl
  const safeVideoUrl = useMemo(() => getSafeMediaUrl(videoUrl), [videoUrl])

  if (!recording) return null

  const {
    title,
    sessionNumber,
    sessionDate,
    durationSeconds,
    fileSizeBytes,
    isPublished,
  } = recording

  const formatDuration = (seconds) => {
    if (!seconds || seconds <= 0) return "N/A"
    const h = Math.floor(seconds / 3600)
    const m = Math.floor((seconds % 3600) / 60)
    const s = Math.floor(seconds % 60)
    if (h > 0) {
      return `${h}h ${m}m ${s > 0 ? `${s}s` : ""}`
    }
    return `${m}m ${s}s`
  }

  const formatFileSize = (bytes) => {
    if (!bytes || bytes <= 0) return "N/A"
    const mb = bytes / (1024 * 1024)
    if (mb >= 1024) {
      return `${(mb / 1024).toFixed(1)} GB`
    }
    return `${mb.toFixed(1)} MB`
  }

  const sessionLabel =
    sessionNumber != null
      ? (rp.sessionBadge || "Buổi {{number}}").replace("{{number}}", String(sessionNumber))
      : ""

  const displayTitle =
    title ||
    (sessionNumber != null
      ? `${sessionLabel}${sessionDate ? ` - ${sessionDate}` : ""}`
      : rp.defaultTitle || "Video bài giảng")

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={displayTitle}
      className="md:max-w-4xl"
      bodyClassName="px-4 sm:px-6 pb-4 sm:pb-6 flex flex-col gap-4"
    >
      {/* Video Container */}
      <div className="relative w-full bg-black rounded-2xl overflow-hidden flex items-center justify-center min-h-[340px] max-h-[70vh] shadow-inner">
        <RecordingVideoViewport
          key={`${safeVideoUrl || "invalid"}:${openNonce}:${retryNonce}`}
          videoUrl={open ? videoUrl : null}
          safeVideoUrl={open ? safeVideoUrl : null}
          rp={rp}
          onRetry={() => setRetryNonce((prev) => prev + 1)}
        />
      </div>

      {/* Thông tin chi tiết */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-neutral-50 dark:bg-[#222222] rounded-xl border border-neutral-100 dark:border-[#3F3F3F] text-xs sm:text-sm text-[#4b5563] dark:text-gray-300">
        <div className="flex flex-wrap items-center gap-4">
          {sessionNumber != null && (
            <span className="font-semibold text-neutral-900 dark:text-white bg-white dark:bg-[#1A1A1A] px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-[#3F3F3F] shadow-sm">
              {sessionLabel}
            </span>
          )}

          {sessionDate && (
            <div className="flex items-center gap-1.5 text-neutral-600 dark:text-gray-300">
              <Calendar className="w-4 h-4 text-neutral-400" />
              <span>{sessionDate}</span>
            </div>
          )}

          {durationSeconds != null && durationSeconds > 0 && (
            <div className="flex items-center gap-1.5 text-neutral-600 dark:text-gray-300">
              <Clock className="w-4 h-4 text-neutral-400" />
              <span>{formatDuration(durationSeconds)}</span>
            </div>
          )}

          {fileSizeBytes != null && fileSizeBytes > 0 && (
            <div className="flex items-center gap-1.5 text-neutral-600 dark:text-gray-300">
              <HardDrive className="w-4 h-4 text-neutral-400" />
              <span>{formatFileSize(fileSizeBytes)}</span>
            </div>
          )}
        </div>

        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
            isPublished
              ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/50"
              : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900/50"
          }`}
        >
          {isPublished
            ? rp.publishedBadge || "Đã đăng"
            : rp.draftBadge || "Chưa đăng"}
        </span>
      </div>
    </Modal>
  )
}

export default RecordingPlayerModal
