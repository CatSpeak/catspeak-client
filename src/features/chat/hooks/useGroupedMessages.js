import { useMemo, useState } from "react"
import { useTimezone } from "@/shared/hooks/useTimezone"

const getDateKeyInTz = (dateStr, tz) => {
  if (!dateStr) return ""
  const normalizedStr = typeof dateStr === "string" && dateStr.includes("T") && !dateStr.endsWith("Z") && !dateStr.includes("+")
    ? `${dateStr}Z`
    : dateStr
  const d = new Date(normalizedStr)
  if (isNaN(d.getTime())) return ""
  return d.toLocaleDateString("en-CA", { timeZone: tz || "Asia/Ho_Chi_Minh" })
}

/**
 * useGroupedMessages — processes messages and groups them with date separators
 * and metadata (isFirstInGroup, isLastInGroup, shouldAnimate, resolved sender).
 *
 * Returns a structured list of date separators and message item objects.
 */
export const useGroupedMessages = ({
  messages = [],
  currentUser,
  conversation,
  isLoading,
  userTimeZone: propTz = null,
  unreadCountAtOpen = 0,
}) => {
  const { userTimeZone: hookTz } = useTimezone()
  const userTimeZone = propTz || hookTz
  const [initialMessageIds, setInitialMessageIds] = useState(() => new Set())
  const [prevConversationId, setPrevConversationId] = useState(null)

  const currentConvId = conversation?.id || null
  if (currentConvId !== prevConversationId) {
    setPrevConversationId(currentConvId)
    setInitialMessageIds(new Set(isLoading ? [] : messages.map((m) => m.id)))
  } else if (!isLoading && initialMessageIds.size === 0 && messages.length > 0) {
    setInitialMessageIds(new Set(messages.map((m) => m.id)))
  }

  return useMemo(() => {
    if (!conversation) return []

    const groupedItems = []
    let prevDate = null
    const isGroup = conversation.isGroup
    const otherUser = conversation.friend
    const FIVE_MIN = 5 * 60 * 1000

    const getMessageTypeStr = (m) => String(m?.messageType || "").toLowerCase()
    const isSystemLikeType = (typeStr) =>
      typeStr === "system" ||
      typeStr === "reminderdue" ||
      typeStr === "reminder_due"

    let lastNonSystemMsgIndex = -1
    for (let i = messages.length - 1; i >= 0; i--) {
      if (!isSystemLikeType(getMessageTypeStr(messages[i]))) {
        lastNonSystemMsgIndex = i
        break
      }
    }

    // Locate the first unread incoming message when opening a conversation with unread messages
    let firstUnreadIndex = -1
    let resolvedUnreadCount = 0
    if (unreadCountAtOpen > 0 && messages.length > 0) {
      const myIdCheck = Number(currentUser?.id)
      const sourceIdCheck =
        currentUser?.sourceAccountId != null
          ? Number(currentUser.sourceAccountId)
          : null
      let incomingFound = 0
      for (let i = messages.length - 1; i >= 0; i--) {
        const m = messages[i]
        const mType = getMessageTypeStr(m)
        if (mType === "system") continue
        const sId = m.senderId ?? m.sender?.accountId
        const isReminderDue =
          mType === "reminderdue" || mType === "reminder_due"
        const isMine =
          !isReminderDue &&
          (Number(sId) === myIdCheck ||
            (sourceIdCheck != null && Number(sId) === sourceIdCheck))
        if (isMine) break
        incomingFound++
        firstUnreadIndex = i
        if (incomingFound >= unreadCountAtOpen) break
      }
      resolvedUnreadCount = incomingFound
    }

    for (let i = 0; i < messages.length; i++) {
      const msg = messages[i]
      const msgTimestamp = msg.timestamp || msg.createDate
      const msgSenderId = msg.senderId ?? msg.sender?.accountId
      const msgId = msg.id || msg.messageId
      const msgDate = getDateKeyInTz(msgTimestamp, userTimeZone)

      const prevMsg = i > 0 ? messages[i - 1] : null
      const nextMsg = i < messages.length - 1 ? messages[i + 1] : null

      const prevTimestamp = prevMsg?.timestamp || prevMsg?.createDate
      const nextTimestamp = nextMsg?.timestamp || nextMsg?.createDate
      const prevSenderId = prevMsg?.senderId ?? prevMsg?.sender?.accountId
      const nextSenderId = nextMsg?.senderId ?? nextMsg?.sender?.accountId

      // Date separator
      if (msgDate !== prevDate) {
        groupedItems.push({
          type: "date",
          id: `date-${msgDate}`,
          timestamp: msgTimestamp,
        })
        prevDate = msgDate
      }

      // Unread messages divider right before the first unread incoming message
      const isAtUnreadBoundary =
        firstUnreadIndex !== -1 && i === firstUnreadIndex && resolvedUnreadCount > 0
      if (isAtUnreadBoundary) {
        groupedItems.push({
          type: "unread-divider",
          id: "unread-divider",
          count: resolvedUnreadCount,
        })
      }

      const msgTypeStr = getMessageTypeStr(msg)

      // System & ReminderDue messages handling (centered alert/system row)
      if (isSystemLikeType(msgTypeStr)) {
        groupedItems.push({
          type: "system",
          id: msgId,
          message: msg,
          timestamp: msgTimestamp,
        })
        continue
      }

      // StoryInterest messages handling (messageType 6 or "storyinterest")
      const isStoryInterest = msgTypeStr === "storyinterest"

      if (isStoryInterest) {
        // Resolve sender so the card can show avatar + name
        const siSenderId = msg.sender?.accountId ?? msg.senderId
        const myId = Number(currentUser?.id)
        const sourceId =
          currentUser?.sourceAccountId != null
            ? Number(currentUser.sourceAccountId)
            : null
        const siIsOwn =
          Number(siSenderId) === myId ||
          (sourceId != null && Number(siSenderId) === sourceId)
        const siSender = siIsOwn
          ? {
              id: currentUser?.id || currentUser?.accountId,
              name: currentUser?.fullName || currentUser?.name || currentUser?.username,
              avatar: currentUser?.avatar || currentUser?.avatarImageUrl,
              ...msg.sender,
            }
          : !isGroup && otherUser && otherUser.accountId === siSenderId
            ? {
                id: otherUser.accountId,
                name: otherUser.fullName || otherUser.username,
                avatar: otherUser.avatarImageUrl,
                ...msg.sender,
              }
            : (() => {
                const p = conversation.participants?.find(
                  (part) =>
                    Number(part.accountId || part.id) === Number(siSenderId),
                )
                return p
                  ? {
                      id: p.accountId || p.id,
                      name: p.fullName || p.username || p.name,
                      avatar: p.avatarImageUrl || p.avatar,
                      ...msg.sender,
                    }
                  : {
                      id: msg.sender?.accountId || siSenderId,
                      name: msg.sender?.fullName || msg.sender?.username || msg.sender?.name || "User",
                      avatar: msg.sender?.avatarImageUrl || msg.sender?.avatar,
                      ...msg.sender,
                    }
              })()

        groupedItems.push({
          type: "storyinterest",
          id: msgId,
          message: msg,
          sender: siSender,
          timestamp: msgTimestamp,
        })
        continue
      }


      // Grouping: same sender within 5 minutes on the same date in user's timezone
      const isSameSenderAsPrev =
        prevMsg &&
        !isSystemLikeType(getMessageTypeStr(prevMsg)) &&
        prevSenderId === msgSenderId &&
        new Date(msgTimestamp) - new Date(prevTimestamp) < FIVE_MIN &&
        getDateKeyInTz(msgTimestamp, userTimeZone) ===
          getDateKeyInTz(prevTimestamp, userTimeZone)

      const isSameSenderAsNext =
        nextMsg &&
        !isSystemLikeType(getMessageTypeStr(nextMsg)) &&
        nextSenderId === msgSenderId &&
        new Date(nextTimestamp) - new Date(msgTimestamp) < FIVE_MIN &&
        getDateKeyInTz(msgTimestamp, userTimeZone) ===
          getDateKeyInTz(nextTimestamp, userTimeZone)

      const isFirstInGroup = !isSameSenderAsPrev || isAtUnreadBoundary
      const isLastInGroup = !isSameSenderAsNext
      const myId = Number(currentUser?.id)
      const sourceId =
        currentUser?.sourceAccountId != null
          ? Number(currentUser.sourceAccountId)
          : null
      const isOwn =
        Number(msgSenderId) === myId ||
        (sourceId != null && Number(msgSenderId) === sourceId)
      const isLastMessageInChat = i === lastNonSystemMsgIndex

      // Resolve sender info
      const sender = isOwn
        ? {
            id: currentUser?.id || currentUser?.accountId,
            name: currentUser?.fullName || currentUser?.name || currentUser?.username,
            avatar: currentUser?.avatar || currentUser?.avatarImageUrl || msg.sender?.avatarImageUrl,
            ...msg.sender,
          }
        : !isGroup && otherUser && otherUser.accountId === msgSenderId
          ? {
              id: otherUser.accountId,
              name: otherUser.fullName || otherUser.username,
              avatar: otherUser.avatarImageUrl,
              ...msg.sender,
            }
          : (() => {
              const p = conversation.participants?.find(
                (part) => Number(part.accountId || part.id) === Number(msgSenderId),
              )
              return p
                ? {
                    id: p.accountId || p.id,
                    name: p.fullName || p.username || p.name,
                    avatar: p.avatarImageUrl || p.avatar,
                    ...msg.sender,
                  }
                : {
                    id: msg.sender?.accountId || msgSenderId,
                    name: msg.sender?.fullName || msg.sender?.username || msg.sender?.name || "User",
                    avatar: msg.sender?.avatarImageUrl || msg.sender?.avatar,
                    ...msg.sender,
                  }
            })()

      const shouldAnimate = !initialMessageIds.has(msgId)

      // Resolve users who have read this message (supported across all messages for real-time stacked avatars)
      let readByUsers = []
      const rawReaders = Array.isArray(msg.readByUsers) ? msg.readByUsers : []
      const currentMyId = Number(currentUser?.id || currentUser?.accountId)

      if (rawReaders.length > 0) {
        readByUsers = rawReaders
          .filter((r) => Number(r.accountId || r.id) !== currentMyId)
          .map((r) => ({
            id: r.accountId || r.id,
            name: r.username || r.name || "User",
            avatar: r.avatarImageUrl || r.avatar || null,
          }))
      } else if (isLastMessageInChat) {
        if (isGroup) {
          const participants = conversation.participants || []
          const readIds = Array.isArray(msg.readByAccountIds)
            ? msg.readByAccountIds.map(Number)
            : []
          readByUsers = participants
            .filter((p) => {
              const pId = Number(p.accountId || p.id)
              return (
                pId !== currentMyId &&
                pId !== Number(msgSenderId) &&
                readIds.includes(pId)
              )
            })
            .map((p) => ({
              id: p.accountId || p.id,
              name: p.username || p.name || "User",
              avatar: p.avatarImageUrl || p.avatar || null,
            }))
        } else if (isOwn && otherUser) {
          const isRead =
            msg.isRead ||
            (Array.isArray(msg.readByAccountIds) &&
              msg.readByAccountIds
                .map(Number)
                .includes(Number(otherUser.accountId))) ||
            msg.status === "read"

          if (isRead) {
            readByUsers = [
              {
                id: otherUser.accountId,
                name: otherUser.username || otherUser.name || "User",
                avatar: otherUser.avatarImageUrl || otherUser.avatar || null,
              },
            ]
          }
        }
      }

      groupedItems.push({
        type: "message",
        id: msg.id,
        message: msg,
        isOwn,
        isFirstInGroup,
        isLastInGroup,
        isLastMessageInChat,
        sender,
        isGroupChat: isGroup,
        shouldAnimate,
        readByUsers,
      })
    }

    return groupedItems
  }, [
    messages,
    currentUser,
    conversation,
    initialMessageIds,
    userTimeZone,
    unreadCountAtOpen,
  ])
}

