import React, { useEffect, useMemo, useState } from "react"
import { useInRouterContext, useLocation } from "react-router-dom"
import { getProfilePath } from "@/shared/utils/navigation"
import { useSelector } from "react-redux"
import { Share2, Star, X } from "lucide-react"
import Confetti from "react-confetti"
import {
  selectIsAuthenticated,
  selectCurrentUser,
  selectCurrentToken,
  decodeJwtPayload,
} from "@/store/slices/authSlice"
import { useGetPendingReviewQuery } from "@/store/api/reviewApi"
import {
  getLocation,
  getNavigate,
  subscribeToLocation,
} from "@/features/video-call/hooks/useNavigateRef"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { copyShareLink } from "@/shared/utils/shareUtils"
import { getSafeMediaUrl } from "@/features/courses/utils/courseUtils"
import { MASCOT_COMPLETION_CERTIFICATE } from "@/features/courses/constants/teacherEvaluation"
import TeacherEvaluationModal from "@/features/courses/components/TeacherEvaluationModal"
import Modal from "@/shared/components/ui/Modal"
import PillButton from "@/shared/components/ui/buttons/PillButton"

const LEGACY_STORAGE_KEY = "catspeak_dismissed_reviews_user"

// Matches `/review`, `/review-teacher`, `/workspace/learning/class/1/review`,
// `/workspace/learning/class/1/review-teacher/...` and nested review pages.
const REVIEW_ROUTE_PATTERN = /\/(?:review|review-teacher)(?:\/|$)/
// Prompts are deferred while the learner is in a live call: confetti + a modal
// over the video room is disruptive, so it re-appears after leaving /meet/.
const MEET_ROUTE_PATTERN = /\/meet(?:\/|$)/

const getInitialPathname = () => (
  typeof window !== "undefined" && typeof window.location?.pathname === "string"
    ? window.location.pathname
    : ""
)

const LocationPathnameBridge = ({ onChange }) => {
  const { pathname } = useLocation()
  useEffect(() => {
    onChange(pathname)
  }, [onChange, pathname])
  return null
}

/**
 * CompletionReviewPrompt is mounted by <AuthenticatedBackgroundFeatures />
 * as a sibling of <RouterProvider>, so it has no router context in the real
 * app. Reading the pathname through this bridge keeps the review-route
 * suppression working without crashing outside a Router.
 */
const LocationPathnameSync = ({ onChange }) => {
  const inRouterContext = useInRouterContext()

  // Outside a Router (the real app), follow the location registered by
  // RootLayout. SPA navigation does not fire popstate, so this subscription is
  // what keeps the review-route suppression current for the next queued prompt.
  useEffect(() => {
    if (inRouterContext || typeof window === "undefined") return undefined
    const sync = () => onChange(getLocation()?.pathname || getInitialPathname())
    sync()
    const unsubscribe = subscribeToLocation(sync)
    window.addEventListener("popstate", sync)
    window.addEventListener("hashchange", sync)
    return () => {
      unsubscribe()
      window.removeEventListener("popstate", sync)
      window.removeEventListener("hashchange", sync)
    }
  }, [inRouterContext, onChange])

  if (!inRouterContext) return null
  return <LocationPathnameBridge onChange={onChange} />
}

const getStorageKey = (userId) => {
  return userId ? `catspeak_dismissed_reviews_${userId}` : null
}

const getSessionStorageSafe = () => {
  try {
    return typeof sessionStorage !== "undefined" ? sessionStorage : null
  } catch {
    return null
  }
}

const clearLegacyDismissedStorage = () => {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(LEGACY_STORAGE_KEY)
    }
  } catch {
    // Ignore storage cleanup errors
  }
}

const getDismissedReviews = (userId) => {
  const key = getStorageKey(userId)
  const storage = getSessionStorageSafe()
  if (!key || !storage) return {}
  try {
    const raw = storage.getItem(key)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : {}
  } catch {
    return {}
  }
}

const isReviewPromptDismissed = (userId, classId, signature) => {
  if (!userId || !classId) return false
  const dismissedMap = getDismissedReviews(userId)
  const stored = dismissedMap[String(classId)]
  if (!stored) return false
  if (typeof stored === "string") return stored === signature
  return Boolean(stored)
}

