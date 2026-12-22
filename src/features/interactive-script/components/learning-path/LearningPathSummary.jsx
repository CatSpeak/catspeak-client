import React from "react"
import { CheckCircle2, XCircle } from "lucide-react"
import { RATING_LABELS } from "../../utils/learningPath"
import { MODE_OPTIONS } from "../vocabulary-review/reviewConfig"

const modeName = (mode) => MODE_OPTIONS.find((m) => m.value === mode)?.name || mode

const formatNextReview = (iso) => {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString("vi-VN", { dateStyle: "medium", timeStyle: "short" })
}

/** Tổng kết sau `complete`: mức nhớ chung, lịch ôn kế tiếp, kết quả từng bước. */
const LearningPathSummary = ({ word, result }) => {
  const nextReview = formatNextReview(result.nextReviewAt)

  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <p lang="en" className="text-3xl font-bold text-[#111827] dark:text-white">
        {word}
      </p>
      <p className="text-base text-[#111827] dark:text-white">
        Mức nhớ: <b>{RATING_LABELS[result.overallRating] || result.overallRating}</b>
      </p>
      {nextReview && (
        <p className="text-sm text-gray-500 dark:text-neutral-400">Ôn lại vào {nextReview}</p>
      )}

      <ul className="flex w-full flex-col divide-y divide-border dark:divide-darkBorder rounded-xl border border-border dark:border-darkBorder text-left">
        {(result.stepOutcomes || []).map((s) => (
          <li key={s.stepOrder} className="flex items-center gap-2 px-3 py-2 text-sm">
            {s.isCorrect ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            )}
            <span className="flex-1 text-[#111827] dark:text-white">{modeName(s.mode)}</span>
            {typeof s.accuracyScore === "number" && (
              <span className="text-gray-500 dark:text-neutral-400">{Math.round(s.accuracyScore * 100)}%</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

export default LearningPathSummary
