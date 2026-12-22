import React, { useState, useRef, useEffect, useMemo } from "react"
import { Editor } from "@tinymce/tinymce-react"
import {
  Image,
  Video,
  Globe,
  Lock,
  Users,
  ChevronDown,
  FileText,
  AlertCircle,
} from "lucide-react"

import Dropdown from "@/shared/components/ui/Dropdown"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import TextInput from "@/shared/components/ui/inputs/TextInput"
import Modal from "@/shared/components/ui/Modal"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import LoadingSpinner from "@/shared/components/ui/indicators/LoadingSpinner"
import Avatar from "@/shared/components/ui/Avatar"
import PostEditorPreviews from "./PostEditorPreviews"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTheme } from "@/shared/context/ThemeContext"
import { useAuth } from "@/features/auth/hooks/useAuth"
import { getTinyMceThemeInit } from "@/shared/utils/tinymceTheme"
import { toast } from "react-hot-toast"
import { China, Japan, UK, VietNam } from "@/shared/assets/icons/flags"
import { getCommunityName } from "@/features/news/utils/newsUtils"
import {
  MAX_POST_FILES,
  MAX_POST_FILE_SIZE_MB,
  MAX_POST_TOTAL_SIZE_BYTES,
  validatePostFiles,
} from "@/features/profile/utils/postFileValidation"

const COMMUNITY_VALUES = ["All", "English", "Chinese", "Japanese", "Vietnamese"]

const COMMUNITY_BY_ID = {
  0: "All",
  1: "English",
  2: "Chinese",
  3: "Japanese",
  4: "Vietnamese",
}

const COMMUNITY_FLAGS = {
  English: UK,
  Chinese: China,
  Japanese: Japan,
  Vietnamese: VietNam,
}

const normalizeCommunity = (value) => {
  if (value === null || value === undefined) return null
  if (typeof value === "number") return COMMUNITY_BY_ID[value] || null

  const raw = String(value).trim()
  if (!raw) return null
  if (raw.toLowerCase() === "all" || raw === "0") return "All"
  if (/^\d+$/.test(raw)) return COMMUNITY_BY_ID[Number(raw)] || null

  const canonical = getCommunityName(raw)
  return COMMUNITY_VALUES.includes(canonical) ? canonical : null
}

const resolveInitialCommunity = (initial, isEditMode = false) => {
  const normalizedInitial = normalizeCommunity(initial)
  // Edit mode keeps the post's own community (including "All"); a new post
  // falls back to the community currently being viewed instead of "All".
  if (normalizedInitial && (isEditMode || normalizedInitial !== "All")) {
    return normalizedInitial
  }

  const localLang =
    typeof localStorage !== "undefined"
      ? localStorage.getItem("communityLanguage")
      : null
  const normalizedLocal = normalizeCommunity(localLang)
  if (normalizedLocal && normalizedLocal !== "All") return normalizedLocal

  return "English"
}

// Keep the hint aligned with the enforced per-file limit even if a locale
// string is stale (e.g. an older "25MB" value).
const resolveFileLimitHint = (hint) =>
  (hint || `Tối đa ${MAX_POST_FILE_SIZE_MB}MB/tệp`).replace(
    /\d+(?:[.,]\d+)?/,
    String(MAX_POST_FILE_SIZE_MB),
  )

const getFileType = (file) => {
  if (file && file.type) {
    if (file.type.startsWith("image/")) return "Image"
    if (file.type.startsWith("video/")) return "Video"
  }
  // Keep the extension fallbacks aligned with `postFileValidation.js`
  // (`.rar` and other unsupported extensions never reach this point).
  if (file && file.name) {
    const ext = file.name.split(".").pop().toLowerCase()
    if (["jpg", "jpeg", "png", "gif", "webp"].includes(ext)) return "Image"
    if (["mp4", "mov", "webm"].includes(ext)) return "Video"
  }
  return "File"
}

// Normalize rich HTML into comparable plain text (used for dirty-draft
// detection and for the "content required" validation).
const normalizeContentText = (html) =>
  String(html || "")
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#160;/g, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim()

