import React, { useMemo, useState } from "react"
import { Check, Plus, Send, Star, X } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getNavigate } from "@/features/video-call/hooks/useNavigateRef"
import Modal from "@/shared/components/ui/Modal"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { useSubmitLock } from "@/shared/hooks/useSubmitLock"
import { parseApiError } from "@/shared/utils/apiError"
import { useCreateTeacherReviewMutation } from "@/store/api/reviewApi"
import {
  getTeacherStarLabel,
  getTeacherTagLabel,
  TEACHER_HIGHLIGHT_TAGS,
  TEACHER_STAR_LABELS,
} from "../constants/teacherEvaluation"
import EvaluationSuccessModal from "./EvaluationSuccessModal"

const MAX_COMMENT_LENGTH = 500

const TeacherEvaluationModal = ({
  open,
  onClose,
  classId,
  teacherName,
  hasClassReview = false,
  onSubmitted,
  onEvaluateCourse,
  onGoProfile,
}) => {
  const { t } = useLanguage()
  const teacherT = t?.profile?.review?.teacher || {}
  const starLabels = teacherT.starLabels || {}
  const tagLabels = teacherT.tags || {}
  const errorsT = teacherT.errors || {}

  const { runLocked } = useSubmitLock()
  const [createTeacherReview, { isLoading }] = useCreateTeacherReviewMutation()

  const [rating, setRating] = useState(0)
  const [hoverRating, setHoverRating] = useState(0)
  const [selectedTags, setSelectedTags] = useState([])
  const [comment, setComment] = useState("")
  const [isAnonymous, setIsAnonymous] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")
  const [showCancelConfirm, setShowCancelConfirm] = useState(false)
  const [successResult, setSuccessResult] = useState(null)

  const successOpen = Boolean(successResult)

  const previewRating = hoverRating || rating
  const activeLabel = getTeacherStarLabel(previewRating, starLabels)

  const isDirty =
    rating > 0 ||
    selectedTags.length > 0 ||
    comment.trim().length > 0 ||
    isAnonymous

  const displayTeacherName =
    teacherName || teacherT.defaultTeacherName || "Giảng viên"

  const resetForm = () => {
    setRating(0)
    setHoverRating(0)
    setSelectedTags([])
    setComment("")
    setIsAnonymous(false)
    setErrorMessage("")
    setShowCancelConfirm(false)
  }

  // A new class means a new review: never show the previous student's draft.
  // Adjusting state during render (React's recommended pattern) keeps the form
  // in sync with the prop without an extra effect pass.
  const [trackedClassId, setTrackedClassId] = useState(classId)
  if (classId !== trackedClassId) {
    setTrackedClassId(classId)
    setSuccessResult(null)
    resetForm()
  }

  const requestClose = () => {
    // Escape must only dismiss the confirmation dialog while it is on top.
    if (showCancelConfirm) return
    if (isDirty) {
      setShowCancelConfirm(true)
      return
    }
    resetForm()
    onClose?.()
  }

  const confirmClose = () => {
    setShowCancelConfirm(false)
    resetForm()
    onClose?.()
  }

  const toggleTag = (code) => {
    setSelectedTags((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code],
    )
  }

  const resolveErrorMessage = (err) => {
    const { errorCode } = parseApiError(err)
    switch (errorCode) {
      case "TEACHER_REVIEW_ALREADY_EXISTS":
        return (
          errorsT.alreadyExists ||
          "Bạn đã đánh giá giảng viên của khóa học này."
        )
      case "TEACHER_REVIEW_NOT_ELIGIBLE":
        return (
          errorsT.notEligible ||
          "Bạn chưa đủ điều kiện để đánh giá giảng viên của khóa học này."
        )
      case "TEACHER_UNAVAILABLE":
        return (
          errorsT.teacherUnavailable ||
          "Giảng viên hiện không khả dụng. Vui lòng thử lại sau."
        )
      case "INVALID_TEACHER_REVIEW_TAGS":
        return errorsT.invalidTags || "Điểm nổi bật đã chọn không hợp lệ."
      default:
        return errorsT.submitError || "Không thể gửi đánh giá. Vui lòng thử lại."
    }
  }

  const handleSubmit = async () => {
    if (rating < 1) {
      setErrorMessage(teacherT.requiredRating || "Vui lòng chọn số sao đánh giá")
      return
    }

    setErrorMessage("")
    await runLocked(async () => {
      try {
        const result = await createTeacherReview({
          classId,
          body: {
            rating,
            highlightTags: selectedTags,
            comment: comment.trim() ? comment.trim() : null,
            isAnonymous,
          },
        }).unwrap()

        setSuccessResult(result || {})
        onSubmitted?.(result)
      } catch (err) {
        // BR-TE-20: keep the form contents so the student can retry.
        setErrorMessage(resolveErrorMessage(err))
      }
    })
  }

  const successProps = useMemo(() => {
    const result = successResult || {}
    const rewardPoints = result.rewardPoints ?? 50
    const total = result.totalClassEvaluationPoints ?? rewardPoints
    return {
      rewardPoints,
      totalClassEvaluationPoints: total,
      hasClassReview: result.hasClassReview ?? hasClassReview,
      hasTeacherReview: result.hasTeacherReview ?? true,
    }
  }, [successResult, hasClassReview])

  const handleSuccessClose = () => {
    setSuccessResult(null)
    resetForm()
    onClose?.()
  }

  const handleEvaluateCourse = () => {
    setSuccessResult(null)
    resetForm()

    if (onEvaluateCourse) {
      onEvaluateCourse()
      return
    }

    onClose?.()
    if (classId) {
      getNavigate()?.(`/workspace/learning/class/${classId}/review`)
    }
  }

  const handleGoProfile = () => {
    setSuccessResult(null)
    resetForm()

    if (onGoProfile) {
      onGoProfile()
      return
    }

    onClose?.()
    getNavigate()?.("/workspace/profile?tab=completedClass")
  }

  return (
    <>
      <Modal
        open={open && !successOpen}
        onClose={requestClose}
        showCloseButton={false}
        fullScreenOnMobile={false}
        ariaLabel={(teacherT.title || "Đánh giá giảng viên {teacherName}").replace(
          "{teacherName}",
          displayTeacherName,
        )}
        className="max-h-[92vh] w-full max-w-2xl rounded-3xl border border-gray-100 bg-white dark:border-[#3F3F3F] dark:bg-[#1A1A1A]"
        bodyClassName="p-0 !mb-0 overflow-y-auto"
      >
        <div className="relative p-5 sm:p-6">
          <button
            type="button"
            aria-label={teacherT.close || "Đóng"}
            onClick={requestClose}
            className="absolute right-4 top-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-gray-600 dark:text-gray-400 dark:hover:bg-[#2A2A2A] dark:hover:text-gray-300"
          >
            <X size={17} />
          </button>

          {/* Header: title + description + interactive stars */}
          <div className="flex flex-col gap-4 border-b border-gray-100 pb-4 pr-8 dark:border-[#3F3F3F] sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-lg font-bold tracking-tight text-gray-900 dark:text-white sm:text-xl">
                {(teacherT.title || "Đánh giá giảng viên {teacherName}").replace(
                  "{teacherName}",
                  displayTeacherName,
                )}
              </h2>
              <p className="mt-1 max-w-md text-xs text-gray-500 dark:text-gray-400 sm:text-sm">
                {teacherT.subtitle ||
                  "Đóng góp của bạn giúp cộng đồng chọn được giảng viên phù hợp nhất"}
              </p>
            </div>

            <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
              <div
                className="flex items-center gap-1"
                role="radiogroup"
                aria-label={teacherT.ratingLabel || "Chấm điểm bằng sao"}
              >
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    role="radio"
                    aria-checked={rating === star}
                    aria-label={`${star} star`}
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(0)}
                    onFocus={() => setHoverRating(star)}
                    onBlur={() => setHoverRating(0)}
                    onClick={() => {
                      setRating(star)
                      setErrorMessage("")
                    }}
                    className="cursor-pointer transition-transform hover:scale-110 active:scale-95"
                  >
                    <Star
                      className={`h-7 w-7 transition-colors sm:h-8 sm:w-8 ${
                        star <= previewRating
                          ? "fill-amber-400 text-amber-400"
                          : "fill-transparent text-gray-300 dark:text-gray-600"
                      }`}
                      strokeWidth={1.8}
                    />
                  </button>
                ))}
              </div>

              {previewRating > 0 && (
                <span className="inline-flex items-center gap-2 rounded-full border border-amber-200/70 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300 sm:text-xs">
                  {activeLabel}
                  <span className="flex items-center gap-0.5" aria-hidden="true">
                    {TEACHER_STAR_LABELS.map(({ rating: dot }) => (
                      <span
                        key={dot}
                        className={`h-1.5 w-1.5 rounded-full ${
                          dot <= previewRating
                            ? "bg-amber-400"
                            : "bg-amber-200 dark:bg-amber-900/60"
                        }`}
                      />
                    ))}
                  </span>
                </span>
              )}

              {errorMessage && rating < 1 && (
                <p className="text-[11px] font-medium text-red-600 dark:text-red-400">
                  {errorMessage}
                </p>
              )}
            </div>
          </div>

          {/* Highlight tags */}
          <div className="pt-4">
            <p className="mb-2 text-xs font-semibold text-gray-800 dark:text-gray-200 sm:text-sm">
              {teacherT.highlightLabel || "Điểm nổi bật:"}
            </p>
            <div className="flex flex-wrap gap-2">
              {TEACHER_HIGHLIGHT_TAGS.map((tag) => {
                const selected = selectedTags.includes(tag.code)
                return (
                  <button
                    key={tag.code}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleTag(tag.code)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      selected
                        ? "border-[#990011]/40 bg-[#990011]/10 text-[#990011] dark:border-[#FF6B6B]/50 dark:bg-[#FF6B6B]/15 dark:text-[#FF8A8A]"
                        : "border-gray-200 bg-white text-gray-600 hover:border-gray-300 dark:border-[#3F3F3F] dark:bg-[#222222] dark:text-gray-300 dark:hover:border-[#555555]"
                    }`}
                  >
                    {selected ? <Check size={13} /> : <Plus size={13} />}
                    {getTeacherTagLabel(tag.code, tagLabels)}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Comment */}
          <div className="mt-4">
            <label
              htmlFor="teacher-review-comment"
              className="mb-1.5 block text-xs font-semibold text-gray-800 dark:text-gray-200 sm:text-sm"
            >
              {teacherT.commentLabel || "Chia sẻ trải nghiệm của bạn"}{" "}
              <span className="font-normal text-gray-400 dark:text-gray-400">
                {teacherT.optional || "(không bắt buộc)"}
              </span>
            </label>
            <div className="rounded-2xl border border-gray-200 bg-white p-3 transition-colors focus-within:border-gray-300 dark:border-[#3F3F3F] dark:bg-[#222222] dark:focus-within:border-gray-500">
              <textarea
                id="teacher-review-comment"
                value={comment}
                maxLength={MAX_COMMENT_LENGTH}
                onChange={(e) =>
                  setComment(e.target.value.slice(0, MAX_COMMENT_LENGTH))
                }
                rows={3}
                placeholder={
                  teacherT.commentPlaceholder ||
                  "Bạn thích điều gì ở giảng viên này? Điều gì có thể cải thiện?"
                }
                className="w-full resize-none border-none bg-transparent p-0 text-xs text-gray-700 outline-none placeholder:text-gray-400 dark:text-gray-100 dark:placeholder:text-gray-500 sm:text-sm"
              />
              <div className="mt-1 select-none text-right text-[11px] text-gray-400 dark:text-gray-400">
                {comment.length}/{MAX_COMMENT_LENGTH}
              </div>
            </div>
          </div>

          {errorMessage && rating > 0 && (
            <p className="mt-3 rounded-xl border border-red-100 bg-red-50 px-3.5 py-2 text-xs text-red-600 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400 sm:text-sm">
              {errorMessage}
            </p>
          )}

          {/* Footer */}
          <div className="mt-5 flex flex-col gap-3 border-t border-gray-100 pt-4 dark:border-[#3F3F3F] sm:flex-row sm:items-center sm:justify-between">
            <label className="flex cursor-pointer items-start gap-2 text-xs text-gray-600 dark:text-gray-300 sm:text-sm">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="mt-0.5 h-4 w-4 cursor-pointer rounded border-gray-300 accent-[#990011] dark:border-[#555555]"
              />
              <span>
                {teacherT.anonymousLabel ||
                  "Đánh giá ẩn danh (chỉ hiển thị tên viết tắt)"}
              </span>
            </label>

            <div className="flex items-center justify-end gap-2.5">
              <PillButton
                variant="secondary"
                onClick={requestClose}
                className="flex-1 sm:flex-none"
              >
                {teacherT.cancel || "Hủy"}
              </PillButton>
              <PillButton
                variant="primary"
                onClick={handleSubmit}
                loading={isLoading}
                startIcon={<Send size={16} />}
                className="flex-1 sm:flex-none"
              >
                {teacherT.submit || "Gửi đánh giá"}
              </PillButton>
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmationModal
        open={showCancelConfirm}
        onClose={() => setShowCancelConfirm(false)}
        onConfirm={confirmClose}
        title={teacherT.cancelTitle || "Hủy đánh giá?"}
        message={
          teacherT.cancelMessage ||
          "Nội dung đánh giá chưa gửi sẽ không được lưu. Bạn có chắc muốn hủy?"
        }
        cancelText={teacherT.stay || "Ở lại"}
        confirmText={teacherT.leave || "Hủy đánh giá"}
      />

      <EvaluationSuccessModal
        open={successOpen}
        onClose={handleSuccessClose}
        evaluatedType="teacher"
        hasClassReview={successProps.hasClassReview}
        hasTeacherReview={successProps.hasTeacherReview}
        rewardPoints={successProps.rewardPoints}
        totalClassEvaluationPoints={successProps.totalClassEvaluationPoints}
        onEvaluateRemaining={handleEvaluateCourse}
        onGoProfile={handleGoProfile}
      />
    </>
  )
}

export default TeacherEvaluationModal
