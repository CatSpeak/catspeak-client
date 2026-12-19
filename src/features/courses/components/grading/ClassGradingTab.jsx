import React, { useEffect, useMemo, useRef, useState } from "react"
import { Navigate, useNavigate, useSearchParams } from "react-router-dom"
import { useLanguage } from "@/shared/context/LanguageContext"
import StudentAssignmentDetailView from "../assignments/StudentAssignmentDetailView"
import AssignmentSubmissionsView from "../assignments/submissions/AssignmentSubmissionsView"
import Pagination from "@/shared/components/ui/navigation/Pagination"
import {
  Search,
  ChevronDown,
  Clock,
  EyeOff,
  Eye,
  FileText,
  Timer,
  RotateCcw,
  LayoutGrid,
  List,
  CheckCircle2,
  AlertCircle,
  Award,
  Calendar,
  Filter,
  Sparkles,
  ArrowRight,
  X,
  MoreVertical,
  Pencil,
  Check,
} from "lucide-react"
import dayjs from "dayjs"
import { toast } from "react-hot-toast"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { ensureDate } from "@/shared/utils/dateUtils"
import Dropdown from "@/shared/components/ui/Dropdown"
import {
  useGetClassDetailQuery,
  useGetTeacherAssignmentsQuery,
  useGetStudentAssignmentsQuery,
  useGetMyAssignmentSubmissionQuery,
  useGetTeacherQuizzesQuery,
  useGetStudentQuizzesQuery,
  usePublishTeacherQuizMutation,
  useGetAssignmentSubmissionsQuery,
  useGetTeacherQuizStatsQuery,
  useGetTeacherQuizStudentsQuery,
} from "@/store/api/coursesApi"
import { LoadingSpinner } from "@/shared/components/ui/indicators"
import {
  getAssignmentCount,
  getAssignmentStatus,
  getAssignmentTimeline,
  getAssignmentTitle,
  getSubmissionStatus,
} from "../../utils/assignmentUtils"
import {
  getQuizErrorMessage,
  getQuizListFromResponse,
} from "../../utils/quizUtils"

const STUDENT_PAGE_SIZE = 10
const TEACHER_PAGE_SIZE = 9
const interpolate = (template, values) => Object.entries(values).reduce(
  (message, [key, value]) => message.replace(`{{${key}}}`, String(value)),
  template || "",
)

const getArrayFromResponse = (response) => {
  const data = response?.data ?? response
  return Array.isArray(data) ? data : null
}

const isRecord = (value) => (
  value !== null && typeof value === "object" && !Array.isArray(value)
)

const getDisplayableItems = (items) => {
  if (!Array.isArray(items)) return []

  const seenIds = new Set()
  return items.filter((item) => {
    if (!item || typeof item !== "object" || item.id === undefined || item.id === null) {
      return false
    }

    const id = String(item.id)
    if (seenIds.has(id)) return false
    seenIds.add(id)
    return true
  })
}

const formatLabelDateTime = (value, formatDateTime) => {
  if (!value) return "—"
  return formatDateTime ? formatDateTime(value) : String(value)
}

const getTimestamp = (value) => {
  const timestamp = value ? new Date(value).getTime() : 0
  return Number.isNaN(timestamp) ? 0 : timestamp
}

// ─── Student Assignment Row (Table View) ──────────────────────────────
const StudentAssignmentRow = ({ assignment, classId, cd, cg, onSelect }) => {
  const { formatDateTime } = useTimezone()
  const hasEmbeddedSubmission = Object.prototype.hasOwnProperty.call(assignment, "mySubmission")
    || Object.prototype.hasOwnProperty.call(assignment, "submission")
  const embeddedSubmission = assignment.mySubmission ?? assignment.submission ?? null
  const {
    currentData: submissionResponse,
    isLoading,
  } = useGetMyAssignmentSubmissionQuery(
    { classId, assignmentId: assignment.id },
    { skip: !classId || !assignment?.id || hasEmbeddedSubmission },
  )

  const responsePayload = (
    isRecord(submissionResponse)
    && Object.prototype.hasOwnProperty.call(submissionResponse, "data")
  )
    ? submissionResponse.data
    : submissionResponse
  const submission = hasEmbeddedSubmission
    ? embeddedSubmission
    : (isRecord(responsePayload) ? responsePayload : null)

  const submissionStatus = getSubmissionStatus(submission)
  const parsedMaxScore = Number(assignment.maxScore)
  const maxScore = (
    assignment.maxScore !== null
    && assignment.maxScore !== undefined
    && assignment.maxScore !== ""
    && Number.isFinite(parsedMaxScore)
    && parsedMaxScore >= 0
  )
    ? parsedMaxScore
    : null

  const isReleased = submission?.status?.toLowerCase() === "returned"
  const grade = isReleased ? submission?.grade : null
  const gradeLabel = grade !== null && grade !== undefined
    ? (maxScore === null ? String(grade) : `${grade} / ${maxScore}`)
    : "—"

  const dueLabel = formatLabelDateTime(assignment.dueDate, formatDateTime)

  const submittedAtMs = getTimestamp(submission?.submittedAt)
  const dueAtMs = getTimestamp(assignment?.dueDate)
  const isSubmissionLate = submittedAtMs > 0 && dueAtMs > 0
    ? submittedAtMs > dueAtMs
    : false

  const displayStatus = submissionStatus === "graded"
    ? (isSubmissionLate ? "late" : "submitted")
    : submissionStatus

  return (
    <tr
      onClick={() => onSelect(assignment.id)}
      className="group hover:bg-amber-50/30 dark:hover:bg-amber-950/20 transition-colors cursor-pointer"
    >
      <td className="p-4 pl-6 font-extrabold text-gray-800 dark:text-gray-100">
        <div className="flex items-center gap-2.5">
          <span className="bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40 text-[9px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider shrink-0">
            {cg.badgeAssignment}
          </span>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              onSelect(assignment.id)
            }}
            className="truncate max-w-sm text-left font-bold text-gray-900 dark:text-white group-hover:text-[#990011] dark:group-hover:text-[#FF6B6B] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] rounded"
          >
            {getAssignmentTitle(assignment, cg.untitledAssignment)}
          </button>
        </div>
      </td>
      <td className="p-4 text-gray-500 dark:text-gray-400 font-semibold">{dueLabel}</td>
      <td className="p-4">
        {isLoading && !hasEmbeddedSubmission ? (
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">
            {cg.loading}
          </span>
        ) : (
          <>
            {displayStatus === "not_submitted" && (
              <span className="bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400 text-[10px] font-extrabold px-2.5 py-1 rounded-full border border-red-100 dark:border-red-900/40 uppercase tracking-wider">
                {cd.statusNotSubmitted}
              </span>
            )}
            {(displayStatus === "submitted" || displayStatus === "late") && (
              <span className="bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 text-[10px] font-extrabold px-2.5 py-1 rounded-full border border-blue-100 dark:border-blue-900/40 uppercase tracking-wider">
                {displayStatus === "late"
                  ? cg.filterLate
                  : cd.statusNeedsGrading}
              </span>
            )}
            {displayStatus === "returned" && (
              <span className="bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 text-[10px] font-extrabold px-2.5 py-1 rounded-full border border-emerald-100 dark:border-emerald-900/40 uppercase tracking-wider">
                {cg.filterReturned}
              </span>
            )}
          </>
        )}
      </td>
      <td className="p-4 pr-6 text-center font-black text-sm text-gray-900 dark:text-white">
        {isLoading && !hasEmbeddedSubmission ? (
          "—"
        ) : isReleased && gradeLabel !== "—" ? (
          <span className="bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40 px-2.5 py-1 rounded-lg inline-block">
            {gradeLabel}
          </span>
        ) : (
          <span className="text-gray-400 font-normal">—</span>
        )}
      </td>
    </tr>
  )
}

