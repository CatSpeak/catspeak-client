import React, { useMemo, useState } from "react"
import { mockReviewWords } from "../../mock/mockReviewWords"
import { pickRandom } from "../../utils/reviewTyping"
import ReviewModePicker from "./ReviewModePicker"
import ReviewSummary from "./ReviewSummary"
import ReviewTypingRound from "./ReviewTypingRound"
import VocabularyReviewModal from "../vocabulary-notebook/VocabularyReviewModal"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { MODE_OPTIONS, PAUSED_TYPING_MODES, REVIEW_MODES, ROUND_SIZE, supportsMode } from "./reviewConfig"

const VocabularyReview = ({ words = mockReviewWords, onExit, onPlayAudio }) => {
  const [mode, setMode] = useState(REVIEW_MODES.WORD)
  const [round, setRound] = useState(null) // { items, mode, key }
  const [result, setResult] = useState(null)
  const [lastResult, setLastResult] = useState(null)

  const pool = useMemo(() => words.filter((w) => supportsMode(w, mode)), [words, mode])

  const start = (m = mode) => {
    const items = pickRandom(
      words.filter((w) => supportsMode(w, m)),
      ROUND_SIZE,
    )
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
          onDone={(r) => {
            setResult(r)
            setLastResult(r)
          }}
        />
      ) : (
        <ReviewModePicker
          mode={mode}
          onModeChange={setMode}
          poolSize={pool.length}
          lastResult={lastResult}
          onStart={() => start()}
          onExit={onExit}
        />
      )}
    </div>
  )
}

export default VocabularyReview
