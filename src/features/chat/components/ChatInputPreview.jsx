import { X, FileIcon, Plus, Film } from "lucide-react"
import { IconButton } from "@/shared/components/ui/buttons"
import ListItem from "@/shared/components/ui/ListItem"
import { useLanguage } from "@/shared/context/LanguageContext"

/**
 * ChatInputPreview — renders horizontal preview strip for one or multiple file attachments
 * (image/video thumbnails + compact document cards + quick add-more tile).
 */
const ChatInputPreview = ({
  attachments = null,
  onRemove,
  onAddMore,
  maxAttachments = 10,
  // Legacy single-file props for backward compatibility
  selectedFile = null,
  filePreviewUrl = null,
  onClear,
}) => {
  const { t } = useLanguage()

  const normalizedList = Array.isArray(attachments)
    ? attachments
    : selectedFile
      ? [{ id: "single", file: selectedFile, previewUrl: filePreviewUrl }]
      : []

  if (normalizedList.length === 0) return null

  const handleRemoveItem = (id) => {
    if (onRemove) {
      onRemove(id)
    } else if (onClear) {
      onClear()
    }
  }

  // Single non-media document: preserve spacious ListItem card
  if (normalizedList.length === 1 && !normalizedList[0].previewUrl) {
    const item = normalizedList[0]
    return (
      <div className="flex items-center gap-2 max-w-full">
        <div className="max-w-[320px] flex-1 min-w-0">
          <ListItem
            lines={2}
            className="bg-primaryBg dark:bg-[#272727] rounded-xl border border-border dark:border-[#3F3F3F] overflow-hidden"
            leftContent={<FileIcon />}
            rightContent={
              <IconButton
                size="sm"
                variant="ghost"
                onClick={() => handleRemoveItem(item.id)}
                aria-label={
                  t?.chat?.removeFileAttachment || "Remove file attachment"
                }
                title={
                  t?.chat?.removeFileAttachment || "Remove file attachment"
                }
              >
                <X />
              </IconButton>
            }
          >
            <p className="font-semibold text-gray-900 dark:text-white truncate m-0">
              {item.file.name}
            </p>
            <p className="text-sm text-[#606060] dark:text-[#AAAAAA] m-0">
              {(item.file.size / 1024).toFixed(1)} KB
            </p>
          </ListItem>
        </div>
        {onAddMore && normalizedList.length < maxAttachments && (
          <button
            type="button"
            onClick={onAddMore}
            title={t?.chat?.addMoreFiles || "Thêm ảnh hoặc tệp"}
            aria-label={t?.chat?.addMoreFiles || "Thêm ảnh hoặc tệp"}
            className="w-12 h-12 shrink-0 rounded-xl border border-dashed border-border dark:border-[#3F3F3F] bg-gray-50 dark:bg-[#242424] text-gray-500 dark:text-neutral-400 hover:border-[#990011] hover:text-[#990011] dark:hover:border-red-400 dark:hover:text-red-400 flex items-center justify-center transition-colors cursor-pointer"
          >
            <Plus size={18} />
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2.5 overflow-x-auto pb-1 pt-2 px-1 no-scrollbar">
      {normalizedList.map((item) => {
        const isVideo = item.file.type?.startsWith("video/")
        if (item.previewUrl) {
          return (
            <div key={item.id} className="relative shrink-0 group">
              <div className="relative w-[72px] h-[72px] rounded-xl overflow-hidden bg-black border border-border/60 dark:border-[#3F3F3F]">
                {isVideo ? (
                  <>
                    <video
                      src={item.previewUrl}
                      className="w-full h-full object-cover"
                      preload="metadata"
                      muted
                      playsInline
                    />
                    <span className="absolute bottom-1 left-1 rounded bg-black/70 p-0.5 text-white">
                      <Film size={11} />
                    </span>
                  </>
                ) : (
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <button
                type="button"
                onClick={() => handleRemoveItem(item.id)}
                aria-label={t?.chat?.removeAttachment || "Remove attachment"}
                title={t?.chat?.removeAttachment || "Remove attachment"}
                className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-white dark:bg-[#272727] border border-border dark:border-[#3F3F3F] text-gray-900 dark:text-white flex items-center justify-center shadow-xs hover:bg-red-50 hover:text-red-600 dark:hover:bg-[#3D3D3D] transition-colors cursor-pointer"
              >
                <X size={13} />
              </button>
            </div>
          )
        }

        return (
          <div
            key={item.id}
            className="relative shrink-0 w-[168px] h-[72px] rounded-xl border border-border dark:border-[#3F3F3F] bg-primaryBg dark:bg-[#272727] px-2.5 flex items-center gap-2"
          >
            <div className="w-8 h-8 rounded-lg bg-[#990011]/10 dark:bg-red-400/15 text-[#990011] dark:text-red-400 flex items-center justify-center shrink-0">
              <FileIcon size={16} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-gray-900 dark:text-white truncate">
                {item.file.name}
              </p>
              <p className="text-[11px] text-[#606060] dark:text-[#AAAAAA]">
                {(item.file.size / 1024).toFixed(1)} KB
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleRemoveItem(item.id)}
              aria-label={
                t?.chat?.removeFileAttachment || "Remove file attachment"
              }
              title={t?.chat?.removeFileAttachment || "Remove file attachment"}
              className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-white dark:bg-[#272727] border border-border dark:border-[#3F3F3F] text-gray-900 dark:text-white flex items-center justify-center shadow-xs hover:bg-red-50 hover:text-red-600 dark:hover:bg-[#3D3D3D] transition-colors cursor-pointer"
            >
              <X size={13} />
            </button>
          </div>
        )
      })}

      {onAddMore && normalizedList.length < maxAttachments && (
        <button
          type="button"
          onClick={onAddMore}
          title={t?.chat?.addMoreFiles || "Thêm ảnh hoặc tệp"}
          aria-label={t?.chat?.addMoreFiles || "Thêm ảnh hoặc tệp"}
          className="w-[72px] h-[72px] shrink-0 rounded-xl border border-dashed border-border dark:border-[#3F3F3F] bg-gray-50 dark:bg-[#242424] text-gray-500 dark:text-neutral-400 hover:border-[#990011] hover:text-[#990011] dark:hover:border-red-400 dark:hover:text-red-400 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
        >
          <Plus size={18} />
          <span className="text-[10px] font-medium">
            {normalizedList.length}/{maxAttachments}
          </span>
        </button>
      )}
    </div>
  )
}

export default ChatInputPreview
