import React, { useMemo, useRef, useState } from "react"
import { Play, VideoOff } from "lucide-react"
import IntroVideoModal from "./IntroVideoModal"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"
import { useAuthenticatedMediaUrl } from "@/shared/utils/authenticatedMedia"

const IntroVideoPlayer = ({
  safeUrl,
  t,
  onOpenModal,
  onRetry,
  videoRef,
}) => {
  const {
    url: resolvedUrl,
    isLoading: isMediaLoading,
    error: mediaAuthError,
  } = useAuthenticatedMediaUrl(safeUrl)
  const [hasPlaybackError, setHasPlaybackError] = useState(false)

  const hasError = Boolean(mediaAuthError || hasPlaybackError)

  if (isMediaLoading) {
    return (
      <div
        role="status"
        className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-xl bg-black/90 text-white"
      >
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-white/80 border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="relative overflow-hidden rounded-xl bg-black">
      {!hasError && resolvedUrl && (
        <video
          ref={videoRef}
          src={resolvedUrl}
          controls
          preload="metadata"
          playsInline
          onError={() => setHasPlaybackError(true)}
          className="h-auto max-h-[90vh] w-full bg-black"
        />
      )}

      {hasError ? (
        <div
          role="alert"
          className="flex min-h-[220px] flex-col items-center justify-center gap-2 bg-black/85 p-6 text-center text-white"
        >
          <VideoOff size={26} />
          <p className="text-sm font-semibold">
            {t?.profile?.teacherProfile?.videoError || "Không thể phát video"}
          </p>
          <button
            type="button"
            onClick={() => {
              setHasPlaybackError(false)
              onRetry?.()
            }}
            className="rounded-lg border border-white/40 px-3 py-1 text-xs font-bold hover:bg-white/10 cursor-pointer"
          >
            {t?.profile?.teacherProfile?.retry || "Thử lại"}
          </button>
        </div>
      ) : null}

      {!hasError && resolvedUrl && (
        <button
          type="button"
          onClick={onOpenModal}
          className="absolute right-2 top-2 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-black/80 cursor-pointer"
        >
          <Play size={13} />
          {t?.profile?.teacherProfile?.openVideo || "Mở video"}
        </button>
      )}
    </div>
  )
}

const IntroVideoSection = ({ url, t }) => {
  const backgroundVideoRef = useRef(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [retryNonce, setRetryNonce] = useState(0)

  const hasRawUrl = Boolean(typeof url === "string" && url.trim())
  const safeUrl = useMemo(() => getSafeMediaUrl(url), [url])

  const openModal = () => {
    if (!safeUrl) return
    backgroundVideoRef.current?.pause()
    setIsModalOpen(true)
  }

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
      <div className="flex items-center gap-2.5">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#990011] dark:bg-[#FF6B6B]" />
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
          {t?.profile?.teacherProfile?.introVideo || "Video giới thiệu"}
        </h2>
      </div>

      {!hasRawUrl ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center dark:border-[#3F3F3F] dark:bg-[#222222]">
          <VideoOff size={28} className="text-slate-300 dark:text-neutral-600" />
          <p className="text-sm font-medium text-slate-500 dark:text-gray-400">
            {t?.profile?.teacherProfile?.noVideo || "Chưa có video giới thiệu"}
          </p>
        </div>
      ) : !safeUrl ? (
        <div
          role="alert"
          className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-xl bg-black/85 p-6 text-center text-white"
        >
          <VideoOff size={26} />
          <p className="text-sm font-semibold">
            {t?.profile?.teacherProfile?.videoError || "Không thể phát video"}
          </p>
        </div>
      ) : (
        <IntroVideoPlayer
          key={`${safeUrl}:${retryNonce}`}
          safeUrl={safeUrl}
          t={t}
          videoRef={backgroundVideoRef}
          onOpenModal={openModal}
          onRetry={() => setRetryNonce((prev) => prev + 1)}
        />
      )}

      <IntroVideoModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        url={safeUrl}
        t={t}
      />
    </section>
  )
}

export default IntroVideoSection
