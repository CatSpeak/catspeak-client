/**
 * Collaborative Jamboard DataChannel contract v1 (topic: `jamboard`).
 *
 * Pure protocol, validation, chunked late-joiner sync and state reducer.
 * Reuses normalized `[0..1]` geometry helpers from `annotationGeometry.js`
 * and stroke simplification from `annotationProtocol.js`.
 */

import { clamp01, simplifyPoints } from "./annotationGeometry.js"
import { ANNOTATION_TEXT_MAX_LENGTH } from "./annotationText.js"
import {
  BG_IMAGE_CHUNK_CHARS,
  MAX_BG_IMAGE_CHUNKS,
  isSafeJamboardImageDataUrl,
} from "./jamboardScreenCapture.js"

export const JAMBOARD_TOPIC = "jamboard"
export const JAMBOARD_PROTOCOL_VERSION = 1

/** Maximum encoded size of one `sync-snap` packet (header included). */
export const MAX_SYNC_PACKET_BYTES = 12 * 1024
export const MAX_SYNC_CHUNKS = 128
export const SYNC_REQUEST_FALLBACK_MS = 450

/** Board & defensive bounds. */
export const MAX_JAMBOARD_PAGES = 12
export const MAX_ITEMS_PER_PAGE = 300
export const MAX_STICKIES_PER_PAGE = 50
export const MAX_STICKY_TEXT_LENGTH = 280
export const MAX_STROKE_POINTS = 600
export const MAX_POINT_BATCH = 2000
export const MAX_ERASE_IDS = 500
export const MAX_LIVE_STROKES = 64
export const MAX_ITEM_ID_LENGTH = 128
export const MAX_PAGE_ID_LENGTH = 64
export const MAX_AUTHOR_ID_LENGTH = 64
export const MAX_AUTHOR_NAME_LENGTH = 120
export const MAX_LASER_TRAIL_POINTS = 48

export const STICKY_MIN_X = 0.01
export const STICKY_MAX_X = 0.85
export const STICKY_MIN_Y = 0.01
export const STICKY_MAX_Y = 0.82

export const JAMBOARD_SELECTABLE_BACKGROUNDS = [
  "screen",
  "blank",
  "dots",
  "lines",
  "grid",
  "chalkboard",
]
export const JAMBOARD_BACKGROUNDS = JAMBOARD_SELECTABLE_BACKGROUNDS
export const JAMBOARD_BACKGROUND_SET = new Set([
  ...JAMBOARD_SELECTABLE_BACKGROUNDS,
  "image",
])

export const JAMBOARD_COLORS = [
  "#1e293b",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#06b6d4",
  "#3b82f6",
  "#a855f7",
  "#ffffff",
]

export const JAMBOARD_WIDTHS = [2, 4, 8]

export const STICKY_COLORS = [
  "#fef08a",
  "#bbf7d0",
  "#bfdbfe",
  "#fbcfe8",
  "#fed7aa",
  "#e9d5ff",
]
export const STICKY_COLOR_SET = new Set(STICKY_COLORS)

export const STROKE_TOOLS = new Set(["pen", "highlighter"])
export const SHAPE_TOOLS = new Set(["line", "arrow", "rect", "ellipse"])
export const JAMBOARD_ITEM_KINDS = new Set(["stroke", "shape", "text", "sticky"])
export const CLEAR_SCOPES = new Set(["mine", "others", "all"])

export const JAMBOARD_PACKET_TYPES = new Set([
  "board-open",
  "board-close",
  "board-lock",
  "page-add",
  "page-delete",
  "page-select",
  "page-bg",
  "page-bg-img-chunk",
  "stroke-start",
  "stroke-point",
  "stroke-end",
  "shape-commit",
  "text-commit",
  "sticky-upsert",
  "sticky-move",
  "sticky-delete",
  "laser-move",
  "erase",
  "undo",
  "redo",
  "clear",
  "sync-req",
  "sync-snap",
])

const encoder = new TextEncoder()
const decoder = new TextDecoder()

const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/

const isFiniteNumber = (value) =>
  typeof value === "number" && Number.isFinite(value)

const isNonEmptyString = (value) =>
  typeof value === "string" && value.length > 0

const isBoundedString = (value, maxLength) =>
  isNonEmptyString(value) && value.length <= maxLength

const isColor = (value) => typeof value === "string" && COLOR_PATTERN.test(value)
const isStickyColor = (value) =>
  typeof value === "string" && STICKY_COLOR_SET.has(value.toLowerCase())

const isItemId = (value) => isBoundedString(value, MAX_ITEM_ID_LENGTH)
const isPageId = (value) => isBoundedString(value, MAX_PAGE_ID_LENGTH)
const isAuthorId = (value) => isBoundedString(value, MAX_AUTHOR_ID_LENGTH)
const isAuthorName = (value) => isBoundedString(value, MAX_AUTHOR_NAME_LENGTH)

const isNormalizedCoordinate = (value) =>
  isFiniteNumber(value) && value >= 0 && value <= 1

const isNormalizedPoint = (point) =>
  Array.isArray(point) &&
  point.length === 2 &&
  isNormalizedCoordinate(point[0]) &&
  isNormalizedCoordinate(point[1])

const roundCoord = (value) => Number(clamp01(value).toFixed(4))

export const clampStickyPosition = (x, y) => ({
  x: Number(
    Math.min(STICKY_MAX_X, Math.max(STICKY_MIN_X, isFiniteNumber(x) ? x : STICKY_MIN_X)).toFixed(4),
  ),
  y: Number(
    Math.min(STICKY_MAX_Y, Math.max(STICKY_MIN_Y, isFiniteNumber(y) ? y : STICKY_MIN_Y)).toFixed(4),
  ),
})

const roundPoint = (point) => [roundCoord(point[0]), roundCoord(point[1])]
const normalizePoints = (points) => points.map(roundPoint)

