import React, { useState, useRef } from 'react'
import { useParams } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { ArrowLeft, Clock, FileText, Upload, X, Check, RefreshCcw, Lock } from 'lucide-react'
import { PillButton } from '@/shared/components/ui/buttons'
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  useGetStudentCurriculumByClassQuery,
  useGetStudentAssignmentByIdQuery,
  useSubmitAssignmentMutation,
} from "@/store/api/coursesApi"
import { useTimezone } from "@/shared/hooks/useTimezone"
import FluentCard from '@/shared/components/ui/FluentCard'
import HorizontalCard from '@/shared/components/ui/HorizontalCard'
import { LoadingSpinner } from '@/shared/components/ui/indicators'
import AssignmentStatusBadge from './AssignmentStatusBadge'
import { sanitizeHtml } from '@/shared/utils/sanitizeHtml'
import { getSafeMediaUrl } from '@/shared/utils/imageUtils'
import {
  downloadAuthenticatedFile,
  isProtectedMediaUrl,
  openAuthenticatedMediaInNewTab,
} from '@/shared/utils/authenticatedMedia'
import {
  DEFAULT_ASSIGNMENT_ALLOWED_EXTENSIONS,
  validateUploadFile,
} from '@/shared/utils/fileValidation'

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024;

const normalizeFileTypeToken = (type) => {
  const token = String(type ?? "").trim().toLowerCase()
  if (!token) return null
  if (token === "*" || token === "*/*") return "*"
  if (/^[a-z0-9.+-]+\/\*$/.test(token)) return token
  if (/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(token)) return token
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

const AssignmentDetailView = ({ itemData, onBack, sectionData }) => {
  // Hooks & Basic Variables
  const { classId: routeClassId, id: routeId } = useParams()
  const classId = routeClassId || routeId
  const { t } = useLanguage()
  const sa = t.courses?.grading?.studentAssignment || {}
  const { formatDateTime } = useTimezone()
  const [now] = useState(() => Date.now())

  const [selectedFiles, setSelectedFiles] = useState([])
  const fileInputRef = useRef(null)
  const [isResubmitting, setIsResubmitting] = useState(false)
  const [submittedSubmission, setSubmittedSubmission] = useState(null)

  // API Queries
  const targetAssignmentId = itemData?.itemId
  const [submitAssignment, { isLoading: isSubmitting }] = useSubmitAssignmentMutation()
  // The curriculum list carries a compact SectionAssignmentDto. Fetch the
  // full assignment detail when the compact item lacks the prompt/attachments
  // so the student can always read the complete brief.
  const compactAssignment = itemData?.assignment || itemData
  const lacksFullDetail =
    !compactAssignment?.description ||
    !Array.isArray(compactAssignment?.attachments)
  const { currentData: assignmentDetailResponse } = useGetStudentAssignmentByIdQuery(
    { classId, assignmentId: targetAssignmentId },
    { skip: !classId || !targetAssignmentId || !lacksFullDetail },
  )
  // The lecture-hall list caches the student curriculum under the "Curriculum"
  // tag, which the submit mutation does not invalidate. Subscribing here lets
  // us refetch it after a successful (late) submission so the "Nộp muộn" badge
  // is current when the student returns to the list.
  const { refetch: refetchStudentCurriculum } = useGetStudentCurriculumByClassQuery(
    classId,
    { skip: !classId },
  )

  if (!itemData) {
    return (
      <div className="p-6 w-full animate-fade-in">
        <PillButton
          startIcon={<ArrowLeft size={16} />}
          onClick={onBack}
          className="w-fit mb-6"
          variant="secondary-no-outline"
        >
          {t.courses?.lectureHall?.postDetail?.back || "Quay lại"}
        </PillButton>
        <div className="text-center py-12 text-sm text-[#EF4444] dark:text-red-400 border border-dashed border-[#FCA5A5] dark:border-red-900/40 rounded-xl bg-[#FEF2F2] dark:bg-red-950/30">
          {sa.assignmentNotFound || "Bài nộp không tồn tại"}
        </div>
      </div>
    )
  }

  // Derived States & Dictionaries
  const baseAssignment = itemData?.assignment || itemData
  const detailAssignment = (
    assignmentDetailResponse
    && typeof assignmentDetailResponse === "object"
    && !Array.isArray(assignmentDetailResponse)
  )
    ? (assignmentDetailResponse.data ?? assignmentDetailResponse)
    : null
  const assignmentData = (
    detailAssignment && typeof detailAssignment === "object" && !Array.isArray(detailAssignment)
  )
    ? { ...baseAssignment, ...detailAssignment }
    : baseAssignment
  const apiAssignment = assignmentData
  // Prefer the just-submitted DTO so the submitted/late state is visible
  // immediately (the itemData prop is a snapshot taken when the detail opened).
  const apiSubmission = submittedSubmission || assignmentData?.studentSubmission

  const dict = t.courses?.lectureHall?.curriculum || {}

  const title = apiAssignment?.name || dict.assignment || "Bài nộp"
  const description = apiAssignment?.description || ""
  const deadline = apiAssignment?.dueDate
  const formattedDeadline = deadline ? formatDateTime(deadline) : null
  const isAllowLate = apiAssignment?.allowLateSubmission ?? true
  const rawMaxFiles = Number(apiAssignment?.maxFiles)
  const maxFiles = Number.isFinite(rawMaxFiles)
    ? (rawMaxFiles === 0 ? 5 : Math.min(Math.max(1, Math.trunc(rawMaxFiles)), 20))
    : 1
  const allowedFileTypes = getAllowedFileTypes(apiAssignment?.allowedFileTypes)
  const allowTextSubmission = apiAssignment?.allowTextSubmission === true
  const allowFileSubmission = apiAssignment?.allowFileSubmission !== false

  const dueDateMs = deadline ? new Date(deadline).getTime() : null
  const isExpired = dueDateMs !== null && dueDateMs < now
  const allowSubmission = !isExpired || isAllowLate

  // Attachments Processing
  const attachments = apiAssignment?.attachments || []

  // Submission Details Processing
  let parsedFiles = []
  if (typeof apiSubmission?.files === 'string') {
    try {
      parsedFiles = JSON.parse(apiSubmission.files)
    } catch (e) {
      console.error("Failed to parse submission files:", e)
    }
  } else if (Array.isArray(apiSubmission?.files)) {
    parsedFiles = apiSubmission.files
  }

  const submissionFileUrl = parsedFiles?.[0]?.FileUrl || ""
  // H5: submission files may be relative protected API paths; resolve first.
  // Dangerous schemes are rejected before `getImageUrl` normalization.
  const safeSubmissionFileUrl = getSafeMediaUrl(submissionFileUrl)
  const submissionFileName = parsedFiles?.[0]?.FileName || "Bai_lam.docx"
  const submittedAt = apiSubmission?.submittedAt
  const grade = apiSubmission?.grade ?? apiSubmission?.score ?? null
  const maxScore =
    apiAssignment?.maxScore ?? apiSubmission?.maxScore ?? 100
  const feedback =
    apiSubmission?.comment ?? apiSubmission?.teacherComment ?? null

  const rawStatus = apiSubmission?.status || "pending"
  const normalizedStatus = typeof rawStatus === 'string' ? rawStatus.toLowerCase() : "pending"
  const isDone = ["completed", "submitted", "graded", "late", "returned"].includes(normalizedStatus)
  const showGrading = ["graded", "returned"].includes(normalizedStatus)

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      const newFiles = Array.from(e.target.files);
      const totalFiles = selectedFiles.length + newFiles.length;
      if (totalFiles > maxFiles) {
        toast.error((sa.maxFilesAllowed || "Bạn chỉ được nộp tối đa {{maxFiles}} tệp").replace("{{maxFiles}}", maxFiles));
        return;
      }

      for (const file of newFiles) {
        if (!file || typeof file.name !== "string") continue;
        const allowedList =
          allowedFileTypes.length > 0
            ? allowedFileTypes
            : DEFAULT_ASSIGNMENT_ALLOWED_EXTENSIONS.map((ext) => `.${ext}`)
        const check = validateUploadFile(file, {
          maxBytes: MAX_FILE_SIZE_BYTES,
        })
        if (!check.valid || !isFileTypeAllowed(file, allowedList)) {
          if (check.reason === "size") {
            toast.error((sa.fileExceedsLimit || "Tệp {{fileName}} vượt quá giới hạn 50MB").replace("{{fileName}}", file.name));
          } else {
            const extension = getFileExtension(file.name);
            const msg = sa.fileFormatNotAllowed
              ? sa.fileFormatNotAllowed.replace("{{formats}}", allowedList.join(", ")).replace("{{extension}}", extension)
              : `Định dạng tệp ${extension} không được cho phép (${allowedList.join(", ")})`;
            toast.error(msg);
          }
          return;
        }
      }

      setSelectedFiles((prev) => [...prev, ...newFiles]);
    }
  }

  const handleRemoveFile = (indexToRemove) => {
    setSelectedFiles((prev) => prev.filter((_, idx) => idx !== indexToRemove));
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  const handleSubmit = async () => {
    const targetAssignmentId = assignmentData?.id || itemData?.id;
    if (!classId || !targetAssignmentId) {
      toast.error(sa.submissionsClosedOrExpired || "Không tìm thấy thông tin lớp học hoặc bài tập");
      return;
    }

    if (!allowSubmission) {
      toast.error(sa.submissionsClosedOrExpired || "Đã quá hạn nộp bài");
      return;
    }

    if (selectedFiles.length === 0) {
      toast.error(sa.contentOrFileRequired || "Vui lòng chọn tệp để nộp");
      return;
    }

    for (const file of selectedFiles) {
      const extension = getFileExtension(file.name)
      const allowedList =
        allowedFileTypes.length > 0
          ? allowedFileTypes
          : DEFAULT_ASSIGNMENT_ALLOWED_EXTENSIONS.map((ext) => `.${ext}`)
      if (!isFileTypeAllowed(file, allowedList)) {
        const msg = sa.fileFormatNotAllowed 
          ? sa.fileFormatNotAllowed.replace("{{formats}}", allowedList.join(", ")).replace("{{extension}}", extension) 
          : "Định dạng tệp không hợp lệ";
        toast.error(msg);
        return;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        toast.error((sa.fileExceedsLimit || "Tệp {{fileName}} vượt quá giới hạn 50MB").replace("{{fileName}}", file.name));
        return;
      }
    }

    const formData = new FormData();
    selectedFiles.forEach((file) => {
      formData.append("Files", file);
    });

    try {
      const savedSubmission = await submitAssignment({
        classId,
        assignmentId: targetAssignmentId,
        formData
      }).unwrap();

      const submissionPayload = savedSubmission?.data ?? savedSubmission
      if (submissionPayload && typeof submissionPayload === "object") {
        setSubmittedSubmission(submissionPayload)
      } else {
        // No DTO in the response: fall back to synthesising the late/submitted
        // state locally so the badge is not stale.
        setSubmittedSubmission({
          status: isExpired ? "Late" : "Submitted",
          submittedAt: new Date().toISOString(),
        })
      }
      refetchStudentCurriculum()

      toast.success(sa.submitSuccess || "Nộp bài thành công!");
      setSelectedFiles([]);
      setIsResubmitting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err) {
      console.error(err);
      toast.error(sa.submitError || "Nộp bài thất bại, vui lòng thử lại sau.");
    }
  }

  const handleDownloadAttachment = (url, name) => {
    const safeUrl = getSafeMediaUrl(url);
    if (!safeUrl) return;
    if (isProtectedMediaUrl(safeUrl)) {
      downloadAuthenticatedFile(safeUrl, name || "download").catch((err) =>
        console.error("Failed to download attachment", err),
      );
      return;
    }
    const link = document.createElement("a");
    link.href = safeUrl;
    link.download = name || "download";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <div className="w-full animate-fade-in">

      <PillButton
        startIcon={<ArrowLeft size={16} />}
        onClick={onBack}
        className='w-fit'
        variant='secondary-no-outline'
      >
        {t.courses?.lectureHall?.title}
      </PillButton>

      <div className='space-y-6'>
        {/* Assignment Info Card */}
        <FluentCard className="p-4 sm:p-6 bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F]">
          <div className="flex items-center gap-3 mb-3 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-semibold text-[#1A1A1A] dark:text-white">{title}</h1>
            <AssignmentStatusBadge
              classId={classId}
              assignmentId={targetAssignmentId}
              assignment={{ dueDate: deadline, ...assignmentData }}
              submission={apiSubmission}
              isCompleted={itemData?.isCompleted}
            />
          </div>

          <div className="flex flex-col items-start gap-2 text-sm text-[#7B7979] dark:text-gray-400 mb-6 flex-wrap">
            <span className='font-semibold'>{dict.belongsTo || "Thuộc"}: {sectionData?.name || dict.generalSection || "Mục chung"}</span>
            {formattedDeadline && (
              <div className="flex items-center gap-1">
                <Clock size={14} />
                <span>{dict.dueDateMeta ? dict.dueDateMeta.replace("{{date}}", formattedDeadline) : `Hạn nộp ${formattedDeadline}`}</span>
              </div>
            )}
          </div>

          {description && (
            <div
              className="text-[#5B403C] dark:text-gray-300 text-sm mb-6 whitespace-pre-wrap assignment-description-html"
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(description) }}
            />
          )}

          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {attachments.map((att, idx) => (
                <div
                  key={idx}
                  onClick={() => handleDownloadAttachment(att.fileUrl || att.url, att.title || att.fileName)}
                  className="flex items-center gap-2 bg-[#FEF6E7] dark:bg-amber-950/30 border border-[#FDE1AB] dark:border-amber-900/40 rounded-lg px-3 py-2 cursor-pointer hover:bg-[#FDE1AB] dark:hover:bg-amber-900/60 transition-colors"
                >
                  <FileText size={16} className="text-[#F59E0B]" />
                  <span className="text-sm text-[#5B403C] dark:text-amber-200 truncate w-full">
                    {att.title || att.fileName || (dict.unnamedMaterial ? `${dict.unnamedMaterial} ${idx + 1}` : `Tài liệu ${idx + 1}`)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-xs font-semibold text-[#7B7979] dark:text-gray-400">
            <span>
              {dict.textSubmissionLabel || "Nộp văn bản"}:{" "}
              {allowTextSubmission ? dict.yes || "Có" : dict.no || "Không"}
            </span>
            <span>
              {dict.fileSubmissionLabel || "Nộp tệp"}:{" "}
              {allowFileSubmission ? dict.yes || "Có" : dict.no || "Không"}
            </span>
            {allowFileSubmission && (
              <span>
                {dict.maxFilesLabel || "Tối đa"}: {maxFiles}
              </span>
            )}
          </div>
        </FluentCard>

        {/* Submission Status & Grading */}
        {(isDone && !isResubmitting) ? (
          <>
            {!showGrading && (
              <FluentCard className="p-4 sm:p-6 mb-6 bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F]">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-xl bg-[#e7effb] dark:bg-blue-950/40 flex items-center justify-center shrink-0">
                      <Check size={24} className="text-[#1c6dd7] dark:text-blue-400" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-[#1A1A1A] dark:text-white">{sa.submittedHeading || "Đã nộp bài"}</h3>
                      <p className="text-sm text-[#7B7979] dark:text-gray-400 mt-0.5">
                        {t.courses?.grading?.submittedAtLabel || "Nộp lúc: "} {submittedAt ? formatDateTime(submittedAt) : (t.courses?.grading?.justNow || "Vừa xong")}
                      </p>
                      <a
                        href={safeSubmissionFileUrl || undefined}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(event) => {
                          if (
                            safeSubmissionFileUrl &&
                            isProtectedMediaUrl(safeSubmissionFileUrl)
                          ) {
                            event.preventDefault();
                            openAuthenticatedMediaInNewTab(safeSubmissionFileUrl);
                          }
                        }}
                        className="text-sm text-[#7B7979] dark:text-gray-400 mt-0.5 hover:underline"
                      >
                        {submissionFileName}
                      </a>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <PillButton
                      variant='outline'
                      borderColor={"#1A1C1C"}
                      textColor={"#1A1C1C"}
                      roundedClass='rounded-xl'
                      onClick={() => handleDownloadAttachment(submissionFileUrl, submissionFileName)}
                      startIcon={<FileText size={14} />}
                    >
                      {t.courses?.grading?.mySubmission || "Bài đã nộp"}
                    </PillButton>
                    <PillButton
                      onClick={() => setIsResubmitting(true)}
                      roundedClass='rounded-xl'
                      variant='outline'
                      startIcon={<RefreshCcw size={14} />}
                    >
                      {sa.resubmitButton || "Nộp lại"}
                    </PillButton>
                  </div>
                </div>
              </FluentCard>
            )}

            {showGrading && (
              <FluentCard className="p-4 sm:p-6 mb-6 bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F]">
                <h3 className="text-lg font-semibold text-[#1A1A1A] dark:text-white mb-4">{t.courses?.grading?.examResult || "Kết quả"}</h3>

                <div className="flex flex-col sm:flex-row gap-6 items-start sm:items-center">
                  <div className="bg-[#faf0f1] dark:bg-red-950/30 rounded-2xl p-4 min-w-[100px] flex flex-col items-center justify-center shrink-0 border border-transparent dark:border-red-900/40">
                    <span className="text-3xl font-bold text-[#c8402e] dark:text-[#FF6B6B]">{grade != null ? grade : "—"}</span>
                    {grade != null && (
                      <span className="text-sm font-medium text-[#c8402e]/50 dark:text-[#FF6B6B]/50"> / {maxScore}</span>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-[#7B7979] dark:text-gray-400 uppercase tracking-wider">{t.courses?.grading?.generalFeedback || "Nhận xét của giảng viên"}</span>
                    <p className="text-sm text-[#1A1C1C] dark:text-gray-200">
                      {feedback || sa.noFeedback || "Chưa có nhận xét."}
                    </p>
                  </div>
                </div>
              </FluentCard>
            )}
          </>
        ) : !allowSubmission ? (
          <FluentCard className="p-4 sm:p-6 mb-6 bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] border-t-4 border-t-red-500">
            <div className="flex items-start gap-4">
              <div className="h-12 w-12 rounded-xl bg-[#FEF2F2] dark:bg-red-950/40 flex items-center justify-center shrink-0">
                <Lock size={24} className="text-[#EF4444] dark:text-red-400" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-semibold text-[#1A1A1A] dark:text-white">
                  {sa.submissionsClosedHeading || "Đã đóng nhận bài"}
                </h2>
                <p className="text-sm text-[#7B7979] dark:text-gray-400">
                  {sa.submissionsClosedOrExpired || "Đã quá hạn nộp bài — Bài tập này không cho phép nộp muộn."}
                </p>
              </div>
            </div>
          </FluentCard>
        ) : !allowFileSubmission ? (
          <FluentCard className="p-4 sm:p-6 mb-6 bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] border-t-4 border-t-amber-500">
            <div className="flex items-start gap-4">
              <div className="h-12 w-12 rounded-xl bg-amber-50 dark:bg-amber-950/40 flex items-center justify-center shrink-0">
                <Lock size={24} className="text-amber-500 dark:text-amber-400" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-semibold text-[#1A1A1A] dark:text-white">
                  {sa.readOnlyHeading || "Chỉ xem nội dung"}
                </h2>
                <p className="text-sm text-[#7B7979] dark:text-gray-400">
                  {sa.readOnlyDescription ||
                    "Bài tập này chỉ cho phép xem đề bài và tệp đính kèm."}
                </p>
              </div>
            </div>
          </FluentCard>
        ) : (
          <FluentCard className="p-4 sm:p-6 mb-6 space-y-6 bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F]">
            <div className="flex items-center justify-between">
              <h2 className="text-lg sm:text-xl font-semibold text-[#1A1A1A] dark:text-white">
                {isResubmitting ? (sa.resubmitHeading || "Nộp lại bài") : (sa.submitHeading || "Nộp bài của bạn")}
              </h2>
              {isResubmitting && (
                <button
                  onClick={() => setIsResubmitting(false)}
                  className="text-sm text-[#4B5563] dark:text-gray-400 hover:text-[#1A1A1A] dark:hover:text-white transition-colors"
                >
                  {sa.cancel || t.courses?.grading?.studentQuiz?.cancel || "Hủy"}
                </button>
              )}
            </div>

            {selectedFiles.length > 0 && (
              <div className="space-y-3">
                {selectedFiles.map((file, idx) => (
                  <HorizontalCard
                    key={idx}
                    leftContent={<FileText size={24} className="text-[#DC2626] dark:text-red-400" />}
                    rightContent={
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveFile(idx);
                        }}
                        className="p-1.5 hover:bg-gray-100 dark:hover:bg-[#2A2A2A] rounded-md text-gray-500 dark:text-gray-400 transition-colors"
                      >
                        <X size={18} />
                      </button>
                    }
                    className="w-full !p-4 !min-h-0 bg-white dark:bg-[#222222] border border-border dark:border-[#3F3F3F]"
                  >
                    <div className="flex flex-col overflow-hidden">
                      <span className="text-sm font-medium text-[#1A1A1A] dark:text-white truncate">{file.name}</span>
                      <span className="text-xs text-[#7B7979] dark:text-gray-400">{(file.size / (1024 * 1024)).toFixed(2)} MB</span>
                    </div>
                  </HorizontalCard>
                ))}
              </div>
            )}

            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              accept={
                allowedFileTypes.length > 0
                  ? allowedFileTypes.join(",")
                  : DEFAULT_ASSIGNMENT_ALLOWED_EXTENSIONS.map((ext) => `.${ext}`).join(",")
              }
              multiple={maxFiles > 1}
              onChange={handleFileChange}
            />

            {selectedFiles.length < maxFiles && (
              <FluentCard
                className="h-[150px] flex flex-col items-center justify-center transition-colors bg-[#f5f5f5] dark:bg-[#222222] border border-dashed border-gray-300 dark:border-[#3F3F3F] cursor-pointer hover:bg-gray-100 dark:hover:bg-[#2A2A2A] mt-4"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={28} className="text-[#9CA3AF] dark:text-gray-400 mb-3" />
                <p className="text-sm text-[#9CA3AF] dark:text-gray-400 mb-1 text-center">
                  {sa.supportedFilesSummary
                    ? sa.supportedFilesSummary.replace("{{formats}}", allowedFileTypes.length > 0 ? allowedFileTypes.join(", ") : "doc, docx, pdf, zip").replace("{{maxFiles}}", maxFiles)
                    : `Hỗ trợ ${allowedFileTypes.length > 0 ? allowedFileTypes.join(", ") : "mọi định dạng"}, tối đa ${maxFiles} tệp`}
                </p>
                <p className="text-sm text-[#9CA3AF] text-center">{sa.maxSizePerFile || "Dung lượng tối đa 50MB mỗi tệp"}</p>
              </FluentCard>
            )}


            <div className="flex items-center justify-between w-full">
              <p className="text-base text-[#7B7979] dark:text-gray-400">
                {sa.allowLateSubmission || "Cho phép nộp muộn"}: {isAllowLate ? (dict.yes || "Có") : (dict.no || "Không")}
              </p>
              <PillButton
                onClick={handleSubmit}
                disabled={isSubmitting || selectedFiles.length === 0}
              >
                {isSubmitting ? (sa.submittingAssignment || "Đang nộp...") : (sa.submitButton || "Nộp bài")}
              </PillButton>
            </div>
          </FluentCard>
        )}
      </div>
    </div>
  )
}

export default AssignmentDetailView
