import React, { useMemo, useState } from "react"
import { pickRandom } from "../../utils/reviewTyping"
import { newUuid } from "../../utils/learningPath"
import { useSubmitSystemReviewMutation } from "../../api/vocabularyReviewApi"
import ReviewModePicker from "./ReviewModePicker"
import ReviewWordPicker from "./ReviewWordPicker"
import ReviewSummary from "./ReviewSummary"
import ReviewTypingRound from "./ReviewTypingRound"
import VocabularyReviewModal from "../vocabulary-notebook/VocabularyReviewModal"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { MODE_OPTIONS, PAUSED_TYPING_MODES, REVIEW_MODES, supportsMode } from "./reviewConfig"

const VocabularyReview = ({ words = [], onExit, onPlayAudio }) => {
  const [mode, setMode] = useState(REVIEW_MODES.COPY_WORD)
  const [round, setRound] = useState(null) // { items, mode, key }
  const [result, setResult] = useState(null)
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  // Số kết quả đã ghi / ghi lỗi lên /vocabulary-state/review trong lượt hiện tại.
  const [saveStats, setSaveStats] = useState({ saved: 0, failed: 0 })
  const [submitReview] = useSubmitSystemReviewMutation()

  // Ghi 1 kết quả; lỗi không chặn lượt ôn, chỉ đếm để báo ở màn tổng kết.
  const saveResult = ({ word, mode: m, rating, userAnswer, reviewDurationMs }) => {
    // Chỉ từ Word Atlas (có slug) mới có lịch ôn để ghi; thẻ Gia sư AI (zh) chưa có API ôn ở đây.
    const sourceWordKey = word?.slug
    if (!sourceWordKey || !round) return
    const isFlashcard = m === REVIEW_MODES.FLASHCARD
    submitReview({
      sourceWordKey,
      mode: m,
      sessionId: round.sessionId,
      rating,
      // Thẻ ghi nhớ: "Đã nhớ" là đúng; chế độ gõ: gõ xong (không bỏ qua) là đúng, BE chấm lại theo userAnswer.
      isCorrect: isFlashcard ? rating >= 3 : rating >= 2,
      ...(isFlashcard ? {} : { userAnswer }),
      hintUsed: m !== REVIEW_MODES.FLASHCARD && rating === 1,
      audioReplayCount: 0,
      reviewDurationMs,
      clientRequestId: newUuid(),
    })
      .unwrap()
      .then(() => setSaveStats((s) => ({ ...s, saved: s.saved + 1 })))
      .catch(() => setSaveStats((s) => ({ ...s, failed: s.failed + 1 })))
  }

  const pool = useMemo(() => words.filter((w) => supportsMode(w, mode)), [words, mode])

  const toggleWord = (id) =>
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  // Số từ đã chọn còn hợp với chế độ hiện tại; chưa chọn từ nào thì không cho bắt đầu.
  const selectedCount = pool.filter((w) => selectedIds.has(w.id)).length

  // Lượt ôn gồm đúng các từ đã chọn, xáo thứ tự.
  const start = (m = mode) => {
    const chosen = words.filter((w) => supportsMode(w, m) && selectedIds.has(w.id))
    const items = pickRandom(chosen, chosen.length)
    if (!items.length) return
    setResult(null)
    setSaveStats({ saved: 0, failed: 0 })
    setRound({ items, mode: m, key: Date.now(), sessionId: newUuid() })
  }

  const backToPicker = () => {
    setRound(null)
    setResult(null)
  }

  const isFlashcardRound = round?.mode === REVIEW_MODES.FLASHCARD

  return (
    <div className="flex flex-1 flex-col p-4">
      {/* Thẻ ghi nhớ mở modal lật thẻ đè lên màn chọn chế độ; đóng modal là về màn chọn. */}
      <VocabularyReviewModal
        key={round?.key}
        open={isFlashcardRound}
        words={isFlashcardRound ? round.items : []}
        onClose={backToPicker}
        onPlayAudio={onPlayAudio}
        onMark={(word, kind, reviewDurationMs) =>
          saveResult({
            word,
            mode: REVIEW_MODES.FLASHCARD,
            rating: kind === "mastered" ? 3 : 1,
            reviewDurationMs,
          })
        }
      />
      {result ? (
        <ReviewSummary
          result={result}
          saveStats={saveStats}
          onBack={backToPicker}
          onAgain={() => start(round.mode)}
        />
      ) : round && PAUSED_TYPING_MODES.has(round.mode) ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-border dark:border-darkBorder bg-white dark:bg-[#1A1A1A] px-5 py-10 text-center">
          <p className="text-base font-semibold text-[#111827] dark:text-white">
            {MODE_OPTIONS.find((m) => m.value === round.mode)?.name}
          </p>
          <p className="text-sm text-gray-500 dark:text-neutral-400">Chế độ này đang tạm ẩn, sẽ mở lại sau.</p>
          <PillButton variant="secondary" onClick={backToPicker}>
            Chọn chế độ khác
          </PillButton>
        </div>
      ) : round && !isFlashcardRound ? (
        <ReviewTypingRound
          key={round.key}
          mode={round.mode}
          items={round.items}
          onExit={backToPicker}
          onDone={setResult}
          onItemResult={({ item, mode: m, rating, userAnswer, reviewDurationMs }) =>
            saveResult({ word: item, mode: m, rating, userAnswer, reviewDurationMs })
          }
        />
      ) : (
        <ReviewModePicker
          mode={mode}
          onModeChange={setMode}
          poolSize={selectedCount}
          wordPicker={
            <ReviewWordPicker
              words={pool}
              selectedIds={selectedIds}
              onToggle={toggleWord}
              onSelectAll={() => setSelectedIds((prev) => new Set([...prev, ...pool.map((w) => w.id)]))}
              onClear={() => setSelectedIds(new Set())}
            />
          }
          onStart={() => start()}
          onExit={onExit}
        />
      )}
    </div>
  )
}

export default VocabularyReview
