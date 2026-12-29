import React, { useEffect, useMemo, useRef, useState } from "react"
import { MonitorUp } from "lucide-react"

import {
  TEXT_REFERENCE_HEIGHT,
  clientPointToNormalized,
  computeContainedMediaRect,
} from "@/features/video-call/utils/annotationGeometry"
import {
  AUTHOR_PILL_MS,
  LASER_TTL_MS,
} from "@/features/video-call/utils/annotationRenderer"
import {
  ANNOTATION_TEXT_FONT_SIZE,
  resolveAnnotationTextKey,
  shouldCommitAnnotationText,
} from "@/features/video-call/utils/annotationText"
import {
  SHAPE_TOOLS,
  STROKE_TOOLS,
} from "@/features/video-call/utils/jamboardProtocol"
import {
  JAMBOARD_VIRTUAL_HEIGHT,
  JAMBOARD_VIRTUAL_WIDTH,
  renderJamboardFrame,
} from "@/features/video-call/utils/jamboardRenderer"
import JamboardStickyLayer from "./JamboardStickyLayer"

const EMPTY_RECT = { x: 0, y: 0, width: 0, height: 0 }

const sameRect = (a, b) =>
  a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height

const cursorForTool = (tool) => {
  if (tool === "text") return "cursor-text"
  if (tool === "eraser") return "cursor-cell"
  if (tool === "mouse") return "cursor-default"
  return "cursor-crosshair"
}

