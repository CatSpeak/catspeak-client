import { useState, useCallback, useContext } from "react"
import { ReactReduxContext } from "react-redux"
import { useParams } from "react-router-dom"
import { useSharePostMutation } from "@/store/api/social/postsApi"
import { getShareUrlWithVersion } from "@/shared/utils/shareUtils"
import { getImageUrl } from "@/shared/utils/imageUtils"
import { stripHtmlToText } from "@/shared/utils/sanitizeHtml"
import { getCommunityName } from "@/features/news/utils/newsUtils"
import { useLanguage } from "@/shared/context/LanguageContext"

const COMMUNITY_LANG_PREFIX = {
  english: "en",
  chinese: "zh",
  japanese: "ja",
  vietnamese: "vi",
}

const SUPPORTED_LANG_PREFIXES = ["en", "zh", "ja", "vi"]

// Backend Language enum: 1 English, 2 Chinese, 3 Japanese, 4 Vietnamese.
const COMMUNITY_ID_LANG_PREFIX = { 1: "en", 2: "zh", 3: "ja", 4: "vi" }

/**
 * Maps a community name/code (or a route language) to the canonical
 * `en|zh|ja|vi` URL prefix. Returns null for values such as "All" so the
 * caller can fall through to the next candidate instead of emitting `/All/`.
 */
const toLangPrefix = (value) => {
  if (value === null || value === undefined) return null
  const raw = String(value).trim()
  if (!raw) return null

  const lower = raw.toLowerCase()
  if (SUPPORTED_LANG_PREFIXES.includes(lower)) return lower
  if (/^\d+$/.test(raw)) {
    return COMMUNITY_ID_LANG_PREFIX[Number(raw)] || null
  }

  const canonical = getCommunityName(raw)
  return COMMUNITY_LANG_PREFIX[String(canonical).toLowerCase()] || null
}

const resolveLangPrefix = (post, paramLang, contextLanguage) => {
  const candidates = [
    post && typeof post === "object"
      ? post.languageCommunity ?? post.LanguageCommunity
      : null,
    paramLang,
    contextLanguage,
  ]

  for (const candidate of candidates) {
    const prefix = toLangPrefix(candidate)
    if (prefix) return prefix
  }

  return "vi"
}

const resolvePostId = (postOrId) => {
  if (postOrId === null || postOrId === undefined) return null
  if (typeof postOrId === "object") {
    return postOrId.postId ?? postOrId.id ?? null
  }
  return postOrId
}

const toAbsoluteUrl = (value) => {
  if (!value) return null
  if (/^https?:\/\//i.test(value)) return value
  return `${window.location.origin}${value.startsWith("/") ? "" : "/"}${value}`
}

const buildSharePreview = (post, langPrefix) => {
  const domain =
    typeof window !== "undefined" ? window.location.hostname : ""

  if (!post || typeof post !== "object") {
    return {
      title: "CatSpeak",
      description: "",
      imageUrl: `/og/thumbnail-${langPrefix}.jpg`,
      domain,
    }
  }

  const imageMedia = Array.isArray(post.media)
    ? post.media.find(
        (item) =>
          item?.mediaType === "Image" && (item.mediaUrl || item.url),
      )
    : null

  const imageUrl = imageMedia
    ? getImageUrl(imageMedia.mediaUrl || imageMedia.url)
    : `/og/thumbnail-${langPrefix}.jpg`

  const description = stripHtmlToText(
    post.excerpt || post.content || post.Content || "",
  )

  return {
    title: String(post.title || post.Title || "CatSpeak").trim(),
    description,
    imageUrl: imageUrl || "/og/news.jpg",
    domain,
  }
}

/**
 * Custom hook to handle post sharing logic across cards/action bars.
 *
 * - Builds a canonical `/{lang}/cat-speak/news/{slug|id}` share URL (never
 *   falls back to `/global-news` or `/workspace/profile`).
 * - Builds an OG-style preview payload (`title`, `description`, `imageUrl`,
 *   `domain`) so the ShareModal can render a link preview.
 * - Calls the tracking mutation and normalizes the returned `shareLink`.
 * - Tries the Web Share API when available, then falls back to opening the
 *   shared `ShareModal` with the canonical URL and preview.
 */
export const useSharePost = () => {
  const reduxContext = useContext(ReactReduxContext)
  const [sharePost, shareState] = useSharePostMutation()
  const isSharing = Boolean(shareState?.isLoading)
  const [shareUrl, setShareUrl] = useState("")
  const [sharePreview, setSharePreview] = useState(null)
  const [isShareModalOpen, setIsShareModalOpen] = useState(false)
  const { lang: paramLang } = useParams()
  const { language } = useLanguage()

  const handleShare = useCallback(
    async (e, postOrId, fallbackLang) => {
      if (e?.preventDefault) e.preventDefault()
      if (e?.stopPropagation) e.stopPropagation()

      const postId = resolvePostId(postOrId)
      if (!postId) return

      const post =
        postOrId && typeof postOrId === "object" ? postOrId : null
      const langPrefix =
        toLangPrefix(fallbackLang) ||
        resolveLangPrefix(post, paramLang, language)
      const slugOrId = post?.slug || post?.Slug || postId

      const canonicalUrl = `${window.location.origin}/${langPrefix}/cat-speak/news/${slugOrId}`
      const initialShareUrl = getShareUrlWithVersion(canonicalUrl)
      const preview = buildSharePreview(post, langPrefix)

      setShareUrl(initialShareUrl)
      setSharePreview(preview)

      let finalShareUrl = initialShareUrl
      const hasReduxStore = Boolean(reduxContext?.store)
      const isAuthenticated = hasReduxStore
        ? Boolean(reduxContext.store.getState()?.auth?.token)
        : true

      if (isAuthenticated) {
        try {
          const result = await sharePost(postId).unwrap()
          const serverUrl =
            typeof result === "string" ? result : result?.shareLink
          const absoluteServerUrl = toAbsoluteUrl(serverUrl)
          if (absoluteServerUrl) {
            finalShareUrl = getShareUrlWithVersion(absoluteServerUrl)
          }
        } catch (err) {
          // Guests or network failures must still be able to share the post.
          console.warn("sharePost tracking failed, using canonical URL:", err)
        }
      }

      setShareUrl(finalShareUrl)

      const canWebShare =
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function"

      if (canWebShare) {
        try {
          await navigator.share({
            title: preview.title,
            text: preview.description || preview.title,
            url: finalShareUrl,
          })
          return
        } catch (err) {
          if (err?.name === "AbortError") return
          // NotAllowedError and friends: fall through to the modal.
        }
      }

      setIsShareModalOpen(true)
    },
    [language, paramLang, reduxContext, sharePost],
  )

  return {
    shareUrl,
    sharePreview,
    isShareModalOpen,
    setIsShareModalOpen,
    handleShare,
    isSharing,
  }
}

export default useSharePost