const isWidth = (value) => isFiniteNumber(value) && value > 0 && value <= 64
const isValidFontSize = (value) =>
  isFiniteNumber(value) && value >= 8 && value <= 200

const isValidIdList = (ids) =>
  Array.isArray(ids) &&
  ids.length > 0 &&
  ids.length <= MAX_ERASE_IDS &&
  ids.every(isItemId)

const hasItemIdentity = (item) =>
  isItemId(item.id) &&
  isAuthorId(item.authorId) &&
  isAuthorName(item.authorName)

export const normalizeStickyText = (text) =>
  String(text ?? "")
    .replace(/\r\n?/g, "\n")
    .trim()
    .slice(0, MAX_STICKY_TEXT_LENGTH)

const validateStrokeItem = (item) => {
  if (!item || typeof item !== "object" || item.kind !== "stroke") return null
  if (!hasItemIdentity(item) || !isColor(item.color)) return null
  if (!STROKE_TOOLS.has(item.tool) || !isWidth(item.width)) return null
  if (
    !Array.isArray(item.pts) ||
    item.pts.length === 0 ||
    item.pts.length > MAX_STROKE_POINTS ||
    !item.pts.every(isNormalizedPoint)
  ) {
    return null
  }
  return {
    id: item.id,
    kind: "stroke",
    tool: item.tool,
    color: item.color,
    width: item.width,
    authorId: item.authorId,
    authorName: item.authorName,
    pts: normalizePoints(item.pts),
  }
}

const validateShapeItem = (item) => {
  if (!item || typeof item !== "object" || item.kind !== "shape") return null
  if (!hasItemIdentity(item) || !isColor(item.color)) return null
  if (!SHAPE_TOOLS.has(item.tool) || !isWidth(item.width)) return null
  if (
    !isNormalizedCoordinate(item.x1) ||
    !isNormalizedCoordinate(item.y1) ||
    !isNormalizedCoordinate(item.x2) ||
    !isNormalizedCoordinate(item.y2)
  ) {
    return null
  }
  return {
    id: item.id,
    kind: "shape",
    tool: item.tool,
    color: item.color,
    width: item.width,
    authorId: item.authorId,
    authorName: item.authorName,
    x1: roundCoord(item.x1),
    y1: roundCoord(item.y1),
    x2: roundCoord(item.x2),
    y2: roundCoord(item.y2),
  }
}

const validateTextItem = (item) => {
  if (!item || typeof item !== "object" || item.kind !== "text") return null
  if (!hasItemIdentity(item) || !isColor(item.color)) return null
  if (!isValidFontSize(item.fontSize)) return null
  if (!isNormalizedCoordinate(item.x) || !isNormalizedCoordinate(item.y)) {
    return null
  }
  if (
    typeof item.text !== "string" ||
    item.text.length === 0 ||
    item.text.length > ANNOTATION_TEXT_MAX_LENGTH
  ) {
    return null
  }
  return {
    id: item.id,
    kind: "text",
    color: item.color,
    fontSize: item.fontSize,
    authorId: item.authorId,
    authorName: item.authorName,
    x: roundCoord(item.x),
    y: roundCoord(item.y),
    text: item.text,
  }
}

const validateStickyItem = (item) => {
  if (!item || typeof item !== "object" || item.kind !== "sticky") return null
  if (!hasItemIdentity(item) || !isStickyColor(item.stickyColor)) return null
  const text = normalizeStickyText(item.text)
  if (text.length === 0) return null
  if (!isFiniteNumber(item.x) || !isFiniteNumber(item.y)) return null
  const pos = clampStickyPosition(item.x, item.y)
  return {
    id: item.id,
    kind: "sticky",
    stickyColor: item.stickyColor.toLowerCase(),
    text,
    x: pos.x,
    y: pos.y,
    authorId: item.authorId,
    authorName: item.authorName,
  }
}

export const validateJamboardItem = (item) => {
  if (!item || typeof item !== "object") return null
  if (!JAMBOARD_ITEM_KINDS.has(item.kind)) return null
  if (item.kind === "stroke") return validateStrokeItem(item)
  if (item.kind === "shape") return validateShapeItem(item)
  if (item.kind === "text") return validateTextItem(item)
  return validateStickyItem(item)
}

const isPageBgImageChunkData = (value) =>
  typeof value === "string" &&
  value.length > 0 &&
  value.length <= 9000 &&
  /^[A-Za-z0-9+/=:;,_-]+$/.test(value)

const validatePageMeta = (meta) => {
  if (!meta || typeof meta !== "object") return null
  if (!isPageId(meta.id)) return null
  if (!JAMBOARD_BACKGROUND_SET.has(meta.background)) return null
  return { id: meta.id, background: meta.background }
}

const validateSyncMeta = (meta) => {
  if (!meta || typeof meta !== "object") return null
  if (typeof meta.isOpen !== "boolean") return null
  if (typeof meta.boardLocked !== "boolean") return null
  if (!isPageId(meta.activePageId)) return null
  if (
    !Array.isArray(meta.pagesMeta) ||
    meta.pagesMeta.length === 0 ||
    meta.pagesMeta.length > MAX_JAMBOARD_PAGES
  ) {
    return null
  }
  const pagesMeta = meta.pagesMeta.map(validatePageMeta).filter(Boolean)
  if (pagesMeta.length === 0) return null
  const seen = new Set()
  const uniquePages = []
  for (const page of pagesMeta) {
    if (seen.has(page.id)) continue
    seen.add(page.id)
    uniquePages.push(page)
  }
  const activePageId = seen.has(meta.activePageId)
    ? meta.activePageId
    : uniquePages[0].id
  return {
    isOpen: meta.isOpen,
    boardLocked: meta.boardLocked,
    activePageId,
    openedById: isAuthorId(meta.openedById) ? meta.openedById : null,
    openedByName: isAuthorName(meta.openedByName) ? meta.openedByName : null,
    pagesMeta: uniquePages,
  }
}

