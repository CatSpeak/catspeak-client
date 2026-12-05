import React, { useEffect, useMemo, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { Star, Calendar, Clock, Award, X, Check } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import {
  useGetReviewContextQuery,
  useCreateReviewMutation,
  useGetMyReviewsQuery,
} from "@/store/api/reviewApi"
import Modal from "@/shared/components/ui/Modal"
import { LoadingSpinner } from "@/shared/components/ui/indicators"
import Avatar from "@/shared/components/ui/Avatar"
import { getSafeMediaUrl } from "../utils/courseUtils"
import { getLocalizedLanguageName } from "../data/courseFormOptions"
import EvaluationSuccessModal from "../components/EvaluationSuccessModal"
import TeacherEvaluationModal from "../components/TeacherEvaluationModal"
import { useSubmitLock } from "@/shared/hooks/useSubmitLock"
import { parseApiError } from "@/shared/utils/apiError"

const UNKNOWN = "—"

// Exported for unit tests; the component is the only runtime consumer.
// eslint-disable-next-line react-refresh/only-export-components
export const resolveRatingLabel = (rv, score) =>
  rv?.ratingLabel?.[String(score)] || ""

// eslint-disable-next-line react-refresh/only-export-components
export const resolveReviewErrorMessage = (err, reviewErrors, fallback) => {
  const { errorCode } = parseApiError(err)
  switch (errorCode) {
    case "REVIEW_ALREADY_EXISTS":
      return reviewErrors?.REVIEW_ALREADY_EXISTS || fallback
    case "REVIEW_NOT_ELIGIBLE":
      return reviewErrors?.REVIEW_NOT_ELIGIBLE || fallback
    case "INVALID_REVIEW_SCORE":
      return reviewErrors?.INVALID_REVIEW_SCORE || fallback
    case "REVIEW_COMMENT_TOO_LONG":
      return reviewErrors?.REVIEW_COMMENT_TOO_LONG || fallback
    default:
      return fallback
  }
}

const StarRating = ({ value, onChange, size = "sm" }) => {
  const sizes = {
    sm: "h-5 w-5",
    md: "h-6 w-6",
    lg: "h-7 w-7 sm:h-8 sm:w-8",
  }
  return (
    <div className="flex items-center gap-1 sm:gap-1.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={!onChange}
          onClick={() => onChange?.(star)}
          aria-label={`${star} star`}
          className={`${onChange ? "cursor-pointer" : "cursor-default"} transition-transform ${onChange ? "hover:scale-115 active:scale-95" : ""
            }`}
        >
          <Star
            className={`${sizes[size]} transition-colors ${star <= value
              ? "fill-amber-400 text-amber-400"
              : "fill-transparent text-gray-300 dark:text-gray-600"
              }`}
            strokeWidth={1.8}
          />
        </button>
      ))}
    </div>
  )
}

