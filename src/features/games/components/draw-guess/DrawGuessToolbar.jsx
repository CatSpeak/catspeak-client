import React from "react"
import {
  Circle,
  Eraser,
  Minus,
  Paintbrush,
  Pen,
  Redo2,
  Square,
  Trash2,
  Undo2,
} from "lucide-react"

import {
  DRAW_GUESS_BG_COLORS,
  DRAW_GUESS_COLORS,
  DRAW_GUESS_WIDTHS,
} from "../../utils/drawGuessProtocol"

const toolBtnBase =
  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer"

const DrawGuessToolbar = ({
  tool,
  color,
  width,
  bgColor,
  onToolChange,
  onColorChange,
  onWidthChange,
  onBgColorChange,
  onUndo,
  onRedo,
  onClear,
}) => {
  const tools = [
    { id: "pen", icon: Pen, label: "Pen" },
    { id: "brush", icon: Paintbrush, label: "Brush" },
    { id: "line", icon: Minus, label: "Line" },
    { id: "rect", icon: Square, label: "Rectangle" },
    { id: "ellipse", icon: Circle, label: "Circle" },
    { id: "eraser", icon: Eraser, label: "Eraser" },
  ]

  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-border bg-white px-2.5 py-2 shadow-sm dark:border-[#3F3F3F] dark:bg-[#1E1E1E]">
      <div className="flex items-center gap-1">
        {tools.map((item) => {
          const Icon = item.icon
          const active = tool === item.id
          return (
            <button
              key={item.id}
              type="button"
              aria-label={item.label}
              aria-pressed={active}
              onClick={() => onToolChange(item.id)}
              className={`${toolBtnBase} ${
                active
                  ? "bg-cath-red-700 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 dark:text-neutral-300 dark:hover:bg-white/10"
              }`}
            >
              <Icon size={16} />
            </button>
          )
        })}
      </div>

      <span className="h-5 w-px bg-border dark:bg-[#3F3F3F]" />

      <div className="flex flex-wrap items-center gap-1">
        {DRAW_GUESS_COLORS.map((swatch) => {
          const active = swatch.toLowerCase() === color.toLowerCase()
          return (
            <button
              key={swatch}
              type="button"
              aria-label={`Color ${swatch}`}
              aria-pressed={active}
              onClick={() => onColorChange(swatch)}
              className={`h-5 w-5 rounded-full border transition-transform cursor-pointer ${
                active
                  ? "scale-110 border-white ring-2 ring-cath-red-600"
                  : "border-black/20 hover:scale-105 dark:border-white/25"
              }`}
              style={{ backgroundColor: swatch }}
            />
          )
        })}
      </div>

      <span className="h-5 w-px bg-border dark:bg-[#3F3F3F]" />

      <div className="flex items-center gap-1">
        {DRAW_GUESS_WIDTHS.map((sz) => {
          const active = sz === width
          const dotSize = Math.min(16, Math.max(4, sz * 0.8))
          return (
            <button
              key={sz}
              type="button"
              aria-label={`Size ${sz}`}
              aria-pressed={active}
              onClick={() => onWidthChange(sz)}
              className={`${toolBtnBase} ${
                active
                  ? "bg-cath-red-700 text-white"
                  : "text-slate-600 hover:bg-slate-100 dark:text-neutral-300 dark:hover:bg-white/10"
              }`}
            >
              <span
                className="rounded-full bg-current"
                style={{ width: dotSize, height: dotSize }}
              />
            </button>
          )
        })}
      </div>

      <span className="h-5 w-px bg-border dark:bg-[#3F3F3F]" />

      <div className="flex items-center gap-1">
        {DRAW_GUESS_BG_COLORS.map((bg) => (
          <button
            key={bg}
            type="button"
            aria-label={`Background ${bg}`}
            onClick={() => onBgColorChange(bg)}
            className={`h-5 w-5 rounded-md border transition-transform cursor-pointer ${
              bgColor.toLowerCase() === bg.toLowerCase()
                ? "scale-110 ring-2 ring-amber-500 border-amber-500"
                : "border-black/20 dark:border-white/25"
            }`}
            style={{ backgroundColor: bg }}
          />
        ))}
      </div>

      <span className="h-5 w-px bg-border dark:bg-[#3F3F3F]" />

      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Undo"
          onClick={onUndo}
          className={`${toolBtnBase} text-slate-600 hover:bg-slate-100 dark:text-neutral-300 dark:hover:bg-white/10`}
        >
          <Undo2 size={16} />
        </button>
        <button
          type="button"
          aria-label="Redo"
          onClick={onRedo}
          className={`${toolBtnBase} text-slate-600 hover:bg-slate-100 dark:text-neutral-300 dark:hover:bg-white/10`}
        >
          <Redo2 size={16} />
        </button>
        <button
          type="button"
          aria-label="Clear"
          onClick={onClear}
          className={`${toolBtnBase} text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40`}
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  )
}

export default DrawGuessToolbar
