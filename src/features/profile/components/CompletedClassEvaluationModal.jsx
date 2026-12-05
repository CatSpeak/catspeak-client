import React, { useState } from "react"
import { useNavigate } from "react-router-dom"
import { CheckCircle2, Coins, Share2, Trophy } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import Modal from "@/shared/components/ui/Modal"
import Avatar from "@/shared/components/ui/Avatar"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import ViewEvaluationModal from "@/features/courses/components/ViewEvaluationModal"
import TeacherEvaluationModal from "@/features/courses/components/TeacherEvaluationModal"

const CompletedClassEvaluationModal = ({
  open,
  onClose,
  classItem,
  onOpenShare,
}) => {
  const { t } = useLanguage()
  const { formatDate } = useTimezone()
  const navigate = useNavigate()
  const detailT = t?.profile?.review?.detailModal || {}

  const [viewMode, setViewMode] = useState(null)
  const [teacherModalOpen, setTeacherModalOpen] = useState(false)

  const hasClassReview = Boolean(classItem?.hasClassReview ?? classItem?.isReviewed)
  const hasTeacherReview = Boolean(classItem?.hasTeacherReview)
  const className = classItem?.courseName || classItem?.name || classItem?.title || ""
  const teacherName =
    classItem?.teacher?.name || classItem?.teacher?.fullName || detailT.defaultTeacherName || "Giảng viên"
  const teacherAvatar =
    classItem?.teacher?.avatarImageUrl ||
    classItem?.teacher?.avatarUrl ||
    classItem?.teacher?.avatar
  const completedAt = classItem?.completedAtUtc || classItem?.completedAt

  const reviewedCount = Number(hasClassReview) + Number(hasTeacherReview)

  const rewardBanner =
    reviewedCount === 0
      ? detailT.reward0 ||
        "Đánh giá khóa học và giảng viên để nhận ngay 100 điểm thưởng CatSpeak!"
      : reviewedCount === 1
        ? detailT.reward1 ||
          "+50 điểm đã nhận! Hoàn tất đánh giá còn lại để nhận thêm +50 điểm nữa nhé!"
        : detailT.reward2 || "+100 điểm thưởng đã nhận trọn vẹn vào ví CatSpeak!"

  // Only one Modal may stay mounted at a time, otherwise Escape closes both
  // layers and the nested review loses its class context. Resetting during
  // render keeps the nested state in sync with `open` without an effect.
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (!open) {
      setViewMode(null)
      setTeacherModalOpen(false)
    }
  }

  const formatCompletedDate = (value) => {
    if (!value) return "—"
    const formatted = formatDate?.(String(value))
    return formatted || String(value)
  }

  const goClassReview = () => {
    const id = classItem?.id
    if (!id) return
    onClose?.()
    navigate(`/workspace/learning/class/${id}/review`)
  }

  const openTeacherReview = () => {
    setTeacherModalOpen(true)
  }

  const handleShare = () => {
    onClose?.()
    onOpenShare?.(classItem)
  }

  const courseScore = classItem?.classReviewScore
  const teacherScore = classItem?.teacherReviewScore

  return (
    <>
      <Modal
        open={open && !teacherModalOpen && !viewMode}
        onClose={onClose}
        showCloseButton={false}
        fullScreenOnMobile={false}
        ariaLabel={(detailT.title || "Chúc mừng bạn đã hoàn thành {name}!").replace(
          "{name}",
          className,
        )}
        className="max-h-[92vh] w-full max-w-2xl rounded-3xl border border-gray-100 bg-white dark:border-[#3F3F3F] dark:bg-[#1A1A1A]"
        bodyClassName="p-0 !mb-0 overflow-y-auto"
      >
        <div className="p-5 sm:p-6">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 dark:bg-amber-500/10">
              <Trophy className="h-7 w-7 text-amber-500" strokeWidth={2.2} />
            </div>
            <h2 className="mt-3 text-lg font-bold leading-snug tracking-tight text-gray-900 dark:text-white sm:text-xl">
              {(detailT.title || "Chúc mừng bạn đã hoàn thành {name}!").replace(
                "{name}",
                className,
              )}
            </h2>
            <p className="mt-1.5 max-w-md text-xs text-gray-500 dark:text-gray-400 sm:text-sm">
              {detailT.description ||
                "Bạn có thể chia sẻ thành tích này lên trang cá nhân như một chứng thực hoàn thành khóa học."}
            </p>
          </div>

          {/* Teacher + completion date */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#fff1f2] px-4 py-3 dark:bg-[#FF6B6B]/10">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar src={teacherAvatar} name={teacherName} size={40} />
              <div className="min-w-0">
                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                  {detailT.teacher || "Giảng viên"}
                </p>
                <p className="truncate text-sm font-bold text-gray-900 dark:text-white">
                  {teacherName}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                {detailT.completedDate || "Ngày hoàn thành"}
              </p>
              <span className="mt-0.5 inline-flex rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-gray-700 shadow-sm dark:bg-[#2A2A2A] dark:text-gray-200">
                {formatCompletedDate(completedAt)}
              </span>
            </div>
          </div>

          {/* Reward banner */}
          <div
            className={`mt-3 flex items-start gap-2.5 rounded-2xl px-4 py-3 text-xs font-medium sm:text-sm ${
              reviewedCount === 2
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                : "bg-[#fff1f2] text-[#990011] dark:bg-[#FF6B6B]/10 dark:text-[#FF8A8A]"
            }`}
          >
            <Coins size={18} className="mt-0.5 shrink-0" />
            <span>{rewardBanner}</span>
          </div>

          <div className="mt-4 space-y-3">
            {/* Course review block */}
            <div
              className={`rounded-2xl border p-3.5 sm:p-4 ${
                !hasClassReview && hasTeacherReview
                  ? "border-amber-200 bg-amber-50/40 ring-1 ring-amber-100 dark:border-amber-500/30 dark:bg-amber-500/5 dark:ring-amber-500/10"
                  : "border-gray-100 dark:border-[#3F3F3F]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                    {detailT.courseReviewTitle || "Đánh giá khóa học"}
                  </h3>
                  {hasClassReview && courseScore != null && (
                    <span className="text-xs font-bold text-amber-500">
                      {Number(courseScore)}/5 ★
                    </span>
                  )}
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    hasClassReview
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                      : "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
                  }`}
                >
                  • {hasClassReview ? detailT.reviewed || "Đã đánh giá" : detailT.notReviewed || "Chưa đánh giá"}
                </span>
              </div>

              <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400 sm:text-sm">
                {hasClassReview
                  ? detailT.courseReviewedNote || "Bạn đã gửi đánh giá khóa học này."
                  : detailT.courseNotReviewedDesc ||
                    "Bạn chưa chia sẻ cảm nhận về khóa học này."}
              </p>

              <div className="mt-3">
                {hasClassReview ? (
                  <PillButton
                    variant="secondary"
                    onClick={() => setViewMode("class")}
                    className="w-full sm:w-auto"
                    startIcon={<CheckCircle2 size={16} />}
                  >
                    {detailT.viewReview || "Xem đánh giá"}
                  </PillButton>
                ) : (
                  <PillButton
                    variant="primary"
                    onClick={goClassReview}
                    className="w-full sm:w-auto"
                    endIcon={<span aria-hidden="true">›</span>}
                  >
                    {detailT.reviewCourseBtn || "Đánh giá khóa học"}
                  </PillButton>
                )}
              </div>
            </div>

            {/* Teacher review block */}
            <div
              className={`rounded-2xl border p-3.5 sm:p-4 ${
                hasClassReview && !hasTeacherReview
                  ? "border-amber-200 bg-amber-50/40 ring-1 ring-amber-100 dark:border-amber-500/30 dark:bg-amber-500/5 dark:ring-amber-500/10"
                  : "border-gray-100 dark:border-[#3F3F3F]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                    {detailT.teacherReviewTitle || "Đánh giá giảng viên"}
                  </h3>
                  {hasTeacherReview && teacherScore != null && (
                    <span className="text-xs font-bold text-amber-500">
                      {Number(teacherScore)}/5 ★
                    </span>
                  )}
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    hasTeacherReview
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                      : "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
                  }`}
                >
                  • {hasTeacherReview ? detailT.reviewed || "Đã đánh giá" : detailT.notReviewed || "Chưa đánh giá"}
                </span>
              </div>

              <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400 sm:text-sm">
                {hasTeacherReview
                  ? (
                      detailT.teacherReviewedNote ||
                      "Bạn đã gửi đánh giá giảng viên {teacherName}."
                    ).replace("{teacherName}", teacherName)
                  : (
                      detailT.teacherNotReviewedDesc ||
                      "Bạn chưa đánh giá giảng viên {teacherName}."
                    ).replace("{teacherName}", teacherName)}
              </p>

              <div className="mt-3">
                {hasTeacherReview ? (
                  <PillButton
                    variant="secondary"
                    onClick={() => setViewMode("teacher")}
                    className="w-full sm:w-auto"
                    startIcon={<CheckCircle2 size={16} />}
                  >
                    {detailT.viewReview || "Xem đánh giá"}
                  </PillButton>
                ) : (
                  <PillButton
                    variant={hasClassReview ? "primary" : "outline"}
                    onClick={openTeacherReview}
                    className="w-full sm:w-auto"
                    endIcon={<span aria-hidden="true">›</span>}
                  >
                    {detailT.reviewTeacherBtn || "Đánh giá giảng viên"}
                  </PillButton>
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="mt-5 flex flex-col-reverse items-stretch gap-2.5 border-t border-gray-100 pt-4 dark:border-[#3F3F3F] sm:flex-row sm:items-center sm:justify-between">
            <PillButton variant="secondary" onClick={onClose}>
              {reviewedCount === 2
                ? detailT.goProfile || "Về trang cá nhân"
                : detailT.later || "Để sau"}
            </PillButton>
            <PillButton
              variant="primary"
              onClick={handleShare}
              startIcon={<Share2 size={16} />}
            >
              {detailT.shareNow || "Chia sẻ ngay"}
            </PillButton>
          </div>
        </div>
      </Modal>

      <ViewEvaluationModal
        open={Boolean(viewMode)}
        onClose={() => setViewMode(null)}
        classId={classItem?.id}
        mode={viewMode || "teacher"}
        courseName={className}
        teacherName={teacherName}
      />

      <TeacherEvaluationModal
        open={teacherModalOpen}
        onClose={() => setTeacherModalOpen(false)}
        classId={classItem?.id}
        teacherName={teacherName}
        hasClassReview={hasClassReview}
        onEvaluateCourse={() => {
          setTeacherModalOpen(false)
          goClassReview()
        }}
      />
    </>
  )
}

export default CompletedClassEvaluationModal