// ─── Student Quiz Row (Table View) ───────────────────────────────────
const StudentQuizRow = ({ quiz, cg, onSelect }) => {
  const { formatDateTime } = useTimezone()
  const closeTimeFormatted = formatLabelDateTime(quiz.closeTime, formatDateTime)

  const recordStatus = typeof quiz.recordStatus === "string"
    ? quiz.recordStatus.trim().toLowerCase()
    : quiz.recordStatus
  const hasKnownRecordStatus = (
    recordStatus === null
    || recordStatus === undefined
    || recordStatus === "inprogress"
    || recordStatus === "submitted"
  )
  const hasTimeLimit = (
    quiz.timeLimitMinutes !== null
    && quiz.timeLimitMinutes !== undefined
    && quiz.timeLimitMinutes !== ""
    && Number.isFinite(Number(quiz.timeLimitMinutes))
    && Number(quiz.timeLimitMinutes) >= 0
  )

  const remainingAttemptsNum = Number(quiz?.remainingAttempts ?? quiz?.remainingAttempt ?? quiz?.attemptsLeft)
  const hasRemainingAttempts = (
    quiz?.remainingAttempts === undefined &&
    quiz?.remainingAttempt === undefined &&
    quiz?.attemptsLeft === undefined
  )
    ? true
    : (Number.isFinite(remainingAttemptsNum) ? remainingAttemptsNum > 0 : true)

  return (
    <tr
      onClick={() => onSelect && onSelect(quiz.id)}
      className="group hover:bg-red-50/30 dark:hover:bg-red-950/20 transition-colors cursor-pointer"
    >
      <td className="p-4 pl-6 font-extrabold text-gray-800 dark:text-gray-100">
        <div className="flex items-center gap-2.5">
          <span className="bg-red-50 dark:bg-red-950/30 text-[#990011] dark:text-[#FF6B6B] border border-red-200 dark:border-red-900/40 text-[9px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider shrink-0 flex items-center gap-1">
            <Timer size={10} />
            {cg.badgeQuiz}
          </span>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              onSelect?.(quiz.id)
            }}
            className="truncate max-w-sm text-left font-bold text-gray-900 dark:text-white group-hover:text-[#990011] dark:group-hover:text-[#FF6B6B] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] rounded"
          >
            {quiz.name || quiz.title || cg.untitledQuiz}
          </button>
        </div>
      </td>
      <td className="p-4 text-gray-500 dark:text-gray-400 font-semibold">{closeTimeFormatted}</td>
      <td className="p-4 flex items-center gap-2">
        {recordStatus === "submitted" ? (
          <span className="bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 text-[10px] font-extrabold px-2.5 py-1 rounded-full border border-emerald-100 dark:border-emerald-900/40 uppercase tracking-wider">
            {cg.quizStatusSubmitted}
          </span>
        ) : recordStatus === "inprogress" ? (
          <span className="bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 text-[10px] font-extrabold px-2.5 py-1 rounded-full border border-amber-100 dark:border-amber-900/40 uppercase tracking-wider flex items-center gap-1">
            <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse" />
            {cg.quizStatusInProgress}
          </span>
        ) : hasKnownRecordStatus ? (
          <span className="bg-gray-100 dark:bg-[#2A2A2A] text-gray-700 dark:text-gray-300 text-[10px] font-extrabold px-2.5 py-1 rounded-full border border-gray-200 dark:border-[#3F3F3F] uppercase tracking-wider">
            {cg.quizStatusToDo}
          </span>
        ) : (
          <span className="bg-gray-100 dark:bg-[#2A2A2A] text-gray-600 dark:text-gray-400 text-[10px] font-extrabold px-2.5 py-1 rounded-full border border-border dark:border-[#3F3F3F] uppercase tracking-wider">
            {cg.statusUnavailable}
          </span>
        )}
        {recordStatus === "submitted" && (
          <div className="ml-auto flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                onSelect?.(quiz.id, "result")
              }}
              className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40 text-[10px] font-extrabold rounded-lg shadow-sm transition-all cursor-pointer flex items-center gap-1 shrink-0"
            >
              <Eye size={11} />
              <span>{cg.seeQuizResultBtn}</span>
            </button>
            {hasRemainingAttempts && (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation()
                  onSelect?.(quiz.id, "intro")
                }}
                className="px-2.5 py-1 bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40 text-[10px] font-extrabold rounded-lg shadow-sm transition-all cursor-pointer flex items-center gap-1 shrink-0"
              >
                <RotateCcw size={11} />
                <span>{cg.retakeQuizBtn || "Retake Quiz"}</span>
              </button>
            )}
          </div>
        )}
        {recordStatus === "inprogress" && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              onSelect?.(quiz.id)
            }}
            className="ml-auto px-2.5 py-1 bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40 text-[10px] font-extrabold rounded-lg shadow-sm transition-all cursor-pointer flex items-center gap-1 shrink-0"
          >
            <RotateCcw size={11} />
            <span>{cg.continueQuizBtn || "Continue Quiz"}</span>
          </button>
        )}
      </td>
      <td className="p-4 pr-6 text-center font-bold text-xs text-gray-600 dark:text-gray-400">
        {hasTimeLimit
          ? interpolate(cg.minsLabel, { mins: quiz.timeLimitMinutes })
          : "—"}
      </td>
    </tr>
  )
}

