import React, { useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { LoadingSpinner } from "@/shared/components/ui/indicators"
import TablePagination from "../shared/TablePagination"
import StudentGradingCard from "./StudentGradingCard"
import StudentGradingFilterModal from "./StudentGradingFilterModal"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import StudentAssignmentDetailView from "../assignments/StudentAssignmentDetailView"
import { SlidersHorizontal } from "lucide-react"
import { useStudentGradingData } from "../../hooks/useStudentGradingData"

const StudentGradingTab = ({ id: classId }) => {
  const { t } = useLanguage()
  const filterT = t.courses.grading.filterModal
  const gradingT = t.courses.grading
  const { formatDateTime } = useTimezone()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const [showFilterModal, setShowFilterModal] = useState(false)
  const [nowMs] = useState(() => Date.now())

  const {
    activeTab,
    activeType,
    setStudentPage,
    handleTabChange,
    handleTypeChange,
    isLoading,
    isError,
    assignmentsError,
    quizzesError,
    retry,
    normalizedItems,
    visibleItems,
    totalItems,
    totalPages,
    activePage,
    STUDENT_PAGE_SIZE,
  } = useStudentGradingData({
    classId,
    gradingT,
    filterT,
    formatDateTime,
  })

  const handleActionClick = (item) => {
    if (!item.isActionable) return
    if (item.type === "assignment") {
      setSearchParams({ tab: "grading", assignmentId: item.id })
    } else {
      const isDone = item.status !== "pending" && item.status !== "overdue"
      const target = `/workspace/courses/class/${encodeURIComponent(classId)}/quiz/${encodeURIComponent(item.id)}/take${isDone ? '?step=result' : ''}`
      navigate(target)
    }
  }

  const assignmentId = searchParams.get("assignmentId")
  if (assignmentId) {
    return (
      <StudentAssignmentDetailView
        assignmentId={assignmentId}
        classId={classId}
        onBack={() => setSearchParams({ tab: "grading" })}
      />
    )
  }

  if (isLoading && normalizedItems.length === 0) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <LoadingSpinner />
      </div>
    )
  }

  const activeFilterCount = (activeTab !== "all" ? 1 : 0) + (activeType !== "all" ? 1 : 0)
  const DUE_SOON_WINDOW_MS = 48 * 60 * 60 * 1000
  const isQuizResultUnreleased = (item) =>
    item.type === "quiz" &&
    ["submitted", "late", "graded", "returned"].includes(item.status) &&
    (item.raw?.resultsReleased === false ||
      item.raw?.studentSubmission?.resultsReleased === false)
  const getCardStatusLabel = (item) => {
    if (isQuizResultUnreleased(item)) {
      return gradingT.notPublishedLabel || "Chưa công bố"
    }
    const remainingMs = item.dueDateMs - nowMs
    const isDueSoon =
      item.status === "pending" &&
      item.dueDateMs > 0 &&
      remainingMs > 0 &&
      remainingMs <= DUE_SOON_WINDOW_MS
    if (isDueSoon) {
      return gradingT.badgeUpcoming || "SẮP ĐẾN HẠN"
    }
    return item.statusLabel
  }

  return (
    <div className="space-y-6 pb-24">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-[#1A1A1A] dark:text-white">{gradingT.myGrades || t.courses?.classDetail?.gradingTitle || "Bài tập & Điểm số"}</h2>
        <div className="relative">
          <IconButton
            onClick={() => setShowFilterModal(true)}
            title={filterT.title}
            variant="outline"
            className="dark:border-[#3F3F3F]"
          >
            <SlidersHorizontal />
          </IconButton>
          {activeFilterCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[24px] h-[24px] bg-[#990011] dark:bg-[#B20514] text-white text-base font-bold rounded-full flex items-center justify-center border-[1.5px] border-white dark:border-[#1A1A1A] pointer-events-none z-10 px-1 leading-none shadow-sm">
              {activeFilterCount}
            </span>
          )}
        </div>
      </div>

      <StudentGradingFilterModal
        open={showFilterModal}
        onClose={() => setShowFilterModal(false)}
        activeStatus={activeTab}
        onStatusChange={handleTabChange}
        activeType={activeType}
        onTypeChange={handleTypeChange}
      />

      {isError && (
        <div role="alert" className="rounded-xl border border-border dark:border-[#3F3F3F] p-4 text-center">
          <p className="text-gray-700 dark:text-gray-300">{gradingT.studentListLoadError}</p>
          <button type="button" onClick={retry} className="mt-2 text-cath-red-700 dark:text-[#FF6B6B] underline cursor-pointer">
            {gradingT.retry}
          </button>
        </div>
      )}
      {!isError && (assignmentsError || quizzesError) && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300"
        >
          <span>
            {assignmentsError && quizzesError
              ? gradingT.studentListLoadError
              : assignmentsError
                ? gradingT.assignmentsLoadError || gradingT.studentListLoadError
                : gradingT.quizzesLoadError || gradingT.studentListLoadError}
          </span>
          <button
            type="button"
            onClick={retry}
            className="font-bold underline cursor-pointer"
          >
            {gradingT.retry}
          </button>
        </div>
      )}
      {visibleItems.length === 0 && !isError ? (
        <div className="bg-white dark:bg-[#1A1A1A] border border-gray-200 dark:border-[#3F3F3F] rounded-2xl p-12 text-center text-gray-500 dark:text-gray-400">
          {gradingT.noMatchingItems}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleItems.map((item) => (
            <StudentGradingCard
              key={`${item.type}-${item.id}`}
              type={item.type}
              typeLabel={item.type === "assignment" ? filterT.typeAssignment : filterT.typeQuiz}
              status={item.status}
              statusLabel={getCardStatusLabel(item)}
              title={item.title}
              duration={item.duration}
              questionCount={item.questionCount}
              timeRemainingText={item.timeRemainingText}
              deadlineText={item.deadlineText}
              score={item.scoreText}
              footerText={item.footerText}
              actionText={item.actionText}
              isActionable={item.isActionable}
              onAction={() => handleActionClick(item)}
            />
          ))}
        </div>
      )}

      {totalItems > STUDENT_PAGE_SIZE && (
        <TablePagination
          currentPage={activePage}
          totalPages={totalPages}
          totalCount={totalItems}
          limit={STUDENT_PAGE_SIZE}
          onPageChange={setStudentPage}
          t={t}
        />
      )}
    </div>
  )
}

export default StudentGradingTab