export const validateJamboardPacket = (raw) => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null
  if (raw.v !== JAMBOARD_PROTOCOL_VERSION) return null
  if (!JAMBOARD_PACKET_TYPES.has(raw.t)) return null

  const base = { v: JAMBOARD_PROTOCOL_VERSION, t: raw.t }

  switch (raw.t) {
    case "board-open":
    case "board-close":
      return base
    case "board-lock":
      return typeof raw.locked === "boolean"
        ? { ...base, locked: raw.locked }
        : null
    case "page-add": {
      if (!isPageId(raw.pageId)) return null
      const background = JAMBOARD_BACKGROUND_SET.has(raw.background)
        ? raw.background
        : "blank"
      return { ...base, pageId: raw.pageId, background }
    }
    case "page-delete":
    case "page-select":
      return isPageId(raw.pageId) ? { ...base, pageId: raw.pageId } : null
    case "page-bg":
      if (!isPageId(raw.pageId) || !JAMBOARD_BACKGROUND_SET.has(raw.background)) {
        return null
      }
      return { ...base, pageId: raw.pageId, background: raw.background }
    case "page-bg-img-chunk": {
      if (!isPageId(raw.pageId) || !isItemId(raw.imageId)) return null
      if (!Number.isInteger(raw.chunkIndex) || raw.chunkIndex < 0) return null
      if (
        !Number.isInteger(raw.totalChunks) ||
        raw.totalChunks < 1 ||
        raw.totalChunks > MAX_BG_IMAGE_CHUNKS ||
        raw.chunkIndex >= raw.totalChunks
      ) {
        return null
      }
      if (!isPageBgImageChunkData(raw.dataChunk)) return null
      return {
        ...base,
        pageId: raw.pageId,
        imageId: raw.imageId,
        chunkIndex: raw.chunkIndex,
        totalChunks: raw.totalChunks,
        dataChunk: raw.dataChunk,
      }
    }
    case "stroke-start": {
      if (!isPageId(raw.pageId) || !isItemId(raw.id)) return null
      if (!STROKE_TOOLS.has(raw.tool) || !isColor(raw.color)) return null
      if (!isWidth(raw.width) || !isAuthorName(raw.authorName)) return null
      if (!isNormalizedPoint(raw.pt)) return null
      const out = {
        ...base,
        pageId: raw.pageId,
        id: raw.id,
        tool: raw.tool,
        color: raw.color,
        width: raw.width,
        authorName: raw.authorName,
        pt: roundPoint(raw.pt),
      }
      if (isAuthorId(raw.authorId)) out.authorId = raw.authorId
      return out
    }
    case "stroke-point": {
      if (!isPageId(raw.pageId) || !isItemId(raw.id)) return null
      if (
        !Array.isArray(raw.pts) ||
        raw.pts.length === 0 ||
        raw.pts.length > MAX_POINT_BATCH ||
        !raw.pts.every(isNormalizedPoint)
      ) {
        return null
      }
      return {
        ...base,
        pageId: raw.pageId,
        id: raw.id,
        pts: normalizePoints(raw.pts),
      }
    }
    case "stroke-end": {
      if (!isPageId(raw.pageId)) return null
      const item = validateStrokeItem(raw.item)
      return item ? { ...base, pageId: raw.pageId, item } : null
    }
    case "shape-commit": {
      if (!isPageId(raw.pageId)) return null
      const item = validateShapeItem(raw.item)
      return item ? { ...base, pageId: raw.pageId, item } : null
    }
    case "text-commit": {
      if (!isPageId(raw.pageId)) return null
      const item = validateTextItem(raw.item)
      return item ? { ...base, pageId: raw.pageId, item } : null
    }
    case "sticky-upsert": {
      if (!isPageId(raw.pageId)) return null
      const item = validateStickyItem(raw.item)
      return item ? { ...base, pageId: raw.pageId, item } : null
    }
    case "sticky-move": {
      if (!isPageId(raw.pageId) || !isItemId(raw.id)) return null
      if (!isFiniteNumber(raw.x) || !isFiniteNumber(raw.y)) return null
      const pos = clampStickyPosition(raw.x, raw.y)
      return { ...base, pageId: raw.pageId, id: raw.id, x: pos.x, y: pos.y }
    }
    case "sticky-delete":
    case "undo":
      if (!isPageId(raw.pageId) || !isItemId(raw.id)) return null
      return { ...base, pageId: raw.pageId, id: raw.id }
    case "redo": {
      if (!isPageId(raw.pageId)) return null
      const item = validateJamboardItem(raw.item)
      return item ? { ...base, pageId: raw.pageId, item } : null
    }
    case "erase":
      if (!isPageId(raw.pageId) || !isValidIdList(raw.ids)) return null
      return { ...base, pageId: raw.pageId, ids: [...raw.ids] }
    case "clear": {
      if (!isPageId(raw.pageId) || !CLEAR_SCOPES.has(raw.scope)) return null
      const out = { ...base, pageId: raw.pageId, scope: raw.scope }
      if (isAuthorId(raw.authorId)) out.authorId = raw.authorId
      return out
    }
    case "laser-move": {
      if (!isPageId(raw.pageId)) return null
      if (!isAuthorName(raw.authorName) || !isColor(raw.color)) return null
      if (!isNormalizedCoordinate(raw.x) || !isNormalizedCoordinate(raw.y)) {
        return null
      }
      if (!isFiniteNumber(raw.ts)) return null
      return {
        ...base,
        pageId: raw.pageId,
        authorName: raw.authorName,
        color: raw.color,
        x: roundCoord(raw.x),
        y: roundCoord(raw.y),
        ts: raw.ts,
      }
    }
    case "sync-req":
      return isAuthorId(raw.requesterId)
        ? { ...base, requesterId: raw.requesterId }
        : null
    case "sync-snap": {
      if (!isNonEmptyString(raw.snapId)) return null
      if (!Number.isInteger(raw.chunkIndex) || raw.chunkIndex < 0) return null
      if (
        !Number.isInteger(raw.totalChunks) ||
        raw.totalChunks < 1 ||
        raw.totalChunks > MAX_SYNC_CHUNKS ||
        raw.chunkIndex >= raw.totalChunks
      ) {
        return null
      }
      const meta = validateSyncMeta(raw.meta)
      if (!meta) return null
      if (!Array.isArray(raw.opsChunk)) return null
      const opsChunk = []
      for (const op of raw.opsChunk) {
        if (!op || typeof op !== "object" || !isPageId(op.pageId)) continue
        const item = validateJamboardItem(op.item)
        if (!item) continue
        opsChunk.push({ pageId: op.pageId, item })
        if (opsChunk.length >= MAX_ITEMS_PER_PAGE * MAX_JAMBOARD_PAGES) break
      }
      return {
        ...base,
        snapId: raw.snapId,
        chunkIndex: raw.chunkIndex,
        totalChunks: raw.totalChunks,
        meta,
        opsChunk,
      }
    }
    default:
      return null
  }
}

