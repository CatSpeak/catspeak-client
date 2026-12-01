import React, { useRef, useState } from "react"
import { Play, VideoOff } from "lucide-react"
import IntroVideoModal from "./IntroVideoModal"

const IntroVideoSection = ({ url, t }) => {
  const backgroundVideoRef = useRef(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [hasError, setHasError] = useState(false)

  const openModal = () => {
    backgroundVideoRef.current?.pause()
    setIsModalOpen(true)
  }

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
      <div className="flex items-center gap-2.5">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#990011] dark:bg-[#FF6B6B]" />
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
          {t?.profile?.teacherProfile?.introVideo || "Video giới thiệu"}
        </h2>
      </div>

      {!url ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center dark:border-[#3F3F3F] dark:bg-[#222222]">
          <VideoOff size={28} className="text-slate-300 dark:text-neutral-600" />
          <p className="text-sm font-medium text-slate-500 dark:text-gray-400">
            {t?.profile?.teacherProfile?.noVideo || "Chưa có video giới thiệu"}
          </p>
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-xl bg-black">
          <video
            ref={backgroundVideoRef}
            src={url}
            controls
            preload="metadata"
            playsInline
            onError={() => setHasError(true)}
            className="h-auto max-h-[90vh] w-full bg-black"
          />
          {hasError ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/80 text-white">
              <VideoOff size={26} />
              <p className="text-sm font-semibold">
                {t?.profile?.teacherProfile?.videoError || "Không thể phát video"}
              </p>
              <button
                type="button"
                onClick={() => {
                  setHasError(false)
                  backgroundVideoRef.current?.load()
                }}
                className="rounded-lg border border-white/40 px-3 py-1 text-xs font-bold hover:bg-white/10"
              >
                {t?.profile?.teacherProfile?.retry || "Thử lại"}
              </button>
            </div>
          ) : null}

          {!hasError && (
            <button
              type="button"
              onClick={openModal}
              className="absolute right-2 top-2 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-black/80"
            >
              <Play size={13} />
              {t?.profile?.teacherProfile?.openVideo || "Mở video"}
            </button>
          )}
        </div>
      )}

      <IntroVideoModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        url={url}
        t={t}
      />
    </section>
  )
}

export default IntroVideoSection
