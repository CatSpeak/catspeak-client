import { stripHtmlToText } from "@/shared/utils/sanitizeHtml"

export const getTranslatedTimeAgo = (dateString, timeAgo) => {
  if (!timeAgo || !dateString) return ""
  const normalizedStr = typeof dateString === "string" && dateString.includes("T") && !dateString.endsWith("Z") && !dateString.includes("+")
    ? `${dateString}Z`
    : dateString
  const now = new Date()
  const past = new Date(normalizedStr)
  const diffMs = now - past
  const diffSeconds = Math.floor(diffMs / 1000)
  const diffMinutes = Math.floor(diffSeconds / 60)
  const diffHours = Math.floor(diffMinutes / 60)
  const diffDays = Math.floor(diffHours / 24)
  const diffWeeks = Math.floor(diffDays / 7)
  const diffMonths = Math.floor(diffDays / 30)
  const diffYears = Math.floor(diffDays / 365)

  const interpolate = (template, count) =>
    template?.replace("{{count}}", count) ?? ""

  if (diffYears >= 1)
    return interpolate(
      diffYears === 1 ? timeAgo.yearAgo : timeAgo.yearsAgo,
      diffYears
    )
  if (diffMonths >= 1)
    return interpolate(
      diffMonths === 1 ? timeAgo.monthAgo : timeAgo.monthsAgo,
      diffMonths
    )
  if (diffWeeks >= 1)
    return interpolate(
      diffWeeks === 1 ? timeAgo.weekAgo : timeAgo.weeksAgo,
      diffWeeks
    )
  if (diffDays >= 1)
    return interpolate(
      diffDays === 1 ? timeAgo.dayAgo : timeAgo.daysAgo,
      diffDays
    )
  if (diffHours >= 1)
    return interpolate(
      diffHours === 1 ? timeAgo.hourAgo : timeAgo.hoursAgo,
      diffHours
    )
  if (diffMinutes >= 1)
    return interpolate(
      diffMinutes === 1 ? timeAgo.minuteAgo : timeAgo.minutesAgo,
      diffMinutes
    )
  return timeAgo.justNow ?? ""
}

export const getPreviewText = (html) => {
  return stripHtmlToText(html)
}

export const getCommunityName = (code) => {
  if (code === undefined || code === null || code === "") return "English"
  const c = String(code).trim().toLowerCase()
  if (c === "2" || c === "zh" || c === "cn" || c === "china" || c === "chinese")
    return "Chinese"
  if (
    c === "3" ||
    c === "ja" ||
    c === "jp" ||
    c === "japan" ||
    c === "japanese"
  )
    return "Japanese"
  if (
    c === "4" ||
    c === "vi" ||
    c === "vn" ||
    c === "vietnam" ||
    c === "vietnamese"
  )
    return "Vietnamese"
  if (c === "1" || c === "en" || c === "eng" || c === "uk" || c === "english")
    return "English"
  if (c === "0" || c === "all") return "All"
  return String(code)
}

/**
 * Backend Language enum mapping:
 * 0: All, 1: English, 2: Chinese, 3: Japanese, 4: Vietnamese
 */
export const COMMUNITY_LANGUAGE_IDS = {
  All: 0,
  English: 1,
  Chinese: 2,
  Japanese: 3,
  Vietnamese: 4,
}

/**
 * Maps community name or language code to numeric LanguageCommunity enum:
 * 0: All, 1: English, 2: Chinese, 3: Japanese, 4: Vietnamese
 *
 * @param {string|number} [codeOrName]
 * @returns {number}
 */
export const getCommunityLanguageId = (codeOrName) => {
  if (typeof codeOrName === "number") return codeOrName
  if (codeOrName === undefined || codeOrName === null || codeOrName === "")
    return 1
  const c = String(codeOrName).trim().toLowerCase()
  if (c === "0" || c === "all") return 0
  if (c === "2" || c === "zh" || c === "cn" || c === "china" || c === "chinese")
    return 2
  if (c === "3" || c === "ja" || c === "jp" || c === "japan" || c === "japanese")
    return 3
  if (
    c === "4" ||
    c === "vi" ||
    c === "vn" ||
    c === "vietnam" ||
    c === "vietnamese"
  )
    return 4
  if (c === "1" || c === "en" || c === "eng" || c === "uk" || c === "english")
    return 1
  return 1
}

/**
 * Maps community name, language code, or numeric ID to a localized label.
 * Falls back to the canonical English name when no translation is available.
 *
 * @param {string|number} [community]
 * @param {Object} [t] - Translation dictionary from useLanguage()
 * @returns {string}
 */
export const getLocalizedCommunityName = (community, t) => {
  const canonical = getCommunityName(community)
  const countries = t?.header?.countries || {}
  if (canonical === "All")
    return (
      t?.profile?.post?.editor?.allCommunities ||
      t?.header?.countries?.all ||
      "All"
    )
  if (canonical === "English") return countries.english || "English"
  if (canonical === "Chinese") return countries.china || "Chinese"
  if (canonical === "Japanese") return countries.japan || "Japanese"
  if (canonical === "Vietnamese") return countries.vietnam || "Vietnamese"
  return canonical
}

