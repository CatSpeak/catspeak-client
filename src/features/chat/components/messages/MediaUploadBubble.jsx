import React from "react"
import { X, RotateCw, Loader2 } from "lucide-react"
import { getFileIcon } from "@/features/courses/components/lecture-hall/utils/fileUtils"
import ListItem from "@/shared/components/ui/ListItem"
import { IconButton } from "@/shared/components/ui/buttons"
import { useLanguage } from "@/shared/context/LanguageContext"

/**
 * MediaUploadBubble — renders a pending/uploading media card in the chat stream.
 * Displays batch progress ("Đang gửi tệp 2/5...") when uploading multiple attachments.
 */
const MediaUploadBubble = ({ pendingUpload, onRetry, onCancel }) => {
  const { t } = useLanguage()
  if (!pendingUpload) return null

  const {
    fileName = "Attachment",
    status = "uploading",
    errorMsg = null,
    currentIndex = 1,
    totalCount = 1,
  } = pendingUpload

  const isUploading = status === "uploading"
  const isError = status === "error"

  const uploadingLabel =
    totalCount > 1
      ? (
          t?.chat?.uploadingBatch ||
          "Đang gửi tệp {{current}}/{{total}}..."
        )
          .replace("{{current}}", String(currentIndex))
          .replace("{{total}}", String(totalCount))
      : t?.chat?.sending || "Đang gửi..."

  return (
    <div className="mt-3 flex flex-col gap-1 items-end group relative w-full">
      <div className="flex flex-col w-full max-w-[360px]">
        <ListItem
          lines={2}
          className="bg-primaryBg dark:bg-[#272727] rounded-2xl overflow-hidden text-left"
          leftContent={getFileIcon(fileName)}
          rightContent={
            <div className="flex items-center gap-1">
              {isUploading && (
                <div className="p-2 text-[#990011] dark:text-red-400">
                  <Loader2 className="w-5 h-5 animate-spin" />
                </div>
              )}

              {isError && onRetry && (
                <IconButton
                  type="button"
                  onClick={onRetry}
                  title="Retry upload"
                  variant="ghost"
                >
                  <RotateCw />
                </IconButton>
              )}

              {onCancel && (
                <IconButton
                  type="button"
                  onClick={onCancel}
                  title={isUploading ? "Cancel upload" : "Dismiss"}
                  variant="ghost"
                >
                  <X />
                </IconButton>
              )}
            </div>
          }
        >
          <p className="font-semibold text-gray-900 dark:text-white truncate m-0">{fileName}</p>

          {isUploading ? (
            <p className="text-xs text-[#606060] dark:text-[#AAAAAA] m-0">
              {uploadingLabel}
            </p>
          ) : isError ? (
            <p className="text-sm text-red-500 dark:text-red-400 font-semibold truncate m-0">
              {errorMsg || "Upload failed"}
            </p>
          ) : null}
        </ListItem>
      </div>
    </div>
  )
}

export default MediaUploadBubble
