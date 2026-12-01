import React, { useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { Star } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import {
  useGetReviewContextQuery,
  useGetMyReviewsQuery,
} from "@/store/api/reviewApi"
import { LoadingSpinner } from "@/shared/components/ui/indicators"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import TeacherEvaluationModal from "@/features/courses/components/TeacherEvaluationModal"
import {
  getTeacherStarLabel,
  getTeacherTagLabel,
} from "@/features/courses/constants/teacherEvaluation"

const ReviewTeacherPage = () => {
  const { id } = useParams()
  const classId = Number(id)
  const navigate = useNavigate()
  const { t } = useLanguage()
  const { formatDate } = useTimezone()
  const rv = t?.profile?.review || {}
  const teacherPageT = rv.teacherPage || {}
  const teacherT = rv.teacher || {}
  const viewT = rv.view || {}

  const { data: context, isLoading, isError, refetch } = useGetReviewContextQuery(classId)

  // Keeps the modal (and its success popup) mounted while the review mutation
  // invalidates and refetches the context.
  const [hasSubmittedSession, setHasSubmittedSession] = useState(false)

  const alreadyReviewedTeacher = context?.alreadyReviewedTeacher === true
  const { data: myReviews } = useGetMyReviewsQuery(classId, {
    skip: !alreadyReviewedTeacher,
  })

  const goProfile = () => navigate("/workspace/profile?tab=completedClass")

  if (isLoading) {
    return (
      <div className="flex min-h-[300px] flex-1 items-center justify-center">
        <LoadingSpinner />
      </div>
    )
  }

  if (isError || !context) {
    return (
      <div className="flex min-h-[300px] flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {teacherPageT.errorLoading ||
            "Không thể tải thông tin đánh giá. Vui lòng thử lại."}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <PillButton variant="secondary" onClick={() => refetch?.()}>
            {viewT.retry || "Thử lại"}
          </PillButton>
          <PillButton variant="primary" onClick={goProfile}>
            {rv.goBack || "Về trang cá nhân"}
          </PillButton>
        </div>
      </div>
    )
  }

  if (!context.canReviewTeacher && !alreadyReviewedTeacher && !hasSubmittedSession) {
    return (
      <div className="flex min-h-[300px] flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="max-w-md text-sm text-gray-600 dark:text-gray-300">
          {context.teacherAvailable === false
            ? teacherPageT.teacherUnavailable ||
              "Giảng viên hiện không khả dụng. Vui lòng quay lại sau."
            : teacherPageT.notEligible ||
              "Bạn chưa đủ điều kiện để đánh giá giảng viên của khóa học này."}
        </p>
        <PillButton variant="primary" onClick={goProfile}>
          {rv.goBack || "Về trang cá nhân"}
        </PillButton>
      </div>
    )
  }

  if (alreadyReviewedTeacher && !hasSubmittedSession) {
    const submitted = myReviews?.teacherReview
    return (
      <div className="flex w-full flex-1 items-start justify-center py-1 sm:py-3">
        <div className="w-full max-w-[720px] rounded-2xl border border-gray-100/90 bg-white p-5 shadow-sm dark:border-[#3F3F3F] dark:bg-[#1A1A1A] sm:rounded-3xl sm:p-7">
          <h1 className="text-lg font-bold text-gray-900 dark:text-white sm:text-xl">
            {rv.alreadyReviewedTeacher ||
              "Bạn đã đánh giá giảng viên của khóa học này."}
          </h1>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400 sm:text-sm">
            {viewT.subtitle ||
              "Nội dung đánh giá đã gửi và không thể chỉnh sửa."}
          </p>

          {submitted ? (
            <div className="mt-4 space-y-3 rounded-2xl border border-gray-100 bg-gray-50 p-4 dark:border-[#3F3F3F] dark:bg-[#222222]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-gray-900 dark:text-white">
                  {submitted.teacherName || context.teacher?.name || "Giảng viên"}
                </span>
                <span className="text-[11px] text-gray-400 dark:text-gray-500">
                  {submitted.createdAt
                    ? formatDate?.(String(submitted.createdAt)) ||
                      String(submitted.createdAt)
                    : "—"}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="flex items-center gap-0.5 text-amber-400">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      size={15}
                      className={
                        star <= submitted.rating
                          ? "fill-amber-400 text-amber-400"
                          : "text-gray-200 dark:text-[#333333]"
                      }
                    />
                  ))}
                </span>
                <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                  {submitted.rating}/5
                </span>
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                  {getTeacherStarLabel(submitted.rating, teacherT.starLabels)}
                </span>
              </div>

              {Array.isArray(submitted.highlightTags) &&
                submitted.highlightTags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {submitted.highlightTags.map((code) => (
                      <span
                        key={code}
                        className="rounded-full border border-[#990011]/20 bg-[#990011]/5 px-2.5 py-1 text-[11px] font-medium text-[#990011] dark:border-[#FF6B6B]/30 dark:bg-[#FF6B6B]/10 dark:text-[#FF8A8A]"
                      >
                        {getTeacherTagLabel(code, teacherT.tags)}
                      </span>
                    ))}
                  </div>
                )}

              <p className="whitespace-pre-wrap text-xs leading-relaxed text-gray-600 dark:text-gray-300 sm:text-sm">
                {submitted.comment ||
                  viewT.noComment ||
                  "Không có nhận xét chi tiết"}
              </p>

              {submitted.isAnonymous && (
                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                  {(viewT.anonymousPublic ||
                    "Ẩn danh (hiển thị công khai: {name})").replace(
                    "{name}",
                    submitted.publicDisplayName || "H.V.",
                  )}
                </p>
              )}
            </div>
          ) : null}

          <div className="mt-5 flex justify-end">
            <PillButton variant="primary" onClick={goProfile}>
              {rv.goBack || "Về trang cá nhân"}
            </PillButton>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-[300px] flex-1 items-center justify-center">
      <TeacherEvaluationModal
        open
        onClose={() => {
          setHasSubmittedSession(false)
          goProfile()
        }}
        classId={classId}
        teacherName={context.teacher?.name}
        hasClassReview={Boolean(context.hasClassReview)}
        onSubmitted={() => setHasSubmittedSession(true)}
        onEvaluateCourse={() => {
          setHasSubmittedSession(false)
          navigate(`/workspace/learning/class/${classId}/review`)
        }}
      />
    </div>
  )
}

export default ReviewTeacherPage
