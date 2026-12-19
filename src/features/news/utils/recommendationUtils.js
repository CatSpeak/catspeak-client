import { getSafeMediaUrl } from "@/shared/utils/imageUtils"
import { getProfilePath } from "@/shared/utils/navigation"
import { getRoomFallbackThumbnail } from "@/features/rooms/utils/roomFallbackThumbnail"

export const RECOMMENDATION_TYPES = ["teacher", "group", "user"]

const DEFAULT_LANGUAGE_LABELS = {
  all: "Tất cả",
  en: "Tiếng Anh",
  zh: "Tiếng Trung",
  ja: "Tiếng Nhật",
  vi: "Tiếng Việt",
}

const LANGUAGE_KEYS = {
  "0": "all",
  all: "all",
  "1": "en",
  en: "en",
  eng: "en",
  english: "en",
  "2": "zh",
  zh: "zh",
  cn: "zh",
  chinese: "zh",
  china: "zh",
  "3": "ja",
  ja: "ja",
  jp: "ja",
  japanese: "ja",
  japan: "ja",
  "4": "vi",
  vi: "vi",
  vn: "vi",
  vietnamese: "vi",
  vietnam: "vi",
}

/**
 * Resolves a stored media URL to a safe http(s)/same-origin URL.
 * Rejects `javascript:`, `data:`, protocol-relative `//`, backslashes and
 * control characters before the value can reach an `<img src>`.
 */
export const getSafeRecommendationImageUrl = (value) => getSafeMediaUrl(value)

export const getRoomThumbnail = (room, fallbackLanguage) =>
  getSafeRecommendationImageUrl(room?.thumbnailUrl) ||
  getRoomFallbackThumbnail(fallbackLanguage)

export const getRecommendationItemId = (type, item) => {
  if (!item) return null
  return type === "group"
    ? (item.roomId ?? item.id ?? null)
    : (item.accountId ?? item.id ?? null)
}

export const getRecommendationItemKey = (type, item, index) =>
  `${getRecommendationItemId(type, item) ?? "item"}-${index}`

export const getRecommendationInitials = (name) => {
  const value = String(name ?? "").trim()
  if (!value) return "?"

  const words = value.split(/\s+/).filter(Boolean)
  if (words.length === 1) {
    return Array.from(words[0]).slice(0, 2).join("").toUpperCase()
  }

  return `${Array.from(words[0])[0] ?? ""}${
    Array.from(words[words.length - 1])[0] ?? ""
  }`.toUpperCase()
}

export const formatRecommendationCount = (value) => {
  const numeric = Number(value)
  if (!Number.isFinite(numeric) || numeric <= 0) return "0"
  if (numeric >= 1000000) {
    return `${(numeric / 1000000).toFixed(1).replace(/\.0$/, "")}M`
  }
  if (numeric >= 1000) {
    return `${(numeric / 1000).toFixed(1).replace(/\.0$/, "")}K`
  }
  return numeric.toLocaleString()
}

export const getLanguageKey = (value) => {
  if (value === undefined || value === null || value === "") return "en"
  const code = String(value).trim().toLowerCase()
  return LANGUAGE_KEYS[code] || "en"
}

export const getLanguageLabel = (value, labels = {}) => {
  const key = getLanguageKey(value)
  return labels[key] || DEFAULT_LANGUAGE_LABELS[key]
}

export const getRecommendationSlugOrId = (item) =>
  item?.slug || item?.accountId || null

export const getTeacherRecommendationPath = (currentLang, item) => {
  const slugOrId = getRecommendationSlugOrId(item)
  return slugOrId
    ? `/explore/teachers/${encodeURIComponent(slugOrId)}`
    : null
}

export const getRoomRecommendationPath = (currentLang, item) =>
  item?.roomId ? `/${currentLang}/meet/${encodeURIComponent(item.roomId)}` : null

export const getUserRecommendationPath = (_currentLang, item) =>
  item?.accountId ? getProfilePath(encodeURIComponent(item.accountId)) : null

/** Friendship states that must not show an actionable `[Kết bạn]` button. */
export const isFriendRequestAlreadySent = (friendshipStatus) =>
  ["PendingSent", "Pending", "Friends", "Friend", "Accepted", "Blocked"].includes(
    String(friendshipStatus ?? ""),
  )
