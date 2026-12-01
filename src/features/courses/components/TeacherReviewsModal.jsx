import React, { useState, useEffect, useRef, useContext } from "react"
import { Link, useLocation } from "react-router-dom"
import toast from "react-hot-toast"
import { Star, Search, ChevronDown, Loader2, ThumbsUp } from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useAuth } from "@/features/auth"
import AuthModalContext from "@/shared/context/AuthModalContext"
import {
  useGetExploreTeacherReviewsQuery,
  useToggleTeacherReviewLikeMutation,
} from "@/store/api/exploreTeachersApi"
import { formatRating, formatTeacherNumber } from "../utils/teacherUtils"
import {
  TEACHER_HIGHLIGHT_TAGS,
  getTeacherTagLabel,
} from "../constants/teacherEvaluation"

/**
 * Modal hiển thị toàn bộ nhận xét học viên kèm Filter & Infinite Scroll (BR-EX-GV-09, Ticket 08)
 * Theo mockup: designs/explore-teacher/Xem toàn bộ nhận xét.html
 */
const TeacherReviewsModal = ({
  isOpen,
  onClose,
  slugOrId,
  teacherName = "Giảng viên",
  initialRating = 5.0,
  initialReviewCount = 0,
  initialStarDistribution = {},
}) => {
  const { t } = useLanguage()
  const { isAuthenticated } = useAuth()
  const location = useLocation()
  const authModalCtx = useContext(AuthModalContext)

  // ─── Filter States ───
  const [selectedStars, setSelectedStars] = useState(0) // 0 = all
  const [selectedTag, setSelectedTag] = useState("ALL")
  const [selectedSort, setSelectedSort] = useState("newest") // newest | highest | lowest
  const [searchKeyword, setSearchKeyword] = useState("")
  const [debouncedKeyword, setDebouncedKeyword] = useState("")
  const [likingIds, setLikingIds] = useState(() => new Set())
  const [toggleLike] = useToggleTeacherReviewLikeMutation()
  const wasOpenRef = useRef(false)

  // Debounce search input (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedKeyword(searchKeyword.trim())
    }, 300)
    return () => clearTimeout(timer)
  }, [searchKeyword])

  // ─── Pagination & Infinite Scroll State (BR-EX-GV-09) ───
  const [page, setPage] = useState(1)
  const [accumulatedReviews, setAccumulatedReviews] = useState([])
  const [hasMore, setHasMore] = useState(false)

  // Every reopening starts from a clean filter state instead of inheriting
  // the previous session's tag/star/search selection.
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setSelectedStars(0)
      setSelectedTag("ALL")
      setSelectedSort("newest")
      setSearchKeyword("")
      setDebouncedKeyword("")
      setPage(1)
      setAccumulatedReviews([])
      setHasMore(false)
    }
    wasOpenRef.current = isOpen
  }, [isOpen])

  // Reset pagination and list whenever filters change
  useEffect(() => {
    setPage(1)
    setAccumulatedReviews([])
  }, [selectedStars, selectedTag, selectedSort, debouncedKeyword, slugOrId])

  // ─── Query Hook ───
  const {
    data: reviewsResponse,
    isLoading,
    isFetching,
  } = useGetExploreTeacherReviewsQuery(
    {
      slugOrId,
      stars: selectedStars,
      tag: selectedTag === "ALL" ? undefined : selectedTag,
      sort: selectedSort,
      keyword: debouncedKeyword,
      page,
      pageSize: 10,
    },
    {
      skip: !isOpen || !slugOrId,
    }
  )

  // Update accumulated list as new pages arrive
  useEffect(() => {
    if (!isOpen || !reviewsResponse) return
    const incoming = reviewsResponse.data || []
    const pagination = reviewsResponse.pagination || {}
    const totalPages = pagination.totalPages || 1
    const currentPage = pagination.page || page

    setHasMore(currentPage < totalPages)

    setAccumulatedReviews((prev) => {
      if (currentPage === 1) {
        return incoming
      }
      // Items can reappear on a later page after the list shifted (a new review
      // was posted): merge by reviewId so like state and content stay fresh.
      const incomingById = new Map(incoming.map((r) => [r.reviewId, r]))
      const merged = prev.map((r) =>
        incomingById.has(r.reviewId)
          ? { ...r, ...incomingById.get(r.reviewId) }
          : r,
      )
      const existingIds = new Set(merged.map((r) => r.reviewId))
      return [...merged, ...incoming.filter((r) => !existingIds.has(r.reviewId))]
    })
  }, [isOpen, reviewsResponse, page])

  // ─── Infinite Scroll Sentinel ───
  const sentinelRef = useRef(null)

  useEffect(() => {
    if (!isOpen || !hasMore || isFetching) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasMore && !isFetching) {
          setPage((p) => p + 1)
        }
      },
      { root: null, rootMargin: "150px", threshold: 0.1 }
    )

    const el = sentinelRef.current
    if (el) observer.observe(el)

    return () => {
      if (el) observer.unobserve(el)
    }
  }, [isOpen, hasMore, isFetching])

  // Summary numbers
  const reviewCount =
    reviewsResponse?.reviewCount != null
      ? reviewsResponse.reviewCount
      : initialReviewCount
  // No reviews yet: never show "0.0" or five filled stars.
  const ratingValue =
    Number(reviewCount) > 0
      ? formatRating(
          reviewsResponse?.rating != null
            ? reviewsResponse.rating
            : initialRating,
        )
      : "—"
  const filledStars =
    Number(reviewCount) > 0
      ? Math.round(
          Number(
            reviewsResponse?.rating != null
              ? reviewsResponse.rating
              : initialRating || 0,
          ),
        )
      : 0
  const starDistribution =
    reviewsResponse?.starDistribution || initialStarDistribution || {}
  const totalReviewsCount = reviewCount || 1

  const tagCounts = reviewsResponse?.tagCounts || {}

  const handleLike = async (review) => {
    if (!isAuthenticated) {
      authModalCtx?.openAuthModal?.("login", location.pathname)
      return
    }
    if (likingIds.has(review.reviewId)) return

    setLikingIds((prev) => new Set(prev).add(review.reviewId))
    try {
      const result = await toggleLike({
        slugOrId,
        reviewId: review.reviewId,
      }).unwrap()
      // Page 2+ lives in local state, so apply the authoritative server result.
      setAccumulatedReviews((prev) =>
        prev.map((item) =>
          item.reviewId === (result?.reviewId ?? review.reviewId)
            ? {
                ...item,
                isLiked: Boolean(result?.isLiked),
                likeCount: Number(result?.likeCount || 0),
              }
            : item,
        ),
      )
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

  const modalTitle = (
    <div className="flex items-center gap-2">
      <span className="w-2.5 h-2.5 rounded-full bg-[#990011] shrink-0" />
      <span className="font-extrabold text-slate-900 dark:text-white text-lg sm:text-xl">
        {t.courses?.student?.reviewsAboutTeacher
          ?.replace("{{name}}", teacherName)
          ?.replace("{{count}}", reviewCount) ||
          t.courses?.reviewsAboutTeacher
            ?.replace("{{name}}", teacherName)
            ?.replace("{{count}}", reviewCount) ||
          `Nhận xét về ${teacherName} (${reviewCount})`}
      </span>
    </div>
  )

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title={modalTitle}
      fullScreenOnMobile={false}
      className="md:max-w-2xl lg:max-w-3xl max-h-[90vh] flex flex-col"
      headerClassName="px-6 py-4 border-b border-slate-100 dark:border-[#3F3F3F] flex items-center justify-between shrink-0 bg-white dark:bg-[#1A1A1A]"
      bodyClassName="p-0 flex-1 overflow-y-auto bg-[#F8F9FA] dark:bg-[#121212] flex flex-col"
    >
      {/* ─── Fixed Header Section: Rating Breakdown + Filters ─── */}
      <div className="p-5 sm:p-6 bg-white dark:bg-[#1A1A1A] border-b border-slate-200/80 dark:border-[#3F3F3F] shrink-0 flex flex-col gap-5">
        {/* Rating Breakdown Row */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
          {/* Big Score + Stars */}
          <div className="sm:col-span-4 flex flex-col items-center sm:items-start text-center sm:text-left">
            <span className="text-4xl sm:text-5xl font-black text-slate-900 dark:text-white leading-tight">
              {ratingValue}
            </span>
            <div className="flex items-center gap-1 text-amber-400 mt-1">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  size={16}
                  className={
                    s <= filledStars
                      ? "fill-amber-400 text-amber-400"
                      : "text-slate-200 dark:text-[#333333]"
                  }
                />
              ))}
            </div>
            <span className="text-xs text-slate-500 dark:text-gray-400 font-medium mt-1">
              {t.courses?.student?.basedOnReviews?.replace(
                "{{count}}",
                formatTeacherNumber(reviewCount)
              ) ||
                t.courses?.basedOnReviews?.replace(
                  "{{count}}",
                  formatTeacherNumber(reviewCount)
                ) ||
                `Dựa trên ${reviewCount} nhận xét`}
            </span>
          </div>

          {/* 5-Star Distribution Bars */}
          <div className="sm:col-span-8 flex flex-col gap-1.5">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = starDistribution[star] || 0
              const pct =
                totalReviewsCount > 0
                  ? Math.round((count / totalReviewsCount) * 100)
                  : 0
              const isSelected = selectedStars === star
              return (
                <button
                  type="button"
                  key={star}
                  onClick={() =>
                    setSelectedStars((curr) => (curr === star ? 0 : star))
                  }
                  className={`flex items-center gap-2 text-xs font-semibold py-0.5 px-1.5 rounded-md transition-colors text-left cursor-pointer ${
                    isSelected ? "bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200" : "text-slate-600 dark:text-gray-300 hover:bg-slate-50 dark:hover:bg-[#2A2A2A]"
                  }`}
                >
                  <span className="w-10 shrink-0">
                    {t.courses?.starsCount?.replace("{{count}}", star) ||
                      `${star} sao`}
                  </span>
                  <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-[#333333] overflow-hidden">
                    <div
                      className="h-full bg-[#FBBF24] rounded-full transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-8 text-right text-slate-400 dark:text-gray-500 font-medium shrink-0">
                    {pct}%
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Highlight tag chips (Q14) — combines AND with stars/sort/keyword */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedTag("ALL")}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
              selectedTag === "ALL"
                ? "border-[#990011] bg-[#990011] text-white dark:border-[#FF6B6B] dark:bg-[#FF6B6B] dark:text-[#1A1A1A]"
                : "border-slate-200 text-slate-600 hover:border-[#990011]/40 dark:border-[#3F3F3F] dark:text-gray-300"
            }`}
          >
            {t.courses?.allTags || "Tất cả"} ({reviewCount})
          </button>
          {TEACHER_HIGHLIGHT_TAGS.map((tag) => (
            <button
              key={tag.code}
              type="button"
              onClick={() => setSelectedTag(tag.code)}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                selectedTag === tag.code
                  ? "border-[#990011] bg-[#990011] text-white dark:border-[#FF6B6B] dark:bg-[#FF6B6B] dark:text-[#1A1A1A]"
                  : "border-slate-200 text-slate-600 hover:border-[#990011]/40 dark:border-[#3F3F3F] dark:text-gray-300"
              }`}
            >
              {getTeacherTagLabel(tag.code, t.courses?.teacherReviewTags)} (
              {Number(tagCounts?.[tag.code] || 0)})
            </button>
          ))}
        </div>

        {/* Filter Controls Row: Star Filter, Sort, Search */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-3 border-t border-slate-100 dark:border-[#333333]">
          {/* Stars Dropdown */}
          <div className="sm:col-span-4 relative">
            <select
              value={selectedStars}
              onChange={(e) => setSelectedStars(Number(e.target.value))}
              aria-label={
                t.courses?.student?.filterByStars ||
                t.courses?.filterByStars ||
                "Lọc theo số sao"
              }
              className="w-full h-10 appearance-none pl-3 pr-8 rounded-xl border border-slate-200 dark:border-[#3F3F3F] bg-slate-50/50 dark:bg-[#242424] text-xs font-bold text-slate-700 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#990011] focus:border-[#990011] cursor-pointer"
            >
              <option value={0}>{t.courses?.allStars || "Tất cả sao"}</option>
              {[5, 4, 3, 2, 1].map((value) => (
                <option key={value} value={value}>
                  {t.courses?.starsCount?.replace("{{count}}", value) ||
                    `${value} sao`}
                </option>
              ))}
            </select>
            <ChevronDown
              size={14}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-gray-500 pointer-events-none"
            />
          </div>

          {/* Sort Dropdown */}
          <div className="sm:col-span-4 relative">
            <select
              value={selectedSort}
              onChange={(e) => setSelectedSort(e.target.value)}
              aria-label={
                t.courses?.student?.sortReviews ||
                t.courses?.sortReviews ||
                "Sắp xếp nhận xét"
              }
              className="w-full h-10 appearance-none pl-3 pr-8 rounded-xl border border-slate-200 dark:border-[#3F3F3F] bg-slate-50/50 dark:bg-[#242424] text-xs font-bold text-slate-700 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#990011] focus:border-[#990011] cursor-pointer"
            >
              <option value="newest">
                {t.courses?.sortNewest || "Mới nhất"}
              </option>
              <option value="highest">
                {t.courses?.sortHighest || "Đánh giá cao nhất"}
              </option>
              <option value="lowest">
                {t.courses?.sortLowest || "Đánh giá thấp nhất"}
              </option>
            </select>
            <ChevronDown
              size={14}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-gray-500 pointer-events-none"
            />
          </div>

          {/* Search Input (Debounced 300ms) */}
          <div className="sm:col-span-4 relative">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-gray-500"
            />
            <input
              type="text"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              placeholder={
                t.courses?.searchReviewsPlaceholder || "Tìm trong nhận xét..."
              }
              className="w-full h-10 pl-8 pr-3 rounded-xl border border-slate-200 dark:border-[#3F3F3F] bg-slate-50/50 dark:bg-[#242424] text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-gray-500 focus:outline-none focus:ring-1 focus:ring-[#990011] focus:border-[#990011]"
            />
          </div>
        </div>
      </div>

      {/* ─── Scrollable Reviews List ─── */}
      <div className="p-4 sm:p-6 flex-1 flex flex-col gap-3.5">
        {/* Initial Loading Skeleton */}
        {isLoading && accumulatedReviews.length === 0 ? (
          <div className="flex flex-col gap-3 animate-pulse">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-28 bg-white dark:bg-[#1A1A1A] rounded-2xl border border-slate-200 dark:border-[#3F3F3F]"
              />
            ))}
          </div>
        ) : accumulatedReviews.length === 0 ? (
          <div className="p-12 text-center bg-white dark:bg-[#1A1A1A] rounded-2xl border border-slate-200 dark:border-[#3F3F3F] text-slate-400 dark:text-gray-400 text-xs sm:text-sm">
            {t.courses?.student?.noMatchingReviews ||
              t.courses?.noMatchingReviews ||
              "Không tìm thấy nhận xét phù hợp với điều kiện lọc."}
          </div>
        ) : (
          <>
            {accumulatedReviews.map((rev) => {
              const revDate = rev.createdAt
                ? new Date(rev.createdAt).toLocaleDateString("vi-VN", {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                  })
                : ""
              return (
                <div
                  key={rev.reviewId}
                  className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#1A1A1A] border border-slate-200/90 dark:border-[#3F3F3F] shadow-2xs flex flex-col gap-2.5"
                >
                  <div className="flex items-center justify-between">
                    {/* Student avatar + name (BR-EX-GV-09) */}
                    <span className="flex min-w-0 items-center gap-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                      <span className="h-7 w-7 shrink-0 overflow-hidden rounded-full bg-slate-200 dark:bg-[#2A2A2A]">
                        {rev.studentAvatar ? (
                          <img
                            src={rev.studentAvatar}
                            alt={rev.studentName || "Học viên"}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center text-[10px] font-black text-slate-500 dark:text-gray-300">
                            {(rev.studentName || "H").slice(0, 1).toUpperCase()}
                          </span>
                        )}
                      </span>
                      <span className="truncate">{rev.studentName}</span>
                      {rev.isAnonymous && (
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-[#2A2A2A] dark:text-gray-400">
                          {t.courses?.anonymousBadge || "Ẩn danh"}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-[11px] text-slate-400 dark:text-gray-500">
                      {revDate}
                    </span>
                  </div>

                  {/* Stars Rating */}
                  <div className="flex items-center gap-0.5 text-amber-400">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        size={13}
                        className={
                          s <= Math.round(rev.rating)
                            ? "fill-amber-400 text-amber-400"
                            : "text-slate-200 dark:text-[#333333]"
                        }
                      />
                    ))}
                  </div>

                  {/* Highlight tags (BR-TE-05) */}
                  {Array.isArray(rev.highlightTags) && rev.highlightTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {rev.highlightTags.map((code) => (
                        <span
                          key={code}
                          className="rounded-full border border-[#990011]/15 bg-[#990011]/5 px-2 py-0.5 text-[10px] font-medium text-[#990011] dark:border-[#FF6B6B]/25 dark:bg-[#FF6B6B]/10 dark:text-[#FF8A8A]"
                        >
                          {getTeacherTagLabel(code, t.courses?.teacherReviewTags)}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Comment Body (optional on teacher reviews) */}
                  {rev.comment ? (
                    <p className="text-xs sm:text-sm text-slate-700 dark:text-gray-300 leading-relaxed">
                      {rev.comment}
                    </p>
                  ) : null}

                  {/* Class Link in Red */}
                  {rev.className && (
                    <div className="pt-1">
                      <Link
                        to={`/explore-courses/class/${rev.classId}`}
                        className="text-[11px] font-bold text-[#990011] dark:text-[#FF6B6B] hover:underline"
                      >
                        {t.courses?.classLabel || "Lớp:"} {rev.className}
                      </Link>
                    </div>
                  )}

                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => handleLike(rev)}
                      disabled={likingIds.has(rev.reviewId)}
                      aria-pressed={Boolean(rev.isLiked)}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold transition disabled:opacity-60 ${
                        rev.isLiked
                          ? "bg-[#990011]/10 text-[#990011] dark:bg-[#FF6B6B]/15 dark:text-[#FF8A8A]"
                          : "text-slate-500 hover:bg-slate-100 dark:text-gray-400 dark:hover:bg-[#2A2A2A]"
                      }`}
                    >
                      {likingIds.has(rev.reviewId) ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <ThumbsUp size={12} />
                      )}
                      {Number(rev.likeCount || 0) > 0
                        ? formatTeacherNumber(rev.likeCount)
                        : ""}
                    </button>
                  </div>
                </div>
              )
            })}

            {/* Sentinel element for infinite scroll */}
            <div ref={sentinelRef} className="h-4" />

            {/* Fetching next page indicator */}
            {isFetching && (
              <div className="flex items-center justify-center py-4 text-xs font-semibold text-slate-400 dark:text-gray-500 gap-2">
                <Loader2 size={16} className="animate-spin text-[#990011] dark:text-[#FF6B6B]" />
                <span>
                  {t.courses?.loadingMoreReviews || "Đang tải thêm nhận xét..."}
                </span>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}

export default TeacherReviewsModal
