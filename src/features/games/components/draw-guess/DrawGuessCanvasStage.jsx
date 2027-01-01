import React, { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion as Motion } from "framer-motion"
import { Check, Clock, Eye, Paintbrush, Send, SkipForward } from "lucide-react"

import { useLanguage } from "@/shared/context/LanguageContext"
import {
  clientPointToNormalized,
  computeContainedMediaRect,
} from "@/features/video-call/utils/annotationGeometry"
import mascotDrawer from "@/features/tour-guide/assets/mascot/mascot_step4_actions.png"
import mascotSearch from "@/features/tour-guide/assets/mascot/mascot_step6_search.png"
import {
  DRAW_GUESS_COLORS,
  DRAW_GUESS_VIRTUAL_HEIGHT,
  DRAW_GUESS_VIRTUAL_WIDTH,
  DRAW_GUESS_WIDTHS,
  renderDrawGuessCanvas,
} from "../../utils/drawGuessProtocol"
import DrawGuessToolbar from "./DrawGuessToolbar"

const STROKE_TOOLS = new Set(["pen", "brush", "eraser"])
const SHAPE_TOOLS = new Set(["line", "rect", "ellipse"])

const DrawGuessCanvasStage = ({ game, isMain = true }) => {
  const { t } = useLanguage()
  const copy = t?.rooms?.game?.drawGuess ?? {}
  const {
    phase,
    isLocalDrawer,
    isLocalSetter,
    isLocalHost,
    isWaitingNextRound,
    hostPeeked,
    drawerName,
    wordMask,
    charCount,
    categoryHint,
    secretWord,
    hasGuessedCorrectly,
    myCorrectWord,
    myPointsEarned,
    canvasBg,
    canvasItems,
    liveStrokes,
    draftShape,
    timeLeftSec,
    closeMissTick,
    closeMissText,
    beginStroke,
    extendStroke,
    endStroke,
    beginShape,
    extendShape,
    endShape,
    setCanvasBackground,
    undo,
    redo,
    clearCanvas,
    submitChatGuess,
    toggleHostPeek,
    skipOrEndRound,
  } = game

  const containerRef = useRef(null)
  const canvasRef = useRef(null)
  const modeRef = useRef(null)
  const [rect, setRect] = useState({ x: 0, y: 0, width: 0, height: 0 })
  const [tool, setTool] = useState("pen")
  const [color, setColor] = useState(DRAW_GUESS_COLORS[0])
  const [width, setWidth] = useState(DRAW_GUESS_WIDTHS[1])
  const [guessInput, setGuessInput] = useState("")
  const [showCloseToast, setShowCloseToast] = useState(false)

  const dpr =
    typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1

  useEffect(() => {
    if (closeMissTick <= 0) return undefined
    const show = setTimeout(() => setShowCloseToast(true), 0)
    const hide = setTimeout(() => setShowCloseToast(false), 2600)
    return () => {
      clearTimeout(show)
      clearTimeout(hide)
    }
  }, [closeMissTick])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return undefined
    const update = () => {
      const w = el.clientWidth
      const h = el.clientHeight
      if (w <= 0 || h <= 0) return
      setRect(
        computeContainedMediaRect(
          w,
          h,
          DRAW_GUESS_VIRTUAL_WIDTH,
          DRAW_GUESS_VIRTUAL_HEIGHT,
        ),
      )
    }
    update()
    let observer = null
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(update)
      observer.observe(el)
    }
    window.addEventListener("resize", update)
    return () => {
      observer?.disconnect()
      window.removeEventListener("resize", update)
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || rect.width <= 0 || rect.height <= 0) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    renderDrawGuessCanvas(ctx, {
      bgColor: canvasBg,
      items: canvasItems,
      liveStrokes: Object.values(liveStrokes ?? {}),
      draftShape,
      width: rect.width,
      height: rect.height,
    })
  }, [canvasBg, canvasItems, liveStrokes, draftShape, rect.width, rect.height, dpr])

  const canDraw = isMain && isLocalDrawer && phase === "drawing"
  const isNonPlayingHost = isLocalHost && !game.config?.hostParticipates
  const canSeeSecret = isLocalDrawer || isLocalSetter || (isLocalHost && hostPeeked)
  const isGreenSolved = hasGuessedCorrectly && Boolean(myCorrectWord)

  const pointFromEvent = (event) => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const bounds = canvas.getBoundingClientRect()
    const pt = clientPointToNormalized(event.clientX, event.clientY, bounds)
    return pt ? [pt.x, pt.y] : null
  }

  const handlePointerDown = (event) => {
    if (!canDraw || modeRef.current) return
    const pt = pointFromEvent(event)
    if (!pt) return
    event.preventDefault()
    modeRef.current = tool
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId)
    } catch {
      // ignore
    }
    if (SHAPE_TOOLS.has(tool)) {
      beginShape({ tool, color, width, pt })
    } else if (STROKE_TOOLS.has(tool)) {
      beginStroke({ tool, color, width, pt })
    }
  }

  const handlePointerMove = (event) => {
    if (!modeRef.current) return
    const pt = pointFromEvent(event)
    if (!pt) return
    if (SHAPE_TOOLS.has(modeRef.current)) extendShape(pt)
    else extendStroke(pt)
  }

  const handlePointerEnd = () => {
    if (!modeRef.current) return
    const active = modeRef.current
    modeRef.current = null
    if (SHAPE_TOOLS.has(active)) endShape()
    else endStroke()
  }

  const handleQuickGuess = async (e) => {
    e.preventDefault()
    const text = guessInput.trim()
    if (!text) return
    setGuessInput("")
    await submitChatGuess(text)
  }

  return (
    <div className="relative flex flex-1 min-h-0 flex-col gap-2 overflow-hidden p-2">
      {/* Top Word & Role Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-white px-3 py-2 shadow-2xs dark:border-[#3F3F3F] dark:bg-[#1E1E1E]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 rounded-full bg-cath-red-700/10 px-2.5 py-1 text-xs font-bold text-cath-red-700 dark:bg-red-500/20 dark:text-red-300">
            <Paintbrush size={12} />
            <span className="max-w-[120px] truncate">{drawerName || "Drawer"}</span>
          </span>
          {categoryHint && (
            <span className="hidden rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 sm:inline">
              {categoryHint}
            </span>
          )}
        </div>

        {/* Keyword pill — turns emerald GREEN when local guesser answers correctly */}
        <div
          data-testid="draw-guess-word-pill"
          className={`flex items-center gap-2 rounded-xl px-4 py-1.5 font-black tracking-widest transition-all ${
            isGreenSolved
              ? "border-2 border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
              : canSeeSecret
                ? "border border-cath-red-300 bg-red-50 text-cath-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300"
                : "border border-border bg-slate-100 text-slate-900 dark:border-[#3F3F3F] dark:bg-[#272727] dark:text-white"
          }`}
        >
          {isGreenSolved ? (
            <>
              <Check size={16} strokeWidth={3} className="shrink-0" />
              <span className="tracking-normal">{myCorrectWord}</span>
              {myPointsEarned > 0 && (
                <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-extrabold text-white tracking-normal">
                  +{myPointsEarned}
                </span>
              )}
            </>
          ) : canSeeSecret ? (
            <span className="tracking-normal">{secretWord}</span>
          ) : (
            <span className="flex items-center gap-2 text-sm sm:text-base">
              <span>{wordMask || "_ _ _"}</span>
              {charCount > 0 && (
                <span className="text-[11px] font-semibold tracking-normal text-slate-500 dark:text-neutral-400">
                  ({charCount})
                </span>
              )}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {isLocalHost && !isLocalDrawer && !isLocalSetter && (
            <button
              type="button"
              onClick={toggleHostPeek}
              title={copy.peekSecretBtn || "Xem từ khóa"}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#2A2A2A] dark:text-neutral-300 cursor-pointer"
            >
              <Eye size={15} />
            </button>
          )}
          {isLocalHost && (
            <button
              type="button"
              onClick={skipOrEndRound}
              title={copy.endRoundEarlyBtn || "Kết thúc vòng"}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 hover:bg-red-50 hover:text-cath-red-700 dark:bg-[#2A2A2A] dark:text-neutral-300 cursor-pointer"
            >
              <SkipForward size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Canvas Container */}
      <div
        ref={containerRef}
        className="relative flex flex-1 min-h-0 items-center justify-center overflow-hidden rounded-2xl bg-slate-200/80 dark:bg-[#111111]"
      >
        {rect.width > 0 && rect.height > 0 && (
          <canvas
            ref={canvasRef}
            width={Math.max(1, Math.round(rect.width * dpr))}
            height={Math.max(1, Math.round(rect.height * dpr))}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onLostPointerCapture={handlePointerEnd}
            aria-label="CatSketch canvas"
            className={`rounded-xl shadow-lg ring-1 ring-black/10 ${
              canDraw ? "cursor-crosshair touch-none" : "cursor-default"
            }`}
            style={{ width: `${rect.width}px`, height: `${rect.height}px` }}
          />
        )}

        {/* Role Reveal / keyword reading splash (30s) */}
        <AnimatePresence>
          {phase === "role_reveal" && (
            <Motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-white/95 p-6 text-center backdrop-blur-sm dark:bg-[#1A1A1A]/95"
            >
              <img
                src={isLocalDrawer ? mascotDrawer : mascotSearch}
                alt="CatSpeak Mascot"
                className="h-32 w-32 object-contain drop-shadow-md"
              />
              <h3 className="text-2xl font-black text-cath-red-700 dark:text-red-400">
                {isLocalDrawer
                  ? copy.yourTurnToDraw || "Tới lượt bạn vẽ!"
                  : (copy.drawerIsDrawing || "{{name}} chuẩn bị vẽ!").replaceAll(
                      "{{name}}",
                      drawerName || "Drawer",
                    )}
              </h3>
              {canSeeSecret && secretWord && (
                <div className="rounded-2xl border-2 border-cath-red-500 bg-red-50 px-5 py-2 text-2xl font-black text-cath-red-700 dark:bg-red-950/50 dark:text-red-300">
                  {secretWord}
                </div>
              )}
              <p className="max-w-sm text-sm font-semibold text-slate-600 dark:text-neutral-300">
                {isLocalDrawer
                  ? copy.readingTimeDrawer ||
                    "Hãy đọc và suy nghĩ về từ khóa. Hết giờ này mới bắt đầu vẽ và tính giờ đoán."
                  : copy.readingTimeGuesser ||
                    "Họa sĩ đang đọc hiểu từ khóa. Đồng hồ đoán sẽ bắt đầu ngay sau đó."}
              </p>
              <div className="text-5xl font-black tabular-nums text-amber-500">
                {timeLeftSec}
              </div>
            </Motion.div>
          )}
        </AnimatePresence>

        {/* Close-miss mascot toast */}
        <AnimatePresence>
          {showCloseToast && (
            <Motion.div
              initial={{ opacity: 0, y: 16, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8 }}
              className="pointer-events-none absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-amber-400 bg-amber-50 px-4 py-1.5 text-xs font-bold text-amber-900 shadow-lg dark:bg-amber-950/90 dark:text-amber-200"
            >
              <img src={mascotSearch} alt="" className="h-7 w-7 object-contain" />
              <span>
                {(copy.closeGuessToast || '🔥 "{{guess}}" gần đúng rồi!').replaceAll(
                  "{{guess}}",
                  closeMissText,
                )}
              </span>
            </Motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Controls */}
      {canDraw ? (
        <DrawGuessToolbar
          tool={tool}
          color={color}
          width={width}
          bgColor={canvasBg}
          onToolChange={setTool}
          onColorChange={setColor}
          onWidthChange={setWidth}
          onBgColorChange={setCanvasBackground}
          onUndo={undo}
          onRedo={redo}
          onClear={clearCanvas}
        />
      ) : isGreenSolved ? (
        <div
          data-testid="draw-guess-solved-banner"
          className="flex items-center justify-center gap-2 rounded-2xl border-2 border-emerald-500 bg-emerald-500/15 px-4 py-3 text-sm font-black text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
        >
          <Check size={18} strokeWidth={3} />
          <span>
            {(copy.youGuessedCorrect || "Bạn đã đoán đúng: {{word}} (+{{points}} pts)")
              .replaceAll("{{word}}", myCorrectWord)
              .replaceAll("{{points}}", String(myPointsEarned))}
          </span>
        </div>
      ) : isWaitingNextRound ? (
        <div
          data-testid="draw-guess-waiting-next-round"
          className="flex items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <Clock size={15} className="shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            {copy.lateJoinBottomHint ||
              "Đang xem trực tiếp — Vui lòng đợi vòng tiếp theo bắt đầu để tham gia đoán từ."}
          </span>
        </div>
      ) : isMain && !isLocalDrawer && !isLocalSetter && !isNonPlayingHost && phase === "drawing" ? (
        <form onSubmit={handleQuickGuess} className="flex items-center gap-2">
          <input
            type="text"
            value={guessInput}
            onChange={(e) => setGuessInput(e.target.value)}
            placeholder={
              copy.quickGuessPlaceholder ||
              "Nhập đáp án của bạn vào đây (hoặc nhắn ở khung Chat)..."
            }
            className="flex-1 rounded-xl border border-border bg-white px-4 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-cath-red-600 dark:border-[#3F3F3F] dark:bg-[#242424] dark:text-white"
          />
          <button
            type="submit"
            disabled={!guessInput.trim()}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-cath-red-700 px-4 text-xs font-bold text-white transition-colors hover:bg-cath-red-800 disabled:opacity-45 cursor-pointer"
          >
            <Send size={14} />
            <span className="hidden sm:inline">{copy.sendGuessBtn || "Đoán"}</span>
          </button>
        </form>
      ) : null}
    </div>
  )
}

export default DrawGuessCanvasStage
