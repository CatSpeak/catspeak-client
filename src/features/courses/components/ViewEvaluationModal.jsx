import React from "react"
import { Star } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import Modal from "@/shared/components/ui/Modal"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { useGetMyReviewsQuery } from "@/store/api/reviewApi"
import {
  getTeacherStarLabel,
  getTeacherTagLabel,
} from "../constants/teacherEvaluation"

const ScoreStars = ({ value, size = 15 }) => (
  <div className="flex items-center gap-0.5 text-amber-400">
    {[1, 2, 3, 4, 5].map((star) => (
      <Star
        key={star}
        size={size}
        className={
          star <= Math.round(Number(value) || 0)
            ? "fill-amber-400 text-amber-400"
            : "text-gray-200 dark:text-[#333333]"
        }
      />
    ))}
  </div>
)

/**
 * Modal chỉ đọc cho nội dung đánh giá đã gửi (BR-TE-08).
 * mode="teacher" | "class" — không có hành động sửa/xóa.
 */
const ViewEvaluationModal = ({
  open,
  onClose,
  classId,
  mode = "teacher",
  courseName,
  teacherName,
}) => {
  const { t } = useLanguage()
  const { formatDate } = useTimezone()
  const viewT = t?.profile?.review?.view || {}
  const teacherT = t?.profile?.review?.teacher || {}

  const { data, isLoading, isError, refetch } = useGetMyReviewsQuery(classId, {
    skip: !open || !classId,
  })

  const formatSubmittedDate = (value) => {
    if (!value) return "—"
    const formatted = formatDate?.(String(value))
    return formatted || String(value)
  }

  const title =
    mode === "teacher"
      ? (viewT.titleTeacher || "Đánh giá giảng viên của bạn")
      : (viewT.titleClass || "Đánh giá khóa học của bạn")

  const teacherReview = data?.teacherReview
  const classReview = data?.classReview

  const renderTeacher = () => {
    if (!teacherReview) {
      return (
        <p className="rounded-xl bg-gray-50 px-3.5 py-4 text-center text-xs text-gray-500 dark:bg-[#222222] dark:text-gray-400 sm:text-sm">
          {viewT.notFoundTeacher || "Bạn chưa gửi đánh giá giảng viên cho lớp này."}
        </p>
      )
    }

    const displayName = teacherReview.teacherName || teacherName || "Giảng viên"

    return (
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] text-gray-400 dark:text-gray-400">
              {viewT.teacher || "Giảng viên"}
            </p>
            <p className="text-sm font-bold text-gray-900 dark:text-white">
              {displayName}
            </p>
          </div>
          <span className="text-[11px] text-gray-400 dark:text-gray-400">
            {formatSubmittedDate(teacherReview.createdAt)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ScoreStars value={teacherReview.rating} size={16} />
          <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">
            {teacherReview.rating}/5
          </span>
          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
            {getTeacherStarLabel(teacherReview.rating, teacherT.starLabels)}
          </span>
        </div>

        {Array.isArray(teacherReview.highlightTags) &&
          teacherReview.highlightTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {teacherReview.highlightTags.map((code) => (
                <span
                  key={code}
                  className="rounded-full border border-[#990011]/20 bg-[#990011]/5 px-2.5 py-1 text-[11px] font-medium text-[#990011] dark:border-[#FF6B6B]/30 dark:bg-[#FF6B6B]/10 dark:text-[#FF8A8A]"
                >
                  {getTeacherTagLabel(code, teacherT.tags)}
                </span>
              ))}
            </div>
          )}

        {teacherReview.comment ? (
          <p className="whitespace-pre-wrap rounded-xl bg-gray-50 px-3.5 py-3 text-xs leading-relaxed text-gray-700 dark:bg-[#222222] dark:text-gray-200 sm:text-sm">
            {teacherReview.comment}
          </p>
        ) : (
          <p className="rounded-xl bg-gray-50 px-3.5 py-3 text-xs italic text-gray-400 dark:bg-[#222222] dark:text-gray-400 sm:text-sm">
            {viewT.noComment || "Không có nhận xét chi tiết"}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="text-gray-400 dark:text-gray-400">
            {viewT.visibility || "Chế độ hiển thị"}:
          </span>
          {teacherReview.isAnonymous ? (
            <span className="rounded-full bg-gray-100 px-2.5 py-0.5 font-semibold text-gray-600 dark:bg-[#2A2A2A] dark:text-gray-300">
              {(viewT.anonymousPublic || "Ẩn danh (hiển thị công khai: {name})").replace(
                "{name}",
                teacherReview.publicDisplayName || "H.V.",
              )}
            </span>
          ) : (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
              {viewT.publicBadge || "Công khai"}
            </span>
          )}
        </div>
      </div>
    )
  }

  const renderClass = () => {
    if (!classReview) {
      return (
        <p className="rounded-xl bg-gray-50 px-3.5 py-4 text-center text-xs text-gray-500 dark:bg-[#222222] dark:text-gray-400 sm:text-sm">
          {viewT.notFoundClass || "Bạn chưa gửi đánh giá khóa học cho lớp này."}
        </p>
      )
    }

    const rows = [
      {
        key: "content",
        label: viewT.contentQuality || "Chất lượng nội dung",
        value: classReview.contentQualityScore,
      },
      {
        key: "teaching",
        label: viewT.teachingQuality || "Chất lượng giảng dạy",
        value: classReview.teachingQualityScore,
      },
      {
        key: "materials",
        label: viewT.materialsQuality || "Tài liệu & học liệu",
        value: classReview.materialsQualityScore,
      },
    ]

    return (
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] text-gray-400 dark:text-gray-400">
              {viewT.course || "Khóa học"}
            </p>
            <p className="text-sm font-bold text-gray-900 dark:text-white">
              {data?.courseName || courseName || data?.className || "—"}
            </p>
          </div>
          <span className="text-[11px] text-gray-400 dark:text-gray-400">
            {formatSubmittedDate(classReview.createdAt)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <ScoreStars value={classReview.overallScore} size={16} />
          <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">
            {Number(classReview.overallScore).toFixed(1)}/5
          </span>
        </div>

        <div className="space-y-2">
          {rows.map((row) => (
            <div
              key={row.key}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-gray-50 px-3 py-2 dark:bg-[#222222]"
            >
              <span className="text-xs text-gray-700 dark:text-gray-200">
                {row.label}
              </span>
              <ScoreStars value={row.value} size={13} />
            </div>
          ))}
        </div>

        {classReview.comment ? (
          <p className="whitespace-pre-wrap rounded-xl bg-gray-50 px-3.5 py-3 text-xs leading-relaxed text-gray-700 dark:bg-[#222222] dark:text-gray-200 sm:text-sm">
            {classReview.comment}
          </p>
        ) : (
          <p className="rounded-xl bg-gray-50 px-3.5 py-3 text-xs italic text-gray-400 dark:bg-[#222222] dark:text-gray-400 sm:text-sm">
            {viewT.noComment || "Không có nhận xét chi tiết"}
          </p>
        )}
      </div>
    )
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      showCloseButton={false}
      fullScreenOnMobile={false}
      ariaLabel={title || viewT.title || "Chi tiết đánh giá"}
      className="max-h-[90vh] w-full max-w-xl rounded-3xl border border-gray-100 bg-white dark:border-[#3F3F3F] dark:bg-[#1A1A1A]"
      bodyClassName="p-0 !mb-0 overflow-y-auto"
    >
      <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white sm:text-xl">
              {title}
            </h2>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {viewT.subtitle ||
                "Nội dung đánh giá đã gửi và không thể chỉnh sửa."}
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="animate-pulse space-y-3">
            <div className="h-5 w-1/2 rounded bg-gray-100 dark:bg-[#2A2A2A]" />
            <div className="h-24 rounded-xl bg-gray-100 dark:bg-[#2A2A2A]" />
          </div>
        ) : isError ? (
          <div className="space-y-3 rounded-xl bg-red-50 px-4 py-5 text-center dark:bg-red-950/20">
            <p className="text-xs text-red-600 dark:text-red-400 sm:text-sm">
              {viewT.loadError ||
                "Không thể tải nội dung đánh giá. Vui lòng thử lại."}
            </p>
            <button
              type="button"
              onClick={() => refetch?.()}
              className="text-xs font-semibold text-[#990011] underline dark:text-[#FF6B6B]"
            >
              {viewT.retry || "Thử lại"}
            </button>
          </div>
        ) : mode === "teacher" ? (
          renderTeacher()
        ) : (
          renderClass()
        )}

        <div className="mt-5 flex justify-end border-t border-gray-100 pt-4 dark:border-[#3F3F3F]">
          <PillButton variant="secondary" onClick={onClose}>
            {viewT.close || "Đóng"}
          </PillButton>
        </div>
      </div>
    </Modal>
  )
}

export default ViewEvaluationModal
