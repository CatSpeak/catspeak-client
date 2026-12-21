import React, { useMemo, useState } from "react"
import { pickRandom } from "../../utils/reviewTyping"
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
    setRound({ items, mode: m, key: Date.now() })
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
      />
      {result ? (
        <ReviewSummary result={result} onBack={backToPicker} onAgain={() => start(round.mode)} />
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
