import React, { useEffect, useRef, useState } from "react"
import { Volume2 } from "lucide-react"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { RATING_LABELS } from "../../utils/learningPath"
import { playLearningPathAudio } from "./learningPathAudio"

const SPEAK_BTN =
  "inline-flex items-center gap-1.5 rounded-full border border-border dark:border-darkBorder px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-neutral-300 hover:bg-itemHover dark:hover:bg-[#272727] cursor-pointer"

/** Bước 1 — Flash card: xem từ, lật xem nghĩa, tự đánh giá 1..4. */
const LearningPathFlashcardStep = ({ prompt, onRate }) => {
  const [flipped, setFlipped] = useState(false)
  // Mốc bắt đầu bước để tính reviewDurationMs (đặt sau khi render, không gọi hàm thời gian lúc render).
  const startedAt = useRef(0)
  useEffect(() => {
    startedAt.current = performance.now()
  }, [])

  const meta = [prompt.partOfSpeech, prompt.level].filter(Boolean).join(" · ")

  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <div className="flex flex-col items-center gap-1">
        <p lang="en" className="text-4xl font-bold text-[#111827] dark:text-white">
          {prompt.word}
        </p>
        {prompt.reading && <p className="text-sm text-gray-500 dark:text-neutral-400">{prompt.reading}</p>}
        {meta && <p className="text-xs italic text-gray-500 dark:text-neutral-400">{meta}</p>}
      </div>

      <button
        type="button"
        className={SPEAK_BTN}
        onClick={() => playLearningPathAudio({ audioUrl: prompt.audioUrl, ttsText: prompt.word })}
      >
        <Volume2 className="h-3.5 w-3.5" /> Phát âm
      </button>

      {flipped ? (
        <>
          <div className="flex w-full flex-col gap-2 rounded-xl border border-border dark:border-darkBorder p-4 text-left">
            {prompt.meaningVi && (
              <p className="text-lg font-semibold text-[#111827] dark:text-white">{prompt.meaningVi}</p>
            )}
            {prompt.primaryDefinitionEn && (
              <p lang="en" className="text-sm text-gray-600 dark:text-neutral-300">
                {prompt.primaryDefinitionEn}
              </p>
            )}
            {prompt.exampleSentence && (
              <div className="mt-1 border-t border-border dark:border-darkBorder pt-2 text-sm">
                <p lang="en" className="italic text-[#111827] dark:text-white">
                  {prompt.exampleSentence}
                </p>
                {prompt.exampleMeaningVi && (
                  <p className="text-gray-500 dark:text-neutral-400">{prompt.exampleMeaningVi}</p>
                )}
              </div>
            )}
          </div>

          <div className="flex w-full flex-col gap-2">
            <p className="text-sm text-gray-500 dark:text-neutral-400">Bạn nhớ từ này thế nào?</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[1, 2, 3, 4].map((rating) => (
                <PillButton
                  key={rating}
                  variant={rating >= 3 ? "primary" : "secondary"}
                  fullWidth
                  onClick={() =>
                    onRate({ rating, reviewDurationMs: Math.round(performance.now() - startedAt.current) })
                  }
                >
                  {RATING_LABELS[rating]}
                </PillButton>
              ))}
            </div>
          </div>
        </>
      ) : (
        <PillButton variant="primary" onClick={() => setFlipped(true)}>
          Lật thẻ xem nghĩa
        </PillButton>
      )}
    </div>
  )
}

export default LearningPathFlashcardStep