export const encodeJamboardPacket = (packet) => {
  const valid = validateJamboardPacket(packet)
  if (!valid) throw new Error("Invalid jamboard packet")
  return encoder.encode(JSON.stringify(valid))
}

export const decodeJamboardPacket = (payload) => {
  let raw = payload
  try {
    if (payload == null) return null
    if (typeof payload === "string") {
      raw = JSON.parse(payload)
    } else if (payload instanceof Uint8Array) {
      raw = JSON.parse(decoder.decode(payload))
    } else if (payload instanceof ArrayBuffer) {
      raw = JSON.parse(decoder.decode(new Uint8Array(payload)))
    } else if (ArrayBuffer.isView(payload)) {
      raw = JSON.parse(
        decoder.decode(
          new Uint8Array(payload.buffer, payload.byteOffset, payload.byteLength),
        ),
      )
    }
  } catch {
    return null
  }
  return validateJamboardPacket(raw)
}

export const createInitialJamboardState = () => ({
  isOpen: false,
  boardLocked: false,
  openedById: null,
  openedByName: null,
  activePageId: "page-1",
  pages: [{ id: "page-1", background: "blank", backgroundImage: null, items: [] }],
  liveStrokes: {},
  draftShape: null,
  lasers: {},
})

export const appendPageItem = (items, item, limit = MAX_ITEMS_PER_PAGE) => {
  if (!item) return items ?? []
  const next = [...(items ?? []), item]
  if (next.length <= limit) return next
  return next.slice(next.length - limit)
}

export const canApplyJamboardClearScope = ({
  scope,
  canModerate = false,
  isPeerCollaborativeRoom = false,
} = {}) => {
  if (scope === "mine") return true
  if (scope === "others" || scope === "all") {
    return Boolean(canModerate || isPeerCollaborativeRoom)
  }
  return false
}

const isOwnerOrModerator = (item, senderAuthorId, senderModerates) => {
  if (senderModerates) return true
  if (senderAuthorId == null || item?.authorId == null) return false
  return String(item.authorId) === String(senderAuthorId)
}

const updatePage = (pages, pageId, updater) => {
  let changed = false
  const next = pages.map((page) => {
    if (page.id !== pageId) return page
    const updated = updater(page)
    if (updated !== page) changed = true
    return updated
  })
  return changed ? next : pages
}

const omitKey = (record, key) => {
  if (!Object.prototype.hasOwnProperty.call(record, key)) return record
  const next = { ...record }
  delete next[key]
  return next
}

export const pruneJamboardLasers = (lasers, now, ttl = 2500) => {
  const next = {}
  for (const [key, laser] of Object.entries(lasers ?? {})) {
    const trail = laser?.trail ?? []
    const latest = trail[trail.length - 1]
    if (latest && now - (latest.ts ?? 0) <= ttl) {
      next[key] = laser
    }
  }
  return next
}

const stampAuthor = (item, forcedAuthorId, forcedAuthorName) => {
  if (!item || forcedAuthorId == null) return item
  return {
    ...item,
    authorId: forcedAuthorId,
    authorName: forcedAuthorName || item.authorName,
  }
}

const clearItemsByScope = (
  items,
  { scope, authorId, senderModerates, isPeerCollaborativeRoom },
) => {
  if (
    !canApplyJamboardClearScope({
      scope,
      canModerate: senderModerates,
      isPeerCollaborativeRoom,
    })
  ) {
    return items
  }
  if (scope === "all") return []
  if (scope === "mine") {
    if (authorId == null) return items
    return items.filter((item) => String(item?.authorId) !== String(authorId))
  }
  // "others"
  if (authorId == null) return items
  return items.filter((item) => String(item?.authorId) === String(authorId))
}

/**
 * Pure reducer for one Jamboard packet. Enforces role, room-policy, lock and
 * item-ownership invariants so receivers fail closed on forged payloads.
 */
