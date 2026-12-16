import { useState, useEffect, useMemo } from "react"
import { sanitizeHtml } from "@/shared/utils/sanitizeHtml"
import { getImageUrl } from "@/shared/utils/imageUtils"
import { getSafeHttpUrlOrRelative } from "@/shared/utils/safeUrl"
import Skeleton from "@/shared/components/ui/indicators/Skeleton"
import { CmsCarousel } from "./CmsCarousel"
import { parseContentSegments } from "../utils/parseContentSegments"
import { CONTENT_CLASSES } from "../constants/contentClasses"
import { normalizeContent } from "../utils/contentNormalizer"
import { processContentHtml } from "../utils/contentHighlighter"

const MAX_CACHED_POST_BODIES = 50
const postBodyMemoryCache = new Map()

const rememberPostBody = (url, htmlValue) => {
  if (!url || !htmlValue) return
  if (postBodyMemoryCache.has(url)) {
    postBodyMemoryCache.delete(url)
  } else if (postBodyMemoryCache.size >= MAX_CACHED_POST_BODIES) {
    const oldestKey = postBodyMemoryCache.keys().next().value
    if (oldestKey) postBodyMemoryCache.delete(oldestKey)
  }
  postBodyMemoryCache.set(url, htmlValue)
}

const resolvePostContentFetchUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== "string") return null
  const trimmed = rawUrl.trim()
  if (!trimmed) return null

  const normalizedRel = trimmed.replace(/^\/+/, "")
  if (
    !/^https?:\/\//i.test(trimmed) &&
    normalizedRel.toLowerCase().startsWith("posts/")
  ) {
    const socialBase = import.meta.env.VITE_SOCIAL_API_BASE_URL || ""
    if (/^https?:\/\//i.test(socialBase)) {
      try {
        const origin = new URL(socialBase).origin
        return getSafeHttpUrlOrRelative(`${origin}/${normalizedRel}`)
      } catch {
        // Fall through to standard media URL resolution
      }
    }
  }

  return getSafeHttpUrlOrRelative(getImageUrl(trimmed))
}

const extractHtmlFromStoredPayload = (rawText, contentType, requestUrl) => {
  if (!rawText) return ""
  const cleanUrl = String(requestUrl || "").split(/[?#]/)[0].toLowerCase()
  const isJsonPayload =
    cleanUrl.endsWith(".json") ||
    String(contentType || "").toLowerCase().includes("application/json")

  if (isJsonPayload) {
    try {
      const parsed = JSON.parse(rawText)
      if (parsed && typeof parsed.html === "string") {
        return parsed.html
      }
    } catch {
      return ""
    }
  }

  return rawText
}

const PostContent = ({
  html,
  contentUrl,
  className = "",
  fallback = null,
  searchKeyword = "",
  onHashtagClick = null,
}) => {
  const [fetchedData, setFetchedData] = useState({ url: null, html: "" })

  // H5: normalize stored paths (relative `/api/...`, MinIO keys, ...) through
  // getImageUrl, then enforce a safe http(s)/same-origin-relative URL before it
  // can ever reach `fetch()`.
  const safeContentUrl = useMemo(
    () => resolvePostContentFetchUrl(contentUrl),
    [contentUrl],
  )

  const cachedMemoryHtml = safeContentUrl
    ? postBodyMemoryCache.get(safeContentUrl) || null
    : null

  useEffect(() => {
    if (html || !safeContentUrl || cachedMemoryHtml) return

    let isSubscribed = true
    const controller = new AbortController()

    fetch(safeContentUrl, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`)
        const contentType = res.headers.get("content-type") || ""
        return res.text().then((text) => ({ text, contentType }))
      })
      .then(({ text, contentType }) => {
        const extractedHtml = extractHtmlFromStoredPayload(
          text,
          contentType,
          safeContentUrl,
        )
        if (extractedHtml) {
          rememberPostBody(safeContentUrl, extractedHtml)
        }
        if (isSubscribed) {
          setFetchedData({ url: safeContentUrl, html: extractedHtml })
        }
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          console.error("Error loading post content file from storage:", err)
          if (isSubscribed) {
            // Mark the URL as resolved so the skeleton stops, but keep `html`
            // empty so the caller-provided `fallback` (excerpt) stays visible.
            setFetchedData({ url: safeContentUrl, html: "" })
          }
        }
      })

    return () => {
      isSubscribed = false
      controller.abort()
    }
  }, [html, safeContentUrl, cachedMemoryHtml])

  const fetchedHtml =
    cachedMemoryHtml ||
    (fetchedData.url === safeContentUrl && fetchedData.html
      ? fetchedData.html
      : null)
  const isLoading =
    !html &&
    Boolean(safeContentUrl) &&
    !cachedMemoryHtml &&
    fetchedData.url !== safeContentUrl
  const displayHtml = html || fetchedHtml || fallback || ""

  const segments = useMemo(() => {
    if (!displayHtml) return []
    const normalizedHtml = normalizeContent(displayHtml)
    // Hashtag/keyword enrichment must happen BEFORE sanitization so DOMPurify
    // always sanitizes the final HTML that is rendered.
    const enrichedHtml =
      searchKeyword || onHashtagClick
        ? processContentHtml(normalizedHtml, searchKeyword || "")
        : normalizedHtml
    const sanitized = sanitizeHtml(enrichedHtml, {
      extraTags: [
        "mark",
        "sub",
        "sup",
        "small",
        "del",
        "s",
        "u",
        "strike",
        "span",
      ],
      extraAttrs: [
        "style",
        "width",
        "height",
        "border",
        "cellpadding",
        "cellspacing",
        "class",
        "align",
        "target",
        "rel",
        "colspan",
        "rowspan",
        "data-hashtag",
        "role",
        "tabindex",
        "loading",
        "decoding",
      ],
    })
    return parseContentSegments(sanitized)
  }, [displayHtml, searchKeyword, onHashtagClick])

  const handleContentClick = (event) => {
    if (!onHashtagClick) return
    const hashtagEl = event.target?.closest?.(
      ".hashtag-token[data-hashtag]",
    )
    if (!hashtagEl) return
    event.preventDefault()
    event.stopPropagation()
    onHashtagClick(hashtagEl.getAttribute("data-hashtag"))
  }

  if (isLoading && !displayHtml) {
    return (
      <div className={`space-y-3 p-2 ${className}`}>
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
    )
  }

  return (
    <div
      className={`${CONTENT_CLASSES} ${className}`}
      onClick={onHashtagClick ? handleContentClick : undefined}
    >
      {segments.map((seg, i) =>
        seg.type === "carousel" && seg.images ? (
          <CmsCarousel key={`carousel-${i}`} images={seg.images} />
        ) : (
          <div
            key={`html-${i}`}
            dangerouslySetInnerHTML={{ __html: seg.content }}
          />
        ),
      )}
    </div>
  )
}

export default PostContent
