import React, { useEffect, useMemo, useRef, useState } from "react"
import { X } from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import PillButton from "@/shared/components/ui/buttons/PillButton"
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
import LearningPathStepper from "./LearningPathStepper"
import LearningPathSummary from "./LearningPathSummary"
import LearningPathTypingStep from "./LearningPathTypingStep"

const modeName = (mode) => MODE_OPTIONS.find((m) => m.value === mode)?.name || mode

// Thứ tự mặc định, hiện trên thanh bước trong lúc BE đang tạo chuỗi.
const DEFAULT_TRACK = [
  LEARNING_PATH_MODES.FLASHCARD,
  LEARNING_PATH_MODES.COPY_WORD,
  LEARNING_PATH_MODES.COPY_SENTENCE,
  LEARNING_PATH_MODES.DICTATION,
].map((mode) => ({ key: mode, mode, label: modeName(mode) }))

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

  const track = learningPath
    ? steps.map((s) => ({ key: s.stepOrder, mode: s.mode, label: modeName(s.mode) }))
    : DEFAULT_TRACK
  // Chưa có chuỗi: chưa bước nào đang làm; đã làm hết (lưu/tổng kết): mọi bước đã xong.
  const current = !learningPath ? -1 : saving || summary ? steps.length : index

  const displayWord = learningPath?.word || word

  return (
    <div className="flex flex-col gap-6">
      {/* Header dính trên cùng khi cuộn, trải sát 2 mép modal, ngăn với nội dung bằng 1 đường mảnh.
          Hàng tiêu đề [đệm | tiêu đề | nút đóng], 2 cột bên cùng rộng để tiêu đề nằm đúng giữa. */}
      <header className="sticky top-0 z-10 -mx-4 border-b border-slate-100 bg-white px-4 pb-4 pt-4 dark:border-[#2A2A2A] dark:bg-[#1A1A1A] md:-mx-5 md:px-5">
        <div className="grid grid-cols-[40px_minmax(0,1fr)_40px] items-center gap-2">
          <span aria-hidden="true" />
          <h2 className="flex min-w-0 items-center justify-center gap-2 text-lg leading-7">
            <span className="shrink-0 font-bold text-[#111827] dark:text-white">Học từ</span>
            {displayWord && (
              <span className="min-w-0 truncate rounded-full bg-[#FBEAEC] px-3 font-extrabold text-[#990011] dark:bg-[#3A1A1E] dark:text-red-300">
                {displayWord}
              </span>
            )}
          </h2>
          <IconButton type="button" variant="ghost" aria-label="Đóng" onClick={onClose}>
            <X />
          </IconButton>
        </div>
        {!createState.isError && track.length > 0 && (
          <div className="mt-4">
            <LearningPathStepper steps={track} current={current} />
          </div>
        )}
      </header>
      {renderBody()}
    </div>
  )

  function renderBody() {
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
      return (
        <p className="py-10 text-center text-sm text-gray-500 dark:text-neutral-400">Đang chuẩn bị bài ôn…</p>
      )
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

    const activeStep = steps[index]
    if (!activeStep) {
      return (
        <p className="py-10 text-center text-sm text-gray-500 dark:text-neutral-400">
          Từ này chưa có bài ôn nào khả dụng.
        </p>
      )
    }

    return activeStep.mode === LEARNING_PATH_MODES.FLASHCARD ? (
      <LearningPathFlashcardStep
        key={activeStep.stepOrder}
        prompt={activeStep.prompt || {}}
        onRate={({ rating, reviewDurationMs }) =>
          next({
            stepOrder: activeStep.stepOrder,
            mode: activeStep.mode,
            rating,
            reviewDurationMs,
          })
        }
      />
    ) : (
      <LearningPathTypingStep
        key={activeStep.stepOrder}
        step={activeStep}
        source={source}
        wordKey={wordKey}
        onDone={next}
        onSkip={() => next(null)}
      />
    )
  }
}

const LearningPathModal = ({ open, onClose, source, wordKey, word, onCompleted }) => (
  <Modal
    open={open}
    onClose={onClose}
    ariaLabel={word ? `Học từ ${word}` : "Học từ"}
    showCloseButton={false}
    bodyClassName="px-4 md:px-5"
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
