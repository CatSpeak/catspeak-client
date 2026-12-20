import React, { useEffect, useState, useRef } from "react"
import { useGetUserTimelinePostsQuery } from "../../../store/api/social/profilePostsApi"
import CreatePostBox from "./CreatePostBox"
import PostFeedList from "./PostFeedList"
import ProfileSidebar from "./ProfileSidebar"
import { Newspaper } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"

const ProfileHomeTab = ({
  targetAccountId,
  isOwnProfile,
  onNavigateToFriends,
  hideSidebar = false,
}) => {
  const { t } = useLanguage()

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

  const handlePostCreated = () => {
    // The create mutation invalidates the timeline cache; if the user was on a
    // deeper page, jump back to the first page so the new post is visible.
    if (page !== 1) setPage(1)
  }

  return (
    <div
      className={
        hideSidebar
          ? "w-full"
          : "w-full grid grid-cols-1 lg:grid-cols-3 gap-4"
      }
    >
      {/* Main Content - Timeline */}
      <div
        className={`space-y-3 ${
          hideSidebar
            ? "w-full"
            : isOwnProfile
              ? "lg:col-span-2"
              : "lg:col-span-3"
        }`}
      >
        {isOwnProfile && <CreatePostBox onPostCreated={handlePostCreated} />}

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
      {!hideSidebar && (
        <div className="hidden lg:block">
          <ProfileSidebar
            isOwnProfile={isOwnProfile}
            onNavigateToFriends={onNavigateToFriends}
          />
        </div>
      )}
    </div>
  )
}

export default ProfileHomeTab
