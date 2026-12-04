import React, { useState, useRef } from "react"
import {
  Upload,
  CloudUpload,
  Trash2,
  Send,
  Pin,
  MessageSquare,
  Eye,
  X,
} from "lucide-react"
import Breadcrumb from "@/shared/components/ui/navigation/Breadcrumb"
import TextInput from "@/shared/components/ui/inputs/TextInput"
import { PillButton } from "@/shared/components/ui/buttons"
import FileAttachmentItem from "../components/ui/FileAttachmentItem"
import ToggleOption from "../components/ui/ToggleOption"
import { useParams, useNavigate } from "react-router-dom"
import { useCreatePostInBulletinBoardMutation, useUpdatePostInBulletinBoardMutation, useGetPostDetailQuery, useGetClassDetailQuery } from "@/store/api/coursesApi"
import toast from "react-hot-toast"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getMaterialValidationError, getFileFingerprint } from "../utils/fileUtils"
import {
  SAFE_RASTER_IMAGE_EXTENSIONS,
  SAFE_RASTER_IMAGE_MIME_TYPES,
  validateUploadFile,
} from "@/shared/utils/fileValidation"
import { getSafeRasterImageUrl } from "@/shared/utils/imageUtils"

const MAX_ATTACHMENTS = 5

const CreatePostPage = () => {
  const { id: classId, boardId, postId } = useParams()
  const navigate = useNavigate()
  const { t } = useLanguage()
  const dict = t.courses.lectureHall

  const isEditMode = !!postId
  const [createPost, { isLoading: isCreating }] = useCreatePostInBulletinBoardMutation()
  const [updatePost, { isLoading: isUpdating }] = useUpdatePostInBulletinBoardMutation()
  const isLoading = isCreating || isUpdating

  const { data: postDetail } = useGetPostDetailQuery(
    { classId, postId },
    { skip: !isEditMode }
  )
  const { data: detailResponse } = useGetClassDetailQuery(classId, { skip: !classId })
  const classData = detailResponse?.data || detailResponse || {}

  // Form state
  const [title, setTitle] = useState("")
  const [content, setContent] = useState("")
  const [isPinned, setIsPinned] = useState(true)
  const [allowReply, setAllowReply] = useState(true)
  const [visibleToStudents, setVisibleToStudents] = useState(true)
  const [errors, setErrors] = useState({})

  // Avatar / thumbnail image
  const [avatarPreview, setAvatarPreview] = useState("")
  const [failedPreviewUrl, setFailedPreviewUrl] = useState(null)
  const [avatarFile, setAvatarFile] = useState(null)
  const avatarInputRef = useRef(null)
  const safePreviewUrl = getSafeRasterImageUrl(avatarPreview, { allowBlob: true })
  const previewError = Boolean(safePreviewUrl) && failedPreviewUrl === safePreviewUrl

  // Attachments (multiple files)
  const [attachments, setAttachments] = useState([])
  const [attachDragActive, setAttachDragActive] = useState(false)
  const attachInputRef = useRef(null)

  const [prevPostId, setPrevPostId] = useState(null)

  if (isEditMode && postDetail && postId !== prevPostId) {
    setPrevPostId(postId)
    setTitle(postDetail.title || "")
    setContent(postDetail.content || "")
    setIsPinned(postDetail.isPinned ?? true)
    setAllowReply(postDetail.allowReply ?? true)
    setVisibleToStudents(postDetail.isVisibleToStudents ?? true)
    if (postDetail.thumbnailUrl) {
      setAvatarPreview(postDetail.thumbnailUrl)
    }
  }

  // ─── Avatar handlers ───────────────────────────────────────────────────────

  const handleAvatarClick = () => {
    avatarInputRef.current?.click()
  }

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const check = validateUploadFile(file, {
      allowedExtensions: SAFE_RASTER_IMAGE_EXTENSIONS,
      allowedMimeTypes: SAFE_RASTER_IMAGE_MIME_TYPES,
      maxBytes: 5 * 1024 * 1024,
    })
    if (!check.valid) {
      toast.error(
        check.reason === "size"
          ? dict.createPost.fileTooLargeToast || "Kích thước ảnh bìa không được vượt quá 5MB"
          : dict.createPost.invalidImageFormat || "Chỉ hỗ trợ ảnh PNG, JPEG hoặc WebP",
      )
      if (avatarInputRef.current) avatarInputRef.current.value = ""
      return
    }
    const reader = new FileReader()
    reader.onloadend = () => {
      setAvatarPreview(reader.result)
    }
    reader.readAsDataURL(file)
    setAvatarFile(file)
  }

  const handleRemoveAvatar = (e) => {
    e.stopPropagation()
    setAvatarPreview("")
    setAvatarFile(null)
    if (avatarInputRef.current) {
      avatarInputRef.current.value = ""
    }
  }

  // ─── Attachment handlers ───────────────────────────────────────────────────

  const handleAttachDrag = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === "dragenter" || e.type === "dragover") {
      setAttachDragActive(true)
    } else if (e.type === "dragleave") {
      setAttachDragActive(false)
    }
  }

  const handleAttachDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setAttachDragActive(false)
    const files = Array.from(e.dataTransfer.files || [])
    addAttachments(files)
  }

  const handleAttachChange = (e) => {
    const files = Array.from(e.target.files || [])
    addAttachments(files)
    if (attachInputRef.current) attachInputRef.current.value = ""
  }

  const addAttachments = (files) => {
    const validFiles = []
    const addMaterialDict = t.courses?.lectureHall?.modals?.addMaterial || {}
    const existingFingerprints = new Set(attachments.map(getFileFingerprint))
    let hasDuplicate = false

    for (const file of files) {
      const fingerprint = getFileFingerprint(file)
      const validationError = getMaterialValidationError(file)

      if (existingFingerprints.has(fingerprint)) {
        hasDuplicate = true
      } else if (validationError === "size") {
        toast.error(addMaterialDict.maxSize || "Dung lượng dưới 50MB")
      } else if (validationError === "type") {
        toast.error(addMaterialDict.toastInvalidFileType || "Định dạng không hợp lệ")
      } else if (validationError) {
        toast.error(addMaterialDict.toastInvalidFile || "Tệp không hợp lệ")
      } else {
        validFiles.push(file)
        existingFingerprints.add(fingerprint)
      }
    }

    if (hasDuplicate) {
      toast.error(addMaterialDict.toastDuplicateFile || "Một số tệp đã tồn tại và bị bỏ qua")
    }

    const remaining = MAX_ATTACHMENTS - attachments.length
    if (validFiles.length > remaining) {
      toast.error(dict.toastMaxFiles || `Chỉ được tải lên tối đa ${MAX_ATTACHMENTS} tệp`)
    }
    const toAdd = validFiles.slice(0, remaining)

    setAttachments((prev) => [...prev, ...toAdd])
  }

  const removeAttachment = (index) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index))
  }

  // ─── Submit ───────────────────────────────────────────────────────────────

  const handleSubmit = async () => {
    const newErrors = {}
    if (!title.trim()) newErrors.title = true
    const cleanContent = content.replace(/<[^>]*>?/gm, '').trim()
    if (!cleanContent) newErrors.content = true

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      if (newErrors.title) toast.error(dict.createPost.toastTitleRequired)
      else if (newErrors.content) toast.error(dict.createPost.toastContentRequired)
      return
    }
    setErrors({})

    const formData = new FormData()
    formData.append("Title", title)
    formData.append("Content", content)
    formData.append("IsPinned", isPinned)
    formData.append("AllowReply", allowReply)
    formData.append("IsVisibleToStudents", visibleToStudents)

    if (avatarFile) {
      formData.append("Thumbnail", avatarFile)
    }

    attachments.forEach((file) => {
      formData.append("Attachments", file)
    })

    try {
      if (isEditMode) {
        await updatePost({ classId, postId, formData }).unwrap()
        toast.success(dict.createPost.toastUpdateSuccess)
      } else {
        await createPost({ classId, boardId, formData }).unwrap()
        toast.success(dict.createPost.toastSuccess)
      }
      navigate(`/workspace/courses/class/${classId}/bulletin-board/${boardId}`)
    } catch (err) {
      console.error("Failed to save post", err)
      toast.error(isEditMode ? dict.createPost.toastUpdateError : dict.createPost.toastError)
    }
  }

  const cancelEdit = () => {
    navigate(`/workspace/courses/class/${classId}/bulletin-board/${boardId}`)
  }

  return (
    <div className="min-h-screen space-y-6">
      {/* ─── Breadcrumb ───────────────────────────────────────────────── */}
      <Breadcrumb
        className="text-[#7B7979] dark:text-gray-400 text-xs sm:text-sm flex-wrap"
        items={[
          { label: dict.postDetail.breadcrumbs.home, onClick: () => navigate("/workspace") },
          { label: dict.postDetail.breadcrumbs.myCourses, onClick: () => navigate("/workspace/courses") },
          { label: dict.postDetail.breadcrumbs.allCourses, onClick: () => navigate(`/workspace/courses/`) },
          { label: dict.postDetail.breadcrumbs.courseDetail, onClick: () => navigate(`/workspace/courses/details/${classData?.courseId || ''}`) },
          { label: dict.postDetail.breadcrumbs.classDetail, onClick: () => navigate(`/workspace/courses/class/${classId}?tab=lecture-hall`) },
          { label: dict.postDetail.breadcrumbs.boardDetail, onClick: () => navigate(`/workspace/courses/class/${classId}/bulletin-board/${boardId}`) },
          { label: isEditMode ? dict.createPost.editTitle : dict.createPost.title, active: true },
        ]}
      />

      <div className="w-full space-y-6">
        {/* ─── Page Title ─────────────────────────────────────────────── */}
        <h1 className="text-[28px] font-semibold text-[#191C1D] dark:text-white">
          {isEditMode ? "Sửa bài viết" : "Thêm bài viết"}
        </h1>

        {/* ─── Form Card ──────────────────────────────────────────────── */}
        <div className="bg-white dark:bg-[#1A1A1A] rounded-3xl p-6 md:p-8 space-y-8 shadow-sm border border-transparent dark:border-[#3F3F3F]">
          <h2 className="text-xl font-semibold text-[#191C1D] dark:text-white">
            {dict.createPost.postInfo}
          </h2>

          {/* ── Avatar upload ── */}
          <div className="space-y-3">
            <label className="block text-sm font-semibold text-[#374151] dark:text-gray-300">
              {dict.createPost.avatar}
            </label>
            <div
              onClick={handleAvatarClick}
              className="group relative rounded-xl bg-[#F3F4F5] dark:bg-[#222222] border border-transparent dark:border-[#3F3F3F] flex flex-col items-center justify-center cursor-pointer transition-colors min-h-[294px]"
            >
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/png, image/jpeg, image/webp"
                className="hidden"
                onChange={handleAvatarChange}
              />
              {safePreviewUrl && !previewError ? (
                <div className="relative w-full flex justify-center overflow-hidden rounded-xl p-4">
                  <img
                    src={safePreviewUrl}
                    alt={dict.createPost.previewAlt}
                    onError={() => setFailedPreviewUrl(safePreviewUrl)}
                    className="object-contain max-h-[240px] rounded-lg"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white font-semibold text-sm transition-opacity rounded-xl pointer-events-none">
                    {dict.createPost.changeImage}
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    title={dict.createPost.removeCoverTooltip}
                    aria-label={dict.createPost.removeCoverTooltip}
                    className="absolute top-4 right-4 p-2 bg-white dark:bg-[#1A1A1A] rounded-full text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 shadow-sm opacity-0 group-hover:opacity-100 transition-opacity z-10"
                  >
                    <Trash2 size={20} />
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 py-10">
                  <div className="flex items-center justify-center text-[#9CA3AF] dark:text-gray-400">
                    <Upload size={32} strokeWidth={2} />
                  </div>
                  <div className="text-center text-xs text-[#9CA3AF] dark:text-gray-400 space-y-1 font-medium">
                    <p>{dict.createPost.avatarDesc1 || "Hỗ trợ định dạng png, jpeg và svg."}</p>
                    <p>{dict.createPost.avatarDesc2 || "Kích cỡ dưới 5MB"}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ── Title input ── */}
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-[#374151] dark:text-gray-300">
              Tiêu đề
            </label>
            <TextInput
              value={title}
              required
              onChange={(e) => {
                setTitle(e.target.value)
                if (errors.title) setErrors((prev) => ({ ...prev, title: false }))
              }}
              error={errors.title}
              placeholder={"Nhập tiêu đề"}
              className={`rounded-xl !h-[50px] px-4 text-sm bg-[#F3F4F5] dark:bg-[#222222] text-gray-900 dark:text-white border-0 dark:border dark:border-[#3F3F3F] focus:ring-1 focus:ring-gray-300 ${errors.title ? "ring-2 ring-red-400" : ""}`}
            />
          </div>

          {/* ── Content input ── */}
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-[#374151] dark:text-gray-300">
              Mô tả
            </label>
            <TextInput
              value={content}
              required
              onChange={(e) => {
                setContent(e.target.value)
                if (errors.content) setErrors((prev) => ({ ...prev, content: false }))
              }}
              error={errors.content}
              placeholder={"Nhập mô tả"}
              className={`rounded-xl !h-[50px] px-4 text-sm bg-[#F3F4F5] dark:bg-[#222222] text-gray-900 dark:text-white border-0 dark:border dark:border-[#3F3F3F] focus:ring-1 focus:ring-gray-300 ${errors.content ? "ring-2 ring-red-400" : ""}`}
            />
            <div className="flex justify-end pt-1">
              <span className="text-[11px] text-gray-400 dark:text-gray-500">Tối đa 250 từ</span>
            </div>
          </div>

          {/* ── Attachments upload ── */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-sm font-semibold text-[#374151] dark:text-gray-300">
                {dict.createPost.attachments || "Tài liệu đính kèm"}
              </label>
              <span className="text-[11px] text-gray-400 dark:text-gray-500">
                {(dict.createPost.maxAttachments || "Tối đa {{count}} file").replace("{{count}}", String(MAX_ATTACHMENTS))}
              </span>
            </div>

            <input
              type="file"
              ref={attachInputRef}
              onChange={handleAttachChange}
              accept=".pdf,.docx,.jpg,.png"
              className="hidden"
              multiple
            />

            {/* Drop zone */}
            {attachments.length < MAX_ATTACHMENTS && (
              <div
                onDragEnter={handleAttachDrag}
                onDragLeave={handleAttachDrag}
                onDragOver={handleAttachDrag}
                onDrop={handleAttachDrop}
                onClick={() => attachInputRef.current?.click()}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault()
                    attachInputRef.current?.click()
                  }
                }}
                role="button"
                tabIndex={0}
                aria-label={dict.createPost.attachmentsDesc}
                className={`border border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all space-y-3 ${attachDragActive
                  ? "border-[#990011] dark:border-[#FF6B6B] bg-red-50/40 dark:bg-red-950/30"
                  : "border-[#990011]/60 dark:border-[#FF6B6B]/60 hover:border-[#990011] dark:hover:border-[#FF6B6B] bg-white dark:bg-[#222222]"
                  }`}
              >
                <div className="w-12 h-12 text-[#990011] dark:text-[#FF6B6B] flex items-center justify-center mx-auto">
                  <CloudUpload size={28} strokeWidth={2} />
                </div>
                <div>
                  <p className="text-sm text-[#990011] dark:text-[#FF6B6B] font-bold mb-1">
                    {dict.createPost.attachmentsDesc || "Nhấn để tải lên hoặc kéo thả file vào đây"}
                  </p>
                  <p className="text-[11px] text-gray-400 dark:text-gray-500 font-medium">
                    {dict.createPost.supportedFiles || "Hỗ trợ PDF, DOCX, XLSX, PPTX, JPG, PNG (Max 50MB/file)"}
                  </p>
                </div>
              </div>
            )}

            {/* Attached file list */}
            {attachments.length > 0 && (
              <div className="space-y-2">
                {attachments.map((file, idx) => (
                  <FileAttachmentItem
                    key={idx}
                    file={file}
                    onRemove={() => removeAttachment(idx)}
                    variant="default"
                  />
                ))}
              </div>
            )}
          </div>

          {/* ── Toggle options ── */}
          <div className="space-y-4 pt-4">
            {/* Pin */}
            <ToggleOption
              icon={<Pin size={20} className="text-[#E2B60A]" />}
              iconBg="bg-[#FFF9CC] dark:bg-amber-950/40"
              title={dict.createPost.pinTitle}
              description={dict.createPost.pinDesc}
              checked={isPinned}
              onChange={(e) => setIsPinned(e.target.checked)}
              className="border-none bg-[#F8F9FA] dark:bg-[#222222] rounded-[16px] p-4"
            />

            {/* Allow reply */}
            <ToggleOption
              icon={<MessageSquare size={20} className="text-[#0E6EEC]" />}
              iconBg="bg-[#8ECAFF] dark:bg-blue-950/40"
              title={dict.createPost.allowReplyTitle}
              description={dict.createPost.allowReplyDesc}
              checked={allowReply}
              onChange={(e) => setAllowReply(e.target.checked)}
              className="border-none bg-[#F8F9FA] dark:bg-[#222222] rounded-[16px] p-4"
            />

            {/* Visible */}
            <ToggleOption
              icon={<Eye size={20} className="text-[#F83B4F]" />}
              iconBg="bg-[#FFEAED] dark:bg-red-950/40"
              title={dict.createPost.visibleTitle}
              description={dict.createPost.visibleDesc}
              checked={visibleToStudents}
              onChange={(e) => setVisibleToStudents(e.target.checked)}
              className="border-none bg-[#F8F9FA] dark:bg-[#222222] rounded-[16px] p-4"
            />
          </div>
        </div>

        {/* ─── Action Buttons ─────────────────────────────────────────── */}
        <div className="grid grid-cols-2 gap-4 mt-8 pb-10">
          <button
            type="button"
            onClick={cancelEdit}
            className="flex-1 h-[52px] rounded-full border border-[#990011] dark:border-[#FF6B6B] text-[#990011] dark:text-[#FF6B6B] font-medium text-base flex justify-center items-center gap-2 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
          >
            {dict.createPost.delete || "Xóa"} <Trash2 size={18} strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isLoading}
            className="flex-1 h-[52px] rounded-full bg-[#990011] dark:bg-[#B20514] text-white font-medium text-base flex justify-center items-center gap-2 hover:bg-[#80000e] dark:hover:bg-[#990011] transition-colors disabled:opacity-70"
          >
            {isLoading ? dict.createPost.saving : (
              <>{isEditMode ? dict.createPost.save : (dict.createPost.post || "Đăng bảng tin")} <Send size={18} strokeWidth={2} /></>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

export default CreatePostPage
