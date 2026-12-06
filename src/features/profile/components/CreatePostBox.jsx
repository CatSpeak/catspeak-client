import React, { useState, useRef } from "react"
import { Image, Video, FileText, PenSquare } from "lucide-react"
import FluentCard from "@/shared/components/ui/FluentCard"
import Avatar from "@/shared/components/ui/Avatar"
import LoadingSpinner from "@/shared/components/ui/indicators/LoadingSpinner"
import { useCreatePostMutation } from "@/store/api/social/profilePostsApi"
import { useAuth } from "@/features/auth/hooks/useAuth"
import { useGetUserProfileQuery } from "@/store/api/userApi"
import { useAuthModal } from "@/shared/context/AuthModalContext"
import { useLanguage } from "@/shared/context/LanguageContext"
import { toast } from "react-hot-toast"
import { getLocalizedCommunityName } from "@/features/news/utils/newsUtils"
import { validatePostFiles } from "@/features/profile/utils/postFileValidation"

// TinyMCE (PostEditorModal) must not be pulled into the feed bundle: it is only
// loaded the first time the user actually opens the composer.
const PostEditorModal = React.lazy(() => import("./PostEditorModal"))

const CreatePostBox = ({
  defaultCommunity = null,
  onPostCreated = null,
  className = "",
}) => {
  const { user, isAuthenticated } = useAuth()
  const { t } = useLanguage()
  const { openAuthModal } = useAuthModal()
  const { data: profileResponse } = useGetUserProfileQuery(undefined, {
    skip: !isAuthenticated,
  })
  const currentUser = profileResponse?.data ?? profileResponse ?? user

  const [isEditorOpen, setIsEditorOpen] = useState(false)
  const [initialFiles, setInitialFiles] = useState([])

  const triggerImageRef = useRef(null)
  const triggerVideoRef = useRef(null)
  const triggerFileRef = useRef(null)

  const [createPost, { isLoading: isCreating }] = useCreatePostMutation()

  const requireAuth = () => {
    if (isAuthenticated) return true
    openAuthModal("login")
    return false
  }

  const handleOpenEditorEmpty = () => {
    if (!requireAuth()) return
    setInitialFiles([])
    setIsEditorOpen(true)
  }

  const handleCloseEditor = () => {
    setIsEditorOpen(false)
    setInitialFiles([])
  }

  const handleTriggerFileChange = (e) => {
    if (!requireAuth()) {
      e.target.value = ""
      return
    }

    const selected = e.target.files ? Array.from(e.target.files) : []
    // Reset immediately so selecting the same file again still fires onChange.
    e.target.value = ""

    if (selected.length === 0) return

    // Validate BEFORE opening the modal so invalid files are rejected instantly.
    const validation = validatePostFiles(selected, 0, 0, t)
    if (!validation.isValid) {
      toast.error(validation.error)
      return
    }

    setInitialFiles(selected)
    setIsEditorOpen(true)
  }

  const handleCreatePost = async (formData) => {
    try {
      const res = await createPost(formData).unwrap()
      setIsEditorOpen(false)
      setInitialFiles([])

      const privacy = formData.get("Privacy")
      const targetCommunity = formData.get("LanguageCommunity")
      const communityLabel =
        privacy === "Public" && targetCommunity
          ? getLocalizedCommunityName(targetCommunity, t)
          : ""

      let successMsg =
        t.profile?.post?.editor?.createSuccess || "Đăng bài viết thành công!"

      if (communityLabel) {
        const template =
          t.profile?.post?.editor?.createSuccessCommunity ||
          "Đăng bài thành công tới cộng đồng {community}!"
        successMsg = template.replace("{community}", communityLabel)
      }

      toast.success(successMsg)
      onPostCreated?.(res)
    } catch (err) {
      // Never surface a raw stack trace to the user.
      const errorMsg =
        err?.data?.message ||
        err?.data?.title ||
        t.profile?.post?.editor?.submitError ||
        "Đã có lỗi xảy ra khi đăng bài. Vui lòng thử lại sau."
      toast.error(errorMsg)
      // Re-throw so the editor keeps its inline error state visible.
      throw err
    }
  }

  const triggerButtonClass =
    "flex-1 flex items-center justify-center gap-2 h-12 px-4 text-sm font-medium transition-colors duration-200 outline-none cursor-pointer"

  // ── Guest view ────────────────────────────────────────────────────
  // Signed-out visitors get a compact, welcoming CTA instead of a fake
  // composer with an empty "U" avatar and dead media buttons. Clicking it
  // keeps the existing login-modal redirect behaviour.
  if (!isAuthenticated) {
    return (
      <FluentCard
        padding="p-0"
        className={`flex flex-col overflow-hidden ${className}`}
      >
        <button
          type="button"
          onClick={handleOpenEditorEmpty}
          aria-label={
            t.profile?.home?.guestCtaAria || "Đăng nhập để chia sẻ bài viết"
          }
          className="group flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-primaryBg dark:hover:bg-[#272727] outline-none cursor-pointer"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cath-red-900/10 text-cath-red-800 ring-1 ring-cath-red-900/15 transition-colors group-hover:bg-cath-red-900/15 dark:bg-cath-red-950/25 dark:text-red-300 dark:ring-red-900/40">
            <PenSquare size={20} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-foreground dark:text-white">
              {t.profile?.home?.guestCtaTitle || "Chia sẻ điều bạn đang nghĩ"}
            </span>
            <span className="mt-0.5 block truncate text-xs text-secondary dark:text-[#AAAAAA]">
              {t.profile?.home?.guestCtaSubtitle ||
                "Đăng nhập để đăng bài cùng cộng đồng CatSpeak."}
            </span>
          </span>
          <span className="shrink-0 rounded-full border border-cath-red-700/30 bg-cath-red-900/5 px-4 py-1.5 text-xs font-semibold text-cath-red-800 transition-colors group-hover:bg-cath-red-900/10 group-hover:border-cath-red-700/50 dark:border-red-400/35 dark:bg-red-950/30 dark:text-red-300 dark:group-hover:bg-red-950/50">
            {t.profile?.home?.guestCtaButton || "Viết bài"}
          </span>
        </button>
      </FluentCard>
    )
  }

  return (
    <>
      <FluentCard
        padding="p-0"
        className={`flex flex-col overflow-hidden ${className}`}
      >
        <div className="flex items-center gap-4 p-4">
          <Avatar
            size={40}
            src={currentUser?.avatarImageUrl || currentUser?.avatarUrl}
            name={currentUser?.nickname || currentUser?.username || "U"}
          />

          <button
            type="button"
            onClick={handleOpenEditorEmpty}
            className="flex-1 h-10 pl-5 text-left text-gray-500 dark:text-neutral-400 bg-transparent border border-border dark:border-[#3F3F3F] hover:border-cath-red-700 dark:hover:border-red-400 rounded-full outline-none cursor-pointer text-sm transition-colors"
          >
            {t.profile?.home?.whatOnYourMind || "Bạn đang nghĩ gì?"}
          </button>
        </div>

        <div className="h-px bg-[#e5e5e5] dark:bg-[#3F3F3F]" />

        <div className="flex items-center w-full">
          <input
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.gif,.webp,image/jpeg,image/png,image/gif,image/webp"
            className="hidden"
            ref={triggerImageRef}
            onChange={handleTriggerFileChange}
          />
          <button
            type="button"
            onClick={() => {
              if (!requireAuth()) return
              triggerImageRef.current?.click()
            }}
            className={`${triggerButtonClass} text-[#15803d] dark:text-emerald-400 hover:bg-primaryBg dark:hover:bg-[#272727] active:bg-green-100 dark:active:bg-[#333333]`}
          >
            <Image size={20} className="text-[#15803d] dark:text-emerald-400" />
            <span>{t.profile?.home?.photo || "Ảnh"}</span>
          </button>

          <input
            type="file"
            multiple
            accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm"
            className="hidden"
            ref={triggerVideoRef}
            onChange={handleTriggerFileChange}
          />
          <button
            type="button"
            onClick={() => {
              if (!requireAuth()) return
              triggerVideoRef.current?.click()
            }}
            className={`${triggerButtonClass} text-[#be123c] dark:text-rose-400 hover:bg-primaryBg dark:hover:bg-[#272727] active:bg-rose-100 dark:active:bg-[#333333]`}
          >
            <Video size={20} className="text-[#be123c] dark:text-rose-400" />
            <span>
              {t.profile?.home?.video ||
                t.profile?.post?.editor?.video ||
                "Video"}
            </span>
          </button>

          <input
            type="file"
            multiple
            accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip"
            className="hidden"
            ref={triggerFileRef}
            onChange={handleTriggerFileChange}
          />
          <button
            type="button"
            onClick={() => {
              if (!requireAuth()) return
              triggerFileRef.current?.click()
            }}
            className={`${triggerButtonClass} text-[#1d4ed8] dark:text-blue-400 hover:bg-primaryBg dark:hover:bg-[#272727] active:bg-blue-100 dark:active:bg-[#333333]`}
          >
            <FileText size={20} className="text-[#1d4ed8] dark:text-blue-400" />
            <span>
              {t.profile?.home?.document ||
                t.profile?.post?.editor?.document ||
                "Tài liệu"}
            </span>
          </button>
        </div>
      </FluentCard>

      {isEditorOpen && (
        <React.Suspense
          fallback={
            <div
              role="status"
              aria-live="polite"
              className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4"
            >
              <div className="flex flex-col items-center gap-1 rounded-2xl border border-border bg-white px-8 py-6 shadow-xl dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
                <LoadingSpinner
                  size="md"
                  text={
                    t.profile?.post?.editor?.loadingEditor ||
                    "Đang mở trình soạn thảo..."
                  }
                />
              </div>
            </div>
          }
        >
          <PostEditorModal
            isOpen={isEditorOpen}
            onClose={handleCloseEditor}
            initialFiles={initialFiles}
            initialLanguageCommunity={defaultCommunity || "All"}
            onSubmit={handleCreatePost}
            isSubmitting={isCreating}
          />
        </React.Suspense>
      )}
    </>
  )
}

export default CreatePostBox
