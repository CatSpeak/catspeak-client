import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { BookOpen, Play, RefreshCw, Sparkles, Volume2 } from "lucide-react"
import { toast } from "react-hot-toast"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useAuth } from "@/features/auth/hooks/useAuth"
import { useAuthModal } from "@/shared/context/AuthModalContext"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"
import Modal from "@/shared/components/ui/Modal"
import {
  useGetTodayDailyVocabQuery,
  useMarkKnownDailyVocabMutation,
  useReviewDailyVocabMutation,
  useSaveDailyVocabMutation,
} from "@/store/api/dailyVocabApi"
import {
  PENDING_DAILY_VOCAB_SAVE_KEY,
  normalizeDailyVocab,
  renderHighlightedSentence,
} from "../utils/dailyVocabUtils"

const PENDING_SAVE_KEY = PENDING_DAILY_VOCAB_SAVE_KEY

const SPEECH_LOCALES = {
  en: "en-US",
  ja: "ja-JP",
  zh: "zh-CN",
}

const DailyVocabWidget = ({ language = "en", compact = false }) => {
  const { t } = useLanguage()
  const { isAuthenticated } = useAuth()
  const { openAuthModal } = useAuthModal()
  const labels = t?.news?.dailyVocab || {}

  const { data, isLoading, isError, refetch, isFetching } =
    useGetTodayDailyVocabQuery(
      { language },
      { skip: !language || !["en", "ja", "zh"].includes(language) },
    )
  const [saveDailyVocab, { isLoading: isSaving }] = useSaveDailyVocabMutation()
  const [markKnownDailyVocab, { isLoading: isMarkingKnown }] =
    useMarkKnownDailyVocabMutation()
  const [reviewDailyVocab, { isLoading: isReviewing }] =
    useReviewDailyVocabMutation()

  const vocab = useMemo(() => normalizeDailyVocab(data), [data])

  const [savedForId, setSavedForId] = useState(null)
  const [knownForId, setKnownForId] = useState(null)
  const [reviewedForId, setReviewedForId] = useState(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [showLoginPrompt, setShowLoginPrompt] = useState(false)

  // Derive transient local overrides without syncing state inside an effect.
  const isSaved =
    vocab.isSaved ||
    (savedForId !== null && savedForId === vocab.dailyVocabularyId)
  const isKnown =
    vocab.isKnown ||
    (knownForId !== null && knownForId === vocab.dailyVocabularyId)
  const reviewedToday =
    vocab.alreadyReviewedToday ||
    (reviewedForId !== null && reviewedForId === vocab.queueItemId)

  const audioRef = useRef(null)
  const utteranceRef = useRef(null)

  const stopPlayback = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
      audioRef.current = null
    }
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel()
    }
    utteranceRef.current = null
    setIsPlaying(false)
  }, [])

  useEffect(() => () => stopPlayback(), [stopPlayback])

  const handleAudioError = useCallback(() => {
    stopPlayback()
    toast.error(labels.audioError || "Không thể phát âm")
  }, [labels.audioError, stopPlayback])

  const playFallbackSpeech = useCallback(() => {
    if (
      typeof window === "undefined" ||
      !window.speechSynthesis ||
      typeof window.SpeechSynthesisUtterance !== "function"
    ) {
      handleAudioError()
      return
    }
    const utterance = new window.SpeechSynthesisUtterance(vocab.word)
    utterance.lang = SPEECH_LOCALES[language] || "en-US"
    utterance.onend = () => setIsPlaying(false)
    utterance.onerror = () => handleAudioError()
    utteranceRef.current = utterance
    setIsPlaying(true)
    window.speechSynthesis.speak(utterance)
  }, [handleAudioError, language, vocab.word])

  const handlePlayAudio = () => {
    // Restart from the beginning every time the button is pressed.
    stopPlayback()
    const safeAudioUrl = getSafeMediaUrl(vocab.audioUrl)
    if (!safeAudioUrl) {
      playFallbackSpeech()
      return
    }
    if (typeof window === "undefined" || typeof window.Audio !== "function") {
      playFallbackSpeech()
      return
    }
    const audio = new window.Audio(safeAudioUrl)
    audioRef.current = audio
    audio.onended = () => setIsPlaying(false)
    audio.onerror = () => handleAudioError()
    setIsPlaying(true)
    const promise = audio.play()
    if (promise && typeof promise.catch === "function") {
      promise.catch(() => handleAudioError())
    }
  }

  const handleSave = async () => {
    if (!vocab.dailyVocabularyId) return
    if (!isAuthenticated) {
      setShowLoginPrompt(true)
      return
    }
    try {
      await saveDailyVocab({
        dailyVocabularyId: vocab.dailyVocabularyId,
      }).unwrap()
      setSavedForId(vocab.dailyVocabularyId)
      const toastId = toast.success(
        <span className="flex items-center gap-2">
          <span>{labels.saveSuccess || "Lưu từ thành công"}</span>
          <button
            type="button"
            aria-label={labels.close || "Đóng"}
            className="text-current opacity-70 hover:opacity-100"
            onClick={() => toast.dismiss(toastId)}
          >
            ×
          </button>
        </span>,
        { duration: 3000 },
      )
    } catch {
      toast.error(
        labels.saveError || "Không thể lưu từ vựng. Vui lòng thử lại",
      )
    }
  }

  const handleLoginToSave = () => {
    try {
      sessionStorage.setItem(
        PENDING_SAVE_KEY,
        JSON.stringify({
          dailyVocabularyId: vocab.dailyVocabularyId,
          language,
        }),
      )
    } catch {
      // Private-mode storage failures must never block the login modal.
    }
    setShowLoginPrompt(false)
    if (typeof openAuthModal === "function") openAuthModal("login")
  }

  const handleMarkKnown = async () => {
    if (!vocab.dailyVocabularyId) return
    try {
      await markKnownDailyVocab({
        dailyVocabularyId: vocab.dailyVocabularyId,
      }).unwrap()
      setKnownForId(vocab.dailyVocabularyId)
    } catch {
      toast.error(labels.saveError || "Không thể lưu từ vựng. Vui lòng thử lại")
    }
  }

  const handleReview = async (remembered) => {
    if (!vocab.queueItemId || reviewedToday) return
    try {
      await reviewDailyVocab({
        queueItemId: vocab.queueItemId,
        remembered,
      }).unwrap()
      setReviewedForId(vocab.queueItemId)
    } catch {
      toast.error(labels.reviewError || "Không thể ghi nhận ôn tập. Vui lòng thử lại")
    }
  }

  const title =
    vocab.mode === "review"
      ? labels.titleReview || "ÔN TẬP TỪ VỰNG"
      : labels.titleNew || "TỪ VỰNG CỦA NGÀY"

  if (isLoading) {
    return (
      <div
        data-testid="daily-vocab-widget"
        className="shrink-0 rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 shadow-xs flex flex-col gap-3 animate-pulse"
      >
        <div className="h-4 w-2/3 rounded-sm bg-slate-200 dark:bg-neutral-800" />
        <div className="h-8 w-1/2 rounded-sm bg-slate-200 dark:bg-neutral-800" />
        <div className="h-3 w-3/4 rounded-sm bg-slate-200 dark:bg-neutral-800" />
      </div>
    )
  }

  return (
    <div
      data-testid="daily-vocab-widget"
      className={`shrink-0 rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs flex flex-col ${compact ? "p-3 gap-2" : "p-4 gap-3"}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-cath-red-700 dark:text-rose-400 shrink-0">
            {vocab.mode === "review" ? (
              <Sparkles className="w-4 h-4" />
            ) : (
              <BookOpen className="w-4 h-4" />
            )}
          </div>
          <h3 className="font-bold text-sm text-slate-800 dark:text-neutral-100 truncate uppercase tracking-wide">
            {title}
          </h3>
        </div>
        {vocab.hasWord && vocab.level ? (
          <span className="shrink-0 rounded-full bg-slate-100 dark:bg-neutral-800 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-neutral-300">
            {vocab.level}
          </span>
        ) : null}
      </div>

      {isError ? (
        <div className="py-3 flex flex-col items-center gap-2 text-center">
          <p className="text-xs text-slate-600 dark:text-neutral-400">
            {labels.loadError || "Không thể tải từ vựng. Vui lòng thử lại."}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg text-cath-red-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${isFetching ? "animate-spin" : ""}`} />
            {t?.news?.retry || "Thử lại"}
          </button>
        </div>
      ) : !vocab.hasWord ? (
        <p className="py-4 text-center text-xs text-slate-600 dark:text-neutral-400">
          {labels.empty || "Hôm nay không có từ vựng nào!"}
        </p>
      ) : (
        <>
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-2xl font-black text-slate-900 dark:text-white break-words">
                {vocab.word}
              </span>
              <button
                type="button"
                onClick={handlePlayAudio}
                aria-label={labels.playAudio || "Phát âm"}
                aria-pressed={isPlaying}
                className="shrink-0 p-1.5 rounded-full text-cath-red-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/60 transition-colors"
              >
                {isPlaying ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
              </button>
            </div>
            {vocab.reading ? (
              <span className="text-sm font-semibold text-cath-red-700 dark:text-rose-400">
                {vocab.reading}
              </span>
            ) : null}
            {vocab.partOfSpeech ? (
              <span className="text-xs italic text-slate-500 dark:text-neutral-400">
                {vocab.partOfSpeech}
              </span>
            ) : null}
          </div>

          {vocab.meaningVi ? (
            <p className="text-sm font-semibold text-slate-800 dark:text-neutral-200">
              {vocab.meaningVi}
            </p>
          ) : null}

          {vocab.exampleSentence ? (
            <div className="rounded-xl bg-neutral-100 dark:bg-neutral-800/70 p-3 flex flex-col gap-1">
              <p className="text-sm text-slate-800 dark:text-neutral-100 leading-relaxed">
                {renderHighlightedSentence(vocab.exampleSentence, vocab.word)}
              </p>
              {vocab.exampleMeaningVi ? (
                <p className="text-xs text-slate-600 dark:text-neutral-400">
                  {vocab.exampleMeaningVi}
                </p>
              ) : null}
            </div>
          ) : null}

          {vocab.mode === "review" ? (
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleReview(false)}
                disabled={reviewedToday || !vocab.queueItemId || isReviewing}
                className="flex-1 h-9 rounded-xl text-xs font-bold border border-slate-200 dark:border-neutral-700 text-slate-700 dark:text-neutral-300 hover:bg-slate-50 dark:hover:bg-neutral-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {labels.forgot || "Chưa thuộc"}
              </button>
              <button
                type="button"
                onClick={() => handleReview(true)}
                disabled={reviewedToday || !vocab.queueItemId || isReviewing}
                className="flex-1 h-9 rounded-xl text-xs font-bold bg-cath-red-700 dark:bg-cath-red-600 text-white hover:bg-cath-red-800 dark:hover:bg-cath-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {labels.remembered || "Đã thuộc"}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {!isSaved ? (
                <button
                  type="button"
                  onClick={handleMarkKnown}
                  disabled={isKnown || isMarkingKnown}
                  className="h-9 px-3 rounded-xl text-xs font-bold border border-slate-200 dark:border-neutral-700 text-slate-700 dark:text-neutral-300 hover:bg-slate-50 dark:hover:bg-neutral-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {labels.known || "Đã biết"}
                </button>
              ) : null}
              {isSaved ? (
                <button
                  type="button"
                  disabled
                  className="h-9 px-3 rounded-xl text-xs font-bold border border-slate-200 dark:border-neutral-700 text-slate-400 dark:text-neutral-500 bg-slate-50 dark:bg-neutral-800/60 cursor-not-allowed"
                >
                  {labels.saved || "Đã lưu"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={isSaving}
                  className="h-9 px-3 rounded-xl text-xs font-bold bg-cath-red-700 dark:bg-cath-red-600 text-white hover:bg-cath-red-800 dark:hover:bg-cath-red-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {labels.save || "Lưu vào sổ tay Flashcard"}
                </button>
              )}
            </div>
          )}
        </>
      )}

      <Modal
        open={showLoginPrompt}
        onClose={() => setShowLoginPrompt(false)}
        title={labels.loginTitle || "Đăng nhập"}
        ariaLabel={labels.loginTitle || "Đăng nhập"}
        className="md:max-w-sm"
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowLoginPrompt(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800 transition-colors"
            >
              {labels.later || "Để sau"}
            </button>
            <button
              type="button"
              onClick={handleLoginToSave}
              className="px-4 py-2 rounded-xl text-sm font-bold bg-cath-red-700 dark:bg-cath-red-600 text-white hover:bg-cath-red-800 dark:hover:bg-cath-red-700 transition-colors"
            >
              {labels.login || "Đăng nhập"}
            </button>
          </div>
        }
      >
        <p className="text-sm text-slate-600 dark:text-neutral-300 leading-relaxed">
          {labels.loginMessage ||
            "Đăng nhập để lưu từ vựng này vào sổ tay Flashcard của bạn."}
        </p>
      </Modal>
    </div>
  )
}

export default DailyVocabWidget
