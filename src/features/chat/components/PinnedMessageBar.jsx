import React, { useState, useEffect, useRef } from "react"
import { Pin, ChevronDown, X } from "lucide-react"
import {
  useGetPinnedMessagesQuery,
  useUnpinMessageMutation,
} from "@/store/api/social/conversationsApi"
import { IconButton } from "@/shared/components/ui/buttons"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getMessagePreview } from "../utils/messagePreviewUtils"
import toast from "react-hot-toast"

const getPinMessageId = (pin) =>
  pin?.messageId || pin?.id || pin?.message?.messageId || pin?.message?.id

const getPinSenderName = (pin, t) =>
  pin?.pinnedByName ||
  pin?.pinnedBy?.username ||
  pin?.pinnedBy?.name ||
  pin?.sender?.username ||
  pin?.sender?.name ||
  pin?.senderName ||
  t?.chat?.someone ||
  "Someone"

const getPinPreview = (pin, t) => {
  const rawContent =
    pin?.messageContent ||
    pin?.content ||
    pin?.message?.messageContent ||
    pin?.message?.content ||
    ""

  if (typeof rawContent === "string" && rawContent.trim().startsWith("{")) {
    return getMessagePreview(
      {
        messageType: pin?.messageType ?? pin?.message?.messageType,
        messageContent: rawContent,
        mediaUrl: pin?.mediaUrl ?? pin?.message?.mediaUrl,
        isRecalled: pin?.isRecalled ?? pin?.message?.isRecalled,
      },
      t,
    )
  }

  return rawContent || (pin?.mediaUrl ? `[${t?.chat?.media || "Media"}]` : "...")
}

/**
 * PinnedMessageBar — Collapsible pinned messages bar directly beneath ChatHeader.
 * Shows the top pinned message when collapsed; expands to show all pinned messages
 * with per-item jump & unpin actions.
 */
