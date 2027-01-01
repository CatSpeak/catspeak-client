/**
 * Real-time DataChannel protocol, validation, scoring, chunked snapshot sync,
 * and framed CatSpeak PNG exporter for CatSketch (Đuổi Hình Bắt Chữ).
 */

import {
  clamp01,
  normalizedToCanvas,
  simplifyPoints,
} from "@/features/video-call/utils/annotationGeometry"
import { traceSmoothPath } from "@/features/video-call/utils/annotationRenderer"

export const DRAW_GUESS_TOPIC = "draw-guess"
export const DRAW_GUESS_VERSION = 1

export const DRAW_DURATION_PRESETS = [30, 45, 60, 90, 120, 180]
export const MIN_DRAW_DURATION_SEC = 20
export const MAX_DRAW_DURATION_SEC = 300
/** Secret word entry has no countdown. */
export const ROLE_REVEAL_SEC = 30 // Drawer keyword reading time before the draw timer starts
export const MAX_ROUNDS = 10
export const MIN_ROUNDS = 1

export const MAX_CANVAS_ITEMS = 300
export const MAX_STROKE_POINTS = 600
export const MAX_POINT_BATCH = 500
export const MAX_LIVE_STROKES = 16
export const MAX_SYNC_PACKET_BYTES = 12 * 1024
export const MAX_SYNC_CHUNKS = 64

export const DRAW_GUESS_VIRTUAL_WIDTH = 1280
export const DRAW_GUESS_VIRTUAL_HEIGHT = 720

export const DRAW_GUESS_COLORS = [
  "#1e293b",
  "#ef4444",
  "#f97316",
  "#facc15",
  "#22c55e",
  "#10b981",
  "#06b6d4",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#92400e",
  "#ffffff",
]

export const DRAW_GUESS_WIDTHS = [3, 6, 12, 22]

export const DRAW_GUESS_BG_COLORS = [
  "#ffffff",
  "#fef9c3",
  "#e0f2fe",
  "#fce7f3",
  "#dcfce7",
  "#18181b",
]

const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/
const STROKE_TOOLS = new Set(["pen", "brush", "eraser"])
const SHAPE_TOOLS = new Set(["line", "rect", "ellipse"])

export const DRAW_GUESS_PACKET_TYPES = new Set([
  "session-open",
  "session-close",
  "config-sync",
  "round-word-pick",
  "secret-word-commit",
  "secret-word-grant",
  "word-choices",
  "word-pick",
  "round-drawing-start",
  "hint-update",
  "guess-submit",
  "guess-ack",
  "player-guessed",
  "public-guess",
  "round-end",
  "game-over",
  "canvas-bg",
  "stroke-start",
  "stroke-point",
  "stroke-end",
  "shape-commit",
  "erase",
  "undo",
  "redo",
  "clear",
  "sync-req",
  "sync-snap",
])

const encoder = new TextEncoder()
const decoder = new TextDecoder()

const isFiniteNum = (v) => typeof v === "number" && Number.isFinite(v)
const isColor = (v) => typeof v === "string" && COLOR_PATTERN.test(v)
const isId = (v) => typeof v === "string" && v.length > 0 && v.length <= 128
const isNorm = (v) => isFiniteNum(v) && v >= 0 && v <= 1
const isPt = (p) => Array.isArray(p) && p.length === 2 && isNorm(p[0]) && isNorm(p[1])
const round4 = (v) => Number(clamp01(v).toFixed(4))
const roundPt = (p) => [round4(p[0]), round4(p[1])]

export const clampDrawDuration = (sec) => {
  const num = Math.round(Number(sec))
  if (!Number.isFinite(num)) return 60
  return Math.min(MAX_DRAW_DURATION_SEC, Math.max(MIN_DRAW_DURATION_SEC, num))
}

