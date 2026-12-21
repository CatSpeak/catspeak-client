import React, { useEffect, useMemo, useRef, useState } from "react"
import Modal from "@/shared/components/ui/Modal"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import ProgressBar from "@/shared/components/ui/ProgressBar"
import { useCompleteLearningPathMutation, useCreateLearningPathMutation } from "../../api/learningPathApi"
import {
  buildCompleteSteps,
  LEARNING_PATH_MODES,
  learningPathErrorMessage,
  newClientRequestId,
  runnableSteps,
} from "../../utils/learningPath"
import { MODE_OPTIONS, stopSpeaking } from "../vocabulary-review/reviewConfig"
import LearningPathFlashcardStep from "./LearningPathFlashcardStep"
import LearningPathSummary from "./LearningPathSummary"
import LearningPathTypingStep from "./LearningPathTypingStep"

const modeName = (mode) => MODE_OPTIONS.find((m) => m.value === mode)?.name || mode

/**
 * Ôn tuần tự 4 bước cho 1 từ: Flash card -> Chép từ -> Chép câu -> Nghe viết.
 * Tạo chuỗi (word-learningPath) -> làm từng bước (check-step) -> chốt 1 lần (complete).
 *
 * @param {"system"|"notebook"} source  nguồn từ (xem LEARNING_PATH_SOURCE)
 * @param {string|number} wordKey        sourceWordKey (system) hoặc vocabularyId (notebook)
 * @param {(result) => void} onCompleted gọi sau khi BE đã cập nhật lịch ôn
 */
const LearningPathContent = ({ source, wordKey, word, onCompleted, onClose }) => {
  const [createPath, createState] = useCreateLearningPathMutation()
  const [completePath, completeState] = useCompleteLearningPathMutation()

  const [learningPath, setLearningPath] = useState(null)
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState([])
  const [summary, setSummary] = useState(null)
  const [saving, setSaving] = useState(false)
  // Giữ nguyên khi thử lại `complete` để BE trả isDuplicate thay vì tăng lịch 2 lần.
  const clientRequestId = useRef(newClientRequestId())

  const steps = useMemo(() => runnableSteps(learningPath?.steps), [learningPath])

  const start = () => {
    createPath({ source, wordKey })
      .unwrap()
      .then(setLearningPath)
      .catch(() => {})
  }

  useEffect(() => {
    start()
    return () => stopSpeaking()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ tạo chuỗi 1 lần khi mở
  }, [])

  const finish = (allResults) => {
    completePath({
      source,
      wordKey,
      sessionId: learningPath.drillSessionId,
      clientRequestId: clientRequestId.current,
      steps: buildCompleteSteps(allResults),
    })
      .unwrap()
      .then((data) => {
        setSummary(data)
        onCompleted?.(data)
      })
      .catch(() => {})
  }

  const next = (result) => {
    const allResults = result ? [...results, result] : results
    setResults(allResults)
    if (index + 1 < steps.length) {
      setIndex((i) => i + 1)
      return
    }
    setSaving(true)
    finish(allResults)
  }

  if (createState.isError) {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-center">
        <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">
          {learningPathErrorMessage(createState.error)}
        </p>
        <div className="flex gap-3">
          {createState.error?.status !== 404 && (
            <PillButton variant="primary" onClick={start}>
              Thử lại
            </PillButton>
          )}
          <PillButton variant="secondary" onClick={onClose}>
            Đóng
          </PillButton>
        </div>
      </div>
    )
  }

  if (!learningPath) {
    return <p className="py-10 text-center text-sm text-gray-500 dark:text-neutral-400">Đang chuẩn bị bài ôn…</p>
  }

  if (summary) {
    return (
      <div className="flex flex-col gap-5">
        <LearningPathSummary word={learningPath.word || word} result={summary} />
        <PillButton variant="primary" fullWidth onClick={onClose}>
          Xong
        </PillButton>
      </div>
    )
  }

  // Đã làm hết bước, đang chốt kết quả (hoặc chốt lỗi cần thử lại).
  if (saving) {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-center">
        {completeState.isError ? (
          <>
            <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">
              {learningPathErrorMessage(completeState.error)}
            </p>
            <PillButton variant="primary" onClick={() => finish(results)}>
              Lưu lại kết quả
            </PillButton>
          </>
        ) : (
          <p className="text-sm text-gray-500 dark:text-neutral-400">Đang lưu kết quả…</p>
        )}
      </div>
    )
  }

  const step = steps[index]
  if (!step) {
    return (
      <p className="py-10 text-center text-sm text-gray-500 dark:text-neutral-400">
        Từ này chưa có bài ôn nào khả dụng.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold text-[#111827] dark:text-white">{modeName(step.mode)}</span>
          <span className="text-gray-500 dark:text-neutral-400">
            Bước {index + 1}/{steps.length}
          </span>
        </div>
        <ProgressBar
          progress={(index / steps.length) * 100}
          heightClass="h-2"
          trackColorClass="bg-slate-200 dark:bg-[#2A2A2A]"
        />
      </div>

      {step.mode === LEARNING_PATH_MODES.FLASHCARD ? (
        <LearningPathFlashcardStep
          key={step.stepOrder}
          prompt={step.prompt || {}}
          onRate={({ rating, reviewDurationMs }) =>
            next({ stepOrder: step.stepOrder, mode: step.mode, rating, reviewDurationMs })
          }
        />
      ) : (
        <LearningPathTypingStep
          key={step.stepOrder}
          step={step}
          source={source}
          wordKey={wordKey}
          onDone={next}
          onSkip={() => next(null)}
        />
      )}
    </div>
  )
}

const LearningPathModal = ({ open, onClose, source, wordKey, word, onCompleted }) => (
  <Modal
    open={open}
    onClose={onClose}
    title={word ? `Học từ: ${word}` : "Học từ"}
    description="Thẻ ghi nhớ → Chép từ → Chép câu → Nghe viết"
    className="z-[2000] md:max-w-lg"
  >
    {open && wordKey != null && (
      <LearningPathContent
        key={`${source}:${wordKey}`}
        source={source}
        wordKey={wordKey}
        word={word}
        onCompleted={onCompleted}
        onClose={onClose}
      />
    )}
  </Modal>
)

export default LearningPathModal
