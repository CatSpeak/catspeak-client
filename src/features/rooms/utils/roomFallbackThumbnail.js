import ENThumbnail from "@/shared/assets/images/rooms/THUMBNAIL-ANH.png"
import ZHThumbnail from "@/shared/assets/images/rooms/THUMBNAIL-TQ.png"
import JPThumbnail from "@/shared/assets/images/rooms/THUMBNAIL-NHAT.jpg"
import VIThumbnail from "@/shared/assets/images/rooms/THUMBNAIL-VIET.jpg"

/**
 * Shared fallback thumbnail for a room, resolved from the room language.
 * Accepts both language codes ("vi", "zh") and names ("Vietnamese").
 *
 * @param {string} [language] - room.languageType or a community code
 * @returns {string} imported image URL
 */
export const getRoomFallbackThumbnail = (language) => {
  const code = String(language ?? "")
    .trim()
    .toLowerCase()

  if (code === "ja" || code === "japanese") return JPThumbnail
  if (code === "zh" || code === "chinese") return ZHThumbnail
  if (code === "vi" || code === "vn" || code === "vietnamese") return VIThumbnail
  return ENThumbnail
}

export default getRoomFallbackThumbnail
