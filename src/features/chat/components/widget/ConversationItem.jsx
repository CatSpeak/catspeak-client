import React from "react"
import { useSelector } from "react-redux"
import { BellOff } from "lucide-react"
import Avatar from "@/shared/components/ui/Avatar"
import ListItem from "@/shared/components/ui/ListItem"
import GroupAvatar from "../GroupAvatar"
import { getParticipantTheme } from "@/features/video-call/utils/participantTheme"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { selectUnreadForConversation } from "@/store/slices/notificationSlice"
import { useAuth } from "@/features/auth"
import { useConversationDraft } from "../../utils/chatDraftStorage"

const ConversationItem = ({
  conversation,
  currentUser,
  friendOnlineStatus,
  isSelected = false,
  onClick,
}) => {
  const { t } = useLanguage()
  const { user } = useAuth()
  const { formatRelative } = useTimezone()

  const currentUserId = currentUser?.id ?? user?.accountId
  const sourceAccountId =
    currentUser?.sourceAccountId ?? user?.sourceAccountId ?? null

  const isGroup = conversation?.isGroup
  const name = isGroup
    ? conversation.groupName || conversation.name
    : conversation?.friend?.fullName ||
      conversation?.friend?.username ||
      t?.chat?.unknownUser ||
      t?.messages?.unknownUser ||
      "Unknown User"

  const avatarSrc =
    conversation?.friend?.avatarImageUrl || conversation?.friend?.avatar || null

  const unreadCountRedux = useSelector(
    selectUnreadForConversation(conversation?.conversationId),
  )
  const unreadCount = conversation?.unreadCount ?? unreadCountRedux
  const draftText = useConversationDraft(
    conversation?.conversationId ?? conversation?.id,
  )
  const showDraftPreview = Boolean(draftText?.trim()) && !isSelected

  // Build last message preview string matching backend MessageType spec
  let preview = ""
  if (
    conversation?.lastMessage !== undefined ||
    conversation?.lastMessageType !== undefined ||
    conversation?.lastMessageTime !== undefined
  ) {
    const typeVal = conversation?.lastMessageType
    const typeStr = String(typeVal ?? "").toLowerCase()
    const isSystemMessage = typeStr === "system" || typeVal === 4
    const rawMsg = conversation?.lastMessage || ""

    const senderId =
      conversation?.lastMessageSenderId != null
        ? Number(conversation.lastMessageSenderId)
        : null
    const myId = currentUserId != null ? Number(currentUserId) : null
    const sourceId = sourceAccountId != null ? Number(sourceAccountId) : null
    const isOwn =
      senderId != null &&
      ((myId != null && senderId === myId) ||
        (sourceId != null && senderId === sourceId))

    let senderName = ""
    if (isGroup && conversation?.participants && senderId != null && !isOwn) {
      const sender = conversation.participants.find(
        (p) => Number(p.accountId || p.id) === senderId,
      )
      if (sender) {
        senderName = sender.fullName || sender.username || sender.name || ""
      }
    }

    const hasText = rawMsg.trim().length > 0
    const textPrefix = isOwn
      ? `${t?.chat?.you || t?.you || "You"}: `
      : senderName
        ? `${senderName}: `
        : ""

    const isContactMessage =
      typeStr === "contact" ||
      typeVal === 8 ||
      (rawMsg.trim().startsWith("{") && rawMsg.includes('"type":"contact"'))

    const isPollMessage =
      typeStr === "poll" ||
      typeVal === 9 ||
      (rawMsg.trim().startsWith("{") && rawMsg.includes('"type":"poll"'))

    const isReminderDueMessage =
      typeStr === "reminderdue" ||
      typeStr === "reminder_due" ||
      typeVal === 11 ||
      (rawMsg.trim().startsWith("{") && rawMsg.includes('"type":"reminderdue"'))

    const isReminderMessage =
      !isReminderDueMessage &&
      (typeStr === "reminder" ||
        typeVal === 10 ||
        (rawMsg.trim().startsWith("{") && rawMsg.includes('"type":"reminder"')))

    if (isReminderDueMessage) {
      let title = ""
      try {
        const parsed = JSON.parse(rawMsg)
        title = parsed?.title || ""
      } catch {
        title = ""
      }
      const localized = t?.chat?.reminder?.dueAlertPrefix || "Đã đến giờ nhắc hẹn"
      preview = title ? `${localized}: ${title}` : localized
    } else if (isSystemMessage) {
      const duePrefix = "Đã đến giờ nhắc hẹn:"
      if (rawMsg.startsWith(duePrefix)) {
        const body = rawMsg.slice(duePrefix.length).trim()
        const localized = t?.chat?.reminder?.dueAlertPrefix || "Đã đến giờ nhắc hẹn"
        preview = body ? `${localized}: ${body}` : localized
      } else {
        preview = rawMsg
      }
    } else if (
      typeStr === "recalled" ||
      typeVal === 5 ||
      rawMsg === "Tin nhắn đã bị thu hồi" ||
      rawMsg === "[Message Recalled]"
    ) {
      preview = isOwn
        ? t?.chat?.youRecalledMessage || "Bạn đã thu hồi một tin nhắn"
        : senderName
          ? t?.chat?.userRecalledMessage
            ? t.chat.userRecalledMessage.replace("{{name}}", senderName)
            : `${senderName} đã thu hồi một tin nhắn`
          : t?.chat?.recalledMessage || "Tin nhắn đã bị thu hồi"
    } else if (isContactMessage) {
      preview = isOwn
        ? t?.chat?.youSentContact || "Bạn đã chia sẻ một liên hệ"
        : senderName
          ? t?.chat?.userSentContact
            ? t.chat.userSentContact.replace("{{name}}", senderName)
            : `${senderName} đã chia sẻ một liên hệ`
          : t?.chat?.sentContact || "Đã chia sẻ một liên hệ"
    } else if (isPollMessage) {
      let question = ""
      try {
        const parsed = JSON.parse(rawMsg)
        question = parsed?.question || ""
      } catch {
        question = ""
      }
      const label = t?.chat?.poll?.badge || "Bình chọn"
      preview = textPrefix + (question ? `${label}: ${question}` : label)
    } else if (isReminderMessage) {
      let title = ""
      try {
        const parsed = JSON.parse(rawMsg)
        title = parsed?.title || ""
      } catch {
        title = ""
      }
      const label = t?.chat?.reminder?.badge || "Nhắc hẹn"
      preview = textPrefix + (title ? `${label}: ${title}` : label)
    } else if (hasText) {
      // If there is text attached with media/file or plain text, prioritize the text
      preview = textPrefix + rawMsg
    } else if (typeStr === "picture" || typeStr === "image" || typeVal === 1) {
      preview = isOwn
        ? t?.chat?.youSentImage || "Bạn đã gửi một hình ảnh"
        : senderName
          ? t?.chat?.userSentImage
            ? t.chat.userSentImage.replace("{{name}}", senderName)
            : `${senderName} đã gửi một hình ảnh`
          : t?.chat?.sentImage || "Đã gửi một hình ảnh"
    } else if (typeStr === "video" || typeVal === 2) {
      preview = isOwn
        ? t?.chat?.youSentVideo || "Bạn đã gửi một video"
        : senderName
          ? t?.chat?.userSentVideo
            ? t.chat.userSentVideo.replace("{{name}}", senderName)
            : `${senderName} đã gửi một video`
          : t?.chat?.sentVideo || "Đã gửi một video"
    } else if (typeStr === "file" || typeStr === "document" || typeVal === 3) {
      preview = isOwn
        ? t?.chat?.youSentFile || "Bạn đã gửi một tệp"
        : senderName
          ? t?.chat?.userSentFile
            ? t.chat.userSentFile.replace("{{name}}", senderName)
            : `${senderName} đã gửi một tệp`
          : t?.chat?.sentFile || "Đã gửi một tệp"
    } else {
      preview = textPrefix + rawMsg
    }
  }

  const reduxFriendOnlineStatus = useSelector(
    (state) => state.notification?.friendOnlineStatus || {},
  )
  const onlineStatusMap = friendOnlineStatus || reduxFriendOnlineStatus
  const friendId = conversation?.friend?.accountId
  const isOnline =
    !isGroup &&
    friendId &&
    (onlineStatusMap[friendId] ?? conversation?.friend?.isOnline ?? false)

  const friendTheme = getParticipantTheme(
    conversation?.friend?.accountId || conversation?.friend?.username || "",
  )

  const timestamp = conversation?.lastMessageTime || conversation?.createDate

  const leftContent = (
    <div className="relative shrink-0">
      {isGroup ? (
        <GroupAvatar conversation={conversation} size={40} />
      ) : (
        <>
          <Avatar
            size={40}
            src={avatarSrc}
            name={name}
            alt={name}
            className={friendTheme.avatarClass}
          />
          {isOnline && (
            <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-green-500 border-2 border-white dark:border-[#1A1A1A]" />
          )}
        </>
      )}
    </div>
  )

  const rightContent = (
    <div className="flex flex-col items-end gap-1.5 justify-center shrink-0">
      <span
        className={`text-xs ${
          unreadCount > 0
            ? "font-medium text-gray-800 dark:text-gray-200"
            : "text-secondary dark:text-[#AAAAAA]"
        }`}
      >
        {formatRelative(timestamp)}
      </span>
      {unreadCount > 0 ? (
        <span
          className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#990011] dark:bg-cath-red-700 px-1 text-[10px] font-bold text-white shadow-xs"
          title={`${unreadCount}`}
        >
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      ) : (
        <div className="h-4" />
      )}
    </div>
  )

  return (
    <ListItem
      onClick={onClick}
      selected={isSelected}
      lines={2}
      leftContent={leftContent}
      rightContent={rightContent}
      className={
        isSelected
          ? "px-2 [&>div]:rounded-xl"
          : "px-2 [&>div]:rounded-xl"
      }
      contentClassName={
        isSelected
          ? "!bg-[#990011]/10 dark:!bg-[#990011]/25 hover:!bg-[#990011]/15 dark:hover:!bg-[#990011]/30"
          : ""
      }
    >
      <span className="flex items-center gap-1.5 min-w-0">
        <span
          className={`truncate ${
            unreadCount > 0
              ? "font-semibold text-gray-900 dark:text-white"
              : "font-medium text-gray-900 dark:text-gray-100"
          }`}
        >
          {name}
        </span>
        {conversation?.isMuted && (
          <BellOff
            size={13}
            className="shrink-0 text-neutral-400 dark:text-neutral-500"
            aria-label={t?.chat?.userPanel?.muteNotifications || "Muted"}
          />
        )}
      </span>
      <span
        className={`text-sm truncate ${
          showDraftPreview
            ? "text-secondary dark:text-[#AAAAAA]"
            : unreadCount > 0
              ? "font-semibold text-[#990011] dark:text-red-400"
              : "text-secondary dark:text-[#AAAAAA]"
        }`}
      >
        {showDraftPreview ? (
          <>
            <span className="font-semibold text-[#990011] dark:text-red-400">
              {t?.chat?.draftLabel || "Bản nháp"}:{" "}
            </span>
            {draftText.trim()}
          </>
        ) : (
          preview ||
          t?.chat?.noMessages ||
          t?.messages?.noMessages ||
          "No messages yet"
        )}
      </span>
    </ListItem>
  )
}

ConversationItem.displayName = "ConversationItem"

export default React.memo(ConversationItem)