const PinnedMessageBar = ({
  conversationId,
  onJumpToMessage,
  canUnpin = true,
}) => {
  const { t } = useLanguage()
  const [isExpanded, setIsExpanded] = useState(false)
  const [prevConvId, setPrevConvId] = useState(conversationId)
  const containerRef = useRef(null)

  if (conversationId !== prevConvId) {
    setPrevConvId(conversationId)
    setIsExpanded(false)
  }

  const { data: rawPins = [], error: pinsError } = useGetPinnedMessagesQuery(
    conversationId,
    {
      skip: !conversationId,
    },
  )

  useEffect(() => {
    if (pinsError) {
      console.error(
        "[PinnedMessageBar] Failed to load pinned messages for conversation",
        conversationId,
        pinsError,
      )
    }
  }, [pinsError, conversationId])

  useEffect(() => {
    if (!isExpanded) return
    const handleOutsideClick = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsExpanded(false)
      }
    }
    document.addEventListener("mousedown", handleOutsideClick)
    return () => document.removeEventListener("mousedown", handleOutsideClick)
  }, [isExpanded])

  const [unpinMessageMutation, { isLoading: isUnpinning }] =
    useUnpinMessageMutation()

  const pinnedList = Array.isArray(rawPins)
    ? rawPins
    : rawPins?.data || rawPins?.items || []

  if (pinnedList.length === 0) return null

  const hasMultiple = pinnedList.length > 1
  const showExpanded = isExpanded && hasMultiple
  const topPin = pinnedList[0]
  const topSenderName = getPinSenderName(topPin, t)
  const topPreview = getPinPreview(topPin, t)

  const handleUnpin = async (e, pin) => {
    e.stopPropagation()
    const msgId = getPinMessageId(pin)
    if (!conversationId || !msgId || isUnpinning) return

    try {
      await unpinMessageMutation({
        conversationId,
        messageId: msgId,
      }).unwrap()
      toast.success(t?.chat?.unpinnedSuccess || "Message unpinned")
      if (pinnedList.length <= 2) {
        setIsExpanded(false)
      }
    } catch (err) {
      console.error("Failed to unpin message:", err)
      toast.error(t?.chat?.unpinnedFailed || "Failed to unpin message")
    }
  }

  const handleJump = (pin) => {
    const msgId = getPinMessageId(pin)
    if (msgId && onJumpToMessage) {
      onJumpToMessage(msgId)
    }
    setIsExpanded(false)
  }

  const handleToggleExpand = (e) => {
    e.stopPropagation()
    if (!hasMultiple) return
    setIsExpanded((prev) => !prev)
  }

  return (
    <div
      ref={containerRef}
      className="relative z-20 border-b border-border/70 dark:border-[#3F3F3F]/70 bg-white dark:bg-[#1A1A1A] shrink-0 select-none"
    >
      {/* Collapsed Header Row */}
      <div
        onClick={() => handleJump(topPin)}
        className="flex items-center justify-between gap-2 px-4 min-h-[58px] py-2 hover:bg-neutral-50 dark:hover:bg-[#272727]/50 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#990011]/10 dark:bg-red-500/15 text-[#990011] dark:text-red-400">
            <Pin size={15} className="rotate-45" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-semibold text-sm text-gray-900 dark:text-white truncate">
                {topSenderName}
              </span>
              <span className="text-xs text-secondary dark:text-[#AAAAAA] shrink-0">
                {t?.chat?.pinnedMessageLabel || "đã ghim"}
              </span>
            </div>
            <p className="text-xs text-secondary dark:text-[#AAAAAA] truncate mt-0.5">
              {topPreview}
            </p>
          </div>
        </div>

        {/* Right Controls: Collapse Toggle + Unpin */}
        <div className="flex items-center gap-1 shrink-0">
          {hasMultiple && (
            <button
              type="button"
              onClick={handleToggleExpand}
              aria-expanded={showExpanded}
              title={
                showExpanded
                  ? t?.chat?.collapse || "Thu gọn"
                  : t?.chat?.expand || "Xem tất cả"
              }
              className="inline-flex items-center gap-1 rounded-full border border-border dark:border-[#3F3F3F] bg-neutral-50 dark:bg-[#262626] px-2.5 py-1 text-xs font-semibold text-gray-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#323232] transition-colors cursor-pointer"
            >
              <span>+{pinnedList.length - 1}</span>
              <ChevronDown
                size={14}
                className={`transition-transform duration-200 ${
                  showExpanded ? "rotate-180" : ""
                }`}
              />
            </button>
          )}

          {canUnpin && !showExpanded && (
            <IconButton
              variant="ghost"
              size="sm"
              onClick={(e) => handleUnpin(e, topPin)}
              disabled={isUnpinning}
              title={t?.chat?.unpinMessage || "Unpin message"}
              aria-label={t?.chat?.unpinMessage || "Unpin message"}
            >
              <X size={16} />
            </IconButton>
          )}
        </div>
      </div>

      {/* Expanded Collapsible Dropdown List */}
      {showExpanded && (
        <div className="absolute inset-x-0 top-full max-h-[260px] overflow-y-auto border-b border-border dark:border-[#3F3F3F] bg-white dark:bg-[#212121] shadow-lg divide-y divide-border/50 dark:divide-[#333333]">
          {pinnedList.map((pin, idx) => {
            const msgId = getPinMessageId(pin)
            const senderName = getPinSenderName(pin, t)
            const preview = getPinPreview(pin, t)

            return (
              <div
                key={pin?.pinnedMessageId || msgId || idx}
                onClick={() => handleJump(pin)}
                className="flex items-center justify-between gap-2 px-4 py-2.5 hover:bg-neutral-50 dark:hover:bg-[#2A2A2A] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <Pin
                    size={14}
                    className="rotate-45 text-[#990011] dark:text-red-400 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-semibold text-xs text-gray-900 dark:text-white truncate">
                        {senderName}
                      </span>
                      <span className="text-[11px] text-secondary dark:text-[#AAAAAA] shrink-0">
                        {t?.chat?.pinnedMessageLabel || "đã ghim"}
                      </span>
                    </div>
                    <p className="text-xs text-secondary dark:text-[#AAAAAA] truncate mt-0.5">
                      {preview}
                    </p>
                  </div>
                </div>

                {canUnpin && (
                  <IconButton
                    variant="ghost"
                    size="sm"
                    onClick={(e) => handleUnpin(e, pin)}
                    disabled={isUnpinning}
                    title={t?.chat?.unpinMessage || "Unpin message"}
                    aria-label={t?.chat?.unpinMessage || "Unpin message"}
                  >
                    <X size={15} />
                  </IconButton>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default React.memo(PinnedMessageBar)
