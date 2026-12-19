import { useEffect, useMemo, useRef, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { toast } from "react-hot-toast"

import { LoadingSpinner } from "@/shared/components/ui/indicators"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import useDebounce from "@/shared/hooks/useDebounce"
import {
  useBulkReturnSubmissionsMutation,
  useCloseAssignmentMutation,
  useDeleteAssignmentMutation,
  useDownloadAssignmentGradeSheetMutation,
  useGetAssignmentByIdQuery,
  useGetAssignmentSubmissionsQuery,
  useGetClassDetailQuery,
  useGradeSubmissionMutation,
  useOpenAssignmentMutation,
  useReturnSubmissionMutation,
} from "@/store/api/coursesApi"

import {
  getAssignmentStatus,
  getAssignmentTitle,
  isAssignmentExpired,
} from "../../../utils/assignmentUtils"
import {
  buildSubmissionStudentList,
  getSafeSubmissionErrorMessage,
  getValidAttachmentList,
  getValidDateMs,
} from "../../../utils/submissionUtils"
import AssignmentGradingWorkspace from "./AssignmentGradingWorkspace"
import AssignmentSubmissionsList from "./AssignmentSubmissionsList"
import { triggerFileDownloadFromResult } from "@/shared/utils/fileDownload"

const SUBMISSION_STATUSES = new Set([
  "graded",
  "late",
  "returned",
  "submitted",
])
const ASSIGNMENT_STATUSES = new Set(["closed", "draft", "published"])

// Server filter contract for GET /teacher/classes/{classId}/assignments/{assignmentId}/submissions.
// Values without a server equivalent (not_submitted, scored, unscored) stay client-side.
const SERVER_STATUS_BY_FILTER = {
  submitted: "Submitted",
  late: "Late",
}

const SERVER_SORT_BY_FILTER = {
  newest: "submittedAt",
  oldest: "submittedAt",
  desc: "score",
  asc: "score",
}

const SERVER_SORT_DIR_BY_FILTER = {
  newest: "desc",
  oldest: "asc",
  desc: "desc",
  asc: "asc",
}

const isRecord = (value) => (
  value !== null && typeof value === "object" && !Array.isArray(value)
)

const hasValidId = (value) => (
  ["string", "number"].includes(typeof value)
  && String(value).trim().length > 0
)

const isValidOptionalString = (value) => (
  value === null || value === undefined || typeof value === "string"
)

const isValidSubmissionRecord = (submission) => {
  if (
    !isRecord(submission)
    || !hasValidId(submission.id)
    || typeof submission.status !== "string"
    || !SUBMISSION_STATUSES.has(submission.status.trim().toLowerCase())
  ) {
    return false
  }

  const hasGrade = (
    submission.grade !== null
    && submission.grade !== undefined
    && submission.grade !== ""
  )
  const hasInvalidDate = (
    submission.submittedAt !== null
    && submission.submittedAt !== undefined
    && submission.submittedAt !== ""
    && getValidDateMs(submission.submittedAt) === null
  )
  const hasInvalidFiles = getValidAttachmentList(submission.files) === null

  return (
    (!hasGrade || Number.isFinite(Number(submission.grade)))
    && !hasInvalidDate
    && !hasInvalidFiles
    && isValidOptionalString(submission.contentText)
    && isValidOptionalString(submission.comment)
    && isValidOptionalString(submission.studentName)
    && isValidOptionalString(submission.studentEmail)
    && (
      submission.studentId === null
      || submission.studentId === undefined
      || hasValidId(submission.studentId)
    )
  )
}

const unwrapResponse = (response) => (
  isRecord(response)
    && Object.prototype.hasOwnProperty.call(response, "data")
    ? response.data
    : response
)

const getAssignmentFromResponse = (response) => {
  const payload = unwrapResponse(response)
  return isRecord(payload) ? payload : null
}

const getSubmissionsFromResponse = (response) => {
  const payload = unwrapResponse(response)
  if (Array.isArray(payload)) return payload
  if (isRecord(payload)) {
    const submissionsList = payload.data ?? payload.Data
    if (Array.isArray(submissionsList)) return submissionsList
  }
  return null
}

const getAssignmentMaxScore = (assignment) => {
  const maxScore = Number(assignment?.maxScore)
  return Number.isFinite(maxScore) && maxScore > 0 ? maxScore : null
}

const getGradingSearchParams = (
  currentParams,
  assignmentId,
  { studentId, submissionId } = {}
) => {
  const nextParams = new URLSearchParams(currentParams)
  nextParams.set("assignmentId", String(assignmentId))
  nextParams.delete("studentId")
  nextParams.delete("submissionId")

  if (submissionId !== undefined && submissionId !== null) {
    nextParams.set("submissionId", String(submissionId))
  } else if (studentId !== undefined && studentId !== null) {
    nextParams.set("studentId", String(studentId))
  }

  return nextParams
}

const sanitizeDownloadName = (value, fallback) => {
  const unsafeCharacters = '<>:"/\\|?*'
  const safeName = [...String(value || "")].map((character) => {
    const codePoint = character.codePointAt(0)
    return codePoint <= 31
      || codePoint === 127
      || unsafeCharacters.includes(character)
      ? "_"
      : character
  }).join("").trim()

  return safeName.slice(0, 100) || fallback
}

const AssignmentSubmissionsContent = ({ assignment, assignmentId: assignmentIdProp, onBack, classId }) => {
  const { language, t } = useLanguage()
  const { formatDateTime } = useTimezone()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [studentSearch, setStudentSearch] = useState("")
  const [activeFilter, setActiveFilter] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)
  const [submissionSearch, setSubmissionSearch] = useState("")
  const [submissionStatusFilter, setSubmissionStatusFilter] = useState("all")
  const [submittedTimeFilter, setSubmittedTimeFilter] = useState("all")
  const [scoreFilter, setScoreFilter] = useState("all")
  const debouncedSubmissionSearch = useDebounce(submissionSearch, 300)
  const toggleInFlightRef = useRef(false)
  const gradeInFlightRef = useRef(false)
  const bulkReturnInFlightRef = useRef(false)
  const returnInFlightRef = useRef(false)
  const downloadInFlightRef = useRef(false)
  const deleteInFlightRef = useRef(false)
  const componentActiveRef = useRef(true)
  const gradingTranslations = t.courses?.grading || {}
  const activeSubmissionId = searchParams.get("submissionId")
  const activeStudentId = searchParams.get("studentId")
  const assignmentId = assignmentIdProp ?? assignment?.id

  const {
    currentData: assignmentDetailResponse,
    isSuccess: isAssignmentSuccess,
    isLoading: isAssignmentLoading,
    error: assignmentError,
    refetch: refetchAssignment,
  } = useGetAssignmentByIdQuery({
    classId,
    assignmentId,
  }, { skip: !classId || !assignmentId })
  const serverSortFilter = SERVER_SORT_BY_FILTER[submittedTimeFilter]
    ? submittedTimeFilter
    : (SERVER_SORT_BY_FILTER[scoreFilter] ? scoreFilter : null)
  const submissionQueryArgs = useMemo(() => ({
    classId,
    assignmentId,
    search: debouncedSubmissionSearch.trim() || undefined,
    status: SERVER_STATUS_BY_FILTER[submissionStatusFilter] || undefined,
    sortBy: serverSortFilter ? SERVER_SORT_BY_FILTER[serverSortFilter] : undefined,
    sortDir: serverSortFilter ? SERVER_SORT_DIR_BY_FILTER[serverSortFilter] : undefined,
  }), [
    assignmentId,
    classId,
    debouncedSubmissionSearch,
    serverSortFilter,
    submissionStatusFilter,
  ])
  const hasRemoteSubmissionFilters = Boolean(
    submissionQueryArgs.search || submissionQueryArgs.status
  )
  const {
    currentData: submissionsResponse,
    isSuccess: isSubmissionsSuccess,
    isLoading: isSubmissionsLoading,
    error: submissionsError,
    refetch: refetchSubmissions,
  } = useGetAssignmentSubmissionsQuery(submissionQueryArgs, {
    skip: !classId || !assignmentId,
  })
  // The filtered response only carries matching submissions, so the roster keeps an
  // unfiltered read (skipped until a search/status filter is actually applied).
  const { currentData: unfilteredSubmissionsResponse } = useGetAssignmentSubmissionsQuery(
    { classId, assignmentId },
    { skip: !classId || !assignmentId || !hasRemoteSubmissionFilters }
  )
  const { data: classDetailResponse } = useGetClassDetailQuery(classId, {
    skip: !classId,
  })
  const [closeAssignment, { isLoading: isClosingAssignment }] = useCloseAssignmentMutation()
  const [openAssignment, { isLoading: isOpeningAssignment }] = useOpenAssignmentMutation()
  const [deleteAssignment, { isLoading: isDeletingAssignment }] = useDeleteAssignmentMutation()
  const [gradeSubmission, { isLoading: isGrading }] = useGradeSubmissionMutation()
  const [bulkReturn, { isLoading: isBulkReturning }] = useBulkReturnSubmissionsMutation()
  const [returnSubmission, { isLoading: isReturning }] = useReturnSubmissionMutation()
  const [downloadGradeSheet, { isLoading: isDownloading }] = useDownloadAssignmentGradeSheetMutation()

  const assignmentPayload = getAssignmentFromResponse(assignmentDetailResponse)
  const fallbackAssignment = isRecord(assignment) ? assignment : null
  const currentAssignment = assignmentDetailResponse == null
    ? fallbackAssignment
    : assignmentPayload
  const rawSubmissions = getSubmissionsFromResponse(submissionsResponse)
  const seenSubmissionIds = new Set()
  const hasDuplicateSubmissionIds = Boolean(rawSubmissions?.some((submission) => {
    const submissionId = isRecord(submission) ? String(submission.id).trim() : ""
    if (!submissionId || seenSubmissionIds.has(submissionId)) return Boolean(submissionId)
    seenSubmissionIds.add(submissionId)
    return false
  }))
  const hasMalformedAssignment = (
    (isAssignmentSuccess && !assignmentPayload)
    || (!isAssignmentLoading && !currentAssignment)
  )
  const hasMalformedSubmissions = (
    isSubmissionsSuccess
    && (
      !rawSubmissions
      || hasDuplicateSubmissionIds
      || rawSubmissions.some((submission) => !isValidSubmissionRecord(submission))
    )
  )
  const submissions = useMemo(() => (
    (rawSubmissions || []).filter(isValidSubmissionRecord)
  ), [rawSubmissions])
  const rawAssignmentTitle = currentAssignment
    ? getAssignmentTitle(
      currentAssignment,
      gradingTranslations.untitledAssignment
    )
    : ""
  const assignmentTitle = typeof rawAssignmentTitle === "string"
    ? rawAssignmentTitle
    : gradingTranslations.untitledAssignment
  const assignmentStatus = getAssignmentStatus(currentAssignment)
  const assignmentClosed = assignmentStatus === "closed"
  const isDraftAssignment = assignmentStatus === "draft"
  const hasInvalidAssignmentStatus = Boolean(
    currentAssignment
    && !ASSIGNMENT_STATUSES.has(assignmentStatus)
  )
  const assignmentMaxScore = getAssignmentMaxScore(currentAssignment)
  const hasInvalidDueDate = Boolean(
    currentAssignment
    && getValidDateMs(currentAssignment.dueDate) === null
  )
  const assignmentExpired = isAssignmentExpired(currentAssignment, nowMs)
  const assignmentDueLabel = formatDateTime(currentAssignment?.dueDate)
  const submissionsPayload = isRecord(submissionsResponse)
    ? (isRecord(submissionsResponse.data)
      ? submissionsResponse.data
      : (isRecord(submissionsResponse.Data) ? submissionsResponse.Data : submissionsResponse))
    : null
  const classDetailRaw = unwrapResponse(classDetailResponse)
  const classDetailPayload = isRecord(classDetailRaw) ? classDetailRaw : null
  const assignmentMembers = useMemo(() => {
    const candidates = [
      submissionsPayload?.members ?? submissionsPayload?.Members,
      currentAssignment?.members ?? currentAssignment?.Members,
      classDetailPayload?.members ?? classDetailPayload?.Members,
      classDetailPayload?.students,
      classDetailPayload?.enrollments,
    ]
    return candidates.find(Array.isArray) || []
  }, [
    submissionsPayload?.members,
    submissionsPayload?.Members,
    currentAssignment?.members,
    currentAssignment?.Members,
    classDetailPayload,
  ])
  const resolvedTotalStudents = useMemo(() => {
    const candidates = [
      submissionsPayload?.totalStudents ?? submissionsPayload?.TotalStudents,
      classDetailPayload?.studentCount,
      classDetailPayload?.enrolledCount,
    ]
    for (const candidate of candidates) {
      const count = Number(candidate)
      if (Number.isInteger(count) && count >= 0) return count
    }
    return null
  }, [
    submissionsPayload?.totalStudents,
    submissionsPayload?.TotalStudents,
    classDetailPayload,
  ])
  const students = useMemo(() => buildSubmissionStudentList({
    members: assignmentMembers,
    submissions,
    language,
    formatDateTime,
    fallbackName: gradingTranslations.studentLabel,
  }), [
    assignmentMembers,
    formatDateTime,
    gradingTranslations.studentLabel,
    language,
    submissions,
  ])
  const unfilteredSubmissions = hasRemoteSubmissionFilters
    ? getSubmissionsFromResponse(unfilteredSubmissionsResponse)
    : null
  // The roster (enrolled members + every submission) stays unfiltered so a server-side
  // search/status filter cannot mislabel rows whose submission was filtered out.
  const rosterStudents = useMemo(() => {
    if (!unfilteredSubmissions) return students
    return buildSubmissionStudentList({
      members: assignmentMembers,
      submissions: unfilteredSubmissions.filter(isValidSubmissionRecord),
      language,
      formatDateTime,
      fallbackName: gradingTranslations.studentLabel,
    })
  }, [
    assignmentMembers,
    formatDateTime,
    gradingTranslations.studentLabel,
    language,
    students,
    unfilteredSubmissions,
  ])
  // The server response still decides which students are listed, and in which order.
  const listedStudents = useMemo(() => {
    if (!hasRemoteSubmissionFilters) return rosterStudents
    const rosterById = new Map(
      rosterStudents.map((student) => [String(student.id), student])
    )
    const seenStudentIds = new Set()
    return (rawSubmissions || [])
      .map((submission) => rosterById.get(String(submission?.studentId)))
      .filter((student) => {
        if (!student) return false
        const studentId = String(student.id)
        if (seenStudentIds.has(studentId)) return false
        seenStudentIds.add(studentId)
        return true
      })
  }, [hasRemoteSubmissionFilters, rawSubmissions, rosterStudents])
  const activeStudent = useMemo(() => {
    if (activeSubmissionId) {
      const found = rosterStudents.find((student) => String(student.submissionId) === String(activeSubmissionId))
      if (found) return found
    }
    if (activeStudentId) {
      const found = rosterStudents.find((student) => String(student.id) === String(activeStudentId))
      if (found) return found
    }
    return null
  }, [rosterStudents, activeSubmissionId, activeStudentId])

  useEffect(() => {
    componentActiveRef.current = true
    return () => {
      componentActiveRef.current = false
    }
  }, [])

  useEffect(() => {
    const timerId = window.setInterval(() => setNowMs(Date.now()), 30_000)
    return () => window.clearInterval(timerId)
  }, [])

  useEffect(() => {
    if (
      !assignmentId
      || isSubmissionsLoading
      || submissionsError
      || hasMalformedSubmissions
    ) {
      return
    }

    const hasRouteSelection = Boolean(activeSubmissionId || activeStudentId)
    if (hasRouteSelection && !activeStudent) {
      setSearchParams(
        (currentParams) => getGradingSearchParams(currentParams, assignmentId),
        { replace: true }
      )
      return
    }

    if (activeStudent && activeSubmissionId && activeStudentId) {
      setSearchParams(
        (currentParams) => getGradingSearchParams(currentParams, assignmentId, {
          submissionId: activeStudent.submissionId,
        }),
        { replace: true }
      )
    }
  }, [
    activeStudent,
    activeStudentId,
    activeSubmissionId,
    assignmentId,
    hasMalformedSubmissions,
    isSubmissionsLoading,
    setSearchParams,
    submissionsError,
  ])

  const handleToggleSubmissionsLock = async () => {
    if (
      !classId
      || !assignmentId
      || isClosingAssignment
      || isOpeningAssignment
      || toggleInFlightRef.current
    ) {
      return
    }

    toggleInFlightRef.current = true
    try {
      if (assignmentClosed) {
        await openAssignment({ classId, assignmentId }).unwrap()
        if (!componentActiveRef.current) return
        toast.success(gradingTranslations.toastOpenSuccess)
      } else {
        await closeAssignment({ classId, assignmentId }).unwrap()
        if (!componentActiveRef.current) return
        toast.success(gradingTranslations.toastLockSuccess)
      }
    } catch (error) {
      if (!componentActiveRef.current) return

      toast.error(getSafeSubmissionErrorMessage(
        error,
        language,
        gradingTranslations.toastToggleSubmissionError
      ))
    } finally {
      toggleInFlightRef.current = false
    }
  }

  const handleSaveGrade = async ({ score, feedback }) => {
    if (
      !activeStudent
      || isGrading
      || gradeInFlightRef.current
    ) {
      return
    }

    if (!assignmentClosed) {
      toast.error(gradingTranslations.closeBeforeGrading)
      return
    }

    const trimmedScore = (score ?? "").toString().trim()
    const numericScore = Number(trimmedScore)
    const isInvalidNumber = !trimmedScore || Number.isNaN(numericScore) || !/^\d+(\.\d+)?$/.test(trimmedScore)

    if (
      assignmentMaxScore === null
      || isInvalidNumber
      || numericScore < 0
      || numericScore > assignmentMaxScore
    ) {
      const errorMessage = gradingTranslations.scoreRangeError
        .replace("{{maxScore}}", assignmentMaxScore)
      toast.error(errorMessage)
      return
    }

    if (!activeStudent.submissionId) {
      toast.error(
        gradingTranslations.submissionNotFound
      )
      return
    }

    const targetSubmissionId = activeStudent.submissionId
    const targetStudentId = activeStudent.studentId ?? activeStudent.id
    const targetStudentName = typeof activeStudent.name === "string"
      ? activeStudent.name
      : gradingTranslations.studentLabel
    const normalizedFeedback = typeof feedback === "string" ? feedback : ""

    gradeInFlightRef.current = true
    try {
      await gradeSubmission({
        classId,
        assignmentId,
        submissionId: targetSubmissionId,
        grade: numericScore,
        comment: normalizedFeedback,
      }).unwrap()

      if (!componentActiveRef.current) return

      const successMessage = gradingTranslations.toastGradeSaved
        .replace("{{score}}", numericScore)
        .replace("{{student}}", targetStudentName)
      toast.success(successMessage)
      setSearchParams((currentParams) => {
        const routeAssignmentId = currentParams.get("assignmentId")
        const routeSubmissionId = currentParams.get("submissionId")
        const routeStudentId = currentParams.get("studentId")
        const isSameAssignment = (
          !routeAssignmentId
          || routeAssignmentId === String(assignmentId)
        )
        const isSameSelection = (
          routeSubmissionId === String(targetSubmissionId)
          || (
            !routeSubmissionId
            && routeStudentId === String(targetStudentId)
          )
        )

        return isSameAssignment && isSameSelection
          ? getGradingSearchParams(currentParams, assignmentId)
          : currentParams
      })
    } catch (error) {
      if (!componentActiveRef.current) return

      toast.error(getSafeSubmissionErrorMessage(
        error,
        language,
        gradingTranslations.toastSaveGradeError
      ))
    } finally {
      gradeInFlightRef.current = false
    }
  }

  const handleDownloadGradeSheet = async () => {
    if (
      !classId
      || !assignmentId
      || isDownloading
      || downloadInFlightRef.current
    ) {
      return
    }

    downloadInFlightRef.current = true
    try {
      const response = await downloadGradeSheet({ classId, assignmentId }).unwrap()
      if (!componentActiveRef.current) {
        if (response?.objectUrl && typeof window !== "undefined") {
          window.URL?.revokeObjectURL?.(response.objectUrl)
        }
        return
      }
      const fileName = gradingTranslations.gradeSheetDownloadName.replace(
        "{{assignmentTitle}}",
        sanitizeDownloadName(
          assignmentTitle,
          gradingTranslations.gradeSheetFileName,
        ),
      )
      triggerFileDownloadFromResult(response, fileName, {
        rejectText: true,
        invalidResponseMessage: gradingTranslations.invalidGradeSheetResponse,
      })
      toast.success(gradingTranslations.toastDownloadSuccess)
    } catch (error) {
      if (!componentActiveRef.current) return

      toast.error(getSafeSubmissionErrorMessage(
        error,
        language,
        gradingTranslations.toastDownloadError
      ))
    } finally {
      downloadInFlightRef.current = false
    }
  }

  const handleBulkReturn = async () => {
    if (
      !classId
      || !assignmentId
      || isBulkReturning
      || bulkReturnInFlightRef.current
    ) {
      return
    }

    bulkReturnInFlightRef.current = true
    try {
      const response = await bulkReturn({ classId, assignmentId }).unwrap()
      if (!componentActiveRef.current) return

      const payload = unwrapResponse(response)
      const returnedCount = Number(payload?.returnedCount)
      const hasReturnedCount = Number.isInteger(returnedCount) && returnedCount >= 0
      const successMessage = hasReturnedCount
        ? gradingTranslations.toastBulkReturnSuccess.replace(
          "{{count}}",
          returnedCount,
        )
        : gradingTranslations.toastBulkReturnComplete
      toast.success(successMessage)
    } catch (error) {
      if (!componentActiveRef.current) return

      toast.error(getSafeSubmissionErrorMessage(
        error,
        language,
        gradingTranslations.toastBulkReturnError
      ))
    } finally {
      bulkReturnInFlightRef.current = false
    }
  }

  const handleReleaseGrade = async () => {
    if (
      !activeStudent?.submissionId
      || isReturning
      || returnInFlightRef.current
    ) {
      return
    }

    const targetSubmissionId = activeStudent.submissionId
    const targetStudentId = activeStudent.studentId ?? activeStudent.id
    const targetStudentName = typeof activeStudent.name === "string"
      ? activeStudent.name
      : gradingTranslations.studentLabel

    returnInFlightRef.current = true
    try {
      await returnSubmission({
        classId,
        assignmentId,
        submissionId: targetSubmissionId,
      }).unwrap()

      if (!componentActiveRef.current) return

      const successMessage = gradingTranslations.toastGradeReturned
        .replace("{{student}}", targetStudentName)
      toast.success(successMessage)
      setSearchParams((currentParams) => {
        const routeAssignmentId = currentParams.get("assignmentId")
        const routeSubmissionId = currentParams.get("submissionId")
        const routeStudentId = currentParams.get("studentId")
        const isSameAssignment = (
          !routeAssignmentId
          || routeAssignmentId === String(assignmentId)
        )
        const isSameSelection = (
          routeSubmissionId === String(targetSubmissionId)
          || (
            !routeSubmissionId
            && routeStudentId === String(targetStudentId)
          )
        )

        return isSameAssignment && isSameSelection
          ? getGradingSearchParams(currentParams, assignmentId)
          : currentParams
      })
    } catch (error) {
      if (!componentActiveRef.current) return

      toast.error(getSafeSubmissionErrorMessage(
        error,
        language,
        gradingTranslations.toastReleaseResultError
      ))
    } finally {
      returnInFlightRef.current = false
    }
  }

  if (isAssignmentLoading || isSubmissionsLoading) {
    return (
      <div
        role="status"
        aria-label={gradingTranslations.loadingSubmissions}
        className="flex justify-center items-center min-h-[400px]"
      >
        <LoadingSpinner />
      </div>
    )
  }

  if (
    !classId
    || !assignmentId
    || assignmentError
    || submissionsError
    || hasMalformedAssignment
    || hasMalformedSubmissions
    || hasInvalidAssignmentStatus
    || isDraftAssignment
    || assignmentMaxScore === null
    || hasInvalidDueDate
  ) {
    const hasRequestError = Boolean(assignmentError || submissionsError)
    return (
      <div
        role="alert"
        className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400 p-4 rounded-xl text-sm font-semibold flex flex-col items-start gap-3"
      >
        <span>
          {hasRequestError
            ? getSafeSubmissionErrorMessage(
              assignmentError || submissionsError,
              language,
              gradingTranslations.loadSubmissionsError
            )
            : isDraftAssignment
              ? gradingTranslations.assignmentNotPublished
              : gradingTranslations.invalidAssignmentSubmissionData}
        </span>
        {classId && assignmentId && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                refetchAssignment()
                refetchSubmissions()
              }}
              className="rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-[#1A1A1A] px-3 py-1.5 text-xs font-extrabold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
            >
              {gradingTranslations.retry}
            </button>
            {typeof onBack === "function" && (
              <button
                type="button"
                onClick={onBack}
                className="rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-[#1A1A1A] px-3 py-1.5 text-xs font-extrabold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
              >
                {gradingTranslations.btnBack}
              </button>
            )}
          </div>
        )}
      </div>
    )
  }

  if (activeStudent) {
    return (
      <AssignmentGradingWorkspace
        key={`${assignmentId}-${activeStudent.submissionId || activeStudent.id}`}
        assignmentTitle={assignmentTitle}
        assignmentMaxScore={assignmentMaxScore}
        assignmentClosed={assignmentClosed}
        classId={classId}
        student={activeStudent}
        onBack={() => setSearchParams(
          (currentParams) => getGradingSearchParams(currentParams, assignmentId)
        )}
        onSave={handleSaveGrade}
        onRelease={handleReleaseGrade}
        isSaving={isGrading || gradeInFlightRef.current}
        isReleasing={isReturning || returnInFlightRef.current}
      />
    )
  }

  const handleDeleteAssignment = async () => {
    if (
      !classId
      || !assignmentId
      || isDeletingAssignment
      || deleteInFlightRef.current
    ) {
      return
    }

    deleteInFlightRef.current = true
    try {
      await deleteAssignment({ classId, assignmentId }).unwrap()
      if (!componentActiveRef.current) return

      toast.success(gradingTranslations.toastDeleteSuccess)
      if (onBack) {
        onBack()
      } else {
        navigate(`/workspace/courses/class/${encodeURIComponent(String(classId))}`)
      }
    } catch (error) {
      if (!componentActiveRef.current) return

      toast.error(getSafeSubmissionErrorMessage(
        error,
        language,
        gradingTranslations.toastDeleteError
      ))
    } finally {
      deleteInFlightRef.current = false
    }
  }

  return (
    <AssignmentSubmissionsList
      assignmentId={assignmentId}
      assignmentTitle={assignmentTitle}
      assignmentClosed={assignmentClosed}
      assignmentExpired={assignmentExpired}
      assignmentDueLabel={assignmentDueLabel}
      assignmentMaxScore={assignmentMaxScore}
      classId={classId}
      students={listedStudents}
      totalStudents={resolvedTotalStudents}
      studentSearch={studentSearch}
      activeFilter={activeFilter}
      currentPage={currentPage}
      statsStudents={rosterStudents}
      submissionSearch={submissionSearch}
      onSubmissionSearchChange={setSubmissionSearch}
      submissionStatusFilter={submissionStatusFilter}
      onSubmissionStatusChange={setSubmissionStatusFilter}
      submittedTimeFilter={submittedTimeFilter}
      onSubmittedTimeChange={setSubmittedTimeFilter}
      scoreFilter={scoreFilter}
      onScoreChange={setScoreFilter}
      onBack={onBack}
      onToggleSubmissionsLock={handleToggleSubmissionsLock}
      onDownloadGradeSheet={handleDownloadGradeSheet}
      onBulkReturn={handleBulkReturn}
      onDeleteAssignment={handleDeleteAssignment}
      isDeletingAssignment={isDeletingAssignment}
      isTogglingSubmissionsLock={isClosingAssignment || isOpeningAssignment}
      isDownloadingGradeSheet={isDownloading}
      isBulkReturning={isBulkReturning}
      onSelectStudent={(studentArg) => {
        const student = typeof studentArg === "object" ? studentArg : rosterStudents.find(s => String(s.id) === String(studentArg))
        if (student?.submissionId) {
          setSearchParams((currentParams) => getGradingSearchParams(
            currentParams,
            assignmentId,
            { submissionId: student.submissionId }
          ))
        } else if (student?.id) {
          setSearchParams((currentParams) => getGradingSearchParams(
            currentParams,
            assignmentId,
            { studentId: student.id }
          ))
        }
      }}
      onStudentSearchChange={(value) => {
        setStudentSearch(value)
        setCurrentPage(1)
      }}
      onActiveFilterChange={(value) => {
        setActiveFilter(value)
        setCurrentPage(1)
      }}
      onPageChange={setCurrentPage}
    />
  )
}

const AssignmentSubmissionsView = (props) => {
  const assignmentId = props.assignmentId ?? props.assignment?.id ?? ""
  const viewKey = `${props.classId ?? ""}-${assignmentId}`

  return <AssignmentSubmissionsContent key={viewKey} {...props} />
}

export default AssignmentSubmissionsView
