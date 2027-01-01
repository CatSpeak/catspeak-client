import { memo, useEffect, useRef, useCallback, useMemo, useState } from "react"
import { ArrowDown, ArrowUp, UploadCloud, Ban } from "lucide-react"
import { AnimatePresence } from "framer-motion"
import { FluentAnimation } from "@/shared/components/ui/animations"
import { IconButton } from "@/shared/components/ui/buttons"
import ChatBubble from "./messages/ChatBubble"
import MediaUploadBubble from "./messages/MediaUploadBubble"
import ChatInput from "./ChatInput"
import ChatHeader from "./ChatHeader"
import PinnedMessageBar from "./PinnedMessageBar"
import ChatMessagesSkeleton from "./ChatMessagesSkeleton"
import DateSeparator from "./messages/DateSeparator"
import UnreadDivider from "./messages/UnreadDivider"
import { TypingIndicatorBar } from "./messages/ChatBubbleTyping"
import SystemMessage from "./messages/SystemMessage"
import StoryInterestMessage from "./messages/StoryInterestMessage"
import Skeleton from "@/shared/components/ui/indicators/Skeleton"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { useGroupedMessages } from "../hooks/useGroupedMessages"
import useInChatCall from "../hooks/useInChatCall"
import ActiveCallBanner from "./call/ActiveCallBanner"
import {
  useGetPinnedMessagesQuery,
  useGetConversationMembersQuery,
  useUnblockConversationPeerMutation,
} from "@/store/api/social/conversationsApi"
import { useLanguage } from "@/shared/context/LanguageContext"
import toast from "react-hot-toast"

/**
 * ChatArea — main chat view orchestrator with header, in-chat search bar,
 * pinned message banner, messages list, typing indicators, and message input.
 */