const PostEditorModal = ({
  isOpen,
  onClose,
  initialTitle = "",
  initialSlug = "",
  initialContent = "",
  initialPrivacy = "Public",
  initialLanguageCommunity = "All",
  initialMedias = [],
  initialFiles = [],
  shareMode = false,
  sharedPost = null,
  onSubmit,
  isSubmitting = false,
  isEditMode = false,
}) => {
  const { t } = useLanguage()
  const { isDark, resolvedTheme } = useTheme()
  const { user } = useAuth()

  const PRIVACY_OPTIONS = [
    {
      value: "Public",
      label: t.profile?.post?.editor?.privacy?.public || "Công khai",
      icon: <Globe />,
    },
    {
      value: "FriendsOnly",
      label: t.profile?.post?.editor?.privacy?.friendsOnly || "Bạn bè",
      icon: <Users />,
    },
    {
      value: "Private",
      label: t.profile?.post?.editor?.privacy?.private || "Chỉ mình tôi",
      icon: <Lock />,
    },
  ]

  const COMMUNITY_OPTIONS = useMemo(() => {
    const labels = {
      All: t.profile?.post?.editor?.allCommunities || "Tất cả cộng đồng",
      English: t.header?.countries?.english || "English",
      Chinese: t.header?.countries?.china || "Trung Quốc",
      Japanese: t.header?.countries?.japan || "Nhật Bản",
      Vietnamese: t.header?.countries?.vietnam || "Việt Nam",
    }

    const visibleCommunityValues = isEditMode
      ? COMMUNITY_VALUES
      : COMMUNITY_VALUES.filter((value) => value !== "All")

    return visibleCommunityValues.map((value) => ({
      value,
      label: labels[value],
      icon:
        value === "All" ? (
          <Globe className="h-4 w-4 shrink-0" />
        ) : (
          <span className="flex h-4 w-4 shrink-0 overflow-hidden rounded-full border border-border">
            <img
              src={COMMUNITY_FLAGS[value]}
              alt=""
              className="block h-full w-full object-cover"
            />
          </span>
        ),
    }))
  }, [isEditMode, t])

  const shareOriginalIsFriendsOnly = ["2", "friendsonly"].includes(
    String(sharedPost?.privacy ?? "").toLowerCase(),
  )
  const availablePrivacyOptions =
    shareMode && shareOriginalIsFriendsOnly
      ? PRIVACY_OPTIONS.filter((option) => option.value !== "Public")
      : PRIVACY_OPTIONS

  const [title, setTitle] = useState(initialTitle)
  const [content, setContent] = useState(initialContent)
  const [privacy, setPrivacy] = useState(initialPrivacy)
  const [existingMedias, setExistingMedias] = useState(initialMedias)
  const [removedMediaIds, setRemovedMediaIds] = useState([])
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState("")
  const [isDiscardOpen, setIsDiscardOpen] = useState(false)
  const [languageCommunity, setLanguageCommunity] = useState(() =>
    resolveInitialCommunity(initialLanguageCommunity, isEditMode),
  )
  const [files, setFiles] = useState([])
  const imageInputRef = useRef(null)
  const videoInputRef = useRef(null)
  const documentInputRef = useRef(null)

  // Track files in a ref to clean up object URLs on unmount
  const filesRef = useRef(files)
  useEffect(() => {
    filesRef.current = files
  }, [files])

  useEffect(() => {
    return () => {
      filesRef.current.forEach((item) => {
        if (item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl)
        }
      })
    }
  }, [])

  const existingMediasBytes = useMemo(
    () =>
      (existingMedias || []).reduce(
        (total, media) =>
          total + Number(media?.fileSize ?? media?.FileSize ?? 0),
        0,
      ),
    [existingMedias],
  )

  const addedFilesBytes = useMemo(
    () => files.reduce((total, item) => total + (item.file?.size || 0), 0),
    [files],
  )

  const totalAttachmentBytes = existingMediasBytes + addedFilesBytes
  const attachmentQuotaText = useMemo(() => {
    const template =
      t.profile?.post?.editor?.attachmentsQuota ||
      "{count} / {max} tệp • {size} / {total} MB"
    const sizeMb = (totalAttachmentBytes / (1024 * 1024)).toFixed(1)
    return template
      .replace("{count}", String(files.length + existingMedias.length))
      .replace("{max}", String(MAX_POST_FILES))
      .replace("{size}", sizeMb)
      .replace(
        "{total}",
        String(Math.round(MAX_POST_TOTAL_SIZE_BYTES / (1024 * 1024))),
      )
  }, [
    files.length,
    existingMedias.length,
    totalAttachmentBytes,
    t.profile?.post?.editor?.attachmentsQuota,
  ])

  const authorName =
    user?.fullName ||
    user?.username ||
    user?.email?.split("@")[0] ||
    t.profile?.post?.editor?.authorFallback ||
    "CatSpeak"
  const authorAvatarUrl = user?.avatarImageUrl || ""
  const selectedCommunityLabel =
    COMMUNITY_OPTIONS.find((option) => option.value === languageCommunity)
      ?.label || languageCommunity
  const selectedPrivacyLabel =
    PRIVACY_OPTIONS.find((option) => option.value === privacy)?.label || privacy
  const scopeHint = (
    t.profile?.post?.editor?.scopeHint ||
    "Hiển thị trong cộng đồng {community} · {privacy}"
  )
    .replace("{community}", selectedCommunityLabel)
    .replace("{privacy}", selectedPrivacyLabel)

  // Any user-initiated edit that would be lost when the modal closes.
  const hasUnsavedChanges = useMemo(() => {
    if (!isOpen) return false
    if (title !== initialTitle) return true
    if (normalizeContentText(content) !== normalizeContentText(initialContent))
      return true
    if (files.length > 0) return true
    if (removedMediaIds.length > 0) return true
    if (privacy !== initialPrivacy) return true
    if (
      languageCommunity !==
      resolveInitialCommunity(initialLanguageCommunity, isEditMode)
    )
      return true
    return false
  }, [
    isOpen,
    title,
    initialTitle,
    content,
    initialContent,
    files.length,
    removedMediaIds.length,
    privacy,
    initialPrivacy,
    languageCommunity,
    initialLanguageCommunity,
    isEditMode,
  ])

  // Sync state when the modal transitions to open to avoid flickering /
  // constant recreation of object URLs.
  useEffect(() => {
    if (isOpen) {
      setTitle(initialTitle)
      setContent(initialContent)
      setPrivacy(initialPrivacy)
      setLanguageCommunity(
        resolveInitialCommunity(initialLanguageCommunity, isEditMode),
      )
      setExistingMedias(initialMedias)
      setRemovedMediaIds([])
      setErrors({})
      setSubmitError("")
      setIsDiscardOpen(false)

      if (initialFiles && initialFiles.length > 0) {
        const initialExistingBytes = (initialMedias || []).reduce(
          (total, media) =>
            total + Number(media?.fileSize ?? media?.FileSize ?? 0),
          0,
        )
        const validation = validatePostFiles(
          initialFiles,
          (initialMedias || []).length,
          initialExistingBytes,
          t,
        )
        if (!validation.isValid) {
          toast.error(validation.error)
          setFiles([])
        } else {
          const mapped = initialFiles.map((file) => {
            const type = getFileType(file)
            return {
              file,
              type,
              previewUrl:
                type === "Image" || type === "Video"
                  ? URL.createObjectURL(file)
                  : null,
            }
          })
          setFiles(mapped)
        }
      } else {
        setFiles([])
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  const handleTitleChange = (e) => {
    setTitle(e.target.value)
    if (errors.Title || errors.title) {
      setErrors((prev) => ({ ...prev, Title: null, title: null }))
    }
    if (submitError) setSubmitError("")
  }

  const handleEditorChange = (newContent) => {
    setContent(newContent)
    if (errors.Content || errors.content) {
      setErrors((prev) => ({ ...prev, Content: null, content: null }))
    }
    if (submitError) setSubmitError("")
  }

  const handleFileChange = (e) => {
    const incomingFiles = e.target.files
      ? Array.from(e.target.files)
      : []

    // Reset immediately so selecting the same file again still fires onChange.
    e.target.value = ""

    if (incomingFiles.length === 0) return

    const currentCount = files.length + existingMedias.length
    const currentTotalBytes = addedFilesBytes + existingMediasBytes
    const validation = validatePostFiles(
      incomingFiles,
      currentCount,
      currentTotalBytes,
      t,
    )

    if (!validation.isValid) {
      toast.error(validation.error)
      return
    }

    const newFiles = incomingFiles.map((file) => {
      const type = getFileType(file)
      return {
        file,
        type,
        previewUrl:
          type === "Image" || type === "Video"
            ? URL.createObjectURL(file)
            : null,
      }
    })
    setFiles((prev) => [...prev, ...newFiles])
    if (errors.Content || errors.content) {
      setErrors((prev) => ({ ...prev, Content: null, content: null }))
    }
  }

  const removeFile = (index) => {
    setFiles((prev) => {
      const item = prev[index]
      if (item && item.previewUrl) {
        URL.revokeObjectURL(item.previewUrl)
      }
      return prev.filter((_, i) => i !== index)
    })
  }

  const removeExistingMedia = (mediaId) => {
    setExistingMedias((prev) => prev.filter((m) => m.postMediaId !== mediaId))
    setRemovedMediaIds((prev) => [...prev, mediaId])
  }

  const releaseDraft = () => {
    files.forEach((item) => {
      if (item.previewUrl) {
        URL.revokeObjectURL(item.previewUrl)
      }
    })
    setFiles([])
    setErrors({})
    setSubmitError("")
  }

  const handleCancelClick = () => {
    if (isSubmitting) return

    // Never silently throw away a draft: ask before discarding.
    if (hasUnsavedChanges) {
      setIsDiscardOpen(true)
      return
    }

    releaseDraft()
    onClose()
  }

  const handleConfirmDiscard = () => {
    setIsDiscardOpen(false)
    releaseDraft()
    onClose()
  }

  const handleSubmit = async () => {
    setSubmitError("")
    const validationErrors = {}

    // Strip HTML tags and common entities before checking for real text.
    const plainText = normalizeContentText(content)

    const hasMedia = files.length + existingMedias.length > 0

    // A post must contain either real text or at least one attachment. Title +
    // media is allowed; a completely empty draft is not.
    if (!shareMode && !plainText && !hasMedia) {
      validationErrors.Content =
        t.profile?.post?.editor?.contentRequired ||
        "Nội dung bài viết không được để trống."
    }

    if (!shareMode && !COMMUNITY_VALUES.includes(languageCommunity)) {
      validationErrors.LanguageCommunity =
        t.profile?.post?.editor?.communityRequired ||
        "Vui lòng chọn cộng đồng nơi hiển thị bài viết."
    }

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      if (validationErrors.LanguageCommunity && !validationErrors.Content) {
        setSubmitError(validationErrors.LanguageCommunity)
      }
      return
    }

    setErrors({})

    try {
      if (shareMode) {
        await onSubmit({ comment: content, privacy })
      } else {
        const formData = new FormData()
        formData.append("Title", title.trim() || "Untitled")
        formData.append(
          "Slug",
          isEditMode && initialSlug ? initialSlug : "post-" + Date.now(),
        )
        formData.append("Content", content)
        formData.append("Privacy", privacy)
        formData.append("LanguageCommunity", languageCommunity)

        const fileFieldName = isEditMode ? "NewFiles" : "Files"
        files.forEach((item) => {
          formData.append(fileFieldName, item.file)
        })

        if (isEditMode) {
          removedMediaIds.forEach((id) => {
            formData.append("RemovedMediaIds", id)
          })
        }

        await onSubmit(formData)
      }
    } catch (err) {
      console.error("Post submit error:", err)
      // Parse RFC 9110 / ASP.NET validation errors
      const apiErrors = err?.data?.errors || err?.errors
      let hasFieldErrors = false

      if (apiErrors && typeof apiErrors === "object") {
        const fieldErrors = {}
        for (const [key, msgs] of Object.entries(apiErrors)) {
          fieldErrors[key] = Array.isArray(msgs) ? msgs[0] : msgs
        }
        if (Object.keys(fieldErrors).length > 0) {
          setErrors(fieldErrors)
          hasFieldErrors = true
        }
      }

      // Only display the top banner if there are no specific field-level validation errors
      if (!hasFieldErrors) {
        const msg =
          err?.data?.title ||
          err?.data?.message ||
          err?.message ||
          t.profile?.post?.editor?.submitError ||
          "Đã có lỗi xảy ra. Vui lòng kiểm tra lại thông tin."
        setSubmitError(msg)
      }
    }
  }

  const renderFooter = () => (
    <div className="flex items-center justify-between w-full gap-2">
      {!shareMode && <div className="flex items-center gap-1 sm:gap-2 min-w-0">
        <input
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.gif,.webp,image/jpeg,image/png,image/gif,image/webp"
          className="hidden"
          ref={imageInputRef}
          onChange={handleFileChange}
        />
        <PillButton
          onClick={() => imageInputRef.current?.click()}
          variant="secondary-no-outline"
          aria-label={t.profile?.post?.editor?.photo || "Ảnh"}
          title={t.profile?.post?.editor?.photo || "Ảnh"}
          innerClassName="px-2.5 sm:px-4 gap-0 sm:gap-2 text-[#15803d] dark:text-emerald-400"
          startIcon={<Image className="w-5 h-5 text-[#15803d] dark:text-emerald-400" />}
        >
          <span className="hidden sm:inline">
            {t.profile?.post?.editor?.photo || "Ảnh"}
          </span>
        </PillButton>

        <input
          type="file"
          multiple
          accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm"
          className="hidden"
          ref={videoInputRef}
          onChange={handleFileChange}
        />
        <PillButton
          onClick={() => videoInputRef.current?.click()}
          variant="secondary-no-outline"
          aria-label={t.profile?.post?.editor?.video || "Video"}
          title={t.profile?.post?.editor?.video || "Video"}
          innerClassName="px-2.5 sm:px-4 gap-0 sm:gap-2 text-[#be123c] dark:text-rose-400"
          startIcon={<Video className="w-5 h-5 text-[#be123c] dark:text-rose-400" />}
        >
          <span className="hidden sm:inline">
            {t.profile?.post?.editor?.video || "Video"}
          </span>
        </PillButton>

        <input
          type="file"
          multiple
          accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip"
          className="hidden"
          ref={documentInputRef}
          onChange={handleFileChange}
        />
        <PillButton
          onClick={() => documentInputRef.current?.click()}
          variant="secondary-no-outline"
          aria-label={t.profile?.post?.editor?.document || "Tài liệu"}
          title={t.profile?.post?.editor?.document || "Tài liệu"}
          innerClassName="px-2.5 sm:px-4 gap-0 sm:gap-2 text-[#1d4ed8] dark:text-blue-400"
          startIcon={<FileText className="w-5 h-5 text-[#1d4ed8] dark:text-blue-400" />}
        >
          <span className="hidden sm:inline">
            {t.profile?.post?.editor?.document || "Tài liệu"}
          </span>
        </PillButton>
      </div>}

      <div className="flex items-center gap-2 shrink-0">
        <PillButton
          onClick={handleCancelClick}
          variant="secondary"
          disabled={isSubmitting}
        >
          {t.profile?.post?.editor?.cancel || "Hủy"}
        </PillButton>
        <PillButton
          onClick={handleSubmit}
          variant="primary"
          disabled={isSubmitting}
        >
          {isEditMode
            ? t.profile?.post?.editor?.saveChanges || "Lưu thay đổi"
            : shareMode
            ? t.profile?.post?.editor?.share || "Chia sẻ"
            : t.profile?.post?.editor?.post || "Đăng"}
        </PillButton>
      </div>
    </div>
  )

  return (
    <Modal
      open={isOpen}
      onClose={handleCancelClick}
      title={
        isEditMode
          ? t.profile?.post?.editor?.editTitle || "Chỉnh sửa bài viết"
          : shareMode
          ? t.profile?.post?.editor?.shareTitle || "Chia sẻ bài viết"
          : t.profile?.post?.editor?.createTitle || "Tạo bài viết"
      }
      className="md:max-w-2xl w-full bg-white dark:bg-[#1A1A1A] relative"
      bodyClassName="px-4 flex-1 overflow-y-auto"
      fullScreenOnMobile={true}
      footer={renderFooter()}
    >
      {/* Full Modal Loading Overlay */}
      {isSubmitting && (
        <div className="absolute inset-0 z-50 bg-white/80 dark:bg-[#1A1A1A]/80 backdrop-blur-[2px] flex flex-col items-center justify-center gap-3">
          <LoadingSpinner
            text={
              isEditMode
                ? t.profile?.post?.editor?.savingChanges ||
                  "Đang lưu thay đổi..."
                : shareMode
                  ? t.profile?.post?.editor?.sharingPost ||
                    "Đang chia sẻ bài viết..."
                  : t.profile?.post?.editor?.uploadingPost ||
                    "Đang đăng bài viết..."
            }
          />
        </div>
      )}

      <div className="flex flex-col gap-4">
        {submitError && (
          <div className="flex items-start gap-2.5 p-3.5 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl text-red-600 dark:text-red-400 text-sm animate-shake">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-medium">{submitError}</p>
            </div>
          </div>
        )}

        {/* Author header + audience scope hint */}
        <div className="flex items-center gap-3">
          <Avatar
            size={40}
            src={authorAvatarUrl}
            name={authorName}
            clickable={false}
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground dark:text-white">
              {authorName}
            </p>
            <p className="truncate text-xs text-secondary dark:text-[#AAAAAA]">
              {scopeHint}
            </p>
          </div>
        </div>

        {shareMode && sharedPost && (
          <div className="rounded-xl border border-border bg-neutral-50 dark:bg-neutral-900/50 p-3">
            <div className="flex items-center gap-2">
              <Avatar
                size={32}
                src={sharedPost.avatarUrl}
                name={sharedPost.authorName || "User"}
                clickable={false}
              />
              <p className="text-sm font-semibold text-foreground dark:text-white">
                {sharedPost.authorName || "User"}
              </p>
            </div>
            {sharedPost.title && (
              <p className="mt-2 text-sm font-semibold">{sharedPost.title}</p>
            )}
            {sharedPost.excerpt && (
              <p className="mt-1 text-sm text-secondary dark:text-neutral-300 line-clamp-3">
                {sharedPost.excerpt}
              </p>
            )}
          </div>
        )}

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] text-[#14171F] dark:text-neutral-300">
              {t.profile?.post?.editor?.privacyLabel || "Quyền riêng tư"}
            </span>
            <Dropdown
              options={availablePrivacyOptions}
              value={privacy}
              onChange={(val) => setPrivacy(val)}
              dropdownClassName="w-max max-w-[300px]"
              trigger={(isOpen, selectedOption, toggleOpen) => (
                <PillButton
                  type="button"
                  onClick={toggleOpen}
                  variant="secondary"
                  startIcon={selectedOption?.icon}
                  endIcon={
                    <ChevronDown
                      className={`transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
                    />
                  }
                >
                  {selectedOption
                    ? selectedOption.label
                    : t.profile?.post?.editor?.selectPrivacy ||
                      "Chọn quyền riêng tư"}
                </PillButton>
              )}
            />
          </div>

          {!shareMode && <div className="flex flex-col gap-0.5">
            <span className="text-[11px] text-[#14171F] dark:text-neutral-300">
              {t.profile?.post?.editor?.communityLabel || "Cộng đồng"}
              <span className="text-red-500 ml-0.5">*</span>
            </span>
            <Dropdown
              options={COMMUNITY_OPTIONS}
              value={languageCommunity}
              onChange={(val) => {
                setLanguageCommunity(val)
                if (errors.LanguageCommunity) {
                  setErrors((prev) => ({ ...prev, LanguageCommunity: null }))
                }
                if (submitError) setSubmitError("")
              }}
              dropdownClassName="w-max max-w-[300px]"
              trigger={(isOpen, selectedOption, toggleOpen) => (
                <PillButton
                  type="button"
                  onClick={toggleOpen}
                  variant="secondary"
                  startIcon={selectedOption?.icon}
                  endIcon={
                    <ChevronDown
                      className={`transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
                    />
                  }
                >
                  {selectedOption
                    ? selectedOption.label
                    : t.profile?.post?.editor?.selectCommunity ||
                      "Chọn cộng đồng"}
                </PillButton>
              )}
            />
            {(errors.LanguageCommunity || errors.languageCommunity) && (
              <span className="text-xs text-red-500 px-1 animate-shake">
                {errors.LanguageCommunity || errors.languageCommunity}
              </span>
            )}
          </div>}
        </div>

        {!shareMode && <TextInput
          label={t.profile?.post?.editor?.titleLabel || "Tiêu đề bài viết"}
          placeholder={
            t.profile?.post?.editor?.titlePlaceholder ||
            "Nhập tiêu đề bài viết..."
          }
          value={title}
          onChange={handleTitleChange}
          error={errors.Title || errors.title}
          variant="square"
        />}

        <div className="flex flex-col gap-1">
          <span className="text-xs text-[#14171F] dark:text-neutral-200">
            {shareMode
              ? t.profile?.post?.editor?.shareCommentLabel ||
                "Thêm bình luận (không bắt buộc)"
              : t.profile?.post?.editor?.contentLabel || "Nội dung bài viết"}
            {!shareMode && <span className="text-red-500 ml-0.5">*</span>}
          </span>
          <div
            className={`transition-all duration-200 ${
              errors.Content || errors.content
                ? "[&_.tox-tinymce]:!border-red-500 [&_.tox-tinymce]:!ring-1 [&_.tox-tinymce]:!ring-red-500"
                : ""
            }`}
          >
            <Editor
              key={`tinymce-${resolvedTheme}`}
              tinymceScriptSrc="/tinymce/tinymce.min.js"
              value={content}
              onEditorChange={handleEditorChange}
              init={{
                height: 240,
                menubar: false,
                statusbar: false,
                plugins: ["autolink", "lists", "link", "charmap", "emoticons"],
                toolbar:
                  "bold italic underline strikethrough | emoticons link | bullist numlist",
                placeholder: shareMode
                  ? t.profile?.post?.editor?.shareCommentPlaceholder ||
                    "Bạn muốn nói gì về bài viết này?"
                  : isEditMode
                  ? t.profile?.post?.editor?.editPlaceholder ||
                    "Chỉnh sửa bài viết..."
                  : t.profile?.post?.editor?.placeholder || "Bạn đang nghĩ gì?",
                ...getTinyMceThemeInit(isDark),
                setup: (editor) => {
                  editor.on("focus", () => {})
                },
              }}
            />
          </div>
          {(errors.Content || errors.content) && (
            <span className="text-xs text-red-500 px-1 animate-shake">
              {errors.Content || errors.content}
            </span>
          )}
        </div>

        {!shareMode && <div className="flex flex-col gap-2">
          <div className="flex items-start justify-between gap-3">
            <span className="text-xs font-medium text-[#14171F] dark:text-neutral-200">
              {t.profile?.post?.editor?.attachmentsLabel || "Tệp đính kèm"}
            </span>
            <div className="flex flex-col items-end gap-0.5 text-right">
              <span className="text-[11px] tabular-nums text-secondary dark:text-[#AAAAAA]">
                {attachmentQuotaText}
              </span>
              <span className="text-[11px] text-gray-400 dark:text-neutral-500">
                {resolveFileLimitHint(t.profile?.post?.editor?.fileLimitHint)}
              </span>
            </div>
          </div>
          <PostEditorPreviews
            files={files}
            existingMedias={existingMedias}
            removeFile={removeFile}
            removeExistingMedia={removeExistingMedia}
          />
        </div>}

        <ConfirmationModal
          open={isDiscardOpen}
          onClose={() => setIsDiscardOpen(false)}
          onConfirm={handleConfirmDiscard}
          title={t.profile?.post?.editor?.discardTitle || "Bỏ bản nháp?"}
          message={
            t.profile?.post?.editor?.discardMessage ||
            "Bạn có thay đổi chưa được lưu. Nếu đóng bây giờ, bản nháp sẽ bị mất."
          }
          cancelText={
            t.profile?.post?.editor?.discardCancel || "Tiếp tục chỉnh sửa"
          }
          confirmText={
            t.profile?.post?.editor?.discardConfirm || "Bỏ bản nháp"
          }
          confirmVariant="destructive"
        />
      </div>
    </Modal>
  )
}

export default PostEditorModal
