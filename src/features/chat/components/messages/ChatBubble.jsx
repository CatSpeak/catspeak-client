import { memo, useState, useRef, useCallback, useMemo } from "react"
import { AlertCircle, RotateCcw, X as XIcon } from "lucide-react"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { useAuth } from "@/features/auth"
import Avatar from "@/shared/components/ui/Avatar"
import { getParticipantTheme } from "@/features/video-call/utils/participantTheme"
import FluentAnimation from "@/shared/components/ui/animations/FluentAnimation"
import ChatContextMenu from "./ChatContextMenu"
import ChatBubbleActions from "./ChatBubbleActions"
import ChatBubbleTyping from "./ChatBubbleTyping"
import ChatBubbleContent from "./ChatBubbleContent"
import ChatBubbleReadStatus from "./ChatBubbleReadStatus"
import MessageReactionBadges from "./MessageReactionBadges"
import ReactionDetailsModal from "../modals/ReactionDetailsModal"
import ForwardMessageModal from "../modals/ForwardMessageModal"
import { useGetConversationMembersQuery } from "@/store/api/social/conversationsApi"
import { useLanguage } from "@/shared/context/LanguageContext"
import toast from "react-hot-toast"

/**
 * ChatBubble — enhanced message bubble with reactions, inline editing, pin actions, and forward support.
 */