export const applyJamboardPacketToState = (
  state,
  rawPacket,
  {
    now = Date.now(),
    senderAuthorId = null,
    senderAuthorName = null,
    senderCanModerate = false,
    isPeerCollaborativeRoom = false,
    allowStudentShare = true,
    allowAnnotation = true,
  } = {},
) => {
  const packet = validateJamboardPacket(rawPacket)
  if (!packet || !state) return state

  const forcedAuthorId =
    senderAuthorId != null ? String(senderAuthorId).slice(0, MAX_AUTHOR_ID_LENGTH) : null
  const forcedAuthorName =
    typeof senderAuthorName === "string" && senderAuthorName.trim()
      ? senderAuthorName.trim().slice(0, MAX_AUTHOR_NAME_LENGTH)
      : null

  const memberEditAllowed = Boolean(
    allowAnnotation !== false && !state.boardLocked,
  )
  const canEdit = Boolean(senderCanModerate || memberEditAllowed)
  const isOpener =
    state.openedById != null &&
    forcedAuthorId != null &&
    String(state.openedById) === String(forcedAuthorId)
  const canManagePages = Boolean(
    senderCanModerate || isPeerCollaborativeRoom || (isOpener && memberEditAllowed),
  )

  switch (packet.t) {
    case "board-open": {
      const canOpen = Boolean(
        senderCanModerate ||
          isPeerCollaborativeRoom ||
          (allowStudentShare !== false && allowAnnotation !== false),
      )
      if (!canOpen) return state
      return {
        ...state,
        isOpen: true,
        openedById: forcedAuthorId ?? state.openedById,
        openedByName: forcedAuthorName ?? state.openedByName,
      }
    }
    case "board-close": {
      const canClose = Boolean(
        senderCanModerate || isPeerCollaborativeRoom || isOpener,
      )
      if (!canClose) return state
      return {
        ...state,
        isOpen: false,
        liveStrokes: {},
        draftShape: null,
        lasers: {},
      }
    }
    case "board-lock":
      if (!senderCanModerate) return state
      return { ...state, boardLocked: packet.locked }
    case "page-add": {
      if (!canManagePages) return state
      if (state.pages.length >= MAX_JAMBOARD_PAGES) return state
      if (state.pages.some((p) => p.id === packet.pageId)) {
        return { ...state, activePageId: packet.pageId }
      }
      return {
        ...state,
        activePageId: packet.pageId,
        pages: [
          ...state.pages,
          {
            id: packet.pageId,
            background: packet.background,
            backgroundImage: null,
            items: [],
          },
        ],
      }
    }
    case "page-delete": {
      if (!canManagePages) return state
      if (state.pages.length <= 1) return state
      const index = state.pages.findIndex((p) => p.id === packet.pageId)
      if (index === -1) return state
      const nextPages = state.pages.filter((p) => p.id !== packet.pageId)
      const nextActive =
        state.activePageId === packet.pageId
          ? nextPages[Math.min(index, nextPages.length - 1)].id
          : state.activePageId
      const nextLive = Object.fromEntries(
        Object.entries(state.liveStrokes ?? {}).filter(
          ([, stroke]) => stroke?.pageId !== packet.pageId,
        ),
      )
      return {
        ...state,
        pages: nextPages,
        activePageId: nextActive,
        liveStrokes: nextLive,
        lasers: Object.fromEntries(
          Object.entries(state.lasers ?? {}).filter(
            ([, laser]) => laser?.pageId !== packet.pageId,
          ),
        ),
      }
    }
    case "page-select": {
      if (!canManagePages) return state
      if (!state.pages.some((p) => p.id === packet.pageId)) return state
      return { ...state, activePageId: packet.pageId }
    }
    case "page-bg": {
      if (!canManagePages) return state
      const pages = updatePage(state.pages, packet.pageId, (page) => {
        const nextBgImage =
          packet.background === "image" ? page.backgroundImage ?? null : null
        if (
          page.background === packet.background &&
          page.backgroundImage === nextBgImage
        ) {
          return page
        }
        return {
          ...page,
          background: packet.background,
          backgroundImage: nextBgImage,
        }
      })
      return pages === state.pages ? state : { ...state, pages }
    }
    case "stroke-start": {
      if (!canEdit) return state
      if (!state.pages.some((p) => p.id === packet.pageId)) return state
      const exists = Object.prototype.hasOwnProperty.call(
        state.liveStrokes,
        packet.id,
      )
      if (!exists && Object.keys(state.liveStrokes).length >= MAX_LIVE_STROKES) {
        return state
      }
      return {
        ...state,
        liveStrokes: {
          ...state.liveStrokes,
          [packet.id]: {
            id: packet.id,
            pageId: packet.pageId,
            kind: "stroke",
            tool: packet.tool,
            color: packet.color,
            width: packet.width,
            authorId: forcedAuthorId || packet.authorId || null,
            authorName: forcedAuthorName || packet.authorName,
            pts: [packet.pt],
            createdAt: now,
          },
        },
      }
    }
    case "stroke-point": {
      if (!canEdit) return state
      const live = state.liveStrokes[packet.id]
      if (!live || live.pageId !== packet.pageId) return state
      return {
        ...state,
        liveStrokes: {
          ...state.liveStrokes,
          [packet.id]: {
            ...live,
            pts: [...live.pts, ...packet.pts].slice(-MAX_STROKE_POINTS),
          },
        },
      }
    }
    case "stroke-end": {
      if (!canEdit) return state
      const item = stampAuthor(
        { ...packet.item, createdAt: now },
        forcedAuthorId,
        forcedAuthorName,
      )
      const pages = updatePage(state.pages, packet.pageId, (page) => ({
        ...page,
        items: appendPageItem(page.items, item),
      }))
      if (pages === state.pages) {
        return {
          ...state,
          liveStrokes: omitKey(state.liveStrokes, item.id),
        }
      }
      return {
        ...state,
        liveStrokes: omitKey(state.liveStrokes, item.id),
        pages,
      }
    }
    case "shape-commit":
    case "text-commit": {
      if (!canEdit) return state
      const item = stampAuthor(
        { ...packet.item, createdAt: now },
        forcedAuthorId,
        forcedAuthorName,
      )
      const pages = updatePage(state.pages, packet.pageId, (page) => ({
        ...page,
        items: appendPageItem(page.items, item),
      }))
      return pages === state.pages ? state : { ...state, pages }
    }
    case "sticky-upsert": {
      if (!canEdit) return state
      const pages = updatePage(state.pages, packet.pageId, (page) => {
        const existingIndex = page.items.findIndex(
          (candidate) => candidate?.id === packet.item.id,
        )
        if (existingIndex !== -1) {
          const existing = page.items[existingIndex]
          if (existing.kind !== "sticky") return page
          if (!isOwnerOrModerator(existing, forcedAuthorId, senderCanModerate)) {
            return page
          }
          const updated = {
            ...existing,
            stickyColor: packet.item.stickyColor,
            text: packet.item.text,
            x: packet.item.x,
            y: packet.item.y,
            createdAt: now,
          }
          const nextItems = [...page.items]
          nextItems[existingIndex] = updated
          return { ...page, items: nextItems }
        }
        const stickyCount = page.items.filter((i) => i?.kind === "sticky").length
        if (stickyCount >= MAX_STICKIES_PER_PAGE) return page
        const item = stampAuthor(
          { ...packet.item, createdAt: now },
          forcedAuthorId,
          forcedAuthorName,
        )
        return { ...page, items: appendPageItem(page.items, item) }
      })
      return pages === state.pages ? state : { ...state, pages }
    }
    case "sticky-move": {
      if (!canEdit) return state
      const pages = updatePage(state.pages, packet.pageId, (page) => {
        const existingIndex = page.items.findIndex(
          (candidate) =>
            candidate?.id === packet.id && candidate?.kind === "sticky",
        )
        if (existingIndex === -1) return page
        const existing = page.items[existingIndex]
        if (!isOwnerOrModerator(existing, forcedAuthorId, senderCanModerate)) {
          return page
        }
        if (existing.x === packet.x && existing.y === packet.y) return page
        const nextItems = [...page.items]
        nextItems[existingIndex] = { ...existing, x: packet.x, y: packet.y }
        return { ...page, items: nextItems }
      })
      return pages === state.pages ? state : { ...state, pages }
    }
    case "sticky-delete": {
      if (!canEdit) return state
      const pages = updatePage(state.pages, packet.pageId, (page) => {
        const existing = page.items.find(
          (candidate) =>
            candidate?.id === packet.id && candidate?.kind === "sticky",
        )
        if (!existing) return page
        if (!isOwnerOrModerator(existing, forcedAuthorId, senderCanModerate)) {
          return page
        }
        return {
          ...page,
          items: page.items.filter((candidate) => candidate?.id !== packet.id),
        }
      })
      return pages === state.pages ? state : { ...state, pages }
    }
    case "laser-move": {
      if (!canEdit) return state
      if (!state.pages.some((p) => p.id === packet.pageId)) return state
      const key = forcedAuthorId ?? packet.authorName
      const prevLaser = state.lasers?.[key]
      const baseTrail =
        prevLaser?.pageId === packet.pageId ? prevLaser.trail ?? [] : []
      const trail = [
        ...baseTrail,
        { x: packet.x, y: packet.y, ts: now },
      ].slice(-MAX_LASER_TRAIL_POINTS)
      return {
        ...state,
        lasers: {
          ...pruneJamboardLasers(state.lasers, now),
          [key]: {
            pageId: packet.pageId,
            authorName: forcedAuthorName || packet.authorName,
            color: packet.color,
            trail,
          },
        },
      }
    }
    case "erase": {
      if (!canEdit) return state
      const removeIds = new Set()
      const targetPage = state.pages.find((p) => p.id === packet.pageId)
      if (!targetPage) return state
      for (const id of packet.ids) {
        const item =
          targetPage.items.find((candidate) => candidate?.id === id) ??
          (state.liveStrokes[id]?.pageId === packet.pageId
            ? state.liveStrokes[id]
            : null)
        if (!item) continue
        if (!isOwnerOrModerator(item, forcedAuthorId, senderCanModerate)) {
          continue
        }
        removeIds.add(id)
      }
      if (removeIds.size === 0) return state
      const pages = updatePage(state.pages, packet.pageId, (page) => ({
        ...page,
        items: page.items.filter((item) => !removeIds.has(item?.id)),
      }))
      const liveStrokes = Object.fromEntries(
        Object.entries(state.liveStrokes).filter(([id]) => !removeIds.has(id)),
      )
      return { ...state, pages, liveStrokes }
    }
    case "undo": {
      if (!canEdit) return state
      const pages = updatePage(state.pages, packet.pageId, (page) => {
        const existing = page.items.find((item) => item?.id === packet.id)
        if (!existing) return page
        if (!isOwnerOrModerator(existing, forcedAuthorId, false)) return page
        return {
          ...page,
          items: page.items.filter((item) => item?.id !== packet.id),
        }
      })
      return pages === state.pages ? state : { ...state, pages }
    }
    case "redo": {
      if (!canEdit) return state
      if (!isOwnerOrModerator(packet.item, forcedAuthorId, false)) return state
      const pages = updatePage(state.pages, packet.pageId, (page) => {
        if (page.items.some((item) => item?.id === packet.item.id)) return page
        if (packet.item.kind === "sticky") {
          const stickyCount = page.items.filter((i) => i?.kind === "sticky").length
          if (stickyCount >= MAX_STICKIES_PER_PAGE) return page
        }
        const item = stampAuthor(
          { ...packet.item, createdAt: now },
          forcedAuthorId,
          forcedAuthorName,
        )
        return { ...page, items: appendPageItem(page.items, item) }
      })
      return pages === state.pages ? state : { ...state, pages }
    }
    case "clear": {
      if (!canEdit) return state
      if (
        packet.scope === "mine" &&
        forcedAuthorId != null &&
        packet.authorId != null &&
        String(packet.authorId) !== String(forcedAuthorId)
      ) {
        return state
      }
      const authorId = forcedAuthorId ?? packet.authorId ?? null
      if (
        !canApplyJamboardClearScope({
          scope: packet.scope,
          canModerate: senderCanModerate,
          isPeerCollaborativeRoom,
        })
      ) {
        return state
      }
      const pages = updatePage(state.pages, packet.pageId, (page) => ({
        ...page,
        items: clearItemsByScope(page.items, {
          scope: packet.scope,
          authorId,
          senderModerates: senderCanModerate,
          isPeerCollaborativeRoom,
        }),
      }))
      const liveStrokes = {}
      for (const [id, stroke] of Object.entries(state.liveStrokes ?? {})) {
        if (stroke?.pageId !== packet.pageId) {
          liveStrokes[id] = stroke
          continue
        }
        if (packet.scope === "all") continue
        const isMine =
          authorId != null && String(stroke?.authorId) === String(authorId)
        if (packet.scope === "mine" ? !isMine : isMine) {
          liveStrokes[id] = stroke
        }
      }
      return { ...state, pages, liveStrokes }
    }
    default:
      return state
  }
}