const markReviewPromptDismissed = (userId, classId, signature) => {
  const key = getStorageKey(userId)
  const storage = getSessionStorageSafe()
  if (!key || !classId || !storage) return
  try {
    const dismissedMap = getDismissedReviews(userId)
    dismissedMap[String(classId)] = signature
    storage.setItem(key, JSON.stringify(dismissedMap))
  } catch (e) {
    console.error("Failed to save dismissed review prompt to sessionStorage", e)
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
  const token = useSelector(selectCurrentToken)
  const [dismissedKey, setDismissedKey] = useState(null)
  const [teacherModalOpen, setTeacherModalOpen] = useState(false)
  const [activeTeacherTarget, setActiveTeacherTarget] = useState(null)
  const [failedThumbnailUrl, setFailedThumbnailUrl] = useState(null)
  const [pathname, setPathname] = useState(
    () => getLocation()?.pathname || getInitialPathname(),
  )
  const { t } = useLanguage()
  const { formatDate } = useTimezone()
  const windowSize = useWindowSize()
  const popupT = t?.profile?.review?.popup || {}

  useEffect(() => {
    clearLegacyDismissedStorage()
  }, [])

  const tokenPayload = useMemo(() => {
    if (typeof token === "string" && token && typeof decodeJwtPayload === "function") {
      return decodeJwtPayload(token)
    }
    return null
  }, [token])

  const resolvedUserId = useMemo(() => {
    const directId =
      currentUser?.id ??
      currentUser?.userId ??
      currentUser?.accountId ??
      currentUser?._id
    if (
      directId !== undefined &&
      directId !== null &&
      String(directId).trim()
    ) {
      return String(directId).trim()
    }
    if (tokenPayload) {
      const jwtId =
        tokenPayload?.accountId ??
        tokenPayload?.nameid ??
        tokenPayload?.[
          "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier"
        ] ??
        tokenPayload?.sub
      if (jwtId !== undefined && jwtId !== null && String(jwtId).trim()) {
        return String(jwtId).trim()
      }
    }
    return null
  }, [currentUser, tokenPayload])

  const resolvedRole =
    currentUser?.accountType ||
    tokenPayload?.accountType ||
    tokenPayload?.role ||
    tokenPayload?.[
      "http://schemas.microsoft.com/ws/2008/06/identity/claims/role"
    ] ||
    ""
  const isTeacherPersona = Array.isArray(resolvedRole)
    ? resolvedRole.some((role) => String(role || "").trim().toLowerCase() === "teacher")
    : String(resolvedRole).trim().toLowerCase() === "teacher"

  const { data: pending } = useGetPendingReviewQuery(undefined, {
    skip: !isAuthenticated || !resolvedUserId || isTeacherPersona,
    refetchOnFocus: true,
    refetchOnReconnect: true,
  })

  const pendingClassId = pending?.classId || pending?.id
  const hasClassReview = Boolean(pending?.hasClassReview)
  const hasTeacherReview = Boolean(pending?.hasTeacherReview)
  const reviewSignature = `${hasClassReview}:${hasTeacherReview}`
  const currentPromptKey =
    resolvedUserId && pendingClassId
      ? `${resolvedUserId}:${pendingClassId}:${reviewSignature}`
      : null

  // Has this specific class's completion already been shown & dismissed
  // in this active session with the same review completion state?
  const isAlreadyDismissedInStorage = useMemo(() => {
    if (!resolvedUserId || !pendingClassId) return false
    return isReviewPromptDismissed(resolvedUserId, pendingClassId, reviewSignature)
  }, [pendingClassId, resolvedUserId, reviewSignature])

  const isDismissedInState = Boolean(
    currentPromptKey && dismissedKey === currentPromptKey,
  )

  const show = Boolean(
    isAuthenticated &&
      resolvedUserId &&
      !isTeacherPersona &&
      pendingClassId &&
      !teacherModalOpen &&
      !REVIEW_ROUTE_PATTERN.test(pathname) &&
      !MEET_ROUTE_PATTERN.test(pathname) &&
      !isDismissedInState &&
      !isAlreadyDismissedInStorage,
  )

  // Single write path: storage is only touched when the user actually
  // closes the modal, never merely because the data arrived.
  const close = () => {
    if (currentPromptKey) {
      setDismissedKey(currentPromptKey)
    }
    if (resolvedUserId && pendingClassId) {
      markReviewPromptDismissed(resolvedUserId, pendingClassId, reviewSignature)
    }
  }

  const goReviewClass = () => {
    if (!pendingClassId) return
    close()
    getNavigate()?.(`/workspace/learning/class/${pendingClassId}/review`)
  }

  const goReviewTeacher = () => {
    if (!pendingClassId) return
    // Snapshot the target before close() so nested modal keeps target data.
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
  const thumbnailError = Boolean(thumbnail) && failedThumbnailUrl === thumbnail

  const teacherName = pending?.teacherName || popupT.defaultTeacherName || "Giảng viên"

  const handleShare = async () => {
    const profileUrl = `${window.location.origin}${getProfilePath(resolvedUserId)}`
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

  const resolvedTitle = (
    popupT.title || "Chúc mừng {studentName} đã hoàn thành khóa học!"
  ).replace("{studentName}", displayName)

  return (
    <>
      <LocationPathnameSync onChange={setPathname} />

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
        ariaLabel={(popupT.ariaLabel || resolvedTitle).replace(
          "{studentName}",
          displayName,
        )}
        open={show}
        onClose={close}
        showCloseButton={false}
        fullScreenOnMobile={false}
        bodyClassName="p-0 !mb-0 min-h-0 overflow-hidden flex flex-col"
        className="flex h-auto max-h-[90vh] w-full max-w-[460px] flex-col rounded-3xl border border-gray-100 bg-white shadow-2xl dark:border-[#3F3F3F] dark:bg-[#1A1A1A]"
      >
        <div className="relative flex min-h-0 flex-1 flex-col">
          <button
            type="button"
            aria-label={popupT.close || "Đóng"}
            onClick={close}
            className="absolute right-4 top-4 z-10 cursor-pointer rounded-full p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:text-gray-400 dark:hover:bg-[#2A2A2A] dark:hover:text-gray-200"
          >
            <X size={18} />
          </button>

          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4 text-center sm:px-7">
            <img
              src={MASCOT_COMPLETION_CERTIFICATE}
              alt=""
              aria-hidden="true"
              className="mx-auto block h-20 w-auto object-contain sm:h-24"
            />

            <h2 className="mt-1 text-lg font-bold leading-snug tracking-tight text-gray-900 dark:text-white sm:text-xl">
              {resolvedTitle}
            </h2>

            <p className="mx-auto mt-2 max-w-[340px] text-xs leading-relaxed text-gray-500 dark:text-gray-400 sm:text-[13px]">
              {popupT.subtitle ||
                "Bạn có thể chia sẻ thành tích này lên trang cá nhân như một chứng thực hoàn thành khóa học."}
            </p>

            {/* Course info */}
            <div className="mt-3 w-full rounded-2xl border border-gray-100 bg-[#f9fafb] p-3 text-left dark:border-[#3F3F3F] dark:bg-[#222222]">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-400">
                {popupT.courseInfo || "Thông tin khóa học"}
              </p>
              <div className="mt-2 flex items-start gap-3">
                {thumbnail && !thumbnailError ? (
                  <img
                    src={thumbnail}
                    alt={courseDisplayName}
                    className="h-12 w-16 shrink-0 rounded-xl object-cover"
                    onError={() => setFailedThumbnailUrl(thumbnail)}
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
            <div className="mt-2.5 flex w-full items-start gap-2.5 rounded-2xl bg-emerald-50 px-4 py-2.5 text-left text-xs font-medium text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200 sm:text-[13px]">
              <Star size={16} className="mt-0.5 shrink-0 fill-emerald-600 text-emerald-600 dark:fill-emerald-400 dark:text-emerald-400" />
              <span>
                {popupT.bonusBanner ||
                  "Nhận 50 điểm cho mỗi phần đánh giá khóa học và đánh giá giảng viên (tổng 100 điểm)!"}
              </span>
            </div>
          </div>

          {/* Actions — kept outside the scroll area so the three bottom actions
              stay visible on 1280x800 screens. */}
          <div className="shrink-0 border-t border-gray-100 px-6 pb-4 pt-3 dark:border-[#3F3F3F] sm:px-7">
            <div className="flex w-full flex-col gap-2">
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
                variant={hasTeacherReview ? "secondary" : hasClassReview ? "primary" : "outline"}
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
                variant="secondary"
                onClick={handleShare}
                startIcon={<Share2 size={16} />}
                className="flex-1"
              >
                {popupT.share || "Chia sẻ"}
              </PillButton>
            </div>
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
