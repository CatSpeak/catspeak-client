import React, { useRef, useState } from "react"
import { Pencil, Trash2 } from "lucide-react"

import { useLanguage } from "@/shared/context/LanguageContext"
import { clampStickyPosition } from "@/features/video-call/utils/jamboardProtocol"

const JamboardStickyLayer = ({
  rect,
  stickies = [],
  authorId = null,
  canModerate = false,
  canEdit = true,
  interactive = true,
  onMoveSticky,
  onEditSticky,
  onDeleteSticky,
}) => {
  const { t } = useLanguage()
  const copy = t?.rooms?.videoCall?.jamboard ?? {}
  const dragRef = useRef(null)
  const [dragPreview, setDragPreview] = useState(null)

  if (!rect || rect.width <= 0 || rect.height <= 0 || stickies.length === 0) {
    return null
  }

  const fontSize = Math.max(9, Math.min(18, 22 * (rect.height / 900)))
  const authorFontSize = Math.max(8, Math.min(12, 13 * (rect.height / 900)))

  return (
    <div
      className="pointer-events-none absolute z-20 overflow-hidden"
      style={{
        left: `${rect.x}px`,
        top: `${rect.y}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
      }}
    >
      {stickies.map((note) => {
        const isOwner =
          authorId != null && String(note.authorId) === String(authorId)
        const canManipulate = canEdit && (canModerate || isOwner)
        const preview =
          dragPreview && dragPreview.id === note.id ? dragPreview : null
        const posX = preview ? preview.x : note.x
        const posY = preview ? preview.y : note.y

        const handlePointerDown = (event) => {
          if (!interactive || !canManipulate) return
          if (event.target.closest("button")) return
          event.stopPropagation()
          event.preventDefault()

          const startX = event.clientX
          const startY = event.clientY
          dragRef.current = {
            id: note.id,
            startX,
            startY,
            origX: note.x,
            origY: note.y,
            lastX: note.x,
            lastY: note.y,
            moved: false,
          }
          try {
            event.currentTarget.setPointerCapture?.(event.pointerId)
          } catch {
            // ignore
          }
        }

        const handlePointerMove = (event) => {
          const drag = dragRef.current
          if (!drag || drag.id !== note.id) return
          event.stopPropagation()
          const dx = (event.clientX - drag.startX) / rect.width
          const dy = (event.clientY - drag.startY) / rect.height
          if (Math.abs(event.clientX - drag.startX) > 2 || Math.abs(event.clientY - drag.startY) > 2) {
            drag.moved = true
          }
          const clamped = clampStickyPosition(drag.origX + dx, drag.origY + dy)
          drag.lastX = clamped.x
          drag.lastY = clamped.y
          setDragPreview({ id: note.id, x: clamped.x, y: clamped.y })
        }

        const finishDrag = (event) => {
          const drag = dragRef.current
          if (!drag || drag.id !== note.id) return
          event.stopPropagation()
          dragRef.current = null
          setDragPreview(null)
          try {
            event.currentTarget.releasePointerCapture?.(event.pointerId)
          } catch {
            // ignore
          }
          if (drag.moved) {
            onMoveSticky?.(note.id, drag.lastX, drag.lastY)
          }
        }

        return (
          <div
            key={note.id}
            data-sticky-id={note.id}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            onDoubleClick={(event) => {
              if (!interactive || !canManipulate) return
              event.stopPropagation()
              onEditSticky?.(note)
            }}
            onClick={(event) => event.stopPropagation()}
            className={`group absolute flex w-[17%] min-h-[20%] flex-col justify-between rounded-xl border border-black/10 p-2.5 text-slate-900 shadow-md transition-shadow select-none ${
              interactive
                ? canManipulate
                  ? "pointer-events-auto cursor-grab touch-none hover:shadow-xl active:cursor-grabbing"
                  : "pointer-events-auto"
                : "pointer-events-none"
            } ${preview ? "z-20 scale-[1.02] shadow-2xl" : ""}`}
            style={{
              left: `${posX * 100}%`,
              top: `${posY * 100}%`,
              backgroundColor: note.stickyColor || "#fef08a",
            }}
          >
            <p
              className="whitespace-pre-wrap break-words font-semibold leading-snug text-slate-900"
              style={{ fontSize: `${fontSize}px` }}
            >
              {note.text}
            </p>

            <div className="mt-1.5 flex items-center justify-between gap-1">
              <span
                className="min-w-0 truncate font-medium text-slate-700/75"
                style={{ fontSize: `${authorFontSize}px` }}
              >
                {note.authorName}
              </span>

              {interactive && canManipulate && (
                <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                  <button
                    type="button"
                    aria-label={copy.editSticky || "Edit sticky note"}
                    title={copy.editSticky || "Edit sticky note"}
                    onClick={(event) => {
                      event.stopPropagation()
                      onEditSticky?.(note)
                    }}
                    className="flex h-6 w-6 items-center justify-center rounded-md bg-black/5 text-slate-800 transition-colors hover:bg-black/15"
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    type="button"
                    aria-label={copy.deleteSticky || "Delete sticky note"}
                    title={copy.deleteSticky || "Delete sticky note"}
                    onClick={(event) => {
                      event.stopPropagation()
                      onDeleteSticky?.(note.id)
                    }}
                    className="flex h-6 w-6 items-center justify-center rounded-md bg-black/5 text-slate-800 transition-colors hover:bg-red-500 hover:text-white"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default JamboardStickyLayer
