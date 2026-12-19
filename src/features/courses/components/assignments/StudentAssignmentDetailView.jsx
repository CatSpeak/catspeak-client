import React, { useEffect, useState, useMemo, useRef } from "react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { toast } from "react-hot-toast"
import {
  ChevronLeft,
  FileText,
  Upload,
  Trash2,
  Calendar,
  Paperclip,
  Lock,
  Unlock,
  AlertTriangle,
  Eye,
  RotateCcw
} from "lucide-react"
import {
  useGetStudentAssignmentByIdQuery,
  useGetMyAssignmentSubmissionQuery,
  useSubmitAssignmentMutation
} from "@/store/api/coursesApi"
import { LoadingSpinner } from "@/shared/components/ui/indicators"
import RenderHTML from "@/shared/components/ui/RenderHTML"
import { Editor } from "@tinymce/tinymce-react"
import { useTheme } from "@/shared/context/ThemeContext"
import { getTinyMceThemeInit } from "@/shared/utils/tinymceTheme"
import { formatFileSize, getFileIconColorClass } from "../../utils/courseUtils"
import {
  getFileMeta,
  getSafeFileUrl,
} from "../../utils/assignmentUtils"
import {
  getSafeSubmissionErrorMessage,
  getValidAttachmentList,
  getValidDateMs,
} from "../../utils/submissionUtils"
import {
  DEFAULT_ASSIGNMENT_ALLOWED_EXTENSIONS,
  validateUploadFile,
} from "@/shared/utils/fileValidation"
import { openAuthenticatedMediaInNewTab } from "@/shared/utils/authenticatedMedia"

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024
const EMPTY_ATTACHMENTS = Object.freeze([])
const ASSIGNMENT_STATUSES = new Set(["closed", "draft", "published"])
const SUBMISSION_STATUSES = new Set(["graded", "late", "returned", "submitted"])

const isRecord = (value) => (
  value !== null && typeof value === "object" && !Array.isArray(value)
)

const unwrapResponse = (response) => (
  isRecord(response)
    && Object.prototype.hasOwnProperty.call(response, "data")
    ? response.data
    : response
)

const getRecordFromResponse = (response) => {
  const payload = unwrapResponse(response)
  return isRecord(payload) ? payload : null
}

const isNotFoundError = (error) => (
  Number(error?.status ?? error?.originalStatus) === 404
)

const hasValidId = (value) => (
  ["string", "number"].includes(typeof value)
  && String(value).trim().length > 0
)

const normalizeFileTypeToken = (type) => {
  const token = String(type ?? "").trim().toLowerCase()
  if (!token) return null
  // Wildcards: "*" (anything) and MIME family patterns like "image/*".
  if (token === "*" || token === "*/*") return "*"
  if (/^[a-z0-9.+-]+\/\*$/.test(token)) return token
  // Full MIME type, e.g. "application/pdf".
  if (/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(token)) return token
  // Dot extension ("pdf" / ".pdf") kept in dot form for `accept`.
  const extension = token.startsWith(".") ? token : `.${token}`
  return /^\.[a-z0-9]+$/.test(extension) ? extension : null
}

const getAllowedFileTypes = (value) => {
  const values = Array.isArray(value)
    ? value
    : (typeof value === "string" ? value.split(",") : [])

  return [...new Set(values.map(normalizeFileTypeToken).filter(Boolean))]
}

const isFileTypeAllowed = (file, allowedFileTypes) => {
  if (!Array.isArray(allowedFileTypes) || allowedFileTypes.length === 0) {
    return true
  }
  if (allowedFileTypes.includes("*")) return true

  const extension = getFileExtension(file?.name || "")
  if (extension && allowedFileTypes.includes(extension)) return true

  const mime = String(file?.type || "").toLowerCase()
  if (!mime) return false
  return allowedFileTypes.some((token) => {
    if (!token.includes("/")) return false
    if (token.endsWith("/*")) return mime.startsWith(token.slice(0, -1))
    return mime === token
  })
}

const getFileExtension = (fileName) => {
  if (typeof fileName !== "string") return ""
  const dotIndex = fileName.lastIndexOf(".")
  return dotIndex >= 0 ? fileName.slice(dotIndex).toLowerCase() : ""
}

const getValidMaxFiles = (value) => {
  const maxFiles = Number(value)
  if (!Number.isFinite(maxFiles)) return null
  // Legacy rows stored 0 before the backend enforced [Range(1, 20)]; fall back
  // to the historic default of 5 instead of blocking the whole detail view.
  if (maxFiles === 0) return 5
  if (!Number.isInteger(maxFiles) || maxFiles < 0) return null
  return Math.min(maxFiles, 20)
}

const hasMeaningfulText = (html) => (
  typeof html === "string"
  && html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .trim().length > 0
)

const formatSubmissionFileSize = (value) => {
  if (value === null || value === undefined || value === "") return "—"

  const size = Number(value)
  return Number.isFinite(size) && size > 0 && size < (1024 ** 4)
    ? formatFileSize(size)
    : "—"
}

const interpolate = (template, values) => Object.entries(values).reduce(
  (message, [key, value]) => message.replace(`{{${key}}}`, String(value)),
  template || "",
)

