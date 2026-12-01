import React, { useEffect, useState, useRef } from "react"
import {
  useGetUserTimelinePostsQuery,
  useCreatePostMutation,
} from "../../../store/api/social/profilePostsApi"
import PostEditorModal from "./PostEditorModal"
import ProfilePostCard from "./ProfilePostCard"
import PostFeedList from "./PostFeedList"
import ProfileSidebar from "./ProfileSidebar"
import FluentCard from "@/shared/components/ui/FluentCard"
import { EmptyState } from "@/shared/components/ui/indicators"
import { Newspaper, Image, Video, FileText } from "lucide-react"
import Avatar from "@/shared/components/ui/Avatar"
import { useAuth } from "@/features/auth/hooks/useAuth"
import { useGetUserProfileQuery } from "@/store/api/userApi"
import { useLanguage } from "@/shared/context/LanguageContext"

const ProfileHomeTab = ({
  targetAccountId,
  isOwnProfile,
  onNavigateToFriends,
}) => {
  const { user, isAuthenticated } = useAuth()
  const { t } = useLanguage()
  const { data: profileResponse } = useGetUserProfileQuery(undefined, {
    skip: !isAuthenticated || !isOwnProfile,
  })
  const currentUser = profileResponse?.data ?? profileResponse ?? user

  const [isEditorOpen, setIsEditorOpen] = useState(false)
  const [initialFiles, setInitialFiles] = useState([])

  const triggerImageRef = useRef(null)
  const triggerVideoRef = useRef(null)
  const triggerFileRef = useRef(null)

  const [page, setPage] = useState(1)
  const [pageTarget, setPageTarget] = useState(targetAccountId)
  const loadMoreSentinelRef = useRef(null)

  if (targetAccountId !== pageTarget) {
    setPageTarget(targetAccountId)
    setPage(1)
  }

  const {
    data: postsData,
    isLoading: isLoadingPosts,
    isFetching: isFetchingPosts,
    isError: isPostsError,
    refetch: refetchPosts,
  } =
    useGetUserTimelinePostsQuery(
      { accountId: targetAccountId, page, pageSize: 10 },
      { skip: !targetAccountId },
    )

  const [createPost, { isLoading: isCreating }] = useCreatePostMutation()

  const timelinePosts = postsData?.data || []
  // pageSize=10; the API cache records whether the last fetched batch was full.
  const hasMore = postsData?.hasMore === true

  useEffect(() => {
    if (!targetAccountId || isFetchingPosts || !hasMore || isPostsError)
      return undefined

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) setPage((prev) => prev + 1)
      },
      { root: null, rootMargin: "160px", threshold: 0.1 },
    )
    const element = loadMoreSentinelRef.current
    if (element) observer.observe(element)
    return () => {
      if (element) observer.unobserve(element)
    }
  }, [
    targetAccountId,
    isFetchingPosts,
    hasMore,
    isPostsError,
    page,
    timelinePosts.length,
  ])

  const handleCreatePost = async (formData) => {
    await createPost(formData).unwrap()
    setIsEditorOpen(false)
  }

  const handleTriggerFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      const selected = Array.from(e.target.files)
      setInitialFiles(selected)
      setIsEditorOpen(true)
      // Reset input value so the same file can be selected again later
      e.target.value = ""
    }
  }

  const handleOpenEditorEmpty = () => {
    setInitialFiles([])
    setIsEditorOpen(true)
  }

  const handleCloseEditor = () => {
    setIsEditorOpen(false)
    setInitialFiles([])
  }

  return (
    <div className="w-full grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Main Content - Timeline */}
      <div
        className={`space-y-2 ${isOwnProfile ? "lg:col-span-2" : "lg:col-span-3"}`}
      >
        {isOwnProfile && (
          <>
            <FluentCard padding="p-0" className="flex flex-col overflow-hidden">
              <div className="flex items-center gap-4 p-4">
                <Avatar
                  size={40}
                  src={currentUser?.avatarImageUrl || currentUser?.avatarUrl}
                  name={currentUser?.nickname || currentUser?.username || "U"}
                />

                <button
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
                  accept="image/*"
                  className="hidden"
                  ref={triggerImageRef}
                  onChange={handleTriggerFileChange}
                />
                <button
                  type="button"
                  onClick={() => triggerImageRef.current?.click()}
                  className="flex-1 flex items-center justify-center gap-2 h-12 px-4 text-sm text-[#15803d] dark:text-emerald-400 hover:bg-primaryBg dark:hover:bg-[#272727] active:bg-green-100 dark:active:bg-[#333333] transition-colors duration-200 outline-none cursor-pointer"
                >
                  <Image size={20} className="text-[#15803d] dark:text-emerald-400" />
                  <span>{t.profile?.home?.photo || "Ảnh"}</span>
                </button>

                <input
                  type="file"
                  multiple
                  accept="video/*"
                  className="hidden"
                  ref={triggerVideoRef}
                  onChange={handleTriggerFileChange}
                />
                <button
                  type="button"
                  onClick={() => triggerVideoRef.current?.click()}
                  className="flex-1 flex items-center justify-center gap-2 h-12 px-4 text-sm font-medium text-[#be123c] dark:text-rose-400 hover:bg-primaryBg dark:hover:bg-[#272727] active:bg-rose-100 dark:active:bg-[#333333] transition-colors duration-200 outline-none cursor-pointer"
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
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.zip,.rar,.txt,.csv"
                  className="hidden"
                  ref={triggerFileRef}
                  onChange={handleTriggerFileChange}
                />
                <button
                  type="button"
                  onClick={() => triggerFileRef.current?.click()}
                  className="flex-1 flex items-center justify-center gap-2 h-12 px-4 text-sm font-medium text-[#1d4ed8] dark:text-blue-400 hover:bg-primaryBg dark:hover:bg-[#272727] active:bg-blue-100 dark:active:bg-[#333333] transition-colors duration-200 outline-none cursor-pointer"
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

            <PostEditorModal
              isOpen={isEditorOpen}
              onClose={handleCloseEditor}
              initialFiles={initialFiles}
              onSubmit={handleCreatePost}
              isSubmitting={isCreating}
            />
          </>
        )}

        {/* News Block */}
        {isPostsError && timelinePosts.length === 0 ? (
          <div
            role="alert"
            className="flex flex-col items-center gap-3 rounded-xl border border-slate-100 dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] px-6 py-10 text-center"
          >
            <p className="text-sm font-semibold text-gray-900 dark:text-white">
              {t.profile?.home?.postsError || "Không thể tải bài viết"}
            </p>
            <button
              type="button"
              onClick={() => refetchPosts()}
              className="rounded-full bg-[#990011] dark:bg-cath-red-700 px-5 py-2 text-sm font-semibold text-white hover:brightness-95"
            >
              {t.profile?.home?.retry || "Thử lại"}
            </button>
          </div>
        ) : (
          <PostFeedList
            posts={timelinePosts}
            isLoading={isLoadingPosts}
            isFetching={isFetchingPosts}
            isOwnProfile={isOwnProfile}
            emptyMessage={t.profile?.home?.noPosts || "Chưa có bài viết nào."}
            emptyIcon={Newspaper}
            emptyVariant="card"
            className="flex flex-col gap-2"
          />
        )}

        {isFetchingPosts && timelinePosts.length > 0 && !isPostsError && (
          <div className="flex items-center justify-center gap-2 py-2 text-xs font-semibold text-slate-400 dark:text-gray-500">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-[#990011] dark:border-[#3F3F3F] dark:border-t-[#FF6B6B]" />
            {t.profile?.home?.loadingMore || "Đang tải thêm bài viết..."}
          </div>
        )}

        {isPostsError && timelinePosts.length > 0 && (
          <div className="flex items-center justify-center gap-2 py-2">
            <button
              type="button"
              onClick={() => refetchPosts()}
              className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600 dark:border-[#3F3F3F] dark:text-gray-300"
            >
              {t.profile?.home?.retry || "Thử lại"}
            </button>
          </div>
        )}

        <div ref={loadMoreSentinelRef} className="h-2" />
      </div>

      {/* Right Column - Sidebar */}
      <div className="hidden lg:block">
        <ProfileSidebar
          isOwnProfile={isOwnProfile}
          onNavigateToFriends={onNavigateToFriends}
        />
      </div>
    </div>
  )
}

export default ProfileHomeTab
