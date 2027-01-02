import { useSelector } from "react-redux"
import { useNavigate } from "react-router-dom"
import { ArrowLeft, PanelRight, Search, Phone, Video, UserPlus } from "lucide-react"
import Avatar from "@/shared/components/ui/Avatar"
import GroupAvatar from "./GroupAvatar"
import { IconButton } from "@/shared/components/ui/buttons"
import { getParticipantTheme } from "@/features/video-call/utils/participantTheme"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { getProfilePath } from "@/shared/utils/navigation"

/**
 * ChatHeader — top bar displaying active conversation name, avatar, online status, and panel actions.
 */
const ChatHeader = ({
  conversation,
  onBack,
  backLabel,
  onToggleInfo,
  onToggleSearch,
  onAddMembers,
  onStartCall,
  isSearchOpen = false,
  friendOnlineStatus,
}) => {
  const { t } = useLanguage()
  const { formatRelative } = useTimezone()
  const navigate = useNavigate()
  const isGroup = conversation?.isGroup
  const otherUser = conversation?.friend
  const name = conversation?.name
  const memberCount = conversation?.participants?.length || 0

  const friendId = otherUser?.accountId || otherUser?.id

  const handleProfileClick = () => {
    if (friendId) {
      navigate(getProfilePath(friendId))
    }
  }
  const reduxFriendOnlineStatus = useSelector(
    (state) => state.notification?.friendOnlineStatus || {},
  )
  const reduxFriendLastSeen = useSelector(
    (state) => state.notification?.friendLastSeen || {},
  )
  const onlineStatusMap = friendOnlineStatus || reduxFriendOnlineStatus
  const isOnline =
    !isGroup &&
    friendId &&
    (onlineStatusMap[friendId] ?? otherUser?.isOnline ?? false)

  const lastSeenTime =
    (friendId && reduxFriendLastSeen[friendId]) || otherUser?.lastSeen

  const statusText = isGroup
    ? t?.chat?.memberCount
      ? t.chat.memberCount.replace("{{count}}", memberCount)
      : `${memberCount} members`
    : isOnline
      ? t?.chat?.online || "Online"
      : formatRelative(lastSeenTime)

  return (
    <div className="flex items-center justify-between gap-1 px-2 h-[72px] border-b border-border dark:border-[#3F3F3F] shrink-0 sm:gap-2 sm:px-4">
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-4">
        {/* Back button — visible on mobile/tablet below lg */}
        {backLabel ? (
          <button
            type="button"
            onClick={onBack}
            title={backLabel}
            aria-label={backLabel}
            className="flex lg:hidden shrink-0 items-center gap-1 rounded-full px-2 py-1.5 min-h-[36px] text-xs font-semibold text-[#990011] dark:text-red-400 hover:bg-[#990011]/5 dark:hover:bg-red-400/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:focus-visible:ring-red-400"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline whitespace-nowrap">{backLabel}</span>
          </button>
        ) : (
          <IconButton
            onClick={onBack}
            size="sm"
            variant="ghost"
            className="flex lg:hidden"
            aria-label="Back to conversations"
          >
            <ArrowLeft />
          </IconButton>
        )}

        {/* Avatar */}
        {isGroup ? (
          <GroupAvatar conversation={conversation} size={40} />
        ) : (
          <div className="relative shrink-0">
            <Avatar
              size={40}
              name={otherUser?.username}
              src={otherUser?.avatarImageUrl}
              accountId={friendId}
              className={
                getParticipantTheme(
                  otherUser?.accountId || otherUser?.username || "",
                ).avatarClass
              }
            />
            {isOnline && (
              <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-green-500 border-2 border-white dark:border-[#1A1A1A] ring-1 ring-white dark:ring-[#1A1A1A]" />
            )}
          </div>
        )}

        {/* Name + status */}
        <div className="min-w-0 flex-1">
          {!isGroup && friendId ? (
            <h2
              onClick={handleProfileClick}
              title={name}
              className="font-semibold text-gray-900 dark:text-white truncate hover:underline hover:text-primary dark:hover:text-red-400 transition-colors cursor-pointer"
            >
              {name}
            </h2>
          ) : (
            <h2 className="font-semibold text-gray-900 dark:text-white truncate" title={name}>
              {name}
            </h2>
          )}
          {statusText && (
            <p className="truncate text-sm text-[#606060] dark:text-[#AAAAAA]">
              {statusText}
            </p>
          )}
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex shrink-0 items-center gap-0 sm:gap-1">
        {/* Voice Call button */}
        {onStartCall && (
          <IconButton
            onClick={() => onStartCall("audio")}
            size="sm"
            variant="ghost"
            className="hidden xs:inline-flex"
            aria-label={t?.chat?.call?.voiceCall || "Voice call"}
            title={t?.chat?.call?.voiceCall || "Voice call"}
          >
            <Phone />
          </IconButton>
        )}

        {/* Video Call button */}
        {onStartCall && (
          <IconButton
            onClick={() => onStartCall("video")}
            size="sm"
            variant="ghost"
            className="hidden xs:inline-flex"
            aria-label={t?.chat?.call?.videoCall || "Video call"}
            title={t?.chat?.call?.videoCall || "Video call"}
          >
            <Video />
          </IconButton>
        )}

        {/* Quick Add Members button for Group Chat (Figma) */}
        {isGroup && onAddMembers && (
          <IconButton
            onClick={onAddMembers}
            size="sm"
            variant="ghost"
            aria-label={t?.chat?.userPanel?.addMembers || "Thêm thành viên"}
            title={t?.chat?.userPanel?.addMembers || "Thêm thành viên"}
          >
            <UserPlus />
          </IconButton>
        )}

        {/* Search button */}
        <IconButton
          onClick={onToggleSearch}
          size="sm"
          variant={isSearchOpen ? "primary" : "ghost"}
          aria-label={t?.chat?.searchMessages || "Search in conversation"}
          title={t?.chat?.searchMessages || "Search messages"}
        >
          <Search />
        </IconButton>

        <IconButton
          onClick={onToggleInfo}
          size="sm"
          variant="ghost"
          aria-label={t?.chat?.toggleInfoPanel || "Toggle info panel"}
          title={t?.chat?.toggleInfoPanel || "Toggle info panel"}
        >
          <PanelRight />
        </IconButton>
      </div>
    </div>
  )
}

export default ChatHeader