const ChatArea = ({
  conversation,
  conversationId: propConversationId,
  messages = [],
  currentUser,
  inputValue,
  onInputChange,
  onSend,
  onSendVoice,
  onBack,
  backLabel,
  onToggleInfo,
  friendOnlineStatus,
  isLoading,
  isLoadingMore = false,
  isLoadingNewer = false,
  hasMoreMessages = false,
  hasMoreAfter = false,
  isViewingAroundWindow = false,
  onLoadMoreMessages,
  onLoadNewerMessages,
  onResetToLatest,
  targetHighlightId = null,
  clearTargetHighlight,
  onJumpToMessage,
  typingUsers = [],
  onStartTyping,
  onStopTyping,
  replyingTo = null,
  onReply,
  onCancelReply,
  onDeleteForMe,
  onRecall,
  onEdit,
  onToggleReaction,
  onPin,
  onUnpin,
  onToggleSearch,
  onAddMembers,
  isSearchOpen = false,
  pendingUpload = null,
  onRetryUpload,
  onCancelUpload,
  onRetryFailedMessage,
  onDiscardFailedMessage,
  unreadCountAtOpen = 0,
}) => {
  const { t } = useLanguage()
  const { userTimeZone } = useTimezone()
  const scrollRef = useRef(null)
  const chatInputRef = useRef(null)
  const unreadDividerRef = useRef(null)
  const dragDepthRef = useRef(0)
  const isPrependingRef = useRef(false)
  const prevScrollHeightRef = useRef(0)
  const prevMessagesLengthRef = useRef(0)
  const shouldScrollBottomRef = useRef(false)
  const [showScrollToBottom, setShowScrollToBottom] = useState(false)
  const [unreadBadgeDirection, setUnreadBadgeDirection] = useState("up")
  const [isUnreadBannerDismissed, setIsUnreadBannerDismissed] = useState(false)
  const [prevUnreadConvId, setPrevUnreadConvId] = useState(
    propConversationId || conversation?.id || conversation?.conversationId,
  )
  const [isUnreadHighlighted, setIsUnreadHighlighted] = useState(false)
  const [isDraggingFiles, setIsDraggingFiles] = useState(false)

  // ── In-Chat LiveKit Calls ──────────────────────────────
  const { isCallModalOpen, startCall, joinCall } =
    useInChatCall(conversation, currentUser)

  const effectiveConversationId =
    propConversationId ||
    conversation?.id ||
    conversation?.conversationId

  if (effectiveConversationId !== prevUnreadConvId) {
    setPrevUnreadConvId(effectiveConversationId)
    setIsUnreadBannerDismissed(false)
    setUnreadBadgeDirection("up")
  }

  const [unblockPeer, { isLoading: isUnblocking }] =
    useUnblockConversationPeerMutation()

  const isBlockedByMe =
    !conversation?.isGroup && Boolean(conversation?.isBlockedByMe)
  const isBlockedByPeer =
    !conversation?.isGroup && Boolean(conversation?.isBlockedByPeer)
  const isBlocked = isBlockedByMe || isBlockedByPeer

  const handleQuickUnblock = useCallback(async () => {
    if (!effectiveConversationId || isUnblocking) return
    try {
      await unblockPeer(effectiveConversationId).unwrap()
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
  }, [effectiveConversationId, isUnblocking, unblockPeer, t])

  // Fetch pinned messages to determine which messages in timeline are pinned
  const { data: rawPins = [] } = useGetPinnedMessagesQuery(
    effectiveConversationId,
    {
      skip: !effectiveConversationId,
    },
  )

  const pinnedIds = useMemo(() => {
    const list = Array.isArray(rawPins)
      ? rawPins
      : rawPins?.data || rawPins?.items || []
    return new Set(list.map((p) => Number(p.messageId || p.id)))
  }, [rawPins])

  const { data: rawMembers = [] } = useGetConversationMembersQuery(
    effectiveConversationId,
    { skip: !effectiveConversationId || !conversation?.isGroup },
  )

  // Permissions: Anyone can pin in 1:1; Creator or Admin in group chat
  const canPin = useMemo(() => {
    if (!conversation?.isGroup) return true
    const myId = Number(currentUser?.id)
    if (!myId) return false
    if (Number(conversation?.createdById) === myId) return true
    const memberList = Array.isArray(rawMembers)
      ? rawMembers
      : rawMembers?.data || conversation?.participants || []
    const me = memberList.find(
      (p) => Number(p.accountId || p.id) === myId,
    )
    return Boolean(me?.isOwner || me?.isAdmin)
  }, [conversation, currentUser, rawMembers])

  const groupedItems = useGroupedMessages({
    messages,
    currentUser,
    conversation,
    isLoading,
    userTimeZone,
    unreadCountAtOpen,
  })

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

  // Reset initial-scroll tracking when switching conversations
  useEffect(() => {
    prevMessagesLengthRef.current = 0
  }, [effectiveConversationId])

  useEffect(() => {
    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(updateUnreadBadgeVisibility)
    })
    const timer = unreadDividerItem
      ? setTimeout(updateUnreadBadgeVisibility, 300)
      : null

    const container = scrollRef.current
    let ro = null
    if (unreadDividerItem && container && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(updateUnreadBadgeVisibility)
      ro.observe(container)
    }

    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
      if (timer) clearTimeout(timer)
      ro?.disconnect()
    }
  }, [groupedItems, unreadDividerItem, updateUnreadBadgeVisibility])

  const handleJumpToUnread = useCallback(() => {
    const container = scrollRef.current
    const divider =
      unreadDividerRef.current ||
      container?.querySelector("[data-unread-divider='true']")
    if (!container || !divider) return

    const cRect = container.getBoundingClientRect()
    const dRect = divider.getBoundingClientRect()
    const targetTop =
      container.scrollTop + (dRect.top - cRect.top) - Math.max(48, container.clientHeight * 0.25)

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

  // Full-pane drag & drop handlers (drag depth counter prevents flicker on child nodes)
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

  // Trigger 2-directional scroll pagination (top = older, bottom = newer when viewing aroundId)
  const handleScroll = (e) => {
    const el = e.currentTarget
    if (!el || isLoading) return

    updateUnreadBadgeVisibility()

    // Scroll near top: load older messages
    if (
      el.scrollTop < 80 &&
      !isLoadingMore &&
      hasMoreMessages &&
      onLoadMoreMessages
    ) {
      isPrependingRef.current = true
      prevScrollHeightRef.current = el.scrollHeight
      onLoadMoreMessages()
    }

    // Scroll near bottom: load newer messages when viewing aroundId window
    const scrollBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    if (
      scrollBottom < 80 &&
      !isLoadingNewer &&
      hasMoreAfter &&
      onLoadNewerMessages
    ) {
      onLoadNewerMessages()
    }

    setShowScrollToBottom(
      scrollBottom > 220 || hasMoreAfter || isViewingAroundWindow,
    )
  }

  // Smart hybrid scroll: smooth glide when close to bottom; instant snap for large jumps / history resets
  const scrollToBottomOptimally = useCallback(
    (smooth = true) => {
      const el = scrollRef.current
      if (!el) return
      const distance = el.scrollHeight - el.scrollTop - el.clientHeight

      if (smooth && distance < 800 && !hasMoreAfter && !isViewingAroundWindow) {
        el.scrollTo({ top: el.scrollHeight, behavior: "smooth" })
      } else {
        el.scrollTop = el.scrollHeight
      }
    },
    [hasMoreAfter, isViewingAroundWindow],
  )

  // Auto-scroll to bottom on initial load / new bottom messages / pending uploads, preserve offset on prepending
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return

    if (isPrependingRef.current) {
      const newScrollHeight = el.scrollHeight
      const heightDiff = newScrollHeight - prevScrollHeightRef.current
      el.scrollTop = heightDiff
      isPrependingRef.current = false
    } else if (!hasMoreAfter) {
      const isInitial = prevMessagesLengthRef.current === 0
      const hasNewMessage = messages.length > prevMessagesLengthRef.current
      const lastMsg = hasNewMessage ? messages[messages.length - 1] : null
      const myId = currentUser?.id != null ? String(currentUser.id) : null
      const isOwnLatestMessage =
        Boolean(lastMsg) &&
        myId !== null &&
        String(lastMsg?.senderId ?? lastMsg?.sender?.accountId ?? "") === myId
      const isNearBottom =
        el.scrollHeight - el.scrollTop - el.clientHeight < 280
      if (
        isInitial ||
        isNearBottom ||
        isOwnLatestMessage ||
        pendingUpload ||
        shouldScrollBottomRef.current
      ) {
        scrollToBottomOptimally(!isInitial && !shouldScrollBottomRef.current)
        shouldScrollBottomRef.current = false
      }
    }
    prevMessagesLengthRef.current = messages.length
  }, [
    messages,
    currentUser?.id,
    typingUsers,
    pendingUpload,
    hasMoreAfter,
    scrollToBottomOptimally,
  ])

  // Scroll to and flash highlight target message when aroundId jump triggers
  useEffect(() => {
    if (!targetHighlightId) return

    const timer = setTimeout(() => {
      const element = document.getElementById(
        `chat-message-${targetHighlightId}`,
      )
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "center" })
        element.classList.add("chat-message-highlight")
        setTimeout(() => {
          element.classList.remove("chat-message-highlight")
          clearTargetHighlight?.()
        }, 2000)
      }
    }, 120)

    return () => clearTimeout(timer)
  }, [targetHighlightId, messages, clearTargetHighlight])

  // Smooth scroll and 2-second flash highlight for pinned messages / replies
  const handleJumpToMessage = useCallback(
    (messageId) => {
      const element = document.getElementById(`chat-message-${messageId}`)
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "center" })
        element.classList.add("chat-message-highlight")
        setTimeout(() => {
          element.classList.remove("chat-message-highlight")
        }, 2000)
      } else if (onJumpToMessage) {
        onJumpToMessage(messageId)
      } else {
        toast(
          t?.chat?.olderMessagePrompt ||
          "The message is older. Scroll up to load older messages.",
          {
            icon: "📌",
          },
        )
      }
    },
    [onJumpToMessage, t],
  )

  const handleScrollToBottom = useCallback(() => {
    shouldScrollBottomRef.current = true
    if ((hasMoreAfter || isViewingAroundWindow) && onResetToLatest) {
      onResetToLatest()
    }
    scrollToBottomOptimally(true)
    setShowScrollToBottom(false)
  }, [
    hasMoreAfter,
    isViewingAroundWindow,
    onResetToLatest,
    scrollToBottomOptimally,
  ])

  const handleSendMessage = useCallback(
    (text, file, extraOptions) => {
      shouldScrollBottomRef.current = true
      scrollToBottomOptimally(true)
      setShowScrollToBottom(false)
      return onSend?.(text, file, extraOptions)
    },
    [onSend, scrollToBottomOptimally],
  )

  const handleSendVoiceMessage = useCallback(
    (file, duration) => {
      shouldScrollBottomRef.current = true
      scrollToBottomOptimally(true)
      setShowScrollToBottom(false)
      return onSendVoice?.(file, duration)
    },
    [onSendVoice, scrollToBottomOptimally],
  )

  if (!conversation) {
    if (!isLoading) return null

    // Conversation metadata is still syncing (e.g. a freshly created group).
    // Keep the right pane occupied with the same frame instead of going blank.
    return (
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden bg-white dark:bg-[#1A1A1A] lg:border lg:border-border dark:lg:border-[#3F3F3F] lg:rounded-xl">
        <div className="flex items-center gap-4 px-4 h-[72px] border-b border-border dark:border-[#3F3F3F] shrink-0">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-32 rounded" />
            <Skeleton className="h-3 w-20 rounded" />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 min-h-0">
          <ChatMessagesSkeleton />
        </div>
      </div>
    )
  }

  // ── Render message list from grouped items hook ──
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
      if (item.type === "storyinterest") {
        return (
          <StoryInterestMessage
            key={item.id}
            message={item.message}
            sender={item.sender}
          />
        )
      }

      const msgId = Number(item.message.id || item.message.messageId)
      const isMsgPinned = pinnedIds.has(msgId)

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
          onPin={onPin}
          onUnpin={onUnpin}
          isPinned={isMsgPinned}
          canPin={canPin}
          conversationId={conversation?.id}
          onJumpToMessage={handleJumpToMessage}
          onRetryFailedMessage={onRetryFailedMessage}
          onDiscardFailedMessage={onDiscardFailedMessage}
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
      className="relative flex flex-col flex-1 min-w-0 overflow-hidden bg-white dark:bg-[#1A1A1A] lg:border lg:border-border dark:lg:border-[#3F3F3F] lg:rounded-xl"
    >
      {/* ── Full-Pane Drag & Drop Overlay (large, easy target for multi-file drops) ── */}
      {isDraggingFiles && !isLoading && (
        <div className="absolute inset-3 z-40 rounded-2xl border-2 border-dashed border-[#990011] dark:border-red-400 bg-white/92 dark:bg-[#1A1A1A]/92 backdrop-blur-xs flex flex-col items-center justify-center gap-3 p-6 text-center pointer-events-none shadow-lg">
          <div className="w-16 h-16 rounded-full bg-[#990011]/10 dark:bg-red-400/15 flex items-center justify-center">
            <UploadCloud
              size={34}
              className="text-[#990011] dark:text-red-400 animate-bounce"
            />
          </div>
          <p className="text-base font-bold text-[#990011] dark:text-red-400">
            {t?.chat?.dropFilesTitle || "Thả ảnh hoặc tệp vào đây để đính kèm"}
          </p>
          <p className="text-xs text-[#606060] dark:text-[#AAAAAA] max-w-xs">
            {t?.chat?.dropFilesHint ||
              "Hỗ trợ thả nhiều ảnh và tệp cùng lúc (tối đa 10 tệp · 25MB/tệp)"}
          </p>
        </div>
      )}
      {/* ── Chat Header ────────────────────────────── */}
      <ChatHeader
        conversation={conversation}
        onBack={onBack}
        backLabel={backLabel}
        onToggleInfo={onToggleInfo}
        onToggleSearch={onToggleSearch}
        onAddMembers={onAddMembers}
        onStartCall={isBlocked ? undefined : startCall}
        isSearchOpen={isSearchOpen}
        friendOnlineStatus={friendOnlineStatus}
      />

      {/* ── Active Call Banner (Group Calls Only) ─── */}
      {conversation?.isGroup && (
        <ActiveCallBanner
          conversationId={effectiveConversationId}
          isGroup={conversation?.isGroup}
          onJoinCall={joinCall}
          isCallModalOpen={isCallModalOpen}
        />
      )}

      {/* ── Pinned Message Banner ──────────────────── */}
      <PinnedMessageBar
        conversationId={effectiveConversationId}
        onJumpToMessage={handleJumpToMessage}
        canUnpin={canPin}
      />

      {/* ── Floating Jump-to-Unread Pill Button ────── */}
      <div className="relative w-full flex justify-center pointer-events-none">
        <AnimatePresence>
          {unreadDividerItem && !isUnreadBannerDismissed && (
            <FluentAnimation
              direction={unreadBadgeDirection === "up" ? "down" : "up"}
              distance={10}
              exit="fade"
              duration={0.2}
              className="!absolute top-3 z-20 pointer-events-auto"
            >
              <button
                type="button"
                onClick={handleJumpToUnread}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#990011] dark:bg-cath-red-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md hover:bg-[#7d000e] dark:hover:bg-red-700 transition-colors cursor-pointer"
              >
                {unreadBadgeDirection === "up" ? (
                  <ArrowUp size={14} className="shrink-0" />
                ) : (
                  <ArrowDown size={14} className="shrink-0" />
                )}
                <span>
                  {(
                    t?.chat?.jumpToUnread || "{{count}} tin nhắn chưa đọc"
                  ).replace("{{count}}", String(unreadDividerItem.count))}
                </span>
              </button>
            </FluentAnimation>
          )}
        </AnimatePresence>
      </div>

      {/* ── Messages ───────────────────────────────── */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain p-4 min-h-0"
      >
        {isLoading ? (
          <ChatMessagesSkeleton />
        ) : (
          <>
            <div className="flex-1" />

            {isLoadingMore && (
              <div className="flex items-center justify-center py-2 shrink-0">
                <Skeleton className="h-6 w-32 rounded-full" />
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

      {/* ── Compact Typing Indicator Bar (pinned above input, zero scroll bounce) ─ */}
      <TypingIndicatorBar
        typingUsers={typingUsers}
        conversation={conversation}
      />

      {/* ── Floating Jump to Bottom / Latest Button ─ */}
      <div className="relative w-full flex justify-center pointer-events-none">
        <AnimatePresence>
          {(showScrollToBottom || hasMoreAfter || isViewingAroundWindow) && (
            <FluentAnimation
              direction="up"
              distance={16}
              exit="fade"
              duration={0.2}
              className="!absolute -top-12 z-20 pointer-events-auto"
            >
              <IconButton
                variant="secondary"
                size="sm"
                onClick={handleScrollToBottom}
                innerClassName="shadow-md"
                title={
                  hasMoreAfter || isViewingAroundWindow
                    ? t?.chat?.jumpToLatest || "Tin nhắn mới nhất"
                    : t?.chat?.scrollToBottom || "Cuộn xuống"
                }
              >
                <ArrowDown size={20} className="text-cath-red-700 dark:text-red-400" />
              </IconButton>
            </FluentAnimation>
          )}
        </AnimatePresence>
      </div>

      {/* ── Input (or Blocked Banner for 1-1 chats) ── */}
      {isBlocked ? (
        <div className="px-4 py-3.5 border-t border-border dark:border-[#3F3F3F] bg-gray-50 dark:bg-[#1E1E1E] flex flex-wrap items-center justify-center gap-3 text-sm shrink-0">
          <div className="inline-flex items-center gap-2 text-[#606060] dark:text-[#AAAAAA]">
            <Ban size={16} className="shrink-0 text-[#990011] dark:text-red-400" />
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
              className="rounded-full border border-[#990011] dark:border-red-400 px-3.5 py-1 text-xs font-semibold text-[#990011] dark:text-red-400 hover:bg-[#990011]/5 dark:hover:bg-red-400/10 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {t?.chat?.userPanel?.unblockUser || "Bỏ chặn"}
            </button>
          )}
        </div>
      ) : (
        <ChatInput
          ref={chatInputRef}
          disableDropZone={true}
          value={inputValue}
          onChange={onInputChange}
          onSend={handleSendMessage}
          onSendVoice={handleSendVoiceMessage}
          onStartTyping={onStartTyping}
          onStopTyping={onStopTyping}
          replyingTo={replyingTo}
          onCancelReply={onCancelReply}
          disabled={isLoading}
          conversationId={conversation?.id}
          isGroup={conversation?.isGroup}
          participants={conversation?.participants || []}
        />
      )}
    </div>
  )
}

export default memo(ChatArea)
