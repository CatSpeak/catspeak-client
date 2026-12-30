import React from "react"
import { useNavigate } from "react-router-dom"
import { ArrowLeft, Maximize2, X } from "lucide-react"
import Avatar from "@/shared/components/ui/Avatar"
import GroupAvatar from "../GroupAvatar"
import { getParticipantTheme } from "@/features/video-call/utils/participantTheme"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getProfilePath } from "@/shared/utils/navigation"
import IconButton from "@/shared/components/ui/buttons/IconButton"

const ConversationDetailHeader = ({ conversation, onBack, onClose }) => {
  const { t } = useLanguage()
  const navigate = useNavigate()

  if (!conversation) return null

  const isGroup = conversation.isGroup
  const otherUser = conversation.friend
  const friendId = otherUser?.accountId || otherUser?.id
  const name = isGroup
    ? conversation.groupName || conversation.name
    : otherUser?.fullName ||
      otherUser?.username ||
      t?.messages?.unknownUser ||
      "Unknown User"

  const memberCount = conversation.participants?.length || 0
  const statusText = isGroup
    ? (t?.chat?.membersCount || "{{count}} members").replace(
        /\{\{count\}\}|\{count\}/g,
        memberCount,
      )
    : null

  const friendTheme = getParticipantTheme(
    otherUser?.accountId || otherUser?.username || "",
  )

  const handleProfileClick = () => {
    if (friendId) {
      navigate(getProfilePath(friendId))
    }
  }

  const handleExpandToFullChat = () => {
    const convId = conversation?.id || conversation?.conversationId
    if (!convId) return
    onClose?.()
    navigate(`/chat/${convId}`)
  }

  // ── Group Conversation Header (Height: 72px) ──────────────────────────
  if (isGroup) {
    return (
      <div className="flex items-center justify-between border-b border-border dark:border-[#3F3F3F] pl-1 pr-2 h-[72px] shrink-0 bg-white dark:bg-[#1A1A1A]">
        <div className="flex items-center gap-1 min-w-0 flex-1">
          <IconButton
            onClick={onBack}
            variant="ghost"
            aria-label={t.back || t.common?.back || t.messages?.back || "Back"}
          >
            <ArrowLeft />
          </IconButton>
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <GroupAvatar conversation={conversation} size={40} />
            <div className="flex flex-col min-w-0">
              <span className="truncate font-semibold text-gray-900 dark:text-white">{name}</span>
              {statusText && (
                <span className="text-sm text-secondary dark:text-[#AAAAAA] truncate">
                  {statusText}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center shrink-0">
          <IconButton
            onClick={handleExpandToFullChat}
            variant="ghost"
            size="sm"
            aria-label={t?.chat?.expandChat || "Mở toàn màn hình"}
            title={t?.chat?.expandChat || "Mở toàn màn hình"}
          >
            <Maximize2 size={17} />
          </IconButton>
          {onClose && (
            <IconButton
              onClick={onClose}
              variant="ghost"
              size="sm"
              aria-label={t?.messages?.close || t?.close || t?.common?.close || "Close"}
              title={t?.messages?.close || t?.close || t?.common?.close || "Close"}
            >
              <X />
            </IconButton>
          )}
        </div>
      </div>
    )
  }

  // ── Normal 1:1 Conversation Header (Height: 56px / h-14) ──────────────
  return (
    <div className="flex items-center justify-between border-b border-border dark:border-[#3F3F3F] pr-2 pl-1 h-14 shrink-0 bg-white dark:bg-[#1A1A1A]">
      <div className="flex items-center gap-1 min-w-0 flex-1">
        <IconButton
          onClick={onBack}
          variant="ghost"
          aria-label={t.back || t.common?.back || t.messages?.back || "Back"}
        >
          <ArrowLeft />
        </IconButton>
        <div
          onClick={friendId ? handleProfileClick : undefined}
          className={`flex items-center gap-3 min-w-0 flex-1 ${friendId ? "cursor-pointer group" : ""}`}
        >
          <Avatar
            size={38}
            src={otherUser?.avatarImageUrl || otherUser?.avatar}
            name={name}
            alt={name}
            clickable={false}
            className={friendTheme.avatarClass}
          />
          <div className="flex flex-col min-w-0">
            <span
              className={`truncate font-semibold text-gray-900 dark:text-white transition-colors ${
                friendId ? "group-hover:underline group-hover:text-primary dark:group-hover:text-red-400" : ""
              }`}
            >
              {name}
            </span>
          </div>
        </div>
      </div>
      <div className="flex items-center shrink-0">
        <IconButton
          onClick={handleExpandToFullChat}
          variant="ghost"
          size="sm"
          aria-label={t?.chat?.expandChat || "Mở toàn màn hình"}
          title={t?.chat?.expandChat || "Mở toàn màn hình"}
        >
          <Maximize2 size={17} />
        </IconButton>
        {onClose && (
          <IconButton
            onClick={onClose}
            variant="ghost"
            size="sm"
            aria-label={t?.messages?.close || t?.close || t?.common?.close || "Close"}
            title={t?.messages?.close || t?.close || t?.common?.close || "Close"}
          >
            <X />
          </IconButton>
        )}
      </div>
    </div>
  )
}

export default ConversationDetailHeader
