/**
 * Jamboard Canvas 2D renderer + PNG exporter.
 * Reuses `drawStroke`, `drawShape`, `drawTextAnnotation`, `drawLaser`,
 * and `drawAuthorPill` from `annotationRenderer.js` for visual consistency.
 */

import {
  computeContainedMediaRect,
  normalizedToCanvas,
} from "./annotationGeometry.js"
import { isSafeJamboardImageDataUrl } from "./jamboardScreenCapture.js"
import {
  AUTHOR_PILL_FADE_MS,
  AUTHOR_PILL_MS,
  drawAuthorPill,
  drawLaser,
  drawShape,
  drawStroke,
  drawTextAnnotation,
} from "./annotationRenderer.js"

export const JAMBOARD_VIRTUAL_WIDTH = 1600
export const JAMBOARD_VIRTUAL_HEIGHT = 900

const MAX_CACHED_IMAGES = 16
const imageCache = new Map()

const pruneImageCache = () => {
  while (imageCache.size > MAX_CACHED_IMAGES) {
    const oldestKey = imageCache.keys().next().value
    imageCache.delete(oldestKey)
  }
}

export const getDecodedBackgroundImage = (dataUrl, onLoad) => {
  if (!isSafeJamboardImageDataUrl(dataUrl) || typeof Image === "undefined") {
    return null
  }
  const existing = imageCache.get(dataUrl)
  if (existing) {
    // Refresh insertion order for simple LRU eviction.
    imageCache.delete(dataUrl)
    imageCache.set(dataUrl, existing)
    if (existing.complete && existing.naturalWidth > 0) return existing
    if (typeof onLoad === "function") {
      existing.addEventListener("load", onLoad, { once: true })
    }
    return null
  }

  const img = new Image()
  if (typeof onLoad === "function") {
    img.addEventListener("load", onLoad, { once: true })
  }
  img.src = dataUrl
  imageCache.set(dataUrl, img)
  pruneImageCache()
  if (img.complete && img.naturalWidth > 0) return img
  return null
}

export const loadBackgroundImageAsync = (dataUrl, timeoutMs = 1500) => {
  if (!isSafeJamboardImageDataUrl(dataUrl) || typeof Image === "undefined") {
    return Promise.resolve(null)
  }
  const cached = getDecodedBackgroundImage(dataUrl)
  if (cached) return Promise.resolve(cached)

  return new Promise((resolve) => {
    const img = imageCache.get(dataUrl)
    if (!img) {
      resolve(null)
      return
    }
    let settled = false
    let timer = null
    const finish = (value) => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      img.removeEventListener("load", onLoad)
      img.removeEventListener("error", onError)
      resolve(value)
    }
    const onLoad = () => finish(img.naturalWidth > 0 ? img : null)
    const onError = () => finish(null)
    img.addEventListener("load", onLoad)
    img.addEventListener("error", onError)
    timer = setTimeout(() => finish(img.complete && img.naturalWidth > 0 ? img : null), timeoutMs)
  })
}

const STICKY_CARD_WIDTH_RATIO = 0.17
const STICKY_CARD_MIN_HEIGHT_RATIO = 0.20

