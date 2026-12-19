import React, { useRef, useEffect } from "react"
import { useParams, useNavigate, useSearchParams, useLocation } from "react-router-dom"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { toast } from "react-hot-toast"
import {
  useGetClassDetailQuery,
  useCreateAssignmentMutation,
  useGetAssignmentByIdQuery,
  useUpdateAssignmentMutation
} from "@/store/api/coursesApi"
import { formatFileSize } from "../utils/courseUtils"
import { toLocalDateString } from "../utils/dateUtils"
import {
  clampMaxFiles,
  getAssignmentErrorMessage,
  getAssignmentFormDefaults,
  getFileMeta,
  getSafeFileUrl,
} from "../utils/assignmentUtils"
import { LoadingSpinner } from "@/shared/components/ui/indicators"
import Breadcrumb from "@/shared/components/ui/navigation/Breadcrumb"
import { DatePicker } from "@/shared/components/ui/inputs"
import Dropdown from "@/shared/components/ui/Dropdown"
import { Editor } from "@tinymce/tinymce-react"
import { useTheme } from "@/shared/context/ThemeContext"
import { getTinyMceThemeInit } from "@/shared/utils/tinymceTheme"
import {
  Upload,
  FileText,
  Trash2,
  ChevronDown,
  X,
  Check,
  ChevronRight
} from "lucide-react"

import { useAssignmentFormReducer } from "../hooks/useAssignmentFormReducer"
import {
  useFormDirtyState,
  useUnsavedChangesGuard,
} from "@/shared/hooks/useUnsavedChangesGuard"
import { useMemo } from "react"

const isRecord = (value) => (
  value !== null && typeof value === "object" && !Array.isArray(value)
)

const getObjectPayload = (response) => {
  const payload = (
    isRecord(response)
    && Object.prototype.hasOwnProperty.call(response, "data")
  )
    ? response.data
    : response

  return isRecord(payload) ? payload : null
}

const getExistingAttachmentReference = (file) => {
  const metadataUrl = getFileMeta(file, "").url
  const path = isRecord(file) && typeof file.path === "string" ? file.path : ""
  const rawReference = metadataUrl || path

  if (rawReference) {
    return getSafeFileUrl(rawReference) ? rawReference.trim() : ""
  }

  const hasStableId = (
    isRecord(file)
    && ["string", "number"].includes(typeof file.id)
  )
  if (!hasStableId) return ""

  try {
    return JSON.stringify(file)
  } catch {
    return ""
  }
}

