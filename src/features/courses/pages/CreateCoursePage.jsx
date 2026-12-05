import React, { useState, useRef, useEffect, useMemo } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { useLanguage } from "@/shared/context/LanguageContext"
import { toast } from "react-hot-toast"
import { Editor } from "@tinymce/tinymce-react"
import { useTheme } from "@/shared/context/ThemeContext"
import { getTinyMceThemeInit } from "@/shared/utils/tinymceTheme"
import {
  Upload,
  ChevronDown,
  Trash2,
  ArrowLeft
} from "lucide-react"

import {
  useCreateCourseMutation,
  useGetCourseDetailQuery,
  useUpdateCourseMutation,
  useDeleteCourseMutation
} from "@/store/api/coursesApi"
import { useGetInstructorProfileQuery } from "@/store/api/instructorApi"
import Breadcrumb from "@/shared/components/ui/navigation/Breadcrumb"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import Dropdown from "@/shared/components/ui/Dropdown"
import { getInstructorFormLanguages, getLocalizedLanguageName } from "../data/courseFormOptions"
import { getSafeMediaUrl } from "../utils/courseUtils"
import { getSafeRasterImageUrl } from "@/shared/utils/imageUtils"
import {
  useFormDirtyState,
  useUnsavedChangesGuard,
} from "@/shared/hooks/useUnsavedChangesGuard"

