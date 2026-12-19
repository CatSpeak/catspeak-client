import React, { useEffect, useMemo, useRef, useState } from "react"
import { useNavigate, useParams, useSearchParams } from "react-router-dom"
import { toast } from "react-hot-toast"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import {
  useGetTeacherQuizDetailQuery,
  useGetTeacherQuizStudentsQuery,
  useGetTeacherQuizStatsQuery,
  usePublishTeacherQuizMutation,
  useCloseTeacherQuizMutation,
  useDeleteTeacherQuizMutation,
  useExportTeacherQuizReportMutation,
  useGradeTeacherEssayMutation,
  useGetTeacherStudentAttemptQuery,
  useReleaseQuizResultsMutation,
} from "@/store/api/coursesApi"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import { LoadingSpinner } from "@/shared/components/ui/indicators"
import { useGetPublicProfileQuery } from "@/store/api/userApi"
import Breadcrumb from "@/shared/components/ui/navigation/Breadcrumb"
import Pagination from "@/shared/components/ui/navigation/Pagination"
import RenderHTML from "@/shared/components/ui/RenderHTML"
import ProtectedImage from "@/shared/components/ui/ProtectedImage"
import { IconButton } from "@/shared/components/ui/buttons"
import { getSafeMediaUrl, getSafeRasterImageUrl } from "@/shared/utils/imageUtils"
import { useAuthenticatedMediaUrl } from "@/shared/utils/authenticatedMedia"
import { triggerFileDownloadFromResult } from "@/shared/utils/fileDownload"
import { getQuizErrorMessage, getQuizObjectFromResponse } from "@/features/courses/utils/quizUtils"
import TableColumnFilter from "./TableColumnFilter"
import MobileSubmissionsFilterModal from "./MobileSubmissionsFilterModal"

// Student Initials Helper
const getStudentInitials = (name, fallback) => {
  if (!name || typeof name !== "string") return fallback
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  }
  return name.slice(0, 2).toUpperCase()
}

const QuizStudentAvatar = ({ student, size = "md", fallbackInitials = "HV" }) => {
  const [failedUrl, setFailedUrl] = useState(null)
  const targetId =
    student?.studentId ||
    (typeof student?.id === "number" ||
      (typeof student?.id === "string" && !student?.id.startsWith("submission-"))
      ? student.id
      : null)

  const { data: profileResponse } = useGetPublicProfileQuery(targetId, {
    skip: Boolean(student?.avatar) || !targetId,
  })
  const profile = profileResponse?.data || profileResponse
  const avatarUrl = getSafeMediaUrl(
    student?.avatar ||
      profile?.avatarUrl ||
      profile?.avatar ||
      profile?.meetingAvatarUrl,
  )
  const hasError = Boolean(avatarUrl) && failedUrl === avatarUrl

  const studentName =
    student?.studentName ||
    student?.name ||
    profile?.fullName ||
    profile?.name ||
    fallbackInitials
  const initials = getStudentInitials(studentName, fallbackInitials)

  const sizeClasses =
    size === "sm" ? "w-10 h-10 text-xs" : "w-12 h-12 text-sm"

  if (avatarUrl && !hasError) {
    return (
      <img
        src={avatarUrl}
        alt={studentName}
        onError={() => setFailedUrl(avatarUrl)}
        className={`${sizeClasses} rounded-full object-cover shrink-0 border border-border dark:border-[#3F3F3F]`}
      />
    )
  }

  return (
    <div
      className={`${sizeClasses} rounded-full bg-[#990011] text-white font-bold flex items-center justify-center shrink-0 shadow-sm`}
    >
      {initials}
    </div>
  )
}

const QuizDetailImage = ({ src, alt, wrapperClassName, imgClassName }) => {
  const safeSrc = getSafeRasterImageUrl(src, { allowBlob: true })
  const [failedSrc, setFailedSrc] = useState(null)
  const hasError = Boolean(safeSrc) && failedSrc === safeSrc

  if (!safeSrc || hasError) return null

  return (
    <div className={wrapperClassName}>
      <ProtectedImage
        src={safeSrc}
        alt={alt}
        allowBlob
        onError={() => setFailedSrc(safeSrc)}
        className={imgClassName}
      />
    </div>
  )
}

import {
  Pencil,
  MoreVertical,
  HelpCircle,
  Clock,
  Calendar,
  CheckSquare,
  ChevronUp,
  ChevronDown,
  Flag,
  Play,
  Pause,
  ArrowLeft,
  BarChart2,
  Search,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Eye,
  SlidersHorizontal,
  Download,
  TrendingUp,
  TrendingDown,
  Check,
  Minus,
  Plus,
  Trash2,
  X,
} from "lucide-react"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
} from "recharts"

const SUBMISSIONS_PAGE_SIZE = 20

const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value)
const interpolate = (template, values) => Object.entries(values).reduce(
  (message, [key, value]) => message.replace(`{{${key}}}`, String(value)),
  template || "",
)

const getFirstPositiveNumber = (sources, keys) => {
  for (const source of sources) {
    if (!isRecord(source)) continue
    for (const key of keys) {
      const value = Number(source[key])
      if (Number.isFinite(value) && value > 0) return value
    }
  }
  return null
}

const getFirstNonNegativeNumber = (sources, keys) => {
  for (const source of sources) {
    if (!isRecord(source)) continue
    for (const key of keys) {
      const value = Number(source[key])
      if (Number.isFinite(value) && value >= 0) return value
    }
  }
  return null
}

const getFirstBoolean = (sources, keys) => {
  for (const source of sources) {
    if (!isRecord(source)) continue
    for (const key of keys) {
      if (typeof source[key] === "boolean") return source[key]
    }
  }
  return null
}

const getStudentsPageFromResponse = (response, requestedPage) => {
  const envelope = isRecord(response) ? response : null
  const payload = envelope && Object.prototype.hasOwnProperty.call(envelope, "data")
    ? envelope.data
    : response
  const payloadRecord = isRecord(payload) ? payload : null
  const nestedPayload = payloadRecord && Object.prototype.hasOwnProperty.call(payloadRecord, "data")
    ? payloadRecord.data
    : null
  const nestedPayloadRecord = isRecord(nestedPayload) ? nestedPayload : null

  const students = [
    payload,
    payloadRecord?.items,
    payloadRecord?.students,
    payloadRecord?.results,
    payloadRecord?.records,
    nestedPayload,
    nestedPayloadRecord?.items,
    nestedPayloadRecord?.students,
    nestedPayloadRecord?.results,
    nestedPayloadRecord?.records,
  ].find(Array.isArray) || []

  const paginationSources = [
    payloadRecord?.pagination,
    payloadRecord?.meta,
    nestedPayloadRecord?.pagination,
    nestedPayloadRecord?.meta,
    envelope?.pagination,
    envelope?.meta,
    nestedPayloadRecord,
    payloadRecord,
    envelope,
  ]
  const page = getFirstPositiveNumber(
    paginationSources,
    ["page", "currentPage", "pageNumber"],
  ) || requestedPage
  const pageSize = getFirstPositiveNumber(
    paginationSources,
    ["pageSize", "limit", "perPage"],
  ) || SUBMISSIONS_PAGE_SIZE
  const totalPages = getFirstPositiveNumber(
    paginationSources,
    ["totalPages", "pageCount"],
  )
  const totalItems = getFirstNonNegativeNumber(
    paginationSources,
    ["totalItems", "totalCount", "totalRecords"],
  )
  const explicitHasNext = getFirstBoolean(
    paginationSources,
    ["hasNextPage", "hasNext"],
  )
  const hasNextPage = explicitHasNext
    ?? (totalPages !== null ? page < totalPages : students.length === pageSize)

  return {
    students,
    page,
    pageSize,
    totalPages,
    totalItems,
    hasNextPage,
  }
}

const isEssayQuestion = (question) => (
  String(question?.type || "").trim().toLowerCase() === "essay"
)

const formatStatistic = (value, suffix = "") => {
  if (value === null || value === undefined || value === "") return "—"
  const number = Number(value)
  return Number.isFinite(number) ? `${number}${suffix}` : "—"
}

// Question Type Label Helper
const getQuestionTypeLabel = (typeRaw, qg) => {
  const type = String(typeRaw || "").trim()
  if (type === "MultipleChoiceSingle" || type === "mcq") {
    return qg.questionTypeSingleChoice
  }
  if (type === "MultipleChoiceMultiple") {
    return qg.questionTypeMultipleChoice
  }
  if (type === "TrueFalse") {
    return qg.questionTypeTrueFalse
  }
  if (type === "FillInBlank") {
    return qg.questionTypeFillBlank
  }
  if (type === "Essay" || type === "essay") {
    return qg.questionTypeEssay
  }
  return type || qg.questionTypeDefault
}

// Custom Recharts Tooltip
const CustomChartTooltip = ({ active, payload, label }) => {
  const { t } = useLanguage()
  const qg = t.courses?.grading?.teacherQuiz || {}
  if (active && payload && payload.length) {
    return (
      <div className="bg-white dark:bg-[#222222] p-2.5 rounded-xl shadow-lg border border-border dark:border-[#3F3F3F] text-xs">
        <p className="font-bold text-gray-900 dark:text-white">{qg.scoreRange}: {label}</p>
        <p className="text-[#990011] dark:text-[#FF6B6B] font-semibold mt-0.5">
          {qg.studentCount}: {payload[0].value}
        </p>
      </div>
    )
  }
  return null
}

// Status Badge Component
const StatusBadge = ({ status }) => {
  const { t } = useLanguage()
  const qg = t.courses?.grading?.teacherQuiz || {}
  const lower = String(status || "").toLowerCase()
  if (lower === "published" || lower === "open" || lower === "đang mở") {
    return (
      <span className="bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40 text-xs font-semibold px-3 py-1 rounded-full inline-flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        {qg.statusOpen}
      </span>
    )
  }
  if (lower === "draft" || lower === "bản nháp") {
    return (
      <span className="bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40 text-xs font-semibold px-3 py-1 rounded-full inline-flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
        {qg.statusDraft}
      </span>
    )
  }
  return (
    <span className="bg-gray-100 dark:bg-[#2A2A2A] text-gray-700 dark:text-gray-300 border border-border dark:border-[#3F3F3F] text-xs font-semibold px-3 py-1 rounded-full inline-flex items-center gap-1.5">
      <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
      {qg.statusClosed}
    </span>
  )
}

// Date Range Formatter
const formatDateRange = (openTime, closeTime, qg, formatDate) => {
  if (!openTime && !closeTime) return qg.noTimeLimit
  const start = openTime ? formatDate(openTime) : ""
  const end = closeTime ? formatDate(closeTime) : ""
  if (start && end) return `${start} - ${end}`
  if (start) return interpolate(qg.fromDate, { date: start })
  if (end) return interpolate(qg.dueDate, { date: end })
  return qg.notAvailable
}

// Relative Time Helper ("Last update: 3 min ago")
const formatTimeAgo = (dateStr, qg) => {
  if (!dateStr) return qg.timeUnknown
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return qg.timeUnknown
  const diffMs = Date.now() - d.getTime()
  if (diffMs < 0) return qg.inFuture
  const diffMins = Math.floor(diffMs / 60000)
  if (diffMins < 1) return qg.justNow
  if (diffMins < 60) return interpolate(qg.minutesAgo, { count: diffMins })
  const diffHours = Math.floor(diffMins / 60)
  if (diffHours < 24) return interpolate(qg.hoursAgo, { count: diffHours })
  const diffDays = Math.floor(diffHours / 24)
  return interpolate(qg.daysAgo, { count: diffDays })
}

// Submission Status Helper
const getSubmissionStatus = (student, qg) => {
  const statusRaw = String(student.submissionStatus || student.status || "").toLowerCase()
  if (statusRaw.includes("muộn") || statusRaw.includes("late")) {
    return { label: qg.submissionLate, style: "bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/40" }
  }
  if (
    statusRaw.includes("chưa") ||
    statusRaw.includes("not") ||
    statusRaw.includes("unsubmitted") ||
    (student.score == null && !statusRaw.includes("nộp") && !statusRaw.includes("submitted"))
  ) {
    return { label: qg.submissionNotSubmitted, style: "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40" }
  }
  return { label: qg.submissionSubmitted, style: "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40" }
}

// Grading Status Helper — consume the server-authored gradingStatus.
const GRADING_PILL_STYLES = {
  neutral:
    "bg-gray-100 dark:bg-[#2A2A2A] text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-[#3F3F3F]",
  amber:
    "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40",
  blue:
    "bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/40",
  emerald:
    "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40",
}

const getGradingStatus = (student, qg) => {
  const gradingRaw = String(student.gradingStatus || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "")

  if (gradingRaw === "notsubmitted") {
    return {
      label: qg.submissionNotSubmitted || qg.gradingNotGraded || "Chưa nộp",
      style: GRADING_PILL_STYLES.neutral,
    }
  }
  if (gradingRaw === "pendingmanualgrading") {
    return {
      label: qg.gradingPendingManual || "Chờ chấm tự luận",
      style: GRADING_PILL_STYLES.amber,
    }
  }
  if (gradingRaw === "pendingrelease") {
    return {
      label: qg.gradingPendingRelease || qg.notPublishedLabel || "Chưa công bố",
      style: GRADING_PILL_STYLES.blue,
    }
  }
  if (gradingRaw === "graded") {
    return {
      label: qg.gradingGraded || "Đã chấm",
      style: GRADING_PILL_STYLES.emerald,
    }
  }

  // Legacy fallback for rows without the server gradingStatus field.
  const legacyRaw = String(student.essayStatus || "").toLowerCase()
  if (
    legacyRaw.includes("chưa") ||
    legacyRaw.includes("ungraded") ||
    legacyRaw.includes("draft") ||
    legacyRaw.includes("chờ")
  ) {
    return { label: qg.gradingNotGraded, style: GRADING_PILL_STYLES.amber }
  }
  if (legacyRaw.includes("đã") || legacyRaw.includes("graded") || legacyRaw.includes("finalized")) {
    return { label: qg.gradingGraded, style: GRADING_PILL_STYLES.emerald }
  }
  return { label: qg.gradingNotGraded || "Chưa chấm", style: GRADING_PILL_STYLES.amber }
}

