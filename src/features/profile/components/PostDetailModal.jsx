import React, { useState, useEffect, useRef, useMemo, useCallback } from "react"
import { createPortal } from "react-dom"
import { useParams } from "react-router-dom"
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  ImageOff,
  Loader2,
  Maximize2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react"
import {
  useGetPostByIdQuery,
  useGetPublicPostBySlugQuery,
  useGetPostReactionsQuery,
  useReportPostMutation,
} from "@/store/api/social/postsApi"
import { useAuth } from "@/features/auth/hooks/useAuth"
import { useAuthModal } from "@/shared/context/AuthModalContext"
import { useLanguage } from "@/shared/context/LanguageContext"
import useScrollLock from "@/shared/hooks/useScrollLock"
import usePostReaction from "@/shared/hooks/usePostReaction"
import useSharePost from "@/shared/hooks/useSharePost"
import Avatar from "@/shared/components/ui/Avatar"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import FileAttachmentItem from "@/shared/components/ui/FileAttachmentItem"
import FilePreviewModal from "@/shared/components/ui/FilePreviewModal"
import MediaViewerModal from "@/shared/components/ui/MediaViewerModal"
import ContentReportModal from "@/shared/components/modals/ContentReportModal"
import PostHeader from "./PostHeader"
import PostActionBar from "./PostActionBar"
import PostContent from "@/features/news/components/PostContent"
import CommentsSection from "@/features/news/components/CommentsSection"
import ShareModal from "@/features/news/components/ShareModal"
import ReactionStackedBadges from "@/features/news/components/ReactionStackedBadges"
import { getImageUrl } from "@/shared/utils/imageUtils"
import {
  downloadAuthenticatedFile,
  isProtectedMediaUrl,
  useAuthenticatedMediaUrl,
} from "@/shared/utils/authenticatedMedia"
import { getSafeHttpUrlOrRelative } from "@/shared/utils/safeUrl"
import { formatCountUnit } from "@/shared/utils/pluralize"
import {
  isPublicPostPrivacy,
  isUsablePostTitle,
} from "@/features/news/utils/newsUtils"

const StageMediaDisplay = ({
  media,
  isPublicPost,
  scale,
  position,
  isDragging,
  altText,
  onClick,
}) => {
  const [failedUrl, setFailedUrl] = useState(null)
  const rawUrl = media?.mediaUrl || media?.url || ""
  const isVideo = media?.mediaType === "Video"
  const needsAuth = !isPublicPost && isProtectedMediaUrl(rawUrl)
  const {
    url: authenticatedUrl,
    isLoading: isAuthLoading,
    error: authError,
  } = useAuthenticatedMediaUrl(needsAuth ? rawUrl : null)

  const resolvedUrl = needsAuth ? authenticatedUrl : getImageUrl(rawUrl)
  const hasError =
    Boolean(authError) || (Boolean(resolvedUrl) && failedUrl === resolvedUrl)

  if (needsAuth && isAuthLoading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-white/10 bg-neutral-900/80 p-5 text-white backdrop-blur-md">
        <Loader2 className="h-7 w-7 animate-spin" />
      </div>
    )
  }

  if (hasError || !resolvedUrl) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-xl bg-neutral-900/80 px-6 py-8 text-neutral-300">
        <ImageOff className="h-8 w-8 text-neutral-400" />
        <span className="text-sm">{media?.fileName || altText || "Media"}</span>
      </div>
    )
  }

  if (isVideo) {
    return (
      <video
        key={resolvedUrl}
        src={resolvedUrl}
        controls
        preload="metadata"
        onError={() => setFailedUrl(resolvedUrl)}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 max-h-full max-w-full object-contain"
      />
    )
  }

  return (
    <>
      {/* Ambient blurred backdrop matching Facebook's media stage */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      >
        <img
          src={resolvedUrl}
          alt=""
          className="h-full w-full scale-125 object-cover opacity-25 blur-3xl select-none"
        />
        <div className="absolute inset-0 bg-black/35" />
      </div>

      <img
        key={resolvedUrl}
        src={resolvedUrl}
        alt={media?.fileName || altText || "Post media"}
        onError={() => setFailedUrl(resolvedUrl)}
        onClick={onClick}
        draggable={false}
        className={`relative z-10 max-h-full max-w-full object-contain select-none ${
          onClick ? "cursor-pointer" : ""
        } ${
          isDragging ? "transition-none" : "transition-transform duration-150 ease-out"
        }`}
        style={{
          transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
        }}
      />
    </>
  )
}

