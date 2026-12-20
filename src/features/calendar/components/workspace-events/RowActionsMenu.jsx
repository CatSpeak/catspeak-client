import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import {
  Bookmark, BookmarkCheck, Eye, MoreVertical, Pencil, Share2, Trash2, Users, Video, XCircle,
} from "lucide-react"
import { getSafeMeetingUrl } from "../../utils/onlineEvent"

const ITEM_BASE =
  "w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-xl text-sm font-medium flex items-center gap-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)] disabled:opacity-50 disabled:pointer-events-none"
const ITEM_DEFAULT = `${ITEM_BASE} text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800`
const ITEM_DANGER = `${ITEM_BASE} text-[var(--cath-red-accessible)] hover:bg-red-50 dark:hover:bg-red-950/30`

const RowActionsMenu = ({
  item,
  cal = {},
  isTeacher = false,
  isSaved = false,
  isBookmarkPending = false,
  onOpenDetail,
  onEdit,
  onDeleteEvent,
  onDeleteDraft,
  onCancelOccurrence,
  onCancelRegistration,
  onViewRegistrations,
  onShare,
  onToggleBookmark,
}) => {
  const [open, setOpen] = useState(false)
  const [coords, setCoords] = useState({ top: 0, left: 0 })
  const triggerRef = useRef(null)
  const menuRef = useRef(null)
  const menuId = useId()

  const title = item?.title || cal.noTitle || ""
  const occurrenceId = item?.occurrenceId ?? (item?.isRecurringGroup ? item?.subOccurrences?.[0]?.id : item?.id) ?? null
  const eventId = item?.eventId ?? item?.recurringEventId ?? item?.id ?? null
  const isOnline = Boolean(item?.isOnline ?? item?.subOccurrences?.[0]?.isOnline)
  const safeMeetingUrl = isOnline ? getSafeMeetingUrl(item?.location ?? item?.subOccurrences?.[0]?.location) : null

  const updatePosition = useCallback(() => {
    if (!triggerRef.current || !menuRef.current) return
    const tRect = triggerRef.current.getBoundingClientRect()
    const mRect = menuRef.current.getBoundingClientRect()
    const margin = 8
    const gap = 6
    const vw = window.innerWidth
    const vh = window.innerHeight

    let top = tRect.bottom + gap
    if (top + mRect.height > vh - margin && tRect.top - mRect.height - gap >= margin) {
      top = tRect.top - mRect.height - gap
    }
    top = Math.max(margin, Math.min(top, Math.max(margin, vh - mRect.height - margin)))
    const left = Math.max(margin, Math.min(tRect.right - mRect.width, Math.max(margin, vw - mRect.width - margin)))
    setCoords({ top, left })
  }, [])

  useLayoutEffect(() => {
    if (open) updatePosition()
  }, [open, updatePosition])

  useEffect(() => {
    if (!open) return undefined
    const handleMouseDown = (e) => {
      if (!triggerRef.current?.contains(e.target) && !menuRef.current?.contains(e.target)) setOpen(false)
    }
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation()
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    const handleScroll = (e) => {
      if (!menuRef.current?.contains(e.target)) setOpen(false)
    }
    const handleResize = () => setOpen(false)

    document.addEventListener("mousedown", handleMouseDown)
    document.addEventListener("keydown", handleKeyDown)
    window.addEventListener("scroll", handleScroll, true)
    window.addEventListener("resize", handleResize)
    return () => {
      document.removeEventListener("mousedown", handleMouseDown)
      document.removeEventListener("keydown", handleKeyDown)
      window.removeEventListener("scroll", handleScroll, true)
      window.removeEventListener("resize", handleResize)
    }
  }, [open])

  const handleMenuKeyDown = (e) => {
    if (!menuRef.current) return
    const items = Array.from(menuRef.current.querySelectorAll('[role="menuitem"]:not([disabled])'))
    if (!items.length) return
    const idx = items.indexOf(document.activeElement)
    if (e.key === "ArrowDown") {
      e.preventDefault()
      items[(idx + 1) % items.length]?.focus()
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      items[(idx - 1 + items.length) % items.length]?.focus()
    } else if (e.key === "Home") {
      e.preventDefault()
      items[0]?.focus()
    } else if (e.key === "End") {
      e.preventDefault()
      items[items.length - 1]?.focus()
    }
  }

  const actions = useMemo(() => {
    if (!item) return []
    const list = []
    const pushJoin = () => {
      if (isOnline && safeMeetingUrl) {
        list.push({ key: "join", label: cal.workspaceJoinOnline || "Tham gia trực tuyến", icon: Video, href: safeMeetingUrl })
      }
    }
    const pushShare = () => {
      if (occurrenceId != null || eventId != null) {
        list.push({ key: "share", label: cal.workspaceShare || "Chia sẻ", icon: Share2, onClick: () => onShare?.(item) })
      }
    }
    const pushBookmark = () => {
      list.push({
        key: "bookmark",
        label: isSaved ? cal.workspaceBookmarkRemove || "Bỏ lưu sự kiện" : cal.workspaceBookmarkAdd || "Lưu sự kiện",
        icon: isSaved ? BookmarkCheck : Bookmark,
        disabled: isBookmarkPending,
        onClick: () => onToggleBookmark?.(item),
      })
    }

    if (item.isDraft) {
      return [
        { key: "resume-draft", label: cal.workspaceResumeDraft || "Tiếp tục chỉnh sửa", icon: Pencil, onClick: () => onEdit?.(item) },
        { key: "delete-draft", label: cal.workspaceDeleteDraft || "Xóa bản nháp", icon: Trash2, danger: true, onClick: () => onDeleteDraft?.(item) },
      ]
    }

    if (item.source === "owned") {
      list.push({ key: "detail", label: cal.workspaceViewFull || "Xem đầy đủ", icon: Eye, onClick: () => onOpenDetail?.(item) })
      if (isTeacher) list.push({ key: "edit", label: cal.workspaceEditEvent || "Chỉnh sửa", icon: Pencil, onClick: () => onEdit?.(item) })
      if (occurrenceId != null) {
        list.push({ key: "registrations", label: cal.workspaceViewRegistrations || "Xem danh sách đăng ký", icon: Users, onClick: () => onViewRegistrations?.(occurrenceId, title) })
      }
      pushShare()
      pushJoin()
      pushBookmark()
      if (occurrenceId != null && !item.isRecurringGroup && !item.isCancelled) {
        list.push({ key: "cancel-occ", label: cal.workspaceCancelOccurrence || "Hủy buổi", icon: XCircle, danger: true, onClick: () => onCancelOccurrence?.(item) })
      }
      list.push({ key: "delete-event", label: cal.workspaceDeleteEvent || "Xóa sự kiện", icon: Trash2, danger: true, onClick: () => onDeleteEvent?.(item) })
      return list
    }

    if (item.source === "registered" || item.source === "waitlisted") {
      list.push({ key: "detail", label: cal.workspaceViewFull || "Xem đầy đủ", icon: Eye, onClick: () => onOpenDetail?.(item) })
      pushJoin()
      pushShare()
      pushBookmark()
      list.push({ key: "cancel-reg", label: cal.workspaceCancelRegistration || "Hủy đăng ký", icon: XCircle, danger: true, onClick: () => onCancelRegistration?.(item) })
      return list
    }

    list.push({ key: "detail", label: cal.workspaceViewFull || "Xem đầy đủ", icon: Eye, onClick: () => onOpenDetail?.(item) })
    pushJoin()
    pushShare()
    list.push({
      key: "unsave", label: cal.workspaceBookmarkRemove || "Bỏ lưu sự kiện", icon: BookmarkCheck, disabled: isBookmarkPending, onClick: () => onToggleBookmark?.(item),
    })
    return list
  }, [
    item, cal, isTeacher, isSaved, isBookmarkPending, isOnline, safeMeetingUrl, occurrenceId, eventId, title,
    onOpenDetail, onEdit, onDeleteEvent, onDeleteDraft, onCancelOccurrence, onCancelRegistration, onViewRegistrations, onShare, onToggleBookmark,
  ])

  const triggerAria = (cal.workspaceActionsMenuAria || "Thao tác cho {{title}}").replace("{{title}}", title)

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          setOpen((prev) => !prev)
        }}
        aria-label={triggerAria}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        className="min-h-[44px] min-w-[44px] rounded-full inline-flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"
      >
        <MoreVertical className="w-5 h-5" aria-hidden="true" />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            id={menuId}
            role="menu"
            aria-label={triggerAria}
            onKeyDown={handleMenuKeyDown}
            onClick={(e) => e.stopPropagation()}
            style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
            className="fixed z-[1200] w-60 max-w-[calc(100vw-1rem)] rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1A1A1A] shadow-xl p-1.5"
          >
            {actions.map((action) => {
              const Icon = action.icon
              return action.href ? (
                <a
                  key={action.key}
                  role="menuitem"
                  href={action.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                  className={ITEM_DEFAULT}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{action.label}</span>
                </a>
              ) : (
                <button
                  key={action.key}
                  type="button"
                  role="menuitem"
                  disabled={action.disabled}
                  onClick={() => {
                    setOpen(false)
                    action.onClick?.()
                  }}
                  className={action.danger ? ITEM_DANGER : ITEM_DEFAULT}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{action.label}</span>
                </button>
              )
            })}
          </div>,
          document.body,
        )}
    </>
  )
}

export default RowActionsMenu
