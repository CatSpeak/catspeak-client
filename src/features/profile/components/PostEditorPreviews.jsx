import React from "react"
import { X } from "lucide-react"
import LocalVideoPreview from "./LocalVideoPreview"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import FileAttachmentItem from "@/shared/components/ui/FileAttachmentItem"

const RemoveButton = ({ onRemove }) => (
  <IconButton
    onClick={onRemove}
    variant="overlay"
    size="sm"
    className="absolute top-2 right-2 z-10"
  >
    <X />
  </IconButton>
)

const ImagePreview = ({ item, onRemove, single }) => (
  <div
    className={`relative w-full overflow-hidden rounded-xl border border-border dark:border-[#3F3F3F] bg-gray-50 dark:bg-[#242424] ${
      single ? "h-48 sm:h-56" : "h-32 sm:h-36"
    }`}
  >
    <img
      src={item.url}
      alt={item.fileName || "preview"}
      className={`h-full w-full ${single ? "object-contain" : "object-cover"}`}
    />
    <RemoveButton onRemove={onRemove} />
  </div>
)

const VideoPreview = ({ item, onRemove }) => (
  <div className="relative w-full max-w-md overflow-hidden rounded-xl border border-border dark:border-[#3F3F3F] bg-gray-50 dark:bg-[#242424]">
    <LocalVideoPreview url={item.url} />
    <RemoveButton onRemove={onRemove} />
  </div>
)

const isImageType = (type) =>
  String(type || "")
    .toLowerCase()
    .startsWith("image")
const isVideoType = (type) =>
  String(type || "")
    .toLowerCase()
    .startsWith("video")

const PostEditorPreviews = ({
  files = [],
  existingMedias = [],
  removeFile,
  removeExistingMedia,
}) => {
  if (files.length === 0 && existingMedias.length === 0) return null

  // Normalize server-saved media and local newly uploaded files into a unified structure
  const normalizedItems = [
    ...existingMedias.map((media) => ({
      id: `existing-${media.postMediaId}`,
      type: media.mediaType,
      url: media.mediaUrl,
      fileName: media.fileName || "Tài liệu",
      fileSize: media.fileSize,
      onRemove: () => removeExistingMedia(media.postMediaId),
    })),
    ...files.map((item, index) => ({
      id: `new-${index}`,
      type: item.type,
      url: item.previewUrl,
      fileName: item.file?.name || "Tài liệu",
      fileSize: item.file?.size,
      onRemove: () => removeFile(index),
    })),
  ]

  const images = normalizedItems.filter((item) => isImageType(item.type))
  const videos = normalizedItems.filter((item) => isVideoType(item.type))
  const attachments = normalizedItems.filter(
    (item) => !isImageType(item.type) && !isVideoType(item.type),
  )

  return (
    <div className="flex flex-col gap-2.5">
      {images.length > 0 && (
        <div
          className={`grid gap-2 ${
            images.length === 1
              ? "grid-cols-1"
              : "grid-cols-2 sm:grid-cols-3"
          }`}
        >
          {images.map((item) => (
            <ImagePreview
              key={item.id}
              item={item}
              onRemove={item.onRemove}
              single={images.length === 1}
            />
          ))}
        </div>
      )}

      {videos.length > 0 && (
        <div className="flex flex-col gap-2">
          {videos.map((item) => (
            <VideoPreview
              key={item.id}
              item={item}
              onRemove={item.onRemove}
            />
          ))}
        </div>
      )}

      {attachments.length > 0 && (
        <div className="flex flex-col gap-2">
          {attachments.map((item) => (
            <FileAttachmentItem
              key={item.id}
              fileName={item.fileName}
              fileSize={item.fileSize}
              rightAction={
                <IconButton
                  onClick={item.onRemove}
                  variant="ghost"
                  size="sm"
                  className="shrink-0"
                >
                  <X />
                </IconButton>
              }
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default PostEditorPreviews