const StudentAssignmentDetailContent = ({ assignment: initialAssignment, assignmentId: assignmentIdProp, classId, onBack }) => {
  const { language, t } = useLanguage()
  const { isDark, resolvedTheme } = useTheme()
  const { formatDateTime } = useTimezone()
  const c = t.courses || {}
  const cd = c.classDetail || {}
  const cg = c.grading || {}
  const sa = cg.studentAssignment || {}
  const ca = c.createAssignment || {}

  const assignmentId = assignmentIdProp ?? initialAssignment?.id

  // Fetch complete/latest details of the assignment for student
  const {
    currentData: assignmentResponse,
    isSuccess: isAssignmentSuccess,
    isLoading: isAssignmentLoading,
    error: assignmentError,
    refetch: refetchAssignment,
  } = useGetStudentAssignmentByIdQuery(
    { classId, assignmentId },
    { skip: !classId || !assignmentId }
  )
  const assignmentPayload = getRecordFromResponse(assignmentResponse)
  const fallbackAssignment = isRecord(initialAssignment) ? initialAssignment : null
  const assignment = assignmentResponse == null
    ? fallbackAssignment
    : assignmentPayload
  const hasMalformedAssignment = (
    !isAssignmentLoading
    && (
      !assignment
      || (isAssignmentSuccess && !assignmentPayload)
      || (assignmentResponse != null && !assignmentPayload)
    )
  )

  // Fetch the submission of the student
  const {
    currentData: submissionResponse,
    isSuccess: isSubmissionSuccess,
    isLoading: isSubmissionLoading,
    error: submissionError,
    refetch: refetchSubmission,
  } = useGetMyAssignmentSubmissionQuery(
    { classId, assignmentId },
    { skip: !classId || !assignmentId }
  )
  const submissionPayload = unwrapResponse(submissionResponse)
  const submission = isRecord(submissionPayload) ? submissionPayload : null
  const parsedSubmissionFiles = useMemo(
    () => getValidAttachmentList(submission?.files),
    [submission?.files]
  )
  // `getValidAttachmentList` returns null for malformed payloads; keep the
  // render/validation paths on a concrete array (the malformed guard below
  // still blocks the view).
  const existingSubmissionFiles = Array.isArray(parsedSubmissionFiles)
    ? parsedSubmissionFiles
    : EMPTY_ATTACHMENTS
  const submissionStatus = typeof submission?.status === "string"
    ? submission.status.trim().toLowerCase()
    : ""
  const hasSubmissionGrade = (
    submission?.grade !== null
    && submission?.grade !== undefined
    && submission?.grade !== ""
  )
  const hasInvalidSubmissionDate = Boolean(
    submission?.submittedAt
    && getValidDateMs(submission.submittedAt) === null
  )
  const hasInvalidSubmissionFiles = parsedSubmissionFiles === null
  const hasMalformedSubmission = (
    (isSubmissionSuccess && submissionResponse === undefined)
    || (
      submissionResponse != null
      && submissionPayload != null
      && (
        !submission
        || !hasValidId(submission?.id)
        || !SUBMISSION_STATUSES.has(submissionStatus)
        || (
          submission.contentText !== null
          && submission.contentText !== undefined
          && typeof submission.contentText !== "string"
        )
        || (
          submission.comment !== null
          && submission.comment !== undefined
          && typeof submission.comment !== "string"
        )
        || (hasSubmissionGrade && !Number.isFinite(Number(submission.grade)))
        || hasInvalidSubmissionDate
        || hasInvalidSubmissionFiles
      )
    )
  )

  const [submitAssignment, { isLoading: isSubmitting }] = useSubmitAssignmentMutation()

  // Form states
  const [textDraft, setTextDraft] = useState(null)
  const [lastSubmittedText, setLastSubmittedText] = useState(null)
  const [selectedFiles, setSelectedFiles] = useState([])
  // 0-based indices of `existingSubmissionFiles` the student wants to keep on
  // resubmit. Initialised to "keep all" and only changed by explicit removals.
  const [keptExistingIndices, setKeptExistingIndices] = useState(
    () => existingSubmissionFiles.map((_, index) => index)
  )
  const retainedCount = keptExistingIndices.length
  const fileInputRef = useRef(null)
  const submitInFlightRef = useRef(false)
  const componentActiveRef = useRef(true)
  const [dragActive, setDragActive] = useState(false)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const submissionText = typeof submission?.contentText === "string"
    ? submission.contentText
    : ""
  const submissionComment = typeof submission?.comment === "string"
    ? submission.comment
    : ""
  const textContent = textDraft ?? submissionText
  const displayedSubmissionText = lastSubmittedText ?? submissionText
  const assignmentDescription = typeof assignment?.description === "string"
    ? assignment.description
    : ""
  const dueDateMs = getValidDateMs(assignment?.dueDate)
  const hasInvalidDueDate = Boolean(assignment?.dueDate && dueDateMs === null)
  const teacherAttachments = (
    assignment?.attachments
    ?? assignment?.files
    ?? EMPTY_ATTACHMENTS
  )
  const parsedTeacherAttachments = useMemo(
    () => getValidAttachmentList(teacherAttachments),
    [teacherAttachments]
  )
  const hasInvalidTeacherAttachments = parsedTeacherAttachments === null
  const maxFiles = getValidMaxFiles(assignment?.maxFiles)
  const allowedFileTypes = getAllowedFileTypes(assignment?.allowedFileTypes)
  const hasConfiguredFileTypes = (
    Array.isArray(assignment?.allowedFileTypes)
      ? assignment.allowedFileTypes.length > 0
      : typeof assignment?.allowedFileTypes === "string"
      && assignment.allowedFileTypes.trim().length > 0
  )
  const hasInvalidAllowedFileTypes = Boolean(
    assignment?.allowedFileTypes !== null
    && assignment?.allowedFileTypes !== undefined
    && !Array.isArray(assignment.allowedFileTypes)
    && typeof assignment.allowedFileTypes !== "string"
  ) || (hasConfiguredFileTypes && allowedFileTypes.length === 0)
  const allowsTextSubmission = assignment?.allowTextSubmission === true
  const allowsFileSubmission = assignment?.allowFileSubmission === true
  const assignmentStatus = typeof assignment?.status === "string"
    ? assignment.status.trim().toLowerCase()
    : ""
  const allowsLateSubmission = assignment?.allowLateSubmission === true
  const isDraftAssignment = assignmentStatus === "draft"
  const isPublishedAssignment = assignmentStatus === "published"
  const assignmentMaxScore = Number(assignment?.maxScore)
  const displayMaxScore = Number.isFinite(assignmentMaxScore) && assignmentMaxScore > 0
    ? assignmentMaxScore
    : null
  const hasInvalidSubmissionConfiguration = Boolean(
    assignment
    && (
      (allowsFileSubmission && maxFiles === null)
      || (allowsFileSubmission && hasInvalidAllowedFileTypes)
      || !ASSIGNMENT_STATUSES.has(assignmentStatus)
      || typeof assignment.allowLateSubmission !== "boolean"
    )
  )
  const hasSubmissionChannel = allowsTextSubmission || allowsFileSubmission

  useEffect(() => {
    const timerId = window.setInterval(() => setNowMs(Date.now()), 30_000)
    return () => window.clearInterval(timerId)
  }, [])

  useEffect(() => {
    componentActiveRef.current = true
    return () => {
      componentActiveRef.current = false
    }
  }, [])

  // Reset "keep" selection whenever the loaded submission (identity or files)
  // changes, never on every render, so explicit removals survive re-renders.
  useEffect(() => {
    setKeptExistingIndices(
      existingSubmissionFiles.map((_, index) => index)
    )
  }, [existingSubmissionFiles, submission?.id])

  // Get status details
  const isExpired = dueDateMs !== null && dueDateMs < nowMs

  const isSubmissionLate = useMemo(() => {
    const submittedAtMs = getValidDateMs(submission?.submittedAt)
    return (
      submittedAtMs !== null
      && dueDateMs !== null
      && submittedAtMs > dueDateMs
    )
  }, [dueDateMs, submission?.submittedAt])

  const isClosed = assignmentStatus === "closed"

  const allowSubmission = useMemo(() => {
    if (!hasSubmissionChannel) return false
    if (!isPublishedAssignment || hasInvalidDueDate || hasInvalidSubmissionConfiguration) return false
    if (isExpired && !allowsLateSubmission) return false
    return true
  }, [
    allowsLateSubmission,
    hasInvalidDueDate,
    hasInvalidSubmissionConfiguration,
    hasSubmissionChannel,
    isExpired,
    isPublishedAssignment,
  ])

  // Drag & drop handlers
  const handleDrag = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (isSubmitting) return

    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true)
    } else if (e.type === "dragleave") {
      setDragActive(false)
    }
  }

  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    if (isSubmitting) return

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFiles(e.dataTransfer.files)
    }
  }

  const handleFileSelect = (e) => {
    if (isSubmitting) {
      e.target.value = ""
      return
    }

    if (e.target.files && e.target.files.length > 0) {
      addFiles(e.target.files)
    }
    e.target.value = ""
  }

  const addFiles = (filesList) => {
    const files = Array.from(filesList || [])
    if (isSubmitting || files.length === 0 || maxFiles === null) return

    if (retainedCount + selectedFiles.length + files.length > maxFiles) {
      toast.error(interpolate(sa.maxFilesAllowed, { maxFiles }))
      return
    }

    const existingFingerprints = new Set(selectedFiles.map((file) => (
      `${file.name}-${file.size}-${file.lastModified}`
    )))
    const selectionFingerprints = new Set()

    for (const file of files) {
      if (!file || typeof file.name !== "string") {
        toast.error(sa.invalidSelectedFile)
        return
      }

      const extension = getFileExtension(file.name)
      const allowedList =
        allowedFileTypes.length > 0
          ? allowedFileTypes
          : DEFAULT_ASSIGNMENT_ALLOWED_EXTENSIONS.map((ext) => `.${ext}`)
      const check = validateUploadFile(file, {
        maxBytes: MAX_FILE_SIZE_BYTES,
      })
      if (!check.valid && check.reason === "type") {
        toast.error(interpolate(sa.fileFormatNotAllowed, {
          extension: extension || sa.noFileExtension,
          formats: allowedList.join(", "),
        }))
        return
      }
      if (!isFileTypeAllowed(file, allowedList)) {
        toast.error(interpolate(sa.fileFormatNotAllowed, {
          extension: extension || sa.noFileExtension,
          formats: allowedList.join(", "),
        }))
        return
      }

      const fileSize = Number(file.size)
      if (!Number.isFinite(fileSize) || fileSize <= 0) {
        toast.error(interpolate(sa.fileEmptyOrInvalid, { fileName: file.name }))
        return
      }
      if (fileSize > MAX_FILE_SIZE_BYTES) {
        toast.error(interpolate(sa.fileExceedsLimit, { fileName: file.name }))
        return
      }

      const fingerprint = `${file.name}-${file.size}-${file.lastModified}`
      if (
        existingFingerprints.has(fingerprint)
        || selectionFingerprints.has(fingerprint)
      ) {
        toast.error(interpolate(sa.fileAlreadySelected, { fileName: file.name }))
        return
      }
      selectionFingerprints.add(fingerprint)
    }

    setSelectedFiles((prev) => [...prev, ...files])
  }

  const removePendingFile = (idx) => {
    if (isSubmitting) return
    setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
  }

  const removeExistingFile = (idx) => {
    if (isSubmitting) return
    setKeptExistingIndices((prev) => prev.filter((index) => index !== idx))
  }

  const restoreExistingFile = (idx) => {
    if (isSubmitting) return
    setKeptExistingIndices((prev) => (
      prev.includes(idx) ? prev : [...prev, idx].sort((a, b) => a - b)
    ))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (
      isSubmitting
      || submitInFlightRef.current
      || !classId
      || !assignmentId
    ) {
      return
    }

    const deadlineHasPassed = (
      dueDateMs !== null
      && dueDateMs < Date.now()
      && !allowsLateSubmission
    )
    if (!allowSubmission || deadlineHasPassed) {
      toast.error(sa.submissionsClosedOrExpired)
      return
    }

    const hasText = allowsTextSubmission && hasMeaningfulText(textContent)
    const hasNewFiles = allowsFileSubmission && selectedFiles.length > 0
    const hasExistingFiles = allowsFileSubmission && retainedCount > 0
    const originalText = allowsTextSubmission ? submissionText.trim() : ""
    const currentText = allowsTextSubmission ? textContent.trim() : ""
    const hasTextChanged = currentText !== originalText
    const keptIndexSet = new Set(keptExistingIndices)
    const hasRemovedExistingFiles = allowsFileSubmission
      && existingSubmissionFiles.some((_, index) => !keptIndexSet.has(index))
    const hasFileChanges = hasNewFiles || hasRemovedExistingFiles

    if (!submission && !hasText && !hasNewFiles) {
      toast.error(sa.contentOrFileRequired)
      return
    }

    if (submission && !hasTextChanged && !hasFileChanges) {
      toast.error(sa.changeBeforeResubmit)
      return
    }

    if (!hasText && !hasNewFiles && !hasExistingFiles) {
      toast.error(sa.submissionCannotBeEmpty)
      return
    }

    if (
      allowsFileSubmission
      && maxFiles !== null
      && retainedCount + selectedFiles.length > maxFiles
    ) {
      toast.error(interpolate(sa.maxFilesAllowed, { maxFiles }))
      return
    }

    const formData = new FormData()
    if (allowsTextSubmission) {
      formData.append("ContentText", currentText)
    }

    if (allowsFileSubmission) {
      selectedFiles.forEach((file) => {
        formData.append("Files", file)
      })

      if (keptExistingIndices.length > 0) {
        keptExistingIndices.forEach((index) => {
          formData.append("KeepExistingFileIndices", String(index))
        })
      } else if (existingSubmissionFiles.length > 0) {
        // The server binds `KeepExistingFileIndices` as a repeated form field
        // and cannot represent an explicitly empty list. `-1` is ignored by
        // the server, so it is the "keep no existing files" sentinel.
        formData.append("KeepExistingFileIndices", "-1")
      }
    }

    submitInFlightRef.current = true
    try {
      const savedSubmission = await submitAssignment({
        classId,
        assignmentId,
        formData
      }).unwrap()

      if (!componentActiveRef.current) return

      // Keep the files returned by the API (they are the server-side truth)
      // instead of waiting for the invalidated submission query to refetch.
      const savedPayload = unwrapResponse(savedSubmission)
      if (isRecord(savedPayload)) {
        const savedFiles = getValidAttachmentList(savedPayload.files)
        if (Array.isArray(savedFiles)) {
          setKeptExistingIndices(savedFiles.map((_, index) => index))
        }
      }

      toast.success(sa.submitSuccess)
      setSelectedFiles([])
      setLastSubmittedText(currentText)
      setTextDraft(currentText)
    } catch (err) {
      if (!componentActiveRef.current) return

      toast.error(getSafeSubmissionErrorMessage(
        err,
        language,
        sa.submitError
      ))
    } finally {
      submitInFlightRef.current = false
    }
  }

  if (isAssignmentLoading || isSubmissionLoading) {
    return (
      <div
        role="status"
        aria-label={sa.loadingAssignment}
        className="flex justify-center items-center min-h-[400px]"
      >
        <LoadingSpinner />
      </div>
    )
  }

  const relevantSubmissionError = isNotFoundError(submissionError)
    ? null
    : submissionError

  if (
    !classId
    || !assignmentId
    || assignmentError
    || relevantSubmissionError
    || hasMalformedAssignment
    || hasMalformedSubmission
    || hasInvalidDueDate
    || hasInvalidTeacherAttachments
    || hasInvalidSubmissionConfiguration
    || isDraftAssignment
  ) {
    const requestError = assignmentError || relevantSubmissionError
    return (
      <div
        role="alert"
        className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-300 p-4 rounded-xl text-sm font-semibold flex flex-col items-start gap-3"
      >
        <span>
          {requestError
            ? getSafeSubmissionErrorMessage(
              requestError,
              language,
              sa.loadAssignmentError
            )
            : isDraftAssignment
              ? sa.assignmentNotPublished
              : sa.invalidAssignmentSubmissionData}
        </span>
        {classId && assignmentId && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                refetchAssignment()
                if (!isNotFoundError(submissionError)) {
                  refetchSubmission()
                }
              }}
              className="rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-[#1A1A1A] px-3 py-1.5 text-xs font-extrabold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
            >
              {sa.retry}
            </button>
            {typeof onBack === "function" && (
              <button
                type="button"
                onClick={onBack}
                className="rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-[#1A1A1A] px-3 py-1.5 text-xs font-extrabold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
              >
                {sa.goBack}
              </button>
            )}
          </div>
        )}
      </div>
    )
  }

  const getStatusBadge = () => {
    if (!submission) {
      return (
        <span className="bg-red-50 dark:bg-red-950/40 text-red-655 dark:text-red-300 text-[10px] font-extrabold px-2.5 py-1 rounded border border-red-100 dark:border-red-900/40 uppercase tracking-wide">
          {cd.statusNotSubmitted}
        </span>
      )
    }

    const status = submissionStatus
    let displayStatus = status
    if (status === "graded") {
      displayStatus = isSubmissionLate ? "late" : "submitted"
    }

    if (displayStatus === "returned") {
      return (
        <span className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-650 dark:text-emerald-300 text-[10px] font-extrabold px-2.5 py-1 rounded border border-emerald-100 dark:border-emerald-900/40 uppercase tracking-wide">
          {cg.filterReturned}
        </span>
      )
    }
    if (displayStatus === "late") {
      return (
        <span className="bg-red-50 dark:bg-red-950/40 text-red-650 dark:text-red-300 text-[10px] font-extrabold px-2.5 py-1 rounded border border-red-100 dark:border-red-900/40 uppercase tracking-wide">
          {cg.filterLate}
        </span>
      )
    }
    return (
      <span className="bg-orange-50 dark:bg-orange-950/40 text-orange-655 dark:text-orange-300 text-[10px] font-extrabold px-2.5 py-1 rounded border border-orange-100 dark:border-orange-900/40 uppercase tracking-wide">
        {cd.statusNeedsGrading}
      </span>
    )
  }

  // File rendering function
  const renderFileRow = (file, index, isPending = false, isExisting = false) => {
    const { name: rawName, url, size } = getFileMeta(file, sa.unnamedFile)
    const name = typeof rawName === "string" && rawName.trim()
      ? rawName
      : sa.unnamedFile
    const safeUrl = getSafeFileUrl(url)
    const isKept = !isExisting || keptExistingIndices.includes(index)
    const canManageExisting = isExisting
      && allowsFileSubmission
      && allowSubmission
    const restoreLabel = sa.restoreFile || "Hoàn tác"

    return (
      <div
        key={`${safeUrl || name}-${index}`}
        className={`flex items-center justify-between p-3 bg-gray-50 dark:bg-[#222222] border border-border dark:border-[#3F3F3F] rounded-xl hover:bg-gray-100/50 dark:hover:bg-[#2A2A2A] transition-colors ${isKept ? "" : "opacity-60"}`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <FileText size={18} className={getFileIconColorClass(name)} />
          <div className="flex flex-col min-w-0">
            <span className={`text-xs font-bold text-gray-800 dark:text-gray-100 truncate max-w-[200px] md:max-w-xs ${isKept ? "" : "line-through"}`}>{name}</span>
            <span className="text-[10px] text-gray-400 dark:text-gray-400 font-semibold">{formatSubmissionFileSize(size)}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {safeUrl && (
            <button
              type="button"
              onClick={() => {
                openAuthenticatedMediaInNewTab(url, name).catch((error) => {
                  console.error("Failed to open submission file", error)
                })
              }}
              aria-label={interpolate(sa.viewFileNamed, { fileName: name })}
              className="p-1.5 text-gray-400 hover:text-[#990011] dark:hover:text-[#FF6B6B] hover:bg-[#990011]/5 dark:hover:bg-[#FF6B6B]/10 rounded-lg transition-colors cursor-pointer"
              title={sa.viewFile}
            >
              <Eye size={14} />
            </button>
          )}
          {canManageExisting && (
            isKept ? (
              <button
                type="button"
                onClick={() => removeExistingFile(index)}
                disabled={isSubmitting}
                aria-label={interpolate(sa.removeFileNamed, { fileName: name })}
                className="p-1.5 text-gray-400 hover:text-red-655 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                title={sa.removeFile}
              >
                <Trash2 size={14} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => restoreExistingFile(index)}
                disabled={isSubmitting}
                aria-label={`${restoreLabel}: ${name}`}
                className="p-1.5 text-gray-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                title={restoreLabel}
              >
                <RotateCcw size={14} />
              </button>
            )
          )}
          {isPending && (
            <button
              type="button"
              onClick={() => removePendingFile(index)}
              disabled={isSubmitting}
              aria-label={interpolate(sa.removeFileNamed, { fileName: name })}
              className="p-1.5 text-gray-400 hover:text-red-655 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              title={sa.removeFile}
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 pb-24 sm:pb-28 text-[#2e2e2e] dark:text-gray-200">

      {/* Header Title & Navigation back */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border dark:border-[#3F3F3F] pb-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label={sa.goBack}
            className="p-2.5 border border-border dark:border-[#3F3F3F] hover:bg-gray-50 dark:hover:bg-[#2A2A2A] text-gray-500 dark:text-gray-400 rounded-xl transition-all cursor-pointer shadow-sm"
            title={sa.goBack}
          >
            <ChevronLeft size={16} />
          </button>
          <div>
            <h1 className="text-2xl font-black text-gray-950 dark:text-white tracking-tight leading-tight">
              {typeof assignment.name === "string" && assignment.name.trim()
                ? assignment.name
                : sa.untitledAssignment}
            </h1>
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              {getStatusBadge()}

              {!isPublishedAssignment ? (
                <span className="bg-gray-150 dark:bg-[#2A2A2A] text-gray-500 dark:text-gray-400 text-[10px] font-extrabold px-2.5 py-1 rounded uppercase tracking-wide flex items-center gap-1">
                  <Lock size={10} />
                  {isClosed
                    ? cg.badgeClosed
                    : cg.badgeDraft}
                </span>
              ) : (
                <span className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 text-[10px] font-extrabold px-2.5 py-1 rounded border border-emerald-100 dark:border-emerald-900/40 uppercase tracking-wide flex items-center gap-1">
                  <Unlock size={10} />
                  {sa.badgeOpen}
                </span>
              )}

              {dueDateMs !== null && (isExpired ? (
                <span className="bg-red-50 dark:bg-red-950/40 border border-red-100 dark:border-red-900/40 text-red-655 dark:text-red-300 text-[10px] font-extrabold px-2.5 py-1 rounded uppercase tracking-wide">
                  {cg.badgeExpired}
                </span>
              ) : (
                <span className="bg-orange-50 dark:bg-orange-950/40 border border-orange-100 dark:border-orange-900/40 text-orange-600 dark:text-orange-300 text-[10px] font-extrabold px-2.5 py-1 rounded uppercase tracking-wide">
                  {cg.badgeUpcoming}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Due Date Indicator */}
        {assignment.dueDate && (
          <div className="flex items-center gap-2 text-xs text-gray-400 dark:text-gray-400 bg-gray-50 dark:bg-[#222222] border border-border dark:border-[#3F3F3F] rounded-xl px-4 py-2.5 w-fit">
            <Calendar size={14} className="text-gray-400" />
            <span className="font-semibold">
              {sa.deadlineLabel}{" "}
              <strong className="text-gray-700 dark:text-gray-200 font-extrabold">
                {formatDateTime(assignment.dueDate)}
              </strong>
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (65%) */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          {/* Instructions and Details */}
          <div className="bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] rounded-3xl p-6 shadow-sm flex flex-col gap-4">
            <div className="flex items-center gap-2 border-b border-border dark:border-[#3F3F3F] pb-3">
              <span className="w-1.5 h-4 bg-[#990011] dark:bg-[#b20a1c] rounded-full" />
              <h3 className="text-sm font-extrabold text-gray-800 dark:text-white uppercase tracking-wider">
                {ca.descriptionLabel}
              </h3>
            </div>

            <RenderHTML
              html={assignmentDescription}
              className="text-xs font-semibold text-gray-700 dark:text-gray-200 min-h-[80px]"
              fallback={
                <span className="italic text-gray-400 font-medium text-xs">
                  {sa.noDetailedDescription}
                </span>
              }
            />

            {/* Teacher attachments */}
            {parsedTeacherAttachments.length > 0 && (
              <div className="mt-4 border-t border-border dark:border-[#3F3F3F] pt-4">
                <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <Paperclip size={12} />
                  {ca.attachmentsLabel}
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 animate-fadeIn">
                  {parsedTeacherAttachments.map((file, idx) => renderFileRow(file, idx))}
                </div>
              </div>
            )}
          </div>

          {/* Submission Form panel */}
          {allowSubmission ? (
            <form
              onSubmit={handleSubmit}
              aria-busy={isSubmitting}
              className="bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] rounded-3xl p-6 shadow-sm flex flex-col gap-5"
            >
              <div className="flex items-center gap-2 border-b border-gray-50 dark:border-[#333333] pb-3">
                <span className="w-1.5 h-4 bg-[#990011] dark:bg-[#b20a1c] rounded-full" />
                <h3 className="text-sm font-extrabold text-[#990011] dark:text-[#FF6B6B] uppercase tracking-wider">
                  {submission ? sa.resubmitHeading : sa.submitHeading}
                </h3>
              </div>

              {/* Text submission input */}
              {allowsTextSubmission && (
                <div className="flex flex-col gap-2.5">
                  <label
                    htmlFor="assignment-text-submission"
                    className="text-[10px] font-black text-gray-400 uppercase tracking-wider flex justify-between"
                  >
                    <span>{ca.directInput}</span>
                  </label>
                  <div className="assignment-editor overflow-hidden transition-all">
                    <Editor
                      key={`tinymce-${submission?.id ?? "new"}-${resolvedTheme}`}
                      id="assignment-text-submission"
                      tinymceScriptSrc="/tinymce/tinymce.min.js"
                      initialValue={textContent}
                      disabled={isSubmitting}
                      onEditorChange={(newVal) => setTextDraft(newVal)}
                      init={{
                        height: 250,
                        menubar: false,
                        statusbar: false,
                        plugins: ["autolink", "lists", "link", "charmap", "emoticons"],
                        toolbar:
                          "bold italic underline strikethrough | emoticons link | bullist numlist",
                        placeholder: sa.textSubmissionPlaceholder,
                        ...getTinyMceThemeInit(isDark),
                      }}
                    />
                  </div>
                </div>
              )}

              {/* File submission drag-and-drop */}
              {allowsFileSubmission && (
                <div className="flex flex-col gap-2.5">
                  <label className="text-[10px] font-black text-gray-400 tracking-wider uppercase leading-none">
                    {ca.uploadFile}
                  </label>
                  <div className="text-[10px] text-gray-400 font-semibold leading-normal">
                    {interpolate(sa.supportedFilesSummary, {
                      formats: allowedFileTypes.join(", ") || sa.anyFileFormat,
                      maxFiles,
                    })}
                  </div>

                  <div
                    onDragEnter={handleDrag}
                    onDragOver={handleDrag}
                    onDragLeave={handleDrag}
                    onDrop={handleDrop}
                    onClick={() => {
                      if (!isSubmitting) fileInputRef.current?.click()
                    }}
                    onKeyDown={(event) => {
                      if (
                        !isSubmitting
                        && (event.key === "Enter" || event.key === " ")
                      ) {
                        event.preventDefault()
                        fileInputRef.current?.click()
                      }
                    }}
                    role="button"
                    tabIndex={isSubmitting ? -1 : 0}
                    aria-disabled={isSubmitting}
                    aria-label={ca.dropzoneMainText}
                    className={`border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center text-center transition-all ${isSubmitting
                      ? "cursor-not-allowed opacity-60"
                      : "cursor-pointer"
                      } ${dragActive
                        ? "border-[#990011] dark:border-[#FF6B6B] bg-[#990011]/5 dark:bg-[#FF6B6B]/10"
                        : "border-gray-200 dark:border-[#3F3F3F] hover:border-gray-400 dark:hover:border-gray-500 hover:bg-gray-50/50 dark:hover:bg-[#222222]"
                      }`}
                  >
                    <Upload size={24} className="text-gray-400 mb-2" />
                    <span className="text-xs font-bold text-gray-700 dark:text-gray-200 leading-snug">
                      {ca.dropzoneMainText}
                    </span>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    disabled={isSubmitting}
                    multiple={maxFiles > 1}
                    accept={allowedFileTypes.length > 0
                      ? allowedFileTypes.join(",")
                      : DEFAULT_ASSIGNMENT_ALLOWED_EXTENSIONS.map((ext) => `.${ext}`).join(",")}
                    onChange={handleFileSelect}
                    className="hidden"
                  />

                  {/* List of pending files */}
                  {selectedFiles.length > 0 && (
                    <div className="flex flex-col gap-2 mt-2">
                      <span className="text-[9px] font-black text-gray-400 uppercase tracking-wider leading-none mb-1">
                        {sa.filesPendingUpload}
                      </span>
                      {selectedFiles.map((file, idx) => renderFileRow(file, idx, true))}
                    </div>
                  )}
                </div>
              )}

              {/* Submit button */}
              <button
                type="submit"
                disabled={isSubmitting}
                aria-busy={isSubmitting}
                className="w-full py-3 bg-[#990011] hover:bg-[#80000e] dark:bg-[#b20a1c] dark:hover:bg-[#c9182b] text-white font-extrabold text-xs rounded-xl text-center transition-all shadow-sm uppercase tracking-wider flex items-center justify-center gap-2 active:scale-99 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"
                    />
                    <span className="sr-only">
                      {sa.submittingAssignment}
                    </span>
                  </>
                ) : (
                  <>
                    <Upload size={14} />
                    <span>
                      {submission ? sa.resubmitButton : sa.submitButton}
                    </span>
                  </>
                )}
              </button>
            </form>
          ) : (
            <div className="bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] rounded-3xl p-6 shadow-sm flex flex-col gap-4 border-t-4 border-t-red-500 animate-fadeIn">
              <h3 className="text-xs font-black text-red-500 dark:text-red-400 uppercase tracking-wider flex items-center gap-1.5 leading-none">
                <AlertTriangle size={14} />
                {sa.submissionsClosedHeading}
              </h3>
              <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 leading-relaxed">
                {!hasSubmissionChannel
                  ? sa.readOnlyDescription ||
                    "Bài tập này chỉ cho phép xem đề bài và tệp đính kèm."
                  : isClosed
                    ? sa.submissionsLockedDescription
                    : !isPublishedAssignment
                      ? sa.assignmentUnavailableDescription
                      : sa.deadlinePassedDescription}
              </p>
            </div>
          )}
        </div>

        {/* Right Column (35%) */}
        <div className="flex flex-col gap-6">
          {/* Grade and feedback panel (if released/returned) */}
          {submission && submissionStatus === "returned" && (
            <div className="bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] rounded-3xl p-6 shadow-sm flex flex-col gap-5 border-t-4 border-t-emerald-500 animate-fadeIn">
              <h3 className="text-xs font-black text-gray-400 tracking-wider uppercase leading-none">
                {sa.gradingDetails}
              </h3>

              {(() => {
                const displayGrade =
                  submission.grade !== null
                  && submission.grade !== undefined
                  && submission.grade !== ""
                  && Number.isFinite(Number(submission.grade))
                    ? Number(submission.grade)
                    : "—"

                return (
                  <div className="flex items-center gap-4 bg-emerald-50/40 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/50 rounded-2xl p-4 shadow-sm">
                    <div className="text-3xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
                      {displayGrade}
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[10px] font-bold text-gray-400 leading-none">
                        {interpolate(sa.outOfScore, {
                          score: displayGrade,
                          maxScore: displayMaxScore ?? "—",
                        })}
                      </span>
                      <span className="text-[9px] bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-extrabold px-2 py-0.5 rounded uppercase tracking-wider mt-2 inline-block w-fit">
                        {cg.filterReturned}
                      </span>
                    </div>
                  </div>
                )
              })()}

              {/* Feedback comment */}
              <div className="flex flex-col gap-2.5">
                <span className="text-[10px] font-black text-gray-400 uppercase tracking-wider leading-none">
                  {cg.generalFeedback}
                </span>
                {submissionComment ? (
                  <p className="bg-gray-50 dark:bg-[#222222] border border-border dark:border-[#3F3F3F] rounded-2xl p-4 text-xs font-semibold text-gray-750 dark:text-gray-200 leading-relaxed whitespace-pre-line">
                    {submissionComment}
                  </p>
                ) : (
                  <p className="italic text-gray-400 text-xs font-medium pl-1">
                    {sa.noFeedback}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Submission Details View / Empty State */}
          <div className="bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] rounded-3xl p-6 shadow-sm flex flex-col gap-4 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-border dark:border-[#3F3F3F] pb-3">
              <div className="flex items-center gap-2">
                <span className={`w-1.5 h-4 rounded-full ${submission ? "bg-emerald-500" : "bg-gray-300 dark:bg-gray-600"}`} />
                <h3 className="text-sm font-extrabold text-gray-800 dark:text-white uppercase tracking-wider">
                  {cg.mySubmission}
                </h3>
              </div>
              {submission ? (
                <span className="text-[10px] text-gray-400 font-semibold">
                  {cg.submittedAtLabel}
                  <strong className="text-gray-600 dark:text-gray-300 font-extrabold">
                    {submission.submittedAt
                      ? formatDateTime(submission.submittedAt)
                      : "—"}
                  </strong>
                </span>
              ) : (
                <span className="text-[9px] bg-gray-100 dark:bg-[#2A2A2A] text-gray-500 dark:text-gray-400 font-extrabold px-2 py-0.5 rounded uppercase tracking-wider">
                  {cg.filterNotSubmitted}
                </span>
              )}
            </div>

            {submission ? (
              <div className="flex flex-col gap-3">
                {/* Submission text response */}
                {allowsTextSubmission && (
                  <div className="mt-2">
                    <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-wider mb-2.5">
                      {cg.textResponseHeader}
                    </h4>
                    <RenderHTML
                      html={displayedSubmissionText}
                      className="bg-gray-50 dark:bg-[#222222] border border-border dark:border-[#3F3F3F] rounded-2xl p-4 text-xs font-semibold text-gray-750 dark:text-gray-200"
                      fallback={
                        <span className="italic text-gray-400 text-xs font-medium">
                          {cg.noTextResponse}
                        </span>
                      }
                    />
                  </div>
                )}

                {/* Submission files */}
                {allowsFileSubmission && existingSubmissionFiles.length > 0 && (
                  <div className="border-t border-gray-50 dark:border-[#333333]">
                    <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                      <Paperclip size={12} />
                      {cg.submittedFilesHeader}
                    </h4>
                    <div className="grid grid-cols-1 gap-3">
                      {existingSubmissionFiles.map((file, idx) => renderFileRow(file, idx, false, true))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-6 flex flex-col items-center justify-center text-center gap-2.5 bg-gray-50/50 dark:bg-[#222222]/50 rounded-2xl border border-dashed border-border dark:border-[#3F3F3F] p-4">
                <div className="w-10 h-10 rounded-2xl bg-gray-100 dark:bg-[#2A2A2A] text-gray-400 flex items-center justify-center">
                  <FileText size={20} />
                </div>
                <div className="flex flex-col gap-1 max-w-[260px]">
                  <span className="text-xs font-extrabold text-gray-700 dark:text-gray-200">
                    {cg.noSubmissionYetTitle}
                  </span>
                  <p className="text-[11px] font-medium text-gray-400 leading-relaxed">
                    {!allowSubmission
                      ? (!hasSubmissionChannel
                        ? sa.readOnlyDescription ||
                          "Bài tập này chỉ cho phép xem đề bài và tệp đính kèm."
                        : isClosed
                          ? sa.submissionsLockedDescription
                          : !isPublishedAssignment
                            ? sa.assignmentUnavailableDescription
                            : sa.deadlinePassedDescription)
                      : cg.noSubmissionYetMsg}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

const StudentAssignmentDetailView = (props) => {
  const assignmentId = props.assignmentId ?? props.assignment?.id ?? ""
  const viewKey = `${props.classId ?? ""}-${assignmentId}`

  return <StudentAssignmentDetailContent key={viewKey} {...props} />
}

export default StudentAssignmentDetailView