export const applyJamboardSnapshotToState = (state, snapshot) => {
  if (!snapshot?.meta) return state
  const { meta, ops } = snapshot
  const itemsByPage = new Map()
  for (const pageMeta of meta.pagesMeta) {
    itemsByPage.set(pageMeta.id, [])
  }
  for (const op of ops ?? []) {
    const list = itemsByPage.get(op.pageId)
    if (!list) continue
    const existingIndex = list.findIndex((i) => i.id === op.item.id)
    if (existingIndex === -1) {
      list.push({ ...op.item, createdAt: 0 })
    }
  }
  const existingById = new Map(
    (state?.pages ?? []).map((page) => [page.id, page]),
  )
  const pages = meta.pagesMeta.map((pageMeta) => {
    const items = itemsByPage.get(pageMeta.id) ?? []
    const existingPage = existingById.get(pageMeta.id)
    const backgroundImage =
      pageMeta.background === "image"
        ? existingPage?.backgroundImage ?? null
        : null
    return {
      id: pageMeta.id,
      background: pageMeta.background,
      backgroundImage,
      items:
        items.length > MAX_ITEMS_PER_PAGE
          ? items.slice(items.length - MAX_ITEMS_PER_PAGE)
          : items,
    }
  })
  return {
    ...state,
    isOpen: meta.isOpen,
    boardLocked: meta.boardLocked,
    activePageId: meta.activePageId,
    openedById: meta.openedById ?? state.openedById,
    openedByName: meta.openedByName ?? state.openedByName,
    pages: pages.length > 0 ? pages : createInitialJamboardState().pages,
    liveStrokes: meta.isOpen ? state.liveStrokes : {},
    draftShape: null,
  }
}