export const clampTotalRounds = (rounds) => {
  const num = Math.round(Number(rounds))
  if (!Number.isFinite(num)) return 3
  return Math.min(MAX_ROUNDS, Math.max(MIN_ROUNDS, num))
}

/**
 * Simple scoring:
 * - First-correct mode: the single winner earns 1 point.
 * - All-guess mode: the 1st solver earns `guesserCount` points (players minus the
 *   question setter), each later solver earns 1 point less (min 1). Non-solvers earn 0.
 */
export const calculateGuessPoints = ({
  endOnFirstCorrect = true,
  guesserCount = 1,
  rank = 1,
} = {}) => {
  if (endOnFirstCorrect) return 1
  const total = Math.max(1, Math.floor(Number(guesserCount)) || 1)
  const place = Math.max(1, Math.floor(Number(rank)) || 1)
  return Math.max(1, total - (place - 1))
}

export const validateCanvasItem = (item) => {
  if (!item || typeof item !== "object" || !isId(item.id)) return null
  if (item.kind === "stroke") {
    if (!STROKE_TOOLS.has(item.tool) || !isColor(item.color)) return null
    if (!isFiniteNum(item.width) || item.width <= 0 || item.width > 64) return null
    if (
      !Array.isArray(item.pts) ||
      item.pts.length === 0 ||
      item.pts.length > MAX_STROKE_POINTS ||
      !item.pts.every(isPt)
    ) {
      return null
    }
    return {
      id: item.id,
      kind: "stroke",
      tool: item.tool,
      color: item.color,
      width: item.width,
      pts: item.pts.map(roundPt),
    }
  }
  if (item.kind === "shape") {
    if (!SHAPE_TOOLS.has(item.tool) || !isColor(item.color)) return null
    if (!isFiniteNum(item.width) || item.width <= 0 || item.width > 64) return null
    if (!isNorm(item.x1) || !isNorm(item.y1) || !isNorm(item.x2) || !isNorm(item.y2)) {
      return null
    }
    return {
      id: item.id,
      kind: "shape",
      tool: item.tool,
      color: item.color,
      width: item.width,
      x1: round4(item.x1),
      y1: round4(item.y1),
      x2: round4(item.x2),
      y2: round4(item.y2),
    }
  }
  return null
}

export const validateDrawGuessPacket = (raw) => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null
  if (raw.v !== DRAW_GUESS_VERSION) return null
  if (!DRAW_GUESS_PACKET_TYPES.has(raw.t)) return null
  return raw
}

export const encodeDrawGuessPacket = (packet) => {
  const valid = validateDrawGuessPacket(packet)
  if (!valid) throw new Error("Invalid draw-guess packet")
  return encoder.encode(JSON.stringify(valid))
}

export const decodeDrawGuessPacket = (payload) => {
  try {
    let raw = payload
    if (payload == null) return null
    if (typeof payload === "string") raw = JSON.parse(payload)
    else if (payload instanceof Uint8Array) raw = JSON.parse(decoder.decode(payload))
    else if (payload instanceof ArrayBuffer) {
      raw = JSON.parse(decoder.decode(new Uint8Array(payload)))
    } else if (ArrayBuffer.isView(payload)) {
      raw = JSON.parse(
        decoder.decode(
          new Uint8Array(payload.buffer, payload.byteOffset, payload.byteLength),
        ),
      )
    }
    return validateDrawGuessPacket(raw)
  } catch {
    return null
  }
}

