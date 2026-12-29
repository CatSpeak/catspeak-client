import React, { useEffect, useRef, useState } from "react"
import {
  ArrowUpRight,
  Circle,
  Eraser,
  Highlighter,
  Lock,
  Minus,
  MousePointer2,
  Pen,
  Redo2,
  Square,
  StickyNote,
  Trash2,
  Type,
  Undo2,
  Zap,
} from "lucide-react"

import { useLanguage } from "@/shared/context/LanguageContext"
import {
  JAMBOARD_COLORS,
  JAMBOARD_WIDTHS,
} from "@/features/video-call/utils/jamboardProtocol"

const baseBtn =
  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-700 dark:focus-visible:ring-red-400"
const idleBtn =
  "text-slate-600 hover:bg-slate-100 dark:text-neutral-300 dark:hover:bg-white/10"
const activeBtn =
  "bg-cath-red-700 text-white shadow-sm dark:bg-red-500 dark:text-white"
const disabledBtn = "cursor-not-allowed opacity-40"

const isTypingTarget = (target) =>
  Boolean(
    target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable),
  )

const ToolButton = ({ active, disabled, label, onClick, children }) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    aria-pressed={active}
    disabled={disabled}
    onClick={onClick}
    className={`${baseBtn} ${active ? activeBtn : idleBtn} ${
      disabled ? disabledBtn : ""
    }`}
  >
    {children}
  </button>
)