const ChatBubble = ({
  message,
  isOwn,
  isFirstInGroup,
  isLastInGroup,
  isLastMessageInChat = false,
  sender,
  isTyping = false,
  shouldAnimate = false,
  readByUsers = [],
  onReply,
  onDeleteForMe,
  onRecall,
  onEdit,
  onToggleReaction,
  onPin,
  onUnpin,
  isPinned = false,
  canPin = false,
  conversationId,
  isWidget = false,
  onJumpToMessage,
  onRetryFailedMessage,
  onDiscardFailedMessage,
}) => {
  const { t } = useLanguage()
  const { formatTime } = useTimezone()

  // Context menu & Popover states
  const [isContextMenuOpen, setIsContextMenuOpen] = useState(false)
  const [targetRect, setTargetRect] = useState(null)
  const [isReactionDetailsOpen, setIsReactionDetailsOpen] = useState(false)
  const [reactionDetailsEmoji, setReactionDetailsEmoji] = useState("all")
  const [isForwardOpen, setIsForwardOpen] = useState(false)

  // Inline editing state
  const [isEditing, setIsEditing] = useState(false)
  const [editValue, setEditValue] = useState("")
  const [isSavingEdit, setIsSavingEdit] = useState(false)

  const { user: currentUser } = useAuth()

  const effectiveConvId = conversationId || message?.conversationId
  const { data: rawMembers = [] } = useGetConversationMembersQuery(
    effectiveConvId,
    { skip: !effectiveConvId },
  )

  const knownNames = useMemo(() => {
    const list = Array.isArray(rawMembers)
      ? rawMembers
      : rawMembers?.data || rawMembers?.items || []
    const names = ["all", "tatca"]
    list.forEach((m) => {
      if (m.username) names.push(m.username)
      if (m.fullName) names.push(m.fullName)
      if (m.name) names.push(m.name)
    })
    if (sender?.name) names.push(sender.name)
    if (sender?.username) names.push(sender.username)
    if (currentUser?.username) names.push(currentUser.username)
    if (currentUser?.name) names.push(currentUser.name)
    if (currentUser?.fullName) names.push(currentUser.fullName)
    return Array.from(new Set(names.filter(Boolean)))
  }, [rawMembers, sender, currentUser])

  const isCurrentUserMentioned = useMemo(() => {
    if (isOwn) return false
    const myId = Number(currentUser?.id || currentUser?.accountId)
    const mentionedIds = (
      message?.mentionedAccountIds ||
      message?.MentionedAccountIds ||
      []
    ).map(Number)
    if (myId && mentionedIds.includes(myId)) return true

    const text = message?.content || message?.messageContent || ""
    if (/@all\b|@tatca\b/i.test(text)) return true
    if (
      currentUser?.username &&
      new RegExp(
        `@${currentUser.username.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
        "i",
      ).test(text)
    ) {
      return true
    }
    if (
      currentUser?.fullName &&
      new RegExp(
        `@${currentUser.fullName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
        "i",
      ).test(text)
    ) {
      return true
    }

    return false
  }, [isOwn, currentUser, message])

  const touchTimerRef = useRef(null)
  const rowRef = useRef(null)

  const maxWidthClass = isWidget ? "max-w-[70%]" : "max-w-[75%]"

  const optimisticStatus = message?._optimisticStatus || null
  const isOptimisticSending = optimisticStatus === "sending"
  const isOptimisticFailed = optimisticStatus === "failed"
  const isOptimisticPending = isOptimisticSending || isOptimisticFailed

  const isRecalled =
    message?.isRecalled ||
    message?.messageType === "Recalled" ||
    message?.content === "[Message Recalled]" ||
    message?.messageContent === "Tin nhắn đã bị thu hồi"

  // Check 30-minute window for editing text messages (disallow structured cards)
  const msgTypeLower = String(message?.messageType || "").toLowerCase()
  const rawMsgText = String(message?.content || message?.messageContent || "").trim()
  const isStructuredCard =
    ["contact", "8", "poll", "9", "reminder", "10", "reminderdue", "11"].includes(msgTypeLower) ||
    (rawMsgText.startsWith("{") &&
      (rawMsgText.includes('"type":"contact"') ||
        rawMsgText.includes('"type":"poll"') ||
        rawMsgText.includes('"type":"reminder"') ||
        rawMsgText.includes('"type":"reminderdue"')))
  const msgTime = message?.timestamp ? new Date(message.timestamp).getTime() : 0
  const isWithinEditWindow = Date.now() - msgTime < 30 * 60 * 1000
  const canEdit =
    isOwn &&
    !isRecalled &&
    !isStructuredCard &&
    !message?.mediaUrl &&
    isWithinEditWindow &&
    Boolean(onEdit)

  const handleStartEdit = useCallback(() => {
    setIsEditing(true)
    setEditValue(message?.content || message?.messageContent || "")
  }, [message])

  const handleCancelEdit = useCallback(() => {
    setIsEditing(false)
    setEditValue("")
  }, [])

  const handleSaveEdit = useCallback(async () => {
    const trimmed = editValue.trim()
    if (!trimmed || trimmed === (message?.content || message?.messageContent)) {
      setIsEditing(false)
      return
    }

    setIsSavingEdit(true)
    try {
      if (onEdit) {
        await onEdit(message, trimmed)
      }
      setIsEditing(false)
      toast.success(t?.chat?.editedSuccess || "Message edited")
    } catch (err) {
      console.error("Failed to edit message:", err)
      toast.error(t?.chat?.editFailed || "Failed to edit message")
    } finally {
      setIsSavingEdit(false)
    }
  }, [editValue, message, onEdit, t])

  const handleContextMenu = (e) => {
    if (isRecalled || isEditing || isOptimisticPending) return
    e.preventDefault()
    if (rowRef.current) {
      setTargetRect(rowRef.current.getBoundingClientRect())
    }
    setIsContextMenuOpen(true)
  }

  const handleTouchStart = () => {
    if (isRecalled || isEditing || isOptimisticPending) return
    touchTimerRef.current = setTimeout(() => {
      if (rowRef.current) {
        setTargetRect(rowRef.current.getBoundingClientRect())
      }
      setIsContextMenuOpen(true)
    }, 400)
  }

  const handleTouchEnd = () => {
    if (touchTimerRef.current) {
      clearTimeout(touchTimerRef.current)
    }
  }

  if (isTyping) {
    return <ChatBubbleTyping sender={sender} />
  }

  // System message fallback
  if (String(message?.messageType || "").toLowerCase() === "system") {
    return (
      <div className="flex justify-center my-3 px-4 w-full">
        <span className="bg-[#E5E5E5]/60 text-[#606060] dark:bg-zinc-800 dark:text-zinc-400 text-xs px-3.5 py-1.5 rounded-full font-medium shadow-xs text-center border border-border/40 max-w-[85%] break-words">
          {message.content || message.messageContent}
        </span>
      </div>
    )
  }

  const marginTop = isFirstInGroup ? "mt-4" : "mt-1"
  const avatarSrc = sender?.avatar || sender?.avatarImageUrl || sender?.avatarUrl

  // Normalize read receipts so every renderer gets the same shape: some
  // realtime payloads only carry `avatarImageUrl`/`avatarUrl`, and an
  // `accountId` instead of `id`.
  const readers = (Array.isArray(readByUsers) ? readByUsers : []).map(
    (reader, index) => ({
      ...reader,
      id: reader?.id ?? reader?.accountId ?? index,
      name: reader?.name || reader?.username || "User",
      avatar:
        reader?.avatar ||
        reader?.avatarImageUrl ||
        reader?.avatarUrl ||
        null,
    }),
  )

  const bubbleNode = (
    <div
      className={`${
        isCurrentUserMentioned
          ? "ring-2 ring-amber-500/80 shadow-[0_0_12px_rgba(245,158,11,0.25)] rounded-2xl"
          : ""
      } ${isOptimisticSending ? "opacity-70" : ""} ${
        isOptimisticFailed ? "ring-1 ring-red-500/70 rounded-2xl" : ""
      } transition-all`}
    >
      <ChatBubbleContent
        message={message}
        isOwn={isOwn}
        currentUserName={currentUser?.username}
        knownNames={knownNames}
        isEditing={isEditing}
        editValue={editValue}
        onEditChange={setEditValue}
        onSaveEdit={handleSaveEdit}
        onCancelEdit={handleCancelEdit}
        isSavingEdit={isSavingEdit}
        onJumpToMessage={onJumpToMessage}
      />
    </div>
  )

  const avatarNode =
    !isOwn && isLastInGroup ? (
      <Avatar
        size={40}
        name={sender?.name || sender?.username}
        src={avatarSrc}
        className={
          getParticipantTheme(
            sender?.id || sender?.accountId || sender?.name || "",
          ).avatarClass
        }
      />
    ) : null

  const rowNode = (
    <div
      className={`flex ${
        isOwn ? "flex-row-reverse" : "flex-row"
      } items-end gap-2 w-full`}
    >
      {!isOwn && <div className="w-10 shrink-0">{avatarNode}</div>}
      <div className={`relative ${maxWidthClass} w-fit`}>{bubbleNode}</div>
    </div>
  )

  const isPollOrReminderCard =
    !isRecalled &&
    (["poll", "9", "reminder", "10"].includes(msgTypeLower) ||
      (rawMsgText.startsWith("{") &&
        (rawMsgText.includes('"type":"poll"') ||
          rawMsgText.includes('"type":"reminder"'))))

  const messageId = message?.id || message?.messageId

  if (isPollOrReminderCard) {
    return (
      <div
        id={messageId ? `chat-message-${messageId}` : undefined}
        className={`${marginTop} flex flex-col items-center group relative w-[calc(100%+2rem)] -mx-4 px-4 py-1.5 scroll-mt-24 transition-all duration-300`}
        onContextMenu={handleContextMenu}
      >
        <div className="mb-1 flex items-center gap-1.5 text-[11px] text-[#606060] dark:text-[#AAAAAA]">
          <span className="font-semibold text-gray-800 dark:text-neutral-200">
            {isOwn ? t?.chat?.you || "Bạn" : sender?.name || sender?.username}
          </span>
          <span>·</span>
          <span>{formatTime(message.timestamp || message.createDate)}</span>
        </div>

        <div ref={rowRef} className="relative w-full sm:w-[80%] max-w-[520px]">
          {bubbleNode}
        </div>

        <MessageReactionBadges
          reactions={message?.reactions}
          onViewDetails={(emoji) => {
            setReactionDetailsEmoji(emoji || "all")
            setIsReactionDetailsOpen(true)
          }}
          isOwn={false}
        />

        <ChatContextMenu
          isOpen={isContextMenuOpen}
          onClose={() => setIsContextMenuOpen(false)}
          message={message}
          isOwn={isOwn}
          targetRect={targetRect}
          rowElement={rowNode}
          onReply={onReply}
          onEdit={handleStartEdit}
          canEdit={false}
          onForward={() => setIsForwardOpen(true)}
          onPin={onPin}
          onUnpin={onUnpin}
          isPinned={isPinned}
          canPin={canPin}
          onReact={onToggleReaction}
          onDeleteForMe={onDeleteForMe}
          onRecall={onRecall}
        />

        <ReactionDetailsModal
          open={isReactionDetailsOpen}
          onClose={() => setIsReactionDetailsOpen(false)}
          message={message}
          conversationId={conversationId || message?.conversationId}
          initialEmoji={reactionDetailsEmoji}
        />

        <ForwardMessageModal
          open={isForwardOpen}
          onClose={() => setIsForwardOpen(false)}
          message={message}
        />
      </div>
    )
  }

  return (
    <div
      id={messageId ? `chat-message-${messageId}` : undefined}
      className={`${marginTop} flex flex-col ${
        isOwn ? "items-end" : "items-start"
      } group relative w-[calc(100%+2rem)] -mx-4 px-4 scroll-mt-24 transition-all duration-300`}
    >
      {/* Header with Sender Name + Timestamp */}
      {isFirstInGroup && (
        <div
          className={`flex items-baseline gap-1 text-sm ${
            isOwn ? "" : "pl-[48px]"
          }`}
        >
          <span className="font-semibold text-gray-900 dark:text-white">
            {isOwn ? t?.chat?.you || "You" : sender?.name || sender?.username}
          </span>

          <span className="text-xs text-[#606060] dark:text-[#AAAAAA]">
            {formatTime(message.timestamp || message.createDate)}
          </span>
        </div>
      )}

      {/* Row with Avatar & Message Bubble */}
      <div
        ref={rowRef}
        className={`flex ${
          isOwn ? "flex-row-reverse" : "flex-row"
        } items-end gap-2 w-full select-none cursor-pointer`}
        onContextMenu={handleContextMenu}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchMove={handleTouchEnd}
      >
        {!isOwn && <div className="w-10 shrink-0">{avatarNode}</div>}

        <div
          className={`${maxWidthClass} w-fit flex flex-col ${
            isOwn ? "items-end" : "items-start"
          }`}
        >
          {/* Message bubble + Actions wrapper (so actions align ONLY to the bubble) */}
          <div className="relative w-fit max-w-full">
            {shouldAnimate ? (
              <FluentAnimation
                direction={isOwn ? "left" : "right"}
                distance={24}
                duration={0.25}
                className="w-fit max-w-full"
              >
                {bubbleNode}
              </FluentAnimation>
            ) : (
              bubbleNode
            )}

            {/* Action Popover Icons */}
            {!isRecalled && !isEditing && !isOptimisticPending && (
              <ChatBubbleActions
                isOwn={isOwn}
                onReact={
                  onToggleReaction
                    ? (emoji) => onToggleReaction(message, emoji)
                    : undefined
                }
                onReply={onReply}
                onEdit={handleStartEdit}
                canEdit={canEdit}
                onForward={() => setIsForwardOpen(true)}
                onPin={onPin}
                onUnpin={onUnpin}
                isPinned={isPinned}
                canPin={canPin}
                onDeleteForMe={onDeleteForMe}
                onRecall={onRecall}
                message={message}
                isWidget={isWidget}
              />
            )}
          </div>

          {/* Optimistic Sending / Failed Status Bar */}
          {isOptimisticSending && (
            <span className="mt-1 text-[11px] text-[#606060] dark:text-[#AAAAAA] select-none">
              {t?.chat?.sending || "Đang gửi..."}
            </span>
          )}

          {isOptimisticFailed && (
            <div className="mt-1 flex items-center gap-2 text-xs text-red-600 dark:text-red-400 select-none">
              <span className="inline-flex items-center gap-1 font-medium">
                <AlertCircle size={12} className="shrink-0" />
                {t?.chat?.sendFailed || "Gửi thất bại"}
              </span>
              {onRetryFailedMessage && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onRetryFailedMessage(message)
                  }}
                  className="inline-flex items-center gap-1 font-semibold underline hover:text-red-700 dark:hover:text-red-300 cursor-pointer"
                >
                  <RotateCcw size={11} />
                  {t?.chat?.retry || "Thử lại"}
                </button>
              )}
              {onDiscardFailedMessage && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onDiscardFailedMessage(message)
                  }}
                  className="inline-flex items-center gap-0.5 text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-neutral-200 cursor-pointer"
                >
                  <XIcon size={11} />
                  {t?.chat?.discardFailed || "Hủy"}
                </button>
              )}
            </div>
          )}

          {/* Reaction Badges */}
          {!isRecalled && !isOptimisticPending && (
            <MessageReactionBadges
              reactions={message?.reactions}
              onViewDetails={(emoji) => {
                setReactionDetailsEmoji(emoji || "all")
                setIsReactionDetailsOpen(true)
              }}
              isOwn={isOwn}
            />
          )}
        </div>
      </div>

      {/* Context Menu Overlay */}
      {!isRecalled && !isEditing && !isOptimisticPending && (
        <ChatContextMenu
          isOpen={isContextMenuOpen}
          onClose={() => setIsContextMenuOpen(false)}
          message={message}
          isOwn={isOwn}
          targetRect={targetRect}
          rowElement={rowNode}
          onReply={onReply}
          onEdit={handleStartEdit}
          canEdit={canEdit}
          onForward={() => setIsForwardOpen(true)}
          onPin={onPin}
          onUnpin={onUnpin}
          isPinned={isPinned}
          canPin={canPin}
          onReact={onToggleReaction}
          onDeleteForMe={onDeleteForMe}
          onRecall={onRecall}
        />
      )}

      {/* Read Status for latest message */}
      {!isOptimisticPending && (
        <ChatBubbleReadStatus
          isLastMessageInChat={isLastMessageInChat}
          readers={readers}
          isOwn={isOwn}
        />
      )}

      {/* ── Reaction Details Modal ─────────────────── */}
      <ReactionDetailsModal
        open={isReactionDetailsOpen}
        onClose={() => setIsReactionDetailsOpen(false)}
        message={message}
        conversationId={conversationId || message?.conversationId}
        initialEmoji={reactionDetailsEmoji}
      />

      {/* ── Forward Message Modal ──────────────────── */}
      <ForwardMessageModal
        open={isForwardOpen}
        onClose={() => setIsForwardOpen(false)}
        message={message}
      />
    </div>
  )
}

export default memo(ChatBubble)