const ReviewClassPage = () => {
  const { id } = useParams()
  const classId = Number(id)
  const navigate = useNavigate()
  const { t } = useLanguage()
  const { formatDate } = useTimezone()
  const rv = t?.profile?.review || {}
  const reviewErrors = rv.errorCodes || {}
  const { runLocked } = useSubmitLock()

  const { data: context, isLoading, isError } = useGetReviewContextQuery(classId)
  const [createReview, { isLoading: isSubmitting }] = useCreateReviewMutation()

  const [scores, setScores] = useState({ content: 0, teaching: 0, materials: 0 })
  const [comment, setComment] = useState("")
  const [successData, setSuccessData] = useState(null)
  const [teacherEvalOpen, setTeacherEvalOpen] = useState(false)
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")
  const [thumbError, setThumbError] = useState(false)

  const canReview = context?.canReview === true
  const alreadyReviewed = context?.alreadyReviewed === true
  const { data: myReviews } = useGetMyReviewsQuery(classId, {
    skip: !alreadyReviewed,
  })

  useEffect(() => {
    if (!isLoading && !isError && context && !canReview && !alreadyReviewed) {
      navigate("/workspace/profile?tab=completedClass", { replace: true })
    }
  }, [isLoading, isError, context, canReview, alreadyReviewed, navigate])

  const confirmLeave = () => {
    setShowLeaveConfirm(false)
    navigate("/workspace/profile?tab=completedClass")
  }

  const overall = useMemo(() => {
    const vals = [scores.content, scores.teaching, scores.materials].filter(
      (v) => v > 0,
    )
    if (vals.length === 0) return 0
    const raw = vals.reduce((a, b) => a + b, 0) / vals.length
    return Math.round(raw * 100) / 100
  }, [scores])

  const overallDisplay = Math.round(overall)
  const overallLabel = resolveRatingLabel(rv, overallDisplay)

  const formatDisplayDate = (value) => {
    if (!value) return UNKNOWN
    const text = String(value)
    const formatted = formatDate ? formatDate(text) : text
    return formatted || UNKNOWN
  }

  const handleSubmit = async () => {
    if (
      scores.content < 1 ||
      scores.teaching < 1 ||
      scores.materials < 1
    ) {
      setErrorMessage(rv.requiredRating)
      return
    }
    setErrorMessage("")
    await runLocked(async () => {
      try {
        const result = await createReview({
          classId,
          body: {
            contentQualityScore: scores.content,
            teachingQualityScore: scores.teaching,
            materialsQualityScore: scores.materials,
            comment,
          },
        }).unwrap()
        setSuccessData(result || {})
      } catch (err) {
        // Keep the form contents so the student can retry.
        setErrorMessage(resolveReviewErrorMessage(err, reviewErrors, rv.submitError))
      }
    })
  }

  if (isLoading) {
    return (
      <div className="flex flex-1 min-h-[300px] items-center justify-center">
        <LoadingSpinner />
      </div>
    )
  }

  if (isError || !context) {
    return (
      <div className="flex flex-1 min-h-[300px] flex-col items-center justify-center gap-4 p-6">
        <p className="text-gray-500 dark:text-gray-400">{rv.errorLoading}</p>
        <button
          type="button"
          onClick={() => navigate("/workspace/profile?tab=completedClass")}
          className="rounded-lg bg-[#990011] dark:bg-[#B20514] px-4 py-2 text-sm font-semibold text-white hover:bg-[#80000e] dark:hover:bg-[#990011]"
        >
          {rv.goBack}
        </button>
      </div>
    )
  }

  const submittedClassReview = myReviews?.classReview

  const alreadyReviewedCard = (
    <div className="w-full max-w-[720px] rounded-2xl border border-gray-100/90 bg-white p-5 shadow-sm dark:border-[#3F3F3F] dark:bg-[#1A1A1A] sm:rounded-3xl sm:p-7">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#dcfce7] dark:bg-[#16a34a]/20">
          <Check size={32} className="text-[#16a34a] dark:text-[#4ade80]" strokeWidth={3} />
        </div>
        <p className="text-lg font-semibold text-gray-800 dark:text-gray-200">
          {rv.alreadyReviewed}
        </p>
        {submittedClassReview && (
          <div className="mt-2 w-full space-y-2 rounded-2xl border border-gray-100 bg-gray-50 p-4 text-left dark:border-[#3F3F3F] dark:bg-[#222222]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                {rv.overallRating}
              </span>
              <span className="flex items-center gap-1 text-sm font-bold text-gray-900 dark:text-white">
                {Number(submittedClassReview.overallScore).toFixed(1)}/5
                <Star size={15} className="fill-amber-400 text-amber-400" />
              </span>
            </div>
            {submittedClassReview.comment ? (
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-gray-600 dark:text-gray-300 sm:text-sm">
                {submittedClassReview.comment}
              </p>
            ) : (
              <p className="text-xs italic text-gray-400 dark:text-gray-500">
                {rv.noComment}
              </p>
            )}
          </div>
        )}
        <div className="mt-3 flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => navigate("/workspace/profile?tab=completedClass")}
            className="cursor-pointer rounded-xl bg-[#990011] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#80000e] dark:bg-[#B20514] dark:hover:bg-[#990011]"
          >
            {rv.goBack}
          </button>
          {Boolean(context?.canReviewTeacher) && (
            <button
              type="button"
              onClick={() => setTeacherEvalOpen(true)}
              className="cursor-pointer rounded-xl border border-[#990011] px-4 py-2.5 text-sm font-semibold text-[#990011] hover:bg-[#990011]/5 dark:border-[#FF6B6B] dark:text-[#FF6B6B] dark:hover:bg-red-950/20"
            >
              {rv.evaluateTeacher}
            </button>
          )}
        </div>
      </div>
    </div>
  )

  const ratingRows = [
    { key: "content", label: rv.contentQuality },
    { key: "teaching", label: rv.teachingQuality },
    { key: "materials", label: rv.materialsQuality },
  ]

  const rawThumbnail =
    context?.thumbnailUrl ||
    context?.courseThumbnailUrl ||
    context?.classThumbnailUrl ||
    context?.imageUrl ||
    context?.coverImageUrl ||
    context?.course?.thumbnailUrl

  const classThumbnailUrl = getSafeMediaUrl(rawThumbnail)
  const initialLetter = (context.courseName || context.className || "C").charAt(0).toUpperCase()

  return (
    <div className="flex w-full flex-1 items-start justify-center py-1 sm:py-3">
      {alreadyReviewed ? (
        alreadyReviewedCard
      ) : (
      <div className="w-full max-w-[720px] rounded-2xl sm:rounded-3xl bg-white dark:bg-[#1A1A1A] p-5 sm:p-7 shadow-sm border border-gray-100/90 dark:border-[#3F3F3F]">
        {/* Top Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-gray-100 dark:border-[#3F3F3F] -mx-5 sm:-mx-7 px-5 sm:px-7 mb-5">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white tracking-tight">
              {rv.title}
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
              {rv.subtitle}
            </p>
          </div>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => setShowLeaveConfirm(true)}
            className="w-8.5 h-8.5 p-2 rounded-full flex items-center justify-center text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#2A2A2A] transition cursor-pointer shrink-0"
          >
            <X size={17} />
          </button>
        </div>

        {/* Course / Class Summary Card */}
        <div className="rounded-2xl border border-gray-100/90 dark:border-[#3F3F3F] bg-white dark:bg-[#222222] p-4 sm:p-4.5 mb-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 sm:gap-5">
            {/* Left: Thumbnail / Initial Letter Fallback + Course Name + Teacher */}
            <div className="flex items-start gap-3.5 sm:gap-4 min-w-0 flex-1">
              {classThumbnailUrl && !thumbError ? (
                <div className="w-[84px] sm:w-[96px] h-[56px] sm:h-[64px] min-w-[84px] sm:min-w-[96px] rounded-xl sm:rounded-2xl overflow-hidden shrink-0 shadow-sm border border-gray-100 dark:border-[#3F3F3F] bg-gray-50 dark:bg-[#2A2A2A]">
                  <img
                    src={classThumbnailUrl}
                    alt={context.courseName || context.className || "Thumbnail"}
                    className="w-full h-full object-cover"
                    onError={() => setThumbError(true)}
                  />
                </div>
              ) : (
                <div className="w-[84px] sm:w-[96px] h-[56px] sm:h-[64px] min-w-[84px] sm:min-w-[96px] rounded-xl sm:rounded-2xl flex items-center justify-center bg-[#5C6AC4] text-lg sm:text-xl font-bold text-white shrink-0 shadow-sm">
                  {initialLetter}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white leading-snug truncate">
                  {context.courseName || context.className}
                </h2>
                {context.className && (
                  <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                    {rv.classTag}
                    {context.className}
                  </p>
                )}
                {context.language ? (
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500 mt-0.5">
                    {getLocalizedLanguageName(context.language, t) || context.language}
                    {Array.isArray(context.levels) && context.levels.length > 0
                      ? ` · ${context.levels.join(" · ")}`
                      : ""}
                  </p>
                ) : null}
                <div className="mt-2 flex items-center gap-2">
                  <Avatar
                    src={getSafeMediaUrl(context.teacher?.avatarImageUrl || context.teacher?.avatarUrl)}
                    name={context.teacher?.name}
                    size={26}
                  />
                  <div className="leading-tight">
                    <p className="text-xs sm:text-sm font-semibold text-gray-900 dark:text-white">
                      {context.teacher?.name || UNKNOWN}
                    </p>
                    <p className="text-[11px] text-gray-400 dark:text-gray-500">
                      {rv.teacher?.label}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Date & Duration */}
            <div className="flex sm:flex-col items-start justify-start gap-4 sm:gap-2.5 sm:border-l sm:border-gray-100 dark:sm:border-[#3F3F3F] sm:pl-5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-50 dark:border-[#333333]">
              <div className="flex items-start gap-2">
                <Calendar size={15} className="text-gray-400 dark:text-gray-500 mt-0.5 shrink-0" />
                <div>
                  <p className="text-[11px] sm:text-xs text-gray-400 dark:text-gray-500 leading-none">
                    {rv.completedDate}
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white mt-0.5 leading-tight">
                    {formatDisplayDate(context.completedAtUtc || context.completedAt)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <Clock size={15} className="text-gray-400 dark:text-gray-500 mt-0.5 shrink-0" />
                <div>
                  <p className="text-[11px] sm:text-xs text-gray-400 dark:text-gray-500 leading-none">
                    {rv.duration}
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white mt-0.5 leading-tight">
                    {context.totalSessions ?? UNKNOWN} {rv.sessions}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Section 1: Detailed ratings */}
        <div>
          <div className="flex items-center gap-2.5 mb-3">
            <span className="flex h-6 w-6 min-w-[24px] min-h-[24px] items-center justify-center rounded-full bg-[#990011] dark:bg-[#B20514] text-xs font-bold text-white shrink-0">
              1
            </span>
            <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">
              {rv.detailRating}
            </h3>
          </div>

          <div className="space-y-2.5 pl-0 sm:pl-8">
            {ratingRows.map((row) => {
              const score = scores[row.key]
              const label = resolveRatingLabel(rv, score)
              const isPositive = score >= 4
              const isNegative = score > 0 && score <= 2
              return (
                <div
                  key={row.key}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-0.5"
                >
                  <span className="text-xs sm:text-sm font-medium text-gray-800 dark:text-gray-200">
                    {row.label}
                  </span>
                  <div className="flex items-center gap-3 sm:gap-4 self-end sm:self-auto shrink-0">
                    <StarRating
                      value={score}
                      onChange={(v) =>
                        setScores((prev) => ({ ...prev, [row.key]: v }))
                      }
                    />
                    <span
                      className={`w-20 sm:w-24 text-right text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 ${isPositive
                        ? "text-[#10b981] dark:text-[#34d399]"
                        : isNegative
                          ? "text-[#dc2626] dark:text-[#f87171]"
                          : score > 0
                            ? "text-gray-600 dark:text-gray-300"
                            : "text-transparent"
                        }`}
                    >
                      {label || "—"}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Section Divider */}
        <div className="border-t border-gray-100 dark:border-[#3F3F3F] my-5" />

        {/* Section 2: Comment experience */}
        <div>
          <div className="flex items-center gap-2.5 mb-3">
            <span className="flex h-6 w-6 min-w-[24px] min-h-[24px] items-center justify-center rounded-full bg-[#990011] dark:bg-[#B20514] text-xs font-bold text-white shrink-0">
              2
            </span>
            <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">
              {rv.shareExperience}
            </h3>
          </div>

          <div className="pl-0 sm:pl-8">
            <div className="relative rounded-2xl border border-gray-200 dark:border-[#3F3F3F] bg-white dark:bg-[#222222] p-3 sm:p-3.5 focus-within:border-gray-300 dark:focus-within:border-gray-500 transition-colors">
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value.slice(0, 500))}
                placeholder={rv.commentPlaceholder}
                rows={3}
                className="w-full resize-none border-none p-0 text-xs sm:text-sm text-gray-700 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 bg-transparent outline-none"
              />
              <div className="text-[11px] text-gray-400 dark:text-gray-500 text-right mt-1 select-none">
                {comment.length}/500
              </div>
            </div>

            {/* Overall rating */}
            <div className="mt-4">
              <h4 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white mb-2">
                {rv.overallRating}
              </h4>
              <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                <StarRating value={overall} size="lg" />
                {overall > 0 && (
                  <span
                    className={`inline-flex items-center justify-center rounded-lg px-3 py-1 text-xs sm:text-sm font-semibold ${overall >= 4
                      ? "bg-[#d1fae5] dark:bg-[#059669]/20 text-[#059669] dark:text-[#34d399]"
                      : overall <= 2
                        ? "bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 border border-red-100 dark:border-red-900/50"
                        : "bg-gray-100 dark:bg-[#2A2A2A] text-gray-700 dark:text-gray-300"
                      }`}
                  >
                    {overallLabel}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {errorMessage && (
          <p role="alert" className="mt-3.5 rounded-xl bg-red-50 dark:bg-red-950/30 px-3.5 py-2 text-xs sm:text-sm text-red-600 dark:text-red-400 border border-red-100 dark:border-red-900/50">
            {errorMessage}
          </p>
        )}

        {/* Bottom Action Footer */}
        <div className="border-t border-gray-100 dark:border-[#3F3F3F] -mx-5 sm:-mx-7 mt-5 px-5 sm:px-7 pt-4 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setShowLeaveConfirm(true)}
            className="rounded-xl border border-gray-200 dark:border-[#3F3F3F] bg-white dark:bg-[#222222] px-5 sm:px-6 py-2.5 text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-[#2A2A2A] transition active:scale-[0.98] cursor-pointer shadow-sm"
          >
            {rv.back}
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            onClick={handleSubmit}
            className="rounded-xl bg-[#990011] hover:bg-[#80000e] dark:bg-[#B20514] dark:hover:bg-[#990011] px-6 sm:px-8 py-2.5 text-xs sm:text-sm font-semibold text-white transition active:scale-[0.98] cursor-pointer shadow-sm disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <span className="inline-flex items-center gap-2">
                <span
                  className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                  aria-hidden="true"
                />
                {rv.submitting}
              </span>
            ) : (
              rv.submit
            )}
          </button>
        </div>
      </div>
      )}

      {/* Leave confirm modal */}
      <Modal
        open={showLeaveConfirm}
        onClose={() => setShowLeaveConfirm(false)}
        showCloseButton={false}
        fullScreenOnMobile={false}
        className="max-w-sm rounded-2xl bg-white dark:bg-[#1A1A1A] border border-gray-100 dark:border-[#3F3F3F]"
      >
        <div className="p-6 text-center">
          <p className="text-base font-semibold text-gray-900 dark:text-white">
            {rv.leaveTitle}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setShowLeaveConfirm(false)}
              className="rounded-lg border border-gray-300 dark:border-[#3F3F3F] px-5 py-2.5 text-sm font-semibold text-gray-700 dark:text-gray-200 transition hover:bg-gray-50 dark:hover:bg-[#222222]"
            >
              {rv.stay}
            </button>
            <button
              type="button"
              onClick={confirmLeave}
              className="rounded-lg bg-[#B10A0A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#870003] dark:bg-[#B20514] dark:hover:bg-[#990011]"
            >
              {rv.leave}
            </button>
          </div>
        </div>
      </Modal>

      {/* Success modal (image2 / image4) */}
      <EvaluationSuccessModal
        open={Boolean(successData)}
        onClose={() => {
          setSuccessData(null)
          navigate("/workspace/profile?tab=completedClass")
        }}
        evaluatedType="class"
        hasClassReview={successData?.hasClassReview ?? true}
        hasTeacherReview={Boolean(successData?.hasTeacherReview)}
        rewardPoints={successData?.rewardPoints ?? 50}
        totalClassEvaluationPoints={successData?.totalClassEvaluationPoints ?? 50}
        canEvaluateRemaining={context?.teacherAvailable !== false}
        onEvaluateRemaining={() => {
          setSuccessData(null)
          setTeacherEvalOpen(true)
        }}
        onGoProfile={() => {
          setSuccessData(null)
          navigate("/workspace/profile?tab=completedClass")
        }}
      />

      <TeacherEvaluationModal
        open={teacherEvalOpen}
        onClose={() => setTeacherEvalOpen(false)}
        classId={classId}
        teacherName={context?.teacher?.name}
        hasClassReview={Boolean(context?.hasClassReview)}
        onEvaluateCourse={() => {
          setTeacherEvalOpen(false)
          navigate(`/workspace/learning/class/${classId}/review`)
        }}
      />
    </div>
  )
}

export default ReviewClassPage
