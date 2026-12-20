import React, { useContext, useState } from "react"
import { useLocation } from "react-router-dom"
import toast from "react-hot-toast"
import { Loader2, Star, ThumbsUp } from "lucide-react"
import { useAuth } from "@/features/auth"
import AuthModalContext from "@/shared/context/AuthModalContext"
import {
  useGetExploreTeacherReviewsQuery,
  useToggleTeacherReviewLikeMutation,
} from "@/store/api/exploreTeachersApi"
import { formatRating, formatTeacherNumber } from "../../utils/teacherUtils"
import {
  TEACHER_HIGHLIGHT_TAGS,
  getTeacherTagLabel,
} from "../../constants/teacherEvaluation"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"

const ReviewerPanelAvatar = ({ src, name }) => {
  const safeSrc = getSafeMediaUrl(src)
  const [failedSrc, setFailedSrc] = useState(null)
  const imgError = Boolean(safeSrc) && failedSrc === safeSrc

  if (safeSrc && !imgError) {
    return (
      <img
        src={safeSrc}
        alt={name || "Học viên"}
        onError={() => setFailedSrc(safeSrc)}
        className="h-full w-full object-cover"
      />
    )
  }

  return (
    <span className="flex h-full w-full items-center justify-center text-[9px] font-black text-slate-500 dark:text-gray-300">
      {(name || "H").slice(0, 1).toUpperCase()}
    </span>
  )
}

