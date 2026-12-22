import React, { useState, useRef, useEffect, useCallback } from "react"
import { useParams, useNavigate, Link } from "react-router-dom"
import { useDispatch, useStore } from "react-redux"
import { useAuth } from "@/features/auth/hooks/useAuth"
import NewsDetailActionBar from "../components/NewsDetailActionBar"
import {
  useGetPostByIdQuery,
  useGetPublicPostBySlugQuery,
  useGetSharedPostQuery,
  useGetPostReactionsQuery,
  useReportPostMutation,
} from "@/store/api/social/postsApi"
import { updatePostInCaches } from "@/store/api/social/utils/postsCacheUtils"
import usePostReaction from "@/shared/hooks/usePostReaction"
import useSharePost from "@/shared/hooks/useSharePost"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useAuthModal } from "@/shared/context/AuthModalContext"
import ContentReportModal from "@/shared/components/modals/ContentReportModal"
import PostContent from "../components/PostContent"
import CommentsSection from "../components/CommentsSection"
import NewsArticleHeader from "../components/NewsArticleHeader"
import ShareModal from "../components/ShareModal"
import RelatedNewsSection from "../components/RelatedNewsSection"
import NewsDetailSkeleton from "../components/NewsDetailSkeleton"
import { getImageUrl, getSafeMediaUrl } from "@/shared/utils/imageUtils"
import LoadingSpinner from "@/shared/components/ui/indicators/LoadingSpinner"
import FilePreviewModal from "@/shared/components/ui/FilePreviewModal"
import FileAttachmentItem from "@/shared/components/ui/FileAttachmentItem"
import Avatar from "@/shared/components/ui/Avatar"
import PostMediaGallery from "@/features/profile/components/PostMediaGallery"
import PostDetailModal from "@/features/profile/components/PostDetailModal"
import {
  downloadAuthenticatedFile,
  isProtectedMediaUrl,
} from "@/shared/utils/authenticatedMedia"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import { ArrowLeft, Download, Flag } from "lucide-react"
import {
  isPublicPostPrivacy,
  isUsablePostTitle,
} from "../utils/newsUtils"

