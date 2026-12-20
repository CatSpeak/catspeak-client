import React, { useEffect, useMemo, useRef, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { AlertCircle, Clock, Download, HardDrive, Calendar } from "lucide-react"
import toast from "react-hot-toast"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"
import {
  useGetSharedRecordingQuery,
  useGetSharedRecordingStreamUrlQuery,
  useLazyGetSharedRecordingDownloadUrlQuery,
} from "@/store/api/recordingsApi"
import { formatDuration, formatFileSize } from "../utils/formatUtils"
import { triggerNativePresignedDownload } from "../utils/nativeDownload"

const unwrapPayload = (response) => {
  let payload = response
  for (let i = 0; i < 2; i += 1) {
    if (
      payload &&
      typeof payload === "object" &&
      payload.data &&
      typeof payload.data === "object"
    ) {
      payload = payload.data
    } else {
      break
    }
  }
  return payload && typeof payload === "object" ? payload : null
}

const toSafeHttpMediaUrl = (rawUrl) => {
  const validated = getSafeMediaUrl(rawUrl)
  return validated && /^https?:\/\//i.test(validated) ? validated : null
}

const PageSkeleton = ({ viewerT }) => (
  <div className="min-h-screen bg-gradient-to-br from-slate-100 to-slate-200 px-4 py-6 dark:from-[#0F0F0F] dark:to-[#1A1A1A] sm:px-6 sm:py-10">
    <div
      role="status"
      aria-busy="true"
      className="mx-auto flex w-full max-w-3xl flex-col gap-4"
    >
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="text-lg font-bold tracking-tight text-[#990011] dark:text-[#FF6B6B]">
          CatSpeak
        </span>
        <span className="text-xs text-gray-500 dark:text-neutral-400">
          {viewerT.brandTagline || "Recorded with CatSpeak"}
        </span>
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-xl dark:border-[#3F3F3F] dark:bg-[#1A1A1A] sm:rounded-3xl">
        <div className="min-h-[220px] w-full animate-pulse bg-black/80 sm:min-h-[300px]" />
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          <div className="h-6 w-2/3 animate-pulse rounded-full bg-gray-200 dark:bg-[#2A2A2A]" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="h-10 animate-pulse rounded-xl bg-gray-100 dark:bg-[#242424]" />
            <div className="h-10 animate-pulse rounded-xl bg-gray-100 dark:bg-[#242424]" />
            <div className="h-10 animate-pulse rounded-xl bg-gray-100 dark:bg-[#242424]" />
          </div>
        </div>
      </div>
      <span className="sr-only">
        {viewerT.loading || "Loading recording..."}
      </span>
    </div>
  </div>
)

const UnavailableScreen = ({ viewerT }) => (
  <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 px-4 py-10 dark:from-[#0F0F0F] dark:to-[#1A1A1A]">
    <div className="w-full max-w-md rounded-3xl border border-transparent bg-white p-8 text-center shadow-xl dark:border-[#3F3F3F] dark:bg-[#1A1A1A] sm:p-10">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-50 dark:bg-red-950/30">
        <AlertCircle className="h-8 w-8 text-red-500" />
      </div>
      <h1 className="mb-2 text-xl font-bold text-gray-800 dark:text-white">
        {viewerT.unavailableTitle || "Recording unavailable"}
      </h1>
      <p className="mb-6 text-sm text-gray-500 dark:text-neutral-400">
        {viewerT.unavailableDescription ||
          "This shared recording link is invalid, expired, or no longer available."}
      </p>
      <Link
        to="/"
        className="inline-flex h-12 items-center justify-center rounded-full bg-[#990011] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#80000e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1A1A1A]"
      >
        {viewerT.goHome || "Go to home page"}
      </Link>
    </div>
  </div>
)

/**
 * SharedRecordingPage — anonymous public viewer for an active recording share link.
 * Route: /shared-recording/:token (no sign-in required).
 */
const SharedRecordingPage = () => {
  const { token } = useParams()
  const { t } = useLanguage()
  const { formatDateTime } = useTimezone()
  const viewerT = t?.recordings?.sharedViewer || {}

  const [triggerDownloadUrl, { isFetching: isDownloading }] =
    useLazyGetSharedRecordingDownloadUrlQuery()

  const { data: metaResponse, isLoading: isMetaLoading, isError: isMetaError } =
    useGetSharedRecordingQuery(token, { skip: !token })

  const recording = useMemo(() => unwrapPayload(metaResponse), [metaResponse])

  const {
    data: streamData,
    isLoading: isStreamLoading,
    isFetching: isStreamFetching,
    error: streamError,
    refetch: refetchStreamUrl,
  } = useGetSharedRecordingStreamUrlQuery(token, {
    skip: !token || !recording,
  })

  const rawStreamUrl =
    typeof streamData === "string"
      ? streamData
      : streamData?.url || streamData?.streamUrl || null
  const safeStreamUrl = useMemo(
    () => toSafeHttpMediaUrl(rawStreamUrl),
    [rawStreamUrl],
  )

  const [showVideoError, setShowVideoError] = useState(false)
  const [forceUnavailable, setForceUnavailable] = useState(false)
  const hasAutoRefreshedRef = useRef(false)

  // Reset bounded auto-refresh state whenever the token changes.
  useEffect(() => {
    hasAutoRefreshedRef.current = false
    setShowVideoError(false)
    setForceUnavailable(false)
  }, [token])

  // A 404 during stream refresh means the share link was revoked/expired.
  useEffect(() => {
    if (streamError?.status === 404) setForceUnavailable(true)
  }, [streamError])

  // A freshly resolved stream URL clears any previous playback error.
  useEffect(() => {
    if (safeStreamUrl) setShowVideoError(false)
  }, [safeStreamUrl])

  const canDownload = recording?.allowDownload === true

  const handleVideoError = () => {
    if (!hasAutoRefreshedRef.current) {
      hasAutoRefreshedRef.current = true
      refetchStreamUrl()
      return
    }
    setShowVideoError(true)
  }

  const handleManualRetry = () => {
    hasAutoRefreshedRef.current = true
    setShowVideoError(false)
    refetchStreamUrl()
  }

  const handleDownload = async () => {
    if (!token || !canDownload || isDownloading) return
    try {
      const res = await triggerDownloadUrl(token).unwrap()
      const payload = unwrapPayload(res)
      const safeDownloadUrl = toSafeHttpMediaUrl(payload?.url)
      if (!safeDownloadUrl) throw new Error("Invalid or missing download URL")
      const ok = triggerNativePresignedDownload(
        safeDownloadUrl,
        payload?.fileName,
      )
      if (!ok) throw new Error("Unable to start download")
    } catch (err) {
      if (err?.status === 404) {
        setForceUnavailable(true)
        return
      }
      console.error("[SharedRecording] Download failed:", err?.message || err)
      toast.error(viewerT.downloadFailed || "Failed to download recording")
    }
  }

  if (!token) {
    return <UnavailableScreen viewerT={viewerT} />
  }

  if (isMetaLoading) {
    return <PageSkeleton viewerT={viewerT} />
  }

  const isUnavailable =
    forceUnavailable ||
    isMetaError ||
    streamError?.status === 404 ||
    !recording

  if (isUnavailable) {
    return <UnavailableScreen viewerT={viewerT} />
  }

  const displayName =
    typeof recording.displayName === "string" ? recording.displayName.trim() : ""
  const rawTitle =
    typeof recording.title === "string" ? recording.title.trim() : ""
  const untitledTemplate = t?.recordings?.list?.untitledRecording
  const formattedCreatedAt = formatDateTime(recording.createdAt)
  const fallbackTitle =
    formattedCreatedAt && untitledTemplate
      ? untitledTemplate.replace("{{date}}", formattedCreatedAt)
      : "Recording"
  const pageTitle = displayName || rawTitle || fallbackTitle

  const isStreamBusy = isStreamLoading || isStreamFetching
  const showStreamError =
    !isStreamBusy && (Boolean(streamError) || showVideoError || !safeStreamUrl)

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 to-slate-200 px-4 py-6 dark:from-[#0F0F0F] dark:to-[#1A1A1A] sm:px-6 sm:py-10">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <header className="flex items-center justify-between gap-2 px-1">
          <Link
            to="/"
            className="text-lg font-bold tracking-tight text-[#990011] dark:text-[#FF6B6B]"
          >
            CatSpeak
          </Link>
          <span className="text-xs text-gray-500 dark:text-neutral-400">
            {viewerT.brandTagline || "Recorded with CatSpeak"}
          </span>
        </header>

        <main className="overflow-hidden rounded-2xl border border-border bg-white shadow-xl dark:border-[#3F3F3F] dark:bg-[#1A1A1A] sm:rounded-3xl">
          <div className="relative flex min-h-[220px] w-full items-center justify-center overflow-hidden bg-black sm:min-h-[300px]">
            {isStreamBusy ? (
              <div
                role="status"
                className="flex min-h-[220px] flex-col items-center justify-center gap-3 px-4 text-gray-300 sm:min-h-[300px]"
              >
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/80 border-t-transparent" />
                <p className="text-sm">
                  {viewerT.loading || "Loading recording..."}
                </p>
              </div>
            ) : showStreamError ? (
              <div
                role="alert"
                className="flex min-h-[220px] flex-col items-center justify-center gap-3 px-4 text-center text-gray-300 sm:min-h-[300px]"
              >
                <p>{viewerT.videoLoadError || "Unable to play this recording."}</p>
                <PillButton
                  onClick={handleManualRetry}
                  variant="secondary"
                  className="w-auto"
                >
                  {viewerT.retry || "Retry"}
                </PillButton>
              </div>
            ) : (
              <video
                key={safeStreamUrl}
                src={safeStreamUrl}
                controls
                preload="metadata"
                playsInline
                controlsList={canDownload ? undefined : "nodownload"}
                className="max-h-[65vh] w-full object-contain"
                onError={handleVideoError}
              >
                {t?.recordings?.player?.browserNotSupported ||
                  "Your browser does not support the video tag."}
              </video>
            )}
          </div>

          <div className="flex flex-col gap-4 p-4 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h1 className="min-w-0 break-words text-lg font-bold text-gray-900 dark:text-white sm:text-xl">
                {pageTitle}
              </h1>
              <span
                className={
                  canDownload
                    ? "inline-flex shrink-0 items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                    : "inline-flex shrink-0 items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600 dark:bg-[#272727] dark:text-neutral-300"
                }
              >
                {canDownload
                  ? viewerT.downloadAllowedBadge || "Download allowed"
                  : viewerT.viewOnlyBadge || "View only"}
              </span>
            </div>

            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0 text-[#990011] dark:text-[#FF6B6B]" />
                <div className="flex min-w-0 flex-col">
                  <dt className="text-[11px] uppercase tracking-wide text-gray-500 dark:text-neutral-400">
                    {viewerT.durationLabel || "Duration"}
                  </dt>
                  <dd className="font-medium text-gray-900 dark:text-white">
                    {formatDuration(recording.durationSeconds)}
                  </dd>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <HardDrive className="h-4 w-4 shrink-0 text-[#990011] dark:text-[#FF6B6B]" />
                <div className="flex min-w-0 flex-col">
                  <dt className="text-[11px] uppercase tracking-wide text-gray-500 dark:text-neutral-400">
                    {viewerT.fileSizeLabel || "File size"}
                  </dt>
                  <dd className="font-medium text-gray-900 dark:text-white">
                    {formatFileSize(recording.fileSizeBytes)}
                  </dd>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 shrink-0 text-[#990011] dark:text-[#FF6B6B]" />
                <div className="flex min-w-0 flex-col">
                  <dt className="text-[11px] uppercase tracking-wide text-gray-500 dark:text-neutral-400">
                    {viewerT.recordedAtLabel || "Recorded at"}
                  </dt>
                  <dd className="font-medium text-gray-900 dark:text-white">
                    {formattedCreatedAt || "—"}
                  </dd>
                </div>
              </div>
            </dl>

            {canDownload && (
              <div className="flex flex-col sm:flex-row sm:justify-end">
                <PillButton
                  onClick={handleDownload}
                  loading={isDownloading}
                  loadingText={
                    viewerT.downloading || "Preparing download…"
                  }
                  startIcon={<Download />}
                  variant="primary"
                  className="w-full sm:w-auto sm:min-w-[200px]"
                >
                  {viewerT.downloadButton || "Download recording"}
                </PillButton>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}

export default SharedRecordingPage