// Custom Audio Player Bar
const AudioPlayerBar = ({ src }) => {
  const { t } = useLanguage()
  const qg = t.courses?.grading?.teacherQuiz || {}
  const safeSrc = getSafeMediaUrl(src)
  const { url: resolvedSrc, error: srcError } = useAuthenticatedMediaUrl(safeSrc)
  const canPlay = Boolean(resolvedSrc) && !srcError
  const audioRef = React.useRef(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)

  const togglePlay = () => {
    if (!audioRef.current || !canPlay) return
    if (isPlaying) {
      audioRef.current.pause()
    } else {
      audioRef.current.play().catch(() => { })
    }
    setIsPlaying(!isPlaying)
  }

  const formatTime = (secs) => {
    if (!secs || Number.isNaN(secs)) return "0:00"
    const m = Math.floor(secs / 60)
    const s = Math.floor(secs % 60)
    return `${m}:${s < 10 ? "0" : ""}${s}`
  }

  return (
    <div className="mt-3 mb-3 w-full bg-gray-50 dark:bg-[#222222] border border-border dark:border-[#3F3F3F] p-3.5 rounded-2xl flex items-center gap-3">
      {resolvedSrc && (
        <audio
          ref={audioRef}
          src={resolvedSrc}
          onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
          onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
          onEnded={() => setIsPlaying(false)}
          className="hidden"
        />
      )}
      {/* Play / Pause Button placed to the left side of progress bar */}
      <button
        type="button"
        onClick={togglePlay}
        disabled={!canPlay}
        className="w-10 h-10 rounded-full bg-[#990011] hover:bg-[#80000e] text-white flex items-center justify-center transition-all shrink-0 cursor-pointer shadow-sm active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
        aria-label={isPlaying ? qg.pauseAudio : qg.playAudio}
      >
        {isPlaying ? (
          <Pause className="w-4 h-4 fill-current text-white" />
        ) : (
          <Play className="w-4 h-4 fill-current text-white ml-0.5" />
        )}
      </button>

      {/* Progress Track & Time Labels (Full width) */}
      <div className="flex-1 flex flex-col gap-1.5 min-w-0">
        <div
          className="w-full bg-gray-200 dark:bg-[#333333] h-2 rounded-full overflow-hidden relative cursor-pointer"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect()
            const pct = (e.clientX - rect.left) / rect.width
            if (audioRef.current && duration) {
              const newTime = pct * duration
              audioRef.current.currentTime = newTime
              setCurrentTime(newTime)
            }
          }}
        >
          <div
            className="bg-[#990011] h-full transition-all duration-150 rounded-full"
            style={{ width: `${duration ? (currentTime / duration) * 100 : 0}%` }}
          />
        </div>
        {/* Time Labels */}
        <div className="flex justify-between text-[11px] text-gray-500 dark:text-gray-400 font-bold px-0.5">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>
    </div>
  )
}

const TeacherAttemptState = ({
  title,
  message,
  onClose,
  onRetry,
  isLoading = false,
}) => {
  const { t } = useLanguage()
  const qg = t.courses?.grading?.teacherQuiz || {}

  return (
    <div className="w-full min-h-[450px] flex flex-col font-sans">
      <div className="pb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={onClose}
          className="w-9 h-9 rounded-xl border border-border dark:border-[#3F3F3F] hover:bg-gray-100 dark:hover:bg-[#2A2A2A] flex items-center justify-center text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
          title={qg.goBack}
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-xl md:text-2xl font-black text-gray-950 dark:text-white tracking-tight">
          {title}
        </h1>
      </div>
      <div className="min-h-[360px] bg-white dark:bg-[#1A1A1A] rounded-3xl border border-border dark:border-[#3F3F3F] flex flex-col items-center justify-center gap-4 p-8 text-center">
        {isLoading ? (
          <LoadingSpinner />
        ) : (
          <AlertCircle className="w-10 h-10 text-amber-500" />
        )}
        <p className="max-w-md text-sm font-semibold text-gray-600 dark:text-gray-300">{message}</p>
        {!isLoading && onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-xl bg-[#990011] px-4 py-2 text-xs font-bold text-white hover:bg-[#80000e]"
          >
            {qg.retry}
          </button>
        )}
      </div>
    </div>
  )
}

// Server-driven result-release control shared by the quiz header (overview,
// submissions list) and the per-student submission route.
const QuizReleaseControl = ({
  qg,
  isManualResultRelease,
  resultsReleased,
  submittedCount,
  releasedCount,
  pendingReleaseCount,
  releasableCount,
  isReleasingResults,
  onRequestReleaseResults,
  className = "",
}) => {
  if (!isManualResultRelease || submittedCount <= 0) return null

  const isPartial = releasedCount > 0 && pendingReleaseCount > 0
  const canReleaseMore = releasableCount > 0
  const awaitingGrading = pendingReleaseCount > 0 && !canReleaseMore
  const allReleased = pendingReleaseCount === 0 && (resultsReleased || releasedCount >= submittedCount)

  if (canReleaseMore) {
    const releaseMoreLabel = interpolate(
      qg.releaseMore || "Công bố thêm ({{count}})",
      { count: releasableCount },
    )
    const releaseLabel = isPartial
      ? releaseMoreLabel
      : (qg.releaseResults || "Công bố kết quả")

    return (
      <div className={`flex flex-col items-end gap-1 ${className}`}>
        {isPartial && (
          <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
            {interpolate(
              qg.releasePartial || "Đã công bố {{released}}/{{total}}",
              { released: releasedCount, total: submittedCount },
            )}
          </span>
        )}
        <button
          type="button"
          onClick={onRequestReleaseResults}
          disabled={isReleasingResults}
          aria-label={releaseLabel}
          className="border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 bg-white dark:bg-[#222222] hover:bg-emerald-50/70 dark:hover:bg-emerald-950/20 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{releaseLabel}</span>
        </button>
      </div>
    )
  }

  if (awaitingGrading) {
    return (
      <div className={`flex flex-col items-end gap-1 ${className}`}>
        {isPartial && (
          <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
            {interpolate(
              qg.releasePartial || "Đã công bố {{released}}/{{total}}",
              { released: releasedCount, total: submittedCount },
            )}
          </span>
        )}
        <button
          type="button"
          disabled
          aria-disabled="true"
          aria-label={qg.awaitingEssayGrading || "Chờ chấm bài"}
          className="border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold cursor-not-allowed opacity-80"
        >
          <Clock className="w-3.5 h-3.5" />
          <span>{qg.awaitingEssayGrading || "Chờ chấm bài"}</span>
        </button>
      </div>
    )
  }

  if (allReleased) {
    return (
      <span className={`border border-emerald-200 dark:border-emerald-900/40 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold ${className}`}>
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>{qg.resultsAllReleased || qg.resultsReleased || "Đã công bố kết quả"}</span>
      </span>
    )
  }

  return null
}

