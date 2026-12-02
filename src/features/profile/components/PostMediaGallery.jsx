import React, { useState, useMemo, useEffect } from "react"
import { Download, Play, Image as ImageIcon } from "lucide-react"
import MediaViewerModal from "@/shared/components/ui/MediaViewerModal"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import FileAttachmentItem from "@/shared/components/ui/FileAttachmentItem"
import FilePreviewModal from "@/shared/components/ui/FilePreviewModal"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getImageUrl } from "@/shared/utils/imageUtils"
import {
  downloadAuthenticatedFile,
  isProtectedMediaUrl,
  useAuthenticatedMediaUrl,
} from "@/shared/utils/authenticatedMedia"
import { getSafeHttpUrlOrRelative } from "@/shared/utils/safeUrl"

/**
 * Unified tile component for both Images and Videos
 */
const VisualMediaItem = ({
  media,
  onClick,
  className = "",
  isSingle = false,
  isOverlay = false,
  overlayCount = 0,
  isPublicPost = false,
}) => {
  const [hasError, setHasError] = useState(false)
  const { t } = useLanguage()
  const isVideo = media.mediaType === "Video"
  // ISS-68 / CS-07: Public posts load directly through <img>/<video>; every
  // other privacy value keeps the authenticated gateway fetch.
  const needsAuth = !isPublicPost && isProtectedMediaUrl(media.mediaUrl)
  const { url: authenticatedUrl, isLoading } = useAuthenticatedMediaUrl(
    needsAuth ? media.mediaUrl : null,
  )
  const resolvedUrl = needsAuth ? authenticatedUrl : getImageUrl(media.mediaUrl)

  useEffect(() => {
    setHasError(false)
  }, [resolvedUrl])

  // Single video player with inline controls
  if (isVideo && isSingle) {
    return (
      <div
        className={`relative w-full rounded-xl overflow-hidden bg-black border border-border flex items-center justify-center ${className}`}
      >
        <video
          src={resolvedUrl || undefined}
          controls
          preload="metadata"
          className="w-full h-full object-contain bg-black"
          onClick={(e) => e.stopPropagation()}
        />
      </div>
    )
  }

  return (
    <div
      onClick={onClick}
      className={`relative group cursor-pointer overflow-hidden rounded-xl bg-gray-100 border border-border flex items-center justify-center ${className}`}
    >
      {isVideo ? (
        <div className="relative w-full h-full flex items-center justify-center bg-black">
          <video
            src={resolvedUrl || undefined}
            preload="metadata"
            className="w-full h-full object-contain bg-black"
            onClick={(e) => {
              e.stopPropagation()
              onClick?.()
            }}
          />
          <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/35 transition-colors pointer-events-none">
            <div className="w-12 h-12 rounded-full bg-black/60 text-white flex items-center justify-center backdrop-blur-sm shadow-lg group-hover:scale-110 transition-transform">
              <Play className="w-6 h-6 fill-white ml-0.5" />
            </div>
          </div>
        </div>
      ) : !isVideo && needsAuth && isLoading ? (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gray-100 dark:bg-[#242424] p-2">
          <ImageIcon className="w-8 h-8 opacity-50 text-gray-500 dark:text-neutral-400 animate-pulse" />
        </div>
      ) : hasError || !resolvedUrl ? (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gray-100 dark:bg-[#242424] text-gray-600 dark:text-neutral-300 border border-border dark:border-[#3F3F3F] p-2">
          <ImageIcon className="w-8 h-8 opacity-75 mb-1 text-gray-500 dark:text-neutral-400" />
          <span className="text-[11px] font-medium text-gray-600 dark:text-neutral-300 text-center truncate w-full px-1">
            {t.common?.imageLoadError || "Unable to load image"}
          </span>
        </div>
      ) : (
        <img
          src={resolvedUrl}
          alt={media.fileName || "Post media"}
          loading="lazy"
          onError={() => setHasError(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      )}

      {/* Dark hover tint */}
      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors pointer-events-none" />

      {/* Overflow overlay badge (+N) */}
      {isOverlay && overlayCount > 0 && (
        <div className="absolute inset-0 bg-black/65 backdrop-blur-[2px] flex items-center justify-center text-white font-bold text-2xl sm:text-3xl z-10 transition-colors group-hover:bg-black/75">
          +{overlayCount}
        </div>
      )}
    </div>
  )
}

/**
 * Single Visual Media with Facebook-style adaptive rendering:
 * - Nếu tỷ lệ giữa w và h <= 2 (hoặc ngược lại, tức 0.5 <= ratio <= 2): Hiển thị chính xác tỷ lệ ảnh
 * - Nếu tỷ lệ giữa w và h > 2 (hoặc ngược lại, tức ratio > 2 hoặc ratio < 0.5): Hiển thị đầy đủ ảnh trong khung 2:3 chiều ngang (3:2) + hiệu ứng blur phần thừa
 */
const SingleVisualMediaItem = ({
  media,
  onClick,
  isPublicPost = false,
}) => {
  const [dimensions, setDimensions] = useState(null)
  const [hasError, setHasError] = useState(false)
  const { t } = useLanguage()
  const isVideo = media.mediaType === "Video"

  const rawUrl = media?.mediaUrl || media?.url
  // ISS-68 / CS-07: Public posts are loaded by the browser directly so the
  // 302 redirect to S3 is not blocked by a JavaScript CORS fetch.
  const needsAuth = !isPublicPost && isProtectedMediaUrl(rawUrl)
  const { url: authenticatedUrl, isLoading } = useAuthenticatedMediaUrl(
    needsAuth ? rawUrl : null,
  )
  const resolvedUrl = needsAuth ? authenticatedUrl : getImageUrl(rawUrl)

  useEffect(() => {
    setHasError(false)
    if (!resolvedUrl || isVideo) return
    let active = true
    const img = new Image()
    img.src = resolvedUrl

    const handleSuccess = () => {
      if (active && img.naturalWidth && img.naturalHeight) {
        setDimensions({
          width: img.naturalWidth,
          height: img.naturalHeight,
        })
      }
    }

    if (img.complete && img.naturalWidth && img.naturalHeight) {
      handleSuccess()
    } else {
      img.onload = handleSuccess
      img.onerror = () => {
        if (active) setHasError(true)
      }
    }

    return () => {
      active = false
    }
  }, [resolvedUrl, isVideo])

  // Single video player with inline controls (giữ nguyên hành vi video)
  if (isVideo) {
    return (
      <div className="relative w-full rounded-xl overflow-hidden bg-black border border-border flex items-center justify-center aspect-video max-h-[500px]">
        <video
          src={resolvedUrl}
          controls
          preload="metadata"
          className="w-full h-full object-contain bg-black"
          onClick={(e) => e.stopPropagation()}
        />
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="w-full aspect-video max-h-[500px] flex items-center justify-center bg-gray-100 rounded-xl border border-border">
        <ImageIcon className="w-8 h-8 opacity-40 text-gray-400" />
      </div>
    )
  }

  if (hasError || !resolvedUrl) {
    return (
      <div className="w-full aspect-video max-h-[500px] flex flex-col items-center justify-center bg-gray-100 dark:bg-[#242424] text-gray-600 dark:text-neutral-300 p-2 rounded-xl border border-border dark:border-[#3F3F3F]">
        <ImageIcon className="w-8 h-8 opacity-75 mb-1 text-gray-500 dark:text-neutral-400" />
        <span className="text-[11px] font-medium text-gray-600 dark:text-neutral-300 text-center truncate w-full px-1">
          {t.common?.imageLoadError || "Unable to load image"}
        </span>
      </div>
    )
  }

  const { width, height } = dimensions || {}
  const ratio = width && height ? width / height : null

  // Rule:
  // - Nếu tỷ lệ giữa w và h <= 2 (hoặc ngược lại, tức 0.5 <= ratio <= 2): Hiển thị chính xác tỷ lệ ảnh
  // - Nếu tỷ lệ giữa w và h > 2 (hoặc ngược lại, tức ratio > 2 hoặc ratio < 0.5): Hiển thị trong khung 2:3 chiều ngang (3:2) + blur phần thừa
  const isExtremeRatio = ratio !== null && (ratio > 2 || ratio < 0.5)

  const containerStyle = dimensions
    ? {
        aspectRatio: isExtremeRatio ? "3 / 2" : `${width} / ${height}`,
      }
    : undefined

  return (
    <div
      onClick={onClick}
      style={containerStyle}
      className={`relative group cursor-pointer overflow-hidden rounded-xl bg-gray-900 border border-border flex items-center justify-center w-full ${
        !dimensions ? "aspect-video max-h-[500px] bg-gray-100" : ""
      }`}
    >
      {isExtremeRatio ? (
        <>
          {/* Blurred backdrop image filling extra space */}
          <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
            <img
              src={resolvedUrl}
              alt=""
              aria-hidden="true"
              className="w-full h-full object-cover blur-2xl scale-125 select-none"
              style={{ filter: "blur(30px)", transform: "scale(1.3)" }}
            />
            {/* Subtle dark tint overlay */}
            <div className="absolute inset-0 bg-black/15" />
          </div>

          {/* Main Image shown fully without crop */}
          <img
            src={resolvedUrl}
            alt={media.fileName || "Post media"}
            loading="lazy"
            onLoad={(e) => {
              const { naturalWidth, naturalHeight } = e.target
              if (naturalWidth && naturalHeight) {
                setDimensions({ width: naturalWidth, height: naturalHeight })
              }
            }}
            onError={() => setHasError(true)}
            className="relative z-10 w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
          />
        </>
      ) : (
        <img
          src={resolvedUrl}
          alt={media.fileName || "Post media"}
          loading="lazy"
          onLoad={(e) => {
            const { naturalWidth, naturalHeight } = e.target
            if (naturalWidth && naturalHeight) {
              setDimensions({ width: naturalWidth, height: naturalHeight })
            }
          }}
          onError={() => setHasError(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      )}

      {/* Dark hover tint */}
      <div className="absolute inset-0 z-20 bg-black/0 group-hover:bg-black/10 transition-colors pointer-events-none" />
    </div>
  )
}

/**
 * Adaptive Gallery Layout for 1 to 5+ visual media items
 */
const VisualMediaGrid = ({ mediaList, onMediaClick, isPublicPost = false }) => {
  const count = mediaList.length
  if (count === 0) return null

  // 1 Item: Facebook-style adaptive rendering
  if (count === 1) {
    return (
      <SingleVisualMediaItem
        media={mediaList[0]}
        onClick={() => onMediaClick(0)}
        isPublicPost={isPublicPost}
      />
    )
  }

  // 2 Items: 2 equal columns
  if (count === 2) {
    return (
      <div className="grid grid-cols-2 gap-1 w-full">
        {mediaList.map((m, index) => (
          <VisualMediaItem
            key={m.postMediaId}
            media={m}
            onClick={() => onMediaClick(index)}
            className="aspect-[4/3]"
            isPublicPost={isPublicPost}
          />
        ))}
      </div>
    )
  }

  // 3 Items: 1 dominant on left, 2 stacked on right
  if (count === 3) {
    return (
      <div className="grid grid-cols-2 gap-1 w-full aspect-[4/3]">
        <VisualMediaItem
          media={mediaList[0]}
          onClick={() => onMediaClick(0)}
          className="h-full"
          isPublicPost={isPublicPost}
        />
        <div className="grid grid-rows-2 gap-1 h-full">
          <VisualMediaItem
            media={mediaList[1]}
            onClick={() => onMediaClick(1)}
            className="h-full"
            isPublicPost={isPublicPost}
          />
          <VisualMediaItem
            media={mediaList[2]}
            onClick={() => onMediaClick(2)}
            className="h-full"
            isPublicPost={isPublicPost}
          />
        </div>
      </div>
    )
  }

  // 4 Items: Balanced 2x2 grid
  if (count === 4) {
    return (
      <div className="grid grid-cols-2 gap-1 w-full">
        {mediaList.map((m, index) => (
          <VisualMediaItem
            key={m.postMediaId}
            media={m}
            onClick={() => onMediaClick(index)}
            className="aspect-square"
            isPublicPost={isPublicPost}
          />
        ))}
      </div>
    )
  }

  // 5+ Items: 2x2 grid showing first 3 items + overflow badge on 4th item
  const displayed = mediaList.slice(0, 4)
  const remainingCount = count - 3

  return (
    <div className="grid grid-cols-2 gap-1 w-full">
      {displayed.map((m, index) => {
        const isFourth = index === 3
        return (
          <VisualMediaItem
            key={m.postMediaId}
            media={m}
            onClick={() => onMediaClick(index)}
            className="aspect-square"
            isOverlay={isFourth}
            overlayCount={remainingCount}
            isPublicPost={isPublicPost}
          />
        )
      })}
    </div>
  )
}

/**
 * Main PostMediaGallery Component
 */
const PostMediaGallery = ({
  media = [],
  initialDocsLimit = 2,
  isPublicPost = false,
}) => {
  const { t } = useLanguage()
  const [activeMediaIndex, setActiveMediaIndex] = useState(null)
  const [isDocsExpanded, setIsDocsExpanded] = useState(false)
  const [previewDoc, setPreviewDoc] = useState(null)

  // Categorize media into visual (images/videos) and documents
  const visualMedia = useMemo(
    () =>
      (media || []).filter(
        (m) => m.mediaType === "Image" || m.mediaType === "Video",
      ),
    [media],
  )
  const documents = useMemo(
    () =>
      (media || []).filter(
        (m) => m.mediaType !== "Image" && m.mediaType !== "Video",
      ),
    [media],
  )

  const visibleDocuments = isDocsExpanded
    ? documents
    : documents.slice(0, initialDocsLimit)
  const hasMoreDocuments = documents.length > initialDocsLimit

  if (!media || media.length === 0) return null

  return (
    <div className="flex flex-col gap-4 w-full">
      {/* Visual media gallery */}
      {visualMedia.length > 0 && (
        <VisualMediaGrid
          mediaList={visualMedia}
          onMediaClick={(index) => setActiveMediaIndex(index)}
          isPublicPost={isPublicPost}
        />
      )}

      {/* Document attachment list */}
      {documents.length > 0 && (
        <div className="flex flex-col gap-2 w-full">
          {visibleDocuments.map((doc) => (
            <FileAttachmentItem
              key={doc.postMediaId}
              fileName={doc.fileName || t.profile?.post?.document || "Tài liệu"}
              fileSize={doc.fileSize}
              onClick={() => setPreviewDoc(doc)}
              className="cursor-pointer hover:bg-gray-50 dark:hover:bg-[#272727] transition-colors"
              rightAction={
                <IconButton
                  as="button"
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    if (!doc.mediaUrl) return
                    if (isProtectedMediaUrl(doc.mediaUrl)) {
                      downloadAuthenticatedFile(
                        doc.mediaUrl,
                        doc.fileName || "download",
                      ).catch((error) => {
                        console.error("Failed to download document", error)
                      })
                      return
                    }
                    const safeDocUrl = getSafeHttpUrlOrRelative(doc.mediaUrl)
                    if (safeDocUrl) {
                      window.open(safeDocUrl, "_blank", "noopener,noreferrer")
                    }
                  }}
                  variant="ghost"
                  size="sm"
                  className="shrink-0"
                  title="Tải xuống"
                >
                  <Download size={20} />
                </IconButton>
              }
            />
          ))}

          {hasMoreDocuments && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setIsDocsExpanded((prev) => !prev)
              }}
              className="inline-flex items-center self-start text-sm font-semibold text-cath-red-700 dark:text-red-400 hover:text-cath-red-800 dark:hover:text-red-300 hover:underline cursor-pointer pt-0.5"
            >
              {isDocsExpanded
                ? t.profile?.post?.showLess || "Thu gọn"
                : `${t.profile?.post?.seeMore || "Xem thêm"} (+${documents.length - initialDocsLimit})`}
            </button>
          )}
        </div>
      )}

      {/* Lightbox Modal with Full Playlist Navigation */}
      {activeMediaIndex !== null && (
        <MediaViewerModal
          mediaList={visualMedia}
          initialIndex={activeMediaIndex}
          onClose={() => setActiveMediaIndex(null)}
        />
      )}

      {/* Document Preview Modal */}
      {previewDoc && (
        <FilePreviewModal
          open={Boolean(previewDoc)}
          onClose={() => setPreviewDoc(null)}
          item={previewDoc}
          recordMaterialView={false}
        />
      )}
    </div>
  )
}

export default PostMediaGallery
