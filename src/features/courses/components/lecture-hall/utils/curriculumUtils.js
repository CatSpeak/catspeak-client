import { formatFileSize } from "./fileUtils"

/**
 * getDisplayData — returns display info for a curriculum item.
 * @param {object} item
 * @param {object} labels - i18n labels
 * @param {string} locale  - BCP-47 locale string (kept for non-date use)
 * @param {function} formatDateTime - date formatter from useTimezone()
 */
export const getDisplayData = (item, labels, locale, formatDateTime) => {
  const formatFn = typeof formatDateTime === "function" ? formatDateTime : (d) => d

  if (item.type) {
    let finalMeta = item.meta
    let finalMetaType = item.metaType
    let finalTitle = item.title

    // The API transform flattens material items and overwrites `title` with
    // `material.fileName`; keep the custom material title in front of it.
    if (String(item.type).toLowerCase() === "material" && item.material) {
      const customTitle = typeof item.material.title === "string"
        ? item.material.title.trim()
        : ""
      finalTitle = customTitle || item.material.fileName || item.title || labels.unnamedMaterial
    }

    if (item.type === "assignment" && item.dueDate) {
      const date = formatFn(item.dueDate)
      finalMeta = labels.dueDateMeta?.replace("{{date}}", date) || `Hạn nộp: ${date}`
      finalMetaType = "time" // Using time maps to Clock icon
    } else if (item.type === "quiz" && (item.openTime || item.closeTime)) {
      const openStr = item.openTime ? `${labels.openTime || "Mở"}: ${formatFn(item.openTime)}` : ""
      const closeStr = item.closeTime ? `${labels.closeTime || "Đóng"}: ${formatFn(item.closeTime)}` : ""
      finalMeta = [openStr, closeStr].filter(Boolean).join(", ")
      finalMetaType = "time"
    }

    return {
      type: item.type,
      title: finalTitle,
      meta: finalMeta,
      metaType: finalMetaType,
      itemId: item.itemId,
    }
  }

  // Process new format from backend
  let type = "assignment"
  let title = labels.noTitle
  let meta = null
  let metaType = "none"

  if (item.itemType === "BulletinBoard" && item.bulletinBoard) {
    type = "bulletinBoard"
    title = item.bulletinBoard.title
    meta = item.bulletinBoard.postCount > 0
      ? labels.postCount.replace("{{count}}", String(item.bulletinBoard.postCount))
      : null
    metaType = "none"
  } else if (item.itemType === "Assignment" && item.assignment) {
    type = "assignment"
    title = item.assignment.name
    if (item.assignment.dueDate) {
      const date = formatFn(item.assignment.dueDate)
      meta = labels.dueDateMeta?.replace("{{date}}", date) || `Hạn nộp: ${date}`
      metaType = "time"
    }
  } else if (item.itemType === "Quiz" && item.quiz) {
    type = "quiz" // Fixed to use proper quiz type for rendering
    title = item.quiz.name
    if (item.quiz.closeTime) {
      const date = formatFn(item.quiz.closeTime)
      meta = labels.closesAtMeta?.replace("{{date}}", date) || `Đóng: ${date}`
      metaType = "time"
    }
  } else if (item.itemType === "Material" && item.material) {
    type = "material"
    const customTitle = typeof item.material.title === "string"
      ? item.material.title.trim()
      : ""
    title = customTitle || item.material.fileName || labels.unnamedMaterial
    const ext = item.material.fileName
      ? item.material.fileName.split(".").pop().toUpperCase()
      : labels.fileTypeFallback
    const sizeBytes = item.material.fileSize || item.material.size || 0
    const sizeStr = sizeBytes > 0 ? formatFileSize(sizeBytes) : labels.unknownFileSize
    meta = `${ext} • ${sizeStr}`
    metaType = "file"
  } else if (item.itemType === "Link" && item.link) {
    type = "link"
    title = item.link.title
    meta = item.link.url
    metaType = "none"
  }

  return { type, title, meta, metaType, itemId: item.itemId }
}
