import React, { useState, useRef, useEffect } from "react"
import { Link, useParams } from "react-router-dom"
import { toast } from "react-hot-toast"
import {
  useUpdatePostMutation,
  useDeletePostMutation,
  useSharePostToWallMutation,
} from "../../../store/api/social/profilePostsApi"
import {
  useLazyGetPostBySlugQuery,
  useLazyGetPostByIdQuery,
  useReportPostMutation,
} from "@/store/api/social/postsApi"
import { useAuth } from "@/features/auth/hooks/useAuth"
import { useAuthModal } from "@/shared/context/AuthModalContext"
import ContentReportModal from "@/shared/components/modals/ContentReportModal"
import useSharePost from "@/shared/hooks/useSharePost"
import usePostReaction from "@/shared/hooks/usePostReaction"
import FluentCard from "@/shared/components/ui/FluentCard"
import Avatar from "@/shared/components/ui/Avatar"
import PostMediaGallery from "./PostMediaGallery"
import ShareModal from "@/features/news/components/ShareModal"
import CommentsSection from "@/features/news/components/CommentsSection"
import PostContent from "@/features/news/components/PostContent"
import HighlightedText from "@/features/news/components/HighlightedText"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import PostHeader from "./PostHeader"
import PostActionBar from "./PostActionBar"
import PostDetailModal from "./PostDetailModal"
import ReactionStackedBadges from "@/features/news/components/ReactionStackedBadges"
import { useLanguage } from "@/shared/context/LanguageContext"
import { formatCountUnit } from "@/shared/utils/pluralize"
import {
  isPublicPostPrivacy,
  isUsablePostTitle,
} from "@/features/news/utils/newsUtils"

// TinyMCE is heavy and is never needed while browsing the feed: only load the
// editor when the user actually opens it.
const PostEditorModal = React.lazy(() => import("./PostEditorModal"))