const JamboardCanvas = ({
  background = "blank",
  backgroundImage = null,
  screenShareTrackRef = null,
  presenterDisplayName = "",
  canShareScreen = false,
  onStartScreenShare,
  copy = {},
  items = [],
  liveStrokes = [],
  draftShape = null,
  lasers = [],
  canEdit = true,
  canModerate = false,
  authorId = null,
  tool = "pen",
  color = "#1e293b",
  width = 4,
  onStrokeStart,
  onStrokePoint,
  onStrokeEnd,
  onShapeStart,
  onShapePoint,
  onShapeEnd,
  onTextCommit,
  onLaserMove,
  onErase,
  onToolChange,
  onMoveSticky,
  onEditSticky,
  onDeleteSticky,
}) => {
  const containerRef = useRef(null)
  const canvasRef = useRef(null)
  const screenVideoRef = useRef(null)
  const drawingModeRef = useRef(null)
  const textEditorRef = useRef(null)
  const cancelledTextRef = useRef(false)
  const [rect, setRect] = useState(EMPTY_RECT)
  const [textEditor, setTextEditor] = useState(null)
  const [imageTick, setImageTick] = useState(0)
  const [videoDims, setVideoDims] = useState({ w: 0, h: 0 })

  const dpr =
    typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 3) : 1

  const isScreenMode = background === "screen"
  const screenTrack =
    isScreenMode && !screenShareTrackRef?.isMockScreen
      ? screenShareTrackRef?.publication?.track ?? null
      : null
  const hasLiveScreen = Boolean(isScreenMode && screenShareTrackRef)

  const drawItems = useMemo(
    () => (items ?? []).filter((item) => item?.kind !== "sticky"),
    [items],
  )
  const stickyItems = useMemo(
    () => (items ?? []).filter((item) => item?.kind === "sticky"),
    [items],
  )

  useEffect(() => {
    const el = screenVideoRef.current
    if (!el || !screenTrack) return undefined

    const handleDims = () => {
      if (el.videoWidth > 0 && el.videoHeight > 0) {
        setVideoDims((prev) =>
          prev.w === el.videoWidth && prev.h === el.videoHeight
            ? prev
            : { w: el.videoWidth, h: el.videoHeight },
        )
      }
    }

    screenTrack.attach?.(el)
    el.addEventListener("loadedmetadata", handleDims)
    el.addEventListener("resize", handleDims)
    return () => {
      el.removeEventListener("loadedmetadata", handleDims)
      el.removeEventListener("resize", handleDims)
      screenTrack.detach?.(el)
    }
  }, [screenTrack])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return undefined

    const update = () => {
      const w = container.clientWidth
      const h = container.clientHeight
      if (w <= 0 || h <= 0) {
        setRect((prev) => (sameRect(prev, EMPTY_RECT) ? prev : EMPTY_RECT))
        return
      }
      const videoEl = screenVideoRef.current
      const mediaW =
        isScreenMode && videoEl?.videoWidth > 0
          ? videoEl.videoWidth
          : isScreenMode && videoDims.w > 0
            ? videoDims.w
            : JAMBOARD_VIRTUAL_WIDTH
      const mediaH =
        isScreenMode && videoEl?.videoHeight > 0
          ? videoEl.videoHeight
          : isScreenMode && videoDims.h > 0
            ? videoDims.h
            : JAMBOARD_VIRTUAL_HEIGHT
      const next = computeContainedMediaRect(w, h, mediaW, mediaH)
      setRect((prev) => (sameRect(prev, next) ? prev : next))
    }

    update()
    let observer = null
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(update)
      observer.observe(container)
    }
    window.addEventListener("resize", update)
    return () => {
      observer?.disconnect()
      window.removeEventListener("resize", update)
    }
  }, [isScreenMode, videoDims.w, videoDims.h])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || rect.width <= 0 || rect.height <= 0) return undefined
    const ctx = canvas.getContext("2d")
    if (!ctx) return undefined

    let frame = 0
    let cancelled = false
    const live = draftShape ? [...liveStrokes, draftShape] : liveStrokes

    const draw = () => {
      if (cancelled) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const now = Date.now()
      renderJamboardFrame(ctx, {
        background,
        backgroundImage,
        transparentScreen: hasLiveScreen,
        onImageLoad: () => setImageTick((n) => n + 1),
        items: drawItems,
        liveStrokes: live,
        lasers,
        width: rect.width,
        height: rect.height,
        now,
        showAuthorPills: true,
        includeStickies: false,
      })

      const latestPill = [...drawItems, ...live].reduce(
        (max, item) => Math.max(max, item?.createdAt ?? 0),
        0,
      )
      const latestLaser = lasers.reduce((max, laser) => {
        const trail = Array.isArray(laser?.trail) ? laser.trail : []
        const last = trail[trail.length - 1]
        return Math.max(max, last?.ts ?? 0)
      }, 0)

      const pillActive = latestPill > 0 && now - latestPill < AUTHOR_PILL_MS
      const laserActive = latestLaser > 0 && now - latestLaser <= LASER_TTL_MS
      if (
        (pillActive || laserActive) &&
        typeof requestAnimationFrame === "function"
      ) {
        frame = requestAnimationFrame(draw)
      }
    }

    draw()
    return () => {
      cancelled = true
      if (frame && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(frame)
      }
    }
  }, [
    background,
    backgroundImage,
    hasLiveScreen,
    imageTick,
    drawItems,
    liveStrokes,
    draftShape,
    lasers,
    rect.width,
    rect.height,
    dpr,
  ])

  const interactive = canEdit && tool !== "mouse" && tool !== "sticky"

  const pointFromEvent = (event) => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const bounds = canvas.getBoundingClientRect()
    return clientPointToNormalized(event.clientX, event.clientY, bounds)
  }

  const releaseCapture = (event) => {
    try {
      event.currentTarget.releasePointerCapture?.(event.pointerId)
    } catch {
      // ignore
    }
  }

  const finishDrawing = () => {
    const mode = drawingModeRef.current
    if (!mode) return
    drawingModeRef.current = null
    if (STROKE_TOOLS.has(mode)) onStrokeEnd?.()
    else if (SHAPE_TOOLS.has(mode)) onShapeEnd?.()
  }

  const closeTextEditor = (commit) => {
    const editor = textEditorRef.current
    if (!editor) return
    textEditorRef.current = null
    setTextEditor(null)
    if (commit && shouldCommitAnnotationText(editor.value)) {
      onTextCommit?.({
        x: editor.x,
        y: editor.y,
        text: editor.value,
        color,
        fontSize: ANNOTATION_TEXT_FONT_SIZE,
      })
    }
  }

  const openTextEditor = (point) => {
    if (textEditorRef.current) {
      closeTextEditor(true)
      return
    }
    const editor = { x: point.x, y: point.y, value: "" }
    textEditorRef.current = editor
    setTextEditor(editor)
  }

  const handlePointerDown = (event) => {
    if (!interactive || drawingModeRef.current) return
    const point = pointFromEvent(event)
    if (!point) return

    event.preventDefault()
    event.stopPropagation()

    if (tool === "text") {
      openTextEditor(point)
      return
    }

    if (tool === "eraser") {
      onErase?.(point)
      drawingModeRef.current = tool
      try {
        event.currentTarget.setPointerCapture?.(event.pointerId)
      } catch {
        // ignore
      }
      return
    }

    if (tool === "laser") {
      onLaserMove?.(point, color)
      return
    }

    if (!STROKE_TOOLS.has(tool) && !SHAPE_TOOLS.has(tool)) return

    drawingModeRef.current = tool
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId)
    } catch {
      // ignore
    }

    if (SHAPE_TOOLS.has(tool)) {
      onShapeStart?.({ tool, color, width, pt: [point.x, point.y] })
    } else {
      onStrokeStart?.({ tool, color, width, pt: [point.x, point.y] })
    }
  }

  const handlePointerMove = (event) => {
    if (!interactive) return
    if (tool === "laser") {
      event.stopPropagation()
      const point = pointFromEvent(event)
      if (point) onLaserMove?.(point, color)
      return
    }

    const mode = drawingModeRef.current
    if (!mode) return
    event.stopPropagation()

    const native = event.nativeEvent ?? event
    const coalesced =
      typeof native.getCoalescedEvents === "function"
        ? native.getCoalescedEvents()
        : []
    const samples = coalesced.length > 0 ? coalesced : [native]
    for (const sample of samples) {
      const point = pointFromEvent(sample)
      if (!point) continue
      if (mode === "eraser") {
        onErase?.(point)
      } else if (SHAPE_TOOLS.has(mode)) {
        onShapePoint?.([point.x, point.y])
      } else {
        onStrokePoint?.([point.x, point.y])
      }
    }
  }

  const handlePointerEnd = (event) => {
    if (!drawingModeRef.current) return
    event.stopPropagation()
    finishDrawing()
    releaseCapture(event)
  }

  const handleTextKeyDown = (event) => {
    const action = resolveAnnotationTextKey(event)
    if (!action) return
    event.stopPropagation()
    if (action === "cancel") {
      event.preventDefault()
      cancelledTextRef.current = true
      closeTextEditor(false)
      cancelledTextRef.current = false
      onToolChange?.("mouse")
      return
    }
    event.preventDefault()
    closeTextEditor(true)
  }

  const textFontSize = Math.max(
    10,
    ANNOTATION_TEXT_FONT_SIZE * (rect.height / TEXT_REFERENCE_HEIGHT),
  )

  return (
    <div
      ref={containerRef}
      className="relative flex h-full w-full min-h-0 flex-1 items-center justify-center overflow-hidden bg-slate-200/80 dark:bg-[#101010]"
    >
      {rect.width > 0 && rect.height > 0 && (
        <>
          {isScreenMode && hasLiveScreen && !screenShareTrackRef?.isMockScreen && (
            <video
              ref={screenVideoRef}
              autoPlay
              playsInline
              muted
              disablePictureInPicture
              className="absolute z-0 rounded-lg bg-neutral-950 object-contain shadow-lg ring-1 ring-black/15 dark:ring-white/10"
              style={{
                left: `${rect.x}px`,
                top: `${rect.y}px`,
                width: `${rect.width}px`,
                height: `${rect.height}px`,
              }}
            />
          )}

          {isScreenMode && !hasLiveScreen && (
            <div
              className="absolute z-0 flex flex-col items-center justify-center gap-2 rounded-lg border border-white/10 bg-neutral-900 p-6 text-center text-white shadow-lg"
              style={{
                left: `${rect.x}px`,
                top: `${rect.y}px`,
                width: `${rect.width}px`,
                height: `${rect.height}px`,
              }}
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-neutral-300">
                <MonitorUp size={24} />
              </div>
              <p className="text-sm font-semibold">
                {copy.noScreenShareTitle || "No screen share is active"}
              </p>
              <p className="max-w-xs text-xs text-neutral-400">
                {copy.noScreenShareHint ||
                  "Share your screen to draw and place sticky notes live on top of it."}
              </p>
              {canShareScreen && onStartScreenShare && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onStartScreenShare()
                  }}
                  className="pointer-events-auto relative z-20 mt-1 inline-flex items-center gap-1.5 rounded-lg bg-cath-red-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-cath-red-800 dark:bg-red-600 dark:hover:bg-red-500"
                >
                  <MonitorUp size={14} />
                  <span>{copy.startScreenShareBtn || "Share screen"}</span>
                </button>
              )}
            </div>
          )}

          {isScreenMode && hasLiveScreen && (
            <div
              className="pointer-events-none absolute z-20 flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm"
              style={{
                left: `${rect.x + 10}px`,
                top: `${rect.y + 10}px`,
              }}
            >
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse motion-reduce:animate-none" />
              <span>
                {(
                  copy.liveScreenBadge || "Live screen · {{presenter}}"
                ).replaceAll(
                  "{{presenter}}",
                  presenterDisplayName || "Presenter",
                )}
              </span>
            </div>
          )}

          <canvas
            ref={canvasRef}
            width={Math.max(1, Math.round(rect.width * dpr))}
            height={Math.max(1, Math.round(rect.height * dpr))}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onLostPointerCapture={finishDrawing}
            onClick={(event) => event.stopPropagation()}
            aria-label="Jamboard canvas"
            className={`absolute z-10 rounded-lg ${
              hasLiveScreen ? "" : "shadow-lg ring-1 ring-black/10 dark:ring-white/10"
            } ${
              interactive
                ? `touch-none ${cursorForTool(tool)}`
                : isScreenMode && !hasLiveScreen
                  ? "pointer-events-none"
                  : "cursor-default"
            }`}
            style={{
              left: `${rect.x}px`,
              top: `${rect.y}px`,
              width: `${rect.width}px`,
              height: `${rect.height}px`,
            }}
          />

          <JamboardStickyLayer
            rect={rect}
            stickies={stickyItems}
            authorId={authorId}
            canModerate={canModerate}
            canEdit={canEdit}
            interactive={!interactive}
            onMoveSticky={onMoveSticky}
            onEditSticky={onEditSticky}
            onDeleteSticky={onDeleteSticky}
          />

          {textEditor && (
            <textarea
              autoFocus
              value={textEditor.value}
              rows={Math.max(1, textEditor.value.split("\n").length)}
              wrap="off"
              spellCheck={false}
              aria-label="Jamboard text"
              onChange={(event) => {
                const next = { ...textEditorRef.current, value: event.target.value }
                textEditorRef.current = next
                setTextEditor(next)
              }}
              onKeyDown={handleTextKeyDown}
              onBlur={() => {
                if (cancelledTextRef.current) return
                closeTextEditor(true)
              }}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => event.stopPropagation()}
              className="absolute z-30 resize-none overflow-auto rounded border border-dashed border-slate-500/70 px-1.5 py-0.5 font-semibold shadow-sm outline-none focus:border-slate-900 dark:border-white/70"
              style={{
                left: `${rect.x + textEditor.x * rect.width}px`,
                top: `${rect.y + textEditor.y * rect.height}px`,
                width: `${Math.max(160, rect.width * 0.32)}px`,
                color,
                caretColor: color,
                backgroundColor:
                  background === "chalkboard" || isScreenMode
                    ? "rgba(24, 24, 27, 0.85)"
                    : "rgba(255, 255, 255, 0.9)",
                fontSize: `${textFontSize}px`,
                lineHeight: 1.25,
              }}
            />
          )}
        </>
      )}
    </div>
  )
}

export default JamboardCanvas
