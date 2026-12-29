import React, { useEffect, useState } from "react"
import { X } from "lucide-react"

import { useLanguage } from "@/shared/context/LanguageContext"
import {
  MAX_STICKY_TEXT_LENGTH,
  STICKY_COLORS,
  normalizeStickyText,
} from "@/features/video-call/utils/jamboardProtocol"

const STICKY_COLOR_LABELS = {
  "#fef08a": "Yellow",
  "#bbf7d0": "Green",
  "#bfdbfe": "Blue",
  "#fbcfe8": "Pink",
  "#fed7aa": "Orange",
  "#e9d5ff": "Purple",
}

const JamboardStickyModal = ({
  open = false,
  initialNote = null,
  onSave,
  onClose,
}) => {
  const { t } = useLanguage()
  const copy = t?.rooms?.videoCall?.jamboard ?? {}

  const [text, setText] = useState(initialNote?.text ?? "")
  const [color, setColor] = useState(
    initialNote?.stickyColor || STICKY_COLORS[0],
  )
  const [prevSession, setPrevSession] = useState({ open, noteId: initialNote?.id })

  if (prevSession.open !== open || prevSession.noteId !== initialNote?.id) {
    setPrevSession({ open, noteId: initialNote?.id })
    if (open) {
      setText(initialNote?.text ?? "")
      setColor(initialNote?.stickyColor || STICKY_COLORS[0])
    }
  }

  useEffect(() => {
    if (!open) return undefined
    const handleKey = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation()
        onClose?.()
      }
    }
    window.addEventListener("keydown", handleKey)
    return () => window.removeEventListener("keydown", handleKey)
  }, [open, onClose])

  if (!open) return null

  const normalized = normalizeStickyText(text)
  const canSave = normalized.length > 0

  const handleSave = () => {
    if (!canSave) return
    onSave?.({
      id: initialNote?.id,
      text: normalized,
      stickyColor: color,
      x: initialNote?.x,
      y: initialNote?.y,
    })
    onClose?.()
  }

  const handleTextareaKeyDown = (event) => {
    if (event.isComposing || event.nativeEvent?.isComposing) return
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      handleSave()
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={copy.stickyModalTitle || "Sticky note"}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        if (e.target === e.currentTarget) onClose?.()
      }}
      className="absolute inset-0 z-40 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-2xl dark:border-white/15 dark:bg-[#1E1E1E] dark:text-white">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">
            {initialNote?.id
              ? copy.editSticky || "Edit sticky note"
              : copy.stickyModalTitle || "Sticky note"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.cancel || "Cancel"}
            className="flex h-7 w-7 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        <div
          className="mb-3 flex items-center gap-2"
          role="group"
          aria-label={copy.stickyColorLabel || "Note color"}
        >
          {STICKY_COLORS.map((swatch) => {
            const active = swatch.toLowerCase() === color.toLowerCase()
            return (
              <button
                key={swatch}
                type="button"
                aria-label={`${copy.stickyColorLabel || "Note color"} ${STICKY_COLOR_LABELS[swatch] || swatch}`}
                aria-pressed={active}
                onClick={() => setColor(swatch)}
                className={`h-7 w-7 rounded-full border transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-700 dark:focus-visible:ring-red-400 ${
                  active
                    ? "scale-110 border-slate-900 ring-2 ring-slate-400 dark:border-white dark:ring-white/60"
                    : "border-black/15 hover:scale-105"
                }`}
                style={{ backgroundColor: swatch }}
              />
            )
          })}
        </div>

        <div
          className="rounded-xl p-3 shadow-inner ring-1 ring-black/10 transition-colors"
          style={{ backgroundColor: color }}
        >
          <textarea
            autoFocus
            rows={4}
            maxLength={MAX_STICKY_TEXT_LENGTH}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleTextareaKeyDown}
            placeholder={
              copy.stickyPlaceholder || "Type an idea or vocabulary note..."
            }
            aria-label={copy.stickyModalTitle || "Sticky note"}
            className="w-full resize-none bg-transparent text-sm font-medium leading-relaxed text-slate-900 placeholder:text-slate-600/70 focus:outline-none"
          />
          <div className="mt-1 flex items-center justify-end text-[11px] font-medium text-slate-700/70">
            {text.length}/{MAX_STICKY_TEXT_LENGTH}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3.5 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 dark:text-neutral-300 dark:hover:bg-white/10"
          >
            {copy.cancel || "Cancel"}
          </button>
          <button
            type="button"
            disabled={!canSave}
            onClick={handleSave}
            className="rounded-lg bg-cath-red-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-cath-red-800 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-red-600 dark:hover:bg-red-500"
          >
            {copy.save || "Save"}
          </button>
        </div>
      </div>
    </div>
  )
}

export default JamboardStickyModal
