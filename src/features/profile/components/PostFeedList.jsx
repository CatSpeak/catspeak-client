import React from "react"
import { Newspaper } from "lucide-react"
import FluentCard from "@/shared/components/ui/FluentCard"
import EmptyState from "@/shared/components/ui/indicators/EmptyState"
import ErrorMessage from "@/shared/components/ui/indicators/ErrorMessage"
import ProfilePostCard from "./ProfilePostCard"
import ProfilePostCardSkeleton from "./ProfilePostCardSkeleton"
import { isEmptyGhostPost } from "@/features/news/utils/newsUtils"

const PostFeedList = ({
  posts = [],
  isLoading = false,
  isFetching = false,
  error = null,
  errorMessage = "",
  skeletonCount = 3,
  emptyMessage = "Chưa có bài viết nào.",
  emptyIcon: EmptyIcon = Newspaper,
  emptyDescription = null,
  emptyVariant = "card", // "card" | "page"
  isOwnProfile = false,
  onSavedPostChange,
  lastPostRef = null,
  className = "",
  searchKeyword = "",
  onHashtagClick = null,
  renderAfterIndex = null,
}) => {
  const visiblePosts = posts.filter((post) => !isEmptyGhostPost(post))

  // Initial Loading State
  if (isLoading && visiblePosts.length === 0) {
    return (
      <div className={className}>
        {Array.from({ length: skeletonCount }).map((_, i) => (
          <ProfilePostCardSkeleton key={i} />
        ))}
      </div>
    )
  }

  // Error State
  if (error && visiblePosts.length === 0) {
    return (
      <div className={className}>
        <ErrorMessage message={errorMessage || "Không thể tải bài viết."} />
      </div>
    )
  }

  // Empty State
  if (!isLoading && visiblePosts.length === 0) {
    if (emptyVariant === "page") {
      return (
        <div className="flex-1 flex flex-col items-center justify-center w-full my-auto">
          <EmptyState message={emptyMessage} icon={EmptyIcon} variant="page">
            {emptyDescription && (
              <p className="text-sm text-secondary dark:text-[#AAAAAA] mt-1 text-center max-w-sm">
                {emptyDescription}
              </p>
            )}
          </EmptyState>
        </div>
      )
    }

    return (
      <div className={className}>
        <FluentCard>
          <EmptyState message={emptyMessage} icon={EmptyIcon} variant="simple">
            {emptyDescription && (
              <p className="text-sm text-secondary dark:text-[#AAAAAA] mt-1 text-center max-w-sm">
                {emptyDescription}
              </p>
            )}
          </EmptyState>
        </FluentCard>
      </div>
    )
  }

  // Posts Feed List
  return (
    <div className={className}>
      {visiblePosts.map((post, index) => {
        const isLast = index === visiblePosts.length - 1
        return (
          <React.Fragment key={post.postId || index}>
            <div ref={isLast ? lastPostRef : null}>
              <ProfilePostCard
                post={post}
                isOwnProfile={isOwnProfile}
                onSavedPostChange={onSavedPostChange}
                searchKeyword={searchKeyword}
                onHashtagClick={onHashtagClick}
              />
            </div>
            {typeof renderAfterIndex === "function"
              ? renderAfterIndex(index, visiblePosts.length)
              : null}
          </React.Fragment>
        )
      })}

      {/* Pagination Fetching Skeleton */}
      {isFetching && <ProfilePostCardSkeleton />}
    </div>
  )
}

export default PostFeedList
