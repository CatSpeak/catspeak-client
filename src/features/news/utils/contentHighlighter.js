import { sanitizeHtml } from "@/shared/utils/sanitizeHtml"

/**
 * Content highlighter & hashtag tokenizer.
 *
 * Security contract: this module never builds HTML strings from user content.
 * Every output node is created through `document.createTextNode` /
 * `doc.createElement`, so markup in the source or in the search keyword can
 * never become executable. The serialized result is additionally passed
 * through `sanitizeHtml` before it leaves the module.
 */

const HASHTAG_PATTERN = /#[^\s<>"'`.,!?:;()[\]{}]+/gu
const MARK_CLASS =
  "bg-amber-200/90 dark:bg-amber-500/30 text-inherit rounded-xs px-0.5"
const HASHTAG_CLASS =
  "hashtag-token cursor-pointer text-cath-red-700 dark:text-red-400 font-semibold hover:underline"

const SKIP_TAGS = new Set([
  "script",
  "style",
  "noscript",
  "textarea",
  "a",
  "mark",
])

// Mirror PostContent's rich-content allowances so sanitizing the enriched HTML
// does not strip table/image presentation attributes from the original post.
const SANITIZE_OPTIONS = {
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
  ],
}

const sanitizeEnrichedHtml = (value) => sanitizeHtml(value, SANITIZE_OPTIONS)

export function escapeRegex(string) {
  return String(string ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

const isKeywordMatch = (value, keyword) => {
  if (!keyword) return false
  const normalized = value.toLowerCase()
  const target = keyword.toLowerCase()
  return normalized === target || normalized === `#${target}`
}

/**
 * Split plain text into render-safe segments.
 *
 * @param {string} text
 * @param {string} [searchKeyword]
 * @returns {Array<{type: "text"|"mark"|"hashtag", value: string, keywordMatch?: boolean}>}
 */
export function tokenizeHighlight(text, searchKeyword = "") {
  if (!text || typeof text !== "string") return []

  const keyword = String(searchKeyword ?? "").trim()
  const keywordRegex = keyword
    ? new RegExp(escapeRegex(keyword), "gi")
    : null

  const tokens = []

  const pushText = (chunk) => {
    if (!chunk) return
    if (!keywordRegex) {
      tokens.push({ type: "text", value: chunk })
      return
    }

    let lastIndex = 0
    keywordRegex.lastIndex = 0
    let match
    while ((match = keywordRegex.exec(chunk)) !== null) {
      if (match.index > lastIndex) {
        tokens.push({
          type: "text",
          value: chunk.slice(lastIndex, match.index),
        })
      }
      tokens.push({ type: "mark", value: match[0] })
      lastIndex = match.index + match[0].length
    }
    if (lastIndex < chunk.length) {
      tokens.push({ type: "text", value: chunk.slice(lastIndex) })
    }
  }

  let lastIndex = 0
  HASHTAG_PATTERN.lastIndex = 0
  let match
  while ((match = HASHTAG_PATTERN.exec(text)) !== null) {
    if (match.index > lastIndex) {
      pushText(text.slice(lastIndex, match.index))
    }
    tokens.push({
      type: "hashtag",
      value: match[0],
      keywordMatch: isKeywordMatch(match[0], keyword),
    })
    lastIndex = match.index + match[0].length
  }
  if (lastIndex < text.length) {
    pushText(text.slice(lastIndex))
  }

  return tokens
}

const collectTextNodes = (parent, acc) => {
  if (!parent) return
  for (const child of Array.from(parent.childNodes || [])) {
    if (child.nodeType === 3) {
      if (child.textContent && child.textContent.trim().length > 0) {
        acc.push(child)
      }
      continue
    }
    if (child.nodeType !== 1) continue

    const tag = child.tagName.toLowerCase()
    if (SKIP_TAGS.has(tag)) continue
    if (child.classList?.contains("hashtag-token")) continue
    collectTextNodes(child, acc)
  }
}

const buildMark = (doc, text) => {
  const mark = doc.createElement("mark")
  mark.setAttribute("class", MARK_CLASS)
  mark.textContent = text
  return mark
}

const buildHashtag = (doc, token) => {
  const span = doc.createElement("span")
  span.setAttribute("class", HASHTAG_CLASS)
  span.setAttribute("role", "button")
  span.setAttribute("tabindex", "0")
  span.setAttribute("data-hashtag", token.value)
  span.textContent = token.value

  if (!token.keywordMatch) return span

  const mark = buildMark(doc, "")
  mark.appendChild(span)
  return mark
}

/**
 * Highlight hashtags and an active search keyword inside an HTML string.
 *
 * @param {string} html
 * @param {string} [searchKeyword]
 * @returns {string} sanitized HTML string
 */
export function processContentHtml(html, searchKeyword = "") {
  if (!html || typeof html !== "string") return ""

  let safeHtml
  try {
    safeHtml = sanitizeEnrichedHtml(html)
  } catch {
    return ""
  }

  if (typeof DOMParser === "undefined") return safeHtml

  try {
    const doc = new DOMParser().parseFromString(safeHtml, "text/html")
    if (!doc?.body) return safeHtml

    const textNodes = []
    collectTextNodes(doc.body, textNodes)

    for (const node of textNodes) {
      const tokens = tokenizeHighlight(node.textContent, searchKeyword)
      if (
        tokens.length === 0 ||
        (tokens.length === 1 && tokens[0].type === "text")
      ) {
        continue
      }

      const fragment = doc.createDocumentFragment()
      for (const token of tokens) {
        if (token.type === "text") {
          fragment.appendChild(doc.createTextNode(token.value))
        } else if (token.type === "mark") {
          fragment.appendChild(buildMark(doc, token.value))
        } else {
          fragment.appendChild(buildHashtag(doc, token))
        }
      }
      node.replaceWith(fragment)
    }

    return sanitizeEnrichedHtml(doc.body.innerHTML)
  } catch {
    return safeHtml
  }
}
