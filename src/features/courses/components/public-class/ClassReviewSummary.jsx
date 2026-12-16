import React from "react"
import { Star } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGetReviewSummaryQuery } from "@/store/api/reviewApi"

const ClassReviewSummary = ({ classId }) => {
  const { t } = useLanguage()
  const rv = t?.profile?.review || {}
  const { data: summary } = useGetReviewSummaryQuery(classId, {
    skip: !classId,
  })

  const average = summary?.averageScore
  const count = summary?.reviewCount ?? 0

  if (!average || count === 0) return null

  return (
    <div className="flex flex-wrap items-center gap-x-2">
      <span className="text-sm text-slate-900 dark:text-white">
        {Number(average).toFixed(1)}
      </span>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            size={16}
            aria-hidden="true"
            className={
              star <= Math.round(Number(average))
                ? "fill-amber-400 text-amber-400"
                : "fill-gray-200 dark:fill-[#333333] text-gray-200 dark:text-[#333333]"
            }
          />
        ))}
      </div>
      <span className="text-xs text-secondary">
        {(rv.reviewCount || "({count} đánh giá)").replace(
          "{count}",
          String(count),
        )}
      </span>
    </div>
  )
}

export default ClassReviewSummary
