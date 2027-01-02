import React, { useEffect, useRef, useState, useCallback, useMemo } from "react"
import { Loader2, ArrowUp, ArrowDown, UploadCloud, Ban } from "lucide-react"
import { useUnblockConversationPeerMutation } from "@/store/api/social/conversationsApi"
import toast from "react-hot-toast"
import ChatBubble from "../messages/ChatBubble"
import MediaUploadBubble from "../messages/MediaUploadBubble"
import ChatInput from "../ChatInput"
import DateSeparator from "../messages/DateSeparator"
import UnreadDivider from "../messages/UnreadDivider"
import { TypingIndicatorBar } from "../messages/ChatBubbleTyping"
import SystemMessage from "../messages/SystemMessage"
import LoadingSpinner from "@/shared/components/ui/indicators/LoadingSpinner"
import EmptyState from "@/shared/components/ui/indicators/EmptyState"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { useGroupedMessages } from "../../hooks/useGroupedMessages"

const ConversationDetail = ({
  conversation,
  messages = [],
  currentUser,
  isLoading,
  hasMoreMessages = false,
  isLoadingMore = false,
  onLoadMoreMessages,
  input,
  onInputChange,
  onSendMessage,
  onSendVoice,
  typingUsers = [],
  onStartTyping,
  onStopTyping,
  replyingTo = null,
  onReply,
  onCancelReply,
  onDeleteForMe,
  onRecall,
  pendingUpload = null,
  onRetryUpload,
  onCancelUpload,
  onEdit,
  onToggleReaction,
  onRetryFailedMessage,
  onDiscardFailedMessage,
  unreadCountAtOpen = 0,
}) => {
  const scrollRef = useRef(null)
  const chatInputRef = useRef(null)
  const unreadDividerRef = useRef(null)
  const dragDepthRef = useRef(0)
  const isPrependingRef = useRef(false)
  const prevScrollHeightRef = useRef(0)
  const prevMessagesLengthRef = useRef(0)
  const prevConversationIdRef = useRef(null)
  const [isDraggingFiles, setIsDraggingFiles] = useState(false)
  const [isUnreadHighlighted, setIsUnreadHighlighted] = useState(false)
  const [unreadBadgeDirection, setUnreadBadgeDirection] = useState("up")
  const [isUnreadBannerDismissed, setIsUnreadBannerDismissed] = useState(false)
  const [prevUnreadConvId, setPrevUnreadConvId] = useState(conversation?.id)

  if (conversation?.id !== prevUnreadConvId) {
    setPrevUnreadConvId(conversation?.id)
    setIsUnreadBannerDismissed(false)
    setUnreadBadgeDirection("up")
  }
  const { t } = useLanguage()
  const { userTimeZone } = useTimezone()

  const groupedItems = useGroupedMessages({
    messages,
    currentUser,
    conversation,
    isLoading,
    userTimeZone,
    unreadCountAtOpen,
  })

  const [unblockPeer, { isLoading: isUnblocking }] =
    useUnblockConversationPeerMutation()

  const isBlockedByMe =
    !conversation?.isGroup && Boolean(conversation?.isBlockedByMe)
  const isBlockedByPeer =
    !conversation?.isGroup && Boolean(conversation?.isBlockedByPeer)
  const isBlocked = isBlockedByMe || isBlockedByPeer

  const convId = conversation?.id
  const handleQuickUnblock = useCallback(async () => {
    if (!convId || isUnblocking) return
    try {
      await unblockPeer(convId).unwrap()
      toast.success(
        t?.chat?.userPanel?.unblockSuccess || "Đã bỏ chặn người dùng",
      )
    } catch (err) {
      toast.error(
        err?.data?.message ||
          t?.chat?.userPanel?.unblockFailed ||
          "Không thể bỏ chặn người dùng",
      )
    }
  }, [convId, isUnblocking, unblockPeer, t])

  const unreadDividerItem = useMemo(
    () => groupedItems.find((item) => item.type === "unread-divider") || null,
    [groupedItems],
  )

  const updateUnreadBadgeVisibility = useCallback(() => {
    const container = scrollRef.current
    const divider = unreadDividerRef.current
    if (!container || !divider || !unreadDividerItem) return
    const cRect = container.getBoundingClientRect()
    const dRect = divider.getBoundingClientRect()
    const nextDir = dRect.top > cRect.bottom ? "down" : "up"
    setUnreadBadgeDirection((prev) => (prev === nextDir ? prev : nextDir))
  }, [unreadDividerItem])

  useEffect(() => {
    const raf = requestAnimationFrame(updateUnreadBadgeVisibility)
    return () => cancelAnimationFrame(raf)
  }, [groupedItems, updateUnreadBadgeVisibility])

  const handleJumpToUnread = useCallback(() => {
    const container = scrollRef.current
    const divider =
      unreadDividerRef.current ||
      container?.querySelector("[data-unread-divider='true']")
    if (!container || !divider) return

    const cRect = container.getBoundingClientRect()
    const dRect = divider.getBoundingClientRect()
    const targetTop =
      container.scrollTop + (dRect.top - cRect.top) - Math.max(32, container.clientHeight * 0.25)

    container.scrollTo({
      top: Math.max(0, targetTop),
      behavior: "smooth",
    })
    setIsUnreadHighlighted(true)
    setIsUnreadBannerDismissed(true)
    setTimeout(() => {
      setIsUnreadHighlighted(false)
    }, 1800)
  }, [])

  const hasDraggedFiles = (e) =>
    Array.from(e.dataTransfer?.types || []).includes("Files")

  const handlePaneDragEnter = useCallback((e) => {
    if (!hasDraggedFiles(e)) return
    e.preventDefault()
    dragDepthRef.current += 1
    setIsDraggingFiles(true)
  }, [])

  const handlePaneDragOver = useCallback((e) => {
    if (!hasDraggedFiles(e)) return
    e.preventDefault()
    if (e.dataTransfer) e.dataTransfer.dropEffect = "copy"
  }, [])

  const handlePaneDragLeave = useCallback((e) => {
    if (!hasDraggedFiles(e)) return
    e.preventDefault()
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) {
      setIsDraggingFiles(false)
    }
  }, [])

  const handlePaneDrop = useCallback((e) => {
    e.preventDefault()
    dragDepthRef.current = 0
    setIsDraggingFiles(false)
    if (e.dataTransfer?.files?.length) {
      chatInputRef.current?.addFiles(e.dataTransfer.files)
    }
  }, [])

  // Trigger top scroll load more
  const handleScroll = (e) => {
    updateUnreadBadgeVisibility()
    const el = e.currentTarget
    if (
      !el ||
      isLoading ||
      isLoadingMore ||
      !hasMoreMessages ||
      !onLoadMoreMessages
    ) {
      return
    }

    if (el.scrollTop < 80) {
      isPrependingRef.current = true
      prevScrollHeightRef.current = el.scrollHeight
      onLoadMoreMessages()
    }
  }

  // Auto-scroll to bottom on conversation open/switch, new messages/typing; preserve offset on prepend
  useEffect(() => {
    const el = scrollRef.current
    if (!el || isLoading) return

    const conversationChanged = prevConversationIdRef.current !== convId
    if (conversationChanged) {
      prevConversationIdRef.current = convId
      prevMessagesLengthRef.current = 0
      isPrependingRef.current = false
    }

    if (isPrependingRef.current) {
      const newScrollHeight = el.scrollHeight
      const heightDiff = newScrollHeight - prevScrollHeightRef.current
      el.scrollTop = heightDiff
      isPrependingRef.current = false
    } else {
      const isInitial = prevMessagesLengthRef.current === 0 || conversationChanged
      const isNearBottom =
        el.scrollHeight - el.scrollTop - el.clientHeight < 150
      if (isInitial || isNearBottom || pendingUpload) {
        el.scrollTop = el.scrollHeight
        if (isInitial) {
          requestAnimationFrame(() => {
            if (scrollRef.current) {
              scrollRef.current.scrollTop = scrollRef.current.scrollHeight
            }
          })
        }
      }
    }
    prevMessagesLengthRef.current = messages.length
  }, [convId, isLoading, messages, typingUsers, pendingUpload])

  if (!conversation) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center bg-white dark:bg-[#1A1A1A]">
        <LoadingSpinner />
      </div>
    )
  }

  // Render message list from grouped items hook
  const renderMessages = () => {
    return groupedItems.map((item) => {
      if (item.type === "date") {
        return <DateSeparator key={item.id} timestamp={item.timestamp} />
      }
      if (item.type === "unread-divider") {
        return (
          <UnreadDivider
            key={item.id}
            ref={unreadDividerRef}
            count={item.count}
            highlighted={isUnreadHighlighted}
          />
        )
      }
      if (item.type === "system") {
        return <SystemMessage key={item.id} content={item.message.content} />
      }
      return (
        <ChatBubble
          key={item.message?.clientMessageId || item.id}
          message={item.message}
          isOwn={item.isOwn}
          isFirstInGroup={item.isFirstInGroup}
          isLastInGroup={item.isLastInGroup}
          isLastMessageInChat={item.isLastMessageInChat}
          sender={item.sender}
          isGroupChat={item.isGroupChat}
          shouldAnimate={item.shouldAnimate}
          readByUsers={item.readByUsers}
          onReply={onReply}
          onDeleteForMe={onDeleteForMe}
          onRecall={onRecall}
          onEdit={onEdit}
          onToggleReaction={onToggleReaction}
          onRetryFailedMessage={onRetryFailedMessage}
          onDiscardFailedMessage={onDiscardFailedMessage}
          conversationId={conversation?.id}
          isWidget={true}
        />
      )
    })
  }

  return (
    <div
      onDragEnter={handlePaneDragEnter}
      onDragOver={handlePaneDragOver}
      onDragLeave={handlePaneDragLeave}
      onDrop={handlePaneDrop}
      className="relative flex flex-1 flex-col overflow-hidden bg-white dark:bg-[#1A1A1A]"
    >
      {/* ── Full-Widget Drag & Drop Overlay ────────────── */}
      {isDraggingFiles && !isLoading && (
        <div className="absolute inset-2 z-40 rounded-xl border-2 border-dashed border-[#990011] dark:border-red-400 bg-white/92 dark:bg-[#1A1A1A]/92 backdrop-blur-xs flex flex-col items-center justify-center gap-2 p-4 text-center pointer-events-none shadow-md">
          <UploadCloud
            size={28}
            className="text-[#990011] dark:text-red-400 animate-bounce"
          />
          <p className="text-sm font-bold text-[#990011] dark:text-red-400">
            {t?.chat?.dropFilesTitle || "Thả ảnh hoặc tệp vào đây để đính kèm"}
          </p>
        </div>
      )}

      {/* ── Floating Jump-to-Unread Pill Button ────────── */}
      {unreadDividerItem && !isUnreadBannerDismissed && (
        <div className="relative w-full flex justify-center pointer-events-none">
          <button
            type="button"
            onClick={handleJumpToUnread}
            className="absolute top-2 z-20 pointer-events-auto inline-flex items-center gap-1 rounded-full bg-[#990011] dark:bg-cath-red-700 px-3 py-1 text-[11px] font-semibold text-white shadow-md hover:bg-[#7d000e] dark:hover:bg-red-700 transition-colors cursor-pointer"
          >
            {unreadBadgeDirection === "up" ? (
              <ArrowUp size={13} className="shrink-0" />
            ) : (
              <ArrowDown size={13} className="shrink-0" />
            )}
            <span>
              {(
                t?.chat?.jumpToUnread || "{{count}} tin nhắn chưa đọc"
              ).replace("{{count}}", String(unreadDividerItem.count))}
            </span>
          </button>
        </div>
      )}
      {/* ── Messages List ──────────────────────────────── */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto overflow-x-hidden p-3 min-h-0 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-transparent hover:[&::-webkit-scrollbar-thumb]:bg-cath-red-700 dark:hover:[&::-webkit-scrollbar-thumb]:bg-red-400"
      >
        {isLoading ? (
          <div className="flex h-full items-center justify-center py-4">
            <LoadingSpinner />
          </div>
        ) : groupedItems.length === 0 ? (
          <div className="flex h-full items-center justify-center py-4">
            <EmptyState
              message={
                t?.chat?.noMessagesStart ||
                t?.messages?.noMessages ||
                "No messages yet. Start a conversation!"
              }
              className="py-4"
            />
          </div>
        ) : (
          <>
            <div className="flex-1" />
            {isLoadingMore && (
              <div className="flex items-center justify-center py-2 shrink-0">
                <Loader2 className="h-5 w-5 animate-spin text-cath-red-700 dark:text-red-400" />
              </div>
            )}
            {renderMessages()}
            {pendingUpload && (
              <MediaUploadBubble
                pendingUpload={pendingUpload}
                onRetry={onRetryUpload}
                onCancel={onCancelUpload}
              />
            )}
          </>
        )}
      </div>

      {/* ── Compact Typing Indicator Bar ───────────────── */}
      <TypingIndicatorBar
        typingUsers={typingUsers}
        conversation={conversation}
      />

      {/* ── Chat Input (or Blocked Banner for 1-1 chats) ── */}
      <div className="border-t border-border dark:border-[#3F3F3F]">
        {isBlocked ? (
          <div className="px-3 py-3 bg-gray-50 dark:bg-[#1E1E1E] flex flex-col items-center gap-2 text-center text-xs">
            <div className="inline-flex items-center gap-1.5 text-[#606060] dark:text-[#AAAAAA]">
              <Ban size={14} className="shrink-0 text-[#990011] dark:text-red-400" />
              <span>
                {isBlockedByMe
                  ? t?.chat?.userPanel?.youBlockedBanner ||
                    "Bạn đã chặn người dùng này."
                  : t?.chat?.userPanel?.blockedByPeerBanner ||
                    "Không thể gửi tin nhắn trong cuộc trò chuyện này."}
              </span>
            </div>
            {isBlockedByMe && (
              <button
                type="button"
                disabled={isUnblocking}
                onClick={handleQuickUnblock}
                className="rounded-full border border-[#990011] dark:border-red-400 px-3 py-1 text-[11px] font-semibold text-[#990011] dark:text-red-400 hover:bg-[#990011]/5 dark:hover:bg-red-400/10 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {t?.chat?.userPanel?.unblockUser || "Bỏ chặn"}
              </button>
            )}
          </div>
        ) : (
          <ChatInput
            ref={chatInputRef}
            disableDropZone={true}
            value={input}
            compact={true}
            onChange={(val) => {
              if (typeof val === "string") {
                onInputChange(val)
              } else {
                onInputChange(val?.target?.value ?? "")
              }
            }}
            onSend={onSendMessage}
            onSendVoice={onSendVoice}
            onStartTyping={onStartTyping}
            onStopTyping={onStopTyping}
            replyingTo={replyingTo}
            onCancelReply={onCancelReply}
            disabled={isLoading}
            conversationId={conversation?.id}
            isGroup={conversation?.isGroup}
          />
        )}
      </div>
    </div>
  )
}

export default ConversationDetail