const STRICT_COMMUNITY_IDS = Object.freeze({
  english: 1,
  en: 1,
  eng: 1,
  uk: 1,
  chinese: 2,
  zh: 2,
  cn: 2,
  china: 2,
  japanese: 3,
  ja: 3,
  jp: 3,
  japan: 3,
  vietnamese: 4,
  vi: 4,
  vn: 4,
  vietnam: 4,
})

/**
 * Resolves a community value to a strict enum ID (1..4) or null.
 * Missing values, "All", and 0 intentionally resolve to null so callers
 * never treat an unassigned post/topic as belonging to a real community.
 *
 * @param {string|number} [value]
 * @returns {number|null}
 */
const toStrictCommunityId = (value) => {
  if (value === undefined || value === null) return null
  if (typeof value === "number") {
    return Number.isInteger(value) && value >= 1 && value <= 4 ? value : null
  }
  const c = String(value).trim().toLowerCase()
  if (!c || c === "all" || c === "0") return null
  if (/^[1-4]$/.test(c)) return Number(c)
  return STRICT_COMMUNITY_IDS[c] ?? null
}

/**
 * Detects community flags that mean "show everywhere".
 * 0 / "0" / "all" (case-insensitive) are valid; blanks are NOT.
 */
const isAllCommunityValue = (value) => {
  if (value === 0) return true
  if (value === undefined || value === null) return false
  const normalized = String(value).trim().toLowerCase()
  return normalized === "0" || normalized === "all"
}

/**
 * Community membership check.
 * Posts flagged "All"/0 are visible in every concrete community (1..4),
 * while posts with a different concrete community are excluded. Missing or
 * blank community values return false so unassigned/broken rows never leak
 * into a community feed.
 *
 * @param {Object} post
 * @param {string|number} communityId - 1..4 or "English"/"Chinese"/...
 * @returns {boolean}
 */
export const isPostInCommunity = (post, communityId) => {
  if (!post) return false
  const targetId = toStrictCommunityId(communityId)
  if (!targetId) return false
  const raw = post.languageCommunity ?? post.LanguageCommunity
  if (raw === undefined || raw === null) return false
  if (typeof raw === "string" && raw.trim() === "") return false
  if (isAllCommunityValue(raw)) return true
  return toStrictCommunityId(raw) === targetId
}

/**
 * Topic community membership check.
 * Missing/null/All/0 topics are shared across communities; concrete topics
 * belong only to their matching community.
 *
 * @param {Object} topic
 * @param {string|number} [communityId]
 * @returns {boolean}
 */
export const isTopicInCommunity = (topic, communityId) => {
  if (!topic) return false
  if (communityId === undefined || communityId === null) return true
  const topicLang = topic.languageCommunity ?? topic.LanguageCommunity
  if (topicLang === undefined || topicLang === null) return true
  if (isAllCommunityValue(topicLang)) return true
  const targetId = toStrictCommunityId(communityId)
  if (!targetId) return false
  return toStrictCommunityId(topicLang) === targetId
}

/**
 * Normalizes a topic title into a single-leading-hash display tag.
 * "##生活" -> "#生活", "生活" -> "#生活", "" -> "".
 *
 * @param {string} [title]
 * @returns {string}
 */
export const formatTopicTag = (title) => {
  const cleaned = String(title ?? "").trim().replace(/^#+/, "")
  return cleaned ? `#${cleaned}` : ""
}

/**
 * Detects "ghost" posts that have no renderable payload.
 * A post is empty only when it has no real title, excerpt, content,
 * content URL, media, or linked original post.
 *
 * @param {Object} post
 * @returns {boolean}
 */
export const isEmptyGhostPost = (post) => {
  if (!post) return true
  const title = typeof post.title === "string" ? post.title.trim() : ""
  const hasTitle = title !== "" && title !== "Untitled"
  const hasExcerpt =
    typeof post.excerpt === "string" && post.excerpt.trim() !== ""
  const hasContent =
    typeof post.content === "string" && post.content.trim() !== ""
  const hasContentUrl =
    typeof post.contentUrl === "string" && post.contentUrl.trim() !== ""
  const hasMedia = Array.isArray(post.media) && post.media.length > 0
  const hasSharedPost = Boolean(
    post.sharedPost &&
      (post.sharedPost.postId != null || post.sharedPost.id != null),
  )
  return (
    !hasTitle &&
    !hasExcerpt &&
    !hasContent &&
    !hasContentUrl &&
    !hasMedia &&
    !hasSharedPost
  )
}

export const isUsablePostTitle = (title) =>
  typeof title === "string" &&
  title.trim() !== "" &&
  title.trim().toLowerCase() !== "untitled"

export const isPublicPostPrivacy = (privacy) => {
  const normalized = String(privacy ?? "").trim().toLowerCase()
  return normalized === "public" || normalized === "1"
}