const JamboardToolbar = ({
  tool = "pen",
  color = JAMBOARD_COLORS[0],
  width = JAMBOARD_WIDTHS[1],
  canEdit = true,
  canModerate = false,
  isPeerCollaborativeRoom = false,
  boardLocked = false,
  onToolChange,
  onOpenStickyModal,
  onColorChange,
  onWidthChange,
  onUndo,
  onRedo,
  onClear,
}) => {
  const { t } = useLanguage()
  const copy = t?.rooms?.videoCall?.jamboard ?? {}
  const [clearMenuOpen, setClearMenuOpen] = useState(false)
  const clearMenuRef = useRef(null)

  const canClearOthersOrAll = canModerate || isPeerCollaborativeRoom

  useEffect(() => {
    if (!clearMenuOpen) return undefined
    const handlePointerDown = (event) => {
      if (clearMenuRef.current && !clearMenuRef.current.contains(event.target)) {
        setClearMenuOpen(false)
      }
    }
    document.addEventListener("pointerdown", handlePointerDown)
    return () => document.removeEventListener("pointerdown", handlePointerDown)
  }, [clearMenuOpen])

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (!canEdit || isTypingTarget(event.target)) return
      if (event.key === "Escape") {
        setClearMenuOpen(false)
        onToolChange?.("mouse")
        return
      }
      const modifier = event.ctrlKey || event.metaKey
      if (!modifier) return
      const key = event.key.toLowerCase()
      if (key === "z") {
        event.preventDefault()
        if (event.shiftKey) onRedo?.()
        else onUndo?.()
      } else if (key === "y") {
        event.preventDefault()
        onRedo?.()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [canEdit, onRedo, onToolChange, onUndo])

  if (!canEdit) {
    return (
      <div
        role="status"
        className="pointer-events-none absolute bottom-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-amber-300/60 bg-amber-100/95 px-3.5 py-1.5 text-xs font-semibold text-amber-800 shadow-lg backdrop-blur-sm dark:border-amber-500/40 dark:bg-amber-950/90 dark:text-amber-200"
      >
        <Lock size={14} className="shrink-0" />
        <span>
          {boardLocked
            ? copy.lockedByHost || "Host locked editing (View-only)"
            : copy.policyDisabled || "Editing is turned off"}
        </span>
      </div>
    )
  }

  const stop = (event) => event.stopPropagation()

  const handleClear = (scope) => () => {
    onClear?.(scope)
    setClearMenuOpen(false)
  }

  return (
    <div
      role="toolbar"
      aria-label={copy.toolbar || "Jamboard tools"}
      onPointerDown={stop}
      onClick={stop}
      className="absolute bottom-3 left-1/2 z-30 flex max-w-[calc(100%-1rem)] -translate-x-1/2 items-center gap-1 rounded-2xl border border-slate-200 bg-white/95 px-2 py-1.5 text-slate-700 shadow-xl backdrop-blur-sm dark:border-white/15 dark:bg-[#1E1E1E]/95 dark:text-neutral-100"
    >
      <div className="flex min-w-0 items-center gap-1 overflow-x-auto scrollbar-none">
        <ToolButton
          active={tool === "mouse"}
          label={copy.toolSelect || "Select / Move"}
          onClick={() => onToolChange?.("mouse")}
        >
          <MousePointer2 size={16} />
        </ToolButton>
        <ToolButton
          active={tool === "pen"}
          label={copy.toolPen || "Pen"}
          onClick={() => onToolChange?.("pen")}
        >
          <Pen size={16} />
        </ToolButton>
        <ToolButton
          active={tool === "highlighter"}
          label={copy.toolHighlighter || "Highlighter"}
          onClick={() => onToolChange?.("highlighter")}
        >
          <Highlighter size={16} />
        </ToolButton>
        <ToolButton
          active={false}
          label={copy.toolSticky || "Sticky note"}
          onClick={() => onOpenStickyModal?.()}
        >
          <StickyNote size={16} />
        </ToolButton>
        <ToolButton
          active={tool === "text"}
          label={copy.toolText || "Text"}
          onClick={() => onToolChange?.("text")}
        >
          <Type size={16} />
        </ToolButton>
        <ToolButton
          active={tool === "line"}
          label={copy.toolLine || "Line"}
          onClick={() => onToolChange?.("line")}
        >
          <Minus size={16} />
        </ToolButton>
        <ToolButton
          active={tool === "arrow"}
          label={copy.toolArrow || "Arrow"}
          onClick={() => onToolChange?.("arrow")}
        >
          <ArrowUpRight size={16} />
        </ToolButton>
        <ToolButton
          active={tool === "rect"}
          label={copy.toolRect || "Rectangle"}
          onClick={() => onToolChange?.("rect")}
        >
          <Square size={16} />
        </ToolButton>
        <ToolButton
          active={tool === "ellipse"}
          label={copy.toolEllipse || "Ellipse"}
          onClick={() => onToolChange?.("ellipse")}
        >
          <Circle size={16} />
        </ToolButton>
        <ToolButton
          active={tool === "laser"}
          label={copy.toolLaser || "Laser pointer"}
          onClick={() => onToolChange?.("laser")}
        >
          <Zap size={16} />
        </ToolButton>
        <ToolButton
          active={tool === "eraser"}
          label={copy.toolEraser || "Eraser"}
          onClick={() => onToolChange?.("eraser")}
        >
          <Eraser size={16} />
        </ToolButton>

        <span className="mx-0.5 h-6 w-px shrink-0 bg-slate-200 dark:bg-white/15" />

        <div
          className="flex shrink-0 items-center gap-1"
          role="group"
          aria-label={copy.color || "Color"}
        >
          {JAMBOARD_COLORS.map((swatch) => {
            const active = swatch.toLowerCase() === color.toLowerCase()
            return (
              <button
                key={swatch}
                type="button"
                title={swatch}
                aria-label={`${copy.color || "Color"} ${swatch}`}
                aria-pressed={active}
                onClick={() => onColorChange?.(swatch)}
                className={`h-5 w-5 shrink-0 rounded-full border transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-700 dark:focus-visible:ring-red-400 ${
                  active
                    ? "scale-110 border-white ring-2 ring-slate-600 dark:ring-white"
                    : "border-black/20 hover:scale-105 dark:border-white/30"
                }`}
                style={{ backgroundColor: swatch }}
              />
            )
          })}
        </div>

        <span className="mx-0.5 h-6 w-px shrink-0 bg-slate-200 dark:bg-white/15" />

        <div
          className="flex shrink-0 items-center gap-0.5"
          role="group"
          aria-label={copy.width || "Stroke width"}
        >
          {JAMBOARD_WIDTHS.map((value) => {
            const active = value === width
            return (
              <button
                key={value}
                type="button"
                title={`${copy.width || "Stroke width"} ${value}`}
                aria-label={`${copy.width || "Stroke width"} ${value}`}
                aria-pressed={active}
                onClick={() => onWidthChange?.(value)}
                className={`${baseBtn} ${active ? activeBtn : idleBtn}`}
              >
                <span
                  className="block rounded-full bg-current"
                  style={{ width: 14, height: Math.max(2, value / 2) }}
                />
              </button>
            )
          })}
        </div>
      </div>

      <span className="mx-0.5 h-6 w-px shrink-0 bg-slate-200 dark:bg-white/15" />

      <div className="flex shrink-0 items-center gap-0.5">
        <ToolButton label={copy.undo || "Undo"} onClick={() => onUndo?.()}>
          <Undo2 size={16} />
        </ToolButton>
        <ToolButton label={copy.redo || "Redo"} onClick={() => onRedo?.()}>
          <Redo2 size={16} />
        </ToolButton>
      </div>

      <span className="mx-0.5 h-6 w-px shrink-0 bg-slate-200 dark:bg-white/15" />

      <div ref={clearMenuRef} className="relative flex shrink-0 items-center">
        <ToolButton
          active={clearMenuOpen}
          label={copy.clear || "Clear"}
          onClick={() => setClearMenuOpen((open) => !open)}
        >
          <Trash2 size={16} />
        </ToolButton>
        {clearMenuOpen && (
          <div
            role="menu"
            className="absolute bottom-full right-0 z-40 mb-2 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-xs font-medium text-slate-700 shadow-xl dark:border-white/15 dark:bg-neutral-900 dark:text-neutral-100"
          >
            <button
              type="button"
              role="menuitem"
              onClick={handleClear("mine")}
              className="block w-full px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-white/10"
            >
              {copy.clearMine || "Clear mine"}
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={!canClearOthersOrAll}
              onClick={handleClear("others")}
              className={`block w-full px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-white/10 ${
                canClearOthersOrAll ? "" : disabledBtn
              }`}
            >
              {copy.clearOthers || "Clear others"}
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={!canClearOthersOrAll}
              onClick={handleClear("all")}
              className={`block w-full px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-white/10 ${
                canClearOthersOrAll ? "" : disabledBtn
              }`}
            >
              {copy.clearAll || "Clear page"}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default JamboardToolbar