const CreateAssignmentForm = ({ id, assignmentId, classData, initialAssignment, t }) => {
  const navigate = useNavigate()
  const { isDark, resolvedTheme } = useTheme()
  const c = t.courses || {}
  const { userTimeZone, toIsoInZone } = useTimezone()
  const ca = useMemo(() => t.courses?.createAssignment || {}, [t.courses])
  const defaults = getAssignmentFormDefaults(initialAssignment, userTimeZone)

  const [createAssignment, { isLoading: isCreating }] = useCreateAssignmentMutation()
  const [updateAssignment, { isLoading: isUpdating }] = useUpdateAssignmentMutation()
  const isSaving = isCreating || isUpdating
  const saveInFlightRef = useRef(false)

  const {
    state,
    fileInputRef,
    setField,
    toggleField,
    removeFile,
    removeExistingAttachment,
    removeFileType,
    addFileType,
    handleDragOver,
    handleDrop: handleDropHook,
    handleFileSelect: handleFileSelectHook,
  } = useAssignmentFormReducer(
    {
      ...defaults,
      existingAttachments: defaults.existingAttachments.filter((file) =>
        getExistingAttachmentReference(file)
      ),
    },
    { toast }
  )

  const {
    editorText,
    title,
    dueDate,
    dueTime,
    allowLateSubmission,
    attachedFiles,
    existingAttachments,
    submissionTypeFile,
    submissionTypeText,
    allowedFileTypes,
    maxFiles,
    enableGrading,
    gradeScale,
    resultRelease,
    publishStatus,
    postToFeed,
  } = state

  const formSnapshot = useMemo(
    () => ({
      title,
      editorText,
      dueDate,
      dueTime,
      allowLateSubmission,
      submissionTypeFile,
      submissionTypeText,
      allowedFileTypes,
      maxFiles,
      enableGrading,
      gradeScale,
      resultRelease,
      publishStatus,
      postToFeed,
      attachedFiles: attachedFiles.map(
        (item) => item?.file?.name || item?.name || item?.id || "",
      ),
      existingAttachments: existingAttachments.length,
    }),
    [
      title,
      editorText,
      dueDate,
      dueTime,
      allowLateSubmission,
      submissionTypeFile,
      submissionTypeText,
      allowedFileTypes,
      maxFiles,
      enableGrading,
      gradeScale,
      resultRelease,
      publishStatus,
      postToFeed,
      attachedFiles,
      existingAttachments,
    ],
  )
  const isDirty = useFormDirtyState(formSnapshot, { ready: true })
  const { confirmLeave } = useUnsavedChangesGuard(isDirty, {
    enabled: !isSaving,
    message:
      ca.unsavedChangesPrompt ||
      "Bạn có thay đổi chưa lưu. Nếu rời khỏi trang, các thay đổi sẽ bị mất.",
  })

  const handleDrop = (e) => handleDropHook(e, ca)
  const handleFileSelect = (e) => handleFileSelectHook(e, ca)

  const buildAssignmentFormData = (status) => {
    const formData = new FormData()
    const dueDateIso = toIsoInZone(dueDate, dueTime)

    formData.append("Name", title.trim())
    formData.append("Description", editorText || "")
    if (dueDateIso) {
      formData.append("DueDate", dueDateIso)
    }
    formData.append("AllowLateSubmission", String(allowLateSubmission))
    formData.append("AllowFileSubmission", String(submissionTypeFile))
    formData.append("AllowTextSubmission", String(submissionTypeText))
    formData.append("AllowedFileTypes", allowedFileTypes.filter(Boolean).map(t => `.${t.toLowerCase()}`).join(","))
    formData.append("MaxFiles", String(clampMaxFiles(maxFiles)))
    formData.append("HasGrading", String(enableGrading))
    formData.append("MaxScore", String(gradeScale === "scale100" ? 100 : 10))
    formData.append("ReleaseMode", resultRelease === "automatic" ? "Automatic" : "Manual")
    formData.append("PostToBulletinBoard", String(postToFeed))
    formData.append("Status", status)
    formData.append("status", status)

    // Append existing files to keep
    existingAttachments.forEach((f) => {
      const attachmentReference = getExistingAttachmentReference(f)
      if (attachmentReference) {
        formData.append("KeepAttachments", attachmentReference)
      }
    })

    attachedFiles.forEach((f) => {
      if (f.file) {
        formData.append("attachments", f.file)
      }
    })

    return formData
  }

  // Handle Action Buttons
  const handleCancel = () => {
    confirmLeave(() => navigate(`/workspace/courses/class/${id}`))
  }

  const saveAssignment = async (status) => {
    if (saveInFlightRef.current) return false

    saveInFlightRef.current = true
    try {
      const formData = buildAssignmentFormData(status)
      await (assignmentId
        ? updateAssignment({ classId: id, assignmentId, formData }).unwrap()
        : createAssignment({ classId: id, formData }).unwrap())
      return true
    } finally {
      saveInFlightRef.current = false
    }
  }

  const handleSaveDraft = async () => {
    if (isSaving) return
    if (!title.trim()) {
      toast.error(ca.errTitle || "Please enter an assignment name.")
      return
    }

    try {
      const didSave = await saveAssignment("Draft")
      if (!didSave) return
      toast.success(ca.successDraft || "Đã lưu bản nháp bài nộp")
      navigate(`/workspace/courses/class/${id}`)
    } catch (err) {
      toast.error(getAssignmentErrorMessage(err, ca.errorSaveDraft, ca))
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (isSaving) return

    const targetStatus = publishStatus === "draft" ? "Draft" : "Published"

    // Form Validation
    if (!title.trim()) {
      toast.error(ca.errTitle || "Vui lòng nhập tên bài nộp")
      return
    }
    if (!dueDate && targetStatus === "Published") {
      toast.error(ca.errDueDate || "Vui lòng chọn ngày hết hạn")
      return
    }
    if (!dueTime && targetStatus === "Published") {
      toast.error(ca.errDueTime || "Vui lòng chọn giờ nộp")
      return
    }
    if (!submissionTypeFile && !submissionTypeText) {
      toast.error(ca.errSubmissionType || "Vui lòng chọn ít nhất một hình thức nộp bài")
      return
    }

    try {
      const didSave = await saveAssignment(targetStatus)
      if (!didSave) return
      if (assignmentId) {
        toast.success(ca.successUpdate || "Cập nhật bài nộp thành công!")
      } else {
        toast.success(targetStatus === "Draft"
          ? (ca.successDraft || "Đã lưu bản nháp bài nộp")
          : (ca.successCreate || "Tạo bài nộp thành công!")
        )
      }
      navigate(`/workspace/courses/class/${id}`)
    } catch (err) {
      toast.error(getAssignmentErrorMessage(
        err,
        assignmentId
          ? ca.errorUpdate
          : ca.errorCreate,
        ca,
      ))
    }
  }

  return (
    <div className="flex flex-col gap-6 text-[#2e2e2e] dark:text-gray-200">

      {/* ─── Breadcrumbs ─── */}
      <Breadcrumb
        items={[
          { label: c.title || "Khóa học của tôi", onClick: () => confirmLeave(() => navigate("/workspace/courses")) },
          ...(classData.courseId
            ? [
              {
                label: classData.courseName || classData.courseTitle || "Khóa học",
                onClick: () => confirmLeave(() => navigate(`/workspace/courses/details/${encodeURIComponent(String(classData.courseId))}`)),
              },
            ]
            : []),
          {
            label: classData.name || classData.title || c.student?.classDetails || "Lớp học",
            onClick: () => confirmLeave(() => navigate(`/workspace/courses/class/${encodeURIComponent(String(id))}`)),
          },
          {
            label: assignmentId
              ? ca.editTitle || "Edit Assignment"
              : ca.pageTitle || "Create Assignment",
          },
        ]}
      />

      {/* ─── Heading ─── */}
      <h1 className="text-3xl font-black text-gray-950 dark:text-white tracking-tight">
        {assignmentId
          ? ca.editTitle || "Edit Assignment"
          : ca.pageTitle || "Create Assignment"}
      </h1>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">

        {/* ─── Form Content Layout ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">

          {/* ─── LEFT COLUMN: Main Form ─── */}
          <div className="lg:col-span-2 flex flex-col gap-6 bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] rounded-3xl p-6 shadow-sm">

            {/* 1. Tên bài nộp */}
            <div className="flex flex-col gap-2">
              <label className="text-sm font-bold text-gray-800 dark:text-gray-200">
                {ca.assignmentName || "Tên bài nộp"} <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setField("title", e.target.value)}
                placeholder={ca.assignmentNamePlaceholder || "Nhập tên bài nộp (VD: Bài kiểm tra giữa kỳ)"}
                className="w-full px-4 py-3 bg-white dark:bg-[#222222] border border-border dark:border-[#3F3F3F] rounded-xl focus:outline-none focus:ring-2 focus:ring-red-100 dark:focus:ring-red-900/30 focus:border-[#990011] dark:focus:border-[#FF6B6B] transition-all text-sm text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500"
              />
            </div>

            {/* 2. Mô tả / Yêu cầu */}
            <div className="flex flex-col gap-2">
              <label className="text-sm font-bold text-gray-800 dark:text-gray-200">{ca.descriptionLabel || "Yêu cầu bài tập"}</label>
              <div className="assignment-editor overflow-hidden transition-all rounded-xl border border-border dark:border-[#3F3F3F]">
                <Editor
                  key={`tinymce-${resolvedTheme}`}
                  tinymceScriptSrc="/tinymce/tinymce.min.js"
                  value={editorText}
                  onEditorChange={(newVal) => setField("editorText", newVal)}
                  init={{
                    height: 250,
                    menubar: false,
                    statusbar: false,
                    plugins: ["autolink", "lists", "link", "charmap", "emoticons"],
                    toolbar:
                      "bold italic underline strikethrough | emoticons link | bullist numlist",
                    ...getTinyMceThemeInit(isDark),
                    setup: (editor) => {
                      editor.on("focus", () => { })
                    },
                  }}
                />
              </div>
            </div>

            {/* 3. Tài liệu đính kèm */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center text-sm font-bold text-gray-800 dark:text-gray-200">
                <span>{ca.attachmentsLabel || "Tài liệu đính kèm"}</span>
                <span className="text-xs text-gray-400 dark:text-gray-400 font-medium">{ca.maxFilesNote || "Tối đa 5 files"}</span>
              </div>

              {/* Drag drop zone */}
              <div
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    fileInputRef.current?.click()
                  }
                }}
                role="button"
                tabIndex={0}
                aria-label={ca.dropzoneMainText || "Select assignment attachments"}
                aria-describedby="assignment-attachment-limits"
                className="border-2 border-dashed border-red-100 dark:border-[#FF6B6B]/30 hover:border-[#990011] dark:hover:border-[#FF6B6B] bg-red-50/10 dark:bg-[#FF6B6B]/5 hover:bg-red-50/20 dark:hover:bg-[#FF6B6B]/10 transition-all rounded-2xl p-6 text-center cursor-pointer flex flex-col items-center justify-center gap-2 group"
              >
                <div className="w-12 h-12 bg-red-50 dark:bg-[#FF6B6B]/20 rounded-full flex items-center justify-center text-[#990011] dark:text-[#FF6B6B] group-hover:scale-110 transition-transform">
                  <Upload size={20} />
                </div>
                <div className="text-sm font-bold text-[#990011] dark:text-[#FF6B6B] tracking-wide">
                  {ca.dropzoneMainText || "Nhấn để tải lên hoặc kéo thả file vào đây"}
                </div>
                <div
                  id="assignment-attachment-limits"
                  className="text-xs text-gray-400 dark:text-gray-400 font-medium"
                >
                  {ca.dropzoneSubText || "Hỗ trợ PDF, DOCX, XLSX, PPTX, JPG, PNG (Max 50MB/file)"}
                </div>
              </div>
              <input
                type="file"
                multiple
                ref={fileInputRef}
                onChange={handleFileSelect}
                className="hidden"
                accept=".pdf,.docx,.xlsx,.pptx,.jpg,.png"
              />

              {/* Attached file list */}
              {(existingAttachments.length > 0 || attachedFiles.length > 0) && (
                <div className="flex flex-col gap-2 mt-2">
                  {/* Existing attachments */}
                  {existingAttachments.map((file, idx) => {
                    const { name, size } = getFileMeta(file, ca.unnamedFile)
                    const fileId = file.id || `existing-${idx}`
                    const numericSize = Number(size)
                    return (
                      <div
                        key={fileId}
                        className="bg-gray-50 dark:bg-[#222222] border border-border dark:border-[#3F3F3F] rounded-xl p-3 flex items-center justify-between gap-3 hover:bg-gray-100/50 dark:hover:bg-[#2A2A2A] transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 bg-red-50 dark:bg-[#FF6B6B]/20 border border-red-100 dark:border-[#FF6B6B]/30 rounded-lg flex items-center justify-center text-red-500 dark:text-[#FF6B6B]">
                            <FileText size={18} />
                          </div>
                          <div className="flex flex-col">
                            <span className="text-xs font-bold text-gray-800 dark:text-gray-200 leading-tight truncate max-w-[200px] md:max-w-md">
                              {name}
                            </span>
                            {Number.isFinite(numericSize) && numericSize > 0 && (
                              <span className="text-[10px] text-gray-400 dark:text-gray-400 font-semibold">
                                {formatFileSize(numericSize)}
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeExistingAttachment(idx)}
                          className="p-1.5 text-gray-400 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-all"
                          title={ca.deleteFile || "Delete file"}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    )
                  })}

                  {/* New attachments */}
                  {attachedFiles.map((file) => (
                    <div
                      key={file.id}
                      className="bg-gray-50 dark:bg-[#222222] border border-border dark:border-[#3F3F3F] rounded-xl p-3 flex items-center justify-between gap-3 hover:bg-gray-100/50 dark:hover:bg-[#2A2A2A] transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-red-50 dark:bg-[#FF6B6B]/20 border border-red-100 dark:border-[#FF6B6B]/30 rounded-lg flex items-center justify-center text-red-500 dark:text-[#FF6B6B]">
                          <FileText size={18} />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-gray-800 dark:text-gray-200 leading-tight truncate max-w-[200px] md:max-w-md">
                            {file.name}
                          </span>
                          <span className="text-[10px] text-gray-400 dark:text-gray-400 font-semibold">
                            {file.size}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFile(file.id)}
                        className="p-1.5 text-gray-400 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-all"
                        title={ca.deleteFile || "Delete file"}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 4. Ngày hết hạn & Giờ nộp */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Ngày hết hạn */}
              <div className="flex flex-col gap-2 relative">
                <label className="text-sm font-bold text-gray-800 dark:text-gray-200">
                  {ca.dueDate || "Ngày hết hạn"} <span className="text-red-500">*</span>
                </label>
                <DatePicker
                  value={dueDate}
                  onChange={(date) => setField("dueDate", date ? toLocalDateString(date) : "")}
                  mode="date"
                  color="#990011"
                  placeholder="dd/MM/yyyy"
                  className="w-full"
                />
              </div>

              {/* Giờ nộp */}
              <div className="flex flex-col gap-2 relative">
                <label className="text-sm font-bold text-gray-800 dark:text-gray-200">
                  {ca.dueTime || "Giờ nộp"} <span className="text-red-500">*</span>
                </label>
                <DatePicker
                  value={dueTime}
                  onChange={(val) => setField("dueTime", val || "")}
                  mode="time"
                  color="#990011"
                  placeholder="--:--"
                  className="w-full"
                />
              </div>
            </div>

            {/* 5. Cho phép nộp muộn */}
            <div className="bg-gray-50 dark:bg-[#222222] border border-border dark:border-[#3F3F3F] rounded-2xl p-4 flex justify-between items-center shadow-sm">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-extrabold text-gray-800 dark:text-white">{ca.allowLateSubmission || "Cho phép nộp muộn"}</span>
                <span className="text-[11px] text-gray-400 dark:text-gray-400 font-semibold">
                  {ca.allowLateSubmissionSub || "Học sinh có thể nộp bài sau hạn chót"}
                </span>
              </div>

              {/* Custom Toggle Switch */}
              <button
                type="button"
                role="switch"
                aria-checked={allowLateSubmission}
                aria-label={ca.allowLateSubmission || "Allow late submission"}
                onClick={() => toggleField("allowLateSubmission")}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/40 dark:focus-visible:ring-[#FF6B6B]/40 ${allowLateSubmission ? "bg-[#990011] dark:bg-[#FF6B6B]" : "bg-gray-200 dark:bg-[#333333]"
                  }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white dark:bg-[#1A1A1A] shadow-sm ring-0 transition duration-200 ease-in-out ${allowLateSubmission ? "translate-x-5" : "translate-x-0"
                    }`}
                />
              </button>
            </div>

          </div>

          {/* ─── RIGHT COLUMN: Configuration Sidebar ─── */}
          <div className="flex flex-col gap-6 bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] rounded-3xl p-6 shadow-sm">

            {/* Sidebar Title */}
            <div>
              <h2 className="text-lg font-extrabold text-gray-900 dark:text-white">{ca.sidebarTitle || "Cấu hình bài nộp"}</h2>
              <div className="h-px bg-gray-200 dark:bg-[#3F3F3F] w-full mt-4" />
            </div>

            {/* Hình thức nộp bài */}
            <div className="flex flex-col gap-3">
              <span className="text-sm font-bold text-gray-800 dark:text-gray-200">{ca.submissionFormat || "Hình thức nộp bài"}</span>

              {/* Checkbox 1: Tải lên file */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={submissionTypeFile}
                  aria-label={ca.uploadFile || "Allow file uploads"}
                  onClick={() => toggleField("submissionTypeFile")}
                  className={`w-5 h-5 border rounded-lg flex items-center justify-center transition-all ${submissionTypeFile
                    ? "bg-[#990011] dark:bg-[#B20514] border-[#990011] dark:border-[#B20514] text-white"
                    : "border-gray-300 dark:border-[#3F3F3F] bg-white dark:bg-[#222222] hover:border-[#990011] dark:hover:border-[#FF6B6B]"
                    }`}
                >
                  {submissionTypeFile && <Check size={12} strokeWidth={3} />}
                </button>
                <span
                  onClick={() => toggleField("submissionTypeFile")}
                  className="text-xs font-semibold text-gray-700 dark:text-gray-300 cursor-pointer select-none"
                >
                  {ca.uploadFile || "Tải lên file"}
                </span>
              </div>

              {/* Checkbox 2: Nhập nội dung trực tiếp */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={submissionTypeText}
                  aria-label={ca.directInput || "Allow direct text input"}
                  onClick={() => toggleField("submissionTypeText")}
                  className={`w-5 h-5 border rounded-lg flex items-center justify-center transition-all ${submissionTypeText
                    ? "bg-[#990011] dark:bg-[#B20514] border-[#990011] dark:border-[#B20514] text-white"
                    : "border-gray-300 dark:border-[#3F3F3F] bg-white dark:bg-[#222222] hover:border-[#990011] dark:hover:border-[#FF6B6B]"
                    }`}
                >
                  {submissionTypeText && <Check size={12} strokeWidth={3} />}
                </button>
                <span
                  onClick={() => toggleField("submissionTypeText")}
                  className="text-xs font-semibold text-gray-700 dark:text-gray-300 cursor-pointer select-none"
                >
                  {ca.directInput || "Nhập nội dung trực tiếp"}
                </span>
              </div>
            </div>

            {/* Loại file cho phép */}
            <div className="flex flex-col gap-3">
              <span className="text-sm font-bold text-gray-800 dark:text-gray-200">{ca.allowedFileTypes || "Loại file cho phép"}</span>

              <Dropdown
                options={[
                  { value: "all", label: ca.allFormats || "Tất cả định dạng" },
                  { value: "PDF", label: "PDF" },
                  { value: "DOCX", label: "DOCX" },
                  { value: "XLSX", label: "XLSX" },
                  { value: "PPTX", label: "PPTX" },
                  { value: "JPG", label: "JPG" },
                  { value: "PNG", label: "PNG" },
                ]}
                value="all"
                onChange={(val) => {
                  if (val && val !== "all") {
                    addFileType(val)
                  }
                }}
                placeholder={ca.allFormats || "Tất cả định dạng"}
                roundedClass="rounded-xl"
                className="w-full"
                triggerClassName="!h-10"
                dropdownClassName="w-full min-w-[200px]"
              />

              {/* Allowed type tags */}
              {allowedFileTypes.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-1">
                  {allowedFileTypes.map((type) => (
                    <span
                      key={type}
                      className="bg-orange-50 dark:bg-amber-950/30 border border-orange-100 dark:border-amber-900/40 text-orange-700 dark:text-amber-400 text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1.5"
                    >
                      {type}
                      <button
                        type="button"
                        aria-label={`${ca.removeFileType || "Remove file type"} ${type}`}
                        onClick={() => removeFileType(type)}
                        className="hover:text-orange-950 dark:hover:text-amber-200 transition-colors cursor-pointer"
                      >
                        <X size={10} strokeWidth={2.5} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Số file tối đa */}
            <div className="flex flex-col gap-2">
              <span className="text-sm font-bold text-gray-800 dark:text-gray-200">{ca.maxFilesCount || "Số file tối đa"}</span>
              <input
                type="number"
                min={1}
                max={5}
                value={maxFiles}
                onChange={(e) => setField("maxFiles", clampMaxFiles(e.target.value))}
                className="w-full px-4 py-2.5 bg-white dark:bg-[#222222] border border-border dark:border-[#3F3F3F] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#990011] dark:focus:ring-[#FF6B6B] focus:border-[#990011] dark:focus:border-[#FF6B6B] text-xs font-semibold text-gray-700 dark:text-gray-200 shadow-sm"
              />
            </div>

            <div className="h-px bg-gray-200 dark:bg-[#3F3F3F] w-full my-2" />

            {/* Chấm điểm toggle */}
            <div className="flex justify-between items-center py-1">
              <span className="text-sm font-bold text-gray-800 dark:text-gray-200">{ca.gradingLabel || "Chấm điểm"}</span>
              <button
                type="button"
                role="switch"
                aria-checked={enableGrading}
                aria-label={ca.gradingLabel || "Enable grading"}
                onClick={() => toggleField("enableGrading")}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/40 dark:focus-visible:ring-[#FF6B6B]/40 ${enableGrading ? "bg-[#990011] dark:bg-[#FF6B6B]" : "bg-gray-200 dark:bg-[#333333]"
                  }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white dark:bg-[#1A1A1A] shadow-sm ring-0 transition duration-200 ease-in-out ${enableGrading ? "translate-x-4" : "translate-x-0"
                    }`}
                />
              </button>
            </div>

            {/* Thang điểm */}
            <div className="flex flex-col gap-2">
              <span className="text-sm font-bold text-gray-800 dark:text-gray-200">{ca.gradingScale || "Thang điểm"}</span>
              <Dropdown
                options={[
                  { value: "scale10", label: ca.scale10 || "Thang điểm 10" },
                  { value: "scale100", label: ca.scale100 || "Thang điểm 100" },
                ]}
                value={gradeScale}
                onChange={(val) => setField("gradeScale", val)}
                roundedClass="rounded-xl"
                className="w-full"
                triggerClassName="!h-10"
                dropdownClassName="w-full min-w-[200px]"
              />
            </div>

            {/* Công bố kết quả */}
            <div className="flex flex-col gap-2">
              <span className="text-sm font-bold text-gray-800 dark:text-gray-200">{ca.resultRelease || "Công bố kết quả"}</span>
              <Dropdown
                options={[
                  { value: "manual", label: ca.releaseManual || "Công bố thủ công" },
                  { value: "automatic", label: ca.releaseAutomatic || "Tự động công bố sau khi chấm" },
                ]}
                value={resultRelease}
                onChange={(val) => setField("resultRelease", val)}
                roundedClass="rounded-xl"
                className="w-full"
                triggerClassName="!h-10"
                dropdownClassName="w-full min-w-[200px]"
              />
            </div>

            <div className="h-px bg-gray-200 dark:bg-[#3F3F3F] w-full my-2" />

            {/* Trạng thái đăng */}
            <div className="flex flex-col gap-3">
              <span className="text-sm font-bold text-gray-800 dark:text-gray-200">{ca.publishStatus || "Trạng thái đăng"}</span>

              <div
                role="radiogroup"
                aria-label={ca.publishStatus || "Publish status"}
                className="flex flex-col gap-2.5"
              >
                {/* Radio: Đăng ngay */}
                <div
                  onClick={() => setField("publishStatus", "now")}
                  className="flex items-center gap-3 cursor-pointer select-none"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={publishStatus === "now"}
                    onClick={(e) => {
                      e.stopPropagation()
                      setField("publishStatus", "now")
                    }}
                    className={`w-5 h-5 border rounded-full flex items-center justify-center transition-all ${publishStatus === "now"
                      ? "border-[#990011] dark:border-[#FF6B6B]"
                      : "border-gray-300 dark:border-[#3F3F3F]"
                      }`}
                  >
                    {publishStatus === "now" && (
                      <span className="w-2.5 h-2.5 bg-[#990011] dark:bg-[#FF6B6B] rounded-full" />
                    )}
                  </button>
                  <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                    {ca.publishNow || "Đăng ngay"}
                  </span>
                </div>

                {/* Radio: Lưu nháp */}
                <div
                  onClick={() => setField("publishStatus", "draft")}
                  className="flex items-center gap-3 cursor-pointer select-none"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={publishStatus === "draft"}
                    onClick={(e) => {
                      e.stopPropagation()
                      setField("publishStatus", "draft")
                    }}
                    className={`w-5 h-5 border rounded-full flex items-center justify-center transition-all ${publishStatus === "draft"
                      ? "border-[#990011] dark:border-[#FF6B6B]"
                      : "border-gray-300 dark:border-[#3F3F3F]"
                      }`}
                  >
                    {publishStatus === "draft" && (
                      <span className="w-2.5 h-2.5 bg-[#990011] dark:bg-[#FF6B6B] rounded-full" />
                    )}
                  </button>
                  <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                    {ca.saveDraft || "Lưu nháp"}
                  </span>
                </div>
              </div>
            </div>

            {/* Đăng lên bảng tin */}
            <div className="bg-red-50/20 dark:bg-[#FF6B6B]/10 border border-red-100 dark:border-[#FF6B6B]/30 rounded-2xl p-4 flex justify-between items-center shadow-sm">
              <span className="text-xs font-bold text-gray-800 dark:text-gray-200">{ca.postToFeed || "Đăng lên bảng tin"}</span>
              <button
                type="button"
                role="switch"
                aria-checked={postToFeed}
                aria-label={ca.postToFeed || "Post to class feed"}
                onClick={() => toggleField("postToFeed")}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/40 dark:focus-visible:ring-[#FF6B6B]/40 ${postToFeed ? "bg-[#990011] dark:bg-[#FF6B6B]" : "bg-gray-200 dark:bg-[#333333]"
                  }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white dark:bg-[#1A1A1A] shadow-sm ring-0 transition duration-200 ease-in-out ${postToFeed ? "translate-x-4" : "translate-x-0"
                    }`}
                />
              </button>
            </div>

          </div>

        </div>

        {/* ─── Footer Buttons ─── */}
        <div className="flex justify-between items-center py-4 border-t border-border dark:border-[#3F3F3F] mt-4">
          <button
            type="button"
            onClick={handleCancel}
            className="text-xs font-extrabold text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors uppercase tracking-wider"
          >
            {ca.btnCancel || "Hủy"}
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={isSaving}
              className="h-10 px-5 border border-[#990011] dark:border-[#FF6B6B] text-[#990011] dark:text-[#FF6B6B] hover:bg-red-50/50 dark:hover:bg-[#FF6B6B]/10 font-extrabold text-xs rounded-xl transition-all active:scale-95 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {ca.btnSaveDraft || "Lưu nháp"}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="h-10 px-6 bg-[#990011] hover:bg-[#80000e] dark:bg-[#B20514] dark:hover:bg-[#990011] text-white font-extrabold text-xs rounded-xl transition-all active:scale-95 shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {assignmentId
                ? ca.btnSaveChanges || "Save Changes"
                : ca.btnCreate || "Create Assignment"}
            </button>
          </div>
        </div>

      </form>

    </div>
  )
}

const CreateAssignmentPage = () => {
  const params = useParams()
  const id = params.id
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const assignmentId = params.assignmentId || searchParams.get("assignmentId")
  const { t } = useLanguage()
  const ca = t.courses?.createAssignment || {}

  // Redirect legacy /create-assignment?assignmentId=X to /assignment/X
  useEffect(() => {
    if (assignmentId && location.pathname.includes("/create-assignment")) {
      navigate(`/workspace/courses/class/${encodeURIComponent(id)}/assignment/${encodeURIComponent(assignmentId)}`, { replace: true })
    }
  }, [assignmentId, location.pathname, id, navigate])

  const {
    currentData: detailResponse,
    isLoading: isClassLoading,
    isFetching: isClassFetching,
    error: classError,
    refetch: refetchClass,
  } = useGetClassDetailQuery(id, { skip: !id })
  const {
    currentData: assignmentResponse,
    isLoading: isAssignmentLoading,
    isFetching: isAssignmentFetching,
    error: assignmentError,
    refetch: refetchAssignment,
  } = useGetAssignmentByIdQuery(
    { classId: id, assignmentId },
    { skip: !id || !assignmentId }
  )

  if (
    isClassLoading
    || (isClassFetching && detailResponse === undefined)
    || (
      assignmentId
      && (
        isAssignmentLoading
        || (isAssignmentFetching && assignmentResponse === undefined)
      )
    )
  ) {
    return <LoadingSpinner className="flex justify-center items-center min-h-[400px]" />
  }

  const classData = getObjectPayload(detailResponse)
  const assignmentData = getObjectPayload(assignmentResponse)
  const hasMalformedClass = !classData
  const hasMalformedAssignment = Boolean(assignmentId) && !assignmentData

  if (
    !id
    || classError
    || assignmentError
    || hasMalformedClass
    || hasMalformedAssignment
  ) {
    return (
      <div
        role="alert"
        className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400 p-4 rounded-xl text-sm font-semibold flex flex-col items-start gap-3"
      >
        <span>
          {classError || assignmentError
            ? getAssignmentErrorMessage(
              classError || assignmentError,
              ca.loadFailed,
              ca,
            )
            : ca.loadFailed || "Failed to load assignment form data"}
        </span>
        {id && (
          <button
            type="button"
            onClick={() => {
              refetchClass()
              if (assignmentId) refetchAssignment()
            }}
            className="rounded-xl bg-[#990011] dark:bg-[#B20514] hover:bg-[#80000e] dark:hover:bg-[#990011] px-4 py-2 text-xs font-bold text-white"
          >
            {ca.retry || "Try again"}
          </button>
        )}
      </div>
    )
  }

  return (
    <CreateAssignmentForm
      key={`${id}-${assignmentId || "new"}`}
      id={id}
      assignmentId={assignmentId}
      classData={classData}
      initialAssignment={assignmentData}
      t={t}
    />
  )
}

export default CreateAssignmentPage