export const drawJamboardBackground = (
  ctx,
  background = "blank",
  width = 0,
  height = 0,
  {
    transparentScreen = false,
    sourceVideo = null,
    backgroundImage = null,
    onImageLoad = null,
  } = {},
) => {
  if (!ctx || width <= 0 || height <= 0) return

  if (background === "screen") {
    if (transparentScreen) {
      ctx.clearRect(0, 0, width, height)
      return
    }
    ctx.save()
    ctx.fillStyle = "#18181b"
    ctx.fillRect(0, 0, width, height)
    if (sourceVideo && sourceVideo.videoWidth > 0 && sourceVideo.videoHeight > 0) {
      const vRect = computeContainedMediaRect(
        width,
        height,
        sourceVideo.videoWidth,
        sourceVideo.videoHeight,
      )
      try {
        ctx.drawImage(sourceVideo, vRect.x, vRect.y, vRect.width, vRect.height)
      } catch {
        // Ignore tainted/unready frame errors cleanly.
      }
    }
    ctx.restore()
    return
  }

  if (background === "image") {
    ctx.save()
    ctx.fillStyle = "#0f172a"
    ctx.fillRect(0, 0, width, height)
    if (backgroundImage) {
      const img = getDecodedBackgroundImage(backgroundImage, onImageLoad)
      if (img) {
        const iRect = computeContainedMediaRect(
          width,
          height,
          img.naturalWidth || width,
          img.naturalHeight || height,
        )
        try {
          ctx.drawImage(img, iRect.x, iRect.y, iRect.width, iRect.height)
        } catch {
          // Ignore image decode errors cleanly.
        }
      }
    }
    ctx.restore()
    return
  }

  ctx.save()
  if (background === "chalkboard") {
    ctx.fillStyle = "#18181b"
    ctx.fillRect(0, 0, width, height)

    const step = width / 32
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)"
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let x = step; x < width; x += step) {
      ctx.moveTo(x, 0)
      ctx.lineTo(x, height)
    }
    for (let y = step; y < height; y += step) {
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
    }
    ctx.stroke()
    ctx.restore()
    return
  }

  ctx.fillStyle = "#ffffff"
  ctx.fillRect(0, 0, width, height)

  if (background === "dots") {
    const step = width / 36
    const radius = Math.max(1, Math.min(2, width / 900))
    ctx.fillStyle = "#cbd5e1"
    for (let x = step / 2; x < width; x += step) {
      for (let y = step / 2; y < height; y += step) {
        ctx.beginPath()
        ctx.arc(x, y, radius, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  } else if (background === "lines") {
    const step = height / 15
    ctx.strokeStyle = "#e2e8f0"
    ctx.lineWidth = Math.max(1, height / 900)
    ctx.beginPath()
    for (let y = step; y < height; y += step) {
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
    }
    ctx.stroke()

    const marginX = width * 0.08
    ctx.strokeStyle = "#fecaca"
    ctx.beginPath()
    ctx.moveTo(marginX, 0)
    ctx.lineTo(marginX, height)
    ctx.stroke()
  } else if (background === "grid") {
    const step = width / 32
    ctx.lineWidth = Math.max(0.75, width / 1600)

    ctx.strokeStyle = "#f1f5f9"
    ctx.beginPath()
    let col = 0
    for (let x = step; x < width; x += step) {
      col += 1
      if (col % 4 !== 0) {
        ctx.moveTo(x, 0)
        ctx.lineTo(x, height)
      }
    }
    let row = 0
    for (let y = step; y < height; y += step) {
      row += 1
      if (row % 4 !== 0) {
        ctx.moveTo(0, y)
        ctx.lineTo(width, y)
      }
    }
    ctx.stroke()

    ctx.strokeStyle = "#cbd5e1"
    ctx.beginPath()
    col = 0
    for (let x = step; x < width; x += step) {
      col += 1
      if (col % 4 === 0) {
        ctx.moveTo(x, 0)
        ctx.lineTo(x, height)
      }
    }
    row = 0
    for (let y = step; y < height; y += step) {
      row += 1
      if (row % 4 === 0) {
        ctx.moveTo(0, y)
        ctx.lineTo(width, y)
      }
    }
    ctx.stroke()
  }

  ctx.restore()
}

const drawRoundedRectPath = (ctx, x, y, w, h, r) => {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

const wrapTextLines = (ctx, text, maxWidth) => {
  const paragraphs = String(text ?? "").split("\n")
  const result = []
  for (const paragraph of paragraphs) {
    if (!paragraph) {
      result.push("")
      continue
    }
    const words = paragraph.split(" ")
    let line = ""
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word
      if (ctx.measureText(candidate).width <= maxWidth) {
        line = candidate
      } else {
        if (line) result.push(line)
        // Break overly long single words/CJK runs cleanly.
        if (ctx.measureText(word).width <= maxWidth) {
          line = word
        } else {
          let chunk = ""
          for (const char of word) {
            if (ctx.measureText(chunk + char).width > maxWidth && chunk) {
              result.push(chunk)
              chunk = char
            } else {
              chunk += char
            }
          }
          line = chunk
        }
      }
    }
    if (line) result.push(line)
  }
  return result
}

export const drawStickyOnCanvas = (ctx, item, { width, height } = {}) => {
  if (!ctx || !item || item.kind !== "sticky" || width <= 0 || height <= 0) {
    return
  }
  const scale = height / JAMBOARD_VIRTUAL_HEIGHT
  const cardWidth = width * STICKY_CARD_WIDTH_RATIO
  const minCardHeight = height * STICKY_CARD_MIN_HEIGHT_RATIO
  const padX = 18 * scale
  const padY = 18 * scale
  const fontSize = Math.max(8, 22 * scale)
  const lineHeight = fontSize * 1.32
  const authorFontSize = Math.max(6, 14 * scale)

  ctx.save()
  ctx.font = `600 ${fontSize}px ui-sans-serif, system-ui, sans-serif`
  const wrapped = wrapTextLines(ctx, item.text, Math.max(20, cardWidth - padX * 2))
  const contentHeight = wrapped.length * lineHeight
  const cardHeight = Math.max(
    minCardHeight,
    contentHeight + padY * 2 + authorFontSize * 1.9,
  )
  const x = item.x * width
  const y = item.y * height

  ctx.shadowColor = "rgba(15, 23, 42, 0.16)"
  ctx.shadowBlur = 14 * scale
  ctx.shadowOffsetX = 0
  ctx.shadowOffsetY = 6 * scale
  drawRoundedRectPath(ctx, x, y, cardWidth, cardHeight, 12 * scale)
  ctx.fillStyle = item.stickyColor || "#fef08a"
  ctx.fill()

  ctx.shadowColor = "transparent"
  ctx.strokeStyle = "rgba(15, 23, 42, 0.08)"
  ctx.lineWidth = Math.max(1, scale)
  ctx.stroke()

  ctx.fillStyle = "#0f172a"
  ctx.textBaseline = "top"
  wrapped.forEach((line, idx) => {
    ctx.fillText(line, x + padX, y + padY + idx * lineHeight)
  })

  if (item.authorName) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.6)"
    ctx.font = `500 ${authorFontSize}px ui-sans-serif, system-ui, sans-serif`
    ctx.textBaseline = "bottom"
    const authorLabel =
      item.authorName.length > 24
        ? `${item.authorName.slice(0, 23)}…`
        : item.authorName
    ctx.fillText(authorLabel, x + padX, y + cardHeight - padY * 0.65)
  }
  ctx.restore()
}