export const prepareDrawGuessStrokePoints = (
  points,
  { tolerance = 0.0015, maxPoints = MAX_STROKE_POINTS } = {},
) => {
  const cleaned = []
  for (const pt of points ?? []) {
    if (!isPt(pt)) continue
    const rounded = roundPt(pt)
    const prev = cleaned[cleaned.length - 1]
    if (prev && prev[0] === rounded[0] && prev[1] === rounded[1]) continue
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

let snapCounter = 0
export const buildDrawGuessSyncChunks = ({ meta, items = [] }) => {
  snapCounter += 1
  const snapId = `dg-snap-${Date.now().toString(36)}-${snapCounter}`
  const validItems = (items ?? []).map(validateCanvasItem).filter(Boolean)
  const header = {
    v: DRAW_GUESS_VERSION,
    t: "sync-snap",
    snapId,
    chunkIndex: 0,
    totalChunks: 1,
    meta,
  }
  if (validItems.length === 0) return [{ ...header, itemsChunk: [] }]

  const groups = []
  let current = []
  for (const item of validItems) {
    const candidate = [...current, item]
    const size = encoder.encode(
      JSON.stringify({ ...header, totalChunks: 99, itemsChunk: candidate }),
    ).byteLength
    if (size > MAX_SYNC_PACKET_BYTES && current.length > 0) {
      groups.push(current)
      current = [item]
    } else {
      current = candidate
    }
  }
  if (current.length > 0) groups.push(current)

  return groups.slice(0, MAX_SYNC_CHUNKS).map((itemsChunk, chunkIndex) => ({
    ...header,
    chunkIndex,
    totalChunks: Math.min(groups.length, MAX_SYNC_CHUNKS),
    itemsChunk,
  }))
}

export const reassembleDrawGuessSyncChunk = (buffers, packet) => {
  const safeBuffers = buffers ?? {}
  if (!packet || packet.t !== "sync-snap" || !isId(packet.snapId)) {
    return { buffers: safeBuffers, complete: false }
  }
  if (
    !Number.isInteger(packet.chunkIndex) ||
    !Number.isInteger(packet.totalChunks) ||
    packet.totalChunks < 1 ||
    packet.totalChunks > MAX_SYNC_CHUNKS ||
    packet.chunkIndex < 0 ||
    packet.chunkIndex >= packet.totalChunks
  ) {
    return { buffers: safeBuffers, complete: false }
  }

  let nextBuffers = safeBuffers
  let entry = safeBuffers[packet.snapId]
  if (!entry) {
    nextBuffers = { ...safeBuffers }
    const keys = Object.keys(nextBuffers)
    if (keys.length >= 4) delete nextBuffers[keys[0]]
    entry = {
      totalChunks: packet.totalChunks,
      chunks: new Array(packet.totalChunks).fill(null),
      meta: packet.meta,
    }
    nextBuffers[packet.snapId] = entry
  }

  entry.chunks[packet.chunkIndex] = (packet.itemsChunk ?? [])
    .map(validateCanvasItem)
    .filter(Boolean)
  entry.meta = packet.meta

  if (!entry.chunks.every(Boolean)) {
    return { buffers: nextBuffers, complete: false }
  }

  const { [packet.snapId]: _done, ...remaining } = nextBuffers
  return {
    buffers: remaining,
    complete: true,
    meta: entry.meta,
    items: entry.chunks.flat().slice(-MAX_CANVAS_ITEMS),
  }
}

const drawShapeItem = (ctx, item, width, height) => {
  const start = normalizedToCanvas(item.x1, item.y1, width, height)
  const end = normalizedToCanvas(item.x2, item.y2, width, height)
  ctx.save()
  ctx.strokeStyle = item.color || "#1e293b"
  ctx.lineWidth = Math.max(1, (item.width || 4) * (width / 960))
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  ctx.beginPath()
  if (item.tool === "rect") {
    ctx.rect(
      Math.min(start.x, end.x),
      Math.min(start.y, end.y),
      Math.abs(end.x - start.x),
      Math.abs(end.y - start.y),
    )
  } else if (item.tool === "ellipse") {
    ctx.ellipse(
      (start.x + end.x) / 2,
      (start.y + end.y) / 2,
      Math.abs(end.x - start.x) / 2,
      Math.abs(end.y - start.y) / 2,
      0,
      0,
      Math.PI * 2,
    )
  } else {
    ctx.moveTo(start.x, start.y)
    ctx.lineTo(end.x, end.y)
  }
  ctx.stroke()
  ctx.restore()
}

export const renderDrawGuessCanvas = (
  ctx,
  { bgColor = "#ffffff", items = [], liveStrokes = [], draftShape = null, width = 0, height = 0 } = {},
) => {
  if (!ctx || width <= 0 || height <= 0) return
  ctx.save()
  ctx.fillStyle = isColor(bgColor) ? bgColor : "#ffffff"
  ctx.fillRect(0, 0, width, height)
  ctx.restore()

  const all = [...(items ?? []), ...(liveStrokes ?? []), ...(draftShape ? [draftShape] : [])]
  const scale = width / 960
  for (const item of all) {
    if (!item) continue
    if (item.kind === "stroke") {
      ctx.save()
      const strokeColor = item.tool === "eraser" ? bgColor : item.color || "#1e293b"
      ctx.strokeStyle = strokeColor
      ctx.fillStyle = strokeColor
      ctx.lineWidth = Math.max(
        1,
        (item.tool === "brush" ? (item.width || 6) * 1.9 : item.width || 4) * scale,
      )
      ctx.lineCap = "round"
      ctx.lineJoin = "round"
      const kind = traceSmoothPath(ctx, item.pts, width, height)
      if (kind === 1) ctx.fill()
      else if (kind === 2) ctx.stroke()
      ctx.restore()
    } else if (item.kind === "shape") {
      drawShapeItem(ctx, item, width, height)
    }
  }
}

export const exportDrawGuessArtworkPng = ({
  bgColor = "#ffffff",
  items = [],
  secretWord = "",
  drawerName = "",
  winnerName = "",
  roundNumber = 1,
} = {}) => {
  if (typeof document === "undefined") return false
  const headerHeight = 96
  const canvas = document.createElement("canvas")
  canvas.width = DRAW_GUESS_VIRTUAL_WIDTH
  canvas.height = DRAW_GUESS_VIRTUAL_HEIGHT + headerHeight
  const ctx = canvas.getContext("2d")
  if (!ctx) return false

  // Branded CatSpeak crimson banner header
  ctx.fillStyle = "#990011"
  ctx.fillRect(0, 0, canvas.width, headerHeight)
  ctx.fillStyle = "#ffffff"
  ctx.font = "800 32px ui-sans-serif, system-ui, sans-serif"
  ctx.textBaseline = "middle"
  ctx.fillText(
    `CatSketch · #${roundNumber}${secretWord ? `  —  ${secretWord}` : ""}`,
    36,
    headerHeight / 2 - 12,
  )
  ctx.fillStyle = "rgba(255,255,255,0.88)"
  ctx.font = "600 18px ui-sans-serif, system-ui, sans-serif"
  const metaParts = []
  if (drawerName) metaParts.push(`Artist: ${drawerName}`)
  if (winnerName) metaParts.push(`Winner: ${winnerName}`)
  ctx.fillText(metaParts.join("   •   ") || "CatSpeak", 36, headerHeight / 2 + 24)

  ctx.save()
  ctx.translate(0, headerHeight)
  renderDrawGuessCanvas(ctx, {
    bgColor,
    items,
    width: DRAW_GUESS_VIRTUAL_WIDTH,
    height: DRAW_GUESS_VIRTUAL_HEIGHT,
  })
  ctx.restore()

  const filename = `catspeak-catsketch-round-${roundNumber}.png`
  const trigger = (href) => {
    const a = document.createElement("a")
    a.href = href
    a.download = filename
    a.rel = "noopener"
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  if (typeof canvas.toBlob === "function") {
    canvas.toBlob((blob) => {
      if (!blob) return
      const url = URL.createObjectURL(blob)
      trigger(url)
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    }, "image/png")
    return true
  }
  trigger(canvas.toDataURL("image/png"))
  return true
}
