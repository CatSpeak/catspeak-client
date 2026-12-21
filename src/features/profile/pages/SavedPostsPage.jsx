import React, { useEffect, useRef, useState } from "react"
import { Bookmark } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGetSavedPostsQuery } from "@/store/api/social/postsApi"
import PostFeedList from "../components/PostFeedList"

const PAGE_SIZE = 10

const SavedPostsPage = () => {
  const { t } = useLanguage()
  const [page, setPage] = useState(1)
  const loadMoreSentinelRef = useRef(null)
  const { data, isLoading, isFetching, isError, refetch } =
    useGetSavedPostsQuery({ page, pageSize: PAGE_SIZE })

  const posts = data?.data ?? []
  const hasMore = data?.hasMore === true

  useEffect(() => {
    if (isFetching || !hasMore || isError) return undefined

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setPage((currentPage) => currentPage + 1)
        }
      },
      { root: null, rootMargin: "160px", threshold: 0.1 },
    )
    const sentinel = loadMoreSentinelRef.current
    if (sentinel) observer.observe(sentinel)

    return () => {
      if (sentinel) observer.unobserve(sentinel)
      observer.disconnect()
    }
  }, [hasMore, isError, isFetching, page, posts.length])

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6">
      <header className="mb-5 flex items-center gap-3">
        <Bookmark className="h-6 w-6 text-cath-red-700 dark:text-red-400" />
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          {t.nav?.savedPosts || "Bài viết đã lưu"}
        </h1>
      </header>

      {isError && posts.length === 0 ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white px-6 py-10 text-center dark:border-neutral-700 dark:bg-neutral-900"
        >
          <p className="text-sm text-slate-700 dark:text-neutral-300">
            {t.profile?.post?.savedPostsError || "Không thể tải bài viết đã lưu."}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-neutral-600 dark:text-neutral-200 dark:hover:bg-neutral-800"
          >
            {t.common?.retry || "Thử lại"}
          </button>
        </div>
      ) : (
        <PostFeedList
          posts={posts}
          isLoading={isLoading}
          isFetching={isFetching}
          onSavedPostChange={() => setPage(1)}
          emptyMessage={
            t.profile?.post?.savedPostsEmpty || "Bạn chưa lưu bài viết nào."
          }
          emptyDescription={
            t.profile?.post?.savedPostsEmptyDesc ||
            "Lưu bài viết bạn muốn xem lại để tìm thấy ở đây."
          }
          emptyIcon={Bookmark}
          emptyVariant="page"
          className="flex flex-col gap-3"
        />
      )}

      {isError && posts.length > 0 && (
        <div role="alert" className="flex justify-center py-3">
          <button
            type="button"
            onClick={() => refetch()}
            className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-neutral-600 dark:text-neutral-200 dark:hover:bg-neutral-800"
          >
            {t.common?.retry || "Thử lại"}
          </button>
        </div>
      )}
      <div ref={loadMoreSentinelRef} className="h-2" />
    </main>
  )
}

export default SavedPostsPage
