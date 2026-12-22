import React, { useEffect, useRef, useState } from "react"
import { CheckCircle2, RefreshCw, Volume2, XCircle } from "lucide-react"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import {
  useCheckLearningPathStepMutation,
  useGenerateCopySentenceMutation,
} from "../../api/learningPathApi"
import { LEARNING_PATH_MODES, learningPathErrorMessage } from "../../utils/learningPath"
import { playLearningPathAudio } from "./learningPathAudio"

const SMALL_BTN =
  "inline-flex items-center gap-1.5 rounded-full border border-border dark:border-darkBorder px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-neutral-300 hover:bg-itemHover dark:hover:bg-[#272727] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"

const INPUT =
  "w-full rounded-xl border border-border dark:border-darkBorder bg-white dark:bg-[#272727] px-4 py-3 text-lg text-[#111827] dark:text-white outline-none focus:ring-2 focus:ring-cath-red-700/50 disabled:opacity-70"

/** Tô đậm từ đang học trong câu mẫu. */
const Highlight = ({ sentence, word }) => {
  if (!word) return sentence
  const at = sentence.toLowerCase().indexOf(word.toLowerCase())
  if (at < 0) return sentence
  return (
    <>
      {sentence.slice(0, at)}
      <b className="text-cath-red-700 dark:text-red-400">{sentence.slice(at, at + word.length)}</b>
      {sentence.slice(at + word.length)}
    </>
  )
}

/**
 * Bước 2..4 — Chép từ, Chép câu, Nghe viết: gõ đáp án, BE chấm qua check-step (chưa đổi lịch ôn).
 * Chép câu thiếu câu ví dụ thì gọi AI sinh câu trước; AI lỗi thì cho bỏ qua bước.
 */