const TeacherReviewsPanel = ({ teacher, slugOrId, t, onViewAll }) => {
  const { isAuthenticated } = useAuth()
  const location = useLocation()
  const authModalCtx = useContext(AuthModalContext)

  const [selectedTag, setSelectedTag] = useState("ALL")
  const [likingIds, setLikingIds] = useState(() => new Set())
  const [toggleLike] = useToggleTeacherReviewLikeMutation()

  const reviewCount = Number(teacher?.reviewCount || 0)
  const ratingValue = reviewCount > 0 ? formatRating(teacher?.rating) : "—"
  const starDistribution = teacher?.starDistribution || {}
  const totalForBars = reviewCount || 1

  const { data: reviewsResponse, isLoading, isError, refetch } =
    useGetExploreTeacherReviewsQuery(
      {
        slugOrId,
        tag: selectedTag === "ALL" ? undefined : selectedTag,
        page: 1,
        pageSize: 2,
      },
      { skip: !slugOrId },
    )

  const tagCounts = reviewsResponse?.tagCounts || teacher?.tagCounts || {}
  const reviews =
    reviewsResponse?.data ||
    (selectedTag === "ALL" ? teacher?.featuredReviews || [] : [])

  const handleLike = async (review) => {
    if (!isAuthenticated) {
      authModalCtx?.openAuthModal?.("login", location.pathname)
      return
    }
    if (likingIds.has(review.reviewId)) return

    setLikingIds((prev) => new Set(prev).add(review.reviewId))
    try {
      await toggleLike({ slugOrId, reviewId: review.reviewId }).unwrap()
    } catch {
      toast.error(
        t?.profile?.teacherProfile?.actionError ||
          t?.courses?.reviewLikeError ||
          "Có lỗi xảy ra, vui lòng thử lại.",
      )
    } finally {
      setLikingIds((prev) => {
        const next = new Set(prev)
        next.delete(review.reviewId)
        return next
      })
    }
  }

  return (
    <section
      data-surface="floating-reviews"
      className="flex flex-col gap-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xl shadow-slate-900/[0.06] dark:border-[#3F3F3F] dark:bg-[#1A1A1A] dark:shadow-black/45 lg:sticky lg:top-6"
    >
      <div className="flex items-center gap-2.5">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#990011] dark:bg-[#FF6B6B]" />
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
          {t?.profile?.teacherProfile?.reviewsTitle || "Đánh giá"}
        </h2>
      </div>

      <div className="flex items-baseline gap-3">
        <span className="text-4xl font-black text-slate-900 dark:text-white">
          {ratingValue}
        </span>
        <div className="flex flex-col">
          <div className="flex items-center gap-0.5 text-amber-400">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                size={15}
                className={
                  reviewCount > 0 && star <= Math.round(Number(teacher?.rating || 0))
                    ? "fill-amber-400 text-amber-400"
                    : "text-slate-200 dark:text-gray-600"
                }
              />
            ))}
          </div>
          <span className="mt-0.5 text-xs font-medium text-slate-500 dark:text-gray-400">
            {t?.profile?.teacherProfile?.basedOnReviews?.replace(
              "{{count}}",
              formatTeacherNumber(reviewCount),
            ) || `Dựa trên ${reviewCount} đánh giá`}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        {[5, 4, 3, 2, 1].map((star) => {
          const count = Number(starDistribution?.[star] || 0)
          const pct = reviewCount > 0 ? Math.round((count / totalForBars) * 100) : 0
          return (
            <div
              key={star}
              className="flex items-center gap-2 text-[11px] font-semibold text-slate-600 dark:text-gray-300"
            >
              <span className="w-8 shrink-0">{star}★</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-[#2A2A2A]">
                <div
                  className="h-full rounded-full bg-[#990011] transition-all dark:bg-[#FF6B6B]"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="w-8 shrink-0 text-right">{pct}%</span>
            </div>
          )
        })}
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setSelectedTag("ALL")}
          className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
            selectedTag === "ALL"
              ? "border-[#990011] bg-[#990011] text-white dark:border-[#B20514] dark:bg-[#B20514]"
              : "border-slate-200 text-slate-600 hover:border-[#990011]/40 dark:border-[#3F3F3F] dark:text-gray-300"
          }`}
        >
          {t?.profile?.teacherProfile?.allTags || "Tất cả"} ({reviewCount})
        </button>
        {TEACHER_HIGHLIGHT_TAGS.map((tag) => (
          <button
            key={tag.code}
            type="button"
            onClick={() => setSelectedTag(tag.code)}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
              selectedTag === tag.code
                ? "border-[#990011] bg-[#990011] text-white dark:border-[#B20514] dark:bg-[#B20514]"
                : "border-slate-200 text-slate-600 hover:border-[#990011]/40 dark:border-[#3F3F3F] dark:text-gray-300"
            }`}
          >
            {getTeacherTagLabel(tag.code, t?.courses?.teacherReviewTags)} (
            {Number(tagCounts?.[tag.code] || 0)})
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 dark:border-[#2E2E2E]">
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-6 text-xs font-semibold text-slate-400 dark:text-gray-500">
            <Loader2 size={15} className="animate-spin" />
            {t?.profile?.teacherProfile?.loading || "Đang tải..."}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center gap-2 rounded-xl bg-slate-50 px-4 py-6 text-center dark:bg-[#222222]">
            <p className="text-xs font-medium text-slate-500 dark:text-gray-400">
              {t?.profile?.teacherProfile?.loadError ||
                "Không thể tải dữ liệu. Vui lòng thử lại."}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="rounded-full border border-[#990011] px-3 py-1 text-[11px] font-bold text-[#990011] dark:border-[#FF6B6B] dark:text-[#FF6B6B]"
            >
              {t?.profile?.teacherProfile?.retry || "Thử lại"}
            </button>
          </div>
        ) : reviews.length === 0 ? (
          <div className="rounded-xl bg-slate-50 px-4 py-6 text-center text-xs font-medium text-slate-500 dark:bg-[#222222] dark:text-gray-400">
            {t?.profile?.teacherProfile?.noReviews ||
              "Chưa có đánh giá nào phù hợp."}
          </div>
        ) : (
          reviews.map((review) => {
            const date = review.createdAt
              ? new Date(review.createdAt).toLocaleDateString("vi-VN", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                })
              : ""
            const isLiking = likingIds.has(review.reviewId)
            return (
              <article
                key={review.reviewId}
                className="border-b border-slate-100 pb-4 last:border-b-0 last:pb-0 dark:border-[#2E2E2E]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                    <span className="h-6 w-6 shrink-0 overflow-hidden rounded-full bg-slate-200 dark:bg-[#2A2A2A]">
                      <ReviewerPanelAvatar src={review.studentAvatar} name={review.studentName} />
                    </span>
                    <span className="truncate">{review.studentName}</span>
                    {review.isAnonymous && (
                      <span className="shrink-0 rounded-full bg-slate-200 px-1.5 py-0.5 text-[9px] font-medium text-slate-500 dark:bg-[#2A2A2A] dark:text-gray-400">
                        {t?.profile?.teacherProfile?.anonymous || "Ẩn danh"}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-[10px] text-slate-500 dark:text-neutral-300">
                    {date}
                  </span>
                </div>

                <div className="mt-1 flex items-center gap-0.5 text-amber-400">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      size={12}
                      className={
                        star <= Math.round(Number(review.rating || 0))
                          ? "fill-amber-400 text-amber-400"
                          : "text-slate-200 dark:text-gray-600"
                      }
                    />
                  ))}
                </div>

                {review.comment ? (
                  <p className="mt-1.5 line-clamp-4 text-xs leading-relaxed text-slate-600 dark:text-gray-300">
                    {review.comment}
                  </p>
                ) : null}

                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="truncate text-[10px] font-semibold text-slate-500 dark:text-gray-400">
                    {review.className}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleLike(review)}
                    disabled={isLiking}
                    aria-pressed={Boolean(review.isLiked)}
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold transition disabled:opacity-60 ${
                      review.isLiked
                        ? "bg-[#990011]/10 text-[#990011] dark:bg-[#FF6B6B]/15 dark:text-[#FF8A8A]"
                        : "text-slate-500 hover:bg-slate-200/70 dark:text-gray-400 dark:hover:bg-[#2A2A2A]"
                    }`}
                  >
                    {isLiking ? (
                      <Loader2 size={11} className="animate-spin" />
                    ) : (
                      <ThumbsUp size={11} />
                    )}
                    {Number(review.likeCount || 0) > 0
                      ? formatTeacherNumber(review.likeCount)
                      : ""}
                  </button>
                </div>
              </article>
            )
          })
        )}
      </div>

      {reviewCount > 0 && (
        <button
          type="button"
          onClick={onViewAll}
          className="w-full rounded-xl border border-[#990011] px-4 py-2.5 text-xs font-bold text-[#990011] transition hover:bg-[#990011]/5 dark:border-[#FF6B6B] dark:text-[#FF6B6B] dark:hover:bg-red-950/30 sm:text-sm"
        >
          {t?.profile?.teacherProfile?.viewAllReviews || "Xem tất cả đánh giá"}
        </button>
      )}
    </section>
  )
}

export default TeacherReviewsPanel
