import React from "react"
import FluentCard from "@/shared/components/ui/FluentCard"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { ArrowRight, Clock, List } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"

/**
 * Thẻ hiển thị thông tin bài tập/bài kiểm tra cho học viên
 */
const StudentGradingCard = ({
  status,
  statusLabel,
  title,
  typeLabel,
  type,
  duration,
  questionCount,
  timeRemainingText,
  deadlineText,
  score,
  footerText,
  actionText,
  isActionable,
  onAction,
}) => {
  const { t } = useLanguage()
  const gradingT = t?.courses?.grading || {}

  const isOverdue = status === "overdue"
  const isUpcoming = status === "upcoming"
  const isPending = status === "pending"
  const isActionDisabled = isActionable === undefined
    ? (isOverdue || isUpcoming)
    : !isActionable
  const isClosedOverdue = isOverdue && isActionDisabled

  // Màu sắc badge trạng thái: mỗi trạng thái một tone (>= 4.5:1).
  let statusBadgeClasses = "bg-gray-100 dark:bg-[#2A2A2A] text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-[#3F3F3F]" // pending
  if (isOverdue) {
    statusBadgeClasses = "bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/40"
  } else if (isUpcoming) {
    statusBadgeClasses = "bg-sky-50 dark:bg-sky-950/30 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-900/40"
  } else if (status === "submitted" || status === "late") {
    statusBadgeClasses = status === "late"
      ? "bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40"
      : "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40"
  } else if (status === "graded" || status === "returned") {
    statusBadgeClasses = "bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/40"
  }

  // Màu sắc badge loại bài
  const typeBadgeClasses = type === "quiz"
    ? "bg-purple-50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-900/40"
    : "bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-900/40"

  return (
    <FluentCard
      className={`relative flex h-full flex-col justify-between space-y-4 ${
        isClosedOverdue ? "bg-gray-50 dark:bg-[#1A1A1A]/80 opacity-90" : "bg-white dark:bg-[#1A1A1A]"
      } border border-border dark:border-[#3F3F3F] transition-all duration-300 hover:shadow-lg`}
    >
      {/* Status Badges */}
      <div className="flex flex-wrap gap-2">
        {typeLabel && (
          <span className={`inline-block px-2.5 py-1 text-xs font-semibold rounded-full ${typeBadgeClasses}`}>
            {typeLabel}
          </span>
        )}
        <span
          className={`inline-block px-2.5 py-1 text-xs font-semibold rounded-full ${statusBadgeClasses}`}
        >
          {statusLabel}
        </span>
      </div>

      {/* Title */}
      <h3
        className={`text-lg font-bold line-clamp-2 ${isClosedOverdue ? "text-gray-500 dark:text-gray-400" : "text-gray-900 dark:text-white"}`}
        title={title}
      >
        {title}
      </h3>

      {/* Meta Info */}
      <div className="flex flex-col gap-2.5 mb-6">
        {duration != null && String(duration) !== "0" && (
          <div className="flex items-center gap-2.5 text-sm font-medium text-gray-500 dark:text-gray-400">
            <Clock size={16} className="text-gray-400" />
            <span>
              {gradingT.minsLabel ? gradingT.minsLabel.replace("{{mins}}", duration) : `${duration} phút`}
            </span>
          </div>
        )}
        {questionCount != null && String(questionCount) !== "0" && (
          <div className="flex items-center gap-2.5 text-sm font-medium text-gray-500 dark:text-gray-400">
            <List size={16} className="text-gray-400" />
            <span>
              {gradingT.questionsLabel ? gradingT.questionsLabel.replace("{{count}}", questionCount) : `${questionCount} Câu hỏi`}
            </span>
          </div>
        )}
      </div>

      <div className="border-t border-gray-100 dark:border-[#3F3F3F] mt-auto" />

      {/* Footer Info & Action */}
      <div className="flex items-center justify-between pt-2 h-[48px]">
        <div className="flex flex-col justify-center">
          {isPending && (
            <span className="text-red-700 dark:text-red-300 font-semibold text-sm">
              {timeRemainingText}
            </span>
          )}
          {isUpcoming && (
            <span className="text-sky-700 dark:text-sky-400 font-medium text-sm">
              {timeRemainingText || deadlineText}
            </span>
          )}
          {isOverdue && (
            <span className="text-gray-600 dark:text-gray-300 font-medium text-sm">
              {deadlineText}
            </span>
          )}
          {(status === "submitted" || status === "late" || status === "graded") && (
            <span className="text-gray-500 dark:text-gray-400 font-medium text-sm">
              {footerText || gradingT.studentTab?.pendingGrading || "Chờ chấm điểm"}
            </span>
          )}
          {status === "returned" && (
            <div className="flex items-baseline gap-1.5">
              <span className="text-blue-700 dark:text-blue-300 text-2xl font-black tracking-tight leading-none">
                {score !== null ? score : "—"}
              </span>
              <span className="text-gray-400 text-sm font-bold tracking-wider capitalize">
                {t?.courses?.quiz?.points || gradingT.thGrade || "Điểm"}
              </span>
            </div>
          )}
        </div>

        <div className="pr-12">
          <PillButton
            onClick={isActionDisabled ? undefined : onAction}
            disabled={isActionDisabled}
            variant={isActionDisabled ? "secondary-no-outline" : "primary"}
            className="min-w-[110px] font-bold"
            endIcon={!isActionDisabled ? <ArrowRight size={16} strokeWidth={3} /> : undefined}
          >
            {actionText}
          </PillButton>
        </div>
      </div>
    </FluentCard>
  )
}

export default StudentGradingCard
