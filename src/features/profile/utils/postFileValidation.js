export const MAX_POST_FILES = 5
export const MAX_POST_FILE_SIZE_MB = 50
export const MAX_POST_FILE_SIZE_BYTES = MAX_POST_FILE_SIZE_MB * 1024 * 1024
export const MAX_POST_TOTAL_SIZE_BYTES = MAX_POST_FILE_SIZE_MB * 1024 * 1024

// Must stay 100% in sync with the backend `PostRequest.cs` whitelist:
// images (incl. `.webp`), videos (`mp4`/`mov`/`webm`), documents and archives.
// NOTE: `.rar` is intentionally NOT allowed because the backend rejects it.
export const ALLOWED_POST_FILE_EXTENSIONS = [
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".webp",
  ".mp4",
  ".mov",
  ".webm",
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".txt",
  ".zip",
]

export const ALLOWED_EXTENSIONS_STRING = ALLOWED_POST_FILE_EXTENSIONS.join(", ")

export const getFileExtension = (fileName = "") => {
  if (typeof fileName !== "string") return ""
  const lastDot = fileName.lastIndexOf(".")
  if (lastDot === -1 || lastDot === 0) return ""
  return fileName.slice(lastDot).toLowerCase()
}

const formatTemplate = (template, replacements = {}) =>
  Object.entries(replacements).reduce(
    (acc, [key, value]) => acc.split(`{${key}}`).join(String(value)),
    template,
  )

/**
 * Validate files selected for a post before uploading.
 *
 * Mirrors the backend rules from `PostRequest.cs`:
 * - at most `MAX_POST_FILES` attachments in total,
 * - each file must use a whitelisted extension,
 * - each file must be non-empty and at most `MAX_POST_FILE_SIZE_MB`,
 * - incoming files plus already-attached files must stay within
 *   `MAX_POST_TOTAL_SIZE_BYTES` combined.
 *
 * @param {File[]|FileList} incomingFiles
 * @param {number} [currentFilesCount] - Attachments already attached to the post
 * @param {number} [currentTotalBytes] - Combined size of already-attached files
 * @param {object|null} [t] - Translation dictionary from useLanguage()
 * @returns {{ isValid: boolean, error?: string }}
 */
export const validatePostFiles = (
  incomingFiles = [],
  currentFilesCount = 0,
  currentTotalBytes = 0,
  t = null,
) => {
  const filesArray = Array.from(incomingFiles || [])
  const safeCurrentCount = Number.isFinite(currentFilesCount)
    ? currentFilesCount
    : 0
  const safeCurrentBytes =
    Number.isFinite(currentTotalBytes) && currentTotalBytes > 0
      ? currentTotalBytes
      : 0

  const totalCount = safeCurrentCount + filesArray.length
  if (totalCount > MAX_POST_FILES) {
    const template =
      t?.profile?.post?.editor?.fileCountLimit ||
      "Tối đa {max} tệp đính kèm cho mỗi bài viết."
    return {
      isValid: false,
      error: formatTemplate(template, { max: MAX_POST_FILES }),
    }
  }

  let incomingBytes = 0

  for (const file of filesArray) {
    const fileName = file?.name || ""
    const fileSize = Number(file?.size) || 0
    const extension = getFileExtension(fileName)

    if (!extension || !ALLOWED_POST_FILE_EXTENSIONS.includes(extension)) {
      const template =
        t?.profile?.post?.editor?.fileTypeNotAllowed ||
        "Định dạng tệp '{fileName}' không được hỗ trợ. Các định dạng được phép: {allowed}."
      return {
        isValid: false,
        error: formatTemplate(template, {
          fileName: fileName || "?",
          allowed: ALLOWED_EXTENSIONS_STRING,
        }),
      }
    }

    if (fileSize <= 0) {
      const template =
        t?.profile?.post?.editor?.fileEmpty ||
        t?.profile?.post?.editor?.emptyFileRejected ||
        "Tệp '{fileName}' rỗng hoặc không hợp lệ. Vui lòng chọn tệp khác."
      return {
        isValid: false,
        error: template.includes("{fileName}")
          ? formatTemplate(template, { fileName: fileName || "?" })
          : template,
      }
    }

    if (fileSize > MAX_POST_FILE_SIZE_BYTES) {
      const template =
        t?.profile?.post?.editor?.fileSizeLimit ||
        "Tệp '{fileName}' vượt quá dung lượng tối đa {maxSize}MB."
      return {
        isValid: false,
        error: formatTemplate(template, {
          fileName,
          maxSize: MAX_POST_FILE_SIZE_MB,
        }),
      }
    }

    incomingBytes += fileSize
  }

  if (safeCurrentBytes + incomingBytes > MAX_POST_TOTAL_SIZE_BYTES) {
    const template =
      t?.profile?.post?.editor?.fileTotalSizeLimit ||
      t?.profile?.post?.editor?.totalFileSizeLimit ||
      "Tổng dung lượng các tệp vượt quá giới hạn {maxTotal}MB."
    const error = template.includes("{maxTotal}")
      ? formatTemplate(template, { maxTotal: MAX_POST_FILE_SIZE_MB })
      : formatTemplate(template, { maxSize: MAX_POST_FILE_SIZE_MB })
    return {
      isValid: false,
      error,
    }
  }

  return { isValid: true }
}