// Full-Page Student Attempt Grading View for Teacher
const TeacherStudentGradeView = ({ submission, quizDetail, onClose, classId, quizId, isManualResultRelease = false, resultsReleased = false, submittedCount = 0, releasedCount = 0, pendingReleaseCount = 0, releasableCount = 0, isReleasingResults = false, onRequestReleaseResults }) => {
  const { t, language } = useLanguage()
  const qg = t.courses?.grading?.teacherQuiz || {}
  const studentId = submission.studentId || submission.id || submission.studentCode
  const {
    data: attemptResponse,
    isLoading: isAttemptLoading,
    isFetching: isAttemptFetching,
    isError: isAttemptError,
    refetch: refetchAttempt,
  } = useGetTeacherStudentAttemptQuery(
    { classId, quizId, studentId },
    { skip: !classId || !quizId || !studentId },
  )
  const attemptData = getQuizObjectFromResponse(attemptResponse)

  const [gradeEssay] = useGradeTeacherEssayMutation()
  const [selectedQuestionIndex, setSelectedQuestionIndex] = useState(0)
  const [essayScores, setEssayScores] = useState({})
  const [essayComments, setEssayComments] = useState({})
  const [confirmedGradedIds, setConfirmedGradedIds] = useState({})
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    setConfirmedGradedIds({})
    setEssayScores({})
    setEssayComments({})
    setSelectedQuestionIndex(0)
  }, [studentId, quizId])

  const hasUnsavedGrades =
    Object.keys(essayScores).length > 0 || Object.keys(essayComments).length > 0

  useEffect(() => {
    if (!hasUnsavedGrades || typeof window === "undefined") return undefined
    const handleBeforeUnload = (event) => {
      event.preventDefault()
      event.returnValue = ""
      return ""
    }
    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [hasUnsavedGrades])

  const requestClose = () => {
    if (hasUnsavedGrades) {
      const confirmClose =
        typeof window === "undefined" || typeof window.confirm !== "function"
          ? true
          : window.confirm(
            qg.unsavedGradesConfirm ||
              "Bạn có thay đổi điểm chưa lưu. Rời trang sẽ mất các thay đổi này. Bạn có chắc chắn muốn rời đi?",
          )
      if (!confirmClose) return
    }
    onClose?.()
  }

  const attemptTitle = quizDetail?.name || quizDetail?.title || qg.quizDetails

  if (!studentId) {
    return (
      <TeacherAttemptState
        title={attemptTitle}
        message={qg.studentNotIdentified}
        onClose={onClose}
      />
    )
  }

  if (isAttemptLoading || (isAttemptFetching && !attemptData)) {
    return (
      <TeacherAttemptState
        title={attemptTitle}
        message={qg.loadingStudentAttempt}
        onClose={onClose}
        isLoading
      />
    )
  }

  if (isAttemptError) {
    return (
      <TeacherAttemptState
        title={attemptTitle}
        message={qg.loadStudentAttemptError}
        onClose={onClose}
        onRetry={refetchAttempt}
      />
    )
  }

  if (!attemptData) {
    return (
      <TeacherAttemptState
        title={attemptTitle}
        message={qg.attemptDataUnavailable}
        onClose={onClose}
        onRetry={refetchAttempt}
      />
    )
  }

  const displayQuestions = Array.isArray(attemptData.questions)
    ? attemptData.questions
    : []

  if (displayQuestions.length === 0) {
    return (
      <TeacherAttemptState
        title={attemptTitle}
        message={qg.attemptQuestionsUnavailable}
        onClose={onClose}
        onRetry={refetchAttempt}
      />
    )
  }

  const studentName = attemptData?.studentName || submission.studentName || submission.name || qg.student
  const studentCode = attemptData?.studentCode || submission.studentCode || submission.studentId || qg.notAvailable
  const submissionTime = attemptData?.submittedAt || submission.submittedAt || submission.createdAt || submission.date

  const currentQuestion = displayQuestions[selectedQuestionIndex] || displayQuestions[0] || null
  const currentQuestionIndex = displayQuestions[selectedQuestionIndex]
    ? selectedQuestionIndex
    : 0
  const currentQId = currentQuestion ? (currentQuestion.questionId ?? currentQuestion.id) : null
  const isCurrentEssay = isEssayQuestion(currentQuestion)
  const rawPointsMax = currentQuestion?.points ?? currentQuestion?.maxPoints
  const pointsMax = Number.isFinite(Number(rawPointsMax))
    ? Number(rawPointsMax)
    : null

  const isQuestionConfirmedGraded = (q) => {
    if (!q) return false
    const qId = q.questionId ?? q.id
    if (qId !== undefined && qId !== null && confirmedGradedIds[String(qId)]) {
      return true
    }
    if (isEssayQuestion(q)) {
      return (
        (q.essayScore !== undefined && q.essayScore !== null) ||
        q.essayScoreFinalized === true ||
        (q.pointsEarned !== undefined && q.pointsEarned !== null)
      )
    }
    return (
      q.isCorrect !== undefined ||
      q.pointsEarned !== undefined ||
      q.status === "Đúng" ||
      q.status === "Sai"
    )
  }

  const totalQuestionsCount = displayQuestions.length
  const gradedQuestionsCount = displayQuestions.filter(isQuestionConfirmedGraded).length

  const scoreDisplay = attemptData?.displayScore ?? attemptData?.rawScore ?? submission.score ?? "—"
  const questionPoints = displayQuestions.map((q) => Number(q.points ?? q.maxPoints))
  const calculatedMaxScore = questionPoints.every(Number.isFinite)
    ? questionPoints.reduce((total, points) => total + points, 0)
    : null
  const maxScore = attemptData?.maxDisplayScore
    ?? attemptData?.maxScore
    ?? quizDetail?.maxScore
    ?? quizDetail?.points
    ?? calculatedMaxScore

  // Current question score & comment state
  const currentScoreVal = currentQId !== null && currentQId !== undefined
    ? (essayScores[currentQId] !== undefined
      ? essayScores[currentQId]
      : (currentQuestion?.essayScore ?? currentQuestion?.pointsEarned ?? ""))
    : ""
  const currentCommentVal = currentQId !== null && currentQId !== undefined
    ? (essayComments[currentQId] !== undefined
      ? essayComments[currentQId]
      : (currentQuestion?.essayComment ?? currentQuestion?.comment ?? ""))
    : ""

  const handleStepScore = (delta) => {
    if (!isCurrentEssay || currentQId === null || currentQId === undefined) return
    const parsedCurrentScore = Number.parseFloat(currentScoreVal)
    const currentScore = Number.isFinite(parsedCurrentScore) ? parsedCurrentScore : 0
    const upperBound = pointsMax ?? Number.POSITIVE_INFINITY
    const next = Math.max(
      0,
      Math.min(upperBound, Number.parseFloat((currentScore + delta).toFixed(2))),
    )
    setEssayScores((prev) => ({ ...prev, [currentQId]: next }))
  }

  const handleScoreInputChange = (val) => {
    if (!isCurrentEssay || currentQId === null || currentQId === undefined) return
    if (val === "") {
      setEssayScores((prev) => ({ ...prev, [currentQId]: "" }))
      return
    }
    const num = Number.parseFloat(val)
    if (!Number.isNaN(num)) {
      const clamped = Math.max(0, Math.min(pointsMax ?? Number.POSITIVE_INFINITY, num))
      setEssayScores((prev) => ({ ...prev, [currentQId]: clamped }))
    } else {
      setEssayScores((prev) => ({ ...prev, [currentQId]: val }))
    }
  }

  const handleSaveGrade = async (isDraft = false) => {
    if (!isCurrentEssay) {
      toast.error(qg.onlyEssayManualGrading)
      return
    }

    const targetStudentId = attemptData.studentId ?? submission.studentId ?? submission.id ?? studentId
    const targetAttemptNumber = Number(attemptData.attemptNumber ?? submission.attemptNumber)
    if (!targetStudentId || !Number.isInteger(targetAttemptNumber) || targetAttemptNumber <= 0) {
      toast.error(qg.missingAttemptInfo)
      return
    }

    const modifiedQIds = new Set([
      ...Object.keys(essayScores),
      ...Object.keys(essayComments),
    ])

    const questionsToGrade = []
    let hasMissingScore = false
    let hasInvalidScore = false

    displayQuestions.forEach((q) => {
      const qId = q.questionId ?? q.id
      if (qId === null || qId === undefined) return

      if (!isEssayQuestion(q)) return

      if (!modifiedQIds.has(String(qId))) return

      let scoreVal
      if (Object.prototype.hasOwnProperty.call(essayScores, qId)) {
        if (essayScores[qId] === "") {
          hasMissingScore = true
          return
        }
        scoreVal = Number.parseFloat(essayScores[qId])
      } else if (q.essayScore !== undefined && q.essayScore !== null) {
        scoreVal = Number.parseFloat(q.essayScore)
      } else if (q.pointsEarned !== undefined && q.pointsEarned !== null) {
        scoreVal = Number.parseFloat(q.pointsEarned)
      } else {
        hasMissingScore = true
        return
      }

      const questionMax = Number(q.points ?? q.maxPoints)
      if (
        !Number.isFinite(scoreVal)
        || scoreVal < 0
        || (Number.isFinite(questionMax) && scoreVal > questionMax)
      ) {
        hasInvalidScore = true
        return
      }

      const commentVal = essayComments[qId] !== undefined
        ? essayComments[qId]
        : (q.essayComment ?? q.comment ?? "")

      questionsToGrade.push({
        questionId: qId,
        score: scoreVal,
        comment: commentVal,
      })
    })

    if (hasMissingScore) {
      toast.error(qg.essayScoreRequired)
      return
    }

    if (hasInvalidScore) {
      toast.error(qg.invalidEssayScore)
      return
    }

    if (questionsToGrade.length === 0) {
      toast.error(qg.scoreOrCommentRequired)
      return
    }

    setIsSaving(true)
    try {
      const results = await Promise.allSettled(
        questionsToGrade.map((item) =>
          gradeEssay({
            classId,
            quizId,
            questionId: item.questionId,
            studentId: targetStudentId,
            attemptNumber: targetAttemptNumber,
            score: item.score,
            comment: item.comment,
            isDraft,
          }).unwrap(),
        ),
      )

      const succeededIds = []
      let firstError = null
      results.forEach((result, idx) => {
        const qId = String(questionsToGrade[idx].questionId)
        if (result.status === "fulfilled") {
          succeededIds.push(qId)
        } else if (!firstError) {
          firstError = result.reason
        }
      })

      if (succeededIds.length > 0) {
        setConfirmedGradedIds((prev) => {
          const next = { ...prev }
          succeededIds.forEach((id) => {
            next[id] = true
          })
          return next
        })
        setEssayScores((prev) => {
          const next = { ...prev }
          succeededIds.forEach((id) => {
            delete next[id]
          })
          return next
        })
        setEssayComments((prev) => {
          const next = { ...prev }
          succeededIds.forEach((id) => {
            delete next[id]
          })
          return next
        })
        if (refetchAttempt) {
          await refetchAttempt()
        }
      }

      if (firstError) {
        toast.error(getQuizErrorMessage(firstError, language, qg.saveGradeError))
      } else if (succeededIds.length > 0) {
        const msg =
          succeededIds.length === 1
            ? isDraft
              ? qg.gradeDraftSaved
              : qg.gradingCompleted
            : interpolate(
                isDraft
                  ? qg.gradeDraftSavedMultiple
                  : qg.gradingCompletedMultiple,
                { count: succeededIds.length },
              )
        toast.success(msg)
      }
    } catch (err) {
      toast.error(getQuizErrorMessage(err, language, qg.saveGradeError))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-[#121212] flex flex-col font-sans pb-24">
      {/* Top Header Bar */}
      <div className="pb-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={requestClose}
            className="w-11 h-11 rounded-xl border border-border dark:border-[#3F3F3F] hover:bg-gray-100 dark:hover:bg-[#2A2A2A] flex items-center justify-center text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
            title={qg.goBack}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-xl md:text-2xl font-black text-gray-950 dark:text-white tracking-tight">
            {attemptTitle}
          </h1>
        </div>

        {/* Right Header: Grading progress + Score badge */}
        <div className="flex items-center gap-3 sm:gap-6">
          {isManualResultRelease && (
            <QuizReleaseControl
              qg={qg}
              isManualResultRelease={isManualResultRelease}
              resultsReleased={resultsReleased}
              submittedCount={submittedCount}
              releasedCount={releasedCount}
              pendingReleaseCount={pendingReleaseCount}
              releasableCount={releasableCount}
              isReleasingResults={isReleasingResults}
              onRequestReleaseResults={onRequestReleaseResults}
            />
          )}
          <div className="flex items-center gap-3">
            <div className="flex flex-col items-end gap-0.5">
              <span className="text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide">{qg.graded}</span>
              <span className="text-xs font-black text-gray-800 dark:text-gray-200">
                {interpolate(qg.gradedQuestionsCount, {
                  graded: gradedQuestionsCount,
                  total: totalQuestionsCount,
                })}
              </span>
            </div>
            <div className="w-28 h-2 bg-gray-200 dark:bg-[#333333] rounded-full overflow-hidden">
              <div
                className="bg-[#990011] h-full rounded-full transition-all duration-300"
                style={{ width: `${totalQuestionsCount ? (gradedQuestionsCount / totalQuestionsCount) * 100 : 0}%` }}
              />
            </div>
          </div>

          <div className="bg-red-50 dark:bg-red-950/30 border border-red-100 dark:border-red-900/40 rounded-2xl px-4 py-2 flex items-center gap-2">
            <span className="text-xs font-bold text-gray-500 dark:text-gray-400">{qg.score}</span>
            <span className="text-xl md:text-2xl font-black text-[#990011] dark:text-[#FF6B6B]">
              {scoreDisplay}{maxScore !== null && maxScore !== undefined ? `/${maxScore}` : ""}
            </span>
          </div>
        </div>
      </div>

      {/* Main Content Body */}
      <div className="flex-1 w-full mx-auto grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
        {/* Left Column: Active Question & Answer Details */}
        {currentQuestion ? (
          <div className="bg-white dark:bg-[#1A1A1A] rounded-3xl p-6 md:p-8 border border-border dark:border-[#3F3F3F] flex flex-col gap-6 shadow-sm">
            {/* Question Header */}
            <div className="flex items-center justify-between border-b border-border dark:border-[#3F3F3F] pb-4">
              <h2 className="text-xl md:text-2xl font-black text-[#990011] dark:text-[#FF6B6B] tracking-tight">
                {interpolate(qg.questionNumber, { number: currentQuestionIndex + 1 })}
              </h2>
              <span className="px-3.5 py-1 bg-gray-100 dark:bg-[#2A2A2A] border border-border dark:border-[#3F3F3F] rounded-xl text-xs font-bold text-gray-700 dark:text-gray-300">
                {pointsMax !== null
                  ? interpolate(qg.points, { count: pointsMax })
                  : qg.noMaximumScore}
              </span>
            </div>

            {/* Question Type Label */}
            <div className="text-sm font-bold text-gray-700 dark:text-gray-300">
              <span className="font-extrabold text-gray-900 dark:text-white">{getQuestionTypeLabel(currentQuestion.type, qg)}</span>
            </div>

            {/* Question Prompt */}
            {currentQuestion.content && (
              <div className="text-sm md:text-base font-bold text-gray-800 dark:text-gray-200 leading-relaxed">
                <RenderHTML html={currentQuestion.content} />
              </div>
            )}

            {/* Question Image Media */}
            <QuizDetailImage
              src={currentQuestion.mediaUrl || currentQuestion.imageUrl}
              alt={interpolate(qg.questionIllustration, {
                number: currentQuestionIndex + 1,
              })}
              wrapperClassName="rounded-2xl overflow-hidden border border-border dark:border-[#3F3F3F] bg-gray-50 dark:bg-[#222222] flex items-center justify-center p-2"
              imgClassName="max-h-80 max-w-full w-auto h-auto object-contain rounded-xl shadow-sm"
            />

            {/* Question Audio Media */}
            {currentQuestion.audioUrl && (
              <AudioPlayerBar src={currentQuestion.audioUrl} />
            )}

            {/* Student Answer Box */}
            <div className="flex flex-col gap-2 pt-2 border-t border-border dark:border-[#3F3F3F]">
              <span className="text-xs font-extrabold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                {qg.answerLabel}
              </span>

              {isCurrentEssay ? (
                <div className="bg-gray-50/80 dark:bg-[#222222] border border-border dark:border-[#3F3F3F] rounded-2xl p-5 text-sm font-medium text-gray-800 dark:text-gray-200 leading-relaxed min-h-[120px] whitespace-pre-wrap">
                  {currentQuestion.studentFillText || currentQuestion.answerText || qg.noStudentEssayAnswer}
                </div>
              ) : currentQuestion.type === "FillInBlank" ? (
                <div className="flex flex-col gap-3 text-xs">
                  <div className="bg-gray-50 dark:bg-[#222222] border border-border dark:border-[#3F3F3F] rounded-2xl p-4">
                    <span className="font-bold text-gray-500 dark:text-gray-400 block mb-1">{qg.studentAnswer}</span>
                    <p className="text-gray-900 dark:text-white font-bold whitespace-pre-wrap">
                      {currentQuestion.studentFillText || currentQuestion.answerText || currentQuestion.fillText || qg.noAnswer}
                    </p>
                  </div>
                  <div className="bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/40 rounded-2xl p-4 text-emerald-900 dark:text-emerald-300">
                    <span className="font-bold text-emerald-700 dark:text-emerald-400 block mb-1">{qg.correctAnswer}</span>
                    <p className="font-extrabold text-emerald-950 dark:text-emerald-200">
                      {Array.isArray(currentQuestion.correctAnswers)
                        ? currentQuestion.correctAnswers.join(" / ")
                        : (currentQuestion.correctAnswer || qg.noCorrectAnswer)}
                    </p>
                  </div>
                </div>
              ) : (
                /* Multiple Choice / TrueFalse Option List */
                <div className="space-y-2.5 text-xs">
                  {Array.isArray(currentQuestion.options) && currentQuestion.options.map((opt, optIdx) => {
                    const strIdx = String(optIdx)
                    const studentOpts = Array.isArray(currentQuestion.studentOptions) ? currentQuestion.studentOptions.map(String) : []
                    const rawCorrect = currentQuestion.correctAnswers || currentQuestion.correctAnswer || []
                    const correctAnswers = Array.isArray(rawCorrect) ? rawCorrect.map(String) : [String(rawCorrect)]

                    const isStudentPick = studentOpts.includes(strIdx) || studentOpts.includes(opt)
                    const isRightOpt = correctAnswers.includes(strIdx) || correctAnswers.includes(opt)
                    const isMultipleChoice = currentQuestion.type === "MultipleChoiceMultiple"

                    let style = "bg-gray-50 dark:bg-[#222222] border-border dark:border-[#3F3F3F] text-gray-700 dark:text-gray-300"
                    let boxStyle = "border-gray-300 dark:border-gray-600 bg-white dark:bg-[#1A1A1A]"
                    if (isStudentPick && isRightOpt) {
                      style = "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-300 font-bold"
                      boxStyle = "border-emerald-600 bg-emerald-600 text-white"
                    } else if (isStudentPick && !isRightOpt) {
                      style = "bg-red-50 dark:bg-red-950/30 border-red-300 dark:border-red-800 text-red-900 dark:text-red-300 font-bold"
                      boxStyle = "border-red-600 bg-red-600 text-white"
                    } else if (!isStudentPick && isRightOpt) {
                      style = "bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-300 font-bold"
                      boxStyle = "border-blue-600 bg-blue-600 text-white"
                    }

                    return (
                      <div key={optIdx} className={`p-3.5 border rounded-2xl flex items-center justify-between ${style}`}>
                        <div className="flex items-center gap-3">
                          {isMultipleChoice ? (
                            <div className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${boxStyle}`}>
                              {(isStudentPick || isRightOpt) && <Check className="w-3 h-3 stroke-[3]" />}
                            </div>
                          ) : (
                            <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${isStudentPick || isRightOpt ? (isStudentPick && isRightOpt ? "border-emerald-600" : isStudentPick ? "border-red-600" : "border-blue-600") : "border-gray-300 dark:border-gray-600 bg-white dark:bg-[#1A1A1A]"}`}>
                              {(isStudentPick || isRightOpt) && (
                                <div className={`w-2 h-2 rounded-full ${isStudentPick && isRightOpt ? "bg-emerald-600" : isStudentPick ? "bg-red-600" : "bg-blue-600"}`} />
                              )}
                            </div>
                          )}
                          <span className="font-semibold">{String.fromCharCode(65 + optIdx)}. {opt}</span>
                        </div>
                        {isStudentPick && <span className="text-[10px] font-black uppercase tracking-wider">{qg.selected}</span>}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-white dark:bg-[#1A1A1A] rounded-3xl p-12 text-center text-gray-400 dark:text-gray-500 font-bold border border-border dark:border-[#3F3F3F]">
            {qg.questionInformationNotFound}
          </div>
        )}

        {/* Right Column: Questions Navigation Grid & Grading Panel */}
        <div className="flex flex-col gap-6 select-none">
          {/* Card 1: Questions List Navigation Grid */}
          <div className="bg-white dark:bg-[#1A1A1A] rounded-3xl p-6 border border-border dark:border-[#3F3F3F] shadow-sm flex flex-col gap-4">
            <h3 className="text-base font-black text-center text-gray-900 dark:text-white tracking-tight">
              {qg.questionsList}
            </h3>
            <div className="border-b border-border dark:border-[#3F3F3F]" />

            <div className="grid grid-cols-5 gap-3 mx-auto">
              {displayQuestions.map((q, qIdx) => {
                const isCurrent = currentQuestionIndex === qIdx
                const isEssay = isEssayQuestion(q)
                const qId = q.questionId ?? q.id
                const hasGrade = isQuestionConfirmedGraded(q)
                const isPending = isEssay && !hasGrade

                let btnStyle = "bg-gray-200 dark:bg-[#2A2A2A] text-gray-800 dark:text-gray-200 font-bold hover:bg-gray-300 dark:hover:bg-[#333333]"
                if (isCurrent) {
                  btnStyle = "bg-[#990011] text-white font-extrabold shadow-sm border-2 border-[#990011]"
                } else if (isPending) {
                  btnStyle = "border-2 border-red-500 text-red-600 dark:text-red-400 bg-white dark:bg-[#1A1A1A] font-bold hover:bg-red-50 dark:hover:bg-red-950/20"
                }

                return (
                  <button
                    key={qId || qIdx}
                    type="button"
                    onClick={() => setSelectedQuestionIndex(qIdx)}
                    className={`w-11 h-11 rounded-full flex items-center justify-center text-sm transition-all cursor-pointer ${btnStyle}`}
                  >
                    {qIdx + 1}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Card 2: Grading & Feedback Panel */}
          <div className="bg-white dark:bg-[#1A1A1A] rounded-3xl p-6 border border-border dark:border-[#3F3F3F] shadow-sm flex flex-col gap-5">
            <h3 className="text-base font-black text-center text-gray-900 dark:text-white tracking-tight">
              {isCurrentEssay ? qg.gradingAndFeedback : qg.automaticGradingResult}
            </h3>
            <div className="border-b border-border dark:border-[#3F3F3F]" />

            {/* Student Avatar Card */}
            <div className="bg-gray-50 dark:bg-[#222222] border border-border dark:border-[#3F3F3F] rounded-2xl p-4 flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-gray-300 dark:bg-[#333333] shrink-0 flex items-center justify-center text-gray-600 dark:text-gray-300 font-bold text-sm">
                {studentName.charAt(0).toUpperCase()}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-extrabold text-gray-900 dark:text-white text-sm truncate">{studentName}</span>
                <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">{qg.studentCode}: {studentCode}</span>
                <span className="text-xs text-gray-400 dark:text-gray-500 font-medium">
                  {submissionTime
                    ? `${qg.submitted}: ${formatTimeAgo(submissionTime, qg)}`
                    : qg.noSubmissionTime}
                </span>
              </div>
            </div>

            {isCurrentEssay ? (
              <>
                {/* Score Stepper */}
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wide">{qg.score}</label>
                  <div className="flex items-center rounded-2xl overflow-hidden border border-border dark:border-[#3F3F3F] bg-gray-50 dark:bg-[#222222] p-1">
                    <button
                      type="button"
                      onClick={() => handleStepScore(-0.5)}
                      className="w-10 h-10 rounded-xl bg-gray-700 dark:bg-gray-600 hover:bg-gray-800 dark:hover:bg-gray-500 text-white flex items-center justify-center transition-all cursor-pointer shrink-0"
                      aria-label={qg.decreaseScore}
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <div className="flex-1 text-center font-extrabold text-sm text-gray-900 dark:text-white flex items-center justify-center gap-1 px-2">
                      <input
                        type="number"
                        step="0.5"
                        max={pointsMax ?? undefined}
                        min="0"
                        value={currentScoreVal}
                        onChange={(e) => handleScoreInputChange(e.target.value)}
                        placeholder={qg.scorePlaceholder}
                        className="w-20 text-center font-black text-red-700 dark:text-[#FF6B6B] bg-transparent focus:outline-none"
                      />
                      <span className="text-gray-400 dark:text-gray-500 font-bold">
                        / {pointsMax ?? "—"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleStepScore(0.5)}
                      className="w-10 h-10 rounded-xl bg-[#990011] hover:bg-[#80000e] text-white flex items-center justify-center transition-all cursor-pointer shrink-0"
                      aria-label={qg.increaseScore}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Feedback Textarea */}
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wide">{qg.feedback}</label>
                  <textarea
                    value={currentCommentVal}
                    onChange={(e) => {
                      if (currentQId !== null && currentQId !== undefined) {
                        setEssayComments((prev) => ({ ...prev, [currentQId]: e.target.value }))
                      }
                    }}
                    placeholder={qg.feedbackPlaceholder}
                    className="w-full p-4 border border-border dark:border-[#3F3F3F] rounded-2xl text-xs font-semibold text-gray-800 dark:text-gray-200 bg-gray-50/50 dark:bg-[#222222] min-h-[110px] resize-y focus:outline-none focus:ring-2 focus:ring-red-100 dark:focus:ring-red-900/30 focus:border-[#990011] transition-all"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleSaveGrade(false)}
                  disabled={
                    isSaving
                    || isAttemptFetching
                    || currentQId === null
                    || currentQId === undefined
                  }
                  className="bg-[#990011] hover:bg-[#80000e] text-white font-extrabold text-sm py-3.5 rounded-2xl w-full shadow-sm transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? qg.saving : qg.save}
                </button>
              </>
            ) : (
              <div className="rounded-2xl border border-blue-100 dark:border-blue-900/40 bg-blue-50/70 dark:bg-blue-950/30 p-4 text-center">
                <p className="text-xs font-semibold text-blue-800 dark:text-blue-300">
                  {qg.automaticallyGradedNotice}
                </p>
                <p className="mt-2 text-lg font-black text-gray-900 dark:text-white">
                  {currentQuestion.pointsEarned ?? "—"}
                  {pointsMax !== null ? `/${pointsMax}` : ""}
                </p>
                {typeof currentQuestion.isCorrect === "boolean" && (
                  <p className={`mt-1 text-xs font-bold ${currentQuestion.isCorrect ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
                    {currentQuestion.isCorrect ? qg.correct : qg.incorrect}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// Single Question Display Card
const QuestionDetailCard = ({ question, index }) => {
  const { t } = useLanguage()
  const qg = t.courses?.grading?.teacherQuiz || {}
  const [isFlagged, setIsFlagged] = useState(false)

  const points = question.points ?? question.score ?? 5
  const content = question.content || question.title || question.questionText || ""
  const options = Array.isArray(question.options) ? question.options : []
  const rawCorrect = question.correctAnswers || question.correctAnswer || question.answerText || question.solution
  const correctAnswers = Array.isArray(rawCorrect)
    ? rawCorrect.map((a) => String(a).trim())
    : (rawCorrect !== undefined && rawCorrect !== null && String(rawCorrect).trim() !== "" ? [String(rawCorrect).trim()] : [])

  const type = question.type || "MultipleChoiceSingle"
  const imageUrl = question.imageUrl || question.mediaUrl
  const audioUrl = question.audioUrl

  // Check if option is marked as correct
  const isOptionCorrect = (opt, optIdx) => {
    if (correctAnswers.length === 0) return false
    const letter = String.fromCharCode(65 + optIdx)
    const strOpt = String(opt).trim()
    return (
      correctAnswers.includes(strOpt) ||
      correctAnswers.includes(letter) ||
      correctAnswers.includes(String(optIdx))
    )
  }

  return (
    <div className="bg-white dark:bg-[#1A1A1A] rounded-3xl p-6 shadow-sm border border-border dark:border-[#3F3F3F] relative mb-4">
      {/* Header Row */}
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-lg font-bold text-[#990011] dark:text-[#FF6B6B]">
          {interpolate(qg.questionNumber, { number: index + 1 })}
        </h4>
        <div className="flex items-center gap-3">
          <span className="bg-gray-100 dark:bg-[#2A2A2A] text-gray-600 dark:text-gray-300 text-xs font-semibold px-3 py-1 rounded-lg">
            {interpolate(qg.points, { count: points })}
          </span>
          <button
            type="button"
            onClick={() => setIsFlagged(!isFlagged)}
            className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${isFlagged
              ? "border-red-500 bg-red-50 text-red-500"
              : "border-red-200 text-red-500 hover:bg-red-50"
              }`}
            title={isFlagged ? qg.unflag : qg.flag}
          >
            <Flag className={`w-3.5 h-3.5 ${isFlagged ? "fill-red-500" : ""}`} />
          </button>
        </div>
      </div>

      {/* Question Type Info */}
      <div className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-2">
        <span className="font-extrabold text-gray-900">{getQuestionTypeLabel(type, qg)}</span>
      </div>

      {/* Content / Prompt */}
      {content && (
        <div className="text-sm text-gray-700 dark:text-gray-300 font-medium leading-relaxed mb-4">
          <RenderHTML html={content} />
        </div>
      )}

      {/* Image Media Preview */}
      <QuizDetailImage
        src={imageUrl}
        alt={interpolate(qg.questionIllustration, { number: index + 1 })}
        wrapperClassName="mb-3 rounded-2xl overflow-hidden border border-border dark:border-[#3F3F3F] flex justify-center bg-gray-50 dark:bg-[#222222] p-2"
        imgClassName="max-h-48 max-w-xs sm:max-w-sm w-auto h-auto object-contain rounded-xl"
      />

      {/* Audio Media Player Bar */}
      {audioUrl && (
        <div className="mb-3">
          <AudioPlayerBar src={audioUrl} />
        </div>
      )}

      {/* Choice Options List */}
      {options.length > 0 && (
        <div className="space-y-3 mt-4">
          {options.map((opt, optIdx) => {
            const isCorrect = isOptionCorrect(opt, optIdx)
            const prefixLetter = String.fromCharCode(65 + optIdx)
            const hasPrefix = typeof opt === "string" && /^[A-Z]\.\s/.test(opt.trim())
            const displayText = hasPrefix ? opt : `${prefixLetter}. ${opt}`
            const isMultipleChoice = type === "MultipleChoiceMultiple"

            return (
              <div
                key={optIdx}
                className={`w-full p-4 rounded-2xl border flex items-center gap-3 text-sm font-medium transition-all ${isCorrect
                  ? "bg-red-50/50 dark:bg-red-950/30 border-red-300 dark:border-red-900/40 text-red-900 dark:text-red-200 font-bold"
                  : "bg-gray-50/70 dark:bg-[#222222] border-border dark:border-[#3F3F3F] text-gray-700 dark:text-gray-300"
                  }`}
              >
                {isMultipleChoice ? (
                  <div
                    className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors ${isCorrect ? "border-[#990011] bg-[#990011]" : "border-gray-300 dark:border-gray-600 bg-white dark:bg-[#1A1A1A]"
                      }`}
                  >
                    {isCorrect && (
                      <Check className="w-3.5 h-3.5 text-white stroke-[3]" />
                    )}
                  </div>
                ) : (
                  <div
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${isCorrect ? "border-[#990011]" : "border-gray-300 dark:border-gray-600 bg-white dark:bg-[#1A1A1A]"
                      }`}
                  >
                    {isCorrect && (
                      <div className="w-2.5 h-2.5 rounded-full bg-[#990011]" />
                    )}
                  </div>
                )}
                <span>{displayText}</span>
              </div>
            )
          })}
        </div>
      )}

      {/* Fill In Blank Correct Answer display */}
      {type === "FillInBlank" && (
        <div className="mt-3 p-4 bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/40 rounded-2xl text-xs text-emerald-900 dark:text-emerald-300 font-medium flex items-center gap-2.5 shadow-sm">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <div>
            <span className="font-extrabold text-emerald-800 dark:text-emerald-200">
              {correctAnswers.length > 0
                ? correctAnswers.join(" / ")
                : qg.noCorrectAnswer}
            </span>
          </div>
        </div>
      )}

      {/* Essay / Text Question info */}
      {type === "Essay" && (
        <div className="mt-3 p-4 bg-gray-50 dark:bg-[#222222] rounded-2xl border border-border dark:border-[#3F3F3F] text-xs text-gray-500 dark:text-gray-400 font-medium">
          {interpolate(qg.essayManualWordLimit, {
            count: question.maxWordCount || 500,
          })}
        </div>
      )}
    </div>
  )
}

// Main Teacher Quiz Detail View Component
const TeacherQuizDetailView = ({ classId, quizId, onEdit, onBack }) => {
  const { t, language } = useLanguage()
  const { formatDate } = useTimezone()
  const c = t?.courses || {}
  const cg = c?.grading || {}
  const qg = cg.teacherQuiz || {}
  const navigate = useNavigate()
  const routeParams = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const routeStudentId = routeParams.studentId || searchParams.get("studentId")

  const urlTab = searchParams.get("tab")
  const VALID_QUIZ_TABS = ["overview", "submissions", "stats"]
  const activeTab = (urlTab && VALID_QUIZ_TABS.includes(urlTab)) ? urlTab : "overview"

  const setActiveTab = (tab) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set("tab", tab)
      return next
    })
  }
  const [isQuestionsCollapsed, setIsQuestionsCollapsed] = useState(false)
  const [visibleQuestionsCount, setVisibleQuestionsCount] = useState(1)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [showCloseModal, setShowCloseModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [showReleaseModal, setShowReleaseModal] = useState(false)
  const [showPublishModal, setShowPublishModal] = useState(false)
  const releaseInFlightRef = useRef(false)

  // Submissions search, filter & modal state
  const [submissionSearch] = useState("")
  const [submissionPage, setSubmissionPage] = useState(1)
  const [selectedStudentSubmission, setSelectedStudentSubmission] = useState(null)
  const [submissionStatusFilter, setSubmissionStatusFilter] = useState("all")
  const [gradingStatusFilter, setGradingStatusFilter] = useState("all")
  const [scoreFilter, setScoreFilter] = useState("all")
  const [openFilterColumn, setOpenFilterColumn] = useState(null)
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false)

  const activeFiltersCount =
    (submissionStatusFilter !== "all" ? 1 : 0) +
    (gradingStatusFilter !== "all" ? 1 : 0) +
    (scoreFilter !== "all" ? 1 : 0)

  const submissionsServerStatus =
    submissionStatusFilter !== "all"
      ? submissionStatusFilter
      : gradingStatusFilter !== "all"
        ? gradingStatusFilter
        : ""
  const submissionsSortBy =
    scoreFilter === "desc" || scoreFilter === "asc" ? "score" : ""
  const submissionsSortDir =
    scoreFilter === "desc" ? "desc" : scoreFilter === "asc" ? "asc" : ""

  const activeSubmission = selectedStudentSubmission || (routeStudentId ? { studentId: routeStudentId, id: routeStudentId } : null)

  // Fetch Quiz Detail
  const {
    data: detailResponse,
    isLoading: isQuizLoading,
    isError: isQuizError,
    refetch: refetchQuiz,
  } = useGetTeacherQuizDetailQuery(
    { classId, quizId },
    { skip: !classId || !quizId }
  )
  const quizDetail = getQuizObjectFromResponse(detailResponse)
  const resultReleaseMode = String(quizDetail?.resultReleaseMode || "").trim().toLowerCase()
  const isManualResultRelease = resultReleaseMode === "manual"
  const resultsReleased =
    getFirstBoolean([quizDetail], ["resultsReleased", "ResultsReleased"]) === true
  const submittedCount =
    getFirstNonNegativeNumber([quizDetail], ["submittedCount", "SubmittedCount"]) ?? 0
  const releasedCount =
    getFirstNonNegativeNumber([quizDetail], ["releasedCount", "ReleasedCount"]) ?? 0
  const pendingReleaseCount =
    getFirstNonNegativeNumber([quizDetail], ["pendingReleaseCount", "PendingReleaseCount"]) ?? 0
  const releasableCount =
    getFirstNonNegativeNumber([quizDetail], ["releasableCount", "ReleasableCount"]) ?? 0

  // Fetch Students / Submissions from API
  const {
    data: studentsResponse,
    isLoading: isStudentsLoading,
    isFetching: isStudentsFetching,
    isError: isStudentsError,
    refetch: refetchStudents,
  } = useGetTeacherQuizStudentsQuery(
    {
      classId,
      quizId,
      search: submissionSearch,
      status: submissionsServerStatus,
      sortBy: submissionsSortBy,
      sortDir: submissionsSortDir,
      page: submissionPage,
      pageSize: SUBMISSIONS_PAGE_SIZE,
    },
    { skip: !classId || !quizId || activeTab !== "submissions" }
  )

  // Fetch Stats from API
  const {
    data: statsResponse,
    isLoading: isStatsLoading,
    isFetching: isStatsFetching,
    isError: isStatsError,
    refetch: refetchStats,
  } = useGetTeacherQuizStatsQuery(
    { classId, quizId },
    { skip: !classId || !quizId || activeTab !== "stats" }
  )

  // Export Report Mutation
  const [exportQuizReport, { isLoading: isExporting }] = useExportTeacherQuizReportMutation()

  // Mutations
  const [publishQuiz, { isLoading: isPublishing }] = usePublishTeacherQuizMutation()
  const [closeQuiz, { isLoading: isClosing }] = useCloseTeacherQuizMutation()
  const [deleteQuiz, { isLoading: isDeleting }] = useDeleteTeacherQuizMutation()
  const [releaseQuizResults, { isLoading: isReleasingResults }] = useReleaseQuizResultsMutation()

  // Extract student submission list and pagination from supported API envelopes.
  const studentsPageData = getStudentsPageFromResponse(studentsResponse, submissionPage)
  const studentsList = studentsPageData.students

  const pendingEssayTotal = useMemo(
    () =>
      studentsList.reduce((total, student) => {
        const count = Number(student?.pendingEssayCount)
        return total + (Number.isFinite(count) && count > 0 ? count : 0)
      }, 0),
    [studentsList],
  )

  // C8-02 fallback: the query now sends status/sortBy/sortDir to the server,
  // but the RTK endpoint does not forward those params yet. Keep a client-side
  // filter/sort over the loaded page so the chips are never silent no-ops.
  const visibleStudentsList = useMemo(() => {
    let list = [...studentsList]

    if (submissionStatusFilter !== "all") {
      list = list.filter((st) => {
        const sub = getSubmissionStatus(st, qg)
        if (submissionStatusFilter === "submitted") return sub.label === qg.submissionSubmitted
        if (submissionStatusFilter === "not_submitted") return sub.label === qg.submissionNotSubmitted
        if (submissionStatusFilter === "late") return sub.label === qg.submissionLate
        return true
      })
    }

    if (gradingStatusFilter !== "all") {
      list = list.filter((st) => {
        const statusKey = st.gradingStatus || st.grading_status
        if (statusKey) {
          if (gradingStatusFilter === "graded") return statusKey === "Graded"
          if (gradingStatusFilter === "not_graded") return statusKey !== "Graded"
          return true
        }
        const grad = getGradingStatus(st, qg)
        if (gradingStatusFilter === "graded") return grad.label === qg.gradingGraded
        if (gradingStatusFilter === "not_graded") return grad.label === qg.gradingNotGraded
        return true
      })
    }

    if (scoreFilter === "scored") {
      list = list.filter((st) => st.score !== null && st.score !== undefined && st.score !== "" && st.score !== "–")
    } else if (scoreFilter === "unscored") {
      list = list.filter((st) => st.score === null || st.score === undefined || st.score === "" || st.score === "–")
    } else if (scoreFilter === "desc") {
      list.sort((a, b) => {
        const scoreA = Number(a.score)
        const scoreB = Number(b.score)
        const validA = Number.isFinite(scoreA)
        const validB = Number.isFinite(scoreB)
        if (validA && validB) return scoreB - scoreA
        if (validA) return -1
        if (validB) return 1
        return 0
      })
    } else if (scoreFilter === "asc") {
      list.sort((a, b) => {
        const scoreA = Number(a.score)
        const scoreB = Number(b.score)
        const validA = Number.isFinite(scoreA)
        const validB = Number.isFinite(scoreB)
        if (validA && validB) return scoreA - scoreB
        if (validA) return -1
        if (validB) return 1
        return 0
      })
    }

    return list
  }, [studentsList, submissionStatusFilter, gradingStatusFilter, scoreFilter, qg])


  if (isQuizLoading) {
    return (
      <div
        role="status"
        aria-label={qg.loadingQuizDetails}
        className="flex justify-center items-center min-h-[450px]"
      >
        <LoadingSpinner />
      </div>
    )
  }

  if (isQuizError || !quizDetail) {
    return (
      <div className="mx-auto flex min-h-[400px] max-w-md flex-col items-center justify-center gap-4 text-center">
        <AlertCircle className="w-10 h-10 text-red-500" />
        <p className="text-sm font-semibold text-gray-700">
          {qg.loadQuizDetailsError}
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="rounded-xl border border-gray-300 px-4 py-2 text-xs font-bold text-gray-700"
          >
            {qg.goBack}
          </button>
          <button
            type="button"
            onClick={refetchQuiz}
            className="rounded-xl bg-[#990011] px-4 py-2 text-xs font-bold text-white"
          >
            {qg.retry}
          </button>
        </div>
      </div>
    )
  }

  const handleConfirmReleaseResults = async () => {
    // Guard against a double confirm click racing two idempotent POSTs.
    if (releaseInFlightRef.current) return
    releaseInFlightRef.current = true
    let result
    try {
      result = await releaseQuizResults({ classId, quizId }).unwrap()
    } catch {
      toast.error(
        qg.releaseResultsError || "Không thể công bố kết quả. Vui lòng thử lại.",
      )
      return
    } finally {
      releaseInFlightRef.current = false
    }

    const releasedCount = Number(result?.releasedCount ?? result?.ReleasedCount ?? 0)
    toast.success(
      interpolate(
        qg.releaseResultsSuccess ||
          "Đã công bố kết quả cho {{count}} học viên.",
        { count: releasedCount },
      ),
    )
    setShowReleaseModal(false)
    refetchQuiz()
    // The students query is skipped outside the submissions tab; calling a
    // skipped query's refetch would throw into the release error path.
    if (activeTab === "submissions") {
      refetchStudents()
    }
  }

  const releaseResultsModal = (
    <ConfirmationModal
      open={showReleaseModal}
      onClose={() => {
        if (!isReleasingResults) setShowReleaseModal(false)
      }}
      onConfirm={handleConfirmReleaseResults}
      title={qg.releaseResultsTitle || "Công bố kết quả?"}
      message={
        qg.releaseResultsConfirmMsg ||
        "Kết quả bài kiểm tra sẽ được công bố cho học viên đã nộp bài. Bạn có chắc chắn muốn tiếp tục?"
      }
      confirmText={
        isReleasingResults
          ? qg.releasingResults || "Đang công bố..."
          : qg.releaseResults || "Công bố kết quả"
      }
      cancelText={qg.cancel || "Hủy"}
      confirmVariant="primary"
      isPending={isReleasingResults}
    />
  )

  if (activeSubmission) {
    return (
      <>
        <TeacherStudentGradeView
          submission={activeSubmission}
          quizDetail={quizDetail}
          classId={classId}
          quizId={quizId}
          isManualResultRelease={isManualResultRelease}
          resultsReleased={resultsReleased}
          submittedCount={submittedCount}
          releasedCount={releasedCount}
          pendingReleaseCount={pendingReleaseCount}
          releasableCount={releasableCount}
          isReleasingResults={isReleasingResults}
          onRequestReleaseResults={() => setShowReleaseModal(true)}
          onClose={() => {
            setSelectedStudentSubmission(null)
            navigate(`/workspace/courses/class/${encodeURIComponent(classId)}/quiz/${encodeURIComponent(quizId)}?tab=submissions`)
          }}
        />
        {releaseResultsModal}
      </>
    )
  }

  const questions = Array.isArray(quizDetail?.questions) ? quizDetail.questions : []
  const totalQuestions = questions.length
  const timeLimit = quizDetail?.timeLimitMinutes
  const maxAttempts = quizDetail?.maxAttempts

  const submissionStatusOptions = [
    { label: qg.all || "Tất cả", value: "all" },
    { label: qg.submissionSubmitted || "Đã nộp", value: "submitted", style: "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40" },
    { label: qg.submissionNotSubmitted || "Chưa nộp", value: "not_submitted", style: "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40" },
    { label: qg.submissionLate || "Nộp muộn", value: "late", style: "bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/40" },
  ]

  const gradingStatusOptions = [
    { label: qg.all || "Tất cả", value: "all" },
    { label: qg.gradingGraded || "Đã chấm", value: "graded", style: "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40" },
    { label: qg.gradingNotGraded || "Chưa chấm", value: "not_graded", style: "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40" },
  ]

  const scoreOptions = [
    { label: qg.sortDefault || "Mặc định", value: "all" },
    { label: qg.sortScoreDesc || "Điểm cao đến thấp", value: "desc" },
    { label: qg.sortScoreAsc || "Điểm thấp đến cao", value: "asc" },
    { label: qg.hasScore || "Đã có điểm", value: "scored" },
    { label: qg.noScore || "Chưa có điểm", value: "unscored" },
  ]

  // Accept the documented object/envelope shapes and reject malformed payloads.
  const rawStatsData = (
    isRecord(statsResponse)
    && Object.prototype.hasOwnProperty.call(statsResponse, "data")
  )
    ? statsResponse.data
    : statsResponse
  const statsData = isRecord(rawStatsData) ? rawStatsData : null

  const distributionList = Array.isArray(statsData?.distribution)
    ? statsData.distribution
    : []

  const topMissedList = Array.isArray(statsData?.topMissedQuestions)
    ? [...statsData.topMissedQuestions]
        .filter((question) => {
          const percent = Number(question?.correctPercent)
          return !Number.isFinite(percent) || percent < 100
        })
        .sort((a, b) => {
          const aPercent = Number(a?.correctPercent)
          const bPercent = Number(b?.correctPercent)
          return (
            (Number.isFinite(aPercent) ? aPercent : 100) -
            (Number.isFinite(bPercent) ? bPercent : 100)
          )
        })
    : []

  const isQuizMutating = isPublishing || isClosing || isDeleting
  const quizStatusLower = String(quizDetail.status || "").trim().toLowerCase()

  const handlePublish = async () => {
    try {
      await publishQuiz({ classId, quizId }).unwrap()
      toast.success(qg.publishSuccess)
      refetchQuiz()
      return true
    } catch (err) {
      toast.error(getQuizErrorMessage(err, language, qg.publishError))
      return false
    }
  }

  const handleConfirmPublish = async () => {
    const published = await handlePublish()
    if (published) setShowPublishModal(false)
  }

  const handleConfirmClose = async () => {
    try {
      await closeQuiz({ classId, quizId }).unwrap()
      toast.success(qg.closeSuccess)
      setShowCloseModal(false)
      refetchQuiz()
    } catch (err) {
      toast.error(getQuizErrorMessage(err, language, qg.closeError))
    }
  }

  const handleConfirmDelete = async () => {
    try {
      await deleteQuiz({ classId, quizId }).unwrap()
      toast.success(qg.deleteSuccess)
      setShowDeleteModal(false)
      if (onBack) onBack()
      else navigate(`/workspace/courses/class/${classId}`)
    } catch (err) {
      toast.error(getQuizErrorMessage(err, language, qg.deleteError))
    }
  }

  const handleExportReport = async () => {
    try {
      const result = await exportQuizReport({ classId, quizId }).unwrap()
      triggerFileDownloadFromResult(
        result,
        interpolate(qg.reportFileName, { quizId }),
      )
      toast.success(qg.exportSuccess)
    } catch {
      toast.error(qg.exportError)
    }
  }

  return (
    <div className="w-full mx-auto">
      {/* Breadcrumb Navigation */}
      <Breadcrumb
        className="mb-4"
        items={[
          { label: qg.home, onClick: () => navigate("/workspace") },
          { label: qg.myCourses, onClick: () => navigate("/workspace/courses") },
          { label: qg.allCourses, onClick: () => navigate("/workspace/courses/all") },
          {
            label: qg.courseDetails,
            onClick: () => {
              if (quizDetail?.courseId) {
                navigate(`/workspace/courses/details/${encodeURIComponent(String(quizDetail.courseId))}`)
              } else {
                navigate("/workspace/courses")
              }
            },
          },
          {
            label: qg.classDetails,
            onClick: onBack || (() => navigate(`/workspace/courses/class/${classId}`)),
          },
          { label: quizDetail.name || quizDetail.title || qg.quizDetails },
        ]}
      />

      {/* Main Header Card */}
      <div className="bg-white dark:bg-[#1A1A1A] rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-sm border border-border dark:border-[#3F3F3F] mb-6">
        {/* Top Header Row */}
        <div className="flex items-start justify-between gap-3 sm:gap-4">
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              <h1 className="text-base sm:text-xl md:text-2xl font-bold text-gray-900 dark:text-white leading-snug break-words">
                {quizDetail.name || quizDetail.title || qg.quizDetails}
              </h1>
              <StatusBadge status={quizDetail.status} />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0 pt-0.5 relative">
            {isManualResultRelease && (
              <QuizReleaseControl
                qg={qg}
                isManualResultRelease={isManualResultRelease}
                resultsReleased={resultsReleased}
                submittedCount={submittedCount}
                releasedCount={releasedCount}
                pendingReleaseCount={pendingReleaseCount}
                releasableCount={releasableCount}
                isReleasingResults={isReleasingResults}
                onRequestReleaseResults={() => setShowReleaseModal(true)}
              />
            )}

            {/* Edit Button */}
            <button
              type="button"
              onClick={onEdit}
              className="border border-[#990011]/30 hover:border-[#990011] text-[#990011] dark:text-[#FF6B6B] bg-white dark:bg-[#222222] hover:bg-red-50/50 dark:hover:bg-red-950/20 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-all active:scale-95"
            >
              <Pencil className="w-3.5 h-3.5 text-[#990011] dark:text-[#FF6B6B]" />
              <span>{qg.edit}</span>
            </button>

            {/* Ellipsis Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-border dark:border-[#3F3F3F] hover:bg-gray-50 dark:hover:bg-[#2A2A2A] flex items-center justify-center text-gray-600 dark:text-gray-300 transition-colors cursor-pointer"
                aria-label={qg.moreOptions}
              >
                <MoreVertical className="w-4 h-4" />
              </button>

              {isMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-[#222222] rounded-2xl shadow-xl border border-border dark:border-[#3F3F3F] py-2 z-30 text-xs font-medium animate-in fade-in zoom-in-95 duration-100">
                  {quizStatusLower === "draft" && (
                    <button
                      type="button"
                      disabled={isQuizMutating}
                      onClick={() => {
                        setIsMenuOpen(false)
                        if (pendingEssayTotal > 0) {
                          setShowPublishModal(true)
                        } else {
                          handlePublish()
                        }
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-[#2A2A2A] text-emerald-600 dark:text-emerald-400 flex items-center gap-2 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{qg.publishQuiz}</span>
                    </button>
                  )}
                  {quizStatusLower === "open" && (
                    <button
                      type="button"
                      disabled={isQuizMutating}
                      onClick={() => {
                        setIsMenuOpen(false)
                        setShowCloseModal(true)
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-[#2A2A2A] text-amber-600 dark:text-amber-400 flex items-center gap-2 disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>{qg.closeQuiz}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isQuizMutating}
                    onClick={() => {
                      setIsMenuOpen(false)
                      setShowDeleteModal(true)
                    }}
                    className="w-full text-left px-4 py-2.5 hover:bg-red-50 dark:hover:bg-red-950/20 text-red-600 dark:text-red-400 flex items-center gap-2 disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{qg.deleteQuiz}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 4 Stat Cards Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 mt-4 sm:mt-6">
          {/* Card 1: Số câu hỏi */}
          <div className="bg-gray-100/80 dark:bg-[#222222] rounded-xl sm:rounded-2xl p-3 sm:p-4 flex items-center gap-2.5 sm:gap-3 border border-gray-200/80 dark:border-[#3F3F3F] shadow-sm">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white dark:bg-[#1A1A1A] text-[#990011] dark:text-[#FF6B6B] flex items-center justify-center shrink-0 shadow-sm border border-gray-200/50 dark:border-[#3F3F3F]">
              <HelpCircle className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-sm text-gray-500 dark:text-gray-400 font-medium truncate">{qg.questionCountLabel}</p>
              <p className="text-sm sm:text-sm font-bold text-gray-900 dark:text-white mt-0.5 truncate">
                {interpolate(qg.questionCountValue, { count: totalQuestions })}
              </p>
            </div>
          </div>

          {/* Card 2: Thời gian */}
          <div className="bg-gray-100/80 dark:bg-[#222222] rounded-xl sm:rounded-2xl p-3 sm:p-4 flex items-center gap-2.5 sm:gap-3 border border-gray-200/80 dark:border-[#3F3F3F] shadow-sm">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white dark:bg-[#1A1A1A] text-[#990011] dark:text-[#FF6B6B] flex items-center justify-center shrink-0 shadow-sm border border-gray-200/50 dark:border-[#3F3F3F]">
              <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-sm text-gray-500 dark:text-gray-400 font-medium truncate">{qg.durationLabel}</p>
              <p className="text-sm sm:text-sm font-bold text-gray-900 dark:text-white mt-0.5 truncate">
                {timeLimit !== null && timeLimit !== undefined
                  ? interpolate(qg.minutes, { count: timeLimit })
                  : qg.noTimeLimit}
              </p>
            </div>
          </div>

          {/* Card 3: Thời hạn */}
          <div className="bg-gray-100/80 dark:bg-[#222222] rounded-xl sm:rounded-2xl p-3 sm:p-4 flex items-center gap-2.5 sm:gap-3 border border-gray-200/80 dark:border-[#3F3F3F] shadow-sm">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white dark:bg-[#1A1A1A] text-[#990011] dark:text-[#FF6B6B] flex items-center justify-center shrink-0 shadow-sm border border-gray-200/50 dark:border-[#3F3F3F]">
              <Calendar className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] sm:text-sm text-gray-500 dark:text-gray-400 font-medium truncate">{qg.deadlineLabel}</p>
              <div className="text-[11px] sm:text-sm font-bold text-gray-900 dark:text-white mt-0.5 leading-snug break-words">
                {formatDateRange(quizDetail.openTime, quizDetail.closeTime, qg, formatDate)}
              </div>
            </div>
          </div>

          {/* Card 4: Số lần nộp */}
          <div className="bg-gray-100/80 dark:bg-[#222222] rounded-xl sm:rounded-2xl p-3 sm:p-4 flex items-center gap-2.5 sm:gap-3 border border-gray-200/80 dark:border-[#3F3F3F] shadow-sm">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white dark:bg-[#1A1A1A] text-[#990011] dark:text-[#FF6B6B] flex items-center justify-center shrink-0 shadow-sm border border-gray-200/50 dark:border-[#3F3F3F]">
              <CheckSquare className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-sm text-gray-500 dark:text-gray-400 font-medium truncate">{qg.attemptCountLabel}</p>
              <p className="text-sm sm:text-sm font-bold text-gray-900 dark:text-white mt-0.5 truncate">
                {maxAttempts ?? "—"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="border-b border-border dark:border-[#3F3F3F] mb-6 flex gap-4 sm:gap-8 overflow-x-auto no-scrollbar whitespace-nowrap scroll-smooth -mx-4 px-4 sm:mx-0 sm:px-0">
        <button
          type="button"
          onClick={() => setActiveTab("overview")}
          className={`pb-3 px-1 text-xs sm:text-sm transition-colors cursor-pointer font-bold shrink-0 whitespace-nowrap ${activeTab === "overview"
            ? "border-b-2 border-[#990011] dark:border-[#FF6B6B] text-[#990011] dark:text-[#FF6B6B]"
            : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
            }`}
        >
          {qg.overview}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("submissions")}
          className={`pb-3 px-1 text-xs sm:text-sm transition-colors cursor-pointer font-bold shrink-0 whitespace-nowrap ${activeTab === "submissions"
            ? "border-b-2 border-[#990011] dark:border-[#FF6B6B] text-[#990011] dark:text-[#FF6B6B]"
            : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
            }`}
        >
          {qg.submissions}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("stats")}
          className={`pb-3 px-1 text-xs sm:text-sm transition-colors cursor-pointer font-bold shrink-0 whitespace-nowrap ${activeTab === "stats"
            ? "border-b-2 border-[#990011] dark:border-[#FF6B6B] text-[#990011] dark:text-[#FF6B6B]"
            : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
            }`}
        >
          {qg.statistics}
        </button>
      </div>

      {/* TAB CONTENT: Overview (Tổng quan) */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column (Main Content) */}
          <div className="lg:col-span-8 space-y-6">
            {/* Mô tả Card */}
            <div className="bg-white dark:bg-[#1A1A1A] rounded-3xl p-6 shadow-sm border border-border dark:border-[#3F3F3F]">
              <h3 className="text-base font-bold text-gray-900 dark:text-white mb-3">{qg.description}</h3>
              <div className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                {quizDetail.description ? (
                  <RenderHTML html={quizDetail.description} />
                ) : (
                  <span className="text-gray-400">{qg.noDescription}</span>
                )}
              </div>
            </div>

            {/* Danh sách câu hỏi Section */}
            <div>
              {/* Header line */}
              <div className="flex items-center justify-between mb-4 px-1">
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  {interpolate(qg.questionsListWithCount, { count: totalQuestions })}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsQuestionsCollapsed(!isQuestionsCollapsed)}
                  className="text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 font-medium flex items-center gap-1 cursor-pointer"
                >
                  <span>{isQuestionsCollapsed ? qg.expand : qg.collapse}</span>
                  {isQuestionsCollapsed ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronUp className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              {/* Questions Container */}
              {!isQuestionsCollapsed && (
                <div>
                  {questions.length > 0 ? (
                    questions.slice(0, visibleQuestionsCount).map((q, idx) => (
                      <QuestionDetailCard key={q.id || idx} question={q} index={idx} />
                    ))
                  ) : (
                    <div className="rounded-3xl border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] p-8 text-center text-sm font-medium text-gray-400 dark:text-gray-500">
                      {qg.quizHasNoQuestions}
                    </div>
                  )}

                  {/* Expand / View More questions button */}
                  {totalQuestions > visibleQuestionsCount ? (
                    <div className="text-center pt-2 pb-4">
                      <button
                        type="button"
                        onClick={() => setVisibleQuestionsCount(totalQuestions)}
                        className="text-xs font-bold text-[#990011] dark:text-red-400 inline-flex items-center gap-1 hover:underline cursor-pointer"
                      >
                        <span>
                          {interpolate(qg.viewMoreQuestions, {
                            count: totalQuestions - visibleQuestionsCount,
                          })}
                        </span>
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : totalQuestions > 1 ? (
                    <div className="text-center pt-2 pb-4">
                      <button
                        type="button"
                        onClick={() => setVisibleQuestionsCount(1)}
                        className="text-xs font-bold text-gray-500 inline-flex items-center gap-1 hover:underline cursor-pointer"
                      >
                        <span>{qg.collapseQuestionList}</span>
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          </div>

          {/* Right Column (Sidebar) */}
          <div className="lg:col-span-4">
            <div className="bg-white dark:bg-[#1A1A1A] rounded-3xl p-6 shadow-sm border border-border dark:border-[#3F3F3F] space-y-4">
              <h3 className="text-base font-bold text-gray-900 dark:text-white mb-4">
                {qg.quizConfiguration}
              </h3>

              <div className="divide-y divide-gray-100 dark:divide-[#2A2A2A] text-xs">
                {/* Xáo trộn câu hỏi */}
                <div className="flex items-center justify-between py-3">
                  <span className="text-gray-600 dark:text-gray-400 font-medium">{qg.shuffleQuestions}</span>
                  <span
                    className={
                      quizDetail.shuffleQuestions
                        ? "text-[#990011] dark:text-red-400 font-bold"
                        : "text-gray-900 dark:text-white font-bold"
                    }
                  >
                    {quizDetail.shuffleQuestions ? qg.yes : qg.no}
                  </span>
                </div>

                {/* Xáo trộn đáp án */}
                <div className="flex items-center justify-between py-3">
                  <span className="text-gray-600 dark:text-gray-400 font-medium">{qg.shuffleAnswers}</span>
                  <span
                    className={
                      quizDetail.shuffleOptions
                        ? "text-[#990011] dark:text-red-400 font-bold"
                        : "text-gray-900 dark:text-white font-bold"
                    }
                  >
                    {quizDetail.shuffleOptions ? qg.yes : qg.no}
                  </span>
                </div>

                {/* Hiển thị đáp án sau khi nộp */}
                <div className="flex items-center justify-between py-3">
                  <span className="text-gray-600 dark:text-gray-400 font-medium">
                    {qg.showAnswersAfterSubmission}
                  </span>
                  <span
                    className={
                      quizDetail.showAnswersAfterSubmission
                        ? "text-[#990011] dark:text-red-400 font-bold"
                        : "text-gray-900 dark:text-white font-bold"
                    }
                  >
                    {quizDetail.showAnswersAfterSubmission ? qg.yes : qg.no}
                  </span>
                </div>

                {/* Cho phép nộp muộn */}
                <div className="flex items-center justify-between py-3">
                  <span className="text-gray-600 dark:text-gray-400 font-medium">{qg.allowLateSubmission}</span>
                  <span
                    className={
                      quizDetail.allowLateSubmission
                        ? "text-[#990011] dark:text-red-400 font-bold"
                        : "text-gray-900 dark:text-white font-bold"
                    }
                  >
                    {quizDetail.allowLateSubmission ? qg.yes : qg.no}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: Submissions (Danh sách nộp bài) */}
      {activeTab === "submissions" && (
        <>
          {/* Active Filter Chips (Mobile only) */}
          {activeFiltersCount > 0 && (
            <div className="flex md:hidden items-center gap-1.5 flex-wrap pb-3">
              {submissionStatusFilter !== "all" && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-50 dark:bg-red-950/30 text-[#990011] dark:text-[#FF6B6B] text-xs font-semibold border border-red-100 dark:border-red-900/40">
                  <span>{submissionStatusOptions.find((o) => o.value === submissionStatusFilter)?.label}</span>
                  <button
                    type="button"
                    onClick={() => setSubmissionStatusFilter("all")}
                    className="p-0.5 hover:bg-red-100 rounded-full cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              {gradingStatusFilter !== "all" && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-50 dark:bg-red-950/30 text-[#990011] dark:text-[#FF6B6B] text-xs font-semibold border border-red-100 dark:border-red-900/40">
                  <span>{gradingStatusOptions.find((o) => o.value === gradingStatusFilter)?.label}</span>
                  <button
                    type="button"
                    onClick={() => setGradingStatusFilter("all")}
                    className="p-0.5 hover:bg-red-100 rounded-full cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              {scoreFilter !== "all" && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-50 dark:bg-red-950/30 text-[#990011] dark:text-[#FF6B6B] text-xs font-semibold border border-red-100 dark:border-red-900/40">
                  <span>{scoreOptions.find((o) => o.value === scoreFilter)?.label}</span>
                  <button
                    type="button"
                    onClick={() => setScoreFilter("all")}
                    className="p-0.5 hover:bg-red-100 rounded-full cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setSubmissionStatusFilter("all")
                  setGradingStatusFilter("all")
                  setScoreFilter("all")
                }}
                className="text-[11px] font-bold text-gray-500 dark:text-gray-400 hover:text-[#990011] dark:hover:text-red-400 underline px-1 cursor-pointer"
              >
                {qg.clearFilter || "Xóa tất cả"}
              </button>
            </div>
          )}

          {/* Mobile Filter Modal */}
          <MobileSubmissionsFilterModal
            isOpen={isMobileFilterOpen}
            onClose={() => setIsMobileFilterOpen(false)}
            submissionStatusFilter={submissionStatusFilter}
            onSelectSubmissionStatus={setSubmissionStatusFilter}
            gradingStatusFilter={gradingStatusFilter}
            onSelectGradingStatus={setGradingStatusFilter}
            scoreFilter={scoreFilter}
            onSelectScore={setScoreFilter}
            submissionStatusOptions={submissionStatusOptions}
            gradingStatusOptions={gradingStatusOptions}
            scoreOptions={scoreOptions}
            onReset={() => {
              setSubmissionStatusFilter("all")
              setGradingStatusFilter("all")
              setScoreFilter("all")
            }}
            qg={qg}
          />

          {isStudentsLoading || isStudentsFetching ? (
            <div role="status" aria-label={qg.loadingSubmissions} className="py-12 text-center">
              <LoadingSpinner />
            </div>
          ) : isStudentsError ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <AlertCircle className="h-8 w-8 text-red-500" />
              <p className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                {qg.loadSubmissionsError}
              </p>
              <button
                type="button"
                onClick={refetchStudents}
                className="rounded-xl bg-[#990011] hover:bg-[#700000] dark:bg-[#B20514] dark:hover:bg-[#990011] px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                {qg.retry}
              </button>
            </div>
          ) : (
            <>
              {/* MOBILE VIEW: Card List (< md) */}
              <div className="block md:hidden space-y-3">
                {visibleStudentsList.length > 0 ? (
                  visibleStudentsList.map((st, idx) => {
                    const subStatus = getSubmissionStatus(st, qg)
                    const gradStatus = getGradingStatus(st, qg)
                    const hasSubmitted = subStatus.label !== qg.submissionNotSubmitted
                    const studentNumber = ((submissionPage - 1) * SUBMISSIONS_PAGE_SIZE) + idx + 1
                    const studentName = st.studentName || st.name || interpolate(qg.studentNumber, { number: studentNumber })
                    const timeAgo = formatTimeAgo(st.updatedAt || st.submittedAt, qg)
                    const targetStudentId = st.studentId ?? st.id
                    const displayScore =
                      st.score !== null && st.score !== undefined && st.score !== ""
                        ? st.score
                        : "–"

                    return (
                      <div
                        key={st.studentId || st.id || idx}
                        className="bg-white dark:bg-[#1A1A1A] rounded-2xl p-3.5 border border-border dark:border-[#3F3F3F] shadow-sm space-y-2.5 hover:border-gray-300 dark:hover:border-gray-600 transition-colors"
                      >
                        {/* Top Row: Avatar, Name, Time & Eye Action Button */}
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <QuizStudentAvatar
                              student={st}
                              size="sm"
                              fallbackInitials={qg.studentInitials || "HV"}
                            />
                            <div className="min-w-0">
                              <h5 className="font-bold text-gray-900 dark:text-white text-sm truncate">
                                {studentName}
                              </h5>
                              <div className="text-[11px] text-gray-400 dark:text-gray-500 font-medium flex items-center gap-1 mt-0.5">
                                <Clock className="w-3 h-3 text-gray-400 shrink-0" />
                                <span className="truncate">{interpolate(qg.lastUpdateAt, { time: timeAgo })}</span>
                              </div>
                            </div>
                          </div>

                          {/* Eye Action Button */}
                          <IconButton
                            size="xs"
                            variant="transparent"
                            disabled={targetStudentId === null || targetStudentId === undefined || !hasSubmitted}
                            onClick={() => {
                              if (!hasSubmitted) return
                              setSelectedStudentSubmission(st)
                              navigate(`/workspace/courses/class/${encodeURIComponent(classId)}/quiz/${encodeURIComponent(quizId)}/submission/${encodeURIComponent(targetStudentId)}`)
                            }}
                            className="hover:!bg-red-50 dark:hover:!bg-red-950/30 !text-[#990011] dark:!text-red-400 shrink-0 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:!bg-transparent"
                            title={hasSubmitted ? qg.viewAttempt : (qg.studentHasNotSubmitted || "Học viên chưa nộp bài")}
                            aria-label={hasSubmitted ? qg.viewAttempt : (qg.studentHasNotSubmitted || "Học viên chưa nộp bài")}
                          >
                            <Eye className="w-4 h-4 text-[#990011] dark:text-red-400" />
                          </IconButton>
                        </div>

                        {/* Bottom Row: Status Badges & Score */}
                        <div className="pt-2 border-t border-gray-100 dark:border-[#2A2A2A] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full inline-block ${subStatus.style}`}
                            >
                              {subStatus.label}
                            </span>
                            <span
                              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full inline-block ${gradStatus.style}`}
                            >
                              {gradStatus.label}
                            </span>
                          </div>

                          {/* Score Badge */}
                          <div className="flex items-center gap-1 text-xs font-semibold text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-[#222222] px-2 py-0.5 rounded-lg border border-border/60 dark:border-[#3F3F3F]">
                            <span className="text-gray-400 text-[11px]">{qg.score}:</span>
                            <span className="font-bold text-gray-900 dark:text-white">{displayScore}</span>
                          </div>
                        </div>
                      </div>
                    )
                  })
                ) : (
                  <div className="py-10 text-center text-gray-400 dark:text-gray-500 text-xs font-medium bg-gray-50/60 dark:bg-[#222222]/60 rounded-2xl border border-dashed border-border dark:border-[#3F3F3F]">
                    {submissionSearch || submissionStatusFilter !== "all" || gradingStatusFilter !== "all" || scoreFilter !== "all"
                      ? qg.noMatchingStudents
                      : qg.noStudentSubmissions}
                  </div>
                )}
              </div>

              {/* DESKTOP VIEW: Table (>= md) */}
              <div className="hidden md:block overflow-x-auto rounded-2xl border border-border dark:border-[#3F3F3F]">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F9FAFB] dark:bg-[#222222] text-gray-700 dark:text-gray-300 font-semibold border-b border-border dark:border-[#3F3F3F]">
                      {/* Col 1: Student info - no icon */}
                      <th className="py-4 px-5 border-r border-border dark:border-[#3F3F3F]">
                        <span>{qg.studentInformation}</span>
                      </th>

                      {/* Col 2: Submission status */}
                      <th className="py-4 px-5 border-r border-border dark:border-[#3F3F3F] text-center">
                        <TableColumnFilter
                          title={qg.submissionStatus}
                          filterTitle={qg.submissionStatus}
                          activeValue={submissionStatusFilter}
                          options={submissionStatusOptions}
                          onSelect={setSubmissionStatusFilter}
                          isOpen={openFilterColumn === "submissionStatus"}
                          onToggle={() =>
                            setOpenFilterColumn((prev) =>
                              prev === "submissionStatus" ? null : "submissionStatus"
                            )
                          }
                          onClose={() => setOpenFilterColumn(null)}
                          align="center"
                        />
                      </th>

                      {/* Col 3: Grading status */}
                      <th className="py-4 px-5 border-r border-border dark:border-[#3F3F3F] text-center">
                        <TableColumnFilter
                          title={qg.gradingStatus}
                          filterTitle={qg.gradingStatus}
                          activeValue={gradingStatusFilter}
                          options={gradingStatusOptions}
                          onSelect={setGradingStatusFilter}
                          isOpen={openFilterColumn === "gradingStatus"}
                          onToggle={() =>
                            setOpenFilterColumn((prev) =>
                              prev === "gradingStatus" ? null : "gradingStatus"
                            )
                          }
                          onClose={() => setOpenFilterColumn(null)}
                          align="center"
                        />
                      </th>

                      {/* Col 4: Score */}
                      <th className="py-4 px-5 border-r border-border dark:border-[#3F3F3F] text-center">
                        <TableColumnFilter
                          title={qg.score}
                          filterTitle={qg.score}
                          activeValue={scoreFilter}
                          options={scoreOptions}
                          onSelect={setScoreFilter}
                          isOpen={openFilterColumn === "score"}
                          onToggle={() =>
                            setOpenFilterColumn((prev) =>
                              prev === "score" ? null : "score"
                            )
                          }
                          onClose={() => setOpenFilterColumn(null)}
                          align="center"
                        />
                      </th>

                      {/* Col 5: Actions */}
                      <th className="py-4 pl-5 pr-12 text-center min-w-[128px] whitespace-nowrap">
                        <span>{qg.actions}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-[#2A2A2A] bg-white dark:bg-[#1A1A1A]">
                    {visibleStudentsList.length > 0 ? (
                      visibleStudentsList.map((st, idx) => {
                        const subStatus = getSubmissionStatus(st, qg)
                        const gradStatus = getGradingStatus(st, qg)
                        const hasSubmitted = subStatus.label !== qg.submissionNotSubmitted
                        const studentNumber = ((submissionPage - 1) * SUBMISSIONS_PAGE_SIZE) + idx + 1
                        const studentName = st.studentName || st.name || interpolate(qg.studentNumber, { number: studentNumber })
                        const timeAgo = formatTimeAgo(st.updatedAt || st.submittedAt, qg)
                        const targetStudentId = st.studentId ?? st.id
                        const displayScore =
                          st.score !== null && st.score !== undefined && st.score !== ""
                            ? st.score
                            : "–"

                        return (
                          <tr
                            key={st.studentId || st.id || idx}
                            className="hover:bg-gray-50/60 dark:hover:bg-[#222222]/60 transition-colors"
                          >
                            {/* Col 1: Student info */}
                            <td className="py-4 px-5 border-r border-border dark:border-[#3F3F3F]">
                              <div className="flex items-center gap-3">
                                <QuizStudentAvatar
                                  student={st}
                                  size="md"
                                  fallbackInitials={qg.studentInitials || "HV"}
                                />
                                <div>
                                  <h5 className="font-bold text-gray-900 dark:text-white text-sm">
                                    {studentName}
                                  </h5>
                                  <div className="text-xs text-gray-400 dark:text-gray-500 font-medium flex items-center gap-1 mt-0.5">
                                    <Clock className="w-3.5 h-3.5 text-gray-400" />
                                    <span>{interpolate(qg.lastUpdateAt, { time: timeAgo })}</span>
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* Col 2: Submission status */}
                            <td className="py-4 px-5 border-r border-border dark:border-[#3F3F3F] text-center">
                              <span
                                className={`text-xs font-semibold px-3.5 py-1.5 rounded-full inline-block ${subStatus.style}`}
                              >
                                {subStatus.label}
                              </span>
                            </td>

                            {/* Col 3: Grading status */}
                            <td className="py-4 px-5 border-r border-border dark:border-[#3F3F3F] text-center">
                              <span
                                className={`text-xs font-semibold px-3.5 py-1.5 rounded-full inline-block ${gradStatus.style}`}
                              >
                                {gradStatus.label}
                              </span>
                            </td>

                            {/* Col 4: Score */}
                            <td className="py-4 px-5 border-r border-border dark:border-[#3F3F3F] text-center text-sm font-semibold text-gray-800 dark:text-gray-200">
                              {displayScore}
                            </td>

                            {/* Col 5: Action */}
                            <td className="py-4 pl-5 pr-12 text-center min-w-[128px] whitespace-nowrap">
                              <IconButton
                                size="xs"
                                variant="transparent"
                                disabled={targetStudentId === null || targetStudentId === undefined || !hasSubmitted}
                                onClick={() => {
                                  if (!hasSubmitted) return
                                  setSelectedStudentSubmission(st)
                                  navigate(`/workspace/courses/class/${encodeURIComponent(classId)}/quiz/${encodeURIComponent(quizId)}/submission/${encodeURIComponent(targetStudentId)}`)
                                }}
                                className="hover:!bg-red-50 dark:hover:!bg-red-950/30 !text-[#990011] dark:!text-red-400 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:!bg-transparent"
                                title={hasSubmitted ? qg.viewAttempt : (qg.studentHasNotSubmitted || "Học viên chưa nộp bài")}
                                aria-label={hasSubmitted ? qg.viewAttempt : (qg.studentHasNotSubmitted || "Học viên chưa nộp bài")}
                              >
                                <Eye className="w-4 h-4 text-[#990011] dark:text-red-400" />
                              </IconButton>
                            </td>
                          </tr>
                        )
                      })
                    ) : (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-12 text-center text-gray-400 dark:text-gray-500 text-xs font-medium"
                        >
                          {submissionSearch || submissionStatusFilter !== "all" || gradingStatusFilter !== "all" || scoreFilter !== "all"
                            ? qg.noMatchingStudents
                            : qg.noStudentSubmissions}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={submissionPage}
                totalPages={studentsPageData.totalPages || (studentsPageData.hasNextPage ? submissionPage + 1 : 1)}
                onChangePage={setSubmissionPage}
                className="pt-4 border-t border-gray-100 dark:border-[#2A2A2A]"
              />
            </>
          )}
        </>
      )}

      {/* TAB CONTENT: Stats (Thống kê) */}
      {activeTab === "stats" && (
        (isStatsLoading || (isStatsFetching && statsResponse === undefined)) ? (
          <div
            role="status"
            className="flex min-h-[320px] items-center justify-center rounded-3xl border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A]"
          >
            <LoadingSpinner />
            <span className="sr-only">{qg.loadingStatistics}</span>
          </div>
        ) : isStatsError ? (
          <div
            role="alert"
            className="flex min-h-[320px] flex-col items-center justify-center gap-4 rounded-3xl border border-red-100 dark:border-red-900/40 bg-white dark:bg-[#1A1A1A] p-8 text-center"
          >
            <AlertCircle className="h-10 w-10 text-red-500" />
            <p className="text-sm font-semibold text-gray-600">
              {qg.loadStatisticsError}
            </p>
            <button
              type="button"
              onClick={refetchStats}
              className="rounded-xl bg-[#990011] px-4 py-2 text-xs font-bold text-white hover:bg-[#80000e]"
            >
              {qg.retry}
            </button>
          </div>
        ) : !statsData ? (
          <div
            role="status"
            className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-3xl border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] p-8 text-center"
          >
            <BarChart2 className="h-10 w-10 text-gray-300" />
            <p className="text-sm font-semibold text-gray-500">
              {qg.statisticsUnavailable}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {isStatsFetching && (
              <span role="status" className="sr-only">
                {qg.updatingStatistics}
              </span>
            )}
            {/* Header Card */}
            <div className="bg-white dark:bg-[#1A1A1A] rounded-3xl p-6 shadow-sm border border-border dark:border-[#3F3F3F]">
              {/* Title & Export Row */}
              <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <h2 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white">
                  {interpolate(qg.statisticsTitle, {
                    quizTitle: quizDetail.name || quizDetail.title || qg.quiz,
                  })}
                </h2>
                <button
                  type="button"
                  onClick={handleExportReport}
                  disabled={isExporting}
                  className="bg-[#990011] hover:bg-[#80000e] text-white px-5 py-2.5 rounded-full text-xs font-bold flex items-center gap-2 shadow-sm transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4 text-white" />
                  <span>{isExporting ? qg.exporting : qg.exportReport}</span>
                </button>
              </div>

              {/* 4 Stat Cards Row */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {/* Card 1: Điểm TB */}
                <div className="bg-gray-50/70 dark:bg-[#222222] rounded-2xl p-4 flex items-center gap-3 border border-border dark:border-[#3F3F3F]">
                  <div className="w-10 h-10 rounded-full bg-red-50 dark:bg-red-950/40 flex items-center justify-center font-bold text-sm text-[#990011] dark:text-[#FF6B6B] shrink-0">
                    Σ
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 dark:text-gray-500 font-medium">{qg.averageScore}</p>
                    <p className="text-base font-bold text-gray-900 dark:text-white mt-0.5">
                      {formatStatistic(statsData.averageScore)}
                    </p>
                  </div>
                </div>

                {/* Card 2: Tỷ lệ hoàn thành */}
                <div className="bg-gray-50/70 dark:bg-[#222222] rounded-2xl p-4 flex items-center gap-3 border border-border dark:border-[#3F3F3F]">
                  <div className="w-10 h-10 rounded-full bg-red-50 dark:bg-red-950/40 flex items-center justify-center text-[#990011] dark:text-[#FF6B6B] shrink-0">
                    <CheckCircle2 className="w-5 h-5 text-[#990011] dark:text-[#FF6B6B]" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 dark:text-gray-500 font-medium">{qg.completionRate}</p>
                    <p className="text-base font-bold text-gray-900 dark:text-white mt-0.5">
                      {formatStatistic(statsData.completionRate, "%")}
                    </p>
                  </div>
                </div>

                {/* Card 3: Điểm cao nhất */}
                <div className="bg-gray-50/70 dark:bg-[#222222] rounded-2xl p-4 flex items-center gap-3 border border-border dark:border-[#3F3F3F]">
                  <div className="w-10 h-10 rounded-full bg-red-50 dark:bg-red-950/40 flex items-center justify-center text-[#990011] dark:text-[#FF6B6B] shrink-0">
                    <TrendingUp className="w-5 h-5 text-[#990011] dark:text-[#FF6B6B]" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 dark:text-gray-500 font-medium">{qg.highestScore}</p>
                    <p className="text-base font-bold text-gray-900 dark:text-white mt-0.5">
                      {formatStatistic(statsData.highestScore)}
                    </p>
                  </div>
                </div>

                {/* Card 4: Điểm thấp nhất */}
                <div className="bg-gray-50/70 dark:bg-[#222222] rounded-2xl p-4 flex items-center gap-3 border border-border dark:border-[#3F3F3F]">
                  <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-[#2A2A2A] flex items-center justify-center text-gray-700 dark:text-gray-300 shrink-0">
                    <TrendingDown className="w-5 h-5 text-gray-700 dark:text-gray-300" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 dark:text-gray-500 font-medium">{qg.lowestScore}</p>
                    <p className="text-base font-bold text-gray-900 dark:text-white mt-0.5">
                      {formatStatistic(statsData.lowestScore)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Grid: Left (Score Distribution) + Right (Top Missed Questions) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Phân bố điểm số */}
              <div className="lg:col-span-8 bg-white dark:bg-[#1A1A1A] rounded-3xl p-6 shadow-sm border border-border dark:border-[#3F3F3F] flex flex-col justify-between">
                <h3 className="text-base font-bold text-gray-900 dark:text-white mb-4">
                  {qg.scoreDistribution}
                </h3>

                {/* Recharts Bar Chart */}
                {distributionList.length > 0 ? (
                  <div className="h-64 w-full pt-2 text-gray-900 dark:text-gray-200 [--quiz-chart-grid:#f0f0f0] dark:[--quiz-chart-grid:#3F3F3F]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={distributionList}
                        margin={{ top: 15, right: 10, left: -20, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id="quizBarGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#990011" stopOpacity={0.95} />
                            <stop offset="100%" stopColor="#d44856" stopOpacity={0.65} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--quiz-chart-grid)" />
                        <XAxis
                          dataKey="range"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: "currentColor", fontSize: 12, fontWeight: 700 }}
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: "currentColor", fontSize: 11 }}
                          domain={[0, "dataMax + 1"]}
                        />
                        <RechartsTooltip content={<CustomChartTooltip />} cursor={{ fill: "rgba(0,0,0,0.02)" }} />
                        <Bar
                          dataKey="count"
                          fill="url(#quizBarGradient)"
                          radius={[8, 8, 0, 0]}
                          barSize={48}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="flex h-64 items-center justify-center text-xs font-semibold text-gray-400">
                    {qg.noScoreDistributionData}
                  </div>
                )}
              </div>

              {/* Right Column: Câu hỏi sai nhiều nhất */}
              <div className="lg:col-span-4 bg-white dark:bg-[#1A1A1A] rounded-3xl p-6 shadow-sm border border-border dark:border-[#3F3F3F] flex flex-col">
                <h3 className="text-base font-bold text-gray-900 dark:text-white mb-6">
                  {qg.mostMissedQuestions}
                </h3>

                {topMissedList.length > 0 ? (
                  <div className="divide-y divide-gray-100 dark:divide-[#2A2A2A] space-y-3">
                    {topMissedList.map((q, idx) => (
                      <div key={idx} className="pt-3 first:pt-0">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                            {interpolate(qg.questionShort, { number: q.questionNumber })}
                          </h4>
                          <span className="text-xs font-bold text-[#990011] dark:text-[#FF6B6B]">
                            {interpolate(qg.percentCorrect, { percent: q.correctPercent })}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 font-medium line-clamp-1 mt-1">
                          {q.questionSnippet}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400 text-center py-8">
                    {qg.noFrequentlyMissedQuestions}
                  </p>
                )}
              </div>
            </div>
          </div>
        )
      )}

      <ConfirmationModal
        open={showCloseModal}
        onClose={() => {
          if (!isClosing) setShowCloseModal(false)
        }}
        onConfirm={handleConfirmClose}
        title={qg.closeModalTitle || "Đóng bài kiểm tra?"}
        message={interpolate(
          qg.closeModalConfirmMsg ||
            "Bạn có chắc chắn muốn đóng “{{quizTitle}}”? Học viên sẽ không thể tiếp tục làm bài và các lượt đang làm sẽ được tự động nộp.",
          { quizTitle: quizDetail.name || quizDetail.title || qg.quiz || "" },
        )}
        confirmText={
          isClosing
            ? qg.closingQuiz || "Đang đóng..."
            : qg.closeQuiz || "Đóng bài kiểm tra"
        }
        cancelText={qg.cancel || "Hủy"}
        confirmVariant="destructive"
        isPending={isClosing}
      />

      <ConfirmationModal
        open={showDeleteModal}
        onClose={() => {
          if (!isDeleting) setShowDeleteModal(false)
        }}
        onConfirm={handleConfirmDelete}
        title={qg.deleteModalTitle || "Xóa bài kiểm tra?"}
        message={interpolate(
          qg.deleteModalConfirmMsg ||
            "Bạn có chắc chắn muốn xóa “{{quizTitle}}”? Hành động này không thể hoàn tác.",
          { quizTitle: quizDetail.name || quizDetail.title || qg.quiz || "" },
        )}
        confirmText={
          isDeleting
            ? qg.deletingQuiz || "Đang xóa..."
            : qg.deleteConfirmBtn || "Xóa"
        }
        cancelText={qg.cancel || "Hủy"}
        confirmVariant="destructive"
        isPending={isDeleting}
      />

      <ConfirmationModal
        open={showPublishModal}
        onClose={() => {
          if (!isPublishing) setShowPublishModal(false)
        }}
        onConfirm={handleConfirmPublish}
        title={qg.publishConfirmTitle || "Công bố bài kiểm tra?"}
        message={interpolate(
          qg.publishPendingEssayConfirmMsg ||
            "Còn {{count}} câu tự luận chưa chấm. Học viên sẽ thấy đề ngay khi công bố. Bạn có chắc chắn muốn tiếp tục?",
          { count: pendingEssayTotal },
        )}
        confirmText={
          isPublishing
            ? qg.publishing || "Đang công bố..."
            : qg.publishQuiz || "Công bố"
        }
        cancelText={qg.cancel || "Hủy"}
        confirmVariant="primary"
        isPending={isPublishing}
      />

      {releaseResultsModal}
    </div>
  )
}

export default TeacherQuizDetailView