const PostDetailModal = ({
  open,
  onClose,
  initialPost,
  canManageRootPost = false,
  onEditRootPost,
  onDeleteRootPost,
  onShareRootToWall,
  onHashtagClick = null,
  syncUrl = true,
  usePortal = true,
}) => {
  useScrollLock(Boolean(open))
  const { lang: paramLang } = useParams()
  const { t, language } = useLanguage()
  const currentLang = paramLang || language || "vi"
  const { user, isAuthenticated } = useAuth()
  const { openAuthModal } = useAuthModal()
  const dialogRef = useRef(null)
  const originUrlRef = useRef(null)
  const pushedDepthRef = useRef(0)
  const closingFromPopStateRef = useRef(false)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  const seedKey = `${open ? "1" : "0"}_${initialPost?.postId ?? initialPost?.id ?? initialPost?.slug ?? ""}`
  const [prevSeedKey, setPrevSeedKey] = useState(seedKey)
  const [postStack, setPostStack] = useState(() =>
    initialPost ? [initialPost] : [],
  )
  const [mediaIndex, setMediaIndex] = useState(0)
  const [scale, setScale] = useState(1)
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const [previewDoc, setPreviewDoc] = useState(null)
  const [fullscreenOpen, setFullscreenOpen] = useState(false)
  const [isReportModalOpen, setIsReportModalOpen] = useState(false)

  if (seedKey !== prevSeedKey) {
    setPrevSeedKey(seedKey)
    setPostStack(initialPost ? [initialPost] : [])
    setMediaIndex(0)
    setScale(1)
    setPosition({ x: 0, y: 0 })
    setIsDragging(false)
    setPreviewDoc(null)
    setFullscreenOpen(false)
    setIsReportModalOpen(false)
  }

  const isRootView = postStack.length <= 1
  const currentSeed = postStack[postStack.length - 1] || initialPost
  const activePostId = currentSeed?.postId ?? currentSeed?.id
  const activeSlug = !activePostId ? currentSeed?.slug : null

  const { data: postByIdData, isFetching: isFetchingById } =
    useGetPostByIdQuery(activePostId, {
      skip: !open || !activePostId,
    })

  const { data: postBySlugData, isFetching: isFetchingBySlug } =
    useGetPublicPostBySlugQuery(activeSlug, {
      skip: !open || Boolean(activePostId) || !activeSlug,
    })

  const fetchedPost =
    postByIdData?.data ??
    postByIdData ??
    postBySlugData?.data ??
    postBySlugData ??
    null

  const resolvedPost = useMemo(
    () => (fetchedPost ? { ...currentSeed, ...fetchedPost } : currentSeed),
    [currentSeed, fetchedPost],
  )

  const resolvedPostId = resolvedPost?.postId ?? resolvedPost?.id
  const isLoadingFullContent =
    (isFetchingById || isFetchingBySlug) &&
    !resolvedPost?.content &&
    !resolvedPost?.contentUrl &&
    !resolvedPost?.ContentUrl

  const { data: postReactions } = useGetPostReactionsQuery(resolvedPostId, {
    skip: !open || !resolvedPostId,
  })

  const { handleReact } = usePostReaction(resolvedPost)
  const {
    shareUrl,
    sharePreview,
    isShareModalOpen,
    setIsShareModalOpen,
    handleShare: triggerShare,
  } = useSharePost()
  const [reportPost, { isLoading: isReporting }] = useReportPostMutation()

  const sharedPost = resolvedPost?.sharedPost || null
  const isPublicPost =
    !resolvedPost?.privacy || isPublicPostPrivacy(resolvedPost.privacy)
  const isPublicSharedPost =
    sharedPost?.privacy == null
      ? isPublicPost
      : isPublicPostPrivacy(sharedPost.privacy)

  const ownVisualMedia = useMemo(
    () =>
      (resolvedPost?.media || []).filter(
        (m) => m.mediaType === "Image" || m.mediaType === "Video",
      ),
    [resolvedPost?.media],
  )

  const sharedVisualMedia = useMemo(
    () =>
      (!ownVisualMedia.length && Array.isArray(sharedPost?.media)
        ? sharedPost.media
        : []
      ).filter((m) => m.mediaType === "Image" || m.mediaType === "Video"),
    [ownVisualMedia.length, sharedPost],
  )

  const usingSharedStageMedia =
    ownVisualMedia.length === 0 && sharedVisualMedia.length > 0
  const stageMedia =
    ownVisualMedia.length > 0 ? ownVisualMedia : sharedVisualMedia
  const hasStageMedia = stageMedia.length > 0
  const stageIsPublic = usingSharedStageMedia
    ? isPublicSharedPost
    : isPublicPost

  const safeMediaIndex =
    stageMedia.length > 0
      ? Math.min(mediaIndex, stageMedia.length - 1)
      : 0
  const activeStageItem = hasStageMedia ? stageMedia[safeMediaIndex] : null
  const isActiveStageImage =
    Boolean(activeStageItem) && activeStageItem.mediaType !== "Video"

  const ownDocuments = useMemo(
    () =>
      (resolvedPost?.media || []).filter(
        (m) => m.mediaType !== "Image" && m.mediaType !== "Video",
      ),
    [resolvedPost?.media],
  )

  const sharedDocuments = useMemo(
    () =>
      (sharedPost?.media || []).filter(
        (m) => m.mediaType !== "Image" && m.mediaType !== "Video",
      ),
    [sharedPost?.media],
  )

  const resetZoom = useCallback(() => {
    setScale(1)
    setPosition({ x: 0, y: 0 })
    setIsDragging(false)
  }, [])

  const canGoPrevMedia = stageMedia.length > 1 && safeMediaIndex > 0
  const canGoNextMedia =
    stageMedia.length > 1 && safeMediaIndex < stageMedia.length - 1

  const handlePrevMedia = useCallback(
    (e) => {
      e?.stopPropagation()
      if (safeMediaIndex > 0) {
        resetZoom()
        setMediaIndex(safeMediaIndex - 1)
      }
    },
    [safeMediaIndex, resetZoom],
  )

  const handleNextMedia = useCallback(
    (e) => {
      e?.stopPropagation()
      if (safeMediaIndex < stageMedia.length - 1) {
        resetZoom()
        setMediaIndex(safeMediaIndex + 1)
      }
    },
    [safeMediaIndex, stageMedia.length, resetZoom],
  )

  const buildPostUrl = useCallback(
    (target) => {
      if (!target) return null
      const targetId = target.postId ?? target.id
      const isTargetPublic =
        !target.privacy || isPublicPostPrivacy(target.privacy)
      const segment =
        (target.sharedPost || !isTargetPublic) && targetId != null
          ? targetId
          : target.slug || targetId
      if (!segment) return null
      return `/${currentLang}/cat-speak/news/${encodeURIComponent(segment)}`
    },
    [currentLang],
  )

  const restoreOriginUrl = useCallback(() => {
    if (!syncUrl || typeof window === "undefined") return
    const depth = pushedDepthRef.current
    if (depth > 0 && !closingFromPopStateRef.current) {
      pushedDepthRef.current = 0
      const targetOrigin = originUrlRef.current
      if (targetOrigin) {
        window.history.replaceState(null, "", targetOrigin)
      } else {
        window.history.go(-depth)
      }
    }
    originUrlRef.current = null
    closingFromPopStateRef.current = false
  }, [syncUrl])

  const handleRequestClose = useCallback(() => {
    restoreOriginUrl()
    onCloseRef.current?.()
  }, [restoreOriginUrl])

  useEffect(() => {
    if (!open || !syncUrl || typeof window === "undefined") return undefined

    if (originUrlRef.current === null) {
      originUrlRef.current =
        window.location.pathname +
        window.location.search +
        window.location.hash
    }

    const rootUrl = buildPostUrl(initialPost)
    if (rootUrl && pushedDepthRef.current === 0) {
      const currentUrl =
        window.location.pathname +
        window.location.search +
        window.location.hash
      if (currentUrl !== rootUrl) {
        window.history.pushState(
          { postDetailModal: true, depth: 1 },
          "",
          rootUrl,
        )
        pushedDepthRef.current = 1
      }
    }

    const handlePopState = () => {
      if (pushedDepthRef.current > 1) {
        pushedDepthRef.current -= 1
        resetZoom()
        setMediaIndex(0)
        setPostStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))
        return
      }
      if (pushedDepthRef.current === 1) {
        pushedDepthRef.current = 0
        originUrlRef.current = null
        closingFromPopStateRef.current = true
        onCloseRef.current?.()
      }
    }

    window.addEventListener("popstate", handlePopState)
    return () => {
      window.removeEventListener("popstate", handlePopState)
      if (pushedDepthRef.current > 0 && originUrlRef.current) {
        const targetOrigin = originUrlRef.current
        pushedDepthRef.current = 0
        originUrlRef.current = null
        window.history.replaceState(null, "", targetOrigin)
      }
    }
  }, [open, syncUrl, initialPost, buildPostUrl, resetZoom])

  const handleOpenOriginalPost = useCallback(
    (e) => {
      if (
        e &&
        (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (e.button != null && e.button !== 0))
      ) {
        return
      }
      e?.preventDefault()
      e?.stopPropagation()
      if (!sharedPost) return
      resetZoom()
      setMediaIndex(0)
      setPostStack((prev) => [...prev, sharedPost])
      if (syncUrl && typeof window !== "undefined") {
        const origUrl = buildPostUrl(sharedPost)
        if (origUrl) {
          const nextDepth = pushedDepthRef.current + 1
          window.history.pushState(
            { postDetailModal: true, depth: nextDepth },
            "",
            origUrl,
          )
          pushedDepthRef.current = nextDepth
        }
      }
    },
    [sharedPost, resetZoom, syncUrl, buildPostUrl],
  )

  const handleBackToSharedPost = useCallback(() => {
    resetZoom()
    setMediaIndex(0)
    if (syncUrl && typeof window !== "undefined" && pushedDepthRef.current > 1) {
      pushedDepthRef.current -= 1
      const prevPost = postStack[postStack.length - 2]
      const prevUrl = buildPostUrl(prevPost)
      if (prevUrl) {
        window.history.replaceState(
          { postDetailModal: true, depth: pushedDepthRef.current },
          "",
          prevUrl,
        )
      }
    }
    setPostStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))
  }, [resetZoom, syncUrl, postStack, buildPostUrl])

  // Keyboard shortcuts: Escape closes topmost modal, Left/Right navigates stage media
  useEffect(() => {
    if (!open) return undefined

    const handleKeyDown = (event) => {
      if (!dialogRef.current) return

      const openDialogs = Array.from(
        document.querySelectorAll('[role="dialog"][aria-modal="true"]'),
      )
      const topMostDialog = openDialogs[openDialogs.length - 1]
      if (topMostDialog && topMostDialog !== dialogRef.current) return

      if (event.key === "Escape") {
        event.preventDefault()
        handleRequestClose()
        return
      }

      const targetTag = event.target?.tagName
      const isTypingTarget =
        targetTag === "INPUT" ||
        targetTag === "TEXTAREA" ||
        event.target?.isContentEditable

      if (!isTypingTarget && hasStageMedia) {
        if (event.key === "ArrowLeft") {
          handlePrevMedia(event)
        } else if (event.key === "ArrowRight") {
          handleNextMedia(event)
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [open, handleRequestClose, hasStageMedia, handlePrevMedia, handleNextMedia])

  if (!open || !resolvedPost) return null

  const currentUserId = user?.accountId ?? user?.id ?? user?.userId
  const postAuthorId =
    resolvedPost?.accountId ?? resolvedPost?.authorId ?? resolvedPost?.userId
  const isPostOwner =
    currentUserId != null &&
    postAuthorId != null &&
    String(currentUserId) === String(postAuthorId)
  const isOfficialNews =
    Number(resolvedPost?.postType) === 1 ||
    String(resolvedPost?.postType || "").toLowerCase() === "communityarticle"
  const canManageCurrent = Boolean(
    isRootView && canManageRootPost && !isOfficialNews,
  )

  const displayTitle = sharedPost
    ? isUsablePostTitle(resolvedPost.title)
      ? resolvedPost.title.trim()
      : isUsablePostTitle(sharedPost.title)
        ? sharedPost.title.trim()
        : t.news?.newsDetail?.sharedPostFallback ||
          (language === "vi" ? "Bài viết được chia sẻ" : "Shared post")
    : isUsablePostTitle(resolvedPost?.title)
      ? resolvedPost.title.trim()
      : null

  const hasOwnText = Boolean(
    (resolvedPost?.content && String(resolvedPost.content).trim()) ||
      resolvedPost?.contentUrl ||
      resolvedPost?.ContentUrl ||
      (resolvedPost?.excerpt && String(resolvedPost.excerpt).trim()),
  )

  const authorDisplayName = resolvedPost?.authorName || "User"
  const modalWindowTitle =
    language === "vi"
      ? `Bài viết của ${authorDisplayName}`
      : `${authorDisplayName}'s post`

  const handleDownloadDoc = (e, doc) => {
    e.stopPropagation()
    if (!doc?.mediaUrl) return
    if (isProtectedMediaUrl(doc.mediaUrl)) {
      downloadAuthenticatedFile(doc.mediaUrl, doc.fileName || "download").catch(
        (err) => console.error("Failed to download document", err),
      )
      return
    }
    const safeDocUrl = getSafeHttpUrlOrRelative(doc.mediaUrl)
    if (safeDocUrl) {
      window.open(safeDocUrl, "_blank", "noopener,noreferrer")
    }
  }

  const handleWheelZoom = (e) => {
    if (!isActiveStageImage) return
    e.stopPropagation()
    const delta = e.deltaY > 0 ? -0.2 : 0.2
    setScale((prev) => {
      const next = Math.min(Math.max(Number((prev + delta).toFixed(2)), 1), 4)
      if (next <= 1) setPosition({ x: 0, y: 0 })
      return next
    })
  }

  const handleStageMouseDown = (e) => {
    if (!isActiveStageImage || scale <= 1) return
    setIsDragging(true)
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y })
  }

  const handleStageMouseMove = (e) => {
    if (!isDragging) return
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    })
  }

  const handleStageMouseUp = () => {
    if (isDragging) setIsDragging(false)
  }

  const isZoomed = scale > 1 || position.x !== 0 || position.y !== 0

  const modalBody = (
    <div
      data-testid="post-detail-modal-backdrop"
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/75 p-0 backdrop-blur-[2px] sm:p-4 md:p-6"
      onClick={handleRequestClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={displayTitle || modalWindowTitle}
        data-testid="post-detail-modal"
        onClick={(e) => e.stopPropagation()}
        className={
          hasStageMedia
            ? "relative flex h-full w-full flex-col overflow-hidden bg-white text-gray-900 shadow-2xl dark:bg-[#1A1A1A] dark:text-white sm:h-[90vh] sm:max-h-[900px] sm:max-w-[1320px] sm:rounded-2xl sm:border sm:border-white/15 lg:flex-row"
            : "relative flex h-full w-full flex-col overflow-hidden bg-white text-gray-900 shadow-2xl dark:bg-[#1A1A1A] dark:text-white sm:h-[88vh] sm:max-h-[860px] sm:max-w-2xl sm:rounded-2xl sm:border sm:border-border dark:sm:border-[#3F3F3F]"
        }
      >
        {/* ── Left Pane: Facebook-style Dark Media Stage (when visual media exists) ── */}
        {hasStageMedia && (
          <div
            data-testid="post-detail-media-stage"
            onWheel={handleWheelZoom}
            onMouseDown={handleStageMouseDown}
            onMouseMove={handleStageMouseMove}
            onMouseUp={handleStageMouseUp}
            onMouseLeave={handleStageMouseUp}
            className={`relative flex max-h-[42vh] min-h-[240px] flex-1 items-center justify-center overflow-hidden bg-[#0B0B0C] select-none lg:max-h-none lg:min-h-0 ${
              isActiveStageImage && scale > 1
                ? isDragging
                  ? "cursor-grabbing"
                  : "cursor-grab"
                : ""
            }`}
          >
            <div
              className="absolute top-3 left-3 z-30"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <IconButton
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleRequestClose}
                aria-label={t.common?.closeDialog || "Đóng"}
                className="shrink-0 rounded-full border border-white/10 bg-black/60 text-white backdrop-blur-md hover:bg-black/80"
              >
                <X className="h-5 w-5" />
              </IconButton>
            </div>

            {/* Top-left: Media counter */}
            {stageMedia.length > 1 && (
              <div className="absolute top-3 left-16 z-30 flex items-center gap-2">
                <span className="rounded-full border border-white/10 bg-black/60 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md">
                  {safeMediaIndex + 1} / {stageMedia.length}
                </span>
              </div>
            )}

            {/* Top-right: Zoom & Fullscreen Controls (matching Facebook viewer toolbar) */}
            {isActiveStageImage && (
              <div
                className="absolute top-3 right-3 z-30 flex items-center gap-1.5"
                onMouseDown={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() =>
                    setScale((prev) => Math.min(Number((prev + 0.4).toFixed(2)), 4))
                  }
                  aria-label="Zoom in"
                  title="Phóng to"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-black/60 text-white backdrop-blur-md transition hover:bg-black/80"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setScale((prev) => {
                      const next = Math.max(Number((prev - 0.4).toFixed(2)), 1)
                      if (next <= 1) setPosition({ x: 0, y: 0 })
                      return next
                    })
                  }
                  disabled={scale <= 1}
                  aria-label="Zoom out"
                  title="Thu nhỏ"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-black/60 text-white backdrop-blur-md transition hover:bg-black/80 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                {isZoomed && (
                  <button
                    type="button"
                    onClick={resetZoom}
                    aria-label="Reset zoom"
                    title="Đặt lại khung nhìn"
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-black/60 text-white backdrop-blur-md transition hover:bg-black/80"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setFullscreenOpen(true)}
                  aria-label="Fullscreen"
                  title="Xem toàn màn hình"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-black/60 text-white backdrop-blur-md transition hover:bg-black/80"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Previous / Next Arrows */}
            {canGoPrevMedia && (
              <button
                type="button"
                onClick={handlePrevMedia}
                onMouseDown={(e) => e.stopPropagation()}
                aria-label="Previous media"
                className="absolute top-1/2 left-3 z-30 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/60 text-white backdrop-blur-md transition hover:scale-105 hover:bg-black/80"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
            )}

            {canGoNextMedia && (
              <button
                type="button"
                onClick={handleNextMedia}
                onMouseDown={(e) => e.stopPropagation()}
                aria-label="Next media"
                className="absolute top-1/2 right-3 z-30 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/60 text-white backdrop-blur-md transition hover:scale-105 hover:bg-black/80"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            )}

            {/* Active Image / Video */}
            <StageMediaDisplay
              media={activeStageItem}
              isPublicPost={stageIsPublic}
              scale={scale}
              position={position}
              isDragging={isDragging}
              altText={displayTitle}
              onClick={sharedPost ? handleOpenOriginalPost : undefined}
            />
          </div>
        )}

        {/* ── Right Pane (or Full Centered Window when text-only): Post Details & Comments ── */}
        <div
          className={
            hasStageMedia
              ? "flex min-h-0 w-full flex-1 flex-col border-t border-border bg-white dark:border-[#2E2E2E] dark:bg-[#1A1A1A] lg:h-full lg:w-[420px] lg:flex-initial lg:shrink-0 lg:border-t-0 lg:border-l xl:w-[450px]"
              : "flex min-h-0 w-full flex-1 flex-col bg-white dark:bg-[#1A1A1A]"
          }
        >
          {/* Window Header Bar */}
          {(!hasStageMedia || !isRootView) && (
            <div className="flex min-h-[52px] shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-2 dark:border-[#2E2E2E]">
              {!isRootView ? (
                <button
                  type="button"
                  onClick={handleBackToSharedPost}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold text-cath-red-700 transition hover:bg-rose-50 dark:text-red-400 dark:hover:bg-red-950/30"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>
                    {language === "vi"
                      ? "Quay lại bài chia sẻ"
                      : "Back to shared post"}
                  </span>
                </button>
              ) : (
                <h2 className="truncate text-sm font-bold text-slate-900 dark:text-white sm:text-base">
                  {modalWindowTitle}
                </h2>
              )}

              {!hasStageMedia && (
                <div className="flex shrink-0 items-center gap-1.5">
                  <IconButton
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleRequestClose}
                    aria-label={t.common?.closeDialog || "Đóng"}
                    className="shrink-0"
                  >
                    <X className="h-5 w-5" />
                  </IconButton>
                </div>
              )}
            </div>
          )}

          {/* Scrollable Post Content + Comments List + Sticky Bottom Comment Input */}
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-3">
            <div className="space-y-3">
              <PostHeader
                post={resolvedPost}
                isOwnProfile={canManageCurrent}
                onEdit={() => {
                  handleRequestClose()
                  onEditRootPost?.()
                }}
                onDelete={() => {
                  handleRequestClose()
                  onDeleteRootPost?.()
                }}
                canReport={!isPostOwner && !isOfficialNews}
                onReport={() => {
                  if (!isAuthenticated) {
                    openAuthModal("login")
                    return
                  }
                  setIsReportModalOpen(true)
                }}
                canSave
                onShareToWall={
                  isRootView && onShareRootToWall
                    ? () => {
                        handleRequestClose()
                        onShareRootToWall()
                      }
                    : undefined
                }
              />

              {/* Regular post title (for non-share posts) or share context note */}
              {sharedPost ? (
                <p className="text-xs font-medium text-secondary dark:text-neutral-400">
                  {t.news?.newsDetail?.sharedThisPost ||
                    (language === "vi"
                      ? "đã chia sẻ một bài viết"
                      : "shared a post")}
                </p>
              ) : (
                displayTitle && (
                  <h3 className="text-lg font-bold leading-snug text-slate-900 break-words dark:text-white">
                    {displayTitle}
                  </h3>
                )
              )}

              {/* Full Post / Share Comment Content */}
              {hasOwnText && (
                <div className="text-sm leading-relaxed text-slate-800 dark:text-neutral-200">
                  <PostContent
                    html={resolvedPost?.content}
                    contentUrl={
                      resolvedPost?.contentUrl || resolvedPost?.ContentUrl
                    }
                    fallback={resolvedPost?.excerpt}
                    onHashtagClick={
                      onHashtagClick
                        ? (tag) => {
                            handleRequestClose()
                            onHashtagClick(tag)
                          }
                        : null
                    }
                  />
                </div>
              )}

              {isLoadingFullContent && (
                <div className="flex items-center gap-2 py-1 text-xs text-secondary dark:text-neutral-400">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-cath-red-700 dark:text-red-400" />
                  <span>{t.common?.loading || "Đang tải nội dung..."}</span>
                </div>
              )}

              {/* Embedded Original Post Card (when viewing a shared post) */}
              {sharedPost && (
                <div
                  data-testid="modal-embedded-shared-post"
                  className="rounded-xl border border-border bg-gray-50/70 p-3.5 transition-colors hover:border-cath-red-700/40 dark:border-[#3F3F3F] dark:bg-[#222222] dark:hover:border-red-400/40"
                >
                  <a
                    href={`/${currentLang}/cat-speak/news/${sharedPost.postId}`}
                    onClick={handleOpenOriginalPost}
                    className="block cursor-pointer rounded-lg focus:outline-none"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <Avatar
                          size={32}
                          src={sharedPost.avatarUrl}
                          name={sharedPost.authorName || "User"}
                        />
                        <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {sharedPost.authorName || "User"}
                        </span>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-cath-red-700 dark:text-red-400">
                        {language === "vi" ? "Xem bài gốc" : "View original"}
                      </span>
                    </div>

                    <h4 className="mt-2 text-base font-bold text-slate-900 transition-colors hover:text-cath-red-700 dark:text-white dark:hover:text-red-400">
                      {isUsablePostTitle(sharedPost.title)
                        ? sharedPost.title.trim()
                        : t.news?.newsDetail?.originalPost ||
                          (language === "vi" ? "Bài viết gốc" : "Original post")}
                    </h4>

                    {sharedPost.excerpt && (
                      <p className="mt-1 line-clamp-4 text-sm text-secondary dark:text-neutral-300">
                        {sharedPost.excerpt}
                      </p>
                    )}
                  </a>

                  {sharedDocuments.length > 0 && (
                    <div className="mt-3 flex flex-col gap-2">
                      {sharedDocuments.map((doc) => (
                        <FileAttachmentItem
                          key={doc.postMediaId || doc.mediaUrl}
                          fileName={
                            doc.fileName ||
                            t.profile?.post?.document ||
                            "Tài liệu"
                          }
                          fileSize={doc.fileSize}
                          onClick={() => setPreviewDoc(doc)}
                          className="cursor-pointer transition-colors hover:bg-gray-100 dark:hover:bg-[#2C2C2C]"
                          rightAction={
                            <IconButton
                              as="button"
                              type="button"
                              onClick={(e) => handleDownloadDoc(e, doc)}
                              variant="ghost"
                              size="sm"
                              className="shrink-0"
                              title="Tải xuống"
                            >
                              <Download size={18} />
                            </IconButton>
                          }
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Own Document Attachments */}
              {ownDocuments.length > 0 && (
                <div className="flex flex-col gap-2 pt-1">
                  {ownDocuments.map((doc) => (
                    <FileAttachmentItem
                      key={doc.postMediaId || doc.mediaUrl}
                      fileName={
                        doc.fileName || t.profile?.post?.document || "Tài liệu"
                      }
                      fileSize={doc.fileSize}
                      onClick={() => setPreviewDoc(doc)}
                      className="cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-[#272727]"
                      rightAction={
                        <IconButton
                          as="button"
                          type="button"
                          onClick={(e) => handleDownloadDoc(e, doc)}
                          variant="ghost"
                          size="sm"
                          className="shrink-0"
                          title="Tải xuống"
                        >
                          <Download size={18} />
                        </IconButton>
                      }
                    />
                  ))}
                </div>
              )}

              {/* Views & Reaction Badges Summary */}
              <div className="flex items-center justify-between pt-1 text-sm text-secondary dark:text-[#AAAAAA]">
                <span>
                  {typeof resolvedPost?.viewCount === "number"
                    ? resolvedPost.viewCount.toLocaleString()
                    : resolvedPost?.viewCount || 0}{" "}
                  {formatCountUnit(
                    resolvedPost?.viewCount || 0,
                    t.profile?.post?.header?.view || "view",
                    t.profile?.post?.header?.views || "views",
                    language,
                  )}
                </span>

                <ReactionStackedBadges
                  postId={resolvedPostId}
                  reactions={postReactions || resolvedPost?.reactions}
                  totalReactions={resolvedPost?.totalReactions}
                  topReactionTypes={resolvedPost?.topReactionTypes}
                />
              </div>
            </div>

            {/* Like / Comment / Share Action Bar */}
            <div className="-mx-4 my-3 border-b border-border dark:border-[#2E2E2E]">
              <PostActionBar
                post={resolvedPost}
                isCommentsOpen
                onToggleComments={() =>
                  dialogRef.current?.querySelector("textarea")?.focus()
                }
                onReact={handleReact}
                onShare={(e) => triggerShare(e, resolvedPost)}
              />
            </div>

            {/* Comments List + Sticky Bottom Comment Input */}
            {resolvedPostId && (
              <CommentsSection
                key={resolvedPostId}
                postId={resolvedPostId}
                totalComments={
                  resolvedPost?.totalComments ?? resolvedPost?.commentCount ?? 0
                }
                stickyBottomComposer
              />
            )}
          </div>
        </div>
      </div>

      {/* Child Modals (render at z-[1300] / z-[9999] cleanly above z-[1200]) */}
      {isShareModalOpen && (
        <ShareModal
          open={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          shareUrl={shareUrl}
          preview={sharePreview}
        />
      )}

      {previewDoc && (
        <FilePreviewModal
          open={Boolean(previewDoc)}
          onClose={() => setPreviewDoc(null)}
          item={previewDoc}
          recordMaterialView={false}
        />
      )}

      {fullscreenOpen && hasStageMedia && (
        <MediaViewerModal
          mediaList={stageMedia}
          initialIndex={safeMediaIndex}
          onClose={() => setFullscreenOpen(false)}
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
          if (!resolvedPostId) return
          await reportPost({
            postId: resolvedPostId,
            category,
            reasonKey,
            description,
          }).unwrap()
        }}
      />
    </div>
  )

  return usePortal ? createPortal(modalBody, document.body) : modalBody
}

export default PostDetailModal