const NewsDetailPage = () => {
  const { lang: paramLang, slug } = useParams()

  const navigate = useNavigate()
  const dispatch = useDispatch()
  const store = useStore()
  const { t, language } = useLanguage()
  const { user, isAuthenticated } = useAuth()
  const { openAuthModal } = useAuthModal()
  const [reportPost, { isLoading: isReporting }] = useReportPostMutation()
  const lang = paramLang || language || "vi"
  const commentsRef = useRef(null)

  const [trySharedFallback, setTrySharedFallback] = useState(false)
  const [unavailableSidebarPostId, setUnavailableSidebarPostId] = useState(null)
  const [isReportModalOpen, setIsReportModalOpen] = useState(false)

  // Strict digits only: Number() also accepts "1e5", "0x1F", "Infinity"…
  // which can appear inside Hashids share tokens.
  const isNumeric = /^\d+$/.test(String(slug ?? ""))
  const isSharedTokenInitially =
    !isNumeric && /^[a-zA-Z0-9]{8,}$/.test(slug) && /[A-Z]/.test(slug)
  const isSharedToken = isSharedTokenInitially || trySharedFallback
  const isSlug = !isNumeric && !isSharedToken

  const {
    data: slugData,
    isLoading: slugLoading,
    error: slugError,
  } = useGetPublicPostBySlugQuery(slug, { skip: !isSlug })

  const {
    data: normalData,
    isLoading: normalLoading,
  } = useGetPostByIdQuery(slug, { skip: !isNumeric })

  const {
    data: sharedData,
    isLoading: sharedLoading,
  } = useGetSharedPostQuery(slug, { skip: !isSharedToken })

  useEffect(() => {
    if (
      slugError &&
      !isNumeric &&
      !isSharedTokenInitially &&
      !trySharedFallback
    ) {
      if (/^[a-zA-Z0-9]{8,}$/.test(slug)) {
        const timer = setTimeout(() => {
          setTrySharedFallback(true)
        }, 0)
        return () => clearTimeout(timer)
      }
    }
  }, [slugError, slug, isNumeric, isSharedTokenInitially, trySharedFallback])

  const data = isSharedToken ? sharedData : isNumeric ? normalData : slugData
  const isLoading = isSharedToken
    ? sharedLoading
    : isNumeric
      ? normalLoading
      : slugLoading
  const newsItem = data?.data ?? data ?? null
  const postId = newsItem?.postId
  const currentDetailPostId = newsItem?.postId || newsItem?.id
  const hasRelatedSidebar =
    !newsItem?.sharedPost &&
    (!currentDetailPostId || unavailableSidebarPostId !== currentDetailPostId)

  const handleRelatedAvailabilityChange = useCallback(
    (available) => {
      setUnavailableSidebarPostId((prev) => {
        const next = available ? null : currentDetailPostId
        return prev === next ? prev : next
      })
    },
    [currentDetailPostId],
  )
  const { data: postReactions } = useGetPostReactionsQuery(postId, {
    skip: !postId,
  })

  // Because getPublicPostBySlug intentionally omits Authorization so Cloudflare can
  // cache public articles for logged-in users too, hydrate currentUserReaction from
  // the lightweight authenticated /reactions endpoint once it loads.
  const currentAccountId = user?.accountId ?? user?.id ?? null
  useEffect(() => {
    if (!postId || !postReactions || !currentAccountId) return
    const reactionGroups = [
      ["Like", postReactions.like || postReactions.Like || []],
      ["Love", postReactions.love || postReactions.Love || []],
      ["Haha", postReactions.haha || postReactions.Haha || []],
    ]
    let resolvedReaction = null
    let totalCount = 0
    for (const [typeName, users] of reactionGroups) {
      if (!Array.isArray(users)) continue
      totalCount += users.length
      if (
        !resolvedReaction &&
        users.some((u) => String(u?.accountId) === String(currentAccountId))
      ) {
        resolvedReaction = typeName
      }
    }

    updatePostInCaches(store.getState(), dispatch, postId, (draft) => {
      draft.currentUserReaction = resolvedReaction
      draft.totalReactions = totalCount
    })
  }, [postId, postReactions, currentAccountId, dispatch, store])

  const { handleReact } = usePostReaction(newsItem)

  const {
    shareUrl,
    sharePreview,
    isShareModalOpen,
    setIsShareModalOpen,
    handleShare: triggerShare,
  } = useSharePost()
  const [previewDoc, setPreviewDoc] = useState(null)

  // H5: attachment paths may be relative (`/api/post/...`, `/uploads/...`).
  // Resolve them through getImageUrl first, then download protected API media
  // with the bearer token instead of a bare cross-origin <a href>.
  const handleDownloadDocument = (doc) => {
    const safeUrl = getSafeMediaUrl(doc.mediaUrl)
    if (!safeUrl) return
    if (isProtectedMediaUrl(safeUrl)) {
      downloadAuthenticatedFile(safeUrl, doc.fileName || "download").catch((err) =>
        console.error("Failed to download document", err),
      )
      return
    }
    const link = document.createElement("a")
    link.href = safeUrl
    link.download = doc.fileName || "download"
    link.target = "_blank"
    link.rel = "noopener noreferrer"
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  const handleShare = (e) => {
    triggerShare(e, newsItem)
  }

  if (isLoading) {
    return <NewsDetailSkeleton />
  }

  const isGlobalNews =
    Number(newsItem?.postType) === 2 ||
    String(newsItem?.postType || "").toLowerCase() === "socialpost"

  // A failed background refetch (focus/reconnect, rate-limit, network blip)
  // must not replace an already loaded post with "not found".
  if (!newsItem) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center bg-primaryBg px-4">
        <h5 className="mb-4 text-2xl font-bold">{t.news?.error?.notFound}</h5>
        <button
          onClick={() =>
            navigate(
              `/${lang}/cat-speak/${isGlobalNews ? "global-news" : "news"}`,
            )
          }
          className="rounded-full border border-cath-red-700 dark:border-red-400 px-6 py-2 text-sm font-medium text-cath-red-700 dark:text-red-400 transition-colors hover:bg-cath-red-50 dark:hover:bg-red-950/30"
        >
          {t.news?.error?.backToNews}
        </button>
      </div>
    )
  }

  const backPath = `/${lang}/cat-speak/${isGlobalNews ? "global-news" : "news"}`
  const isOfficialNewsArticle =
    (Number(newsItem?.postType) === 1 ||
      String(newsItem?.postType || "").toLowerCase() === "communityarticle") &&
    !newsItem?.sharedPost

  if (!isOfficialNewsArticle) {
    return (
      <PostDetailModal
        open
        syncUrl={false}
        usePortal={false}
        initialPost={newsItem}
        onClose={() => navigate(backPath)}
      />
    )
  }

  const videoMedia = (newsItem.media || []).filter(
    (item) => item.mediaType === "Video",
  )
  const documentMedia = (newsItem.media || []).filter(
    (item) => item.mediaType !== "Image" && item.mediaType !== "Video",
  )
  const labels = t.news?.newsDetail
  const sharedPost = newsItem.sharedPost
  const sharedPostTitle =
    (isUsablePostTitle(sharedPost?.title) && sharedPost.title.trim()) ||
    labels?.sharedPostFallback ||
    (language === "vi" ? "Bài viết được chia sẻ" : "Shared post")
  const detailNewsItem =
    sharedPost && !isUsablePostTitle(newsItem.title)
      ? { ...newsItem, title: sharedPostTitle }
      : newsItem
  const isPublicSharedPost =
    sharedPost?.privacy == null
      ? isPublicPostPrivacy(newsItem.privacy)
      : isPublicPostPrivacy(sharedPost.privacy)

  const currentUserId = user?.accountId ?? user?.id ?? user?.userId
  const postAuthorId = newsItem?.accountId ?? newsItem?.authorId ?? newsItem?.userId
  const isPostOwner =
    currentUserId != null &&
    postAuthorId != null &&
    String(currentUserId) === String(postAuthorId)

  const handleOpenReport = () => {
    if (!isAuthenticated) {
      openAuthModal("login")
      return
    }
    setIsReportModalOpen(true)
  }

  const handleSubmitNewsReport = async ({ category, reasonKey, description }) => {
    const targetPostId = newsItem?.postId || newsItem?.id
    if (!targetPostId) return
    await reportPost({
      postId: targetPostId,
      category,
      reasonKey,
      description,
    }).unwrap()
  }

  return (
    <div className="min-h-screen w-full bg-primaryBg">
      <div
        className={`mx-auto w-full p-4 transition-[max-width] duration-200 ${
          hasRelatedSidebar ? "max-w-7xl" : "max-w-3xl"
        }`}
      >
        {/* ── Back Navigation Link ── */}
        <div className="mb-2 relative z-10 flex items-center justify-between gap-3">
          <Link
            to={backPath}
            className="group relative z-10 inline-flex items-center gap-2 min-h-[48px] min-w-[48px] -my-3 py-3 text-sm text-gray-500 transition-colors hover:text-gray-900 dark:text-[#AAAAAA] dark:hover:text-white focus:outline-none touch-manipulation cursor-pointer"
            aria-label={labels?.back || "Back"}
          >
            <ArrowLeft className="h-5 w-5 transition-transform duration-200 ease-out group-hover:-translate-x-1 motion-reduce:transform-none" />
            <span>
              {isGlobalNews
                ? t.news?.globalNews || "Bản tin thế giới"
                : t.news?.catSpeakNews || "Bản tin CatSpeak"}
            </span>
          </Link>

          {isGlobalNews && !isPostOwner && (
            <button
              type="button"
              onClick={handleOpenReport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-gray-500 hover:text-cath-red-700 hover:bg-cath-red-50 dark:text-[#AAAAAA] dark:hover:text-red-400 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
            >
              <Flag className="h-3.5 w-3.5" />
              <span>
                {t?.catSpeak?.reels?.detail?.reportModal?.title ||
                  (language === "vi" ? "Báo cáo" : "Report")}
              </span>
            </button>
          )}
        </div>

        {/* ── Main Layout: Article (Left) & Related News (Right) ── */}
        <div
          className={
            hasRelatedSidebar
              ? "grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]"
              : "grid grid-cols-1 items-start gap-4"
          }
        >
          {/* ── Left Column: Main Article & Comments ── */}
          <div className="min-w-0">
            <article aria-labelledby="news-article-title" className="min-w-0">
              {sharedPost && (
                <div
                  data-testid="share-context"
                  className="mb-3 flex items-center gap-2 rounded-xl border border-border bg-white p-3 dark:border-[#3F3F3F] dark:bg-[#1A1A1A]"
                >
                  <Avatar
                    size={36}
                    src={newsItem.avatarUrl}
                    name={newsItem.authorName || "User"}
                  />
                  <p className="text-sm text-secondary dark:text-neutral-300">
                    <span className="font-semibold text-foreground dark:text-white">
                      {newsItem.authorName || "User"}
                    </span>{" "}
                    {labels?.sharedThisPost || "shared this post"}
                  </p>
                </div>
              )}
              <NewsArticleHeader
                key={postId || slug}
                newsItem={detailNewsItem}
              />

              <div className="pt-4">
                {videoMedia.map((item) => (
                  <video
                    key={item.postMediaId || item.mediaUrl}
                    controls
                    preload="metadata"
                    className="mb-5 max-h-[560px] w-full rounded-2xl bg-black"
                    aria-label={newsItem.title}
                  >
                    <source src={getImageUrl(item.mediaUrl)} />
                  </video>
                ))}

                <PostContent
                  html={newsItem.content}
                  contentUrl={newsItem.contentUrl || newsItem.ContentUrl}
                  fallback={newsItem.excerpt}
                  className="[&>div:first-child>:first-child]:!mt-0 [&_img]:!shadow-none [&_figure]:max-w-full [&_iframe]:max-w-full [&_video]:max-w-full [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto"
                />

                {sharedPost && (
                  <section
                    aria-label={labels?.originalPost || "Original post"}
                    className="mt-6 rounded-xl border border-border bg-white p-4 dark:border-[#3F3F3F] dark:bg-[#1A1A1A]"
                  >
                    <h2 className="mb-3 text-sm font-semibold text-secondary dark:text-neutral-300">
                      {labels?.originalPost || "Original post"}
                    </h2>
                    <Link
                      to={`/${lang}/cat-speak/news/${sharedPost.postId}`}
                      className="block rounded-lg hover:text-cath-red-700 dark:hover:text-red-400"
                    >
                      <div className="flex items-center gap-2">
                        <Avatar
                          size={32}
                          src={sharedPost.avatarUrl}
                          name={sharedPost.authorName || "User"}
                        />
                        <span className="text-sm font-semibold">
                          {sharedPost.authorName || "User"}
                        </span>
                      </div>
                      <h3 className="mt-2 font-semibold">
                        {isUsablePostTitle(sharedPost.title)
                          ? sharedPost.title.trim()
                          : labels?.originalPost || "Original post"}
                      </h3>
                      {sharedPost.excerpt && (
                        <p className="mt-1 text-sm text-secondary dark:text-neutral-300 line-clamp-3">
                          {sharedPost.excerpt}
                        </p>
                      )}
                    </Link>
                    <PostMediaGallery
                      media={sharedPost.media || []}
                      isPublicPost={isPublicSharedPost}
                    />
                  </section>
                )}

                {documentMedia.length > 0 && (
                  <section className="mt-6 flex flex-col gap-3 border-t border-border dark:border-[#3F3F3F] pt-4">
                    <h2 className="text-sm font-semibold text-gray-700 dark:text-neutral-200">
                      {labels?.attachments || "Attachments"} (
                      {documentMedia.length})
                    </h2>
                    {documentMedia.map((doc) => (
                      <FileAttachmentItem
                        key={doc.postMediaId || doc.mediaUrl}
                        fileName={
                          doc.fileName || labels?.document || "Document"
                        }
                        fileSize={doc.fileSize}
                        onClick={() => setPreviewDoc(doc)}
                        className="cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-[#272727]"
                        rightAction={
                          <IconButton
                            as="button"
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDownloadDocument(doc)
                            }}
                            variant="ghost"
                            size="sm"
                            className="shrink-0"
                            title={labels?.download || "Download"}
                          >
                            <Download size={20} />
                          </IconButton>
                        }
                      />
                    ))}
                  </section>
                )}

                <div className="mt-4">
                  <NewsDetailActionBar
                    newsItem={newsItem}
                    reactions={postReactions}
                    handleReact={handleReact}
                    handleShare={handleShare}
                    onCommentClick={() =>
                      commentsRef.current?.scrollIntoView({
                        behavior: "smooth",
                        block: "start",
                      })
                    }
                  />
                </div>
              </div>
            </article>

            <div className="flow-root">
              <section
                ref={commentsRef}
                aria-label={labels?.comment || "Comments"}
                className="scroll-mt-24 pt-4"
              >
                <CommentsSection
                  key={postId}
                  postId={newsItem.postId || newsItem.id}
                  totalComments={
                    newsItem.totalComments ?? newsItem.commentCount ?? 0
                  }
                />
              </section>
            </div>
          </div>

          {/* ── Right Column: Related News (Sticky Sidebar) ── */}
          <aside
            className={
              hasRelatedSidebar
                ? "min-w-0 lg:sticky lg:top-20 lg:self-start"
                : "hidden"
            }
          >
            <RelatedNewsSection
              key={newsItem.postId || newsItem.id}
              currentPostId={newsItem.postId || newsItem.id}
              postType={isGlobalNews ? "2" : "1"}
              onAvailabilityChange={handleRelatedAvailabilityChange}
            />
          </aside>
        </div>
      </div>

      {/* ── Share Modal ──────────────────────────────────────────── */}
      <ShareModal
        open={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        shareUrl={shareUrl}
        preview={sharePreview}
      />

      {/* ── Document Preview Modal ──────────────────────────────── */}
      {previewDoc && (
        <FilePreviewModal
          open={Boolean(previewDoc)}
          onClose={() => setPreviewDoc(null)}
          item={previewDoc}
          recordMaterialView={false}
        />
      )}

      {isGlobalNews && (
        <ContentReportModal
          open={isReportModalOpen}
          onClose={() => setIsReportModalOpen(false)}
          onSubmit={handleSubmitNewsReport}
          isLoading={isReporting}
          question={
            language === "vi"
              ? "Tại sao bạn báo cáo bài viết này?"
              : "Why are you reporting this post?"
          }
        />
      )}
    </div>
  )
}

export default NewsDetailPage