let snapshotSeq = 0
export const createJamboardSnapshotId = () => {
  snapshotSeq += 1
  return `jb-snap-${Date.now().toString(36)}-${snapshotSeq.toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`
}

const measureChunkBytes = (chunk, totalChunks) =>
  encoder.encode(JSON.stringify({ ...chunk, totalChunks })).byteLength

/**
 * Pack the entire Jamboard state (page metadata + all items) into `sync-snap`
 * chunks whose UTF-8 encoded size never exceeds `MAX_SYNC_PACKET_BYTES` (12 KB).
 */
export const buildJamboardSnapshotChunks = ({
  state,
  snapId = createJamboardSnapshotId(),
} = {}) => {
  if (!state || !Array.isArray(state.pages) || state.pages.length === 0) {
    return []
  }
  const pagesMeta = state.pages
    .slice(0, MAX_JAMBOARD_PAGES)
    .map((p) => ({
      id: p.id,
      background: JAMBOARD_BACKGROUND_SET.has(p.background)
        ? p.background
        : "blank",
    }))
  const activePageId = pagesMeta.some((p) => p.id === state.activePageId)
    ? state.activePageId
    : pagesMeta[0].id
  const meta = {
    isOpen: Boolean(state.isOpen),
    boardLocked: Boolean(state.boardLocked),
    activePageId,
    ...(isAuthorId(state.openedById) ? { openedById: state.openedById } : {}),
    ...(isAuthorName(state.openedByName)
      ? { openedByName: state.openedByName }
      : {}),
    pagesMeta,
  }

  const allOps = []
  for (const page of state.pages.slice(0, MAX_JAMBOARD_PAGES)) {
    for (const rawItem of page.items ?? []) {
      const item = validateJamboardItem(rawItem)
      if (item) allOps.push({ pageId: page.id, item })
    }
  }

  const header = {
    v: JAMBOARD_PROTOCOL_VERSION,
    t: "sync-snap",
    snapId,
    chunkIndex: 0,
    totalChunks: 1,
    meta,
  }

  if (allOps.length === 0) {
    return [{ ...header, opsChunk: [] }]
  }

  const groups = []
  let current = []
  for (const op of allOps) {
    const candidate = [...current, op]
    if (
      measureChunkBytes({ ...header, opsChunk: candidate }, 999) >
      MAX_SYNC_PACKET_BYTES
    ) {
      if (current.length > 0) {
        groups.push(current)
        current = [op]
        if (
          measureChunkBytes({ ...header, opsChunk: current }, 999) >
          MAX_SYNC_PACKET_BYTES
        ) {
          current = []
        }
      }
    } else {
      current = candidate
    }
  }
  if (current.length > 0) groups.push(current)
  if (groups.length === 0) return [{ ...header, opsChunk: [] }]

  return groups.map((opsChunk, chunkIndex) => ({
    ...header,
    chunkIndex,
    totalChunks: groups.length,
    opsChunk,
  }))
}

export const createJamboardSyncBuffers = () => ({})

const MAX_BUFFERED_SNAPSHOTS = 4