// ─── Student Assignment Card (Grid View) ─────────────────────────────
const StudentAssignmentCard = ({ assignment, classId, cd, cg, onSelect, nowMs }) => {
  const { formatDateTime } = useTimezone()
  const hasEmbeddedSubmission = Object.prototype.hasOwnProperty.call(assignment, "mySubmission")
    || Object.prototype.hasOwnProperty.call(assignment, "submission")
  const embeddedSubmission = assignment.mySubmission ?? assignment.submission ?? null
  const {
    currentData: submissionResponse,
    isLoading,
  } = useGetMyAssignmentSubmissionQuery(
    { classId, assignmentId: assignment.id },
    { skip: !classId || !assignment?.id || hasEmbeddedSubmission },
  )

  const responsePayload = (
    isRecord(submissionResponse)
    && Object.prototype.hasOwnProperty.call(submissionResponse, "data")
  )
    ? submissionResponse.data
    : submissionResponse
  const submission = hasEmbeddedSubmission
    ? embeddedSubmission
    : (isRecord(responsePayload) ? responsePayload : null)

  const submissionStatus = getSubmissionStatus(submission)
  const parsedMaxScore = Number(assignment.maxScore)
  const maxScore = (
    assignment.maxScore !== null
    && assignment.maxScore !== undefined
    && assignment.maxScore !== ""
    && Number.isFinite(parsedMaxScore)
    && parsedMaxScore >= 0
  )
    ? parsedMaxScore
    : null

  const isReleased = submission?.status?.toLowerCase() === "returned"
  const grade = isReleased ? submission?.grade : null
  const gradeLabel = grade !== null && grade !== undefined
    ? (maxScore === null ? String(grade) : `${grade} / ${maxScore}`)
    : null

  const dueLabel = formatLabelDateTime(assignment.dueDate, formatDateTime)

  const submittedAtMs = getTimestamp(submission?.submittedAt)
  const dueAtMs = getTimestamp(assignment?.dueDate)
  const isSubmissionLate = submittedAtMs > 0 && dueAtMs > 0 ? submittedAtMs > dueAtMs : false

  const displayStatus = submissionStatus === "graded"
    ? (isSubmissionLate ? "late" : "submitted")
    : submissionStatus

  const { isExpired } = getAssignmentTimeline(assignment, nowMs)

  return (
    <div
      onClick={() => onSelect(assignment.id)}
      className="group relative bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] hover:border-amber-400/70 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between cursor-pointer border-t-4 border-t-amber-500 overflow-hidden"
    >
      <div>
        {/* Top Header Row */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border border-amber-200/80 dark:border-amber-900/40 text-[10px] font-black px-2.5 py-1 rounded-lg uppercase tracking-wider flex items-center gap-1.5 shrink-0">
            <FileText size={12} className="text-amber-600" />
            {cg.badgeAssignment}
          </span>

          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            {isLoading && !hasEmbeddedSubmission ? (
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">...</span>
            ) : (
              <>
                {displayStatus === "not_submitted" && (
                  <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full border uppercase tracking-wider ${isExpired
                    ? "bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400 border-red-200 dark:border-red-900/40"
                    : "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-900/40"
                    }`}>
                    {isExpired
                      ? cg.badgeExpired
                      : cd.statusNotSubmitted}
                  </span>
                )}
                {(displayStatus === "submitted" || displayStatus === "late") && (
                  <span className="bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-900/40 text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider">
                    {displayStatus === "late"
                      ? cg.filterLate
                      : cd.statusNeedsGrading}
                  </span>
                )}
                {displayStatus === "returned" && (
                  <span className="bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40 text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider">
                    {cg.filterReturned}
                  </span>
                )}
              </>
            )}
          </div>
        </div>

        {/* Title */}
        <h4 className="text-sm font-extrabold text-gray-900 dark:text-white group-hover:text-[#990011] dark:group-hover:text-[#FF6B6B] transition-colors leading-snug line-clamp-2 mb-3">
          {getAssignmentTitle(assignment, cg.untitledAssignment)}
        </h4>

        {/* Info badges / Due date */}
        <div className="flex flex-col gap-2 text-xs font-semibold text-gray-500 dark:text-gray-400 mb-4">
          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
            <Clock size={13} className={isExpired && displayStatus === "not_submitted" ? "text-red-500 shrink-0" : "text-gray-400 shrink-0"} />
            <span className={`truncate text-xs ${isExpired && displayStatus === "not_submitted" ? "text-red-600 font-extrabold" : ""}`}>
              {cg.dueDateLabel}{dueLabel}
            </span>
          </div>

          {maxScore !== null && (
            <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
              <Award size={13} className="text-amber-500 shrink-0" />
              <span>{interpolate(cg.maxScoreLabel, { score: maxScore })}</span>
            </div>
          )}
        </div>
      </div>

      {/* Grade Banner or Action Footer */}
      <div>
        {gradeLabel && (
          <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/40 rounded-xl p-2.5 mb-3 flex items-center justify-between text-xs">
            <span className="font-extrabold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
              <Award size={14} className="text-emerald-700 dark:text-emerald-300" />
              {cg.scoreLabel}
            </span>
            <span className="font-black text-emerald-800 dark:text-emerald-300 text-sm bg-white dark:bg-[#222222] px-2.5 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-900/40 shadow-sm">
              {gradeLabel}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onSelect(assignment.id)
          }}
          className={`w-full py-2.5 px-4 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer ${displayStatus === "returned"
            ? "bg-gray-100 dark:bg-[#2A2A2A] hover:bg-gray-200 dark:hover:bg-[#333333] text-gray-700 dark:text-gray-300 border border-border dark:border-[#3F3F3F]"
            : displayStatus === "submitted" || displayStatus === "late"
              ? "bg-blue-50 dark:bg-blue-950/30 hover:bg-blue-100 dark:hover:bg-blue-950/50 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-900/40"
              : isExpired
                ? "bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/50 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/40"
                : "bg-[#990011] hover:bg-[#80000e] text-white shadow-sm"
            }`}
        >
          <span>
            {displayStatus === "returned"
              ? cg.viewGradeBtn
              : displayStatus === "submitted" || displayStatus === "late"
                ? cg.viewSubmissionBtn
                : cg.submitAssignmentBtn}
          </span>
          <ArrowRight size={13} />
        </button>
      </div>
    </div>
  )
}

// ─── Student Quiz Card (Grid View) ──────────────────────────────────
const StudentQuizCard = ({ quiz, cg, onSelect }) => {
  const { formatDateTime } = useTimezone()
  const closeTimeFormatted = formatLabelDateTime(quiz.closeTime, formatDateTime)

  const recordStatus = typeof quiz.recordStatus === "string"
    ? quiz.recordStatus.trim().toLowerCase()
    : quiz.recordStatus

  const hasTimeLimit = (
    quiz.timeLimitMinutes !== null
    && quiz.timeLimitMinutes !== undefined
    && quiz.timeLimitMinutes !== ""
    && Number.isFinite(Number(quiz.timeLimitMinutes))
    && Number(quiz.timeLimitMinutes) >= 0
  )

  const embeddedQuestionCount = Array.isArray(quiz.questions)
    ? quiz.questions.length
    : undefined
  const parsedQuestionCount = Number(quiz.questionCount)
  const questionCount = embeddedQuestionCount
    ?? (Number.isFinite(parsedQuestionCount) ? parsedQuestionCount : null)

  const remainingAttemptsNum = Number(quiz?.remainingAttempts ?? quiz?.remainingAttempt ?? quiz?.attemptsLeft)
  const hasRemainingAttempts = (
    quiz?.remainingAttempts === undefined &&
    quiz?.remainingAttempt === undefined &&
    quiz?.attemptsLeft === undefined
  )
    ? true
    : (Number.isFinite(remainingAttemptsNum) ? remainingAttemptsNum > 0 : true)

  return (
    <div
      onClick={() => onSelect && onSelect(quiz.id)}
      className="group relative bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] hover:border-red-400/70 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between cursor-pointer border-t-4 border-t-[#990011] overflow-hidden"
    >
      <div>
        {/* Top Header Row */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="bg-red-50 dark:bg-red-950/30 text-[#990011] dark:text-[#FF6B6B] border border-red-200/80 dark:border-red-900/40 text-[10px] font-black px-2.5 py-1 rounded-lg uppercase tracking-wider flex items-center gap-1.5 shrink-0">
            <Timer size={12} className="text-[#990011] dark:text-[#FF6B6B]" />
            {cg.badgeQuiz}
          </span>

          <div className="flex items-center gap-1.5">
            {recordStatus === "submitted" ? (
              <span className="bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40 text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider">
                {cg.quizStatusSubmitted}
              </span>
            ) : recordStatus === "inprogress" ? (
              <span className="bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40 text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider flex items-center gap-1">
                <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse" />
                {cg.quizStatusInProgress}
              </span>
            ) : (
              <span className="bg-gray-100 dark:bg-[#2A2A2A] text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-[#3F3F3F] text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider">
                {cg.quizStatusToDo}
              </span>
            )}
          </div>
        </div>

        {/* Title */}
        <h4 className="text-sm font-extrabold text-gray-900 dark:text-white group-hover:text-[#990011] dark:group-hover:text-[#FF6B6B] transition-colors leading-snug line-clamp-2 mb-3">
          {quiz.name || quiz.title || cg.untitledQuiz}
        </h4>

        {/* Info Grid */}
        <div className="flex flex-col gap-2 text-xs font-semibold text-gray-500 dark:text-gray-400 mb-4">
          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
            <Clock size={13} className="text-gray-400 shrink-0" />
            <span className="truncate">{interpolate(cg.closesLabel, { time: closeTimeFormatted })}</span>
          </div>

          <div className="flex items-center gap-4 text-gray-500 dark:text-gray-400 text-xs">
            {hasTimeLimit && (
              <span className="inline-flex items-center gap-1.5">
                <Timer size={13} className="text-red-500 shrink-0" />
                {interpolate(cg.minsLabel, { mins: quiz.timeLimitMinutes })}
              </span>
            )}
            {questionCount !== null && (
              <span className="inline-flex items-center gap-1.5">
                <FileText size={13} className="text-blue-500 shrink-0" />
                {interpolate(cg.questionsLabel, { count: questionCount })}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Action Footer Button */}
      <div>
        {recordStatus === "submitted" ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onSelect?.(quiz.id, "result")
              }}
              className={`w-full py-2.5 px-2 bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 transition-all active:scale-[0.99] cursor-pointer shadow-sm ${!hasRemainingAttempts ? "col-span-2" : ""}`}
            >
              <Eye size={13} />
              <span>{cg.seeQuizResultBtn}</span>
            </button>
            {hasRemainingAttempts && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onSelect?.(quiz.id, "intro")
                }}
                className="w-full py-2.5 px-2 bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 transition-all active:scale-[0.99] cursor-pointer shadow-sm"
              >
                <RotateCcw size={13} />
                <span>{cg.retakeQuizBtn || "Retake Quiz"}</span>
              </button>
            )}
          </div>
        ) : recordStatus === "inprogress" ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onSelect?.(quiz.id)
            }}
            className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer shadow-sm"
          >
            <RotateCcw size={13} />
            <span>{cg.continueQuizBtn || "Continue Quiz"}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onSelect?.(quiz.id)
            }}
            className="w-full py-2.5 px-4 bg-[#990011] hover:bg-[#80000e] text-white rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer shadow-sm"
          >
            <span>{cg.startQuizBtn}</span>
            <ArrowRight size={13} />
          </button>
        )}
      </div>
    </div>
  )
}

const QuizCard = ({
  quiz,
  classId,
  cg,
  language,
  navigate,
  nowMs = Date.now(),
  classEnrolledCount = 0,
}) => {
  const { formatDate, formatTime, userTimeZone } = useTimezone()
  const [publishTeacherQuiz, { isLoading: isPublishing }] = usePublishTeacherQuizMutation()
  const publishGuardRef = useRef(false)

  const statusStr = String(quiz.status || "").toLowerCase()
  const isDraft = statusStr === "draft"
  const isClosed = statusStr === "closed"
  const isPublished = !isDraft && !isClosed
  const openTimestamp = quiz.openTime ? new Date(quiz.openTime).getTime() : 0
  const closeTimestamp = quiz.closeTime ? new Date(quiz.closeTime).getTime() : 0
  const isUpcomingOpen = isPublished && openTimestamp > 0 && openTimestamp > nowMs
  const isExpired = isClosed || (closeTimestamp > 0 && closeTimestamp < nowMs)
  const isDueSoon = isPublished && !isExpired && closeTimestamp > 0 && (closeTimestamp - nowMs <= 3 * 24 * 60 * 60 * 1000)
  const isOpen = isPublished && !isUpcomingOpen && !isExpired

  const { data: studentsResponse } = useGetTeacherQuizStudentsQuery(
    { classId, quizId: quiz?.id, pageSize: 100 },
    { skip: !classId || !quiz?.id || isDraft }
  )

  const rawItemEnrolled = Number(
    quiz.enrolledCount ?? quiz.studentCount ?? quiz.totalStudents ?? quiz.enrolledStudents ?? quiz.memberCount ?? 0
  )

  const rawStudents = studentsResponse?.data?.students
    ?? studentsResponse?.students
    ?? studentsResponse?.data?.items
    ?? studentsResponse?.items
    ?? (Array.isArray(studentsResponse?.data) ? studentsResponse.data : (Array.isArray(studentsResponse) ? studentsResponse : null))

  const actualQuizSubmitted = Array.isArray(rawStudents)
    ? rawStudents.filter((st) => {
        if (!st) return false
        const s = String(st.status || st.submissionStatus || "").toLowerCase()
        return (
          s.includes("nộp") ||
          s.includes("submitted") ||
          s.includes("muộn") ||
          s.includes("late") ||
          s.includes("graded") ||
          s.includes("chấm") ||
          (st.score !== null && st.score !== undefined && st.score !== "" && st.score !== "–")
        )
      }).length
    : null

  const totalStudentsCount = Array.isArray(rawStudents) && rawStudents.length > 0
    ? rawStudents.length
    : (rawItemEnrolled > 0 ? rawItemEnrolled : classEnrolledCount)

  const enrolledCount = totalStudentsCount > 0 ? totalStudentsCount : classEnrolledCount

  const submittedCount = actualQuizSubmitted ?? (Number(
    quiz.submittedCount ?? quiz.submissionCount ?? quiz.submissionsCount ?? quiz.totalSubmissions ?? 0
  ) || 0)

  const statsPercentage = enrolledCount > 0 ? Math.min(100, Math.round((submittedCount / enrolledCount) * 100)) : 0

  const title = quiz.name || quiz.title || cg.untitledQuiz || "Untitled Quiz"
  const subtitle = quiz.courseTitle || quiz.className || cg.badgeQuiz || "Bài kiểm tra"

  const formatCardDate = (dateVal) => {
    if (!dateVal) return "—"
    try {
      const d = ensureDate(dateVal)
      if (!d) return "—"
      return dayjs(d).tz(userTimeZone || "Asia/Ho_Chi_Minh").format("DD/MM/YYYY")
    } catch {
      return formatDate ? formatDate(dateVal) : "—"
    }
  }

  const targetDate = quiz.closeTime || quiz.dueDate || quiz.openTime
  const dateStr = targetDate ? formatCardDate(targetDate) : null
  const timeStr = targetDate ? formatTime(targetDate) : null

  const handlePublishDirectly = async () => {
    if (publishGuardRef.current) return
    publishGuardRef.current = true
    try {
      await publishTeacherQuiz({ classId, quizId: quiz.id }).unwrap()
      toast.success(cg.quizPublishedToast)
    } catch (err) {
      toast.error(getQuizErrorMessage(err, language, cg.quizPublishErrorToast))
    } finally {
      publishGuardRef.current = false
    }
  }

  const menuOptions = [
    { value: "edit", label: cg.editBtn || "Chỉnh sửa", icon: <Pencil size={14} /> },
    ...(isDraft ? [{ value: "publish", label: cg.publishQuiz || "Xuất bản", icon: <Check size={14} /> }] : []),
    { value: "view", label: cg.viewQuizDetails || "Xem chi tiết", icon: <Eye size={14} /> },
  ]

  const handleMenuAction = (action) => {
    if (action === "edit") {
      navigate(`/workspace/courses/class/${encodeURIComponent(classId)}/quiz/${encodeURIComponent(quiz.id)}/edit`)
    } else if (action === "publish") {
      handlePublishDirectly()
    } else if (action === "view") {
      navigate(`/workspace/courses/class/${encodeURIComponent(classId)}/quiz/${encodeURIComponent(quiz.id)}`)
    }
  }

  return (
    <div className="bg-white dark:bg-[#1A1A1A] border border-gray-100/90 dark:border-[#3F3F3F] rounded-3xl p-6 shadow-sm hover:shadow-md transition-all flex h-full flex-col justify-between min-h-[300px]">
      <div>
        {/* Header Row: Badges & 3-dot Menu */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            {/* 1. Main Publish Status Badge */}
            {isDraft && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-gray-600 dark:bg-gray-500 text-white">
                <Pencil size={9} />
                <span>{cg.badgeDraft || "NHÁP"}</span>
              </span>
            )}
            {isPublished && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-gray-600 dark:bg-gray-500 text-white">
                <Check size={10} strokeWidth={2.5} />
                <span>{cg.badgePublished || "ĐÃ ĐĂNG"}</span>
              </span>
            )}
            {isClosed && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-gray-600 dark:bg-gray-500 text-white">
                <X size={10} strokeWidth={2.5} />
                <span>{cg.badgeClosed || "ĐÃ ĐÓNG"}</span>
              </span>
            )}

            {/* 2. Secondary Tag (chỉ hiển thị 1 tag duy nhất: HẾT HẠN > SẮP ĐẾN HẠN > SẮP MỞ > ĐANG MỞ) */}
            {!isDraft && !isClosed && (
              <>
                {isExpired ? (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300">
                    {cg.badgeExpired || "HẾT HẠN"}
                  </span>
                ) : isDueSoon ? (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300">
                    {cg.badgeUpcoming || "SẮP ĐẾN HẠN"}
                  </span>
                ) : isUpcomingOpen ? (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300">
                    {cg.badgeUpcomingOpen || "SẮP MỞ"}
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300">
                    {cg.badgeOpen || "ĐANG MỞ"}
                  </span>
                )}
              </>
            )}
          </div>

          {/* 3-dots Menu */}
          <Dropdown
            align="right"
            dropdownClassName="min-w-[150px] p-1.5 shadow-xl border border-border/80 dark:border-[#3F3F3F] rounded-2xl bg-white dark:bg-[#222222] z-50"
            trigger={(isOpen, _, toggle) => (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  toggle()
                }}
                className="w-7 h-7 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-[#2A2A2A] transition-colors cursor-pointer"
              >
                <MoreVertical size={16} />
              </button>
            )}
            options={menuOptions}
            onChange={handleMenuAction}
          />
        </div>

        {/* Title */}
        <h4
          onClick={() => {
            if (isDraft) {
              navigate(`/workspace/courses/class/${encodeURIComponent(classId)}/quiz/${encodeURIComponent(quiz.id)}/edit`)
            } else {
              navigate(`/workspace/courses/class/${encodeURIComponent(classId)}/quiz/${encodeURIComponent(quiz.id)}`)
            }
          }}
          className="text-lg font-bold text-gray-900 dark:text-white line-clamp-2 leading-snug mt-4 mb-1 hover:text-[#990011] dark:hover:text-[#FF6B6B] transition-colors cursor-pointer"
        >
          {title}
        </h4>

        {/* Subtitle */}
        <p className="text-xs text-gray-400 dark:text-gray-400 font-medium mb-3">{subtitle}</p>

        {/* Date & Time Row (for Non-Draft) */}
        {!isDraft && dateStr && (
          <div className="flex items-center justify-between text-xs text-gray-700 dark:text-gray-300 font-semibold my-3">
            <div className="flex items-center gap-1.5">
              <Calendar size={14} className="text-gray-400 shrink-0" />
              <span>{dateStr}</span>
            </div>
            {timeStr && (
              <div className="flex items-center gap-1.5">
                <Clock size={14} className="text-gray-400 shrink-0" />
                <span>{timeStr}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Progress & Bottom Action */}
      <div className="mt-auto pt-3">
        {!isDraft && (
          <div className="mb-4">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-gray-600 dark:text-gray-400">{cg.submittedLabel || "Đã nộp"}</span>
              <span className="font-bold text-gray-900 dark:text-white">
                {submittedCount} <span className="font-normal text-gray-400">/ {enrolledCount}</span>
              </span>
            </div>
            <div className="w-full h-2 bg-gray-100 dark:bg-[#2A2A2A] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-[#990011] dark:bg-[#FF6B6B] transition-all duration-300"
                style={{ width: `${statsPercentage}%` }}
              />
            </div>
          </div>
        )}

        {isDraft ? (
          <button
            type="button"
            onClick={() => navigate(`/workspace/courses/class/${encodeURIComponent(classId)}/quiz/${encodeURIComponent(quiz.id)}/edit`)}
            className="w-full py-2.5 bg-white dark:bg-[#1A1A1A] border border-[#990011] dark:border-[#FF6B6B] hover:bg-rose-50/40 dark:hover:bg-red-950/30 text-[#990011] dark:text-[#FF6B6B] font-bold text-xs rounded-full flex items-center justify-center gap-1.5 transition-all shadow-sm active:scale-95 cursor-pointer"
          >
            <span>{cg.btnContinueEditing || "Tiếp tục chỉnh sửa"}</span>
            <Pencil size={13} />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate(`/workspace/courses/class/${encodeURIComponent(classId)}/quiz/${encodeURIComponent(quiz.id)}`)}
            className="w-full py-2.5 bg-[#990011] hover:bg-[#80000e] text-white font-bold text-xs rounded-full flex items-center justify-center gap-1.5 transition-all shadow-sm active:scale-95 cursor-pointer"
          >
            <span>{cg.btnViewSubmissions || "Xem bài nộp"}</span>
            <ArrowRight size={14} />
          </button>
        )}
      </div>
    </div>
  )
}

// ─── Teacher Assignment Card ──────────────────────────────────────────
const TeacherAssignmentCard = ({
  assignment,
  classId,
  cg,
  nowMs,
  onViewSubmissions,
  navigate,
  classEnrolledCount = 0,
}) => {
  const { formatDate, formatTime, userTimeZone } = useTimezone()
  const status = getAssignmentStatus(assignment)
  const isDraft = status === "draft"
  const isClosed = status === "closed"
  const isPublished = !isDraft && !isClosed

  const { isExpired } = getAssignmentTimeline(assignment, nowMs)
  const dueTime = assignment?.dueDate ? new Date(assignment.dueDate).getTime() : null
  const isDueSoon = isPublished && !isExpired && dueTime && (dueTime - nowMs <= 3 * 24 * 60 * 60 * 1000)
  const isOpen = isPublished && !isExpired

  const { data: submissionsResponse } = useGetAssignmentSubmissionsQuery(
    { classId, assignmentId: assignment?.id },
    { skip: !classId || !assignment?.id || isDraft }
  )

  const rawItemEnrolled = getAssignmentCount(assignment, [
    "enrolledCount",
    "studentCount",
    "totalStudents",
    "enrolledStudents",
    "memberCount",
    "studentsCount",
  ])
  const enrolledCount = (rawItemEnrolled !== null && rawItemEnrolled > 0) ? rawItemEnrolled : classEnrolledCount

  const rawSubmissions = submissionsResponse?.data ?? submissionsResponse
  const actualSubmissionsCount = Array.isArray(rawSubmissions)
    ? rawSubmissions.filter((s) => s && s.status !== "not_submitted").length
    : null

  const submittedCount = actualSubmissionsCount ?? (getAssignmentCount(assignment, [
    "submittedCount",
    "submissionCount",
    "submissionsCount",
    "totalSubmissions",
    "submittedStudents",
  ]) ?? 0)
  const statsPercentage = enrolledCount > 0 ? Math.min(100, Math.round((submittedCount / enrolledCount) * 100)) : 0

  const title = getAssignmentTitle(assignment, cg.untitledAssignment || "Untitled Assignment")
  const subtitle = assignment.orderIndex
    ? `Bài tập số ${assignment.orderIndex}`
    : (assignment.courseTitle || assignment.className || cg.badgeAssignment || "Bài tập")

  const formatCardDate = (dateVal) => {
    if (!dateVal) return "—"
    try {
      const d = ensureDate(dateVal)
      if (!d) return "—"
      return dayjs(d).tz(userTimeZone || "Asia/Ho_Chi_Minh").format("DD/MM/YYYY")
    } catch {
      return formatDate ? formatDate(dateVal) : "—"
    }
  }

  const dateStr = assignment.dueDate ? formatCardDate(assignment.dueDate) : null
  const timeStr = assignment.dueDate ? formatTime(assignment.dueDate) : null

  const menuOptions = [
    { value: "edit", label: cg.editBtn || "Chỉnh sửa", icon: <Pencil size={14} /> },
    ...(!isDraft ? [{ value: "view", label: cg.btnViewSubmissions || "Xem bài nộp", icon: <Eye size={14} /> }] : []),
  ]

  const handleMenuAction = (action) => {
    if (action === "edit") {
      navigate(`/workspace/courses/class/${encodeURIComponent(classId)}/assignment/${encodeURIComponent(assignment.id)}`)
    } else if (action === "view") {
      onViewSubmissions(assignment.id)
    }
  }

  return (
    <div className="bg-white dark:bg-[#1A1A1A] border border-gray-100/90 dark:border-[#3F3F3F] rounded-3xl p-6 shadow-sm hover:shadow-md transition-all flex h-full flex-col justify-between min-h-[300px]">
      <div>
        {/* Header Row: Badges & 3-dot Menu */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            {/* 1. Main Publish Status Badge */}
            {isDraft && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-gray-600 dark:bg-gray-500 text-white">
                <Pencil size={9} />
                <span>{cg.badgeDraft || "NHÁP"}</span>
              </span>
            )}
            {isPublished && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-gray-600 dark:bg-gray-500 text-white">
                <Check size={10} strokeWidth={2.5} />
                <span>{cg.badgePublished || "ĐÃ ĐĂNG"}</span>
              </span>
            )}
            {isClosed && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-gray-600 dark:bg-gray-500 text-white">
                <X size={10} strokeWidth={2.5} />
                <span>{cg.badgeClosed || "ĐÃ ĐÓNG"}</span>
              </span>
            )}

            {/* 2. Secondary Tag (chỉ hiển thị 1 tag duy nhất: HẾT HẠN > SẮP ĐẾN HẠN > ĐANG MỞ) */}
            {!isDraft && !isClosed && (
              <>
                {isExpired ? (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300">
                    {cg.badgeExpired || "HẾT HẠN"}
                  </span>
                ) : isDueSoon ? (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300">
                    {cg.badgeUpcoming || "SẮP ĐẾN HẠN"}
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300">
                    {cg.badgeOpen || "ĐANG MỞ"}
                  </span>
                )}
              </>
            )}
          </div>

          {/* 3-dots Menu */}
          <Dropdown
            align="right"
            dropdownClassName="min-w-[150px] p-1.5 shadow-xl border border-border/80 dark:border-[#3F3F3F] rounded-2xl bg-white dark:bg-[#222222] z-50"
            trigger={(isOpen, _, toggle) => (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  toggle()
                }}
                className="w-7 h-7 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-[#2A2A2A] transition-colors cursor-pointer"
              >
                <MoreVertical size={16} />
              </button>
            )}
            options={menuOptions}
            onChange={handleMenuAction}
          />
        </div>

        {/* Title */}
        <h4
          onClick={() => {
            if (isDraft) {
              navigate(`/workspace/courses/class/${encodeURIComponent(classId)}/assignment/${encodeURIComponent(assignment.id)}`)
            } else {
              onViewSubmissions(assignment.id)
            }
          }}
          className="text-lg font-bold text-gray-900 dark:text-white line-clamp-2 leading-snug mt-4 mb-1 hover:text-[#990011] dark:hover:text-[#FF6B6B] transition-colors cursor-pointer"
        >
          {title}
        </h4>

        {/* Subtitle */}
        <p className="text-xs text-gray-400 dark:text-gray-400 font-medium mb-3">{subtitle}</p>

        {/* Date & Time Row (for Non-Draft) */}
        {!isDraft && dateStr && (
          <div className="flex items-center justify-between text-xs text-gray-700 dark:text-gray-300 font-semibold my-3">
            <div className="flex items-center gap-1.5">
              <Calendar size={14} className="text-gray-400 shrink-0" />
              <span>{dateStr}</span>
            </div>
            {timeStr && (
              <div className="flex items-center gap-1.5">
                <Clock size={14} className="text-gray-400 shrink-0" />
                <span>{timeStr}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Progress & Bottom Action */}
      <div className="mt-auto pt-3">
        {!isDraft && (
          <div className="mb-4">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-gray-600 dark:text-gray-400">{cg.submittedLabel || "Đã nộp"}</span>
              <span className="font-bold text-gray-900 dark:text-white">
                {submittedCount} <span className="font-normal text-gray-400">/ {enrolledCount}</span>
              </span>
            </div>
            <div className="w-full h-2 bg-gray-100 dark:bg-[#2A2A2A] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-[#990011] dark:bg-[#FF6B6B] transition-all duration-300"
                style={{ width: `${statsPercentage}%` }}
              />
            </div>
          </div>
        )}

        {isDraft ? (
          <button
            type="button"
            onClick={() => navigate(`/workspace/courses/class/${encodeURIComponent(classId)}/assignment/${encodeURIComponent(assignment.id)}`)}
            className="w-full py-2.5 bg-white dark:bg-[#1A1A1A] border border-[#990011] dark:border-[#FF6B6B] hover:bg-rose-50/40 dark:hover:bg-red-950/30 text-[#990011] dark:text-[#FF6B6B] font-bold text-xs rounded-full flex items-center justify-center gap-1.5 transition-all shadow-sm active:scale-95 cursor-pointer"
          >
            <span>{cg.btnContinueEditing || "Tiếp tục chỉnh sửa"}</span>
            <Pencil size={13} />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onViewSubmissions(assignment.id)}
            className="w-full py-2.5 bg-[#990011] hover:bg-[#80000e] text-white font-bold text-xs rounded-full flex items-center justify-center gap-1.5 transition-all shadow-sm active:scale-95 cursor-pointer"
          >
            <span>{cg.btnViewSubmissions || "Xem bài nộp"}</span>
            <ArrowRight size={14} />
          </button>
        )}
      </div>
    </div>
  )
}

const ClassGradingTab = ({ id: classId, isStudent }) => {
  const { language, t } = useLanguage()
  const { formatDateTime } = useTimezone()
  const c = t.courses || {}
  const cd = c.classDetail || {}
  const cg = c.grading || {}
  const navigate = useNavigate()

  const [searchParams, setSearchParams] = useSearchParams()
  const assignmentId = searchParams.get("assignmentId")
  const quizId = searchParams.get("quizId")

  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [sortBy, setSortBy] = useState("dueSoon")
  const [contentType, setContentType] = useState("all") // "all" | "assignments" | "quizzes"
  const [viewMode, setViewMode] = useState("grid") // "grid" | "list"
  const [studentPage, setStudentPage] = useState(1)
  const [teacherPage, setTeacherPage] = useState(1)
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    const timerId = window.setInterval(() => setNowMs(Date.now()), 30_000)
    return () => window.clearInterval(timerId)
  }, [])

  const teacherStatusOptions = useMemo(() => [
    { value: "all", label: cg.statusFilter || "Trạng thái bài nộp" },
    { value: "published", label: cg.badgePublished || "ĐÃ ĐĂNG" },
    { value: "draft", label: cg.badgeDraft || "NHÁP" },
    { value: "closed", label: cg.badgeClosed || "ĐÃ ĐÓNG" },
  ], [cg])

  const teacherSortOptions = useMemo(() => [
    { value: "newest", label: cg.sortNewest || "Sắp xếp: Mới nhất" },
    { value: "oldest", label: cg.sortOldest || "Sắp xếp: Cũ nhất" },
  ], [cg])

  const studentStatusOptions = useMemo(() => [
    { value: "all", label: cg.statusAllOptions || "Tất cả trạng thái" },
    { value: "pending", label: cg.statusPendingOption || "Chờ nộp bài" },
    { value: "submitted", label: cg.statusSubmittedOption || "Đã nộp" },
    { value: "graded", label: cg.statusGradedOption || "Đã chấm" },
    { value: "overdue", label: cg.statusOverdueOption || "Quá hạn" },
  ], [cg])

  const studentSortOptions = useMemo(() => [
    { value: "dueSoon", label: cg.sortDueSoon || "Sắp đến hạn" },
    { value: "newest", label: cg.sortNewest || "Mới nhất" },
    { value: "oldest", label: cg.sortOldest || "Cũ nhất" },
  ], [cg])

  // Fetch Class Detail for accurate enrolled student count
  const { currentData: classDetail } = useGetClassDetailQuery(classId, { skip: !classId })

  const classEnrolledCount = useMemo(() => {
    if (!classDetail) return 0
    const rawList = [
      classDetail.students,
      classDetail.members,
      classDetail.enrollments,
    ].find(Array.isArray)
    if (rawList) {
      const studentOnly = rawList.filter((person) => {
        const role = String(person?.role ?? "").toLowerCase()
        return role !== "teacher" && role !== "instructor"
      })
      if (studentOnly.length > 0) return studentOnly.length
      if (rawList.length > 0) return rawList.length
    }
    const directCount = Number(
      classDetail.studentCount
      ?? classDetail.enrolledStudents
      ?? classDetail.enrolledCount
      ?? 0
    )
    return Number.isFinite(directCount) && directCount >= 0 ? directCount : 0
  }, [classDetail])

  // Fetch Assignments
  const teacherAssignmentsQuery = useGetTeacherAssignmentsQuery(
    { classId },
    { skip: isStudent || !classId || Boolean(assignmentId) || Boolean(quizId) },
  )

  const studentAssignmentsQuery = useGetStudentAssignmentsQuery(
    { classId },
    { skip: !isStudent || !classId || Boolean(assignmentId) || Boolean(quizId) },
  )

  // Fetch Quizzes
  const teacherQuizzesQuery = useGetTeacherQuizzesQuery(
    { classId },
    { skip: isStudent || !classId || Boolean(assignmentId) || Boolean(quizId) },
  )

  const studentQuizzesQuery = useGetStudentQuizzesQuery(
    { classId },
    { skip: !isStudent || !classId || Boolean(assignmentId) || Boolean(quizId) },
  )

  const assignmentsResponse = isStudent
    ? studentAssignmentsQuery.currentData
    : teacherAssignmentsQuery.currentData
  const assignmentsQuery = isStudent ? studentAssignmentsQuery : teacherAssignmentsQuery
  const isAssignmentsLoading = assignmentsQuery.isLoading || (
    assignmentsQuery.isFetching && assignmentsResponse === undefined
  )

  const quizzesResponse = isStudent
    ? studentQuizzesQuery.currentData
    : teacherQuizzesQuery.currentData
  const quizzesQuery = isStudent ? studentQuizzesQuery : teacherQuizzesQuery
  const isQuizzesLoading = quizzesQuery.isLoading || (
    quizzesQuery.isFetching && quizzesResponse === undefined
  )

  const rawAssignments = useMemo(
    () => getArrayFromResponse(assignmentsResponse),
    [assignmentsResponse],
  )
  const rawQuizzes = useMemo(
    () => getQuizListFromResponse(quizzesResponse),
    [quizzesResponse],
  )

  const assignments = useMemo(() => {
    return getDisplayableItems(rawAssignments)
  }, [rawAssignments])

  const quizzes = useMemo(() => {
    return getDisplayableItems(rawQuizzes)
  }, [rawQuizzes])

  const hasMalformedAssignments = assignmentsQuery.isSuccess && !assignmentsQuery.isFetching && (
    rawAssignments === null || assignments.length !== rawAssignments.length
  )
  const hasMalformedQuizzes = quizzesQuery.isSuccess && !quizzesQuery.isFetching && (
    rawQuizzes === null || quizzes.length !== rawQuizzes.length
  )
  const hasAssignmentsError = assignmentsQuery.isError || hasMalformedAssignments
  const hasQuizzesError = quizzesQuery.isError || hasMalformedQuizzes

  const retryFailedLists = () => {
    if (hasAssignmentsError) assignmentsQuery.refetch()
    if (hasQuizzesError) quizzesQuery.refetch()
  }

  const listErrorMessage = getQuizErrorMessage(
    quizzesQuery.error,
    language,
    cg.loadContentError,
  )

  const filteredAssignments = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLocaleLowerCase()

    return assignments
      .filter((item) => {
        const assignmentName = String(getAssignmentTitle(item, ""))
        const matchesSearch = assignmentName.toLocaleLowerCase().includes(normalizedSearch)
        const matchesStatus = statusFilter === "all"
          || getAssignmentStatus(item) === statusFilter.toLowerCase()
        return matchesSearch && matchesStatus
      })
      .sort((a, b) => {
        const dateA = getTimestamp(a.createdAt)
        const dateB = getTimestamp(b.createdAt)
        return sortBy === "newest" ? dateB - dateA : dateA - dateB
      })
  }, [assignments, searchTerm, statusFilter, sortBy])

  const filteredQuizzes = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLocaleLowerCase()

    return quizzes
      .filter((quiz) => {
        const quizName = String(quiz.name ?? quiz.title ?? "")
        const status = String(quiz.status ?? "").toLowerCase()
        const matchesSearch = quizName.toLocaleLowerCase().includes(normalizedSearch)
        const matchesStatus = statusFilter === "all"
          || (statusFilter === "published"
            ? status === "open" || status === "upcoming"
            : status === statusFilter.toLowerCase())
        return matchesSearch && matchesStatus
      })
      .sort((a, b) => {
        const dateA = getTimestamp(a.createdAt)
        const dateB = getTimestamp(b.createdAt)
        return sortBy === "newest" ? dateB - dateA : dateA - dateB
      })
  }, [quizzes, searchTerm, statusFilter, sortBy])

  const showAssignments = contentType === "all" || contentType === "assignments"
  const showQuizzes = contentType === "all" || contentType === "quizzes"

  const teacherCombinedItems = useMemo(() => {
    const items = []
    if (showQuizzes) {
      filteredQuizzes.forEach((quiz) => items.push({ type: "quiz", data: quiz, createdAt: getTimestamp(quiz.createdAt) }))
    }
    if (showAssignments) {
      filteredAssignments.forEach((assignment) => items.push({ type: "assignment", data: assignment, createdAt: getTimestamp(assignment.createdAt) }))
    }
    return items.sort((a, b) => {
      return sortBy === "newest" ? b.createdAt - a.createdAt : a.createdAt - b.createdAt
    })
  }, [showQuizzes, showAssignments, filteredQuizzes, filteredAssignments, sortBy])

  // Student Metrics Computation
  const totalAssignmentsCount = assignments.length
  const totalQuizzesCount = quizzes.length
  const totalItemsCount = totalAssignmentsCount + totalQuizzesCount

  const pendingStudentItemsCount = useMemo(() => {
    let count = 0
    assignments.forEach((assignment) => {
      const embeddedSubmission = assignment.mySubmission ?? assignment.submission ?? null
      const status = getSubmissionStatus(embeddedSubmission)
      if (status === "not_submitted") count++
    })
    quizzes.forEach((quiz) => {
      const recordStatus = typeof quiz.recordStatus === "string" ? quiz.recordStatus.trim().toLowerCase() : quiz.recordStatus
      if (recordStatus !== "submitted") count++
    })
    return count
  }, [assignments, quizzes])

  const completedStudentItemsCount = useMemo(() => {
    let count = 0
    assignments.forEach((assignment) => {
      const embeddedSubmission = assignment.mySubmission ?? assignment.submission ?? null
      const status = getSubmissionStatus(embeddedSubmission)
      if (status === "submitted" || status === "graded" || status === "returned") count++
    })
    quizzes.forEach((quiz) => {
      const recordStatus = typeof quiz.recordStatus === "string" ? quiz.recordStatus.trim().toLowerCase() : quiz.recordStatus
      if (recordStatus === "submitted") count++
    })
    return count
  }, [assignments, quizzes])

  const gradedStudentItemsCount = useMemo(() => {
    let count = 0
    assignments.forEach((assignment) => {
      const embeddedSubmission = assignment.mySubmission ?? assignment.submission ?? null
      const status = getSubmissionStatus(embeddedSubmission)
      if (status === "returned") count++
    })
    quizzes.forEach((quiz) => {
      const recordStatus = typeof quiz.recordStatus === "string" ? quiz.recordStatus.trim().toLowerCase() : quiz.recordStatus
      if (recordStatus === "submitted") count++
    })
    return count
  }, [assignments, quizzes])

  const studentItems = useMemo(() => {
    const items = []
    const normalizedSearch = searchTerm.trim().toLocaleLowerCase()

    if (showAssignments) {
      assignments.forEach((assignment) => {
        const title = String(getAssignmentTitle(assignment, "")).toLocaleLowerCase()
        const matchesSearch = !normalizedSearch || title.includes(normalizedSearch)

        const embeddedSubmission = assignment.mySubmission ?? assignment.submission ?? null
        const submissionStatus = getSubmissionStatus(embeddedSubmission)
        const { isExpired } = getAssignmentTimeline(assignment, nowMs)

        let matchesStatus = true
        if (statusFilter === "pending") {
          matchesStatus = submissionStatus === "not_submitted" && !isExpired
        } else if (statusFilter === "submitted") {
          matchesStatus = submissionStatus === "submitted" || submissionStatus === "late"
        } else if (statusFilter === "graded") {
          matchesStatus = submissionStatus === "returned" || submissionStatus === "graded"
        } else if (statusFilter === "overdue") {
          matchesStatus = (submissionStatus === "not_submitted" && isExpired) || submissionStatus === "late"
        }

        if (matchesSearch && matchesStatus) {
          items.push({
            type: "assignment",
            value: assignment,
            dueDate: getTimestamp(assignment.dueDate),
            createdAt: getTimestamp(assignment.createdAt),
          })
        }
      })
    }

    if (showQuizzes) {
      quizzes.forEach((quiz) => {
        const title = String(quiz.name ?? quiz.title ?? "").toLocaleLowerCase()
        const matchesSearch = !normalizedSearch || title.includes(normalizedSearch)

        const recordStatus = typeof quiz.recordStatus === "string" ? quiz.recordStatus.trim().toLowerCase() : quiz.recordStatus
        const closeTimestamp = getTimestamp(quiz.closeTime)

        let matchesStatus = true
        if (statusFilter === "pending") {
          matchesStatus = recordStatus !== "submitted"
        } else if (statusFilter === "submitted" || statusFilter === "graded") {
          matchesStatus = recordStatus === "submitted"
        } else if (statusFilter === "overdue") {
          matchesStatus = recordStatus !== "submitted" && closeTimestamp > 0 && closeTimestamp < nowMs
        }

        if (matchesSearch && matchesStatus) {
          items.push({
            type: "quiz",
            value: quiz,
            dueDate: closeTimestamp,
            createdAt: getTimestamp(quiz.createdAt),
          })
        }
      })
    }

    return items.sort((a, b) => {
      if (sortBy === "dueSoon") {
        const dateA = a.dueDate > 0 ? a.dueDate : Infinity
        const dateB = b.dueDate > 0 ? b.dueDate : Infinity
        return dateA - dateB
      } else if (sortBy === "oldest") {
        return a.createdAt - b.createdAt
      } else {
        return b.createdAt - a.createdAt
      }
    })
  }, [
    assignments,
    quizzes,
    showAssignments,
    showQuizzes,
    searchTerm,
    statusFilter,
    sortBy,
    nowMs,
  ])

  const totalStudentItems = studentItems.length
  const studentTotalPages = Math.max(1, Math.ceil(totalStudentItems / STUDENT_PAGE_SIZE))
  const activeStudentPage = Math.min(studentPage, studentTotalPages)
  const visibleStudentItems = useMemo(() => {
    const start = (activeStudentPage - 1) * STUDENT_PAGE_SIZE
    return studentItems.slice(start, start + STUDENT_PAGE_SIZE)
  }, [activeStudentPage, studentItems])

  const selectContentType = (value) => {
    setContentType(value)
    setStudentPage(1)
    setTeacherPage(1)
  }

  const selectStatusOption = (value) => {
    setStatusFilter(value)
    setStudentPage(1)
    setTeacherPage(1)
  }

  const selectSortOption = (value) => {
    setSortBy(value)
    setStudentPage(1)
    setTeacherPage(1)
  }

  const handleSearchChange = (event) => {
    setSearchTerm(event.target.value)
    setStudentPage(1)
    setTeacherPage(1)
  }

  // Deep links are backed by detail endpoints; avoid fetching the full list first.
  if (assignmentId) {
    return isStudent ? (
      <StudentAssignmentDetailView
        assignmentId={assignmentId}
        classId={classId}
        onBack={() => setSearchParams({ tab: "grading" })}
      />
    ) : (
      <AssignmentSubmissionsView
        assignmentId={assignmentId}
        classId={classId}
        onBack={() => setSearchParams({ tab: "grading" })}
      />
    )
  }

  if (quizId) {
    const encodedClassId = encodeURIComponent(classId)
    const encodedQuizId = encodeURIComponent(quizId)
    const studentIdParam = searchParams.get("studentId")
    const target = isStudent
      ? `/workspace/courses/class/${encodedClassId}/quiz/${encodedQuizId}/take`
      : (studentIdParam
        ? `/workspace/courses/class/${encodedClassId}/quiz/${encodedQuizId}/submission/${encodeURIComponent(studentIdParam)}`
        : `/workspace/courses/class/${encodedClassId}/quiz/${encodedQuizId}`)
    return <Navigate to={target} replace />
  }

  const isVisibleInitialLoad = (
    (showAssignments && isAssignmentsLoading && assignmentsResponse === undefined)
    && (showQuizzes && isQuizzesLoading && quizzesResponse === undefined)
  ) || (
      showAssignments
      && !showQuizzes
      && isAssignmentsLoading
      && assignmentsResponse === undefined
    ) || (
      showQuizzes
      && !showAssignments
      && isQuizzesLoading
      && quizzesResponse === undefined
    )

  if (isVisibleInitialLoad) {
    return (
      <div
        className="flex justify-center items-center min-h-[400px]"
        role="status"
        aria-label={cg.loadingCourseContent}
      >
        <LoadingSpinner />
      </div>
    )
  }

  const isPartiallyLoading = (
    (showAssignments && isAssignmentsLoading)
    || (showQuizzes && isQuizzesLoading)
  )
  const hasVisibleListError = (
    (showAssignments && hasAssignmentsError)
    || (showQuizzes && hasQuizzesError)
  )

  // ─── Sub-View: Student personal grades view ───
  if (isStudent) {
    return (
      <div className="flex flex-col gap-6 text-[#2e2e2e] dark:text-gray-200">

        {/* ─── 1. Student Dashboard Overview Metrics (4 Cards) ─── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {/* Card 1: Total Items */}
          <div className="bg-white dark:bg-[#1A1A1A] border border-border/80 dark:border-[#3F3F3F] rounded-2xl p-4 shadow-sm flex items-center gap-3.5 hover:shadow transition-shadow">
            <div className="w-11 h-11 rounded-xl bg-red-50 dark:bg-red-950/30 text-[#990011] dark:text-[#FF6B6B] flex items-center justify-center shrink-0 border border-red-100 dark:border-red-900/40">
              <FileText size={20} />
            </div>
            <div>
              <p className="text-2xl font-black text-gray-900 dark:text-white leading-none mb-1">{totalItemsCount}</p>
              <p className="text-xs font-bold text-gray-500 dark:text-gray-400">{cg.totalItems}</p>
            </div>
          </div>

          {/* Card 2: Action Required / Pending */}
          <div className="bg-white dark:bg-[#1A1A1A] border border-border/80 dark:border-[#3F3F3F] rounded-2xl p-4 shadow-sm flex items-center gap-3.5 hover:shadow transition-shadow">
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${pendingStudentItemsCount > 0
              ? "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-900/40"
              : "bg-gray-100 dark:bg-[#2A2A2A] text-gray-500 dark:text-gray-400 border-border dark:border-[#3F3F3F]"
              }`}>
              <Clock size={20} />
            </div>
            <div>
              <p className="text-2xl font-black text-gray-900 dark:text-white leading-none mb-1">{pendingStudentItemsCount}</p>
              <p className="text-xs font-bold text-gray-500 dark:text-gray-400">{cg.pendingWork}</p>
            </div>
          </div>

          {/* Card 3: Completed */}
          <div className="bg-white dark:bg-[#1A1A1A] border border-border/80 dark:border-[#3F3F3F] rounded-2xl p-4 shadow-sm flex items-center gap-3.5 hover:shadow transition-shadow">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 flex items-center justify-center shrink-0 border border-emerald-200 dark:border-emerald-900/40">
              <CheckCircle2 size={20} />
            </div>
            <div>
              <p className="text-2xl font-black text-gray-900 dark:text-white leading-none mb-1">{completedStudentItemsCount}</p>
              <p className="text-xs font-bold text-gray-500 dark:text-gray-400">{cg.completedWork}</p>
            </div>
          </div>

          {/* Card 4: Graded / Returned */}
          <div className="bg-white dark:bg-[#1A1A1A] border border-border/80 dark:border-[#3F3F3F] rounded-2xl p-4 shadow-sm flex items-center gap-3.5 hover:shadow transition-shadow">
            <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-200 dark:border-blue-900/40">
              <Award size={20} />
            </div>
            <div>
              <p className="text-2xl font-black text-gray-900 dark:text-white leading-none mb-1">{gradedStudentItemsCount}</p>
              <p className="text-xs font-bold text-gray-500 dark:text-gray-400">{cg.gradedWork}</p>
            </div>
          </div>
        </div>

        {/* ─── 2. Rich Control Bar (Search, Tabs, Filter, Sort, View Mode Toggle) ─── */}
        <div className="bg-white dark:bg-[#1A1A1A] border border-border/80 dark:border-[#3F3F3F] rounded-2xl p-4 shadow-sm flex flex-col lg:flex-row gap-4 justify-between items-stretch lg:items-center">

          {/* Left: Content Type Tabs with Counts */}
          <div className="flex items-center gap-1 bg-gray-100/80 dark:bg-[#222222] p-1 rounded-xl shrink-0 max-w-full overflow-x-auto scrollbar-hidden">
            <button
              type="button"
              onClick={() => selectContentType("all")}
              aria-pressed={contentType === "all"}
              className={`px-3.5 py-1.5 text-xs font-extrabold rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${contentType === "all" ? "bg-white dark:bg-[#1A1A1A] text-[#990011] dark:text-[#FF6B6B] shadow-sm" : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                }`}
            >
              <span className="whitespace-nowrap">{cg.filterAll}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${contentType === "all" ? "bg-red-50 dark:bg-red-950/30 text-[#990011] dark:text-[#FF6B6B]" : "bg-gray-200 dark:bg-[#2A2A2A] text-gray-600 dark:text-gray-400"
                }`}>
                {totalItemsCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => selectContentType("assignments")}
              aria-pressed={contentType === "assignments"}
              className={`px-3.5 py-1.5 text-xs font-extrabold rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${contentType === "assignments" ? "bg-white dark:bg-[#1A1A1A] text-[#990011] dark:text-[#FF6B6B] shadow-sm" : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                }`}
            >
              <FileText size={13} />
              <span className="whitespace-nowrap">{cg.contentAssignments}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${contentType === "assignments" ? "bg-red-50 dark:bg-red-950/30 text-[#990011] dark:text-[#FF6B6B]" : "bg-gray-200 dark:bg-[#2A2A2A] text-gray-600 dark:text-gray-400"
                }`}>
                {totalAssignmentsCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => selectContentType("quizzes")}
              aria-pressed={contentType === "quizzes"}
              className={`px-3.5 py-1.5 text-xs font-extrabold rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${contentType === "quizzes" ? "bg-white dark:bg-[#1A1A1A] text-[#990011] dark:text-[#FF6B6B] shadow-sm" : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                }`}
            >
              <Timer size={13} />
              <span className="whitespace-nowrap">{cg.contentQuizzes}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${contentType === "quizzes" ? "bg-red-50 dark:bg-red-950/30 text-[#990011] dark:text-[#FF6B6B]" : "bg-gray-200 dark:bg-[#2A2A2A] text-gray-600 dark:text-gray-400"
                }`}>
                {totalQuizzesCount}
              </span>
            </button>
          </div>

          {/* Right Controls: Search, Status Filter, Sort, View Toggle */}
          <div className="flex flex-wrap items-center gap-3 flex-1 lg:justify-end">

            {/* Search Input */}
            <div className="relative flex-1 min-w-[200px] max-w-full lg:max-w-[260px]">
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={handleSearchChange}
                placeholder={cg.searchByTitlePlaceholder}
                className="w-full bg-gray-50 dark:bg-[#222222] border border-border dark:border-[#3F3F3F] rounded-xl pl-9 pr-8 py-2 text-xs font-semibold text-gray-800 dark:text-gray-200 focus:bg-white dark:focus:bg-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-red-100 dark:focus:ring-red-900/30 focus:border-[#990011] dark:focus:border-[#FF6B6B] transition-all placeholder-gray-400 dark:placeholder-gray-500"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {/* Status Filter */}
            <div className="w-full sm:w-auto">
              <Dropdown
                options={studentStatusOptions}
                value={statusFilter}
                onChange={(val) => selectStatusOption(val)}
                placeholder={cg.statusAllOptions || "Tất cả trạng thái"}
                triggerClassName="w-full sm:!min-w-[150px] text-xs font-bold"
                dropdownClassName="min-w-[170px]"
              />
            </div>

            {/* Sort Selection */}
            <div className="w-full sm:w-auto">
              <Dropdown
                options={studentSortOptions}
                value={sortBy}
                onChange={(val) => selectSortOption(val)}
                placeholder={cg.sortDueSoon || "Sắp xếp"}
                triggerClassName="w-full sm:!min-w-[140px] text-xs font-bold"
                dropdownClassName="min-w-[160px]"
              />
            </div>

            {/* View Mode Toggle Switcher */}
            <div className="flex items-center gap-1 bg-gray-100/80 dark:bg-[#222222] p-1 rounded-xl border border-border/60 dark:border-[#3F3F3F] shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                title={cg.viewModeGrid}
                className={`p-1.5 rounded-lg transition-all cursor-pointer ${viewMode === "grid" ? "bg-white dark:bg-[#1A1A1A] text-[#990011] dark:text-[#FF6B6B] shadow-sm font-bold" : "text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-white"
                  }`}
              >
                <LayoutGrid size={15} />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                title={cg.viewModeList}
                className={`p-1.5 rounded-lg transition-all cursor-pointer ${viewMode === "list" ? "bg-white dark:bg-[#1A1A1A] text-[#990011] dark:text-[#FF6B6B] shadow-sm font-bold" : "text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-white"
                  }`}
              >
                <List size={15} />
              </button>
            </div>

          </div>
        </div>

        {/* Errors & Loading Warnings */}
        {hasVisibleListError && (
          <div
            role="alert"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs font-semibold text-red-800 dark:text-red-400"
          >
            <span>{listErrorMessage}</span>
            <button
              type="button"
              onClick={retryFailedLists}
              className="self-start sm:self-auto rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-[#1A1A1A] px-3 py-1.5 font-extrabold hover:bg-red-100 dark:hover:bg-red-950/50 cursor-pointer"
            >
              {cg.retry}
            </button>
          </div>
        )}

        {isPartiallyLoading && (
          <p className="text-xs font-semibold text-gray-500 dark:text-gray-400" role="status" aria-live="polite">
            {cg.loadingMoreContent}
          </p>
        )}

        {/* ─── 3. Main Content (Grid View or List View) ─── */}
        {totalStudentItems === 0 ? (
          <div className="bg-white dark:bg-[#1A1A1A] border border-border/80 dark:border-[#3F3F3F] rounded-2xl p-12 text-center flex flex-col items-center justify-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gray-50 dark:bg-[#222222] flex items-center justify-center text-gray-400">
              <FileText size={24} />
            </div>
            <p className="text-sm font-bold text-gray-700 dark:text-gray-300">
              {searchTerm || statusFilter !== "all"
                ? cg.noMatchingItems
                : cg.noDataLabel}
            </p>
            {(searchTerm || statusFilter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("")
                  setStatusFilter("all")
                }}
                className="mt-1 px-4 py-2 bg-gray-100 dark:bg-[#2A2A2A] hover:bg-gray-200 dark:hover:bg-[#333333] text-gray-700 dark:text-gray-300 font-extrabold text-xs rounded-xl transition-colors cursor-pointer"
              >
                {cg.clearFiltersBtn}
              </button>
            )}
          </div>
        ) : viewMode === "grid" ? (
          /* Grid View Layout */
          <div className="grid grid-cols-1 auto-rows-fr items-stretch gap-5 md:grid-cols-2 lg:grid-cols-3">
            {visibleStudentItems.map((item) => (
              item.type === "assignment" ? (
                <StudentAssignmentCard
                  key={`assign-${item.value.id}`}
                  assignment={item.value}
                  classId={classId}
                  cd={cd}
                  cg={cg}
                  language={language}
                  nowMs={nowMs}
                  onSelect={(id) => setSearchParams({ tab: "grading", assignmentId: id })}
                />
              ) : (
                <StudentQuizCard
                  key={`quiz-${item.value.id}`}
                  quiz={item.value}
                  cg={cg}
                  language={language}
                  onSelect={(id, step) => navigate(
                    `/workspace/courses/class/${encodeURIComponent(classId)}/quiz/${encodeURIComponent(id)}/take${step ? `?step=${step}` : ""}`
                  )}
                />
              )
            ))}
          </div>
        ) : (
          /* Table List View Layout */
          <div className="bg-white dark:bg-[#1A1A1A] border border-border/80 dark:border-[#3F3F3F] rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs font-semibold text-gray-500 dark:text-gray-400">
                <thead>
                  <tr className="border-b border-border dark:border-[#3F3F3F] bg-gray-50/80 dark:bg-[#222222] text-gray-700 dark:text-gray-300 font-extrabold uppercase tracking-wider">
                    <th className="p-4 pl-6">{cg.contentHeader}</th>
                    <th className="p-4">{cg.deadlineCloseHeader}</th>
                    <th className="p-4">{cg.thStatus}</th>
                    <th className="p-4 pr-6 text-center">{cg.scoreLimitHeader}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-[#2A2A2A] text-gray-800 dark:text-gray-200">
                  {visibleStudentItems.map((item) => (
                    item.type === "assignment" ? (
                      <StudentAssignmentRow
                        key={`assign-${item.value.id}`}
                        assignment={item.value}
                        classId={classId}
                        cd={cd}
                        cg={cg}
                        language={language}
                        onSelect={(id) => setSearchParams({ tab: "grading", assignmentId: id })}
                      />
                    ) : (
                      <StudentQuizRow
                        key={`quiz-${item.value.id}`}
                        quiz={item.value}
                        cg={cg}
                        language={language}
                        onSelect={(id, step) => navigate(
                          `/workspace/courses/class/${encodeURIComponent(classId)}/quiz/${encodeURIComponent(id)}/take${step ? `?step=${step}` : ""}`
                        )}
                      />
                    )
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Pagination */}
        {totalStudentItems > STUDENT_PAGE_SIZE && (
          <TablePagination
            currentPage={activeStudentPage}
            totalPages={studentTotalPages}
            totalCount={totalStudentItems}
            limit={STUDENT_PAGE_SIZE}
            onPageChange={setStudentPage}
            t={t}
          />
        )}
      </div>
    )
  }

  // ─── Main View: Teacher Cards Grid ───
  const totalTeacherItems = teacherCombinedItems.length
  const teacherTotalPages = Math.max(1, Math.ceil(totalTeacherItems / TEACHER_PAGE_SIZE))
  const activeTeacherPage = Math.min(teacherPage, teacherTotalPages)
  const visibleTeacherItems = teacherCombinedItems.slice(
    (activeTeacherPage - 1) * TEACHER_PAGE_SIZE,
    activeTeacherPage * TEACHER_PAGE_SIZE,
  )
  const hasNoItems = totalTeacherItems === 0

  return (
    <div className="flex flex-col gap-5 text-[#2e2e2e] dark:text-gray-200">

      {/* ─── Filter & Search Bar ─── */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between w-full">

        {/* Left: Content Type Tabs (All | Assignments | Quizzes) */}
        <div className="flex items-center gap-1 bg-gray-100/70 dark:bg-[#222222] p-1 rounded-xl w-full md:w-auto shrink-0">
          <button
            type="button"
            onClick={() => selectContentType("all")}
            aria-pressed={contentType === "all"}
            className={`flex-1 md:flex-initial px-4 py-2 text-xs font-extrabold rounded-lg transition-all cursor-pointer ${contentType === "all" ? "bg-white dark:bg-[#1A1A1A] text-[#990011] dark:text-[#FF6B6B] shadow-sm" : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
              }`}
          >
            {cg.filterAll}
          </button>
          <button
            type="button"
            onClick={() => selectContentType("assignments")}
            aria-pressed={contentType === "assignments"}
            className={`flex-1 md:flex-initial px-4 py-2 text-xs font-extrabold rounded-lg transition-all cursor-pointer ${contentType === "assignments" ? "bg-white dark:bg-[#1A1A1A] text-[#990011] dark:text-[#FF6B6B] shadow-sm" : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
              }`}
          >
            {cg.contentAssignments}
          </button>
          <button
            type="button"
            onClick={() => selectContentType("quizzes")}
            aria-pressed={contentType === "quizzes"}
            className={`flex-1 md:flex-initial px-4 py-2 text-xs font-extrabold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${contentType === "quizzes" ? "bg-white dark:bg-[#1A1A1A] text-[#990011] dark:text-[#FF6B6B] shadow-sm" : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
              }`}
          >
            <Timer size={14} />
            <span>{cg.contentQuizzes}</span>
          </button>
        </div>

        {/* Center: Search Input */}
        <div className="relative flex-1 w-full">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={handleSearchChange}
            placeholder={cg.searchPlaceholder}
            aria-label={cg.searchContent}
            className="w-full bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] rounded-xl pl-10 pr-4 py-2.5 text-xs font-semibold text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-red-100 dark:focus:ring-red-900/30 focus:border-[#990011] dark:focus:border-[#FF6B6B] transition-all placeholder-gray-400 dark:placeholder-gray-500"
          />
        </div>

        {/* Right: Filters */}
        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto items-center">
          {/* Status Filter */}
          <div className="w-full sm:w-auto">
            <Dropdown
              options={teacherStatusOptions}
              value={statusFilter}
              onChange={(val) => selectStatusOption(val)}
              placeholder={cg.statusFilter || "Trạng thái bài nộp"}
              triggerClassName="w-full sm:!min-w-[160px] text-xs font-bold"
              dropdownClassName="min-w-[180px]"
            />
          </div>

          {/* Sort Selection */}
          <div className="w-full sm:w-auto">
            <Dropdown
              options={teacherSortOptions}
              value={sortBy}
              onChange={(val) => selectSortOption(val)}
              placeholder={cg.sortNewest || "Sắp xếp"}
              triggerClassName="w-full sm:!min-w-[150px] text-xs font-bold"
              dropdownClassName="min-w-[170px]"
            />
          </div>
        </div>

      </div>

      {hasVisibleListError && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs font-semibold text-red-800 dark:text-red-400"
        >
          <span>{listErrorMessage}</span>
          <button
            type="button"
            onClick={retryFailedLists}
            className="self-start sm:self-auto rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-[#1A1A1A] px-3 py-1.5 font-extrabold hover:bg-red-100 dark:hover:bg-red-950/50 cursor-pointer"
          >
            {cg.retry}
          </button>
        </div>
      )}

      {isPartiallyLoading && (
        <p className="text-xs font-semibold text-gray-500 dark:text-gray-400" role="status" aria-live="polite">
          {cg.loadingMoreContent}
        </p>
      )}

      {/* ─── Grid of Assignment & Quiz Cards ─── */}
      {hasNoItems ? (
        <div className="text-center py-16 bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] rounded-3xl p-6 shadow-sm text-xs text-gray-400 dark:text-gray-400 font-bold">
          {hasVisibleListError
            ? listErrorMessage
            : cg.noDataLabel}
        </div>
      ) : (
        <div className="grid grid-cols-1 auto-rows-fr items-stretch gap-6 md:grid-cols-2 lg:grid-cols-3">
          {visibleTeacherItems.map((item) => (
            item.type === "quiz" ? (
              <QuizCard
                key={`quiz-${item.data.id}`}
                quiz={item.data}
                classId={classId}
                cg={cg}
                language={language}
                navigate={navigate}
                nowMs={nowMs}
                classEnrolledCount={classEnrolledCount}
              />
            ) : (
              <TeacherAssignmentCard
                key={`assign-${item.data.id}`}
                assignment={item.data}
                classId={classId}
                cg={cg}
                nowMs={nowMs}
                onViewSubmissions={(id) => setSearchParams({ tab: "grading", assignmentId: id })}
                navigate={navigate}
                classEnrolledCount={classEnrolledCount}
              />
            )
          ))}
        </div>
      )}

      {/* ─── Pagination ─── */}
      <Pagination
        page={activeTeacherPage}
        totalPages={teacherTotalPages}
        onChangePage={setTeacherPage}
      />

    </div>
  )
}

export default ClassGradingTab