const LearningPathTypingStep = ({ step, source, wordKey, onDone, onSkip }) => {
  const { mode } = step
  const isSentence = mode === LEARNING_PATH_MODES.COPY_SENTENCE
  const isDictation = mode === LEARNING_PATH_MODES.DICTATION

  const [prompt, setPrompt] = useState(step.prompt || {})
  const [value, setValue] = useState("")
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [replays, setReplays] = useState(0)
  const startedAt = useRef(0)
  const inputRef = useRef(null)
  const nextRef = useRef(null)

  const [checkStep, { isLoading: checking }] = useCheckLearningPathStepMutation()
  const [generate, { isLoading: generating }] = useGenerateCopySentenceMutation()

  const speakPrompt = () =>
    playLearningPathAudio({ audioUrl: prompt.audioUrl, ttsText: prompt.ttsText || prompt.word, ttsLang: prompt.ttsLang })

  const loadSentence = async (forceRegenerate = false) => {
    setError(null)
    try {
      const data = await generate({ source, wordKey, forceRegenerate }).unwrap()
      setPrompt((p) => ({
        ...p,
        exampleSentence: data.sentence,
        exampleMeaningVi: data.translation,
        highlightWord: data.highlightWord || p.highlightWord,
      }))
      setValue("")
      inputRef.current?.focus()
    } catch (err) {
      setError(learningPathErrorMessage(err))
    }
  }

  useEffect(() => {
    startedAt.current = performance.now()
    if (isSentence && step.needsGeneratedSentence) loadSentence()
    if (isDictation) speakPrompt()
    inputRef.current?.focus()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy khi vào bước
  }, [])

  useEffect(() => {
    if (result) nextRef.current?.focus()
  }, [result])

  const submit = async () => {
    if (!value.trim() || checking || result) return
    setError(null)
    try {
      const data = await checkStep({
        source,
        wordKey,
        mode,
        userAnswer: value,
        audioReplayCount: replays,
      }).unwrap()
      setResult(data)
    } catch (err) {
      setError(learningPathErrorMessage(err))
    }
  }

  const finish = () =>
    onDone({
      stepOrder: step.stepOrder,
      mode,
      userAnswer: value,
      audioReplayCount: replays,
      reviewDurationMs: Math.round(performance.now() - startedAt.current),
      isCorrect: result?.isCorrect,
    })

  const sentenceMissing = isSentence && !prompt.exampleSentence

  return (
    <div className="flex flex-col items-center gap-5 text-center">
      {/* Đề bài theo chế độ */}
      {mode === LEARNING_PATH_MODES.COPY_WORD && (
        <div className="flex flex-col items-center gap-1">
          <p className="text-2xl font-semibold text-[#111827] dark:text-white">{prompt.meaningVi}</p>
          <p className="text-sm text-gray-500 dark:text-neutral-400">
            {[prompt.partOfSpeech, prompt.reading].filter(Boolean).join(" · ")}
          </p>
          {prompt.maskedHint && (
            <p className="mt-2 font-mono text-xl tracking-widest text-gray-500 dark:text-neutral-400">
              {prompt.maskedHint}
            </p>
          )}
        </div>
      )}

      {isSentence &&
        (generating ? (
          <p className="text-sm text-gray-500 dark:text-neutral-400">Đang tạo câu để chép…</p>
        ) : prompt.exampleSentence ? (
          <div className="flex flex-col items-center gap-1">
            <p lang="en" className="text-xl leading-relaxed text-[#111827] dark:text-white">
              <Highlight sentence={prompt.exampleSentence} word={prompt.highlightWord || prompt.word} />
            </p>
            {prompt.exampleMeaningVi && (
              <p className="text-sm text-gray-500 dark:text-neutral-400">{prompt.exampleMeaningVi}</p>
            )}
            {!result && (
              <button type="button" className={`${SMALL_BTN} mt-2`} onClick={() => loadSentence(true)}>
                <RefreshCw className="h-3.5 w-3.5" /> Đổi câu khác
              </button>
            )}
          </div>
        ) : null)}

      {isDictation && (
        <div className="flex flex-col items-center gap-2">
          <p className="text-sm text-gray-500 dark:text-neutral-400">Nghe và viết lại từ</p>
          <button
            type="button"
            className={SMALL_BTN}
            onClick={() => {
              setReplays((n) => n + 1)
              speakPrompt()
            }}
          >
            <Volume2 className="h-3.5 w-3.5" /> Nghe lại
          </button>
          {prompt.maskedHint && (
            <p className="font-mono text-xl tracking-widest text-gray-500 dark:text-neutral-400">
              {prompt.maskedHint}
            </p>
          )}
          {prompt.meaningVi && <p className="text-sm text-gray-500 dark:text-neutral-400">{prompt.meaningVi}</p>}
        </div>
      )}

      {/* Ô gõ đáp án */}
      {!sentenceMissing && (
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault()
              submit()
            }
          }}
          disabled={Boolean(result)}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          aria-label="Gõ đáp án"
          placeholder={isSentence ? "Gõ lại câu ở trên" : "Gõ từ"}
          className={INPUT}
        />
      )}

      {/* Kết quả chấm */}
      {result && (
        <div
          role="status"
          className={`flex w-full flex-col items-center gap-1 rounded-xl p-3 ${
            result.isCorrect
              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
              : "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
          }`}
        >
          <p className="flex items-center gap-1.5 font-semibold">
            {result.isCorrect ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
            {result.isCorrect ? "Chính xác!" : "Chưa đúng"}
            {typeof result.accuracyScore === "number" && (
              <span className="font-normal">· {Math.round(result.accuracyScore * 100)}%</span>
            )}
          </p>
          {!result.isCorrect && result.expectedAnswer && (
            <p lang="en" className="text-sm">
              Đáp án: <b>{result.expectedAnswer}</b>
            </p>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}

      <div className="flex flex-wrap justify-center gap-3">
        {result ? (
          <PillButton ref={nextRef} variant="primary" onClick={finish}>
            Tiếp tục
          </PillButton>
        ) : sentenceMissing && !generating ? (
          <>
            <PillButton variant="primary" onClick={() => loadSentence()}>
              Thử lại
            </PillButton>
            <PillButton variant="secondary" onClick={onSkip}>
              Bỏ qua bước này
            </PillButton>
          </>
        ) : (
          <PillButton variant="primary" onClick={submit} loading={checking} disabled={!value.trim() || generating}>
            Kiểm tra
          </PillButton>
        )}
      </div>
    </div>
  )
}

export default LearningPathTypingStep
