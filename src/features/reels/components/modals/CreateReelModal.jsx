import React, { useEffect, useRef } from "react"
import { AlertCircle, Film, X, Video, Scissors } from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import { PillButton } from "@/shared/components/ui/buttons"
import { useLanguage } from "@/shared/context/LanguageContext"
import { CreateReelProvider, useCreateReelContext } from "../../contexts/CreateReelContext"
import { VideoUploadStep } from "./CreateReel/VideoUploadStep"
import { DetailsInputStep } from "./CreateReel/DetailsInputStep"
import { VideoPreviewStep } from "./CreateReel/VideoPreviewStep"

const CreateReelModalContent = ({ open }) => {
  const { t } = useLanguage()
  const {
    videoPreviewUrl,
    videoFile,
    handleDiscardVideo,
    mobileTab,
    setMobileTab,
    handleSubmit,
    isLoading,
    isTrimming,
    trimProgress,
    submitStage,
    isTrimmed,
    trimStart,
    trimEnd,
    selectedTrimDuration,
    formatTime,
    uploadProgress,
    handleMinimize,
    handleCancelUpload,
    generalError,
    apiError,
  } = useCreateReelContext()

  const formRef = useRef(null)
  const isSubmitting = Boolean(isLoading || isTrimming)

  const submitLoadingText =
    submitStage === "preparing-cover"
      ? t?.catSpeak?.reels?.createModal?.preparingCover || "Preparing cover..."
      : submitStage === "trimming" || isTrimming
        ? `${t?.catSpeak?.reels?.createModal?.trimmingVideo || "Trimming video..."} ${trimProgress}%`
        : uploadProgress > 0
          ? `${t?.catSpeak?.reels?.posting || "Posting..."} ${uploadProgress}%`
          : t?.catSpeak?.reels?.posting || "Posting..."

  useEffect(() => {
    if (generalError || apiError) {
      const modalBody = formRef.current?.closest(".overflow-y-auto")
      if (modalBody) {
        modalBody.scrollTo({ top: 0, behavior: "smooth" })
      } else {
        formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
      }
    }
  }, [generalError, apiError])

  return (
    <Modal
      open={open}
      onClose={handleMinimize}
      title={
        <div className="flex items-center gap-2">
          <Film size={20} className="text-cath-red-700" />
          <span>{t.catSpeak?.reels?.uploadReel || "Upload Reel"}</span>
        </div>
      }
      className="max-w-4xl w-full"
      bodyClassName="p-4 sm:p-6 overflow-y-auto h-[calc(100vh-76px)] md:h-auto md:max-h-[80vh] scrollbar-thin flex flex-col"
    >
      {/* Dynamic Keyframes & Range Slider Styles */}
      <style dangerouslySetInnerHTML={{
        __html: `
        @keyframes mockMarquee {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(-33.33%, 0, 0); }
        }
        .animate-shake {
          animation: mockShake 0.4s ease-in-out;
        }
        @keyframes mockShake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-4px); }
          75% { transform: translateX(4px); }
        }
        .animate-fadeIn {
          animation: mockFadeIn 0.3s ease-out forwards;
        }
        @keyframes mockFadeIn {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .cover-slider-range::-webkit-slider-runnable-track {
          background: #e5e7eb;
          height: 6px;
          border-radius: 9999px;
        }
        .cover-slider-range::-webkit-slider-thumb {
          background: #990011;
          border: 2px solid #ffffff;
          border-radius: 9999px;
          width: 16px;
          height: 16px;
          margin-top: -5px;
          cursor: pointer;
          transition: transform 0.1s ease;
        }
        .cover-slider-range::-webkit-slider-thumb:hover {
          transform: scale(1.15);
        }
        .trim-dual-range {
          pointer-events: none;
        }
        .trim-dual-range::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          pointer-events: auto;
          background: #990011;
          border: 2px solid #ffffff;
          box-shadow: 0 1px 4px rgba(0,0,0,0.28);
          border-radius: 9999px;
          width: 18px;
          height: 18px;
          cursor: ew-resize;
          transition: transform 0.1s ease;
        }
        .trim-dual-range::-webkit-slider-thumb:hover {
          transform: scale(1.15);
        }
        .trim-dual-range::-moz-range-thumb {
          pointer-events: auto;
          background: #990011;
          border: 2px solid #ffffff;
          box-shadow: 0 1px 4px rgba(0,0,0,0.28);
          border-radius: 9999px;
          width: 18px;
          height: 18px;
          cursor: ew-resize;
        }
      `}} />
      <form ref={formRef} onSubmit={handleSubmit} className="flex flex-col gap-6" noValidate>

        {/* API Error Notification */}
        {(generalError || apiError) && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-start gap-2.5 text-sm animate-shake">
            <AlertCircle size={18} className="shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">{t?.catSpeak?.reels?.uploadFailedTitle || "Upload failed"}</p>
              <p className="opacity-90">{generalError || t?.catSpeak?.reels?.uploadFailedDesc || "Something went wrong. Please check your file formats and network."}</p>
            </div>
          </div>
        )}

        {!videoPreviewUrl ? (
          <VideoUploadStep />
        ) : (
          /* STEP 1: VIDEO UPLOADED - SIMULTANEOUS DETAILS & LIVE PREVIEW */
          <div className="flex flex-col gap-6 animate-fadeIn">
            {/* Top Video Uploaded Success Card */}
            <div className="flex items-center justify-between p-3.5 bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40 rounded-2xl">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 rounded-xl shrink-0">
                  <Video size={18} />
                </div>
                <div className="text-left min-w-0">
                  <h4 className="text-sm font-bold text-gray-800 dark:text-neutral-100 truncate pr-2">
                    {videoFile?.name}
                  </h4>
                  <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs text-gray-400 font-semibold">
                    <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-bold">
                      <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                      <span className="font-semibold truncate max-w-[150px] sm:max-w-[200px]">
                        {t?.catSpeak?.reels?.createModal?.uploaded || "Uploaded"}
                      </span>
                    </span>
                    <span>•</span>
                    <span>
                      {videoFile ? (videoFile.size / (1024 * 1024)).toFixed(2) : "0.00"} MB
                    </span>
                    {isTrimmed && (
                      <>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1 text-cath-red-700 dark:text-red-400 font-mono font-bold">
                          <Scissors size={11} />
                          {formatTime(trimStart)}–{formatTime(trimEnd)} ({formatTime(selectedTrimDuration)})
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleDiscardVideo}
                  className="p-2 border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#242424] hover:bg-red-50 dark:hover:bg-rose-950/40 text-gray-400 dark:text-neutral-400 hover:text-red-500 dark:hover:text-red-400 hover:border-red-100 dark:hover:border-rose-900/40 rounded-full shadow-sm transition-all active:scale-95 shrink-0 disabled:opacity-50"
                  title="Discard video"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Mobile View Toggle Segment Tabs (Only visible on mobile/tablet viewports) */}
            <div className="flex md:hidden bg-gray-100 dark:bg-[#242424] p-1 rounded-2xl mb-1 border border-border/40 dark:border-[#3F3F3F]">
              <button
                type="button"
                onClick={() => setMobileTab("details")}
                className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all duration-200 ${mobileTab === "details"
                  ? "bg-white dark:bg-[#1A1A1A] text-gray-800 dark:text-white shadow-sm"
                  : "text-gray-500 dark:text-neutral-400 hover:text-gray-700 dark:hover:text-white"
                  }`}
              >
                {t?.catSpeak?.reels?.createModal?.editDetails || "Edit Details"}
              </button>
              <button
                type="button"
                onClick={() => setMobileTab("preview")}
                className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all duration-200 ${mobileTab === "preview"
                  ? "bg-white dark:bg-[#1A1A1A] text-gray-800 dark:text-white shadow-sm"
                  : "text-gray-500 dark:text-neutral-400 hover:text-gray-700 dark:hover:text-white"
                  }`}
              >
                {t?.catSpeak?.reels?.createModal?.livePreview || "Live Preview"}
              </button>
            </div>

            {/* Side-by-side editing layout */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-8 items-start">
              <DetailsInputStep />
              <VideoPreviewStep />
            </div>
          </div>
        )}

        {/* BOTTOM FORM BUTTONS */}
        <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-4 border-t border-border mt-2 w-full">
          <PillButton
            type="button"
            variant="secondary"
            onClick={handleCancelUpload}
            className="w-full sm:w-auto min-w-[120px] h-10 font-semibold"
          >
            {t.cancel || "Cancel"}
          </PillButton>
          <PillButton
            type="submit"
            loading={isSubmitting}
            loadingText={submitLoadingText}
            disabled={!videoFile || isSubmitting}
            className="w-full sm:w-auto min-w-[140px] h-10 font-semibold"
            bgColor="#990011"
            textColor="#ffffff"
          >
            {t.catSpeak?.reels?.post || "Post"}
          </PillButton>
        </div>
      </form>
    </Modal>
  )
}

const CreateReelModal = ({ open, onClose, challenge = null }) => {
  if (!open) return null

  return (
    <CreateReelProvider open={open} onClose={onClose} challenge={challenge}>
      <CreateReelModalContent open={open} onClose={onClose} />
    </CreateReelProvider>
  )
}

export default CreateReelModal