const ProfilePostCard = ({ post, isOwnProfile, searchKeyword = "", onHashtagClick = null }) => {
  const { lang: paramLang } = useParams()
  const { t, language } = useLanguage()
  const currentLang = paramLang || language || "vi"
  const [isEditing, setIsEditing] = useState(false)
  const [isSharingToWall, setIsSharingToWall] = useState(false)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [isReportModalOpen, setIsReportModalOpen] = useState(false)
  const [isCommentsOpen, setIsCommentsOpen] = useState(false)
  const [detailModalPost, setDetailModalPost] = useState(null)
  const { user, isAuthenticated } = useAuth()
  const { openAuthModal } = useAuthModal()
  const [reportPost, { isLoading: isReporting }] = useReportPostMutation()

  const currentUserId = user?.accountId ?? user?.id ?? user?.userId
  const postAuthorId = post?.accountId ?? post?.authorId ?? post?.userId
  const isPostOwner =
    currentUserId != null &&
    postAuthorId != null &&
    String(currentUserId) === String(postAuthorId)
  const isOfficialNews =
    Number(post?.postType) === 1 ||
    String(post?.postType || "").toLowerCase() === "communityarticle"
  const canManagePost = Boolean((isOwnProfile || isPostOwner) && !isOfficialNews)
  const targetPostId = post?.postId ?? post?.id
  const [isExpanded, setIsExpanded] = useState(false)
  const [isOverflowing, setIsOverflowing] = useState(false)
  const contentRef = useRef(null)

  const contentUrl = post?.contentUrl || post?.ContentUrl || null
  // List API (GetPostsAsync) strips Content (excludeContent=true) and old posts
  // have ContentUrl=null, so fall back to excerpt (backend always returns it).
  const excerpt = post?.excerpt || post?.Excerpt || null
  const hasRichContent = Boolean(post?.content || contentUrl)
  const hasContent = Boolean(hasRichContent || excerpt)
  // ISS-68: only explicitly Public posts may bypass the Bearer media gateway.
  const isPublicPost =
    !post?.privacy || isPublicPostPrivacy(post.privacy)
  const isPublicSharedPost =
    post?.sharedPost?.privacy == null
      ? isPublicPost
      : isPublicPostPrivacy(post.sharedPost.privacy)
  const displayTitle = post?.sharedPost
    ? isUsablePostTitle(post.title)
      ? post.title.trim()
      : isUsablePostTitle(post.sharedPost.title)
      ? post.sharedPost.title.trim()
      : t.news?.newsDetail?.sharedPostFallback ||
        (language === "vi" ? "Bài viết được chia sẻ" : "Shared post")
    : isUsablePostTitle(post?.title)
      ? post.title.trim()
      : null
  const articlePath =
    post?.sharedPost && post?.postId != null
      ? `/${currentLang}/cat-speak/news/${post.postId}`
      : post?.slug || post?.postId
        ? `/${currentLang}/cat-speak/news/${post.slug || post.postId}`
        : null

  useEffect(() => {
    const el = contentRef.current
    if (!el) return

    const checkOverflow = () => {
      if (!isExpanded) {
        setIsOverflowing(el.scrollHeight > el.clientHeight + 1)
      }
    }

    checkOverflow()
    const observer = new ResizeObserver(checkOverflow)
    observer.observe(el)
    return () => observer.disconnect()
  }, [post?.content, contentUrl, excerpt, isExpanded])

  const {
    shareUrl,
    sharePreview,
    isShareModalOpen,
    setIsShareModalOpen,
    handleShare: triggerShare,
  } = useSharePost()

  const [updatePost, { isLoading: isUpdating }] = useUpdatePostMutation()
  const [sharePostToWall, { isLoading: isSharing }] = useSharePostToWallMutation()
  const [deletePost, { isLoading: isDeleting }] = useDeletePostMutation()
  const { handleReact } = usePostReaction(post)

  const [
    triggerGetPostBySlug,
    { data: slugPostData, isLoading: isLoadingSlug },
  ] = useLazyGetPostBySlugQuery()
  const [
    triggerGetPostById,
    { data: idPostData, isLoading: isLoadingId },
  ] = useLazyGetPostByIdQuery()

  const loadedPost =
    slugPostData?.data ?? slugPostData ?? idPostData?.data ?? idPostData ?? null
  const loadedContent =
    loadedPost?.content || loadedPost?.Content || null
  const loadedContentUrl =
    loadedPost?.contentUrl || loadedPost?.ContentUrl || null
  const isLoadingFullPost = isLoadingSlug || isLoadingId

  const excerptEndsWithEllipsis =
    typeof excerpt === "string" && excerpt.trimEnd().endsWith("...")
  const showExpandButton =
    isExpanded ||
    isOverflowing ||
    (!loadedContent && !post?.content && excerptEndsWithEllipsis)

  const handleToggleExpand = () => {
    const nextExpanded = !isExpanded
    setIsExpanded(nextExpanded)

    if (nextExpanded && !contentUrl && !post?.content && !loadedContent) {
      if (post?.slug) {
        triggerGetPostBySlug(post.slug)
      } else if (post?.postId || post?.id) {
        triggerGetPostById(post.postId || post.id)
      }
    }
  }

  const handleUpdatePost = async (formData) => {
    if (!targetPostId) return
    await updatePost({ postId: targetPostId, formData }).unwrap()
    setIsEditing(false)
  }

  const handleUpdateSharedPost = async ({ comment, privacy }) => {
    if (!targetPostId) return
    const formData = new FormData()
    formData.append("Content", comment)
    formData.append("Privacy", privacy)
    await updatePost({ postId: targetPostId, formData }).unwrap()
    setIsEditing(false)
  }

  const handleConfirmDelete = async () => {
    if (!targetPostId) return
    try {
      await deletePost(targetPostId).unwrap()
      setIsDeleteModalOpen(false)
      toast.success(
        t.profile?.post?.deleteSuccess || "Đã xóa bài viết thành công.",
      )
    } catch (error) {
      toast.error(
        error?.data?.message ||
          t.profile?.post?.deleteError ||
          "Không thể xóa bài viết. Vui lòng thử lại.",
      )
    }
  }

  const handleShare = (e) => {
    triggerShare(e, post)
  }

  const handleOpenPostDetailModal = (e, targetPost = post) => {
    if (
      e &&
      (e.defaultPrevented ||
        (e.button !== undefined && e.button !== 0) ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey)
    ) {
      return
    }
    e?.preventDefault()
    setDetailModalPost(targetPost)
  }

  const originalPost = post?.sharedPost
  const originalPostId = originalPost?.postId ?? targetPostId
  const originalPrivacy = String(originalPost?.privacy ?? post?.privacy ?? "")
    .toLowerCase()
  const originalIsPrivate = originalPrivacy === "private" || originalPrivacy === "3"
  const originalIsFriendsOnly =
    originalPrivacy === "friendsonly" || originalPrivacy === "2"
  const canShareToWall = Boolean(
    isAuthenticated && !originalIsPrivate && !originalPost,
  )

  const handleSubmitShareToWall = async ({ comment, privacy }) => {
    await sharePostToWall({
      postId: originalPostId,
      comment,
      privacy,
    }).unwrap()
    setIsSharingToWall(false)
    toast.success(
      language === "vi" ? "Đã chia sẻ bài viết lên tường." : "Post shared to your wall.",
    )
  }

  return (
    <>
      <FluentCard padding="p-0" rounded="rounded-2xl">
        <div className="p-4 space-y-2">
          <PostHeader
            post={post}
            isOwnProfile={canManagePost}
            onEdit={() => setIsEditing(true)}
            onDelete={() => setIsDeleteModalOpen(true)}
            canReport={!canManagePost && !isOfficialNews}
            onReport={() => {
              if (!isAuthenticated) {
                openAuthModal("login")
                return
              }
              setIsReportModalOpen(true)
            }}
            canSave
            onShareToWall={
              canShareToWall
                ? () => {
                    if (!isAuthenticated) {
                      openAuthModal("login")
                      return
                    }
                    setIsSharingToWall(true)
                  }
                : undefined
            }
          />

          {displayTitle && (
            <h4 className="text-lg sm:text-xl font-bold leading-snug">
              {articlePath ? (
                <Link
                  to={articlePath}
                  onClick={(e) => handleOpenPostDetailModal(e, post)}
                  className="hover:text-cath-red-700 dark:hover:text-red-400 transition-colors cursor-pointer"
                >
                  {searchKeyword ? (
                    <HighlightedText
                      text={displayTitle}
                      keyword={searchKeyword}
                      searchKeyword={searchKeyword}
                      onHashtagClick={onHashtagClick}
                    />
                  ) : (
                    displayTitle
                  )}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => setDetailModalPost(post)}
                  className="text-left hover:text-cath-red-700 dark:hover:text-red-400 transition-colors cursor-pointer"
                >
                  {searchKeyword ? (
                    <HighlightedText
                      text={displayTitle}
                      keyword={searchKeyword}
                      searchKeyword={searchKeyword}
                      onHashtagClick={onHashtagClick}
                    />
                  ) : (
                    displayTitle
                  )}
                </button>
              )}
            </h4>
          )}

          {hasContent && (
            <div>
              <div
                ref={contentRef}
                className={!isExpanded ? "line-clamp-2 overflow-hidden" : ""}
              >
                <PostContent
                  html={
                    isExpanded
                      ? loadedContent || post?.content
                      : post?.content || excerpt
                  }
                  contentUrl={
                    isExpanded ? contentUrl || loadedContentUrl : null
                  }
                  fallback={excerpt}
                  searchKeyword={searchKeyword}
                  onHashtagClick={onHashtagClick}
                  className={
                    !isExpanded
                      ? "text-sm text-secondary dark:text-neutral-300"
                      : ""
                  }
                />
              </div>

              {isExpanded && isLoadingFullPost && (
                <div className="py-2 flex items-center gap-2 text-xs text-secondary dark:text-neutral-400">
                  <span className="w-3.5 h-3.5 border-2 border-cath-red-700 dark:border-red-400 border-t-transparent rounded-full animate-spin" />
                  <span>{t.common?.loading || "Đang tải nội dung..."}</span>
                </div>
              )}

              {showExpandButton && (
                <button
                  type="button"
                  onClick={handleToggleExpand}
                  className="relative inline-block mt-1 text-sm font-semibold text-cath-red-700 dark:text-red-400 hover:text-cath-red-800 dark:hover:text-red-300 hover:underline focus:outline-none cursor-pointer touch-manipulation before:absolute before:top-1/2 before:-translate-y-1/2 before:left-1/2 before:-translate-x-1/2 before:min-w-[48px] before:w-full before:h-12 before:content-['']"
                >
                  {isExpanded
                    ? t.profile?.post?.showLess || "Thu gọn"
                    : t.profile?.post?.seeMore || "Xem thêm"}
                </button>
              )}
            </div>
          )}

          <PostMediaGallery
            media={post.media}
            isPublicPost={isPublicPost}
            onVisualMediaClick={() => setDetailModalPost(post)}
          />

          {post.sharedPost && (
            <div className="rounded-xl border border-border p-3">
              <Link
                to={`/${currentLang}/cat-speak/news/${post.sharedPost.postId}`}
                onClick={(e) => handleOpenPostDetailModal(e, post.sharedPost)}
                className="block hover:text-cath-red-700 dark:hover:text-red-400"
              >
                <div className="flex items-center gap-2">
                  <Avatar
                    size={32}
                    src={post.sharedPost.avatarUrl}
                    name={post.sharedPost.authorName || "User"}
                  />
                  <span className="text-sm font-semibold">
                    {post.sharedPost.authorName || "User"}
                  </span>
                </div>
                <h4 className="mt-2 font-semibold">
                  {isUsablePostTitle(post.sharedPost.title)
                    ? post.sharedPost.title.trim()
                    : t.news?.newsDetail?.originalPost ||
                      (language === "vi" ? "Bài viết gốc" : "Original post")}
                </h4>
                {post.sharedPost.excerpt && (
                  <p className="mt-1 text-sm text-secondary dark:text-neutral-300 line-clamp-3">
                    {post.sharedPost.excerpt}
                  </p>
                )}
              </Link>
              <PostMediaGallery
                media={post.sharedPost.media}
                isPublicPost={isPublicSharedPost}
                onVisualMediaClick={() =>
                  setDetailModalPost(post.sharedPost)
                }
              />
            </div>
          )}

          <div className="flex items-center justify-between text-sm text-secondary dark:text-[#AAAAAA]">
            <span>
              {typeof post?.viewCount === "number"
                ? post.viewCount.toLocaleString()
                : post?.viewCount || 0}{" "}
              {formatCountUnit(
                post?.viewCount || 0,
                t.profile?.post?.header?.view || "view",
                t.profile?.post?.header?.views || "views",
                language,
              )}
            </span>

            <ReactionStackedBadges
              postId={post?.postId || post?.id}
              reactions={post?.reactions}
              totalReactions={post?.totalReactions}
              topReactionTypes={post?.topReactionTypes}
            />
          </div>
        </div>

        <PostActionBar
          post={post}
          isCommentsOpen={isCommentsOpen}
          onToggleComments={() => setIsCommentsOpen(!isCommentsOpen)}
          onReact={handleReact}
          onShare={handleShare}
        />

        {isCommentsOpen && (
          <div className="p-4 border-t border-border rounded-b-2xl">
            <CommentsSection
              postId={post.postId}
              totalComments={post.totalComments || 0}
            />
          </div>
        )}
      </FluentCard>

      {detailModalPost && (
        <PostDetailModal
          open={Boolean(detailModalPost)}
          onClose={() => setDetailModalPost(null)}
          initialPost={detailModalPost}
          canManageRootPost={
            (detailModalPost?.postId ?? detailModalPost?.id) === targetPostId &&
            canManagePost
          }
          onEditRootPost={() => setIsEditing(true)}
          onDeleteRootPost={() => setIsDeleteModalOpen(true)}
          onShareRootToWall={
            (detailModalPost?.postId ?? detailModalPost?.id) === targetPostId &&
            canShareToWall
              ? () => {
                  if (!isAuthenticated) {
                    openAuthModal("login")
                    return
                  }
                  setIsSharingToWall(true)
                }
              : undefined
          }
          onHashtagClick={onHashtagClick}
        />
      )}

      {isShareModalOpen && (
        <ShareModal
          open={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          shareUrl={shareUrl}
          preview={sharePreview}
        />
      )}

      {isEditing && (
        <React.Suspense fallback={null}>
          <PostEditorModal
            isOpen={isEditing}
            onClose={() => setIsEditing(false)}
            initialTitle={post.sharedPost ? "" : post.title || ""}
            initialSlug={post.sharedPost ? "" : post.slug || ""}
            initialContent={post.content || ""}
            initialPrivacy={post.privacy || "Public"}
            initialLanguageCommunity={post.languageCommunity || "All"}
            initialMedias={post.media || []}
            shareMode={Boolean(post.sharedPost)}
            sharedPost={post.sharedPost}
            isEditMode={true}
            isSubmitting={isUpdating}
            onSubmit={post.sharedPost ? handleUpdateSharedPost : handleUpdatePost}
          />
        </React.Suspense>
      )}

      {isSharingToWall && (
        <React.Suspense fallback={null}>
          <PostEditorModal
            isOpen={isSharingToWall}
            onClose={() => setIsSharingToWall(false)}
            initialPrivacy={originalIsFriendsOnly ? "FriendsOnly" : "Public"}
            shareMode
            sharedPost={{
              ...post,
              ...(originalPost || {}),
              privacy: originalPrivacy,
            }}
            isSubmitting={isSharing}
            onSubmit={handleSubmitShareToWall}
          />
        </React.Suspense>
      )}

      {isDeleteModalOpen && (
        <ConfirmationModal
          open={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          onConfirm={handleConfirmDelete}
          title={
            t.profile?.post?.deleteTitle ||
            t.profile?.post?.header?.delete ||
            "Xóa bài viết"
          }
          message={
            t.profile?.post?.deleteConfirm || "Bạn có chắc muốn xóa bài viết này?"
          }
          confirmText={
            t.profile?.post?.deleteBtn || t.profile?.post?.header?.delete || "Xóa"
          }
          cancelText={t.profile?.post?.editor?.cancel || "Hủy"}
          confirmVariant="destructive"
          isPending={isDeleting}
        />
      )}

      <ContentReportModal
        open={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        isLoading={isReporting}
        question={
          language === "vi"
            ? "Tại sao bạn báo cáo bài viết này?"
            : "Why are you reporting this post?"
        }
        onSubmit={async ({ category, reasonKey, description }) => {
          const targetPostId = post?.postId || post?.id
          if (!targetPostId) return
          await reportPost({
            postId: targetPostId,
            category,
            reasonKey,
            description,
          }).unwrap()
        }}
      />
    </>
  )
}

export default React.memo(ProfilePostCard)
