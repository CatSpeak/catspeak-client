import React, { useEffect, useMemo, useState } from "react"
import { getProfilePath } from "@/shared/utils/navigation"
import { useSelector } from "react-redux"
import { Share2, Star, X } from "lucide-react"
import Confetti from "react-confetti"
import { selectIsAuthenticated, selectCurrentUser } from "@/store/slices/authSlice"
import { useGetPendingReviewQuery } from "@/store/api/reviewApi"
import { getNavigate } from "@/features/video-call/hooks/useNavigateRef"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { copyShareLink } from "@/shared/utils/shareUtils"
import { getSafeMediaUrl } from "@/features/courses/utils/courseUtils"
import { MASCOT_COMPLETION_CERTIFICATE } from "@/features/courses/constants/teacherEvaluation"
import TeacherEvaluationModal from "@/features/courses/components/TeacherEvaluationModal"
import Modal from "@/shared/components/ui/Modal"
import PillButton from "@/shared/components/ui/buttons/PillButton"

const getStorageKey = (userId) => {
  return userId ? `catspeak_dismissed_reviews_${userId}` : "catspeak_dismissed_reviews"
}

const getDismissedReviews = (userId) => {
  try {
    const raw = localStorage.getItem(getStorageKey(userId))
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

const isReviewPromptDismissed = (userId, classId) => {
  if (!classId) return false
  const dismissedMap = getDismissedReviews(userId)
  return Boolean(dismissedMap[classId])
}

const markReviewPromptDismissed = (userId, classId) => {
  if (!classId) return
  try {
    const key = getStorageKey(userId)
    const dismissedMap = getDismissedReviews(userId)
    dismissedMap[classId] = Date.now()
    localStorage.setItem(key, JSON.stringify(dismissedMap))
  } catch (e) {
    console.error("Failed to save dismissed review prompt to localStorage", e)
  }
}

/** Hook to obtain viewport dimensions for responsive full-screen confetti */
const useWindowSize = () => {
  const [size, setSize] = useState({
    width: typeof window !== "undefined" ? window.innerWidth : 600,
    height: typeof window !== "undefined" ? window.innerHeight : 800,
  })

  useEffect(() => {
    const handleResize = () => {
      setSize({
        width: window.innerWidth,
        height: window.innerHeight,
      })
    }
    window.addEventListener("resize", handleResize)
    return () => window.removeEventListener("resize", handleResize)
  }, [])

  return size
}

const CompletionReviewPrompt = () => {
  const isAuthenticated = useSelector(selectIsAuthenticated)
  const currentUser = useSelector(selectCurrentUser)
  const [dismissed, setDismissed] = useState(false)
  const [teacherModalOpen, setTeacherModalOpen] = useState(false)
  const [activeTeacherTarget, setActiveTeacherTarget] = useState(null)
  const { t } = useLanguage()
  const { formatDate } = useTimezone()
  const windowSize = useWindowSize()
  const popupT = t?.profile?.review?.popup || {}

  const userId =
    currentUser?.id ||
    currentUser?.userId ||
    currentUser?.accountId ||
    currentUser?._id ||
    "user"

  const { data: pending } = useGetPendingReviewQuery(undefined, {
    skip: !isAuthenticated || dismissed,
  })

  const pendingClassId = pending?.classId || pending?.id

  // Has this specific class's completion already been shown & dismissed
  // in a previous session? Re-checked whenever the pending class changes.
  const isAlreadyDismissedInStorage = useMemo(() => {
    if (!pendingClassId) return false
    return isReviewPromptDismissed(userId, pendingClassId)
  }, [pendingClassId, userId])

  const show = Boolean(
    isAuthenticated && pending && !dismissed && !isAlreadyDismissedInStorage,
  )

  // Single write path: storage is only touched when the user actually
  // closes the modal, never merely because the data arrived.
  const close = () => {
    setDismissed(true)
    if (pendingClassId) {
      markReviewPromptDismissed(userId, pendingClassId)
    }
  }

  const goReviewClass = () => {
    if (!pending) return
    close()
    getNavigate()?.(`/workspace/learning/class/${pending.classId}/review`)
  }

  const goReviewTeacher = () => {
    if (!pending) return
    // Snapshot the target before close(): dismissing flips the query to skip
    // and clears `pending`, which would leave the nested modal without a class.
    setActiveTeacherTarget({
      classId: pendingClassId,
      teacherName,
      hasClassReview,
    })
    close()
    setTeacherModalOpen(true)
  }

  const formatDateStr = (value) => {
    if (!value) return "—"
    if (formatDate) {
      const formatted = formatDate(String(value))
      if (formatted) return formatted
    }
    try {
      const d = new Date(value)
      const day = String(d.getDate()).padStart(2, "0")
      const month = String(d.getMonth() + 1).padStart(2, "0")
      const year = d.getFullYear()
      return `${day}/${month}/${year}`
    } catch {
      return String(value)
    }
  }

  const courseDisplayName =
    pending?.courseName || pending?.className || popupT.defaultCourseName || "Khóa học"

  const displayName =
    currentUser?.fullName ||
    currentUser?.name ||
    currentUser?.displayName ||
    currentUser?.username ||
    popupT.defaultStudentName ||
    "Học viên"

  const completionDate =
    pending?.completedAtUtc || pending?.completedAt || pending?.completionDate

  const completionDateStr = completionDate ? formatDateStr(completionDate) : "—"

  const thumbnail = getSafeMediaUrl(
    pending?.courseThumbnailUrl ||
      pending?.classThumbnailUrl ||
      pending?.thumbnailUrl,
  )

  const teacherName = pending?.teacherName || popupT.defaultTeacherName || "Giảng viên"
  const hasClassReview = Boolean(pending?.hasClassReview)
  const hasTeacherReview = Boolean(pending?.hasTeacherReview)

  const handleShare = async () => {
    const profileUrl = `${window.location.origin}${getProfilePath(userId)}`
    const shareText = (
      popupT.shareText || "Tôi đã hoàn thành khóa học {courseName} trên CatSpeak!"
    ).replace("{courseName}", courseDisplayName)

    if (navigator.share) {
      try {
        await navigator.share({
          title: courseDisplayName,
          text: shareText,
          url: profileUrl,
        })
        return
      } catch (err) {
        if (err.name === "AbortError") return
      }
    }
    await copyShareLink({
      url: profileUrl,
      successMessage:
        popupT.copySuccess || "Đã sao chép liên kết chứng nhận hoàn thành khóa học!",
      errorMessage: popupT.copyError || "Không thể sao chép liên kết",
    })
  }

  return (
    <>
      {show && (
        <div className="pointer-events-none fixed inset-0 z-[1400] overflow-hidden">
          <Confetti
            width={windowSize.width}
            height={windowSize.height}
            recycle={false}
            numberOfPieces={85}
            gravity={0.22}
            colors={["#990011", "#c00015", "#f59e0b", "#f97316", "#10b981", "#fbbf24"]}
          />
        </div>
      )}

      <Modal
        open={show}
        onClose={close}
        showCloseButton={false}
        fullScreenOnMobile={false}
        bodyClassName="p-0 !mb-0"
        className="max-h-[92vh] w-full max-w-[460px] rounded-3xl border border-gray-100 bg-white shadow-2xl dark:border-[#3F3F3F] dark:bg-[#1A1A1A]"
      >
        <div className="relative flex flex-col items-center overflow-y-auto px-6 pb-6 pt-5 text-center sm:px-7">
          <button
            type="button"
            aria-label={popupT.close || "Đóng"}
            onClick={close}
            className="absolute right-4 top-4 cursor-pointer rounded-full p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:text-gray-400 dark:hover:bg-[#2A2A2A] dark:hover:text-gray-200"
          >
            <X size={18} />
          </button>

          <img
            src={MASCOT_COMPLETION_CERTIFICATE}
            alt=""
            aria-hidden="true"
            className="h-28 w-auto object-contain sm:h-32"
          />

          <h2 className="mt-1 text-lg font-bold leading-snug tracking-tight text-gray-900 dark:text-white sm:text-xl">
            {(popupT.title || "Chúc mừng {studentName} đã hoàn thành khóa học!").replace(
              "{studentName}",
              displayName,
            )}
          </h2>

          <p className="mx-auto mt-2 max-w-[340px] text-xs leading-relaxed text-gray-500 dark:text-gray-400 sm:text-[13px]">
            {popupT.subtitle ||
              "Bạn có thể chia sẻ thành tích này lên trang cá nhân như một chứng thực hoàn thành khóa học."}
          </p>

          {/* Course info */}
          <div className="mt-4 w-full rounded-2xl border border-gray-100 bg-[#f9fafb] p-4 text-left dark:border-[#3F3F3F] dark:bg-[#222222]">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
              {popupT.courseInfo || "Thông tin khóa học"}
            </p>
            <div className="mt-2 flex items-start gap-3">
              {thumbnail ? (
                <img
                  src={thumbnail}
                  alt={courseDisplayName}
                  className="h-12 w-16 shrink-0 rounded-xl object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = "none"
                  }}
                />
              ) : (
                <div className="flex h-12 w-16 shrink-0 items-center justify-center rounded-xl bg-[#5C6AC4] text-sm font-bold text-white">
                  {courseDisplayName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="truncate text-sm font-bold text-gray-900 dark:text-white">
                  {courseDisplayName}
                </p>
                <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                  {popupT.teacherLabel || "Giảng viên"}:{" "}
                  <span className="font-medium text-gray-700 dark:text-gray-200">
                    {teacherName}
                  </span>
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {popupT.completedDate || "Ngày hoàn thành"}:{" "}
                  <span className="font-medium text-gray-700 dark:text-gray-200">
                    {completionDateStr}
                  </span>
                </p>
              </div>
            </div>
          </div>

          {/* Points banner */}
          <div className="mt-3 flex w-full items-start gap-2.5 rounded-2xl bg-emerald-50 px-4 py-3 text-left text-xs font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300 sm:text-[13px]">
            <Star size={16} className="mt-0.5 shrink-0 fill-emerald-500 text-emerald-500 dark:fill-emerald-400 dark:text-emerald-400" />
            <span>
              {popupT.bonusBanner ||
                "Nhận 50 điểm cho mỗi phần đánh giá khóa học và đánh giá giảng viên (tổng 100 điểm)!"}
            </span>
          </div>

          {/* Actions */}
          <div className="mt-4 flex w-full flex-col gap-2">
            <PillButton
              variant={hasClassReview ? "secondary" : "primary"}
              onClick={hasClassReview ? close : goReviewClass}
              disabled={hasClassReview}
              className="w-full"
            >
              {hasClassReview
                ? popupT.classReviewed || "Đã đánh giá lớp học"
                : popupT.reviewClass || "Đánh giá lớp học"}
            </PillButton>
            <PillButton
              variant={hasTeacherReview ? "secondary" : "outline"}
              onClick={hasTeacherReview ? close : goReviewTeacher}
              disabled={hasTeacherReview}
              className="w-full"
            >
              {hasTeacherReview
                ? popupT.teacherReviewed || "Đã đánh giá giảng viên"
                : popupT.reviewTeacher || "Đánh giá giảng viên"}
            </PillButton>
          </div>

          <div className="mt-2 flex w-full items-center gap-2.5">
            <PillButton variant="ghost" onClick={close} className="flex-1">
              {popupT.later || "Để sau"}
            </PillButton>
            <PillButton
              variant="primary"
              onClick={handleShare}
              startIcon={<Share2 size={16} />}
              className="flex-1"
            >
              {popupT.share || "Chia sẻ"}
            </PillButton>
          </div>
        </div>
      </Modal>

      <TeacherEvaluationModal
        open={teacherModalOpen}
        onClose={() => setTeacherModalOpen(false)}
        classId={activeTeacherTarget?.classId}
        teacherName={activeTeacherTarget?.teacherName}
        hasClassReview={Boolean(activeTeacherTarget?.hasClassReview)}
        onEvaluateCourse={() => {
          const targetId = activeTeacherTarget?.classId
          setTeacherModalOpen(false)
          if (targetId) {
            getNavigate()?.(`/workspace/learning/class/${targetId}/review`)
          }
        }}
      />
    </>
  )
}

export default CompletionReviewPrompt