const CreateCoursePage = () => {
  const { t } = useLanguage()
  const { isDark, resolvedTheme } = useTheme()
  const c = t.courses || {}
  const cc = c.createCourse || {}
  const navigate = useNavigate()
  const { id } = useParams()
  const isEditMode = !!id
  const formInstanceKey = isEditMode ? `edit:${String(id)}` : "create"
  const fileInputRef = useRef(null)
  const imageReaderRef = useRef(null)
  const submitGuardRef = useRef(false)
  const previousFormInstanceKeyRef = useRef(null)
  const hydratedCourseKeyRef = useRef(null)

  const { data: instructorProfileData } = useGetInstructorProfileQuery()
  const instructorProfile = instructorProfileData?.data || instructorProfileData

  const [createCourse, { isLoading: isCreating }] = useCreateCourseMutation()
  const [updateCourse, { isLoading: isUpdating }] = useUpdateCourseMutation()
  const {
    currentData: courseDetailResponse,
    isLoading: isDetailsLoading,
    isFetching: isDetailsFetching,
    error: detailsError,
    refetch: refetchDetails,
  } = useGetCourseDetailQuery(id, { skip: !isEditMode })
  const [deleteCourse, { isLoading: isDeleting }] = useDeleteCourseMutation()

  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [showClearModal, setShowClearModal] = useState(false)
  const [errors, setErrors] = useState({})



  useEffect(() => () => {
    imageReaderRef.current?.abort()
  }, [])

  const handleDeleteCourse = async () => {
    if (!id || isDeleting) return
    try {
      await deleteCourse(id).unwrap()
      toast.success(c.courseDetail?.toastDeleteSuccess || "Course deleted successfully!")
      navigate("/workspace/courses")
    } catch {
      toast.error(c.courseDetail?.toastDeleteFailed || "Failed to delete course!")
    } finally {
      setShowDeleteModal(false)
    }
  }

  const languagesList = useMemo(
    () => getInstructorFormLanguages(instructorProfile),
    [instructorProfile]
  )

  // Form states
  const [avatar, setAvatar] = useState(null)
  const [avatarPreview, setAvatarPreview] = useState("")
  const [failedPreview, setFailedPreview] = useState(null)
  const safeAvatarPreviewUrl = getSafeRasterImageUrl(avatarPreview)
  const thumbnailError =
    Boolean(safeAvatarPreviewUrl) && failedPreview === safeAvatarPreviewUrl
  const [courseName, setCourseName] = useState("")
  const [selectedLanguage, setSelectedLanguage] = useState("")
  const [description, setDescription] = useState("")

  const formSnapshot = useMemo(
    () => ({
      courseName,
      selectedLanguage,
      description,
      avatarName: avatar?.name || "",
      avatarPreview,
    }),
    [courseName, selectedLanguage, description, avatar, avatarPreview],
  )
  const isFormHydrated =
    !isEditMode || hydratedCourseKeyRef.current === formInstanceKey
  const isDirty = useFormDirtyState(formSnapshot, {
    ready: isFormHydrated,
    resetKey: formInstanceKey,
  })
  const { confirmLeave } = useUnsavedChangesGuard(isDirty, {
    enabled: !isCreating && !isUpdating && !isDeleting,
    message:
      cc.unsavedChangesPrompt ||
      "Bạn có thay đổi chưa lưu. Nếu rời khỏi trang, các thay đổi sẽ bị mất.",
  })
  const labelCourseAction = isEditMode
    ? (cc.updateCourse || "Cập nhật khóa học")
    : (cc.title || c.createCourseTitle || "Tạo khóa học")
  const labelCourseInfoTitle = isEditMode
    ? (cc.updateCourseInfo || "Thông tin khóa học cập nhật")
    : (c.courseInfoTitle || "Thông tin khóa học")

  const clearError = (fieldName) => {
    if (errors[fieldName]) {
      setErrors((prev) => ({ ...prev, [fieldName]: false }))
    }
  }

  // Populate data when in edit mode
  useEffect(() => {
    if (previousFormInstanceKeyRef.current !== formInstanceKey) {
      previousFormInstanceKeyRef.current = formInstanceKey
      hydratedCourseKeyRef.current = null
      submitGuardRef.current = false
      imageReaderRef.current?.abort()
      imageReaderRef.current = null
      setShowDeleteModal(false)
      setShowClearModal(false)
      setErrors({})
      setAvatar(null)
      setAvatarPreview("")
      setCourseName("")
      setSelectedLanguage("")
      setDescription("")
    }

    if (
      isEditMode
      && courseDetailResponse
      && hydratedCourseKeyRef.current !== formInstanceKey
    ) {
      const course = courseDetailResponse.data || courseDetailResponse
      if (
        !course
        || typeof course !== "object"
        || Array.isArray(course)
        || !course.id
      ) {
        return
      }

      hydratedCourseKeyRef.current = formInstanceKey
      imageReaderRef.current?.abort()
      imageReaderRef.current = null
      setAvatar(null)
      setCourseName(course.title || course.name || "")

      const matchedLang = languagesList.find(
        (l) => (l.name || "").trim().toLowerCase() === (course.language || "").trim().toLowerCase()
      )
      const langName = matchedLang ? matchedLang.name : (course.language || "")
      setSelectedLanguage(langName)

      setDescription(course.description || "")
      setAvatarPreview(getSafeMediaUrl(course.thumbnailUrl) || "")
    }
  }, [courseDetailResponse, formInstanceKey, isEditMode, languagesList])

  // Handlers
  const handleAvatarClick = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (file) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        toast.error(cc.toastInvalidImage || "Choose a JPG, PNG, or WebP image.")
        e.target.value = ""
        return
      }
      if (file.size > 5 * 1024 * 1024) {
        toast.error(cc.avatarDesc2 || c.avatarDesc2 || "Kích cỡ dưới 5MB")
        e.target.value = ""
        return
      }
      setAvatar(file)
      clearError("avatar")
      imageReaderRef.current?.abort()
      const reader = new FileReader()
      imageReaderRef.current = reader
      reader.onloadend = () => {
        if (typeof reader.result === "string") {
          setAvatarPreview(reader.result)
        }
        imageReaderRef.current = null
      }
      reader.onerror = () => {
        imageReaderRef.current = null
        toast.error(cc.toastImageReadFail || "The selected image could not be read.")
      }
      reader.readAsDataURL(file)
      e.target.value = ""
    }
  }

  const resetFormInputs = () => {
    setAvatar(null)
    setAvatarPreview("")
    setCourseName("")
    setSelectedLanguage("")
    setDescription("")
    setErrors({})
  }

  const handleClear = () => {
    setShowClearModal(true)
  }

  const handleConfirmClear = () => {
    resetFormInputs()
    setShowClearModal(false)
    toast.success(cc.toastClearSuccess || "Cleared form inputs")
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitGuardRef.current || isCreating || isUpdating) return

    const newErrors = {}
    if (!courseName.trim()) {
      newErrors.courseName = true
    }
    if (!selectedLanguage) {
      newErrors.selectedLanguage = true
    }

    const plainTextDesc = description ? description.replace(/<[^>]*>/g, " ").trim() : ""
    const descriptionWordCount = plainTextDesc
      ? plainTextDesc.split(/\s+/).filter(Boolean).length
      : 0
    if (descriptionWordCount > 150) {
      newErrors.description = true
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      if (newErrors.courseName) {
        toast.error(cc.enterCourseNameToast || cc.toastEnterCourseName || "Vui lòng điền tên khóa học!")
      } else if (newErrors.selectedLanguage) {
        toast.error(cc.selectLanguageToast || cc.toastSelectLanguage || "Vui lòng chọn ngôn ngữ!")
      } else if (newErrors.description) {
        toast.error(cc.descriptionTooLong || "The description cannot exceed 150 words.")
      }
      return
    }

    setErrors({})
    submitGuardRef.current = true
    try {
      const payload = {
        title: courseName.trim(),
        language: selectedLanguage,
        levels: [],
        description,
        thumbnailUrl: avatar || avatarPreview || "",
      }

      if (isEditMode) {
        await updateCourse({ id, data: payload }).unwrap()
        toast.success(cc.toastUpdateSuccess || "Course updated successfully!")
      } else {
        await createCourse(payload).unwrap()
        toast.success(cc.toastCreateSuccess || c.createSuccess || "Course created successfully!")
      }

      navigate("/workspace/courses")
    } catch (err) {
      const errData = err?.data
      const errCode = errData?.errorCode || errData?.code || errData?.error
      const errMsg = errData?.message || errData?.detail || errData?.title || ""

      const isLanguageNotAllowed =
        errCode === "LANGUAGE_NOT_ALLOWED" ||
        (typeof errMsg === "string" && (errMsg.includes("LANGUAGE_NOT_ALLOWED") || errMsg.toLowerCase().includes("language not allowed"))) ||
        (typeof errCode === "string" && errCode.includes("LANGUAGE_NOT_ALLOWED"))

      const isValidationError =
        errCode === "VALIDATION_ERROR" ||
        errMsg === "VALIDATION_ERROR" ||
        (typeof errMsg === "string" && errMsg.includes("VALIDATION_ERROR")) ||
        errMsg === "One or more validation errors occurred."

      let displayMessage
      if (isLanguageNotAllowed) {
        displayMessage = cc.languageNotAllowed || "The selected language or level is not allowed according to your instructor profile."
      } else if (isValidationError) {
        displayMessage = cc.validationErrorToast || "Thông tin khóa học chưa hợp lệ. Vui lòng kiểm tra lại thông tin đã nhập!"
      } else if (typeof errMsg === "string" && errMsg.trim().length > 0 && !errMsg.includes("Unexpected") && !errMsg.includes("Missing")) {
        displayMessage = errMsg
      } else {
        displayMessage = isEditMode
          ? (cc.toastUpdateFailed || "Course update failed!")
          : (cc.toastCreateFailed || "Course creation failed!")
      }

      toast.error(displayMessage)
    } finally {
      submitGuardRef.current = false
    }
  }

  if (
    isEditMode
    && (
      isDetailsLoading
      || (isDetailsFetching && courseDetailResponse === undefined)
    )
  ) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#990011] dark:border-[#FF6B6B]"></div>
      </div>
    )
  }

  const courseDetails = courseDetailResponse?.data || courseDetailResponse
  const hasMalformedDetails = (
    isEditMode
    && (
      !courseDetails
      || typeof courseDetails !== "object"
      || Array.isArray(courseDetails)
      || !courseDetails.id
    )
  )
  if (detailsError || hasMalformedDetails) {
    return (
      <div role="alert" className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400 p-4 rounded-xl text-sm font-semibold flex flex-col items-start gap-3">
        <span>{cc.loadFailed || "The course form could not be loaded. Please try again."}</span>
        <button type="button" onClick={refetchDetails} className="rounded-xl bg-[#990011] dark:bg-[#B20514] hover:bg-[#80000e] dark:hover:bg-[#990011] px-4 py-2 text-xs font-bold text-white">
          {cc.retry || "Try again"}
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 pb-24 sm:pb-28 text-[#2e2e2e] dark:text-gray-200 flex-1">

      {/* ─── Breadcrumb ─── */}
      <Breadcrumb
        items={[
          { label: c.title || "Khóa học của tôi", onClick: () => confirmLeave(() => navigate("/workspace/courses")) },
          { label: labelCourseAction },
        ]}
      />

      {/* ─── Header ─── */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => confirmLeave(() => navigate(-1))}
          className="p-2.5 border border-border dark:border-[#3F3F3F] hover:bg-gray-100/80 dark:hover:bg-[#2A2A2A] text-gray-600 dark:text-gray-300 rounded-xl transition-all cursor-pointer shadow-sm flex items-center justify-center"
          title={t.back || t.common?.back || "Quay lại"}
        >
          <ArrowLeft size={18} />
        </button>
        <h1 className="text-2xl font-bold tracking-tight text-gray-950 dark:text-white">
          {labelCourseAction}
        </h1>
      </div>

      {/* ─── Form Container ─── */}
      <form onSubmit={handleSubmit} className="bg-white dark:bg-[#1A1A1A] rounded-2xl p-6 sm:p-8 border border-border dark:border-[#3F3F3F] shadow-sm flex flex-col gap-6 flex-1">

        <h2 className="text-lg font-bold text-gray-900 dark:text-white border-b border-border dark:border-[#3F3F3F] pb-3">
          {labelCourseInfoTitle}
        </h2>

        {/* ─── 2-Column Split Layout ─── */}
        <div className="flex flex-col xl:flex-row gap-8 items-start flex-1">

          {/* Left Column: Course Avatar / Thumbnail Card */}
          <div className="w-full xl:w-72 shrink-0 flex flex-col gap-2.5">
            <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
              {cc.avatarLabel || c.avatarLabel || "Ảnh đại diện khóa học"}
            </label>

            <div
              onClick={handleAvatarClick}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault()
                  handleAvatarClick()
                }
              }}
              role="button"
              tabIndex={0}
              className="group relative w-full aspect-[4/3] rounded-xl border border-dashed border-border dark:border-[#3F3F3F] hover:border-gray-300 dark:hover:border-gray-500 bg-gray-50/50 dark:bg-[#222222]/50 hover:bg-gray-100/50 dark:hover:bg-[#222222] flex flex-col items-center justify-center cursor-pointer transition-all duration-200 overflow-hidden shadow-sm"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleFileChange}
              />
              {safeAvatarPreviewUrl && !thumbnailError ? (
                <div className="relative w-full h-full">
                  <img
                    src={safeAvatarPreviewUrl}
                    alt="Course Thumbnail"
                    onError={() => setFailedPreview(safeAvatarPreviewUrl)}
                    className="w-full h-full object-cover transition-transform group-hover:scale-105 duration-300"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center gap-2 text-white font-semibold text-xs transition-opacity p-4 text-center">
                    <div className="flex items-center gap-1.5 bg-black/70 px-3 py-1.5 rounded-lg backdrop-blur-sm hover:bg-black/90 transition-colors">
                      <Upload size={14} />
                      <span>{cc.changeImage || "Thay đổi ảnh"}</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setAvatar(null)
                        setAvatarPreview("")
                      }}
                      className="px-2.5 py-1.5 bg-red-600/90 hover:bg-red-600 rounded-lg transition-colors text-white text-xs font-medium flex items-center gap-1"
                    >
                      <Trash2 size={13} />
                      <span>{cc.removeImage || "Xóa ảnh"}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2 p-4 text-center">
                  <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#2A2A2A] border border-border dark:border-[#3F3F3F] shadow-sm flex items-center justify-center text-gray-400 dark:text-gray-400 group-hover:text-[#990011] dark:group-hover:text-[#FF6B6B] group-hover:scale-105 transition-all">
                    <Upload size={18} />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-gray-800 dark:text-gray-200">
                      {cc.avatarDesc1 || c.avatarDesc1 || "Kéo & thả hoặc bấm để chọn ảnh"}
                    </p>
                    <p className="text-[11px] text-gray-600 dark:text-neutral-400 font-medium">
                      {cc.avatarDesc2 || c.avatarDesc2 || "PNG, JPG, WEBP (tối đa 5MB)"}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <p className="text-[11px] text-gray-600 dark:text-neutral-400 font-medium text-center">
              {cc.avatarHint || "Khuyên dùng hình ảnh tỉ lệ 4:3 sắc nét để hiển thị tối ưu nhất."}
            </p>
          </div>

          {/* Right Column: Form Inputs */}
          <div className="flex-1 w-full flex flex-col gap-5 h-full">

            {/* Course Name */}
            <div className="flex flex-col gap-2">
              <label htmlFor="course-name" className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                {cc.courseNameLabel || c.courseNameLabel || "Tên khóa học"} <span className="text-[#990011] dark:text-[#FF6B6B]">*</span>
              </label>
              <input
                id="course-name"
                type="text"
                value={courseName}
                aria-invalid={Boolean(errors.courseName)}
                aria-describedby={errors.courseName ? "course-name-error" : undefined}
                onChange={(e) => {
                  setCourseName(e.target.value)
                  clearError("courseName")
                }}
                placeholder={cc.courseNamePlaceholder || c.courseNamePlaceholder || "Nhập tên khóa học..."}
                className={`w-full h-11 px-4 bg-white dark:bg-[#222222] border ${errors.courseName ? "border-red-500 ring-2 ring-red-200 dark:ring-red-900/30" : "border-border dark:border-[#3F3F3F] hover:border-gray-300 dark:hover:border-gray-600 focus:border-[#990011] dark:focus:border-[#FF6B6B]"} outline-none rounded-xl text-sm font-semibold text-gray-800 dark:text-gray-100 transition-all placeholder:text-gray-400 dark:placeholder:text-gray-500`}
              />
              {errors.courseName && (
                <p id="course-name-error" role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
                  {cc.courseNameRequired || "Vui lòng nhập tên khóa học."}
                </p>
              )}
            </div>

            {/* Language */}
            <div className="flex flex-col gap-2">
              <label htmlFor="course-language" className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                {cc.languageLabel || c.languageLabel || "Ngôn ngữ"} <span className="text-[#990011] dark:text-[#FF6B6B]">*</span>
              </label>
              <Dropdown
                options={languagesList.map((lang) => ({
                  value: lang.name,
                  label: getLocalizedLanguageName(lang.name, t),
                }))}
                value={selectedLanguage}
                onChange={(val) => {
                  setSelectedLanguage(val)
                  clearError("selectedLanguage")
                }}
                placeholder={cc.languagePlaceholder || c.languagePlaceholder || "—"}
                dropdownClassName="w-full"
                placement="down"
                trigger={(isOpen, selectedOption, toggle) => (
                  <button
                    id="course-language"
                    type="button"
                    onClick={toggle}
                    aria-invalid={Boolean(errors.selectedLanguage)}
                    aria-describedby={errors.selectedLanguage ? "course-language-error" : undefined}
                    className={`w-full h-11 px-3.5 rounded-xl flex items-center justify-between gap-2 transition bg-gray-50/50 dark:bg-[#222222] border text-gray-800 dark:text-gray-200 hover:bg-gray-100/50 dark:hover:bg-[#2A2A2A] cursor-pointer text-sm font-medium ${errors.selectedLanguage ? "border-red-500 ring-2 ring-red-200 dark:ring-red-900/30" : "border-border dark:border-[#3F3F3F]"
                      }`}
                  >
                    <span className={selectedLanguage ? "text-gray-900 dark:text-white font-medium" : "text-gray-400 dark:text-gray-400 font-normal"}>
                      {getLocalizedLanguageName(selectedLanguage, t) || (cc.languagePlaceholder || c.languagePlaceholder || "—")}
                    </span>
                    <ChevronDown size={16} className={`text-gray-400 dark:text-gray-400 shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                )}
              />
              {errors.selectedLanguage && (
                <p id="course-language-error" role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
                  {cc.languageRequired || "Vui lòng chọn ngôn ngữ."}
                </p>
              )}
            </div>

            {/* Description TinyMCE Editor */}
            <div className="flex flex-col gap-2 flex-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  {cc.descriptionLabel || c.descriptionLabel || "Mô tả khóa học (tùy chọn)"}
                </label>
                <span className="text-xs text-gray-600 dark:text-neutral-400 font-medium">
                  {cc.descriptionLimitNote || c.descriptionLimitNote || "Nội dung không quá 150 từ"}
                </span>
              </div>
              <Editor
                key={`tinymce-${resolvedTheme}`}
                tinymceScriptSrc="/tinymce/tinymce.min.js"
                value={description}
                onEditorChange={(newContent) => {
                  setDescription(newContent)
                  clearError("description")
                }}
                init={{
                  height: 250,
                  menubar: false,
                  statusbar: false,
                  plugins: ["autolink", "lists", "link", "charmap", "emoticons"],
                  toolbar:
                    "bold italic underline strikethrough | emoticons link | bullist numlist | removeformat",
                  placeholder: cc.descriptionPlaceholder || c.descriptionPlaceholder || "Nhập thông tin mô tả tổng quan về khóa học...",
                  ...getTinyMceThemeInit(isDark),
                }}
              />
              {errors.description && (
                <p id="course-description-error" role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
                  {cc.descriptionTooLong || "Mô tả không được vượt quá 150 từ."}
                </p>
              )}
            </div>

          </div>

        </div>

        {/* ─── Action Buttons ─── */}
        <div className="mb-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-6 border-t border-border dark:border-[#3F3F3F] mt-auto w-full">
          {/* Secondary / auxiliary actions (Delete & Clear) */}
          <div className="flex items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
            {isEditMode && (
              <PillButton
                type="button"
                variant="outline"
                onClick={() => setShowDeleteModal(true)}
                disabled={isDeleting}
                className="flex-1 sm:flex-initial !border-red-500 !text-red-600 dark:!text-red-400 hover:!bg-red-50 dark:hover:!bg-red-950/30 whitespace-nowrap"
              >
                <Trash2 size={16} />
                <span>{c.courseDetail?.deleteCourse || "Xóa khóa học"}</span>
              </PillButton>
            )}
            <PillButton
              type="button"
              variant="secondary"
              onClick={handleClear}
              className={`${isEditMode ? "flex-1 sm:flex-initial" : "w-full sm:w-auto"} whitespace-nowrap`}
            >
              {cc.clear || c.clearBtn || "Làm mới"}
            </PillButton>
          </div>

          {/* Primary Action Button (Bottom on mobile) */}
          <PillButton
            type="submit"
            variant="primary"
            disabled={isCreating || isUpdating}
            className="w-full sm:w-auto whitespace-nowrap"
          >
            {labelCourseAction}
          </PillButton>
        </div>

      </form>

      <ConfirmationModal
        open={showDeleteModal}
        onClose={() => {
          if (!isDeleting) setShowDeleteModal(false)
        }}
        onConfirm={handleDeleteCourse}
        isPending={isDeleting}
        title={c.courseDetail?.deleteCourse || "Xóa khóa học"}
        message={c.courseDetail?.confirmDeleteCourse || "Bạn có chắc chắn muốn xóa khóa học này? Tất cả các lớp học liên quan cũng sẽ bị ảnh hưởng."}
        confirmText={c.courseDetail?.deleteCourse || "Xóa"}
        cancelText={c.createClass?.cancel || t.cancel || t.common?.cancel || "Hủy"}
      />

      <ConfirmationModal
        open={showClearModal}
        onClose={() => setShowClearModal(false)}
        onConfirm={handleConfirmClear}
        title={cc.clear || c.clearBtn || "Làm mới"}
        message={c.deleteConfirm || "Bạn có chắc chắn muốn xóa tất cả thông tin đã điền?"}
        confirmText={cc.clear || c.clearBtn || "Làm mới"}
        cancelText={c.createClass?.cancel || t.cancel || t.common?.cancel || "Hủy"}
      />
    </div>
  )
}

export default CreateCoursePage