const itemAnchor = (item) => {
  if (Array.isArray(item.pts) && item.pts.length > 0) {
    return item.pts[item.pts.length - 1]
  }
  if (typeof item.x === "number" && typeof item.y === "number") {
    return [item.x, item.y]
  }
  if (typeof item.x2 === "number" && typeof item.y2 === "number") {
    return [item.x2, item.y2]
  }
  return null
}

/**
 * Draw one Jamboard frame in CSS pixels (caller handles devicePixelRatio).
 */
export const renderJamboardFrame = (
  ctx,
  {
    background = "blank",
    backgroundImage = null,
    transparentScreen = false,
    sourceVideo = null,
    onImageLoad = null,
    items = [],
    liveStrokes = [],
    lasers = [],
    width = 0,
    height = 0,
    now = Date.now(),
    showAuthorPills = true,
    includeStickies = false,
  } = {},
) => {
  if (!ctx || width <= 0 || height <= 0) return

  drawJamboardBackground(ctx, background, width, height, {
    transparentScreen,
    sourceVideo,
    backgroundImage,
    onImageLoad,
  })

  const drawOne = (item) => {
    if (!item) return
    if (item.kind === "stroke") {
      drawStroke(ctx, item, { width, height })
    } else if (item.kind === "shape") {
      drawShape(ctx, item, { width, height })
    } else if (item.kind === "text") {
      drawTextAnnotation(ctx, item, { width, height })
    } else if (item.kind === "sticky" && includeStickies) {
      drawStickyOnCanvas(ctx, item, { width, height })
    }
  }

  items.forEach(drawOne)
  liveStrokes.forEach(drawOne)
  lasers.forEach((laser) => drawLaser(ctx, laser, { width, height }, now))

  if (!showAuthorPills) return
  const all = [...items, ...liveStrokes]
  for (const item of all) {
    if (item?.kind === "sticky" || !item?.createdAt) continue
    const age = now - item.createdAt
    if (age < 0 || age > AUTHOR_PILL_MS) continue
    const anchor = itemAnchor(item)
    if (!anchor) continue
    const point = normalizedToCanvas(anchor[0], anchor[1], width, height)
    const remaining = AUTHOR_PILL_MS - age
    const alpha =
      remaining < AUTHOR_PILL_FADE_MS ? remaining / AUTHOR_PILL_FADE_MS : 1
    const maxX = Math.max(4, width - 140)
    drawAuthorPill(ctx, {
      x: Math.min(Math.max(4, point.x + 10), maxX),
      y: Math.min(Math.max(30, point.y), height - 4),
      text: item.authorName,
      color: item.color,
      alpha,
    })
  }
}

const triggerDownload = (href, filename) => {
  const link = document.createElement("a")
  link.href = href
  link.download = filename
  link.rel = "noopener"
  document.body.appendChild(link)
  link.click()
  link.remove()
}

/**
 * Render one Jamboard page to a 1600×900 PNG and trigger a safe download.
 * Composites the live screen share frame (for `screen`) or snapshot image
 * (for `image`) beneath all vector items and sticky notes.
 */
export const exportJamboardPagePng = async ({
  page,
  pageNumber = 1,
  sourceVideo = null,
} = {}) => {
  if (!page || typeof document === "undefined") return false
  if (page.background === "image" && page.backgroundImage) {
    await loadBackgroundImageAsync(page.backgroundImage)
  }

  const canvas = document.createElement("canvas")
  canvas.width = JAMBOARD_VIRTUAL_WIDTH
  canvas.height = JAMBOARD_VIRTUAL_HEIGHT
  const ctx = canvas.getContext("2d")
  if (!ctx) return false

  renderJamboardFrame(ctx, {
    background: page.background || "blank",
    backgroundImage: page.backgroundImage || null,
    transparentScreen: false,
    sourceVideo,
    items: page.items || [],
    liveStrokes: [],
    lasers: [],
    width: JAMBOARD_VIRTUAL_WIDTH,
    height: JAMBOARD_VIRTUAL_HEIGHT,
    showAuthorPills: false,
    includeStickies: true,
  })

  const safePageNum = Math.max(1, Math.floor(Number(pageNumber) || 1))
  const filename = `catspeak-jamboard-page-${safePageNum}.png`

  if (typeof canvas.toBlob === "function") {
    canvas.toBlob((blob) => {
      if (!blob) return
      const url = URL.createObjectURL(blob)
      triggerDownload(url, filename)
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    }, "image/png")
    return true
  }

  const dataUrl = canvas.toDataURL("image/png")
  triggerDownload(dataUrl, filename)
  return true
}