export const reassembleJamboardSyncChunk = (buffers, rawPacket) => {
  const result = {
    buffers: buffers ?? createJamboardSyncBuffers(),
    complete: false,
    meta: null,
    ops: null,
    snapId: null,
  }
  const packet = validateJamboardPacket(rawPacket)
  if (!packet || packet.t !== "sync-snap") return result

  result.snapId = packet.snapId
  const existing = result.buffers[packet.snapId]
  if (existing && existing.totalChunks !== packet.totalChunks) {
    return result
  }

  let nextBuffers = result.buffers
  let entry = existing
  if (!entry) {
    nextBuffers = { ...result.buffers }
    const keys = Object.keys(nextBuffers)
    if (keys.length >= MAX_BUFFERED_SNAPSHOTS) {
      delete nextBuffers[keys[0]]
    }
    entry = {
      totalChunks: packet.totalChunks,
      chunks: new Array(packet.totalChunks).fill(null),
      meta: packet.meta,
    }
    nextBuffers[packet.snapId] = entry
  }

  if (!entry.chunks[packet.chunkIndex]) {
    entry.chunks[packet.chunkIndex] = packet.opsChunk
    entry.meta = packet.meta
  }

  if (!entry.chunks.every(Boolean)) {
    return { ...result, buffers: nextBuffers }
  }

  const { [packet.snapId]: _done, ...remaining } = nextBuffers
  return {
    buffers: remaining,
    complete: true,
    meta: entry.meta,
    ops: entry.chunks.flat(),
    snapId: packet.snapId,
  }
}

export const applyPageBackgroundImageToState = (
  state,
  { pageId, dataUrl } = {},
) => {
  if (!state || !isPageId(pageId) || !isSafeJamboardImageDataUrl(dataUrl)) {
    return state
  }
  const pages = updatePage(state.pages, pageId, (page) => ({
    ...page,
    background: "image",
    backgroundImage: dataUrl,
  }))
  return pages === state.pages ? state : { ...state, pages }
}

export const buildPageImageChunks = ({ pageId, imageId, dataUrl } = {}) => {
  if (
    !isPageId(pageId) ||
    !isItemId(imageId) ||
    !isSafeJamboardImageDataUrl(dataUrl)
  ) {
    return []
  }
  const chunks = []
  for (let i = 0; i < dataUrl.length; i += BG_IMAGE_CHUNK_CHARS) {
    chunks.push(dataUrl.slice(i, i + BG_IMAGE_CHUNK_CHARS))
  }
  if (chunks.length === 0 || chunks.length > MAX_BG_IMAGE_CHUNKS) return []

  return chunks.map((dataChunk, chunkIndex) => ({
    v: JAMBOARD_PROTOCOL_VERSION,
    t: "page-bg-img-chunk",
    pageId,
    imageId,
    chunkIndex,
    totalChunks: chunks.length,
    dataChunk,
  }))
}

export const createPageImageSyncBuffers = () => ({})

const MAX_BUFFERED_PAGE_IMAGES = 4

export const reassemblePageImageChunk = (buffers, rawPacket) => {
  const result = {
    buffers: buffers ?? createPageImageSyncBuffers(),
    complete: false,
    pageId: null,
    imageId: null,
    dataUrl: null,
  }
  const packet = validateJamboardPacket(rawPacket)
  if (!packet || packet.t !== "page-bg-img-chunk") return result

  result.pageId = packet.pageId
  result.imageId = packet.imageId

  const key = `${packet.pageId}::${packet.imageId}`
  const existing = result.buffers[key]
  if (existing && existing.totalChunks !== packet.totalChunks) {
    return result
  }

  let nextBuffers = result.buffers
  let entry = existing
  if (!entry) {
    nextBuffers = { ...result.buffers }
    const keys = Object.keys(nextBuffers)
    if (keys.length >= MAX_BUFFERED_PAGE_IMAGES) {
      delete nextBuffers[keys[0]]
    }
    entry = {
      pageId: packet.pageId,
      totalChunks: packet.totalChunks,
      chunks: new Array(packet.totalChunks).fill(null),
    }
    nextBuffers[key] = entry
  }

  if (!entry.chunks[packet.chunkIndex]) {
    entry.chunks[packet.chunkIndex] = packet.dataChunk
  }

  if (!entry.chunks.every((chunk) => typeof chunk === "string")) {
    return { ...result, buffers: nextBuffers }
  }

  const { [key]: _done, ...remaining } = nextBuffers
  const dataUrl = entry.chunks.join("")
  if (!isSafeJamboardImageDataUrl(dataUrl)) {
    return { ...result, buffers: remaining }
  }
  return {
    buffers: remaining,
    complete: true,
    pageId: entry.pageId,
    imageId: packet.imageId,
    dataUrl,
  }
}

/**
 * Round and simplify a committed stroke to stay within `MAX_STROKE_POINTS`.
 */
export const prepareJamboardStrokePoints = (
  points,
  { tolerance = 0.0015, maxPoints = MAX_STROKE_POINTS } = {},
) => {
  const cleaned = []
  for (const point of points ?? []) {
    if (!isNormalizedPoint(point)) continue
    const rounded = roundPoint(point)
    const previous = cleaned[cleaned.length - 1]
    if (previous && previous[0] === rounded[0] && previous[1] === rounded[1]) {
      continue
    }
    cleaned.push(rounded)
  }

  if (cleaned.length <= 2) return cleaned

  let currentTolerance = tolerance
  let simplified = simplifyPoints(cleaned, currentTolerance)
  while (simplified.length > maxPoints && currentTolerance < 0.25) {
    currentTolerance = Math.max(currentTolerance * 1.8, 0.003)
    simplified = simplifyPoints(cleaned, currentTolerance)
  }

  if (simplified.length <= maxPoints) return simplified

  const sampled = []
  for (let i = 0; i < maxPoints; i += 1) {
    const index = Math.round((i * (simplified.length - 1)) / (maxPoints - 1))
    sampled.push(simplified[index])
  }
  return sampled
}
