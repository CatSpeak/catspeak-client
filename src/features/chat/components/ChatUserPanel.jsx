import { memo, useMemo, useState, useRef, useCallback } from "react"
import { useNavigate } from "react-router-dom"
import {
  X,
  LogOut,
  ArrowLeft,
  Edit3,
  Users,
  Image as ImageIcon,
  FileText,
  ChevronRight,
  Link2,
  Camera,
  Trash2,
  Share2,
  Bell,
  BellOff,
  Flag,
  Ban,
  ShieldCheck,
  BarChart3,
  AlarmClock,
} from "lucide-react"
import { motion as Motion, AnimatePresence } from "framer-motion"
import GroupAvatar from "./GroupAvatar"
import {
  useRemoveParticipantMutation,
  useLeaveGroupMutation,
  useGetConversationMembersQuery,
  useUpdateGroupInfoMutation,
  useSetConversationMuteMutation,
  useClearConversationMutation,
  useReportConversationMutation,
  useBlockConversationPeerMutation,
  useUnblockConversationPeerMutation,
} from "@/store/api/social/conversationsApi"
import Avatar from "@/shared/components/ui/Avatar"
import Modal from "@/shared/components/ui/Modal"
import ContentReportModal from "@/shared/components/modals/ContentReportModal"
import { getParticipantTheme } from "@/features/video-call/utils/participantTheme"
import { IconButton, PillButton } from "@/shared/components/ui/buttons"
import AddMembersModal from "./modals/AddMembersModal"
import TransferOwnershipModal from "./modals/TransferOwnershipModal"
import ShareContactModal from "./modals/ShareContactModal"
import CreatePollModal from "./modals/CreatePollModal"
import CreateReminderModal from "./modals/CreateReminderModal"
import GroupMemberList from "./GroupMemberList"
import SharedMediaGallery from "./gallery/SharedMediaGallery"
import EditGroupModal from "./modals/EditGroupModal"
import ChatSearchView from "./search/ChatSearchView"
import GroupInviteLinkView from "./GroupInviteLinkView"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getProfilePath } from "@/shared/utils/navigation"
import toast from "react-hot-toast"

const panelVariants = {
  enter: (dir) => ({
    x: dir > 0 ? "100%" : "-100%",
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (dir) => ({
    x: dir > 0 ? "-100%" : "100%",
    opacity: 0,
  }),
}

const panelTransition = {
  duration: 0.22,
  ease: [0.16, 1, 0.3, 1],
}

/**
 * ChatUserPanel — toggleable right-side info panel matching Figma 1-on-1 & Group flows.
 * Views:
 *   - "main": overview with profile/group info, actions, and bottom danger action
 *   - "members": full group member list
 *   - "media_av": Ảnh và video (Ảnh | Video | Âm thanh) grouped by date
 *   - "files_links": Tệp và liên kết (Tệp | Liên kết) grouped by date + search
 *   - "search": in-conversation message search
 *   - "invite": group invite link settings
 */
const ChatUserPanel = ({
  conversation,
  currentUser,
  onClose,
  onLeaveGroup,
  isDrawer = false,
  initialView = "main",
  onJumpToMessage,
}) => {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const [removeParticipant] = useRemoveParticipantMutation()
  const [leaveGroupMutation, { isLoading: isLeaving }] = useLeaveGroupMutation()
  const [updateGroupInfo] = useUpdateGroupInfoMutation()
  const [setConversationMute, { isLoading: isTogglingMute }] =
    useSetConversationMuteMutation()
  const [clearConversation, { isLoading: isClearingChat }] =
    useClearConversationMutation()
  const [reportConversation, { isLoading: isReporting }] =
    useReportConversationMutation()
  const [blockPeer, { isLoading: isBlocking }] =
    useBlockConversationPeerMutation()
  const [unblockPeer, { isLoading: isUnblocking }] =
    useUnblockConversationPeerMutation()
  const avatarInputRef = useRef(null)

  const [currentView, setCurrentView] = useState(initialView || "main")
  const [direction, setDirection] = useState(1)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false)
  const [isChangeNameModalOpen, setIsChangeNameModalOpen] = useState(false)
  const [isShareContactOpen, setIsShareContactOpen] = useState(false)
  const [isCreatePollOpen, setIsCreatePollOpen] = useState(false)
  const [isCreateReminderOpen, setIsCreateReminderOpen] = useState(false)
  const [isReportModalOpen, setIsReportModalOpen] = useState(false)
  const [isDeleteChatModalOpen, setIsDeleteChatModalOpen] = useState(false)
  const [isBlockModalOpen, setIsBlockModalOpen] = useState(false)
  const [isMuteModalOpen, setIsMuteModalOpen] = useState(false)
  const [transferTargetMember, setTransferTargetMember] = useState(null)

  // Sync when initialView changes externally (e.g. from ChatHeader search button)
  const [prevInitialView, setPrevInitialView] = useState(initialView)
  if (initialView !== prevInitialView) {
    setPrevInitialView(initialView)
    setCurrentView(initialView)
    setDirection(1)
  }

  const [prevConversationId, setPrevConversationId] = useState(conversation?.id)
  if (conversation?.id !== prevConversationId) {
    setPrevConversationId(conversation?.id)
    setCurrentView(initialView || "main")
  }

  const isGroup = Boolean(conversation?.isGroup)
  const isMuted = Boolean(conversation?.isMuted)
  const mutedUntilUtc = conversation?.mutedUntilUtc || null
  const isBlockedByMe = Boolean(conversation?.isBlockedByMe)

  const muteSubtitle = useMemo(() => {
    if (!isMuted) return null
    if (!mutedUntilUtc) {
      return t?.chat?.userPanel?.mutedForeverLabel || "Đang tắt thông báo"
    }
    const d = new Date(mutedUntilUtc)
    if (Number.isNaN(d.getTime())) {
      return t?.chat?.userPanel?.mutedForeverLabel || "Đang tắt thông báo"
    }
    const timeStr = d.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    })
    return (
      t?.chat?.userPanel?.mutedUntilLabel || "Đang tắt đến {{time}}"
    ).replace("{{time}}", timeStr)
  }, [isMuted, mutedUntilUtc, t])

  const { data: membersResponse = [] } = useGetConversationMembersQuery(
    conversation?.id,
    { skip: !conversation?.id || !isGroup },
  )

  const participants = conversation?.participants
  const groupMembers = useMemo(() => {
    const list = Array.isArray(membersResponse)
      ? membersResponse
      : membersResponse?.data || []
    return list.length > 0 ? list : participants || []
  }, [membersResponse, participants])

  const groupParticipantIds = useMemo(() => {
    return groupMembers.map((p) => p.accountId)
  }, [groupMembers])

  const currentMember = useMemo(() => {
    return groupMembers.find((p) => p.accountId === currentUser?.id)
  }, [groupMembers, currentUser?.id])

  const otherUser = conversation?.friend
  const friendId =
    otherUser?.accountId || otherUser?.id || conversation?.friendId
  const name = conversation?.name
  const memberCount = groupMembers.length || participants?.length || 0
  const statusText = isGroup
    ? t?.chat?.memberCount
      ? t.chat.memberCount.replace("{{count}}", memberCount)
      : `${memberCount} members`
    : null

  const isOwner = Boolean(
    currentMember
      ? currentMember.isOwner
      : currentUser?.id === conversation?.createdById,
  )
  const isAdmin = Boolean(!isOwner && currentMember?.isAdmin)
  const canEditGroup = isOwner || isAdmin

  const navigateTo = (view) => {
    setDirection(1)
    setCurrentView(view)
  }

  const handleBack = () => {
    setDirection(-1)
    setCurrentView("main")
  }

  const headerTitle = useMemo(() => {
    switch (currentView) {
      case "members":
        return `${t?.chat?.userPanel?.members || "Thành viên"} (${memberCount})`
      case "media":
      case "media_av":
        return t?.chat?.userPanel?.photosAndVideos || "Ảnh và video"
      case "files_links":
        return t?.chat?.userPanel?.filesAndLinks || "Tệp và liên kết"
      case "search":
        return t?.chat?.userPanel?.searchMessages || "Tìm kiếm tin nhắn"
      case "invite":
        return t?.chat?.userPanel?.inviteLink || "Liên kết mời vào nhóm"
      case "main":
      default:
        return isGroup
          ? t?.chat?.userPanel?.groupInfo || "Thông tin nhóm"
          : t?.chat?.userPanel?.profile || "Hồ sơ"
    }
  }, [currentView, isGroup, memberCount, t])

  const handleAvatarFileChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith("image/")) {
      toast.error(t?.chat?.imageOnlyPrompt || "Please select an image file")
      return
    }

    const reader = new FileReader()
    reader.onload = async () => {
      const base64 = reader.result
      try {
        await updateGroupInfo({
          conversationId: conversation.id,
          groupName: conversation.name || conversation.groupName,
          groupAvatar: base64,
        }).unwrap()
      } catch (err) {
        console.error("Failed to update group avatar:", err)
        toast.error(
          err?.data?.message ||
            t?.chat?.groupUpdateFailed ||
            "Failed to update group photo",
        )
      } finally {
        if (avatarInputRef.current) avatarInputRef.current.value = ""
      }
    }
    reader.readAsDataURL(file)
  }

  const handleRemoveGroupPhoto = async () => {
    try {
      await updateGroupInfo({
        conversationId: conversation.id,
        groupName: conversation.name || conversation.groupName,
        groupAvatar: "",
      }).unwrap()
    } catch (err) {
      console.error("Failed to remove group photo:", err)
      toast.error(err?.data?.message || "Failed to remove group photo")
    }
  }

  const convId = conversation?.id
  const handleSelectMuteDuration = useCallback(
    async (durationMinutes) => {
      if (!convId || isTogglingMute) return
      try {
        await setConversationMute({
          conversationId: convId,
          isMuted: true,
          durationMinutes,
        }).unwrap()
        setIsMuteModalOpen(false)
        toast.success(
          t?.chat?.userPanel?.mutedSuccess ||
            "Đã tắt thông báo cuộc trò chuyện",
        )
      } catch (err) {
        console.error("Failed to mute conversation:", err)
        toast.error(
          err?.data?.message ||
            t?.chat?.userPanel?.muteFailed ||
            "Không thể cập nhật cài đặt thông báo",
        )
      }
    },
    [convId, isTogglingMute, setConversationMute, t],
  )

  const handleToggleMute = useCallback(async () => {
    if (!convId || isTogglingMute) return
    if (!isMuted) {
      setIsMuteModalOpen(true)
      return
    }
    try {
      await setConversationMute({
        conversationId: convId,
        isMuted: false,
      }).unwrap()
      toast.success(
        t?.chat?.userPanel?.unmutedSuccess ||
          "Đã bật thông báo cuộc trò chuyện",
      )
    } catch (err) {
      console.error("Failed to toggle mute:", err)
      toast.error(
        err?.data?.message ||
          t?.chat?.userPanel?.muteFailed ||
          "Không thể cập nhật cài đặt thông báo",
      )
    }
  }, [convId, isTogglingMute, isMuted, setConversationMute, t])

  const handleConfirmDeleteConversation = async () => {
    if (!conversation?.id || isClearingChat) return
    try {
      await clearConversation(conversation.id).unwrap()
      toast.success(
        t?.chat?.userPanel?.deleteConversationSuccess || "Đã xóa đoạn chat",
      )
      setIsDeleteChatModalOpen(false)
      if (onLeaveGroup) {
        onLeaveGroup()
      } else {
        onClose?.()
        navigate("/chat")
      }
    } catch (err) {
      console.error("Failed to clear conversation:", err)
      toast.error(
        err?.data?.message ||
          t?.chat?.userPanel?.deleteConversationFailed ||
          "Không thể xóa đoạn chat",
      )
    }
  }

  const handleReportSubmit = async ({ category, reasonKey, description }) => {
    if (!conversation?.id) return
    await reportConversation({
      conversationId: conversation.id,
      category,
      reasonKey,
      description,
    }).unwrap()
  }

  const handleConfirmBlock = async () => {
    if (!conversation?.id || isBlocking) return
    try {
      await blockPeer(conversation.id).unwrap()
      toast.success(t?.chat?.userPanel?.blockSuccess || "Đã chặn người dùng")
      setIsBlockModalOpen(false)
    } catch (err) {
      console.error("Failed to block user:", err)
      toast.error(
        err?.data?.message ||
          t?.chat?.userPanel?.blockFailed ||
          "Không thể chặn người dùng",
      )
    }
  }

  const handleUnblock = useCallback(async () => {
    if (!conversation?.id || isUnblocking) return
    try {
      await unblockPeer(conversation.id).unwrap()
      toast.success(
        t?.chat?.userPanel?.unblockSuccess || "Đã bỏ chặn người dùng",
      )
    } catch (err) {
      console.error("Failed to unblock user:", err)
      toast.error(
        err?.data?.message ||
          t?.chat?.userPanel?.unblockFailed ||
          "Không thể bỏ chặn người dùng",
      )
    }
  }, [conversation?.id, isUnblocking, unblockPeer, t])

  const navOptions = useMemo(() => {
    const options = []

    if (!isGroup && otherUser) {
      options.push({
        id: "share_contact",
        icon: Share2,
        title: t?.chat?.userPanel?.shareContact || "Chia sẻ liên hệ",
        hasChevron: false,
        onClick: () => setIsShareContactOpen(true),
      })
    }

    if (isGroup) {
      options.push({
        id: "invite",
        icon: Link2,
        title: t?.chat?.userPanel?.inviteLink || "Chia sẻ nhóm chat",
        onClick: () => navigateTo("invite"),
      })
    }

    options.push({
      id: "mute",
      icon: isMuted ? Bell : BellOff,
      title: isMuted
        ? t?.chat?.userPanel?.unmuteNotifications || "Bật thông báo"
        : t?.chat?.userPanel?.muteNotifications || "Tắt thông báo",
      subtitle: muteSubtitle,
      hasChevron: false,
      onClick: handleToggleMute,
    })

    if (isGroup) {
      options.push({
        id: "create_poll",
        icon: BarChart3,
        title: t?.chat?.poll?.createTitle || "Tạo bình chọn",
        hasChevron: false,
        onClick: () => setIsCreatePollOpen(true),
      })
    }

    options.push({
      id: "create_reminder",
      icon: AlarmClock,
      title: t?.chat?.reminder?.createTitle || "Tạo nhắc hẹn",
      hasChevron: false,
      onClick: () => setIsCreateReminderOpen(true),
    })

    if (isGroup) {
      options.push({
        id: "members",
        icon: Users,
        title: t?.chat?.userPanel?.members || "Thành viên",
        onClick: () => navigateTo("members"),
      })
    }

    options.push({
      id: "media_av",
      icon: ImageIcon,
      title: t?.chat?.userPanel?.photosAndVideos || "Ảnh và video",
      onClick: () => navigateTo("media_av"),
    })

    options.push({
      id: "files_links",
      icon: FileText,
      title: t?.chat?.userPanel?.filesAndLinks || "Tệp và liên kết",
      onClick: () => navigateTo("files_links"),
    })

    options.push({
      id: "report",
      icon: Flag,
      title: t?.chat?.userPanel?.report || "Báo cáo",
      hasChevron: false,
      onClick: () => setIsReportModalOpen(true),
    })

    if (!isGroup && otherUser) {
      options.push({
        id: "block",
        icon: isBlockedByMe ? ShieldCheck : Ban,
        title: isBlockedByMe
          ? t?.chat?.userPanel?.unblockUser || "Bỏ chặn"
          : t?.chat?.userPanel?.blockUser || "Chặn người dùng",
        hasChevron: false,
        onClick: isBlockedByMe
          ? handleUnblock
          : () => setIsBlockModalOpen(true),
      })
    }

    return options
  }, [isGroup, otherUser, isMuted, muteSubtitle, isBlockedByMe, t, handleToggleMute, handleUnblock])

  if (!conversation) return null

  const handleLeaveGroup = async () => {
    if (isOwner) {
      toast.error(
        t?.chat?.ownerCannotLeavePrompt ||
          "As group owner, you must transfer ownership to another member before leaving the group.",
        { duration: 4500, icon: "👑" },
      )
      setIsTransferModalOpen(true)
      return
    }

    try {
      await leaveGroupMutation(conversation.id).unwrap()
      toast.success(t?.chat?.leftGroupSuccess || "You have left the group")
      if (onLeaveGroup) {
        onLeaveGroup()
      } else {
        onClose()
      }
    } catch (err) {
      console.error("Failed to leave group:", err)
      toast.error(
        err?.data?.message ||
          t?.chat?.leaveGroupFailed ||
          "Failed to leave group",
      )
    }
  }

  const handleRemoveMember = async (accountId) => {
    try {
      await removeParticipant({
        conversationId: conversation.id,
        accountId,
      }).unwrap()
      toast.success(
        t?.chat?.memberRemovedSuccess || "Member removed from group",
      )
    } catch (err) {
      console.error("Failed to remove member:", err)
      toast.error(
        err?.data?.message ||
          t?.chat?.removeMemberFailed ||
          "Failed to remove member",
      )
    }
  }

  const containerClasses = isDrawer
    ? "w-full sm:w-[360px] h-full flex flex-col bg-white dark:bg-[#1A1A1A] shrink-0 overflow-hidden"
    : "w-[360px] h-full flex flex-col shrink-0 overflow-hidden bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] rounded-xl"

  const renderViewContent = () => {
    switch (currentView) {
      case "members":
        return (
          <div className="h-full flex flex-col overflow-y-auto">
            <GroupMemberList
              participants={groupMembers}
              currentUserId={currentUser.id}
              conversation={conversation}
              onRemoveMember={handleRemoveMember}
              onOpenAddModal={() => setIsAddModalOpen(true)}
              onOpenTransferModal={(member) => {
                setTransferTargetMember(member || null)
                setIsTransferModalOpen(true)
              }}
            />
          </div>
        )

      case "media":
      case "media_av":
        return (
          <SharedMediaGallery
            conversationId={conversation.id}
            fullHeight={true}
            mode="media"
            participants={conversation.participants}
            isGroup={conversation.isGroup}
          />
        )

      case "files_links":
        return (
          <SharedMediaGallery
            conversationId={conversation.id}
            fullHeight={true}
            mode="files_links"
            participants={conversation.participants}
            isGroup={conversation.isGroup}
          />
        )

      case "search":
        return (
          <ChatSearchView
            conversationId={conversation.id}
            onJumpToMessage={onJumpToMessage}
          />
        )

      case "invite":
        return (
          <GroupInviteLinkView
            conversation={conversation}
            canManage={canEditGroup}
          />
        )

      case "main":
      default:
        return (
          <div className="h-full flex flex-col justify-between overflow-y-auto">
            <div>
              {/* Profile header section (Figma: compact avatar, name, inline group edit icons, thin divider) */}
              <div className="flex flex-col items-center pb-3 mx-4 border-b border-border dark:border-[#3F3F3F]">
                {isGroup ? (
                  <div className="relative">
                    <GroupAvatar conversation={conversation} size={84} />
                    {canEditGroup && (
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        title={
                          t?.chat?.changeGroupPhoto || "Thay đổi ảnh nhóm"
                        }
                        aria-label={
                          t?.chat?.changeGroupPhoto || "Thay đổi ảnh nhóm"
                        }
                        className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-white dark:bg-[#272727] border border-border dark:border-[#3F3F3F] shadow-xs flex items-center justify-center text-gray-700 dark:text-neutral-200 hover:text-[#990011] dark:hover:text-red-400 transition-colors cursor-pointer"
                      >
                        <Camera size={14} />
                      </button>
                    )}
                  </div>
                ) : (
                  <Avatar
                    size={84}
                    name={otherUser?.username}
                    src={otherUser?.avatarImageUrl}
                    accountId={friendId}
                    className={
                      getParticipantTheme(
                        otherUser?.accountId || otherUser?.username || "",
                      ).avatarClass
                    }
                  />
                )}

                {isGroup ? (
                  <div className="pt-3 pb-1 flex flex-col items-center justify-center px-2">
                    <div className="flex items-center justify-center gap-1.5 max-w-full">
                      <h2 className="font-semibold text-gray-900 dark:text-white text-center truncate">
                        {name}
                      </h2>
                      {canEditGroup && (
                        <button
                          type="button"
                          onClick={() => setIsChangeNameModalOpen(true)}
                          title={t?.chat?.changeGroupName || "Đổi tên nhóm"}
                          aria-label={t?.chat?.changeGroupName || "Đổi tên nhóm"}
                          className="p-1 rounded-full text-gray-500 hover:text-[#990011] dark:text-neutral-400 dark:hover:text-red-400 hover:bg-gray-100 dark:hover:bg-[#272727] transition-colors cursor-pointer shrink-0"
                        >
                          <Edit3 size={14} />
                        </button>
                      )}
                    </div>
                    {statusText && (
                      <p className="text-xs text-[#606060] dark:text-[#AAAAAA] mt-0.5">
                        {statusText}
                      </p>
                    )}
                    {canEditGroup &&
                      (conversation?.avatarImageUrl ||
                        conversation?.groupAvatar) && (
                        <button
                          type="button"
                          onClick={handleRemoveGroupPhoto}
                          className="mt-1 text-[11px] text-neutral-400 hover:text-red-500 transition-colors cursor-pointer"
                        >
                          {t?.chat?.removePhoto || "Xóa ảnh"}
                        </button>
                      )}
                  </div>
                ) : (
                  <>
                    <div className="pt-3 pb-2 flex flex-col items-center justify-center px-2">
                      {friendId ? (
                        <h2
                          onClick={() => navigate(getProfilePath(friendId))}
                          className="font-semibold text-gray-900 dark:text-white text-center hover:underline hover:text-primary dark:hover:text-red-400 cursor-pointer"
                        >
                          {name}
                        </h2>
                      ) : (
                        <h2 className="font-semibold text-gray-900 dark:text-white text-center">
                          {name}
                        </h2>
                      )}

                      {otherUser?.level && (
                        <p className="text-xs text-secondary dark:text-[#AAAAAA] text-center mt-0.5">
                          {t?.chat?.userPanel?.level || "Level"}:{" "}
                          {otherUser.level}
                        </p>
                      )}
                    </div>

                    {friendId && (
                      <div className="pt-0.5 pb-1">
                        <PillButton
                          onClick={() => navigate(getProfilePath(friendId))}
                          variant="primary"
                          size="sm"
                          className="px-5"
                        >
                          {t?.chat?.userPanel?.viewProfile ||
                            "Xem trang cá nhân"}
                        </PillButton>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* ── Navigation Options ──────────────── */}
              <div className="flex flex-col pt-2">
                {navOptions.map((opt) => {
                  const Icon = opt.icon
                  return (
                    <div
                      key={opt.id}
                      role="button"
                      tabIndex={0}
                      onClick={opt.onClick}
                      onKeyDown={(e) =>
                        (e.key === "Enter" || e.key === " ") && opt.onClick()
                      }
                      className="w-full flex items-center justify-between px-4 h-[52px] text-sm text-gray-900 dark:text-neutral-200 hover:bg-itemHover dark:hover:bg-[#272727] active:bg-itemActiveHover dark:active:bg-[#3D3D3D] transition-colors cursor-pointer select-none"
                    >
                      <div className="flex items-center gap-3.5 min-w-0 mr-2">
                        <Icon size={18} className="shrink-0 text-gray-700 dark:text-neutral-300" />
                        <div className="min-w-0">
                          <p className="truncate">{opt.title}</p>
                          {opt.subtitle && (
                            <p className="truncate text-[11px] text-[#606060] dark:text-[#AAAAAA]">
                              {opt.subtitle}
                            </p>
                          )}
                        </div>
                      </div>
                      {opt.hasChevron !== false && (
                        <ChevronRight size={18} className="shrink-0 text-gray-400" />
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Danger zone (Figma: Leave Group for groups, Delete Chat for 1-1) */}
            <div className="p-4 mt-auto">
              {isGroup ? (
                <button
                  type="button"
                  onClick={handleLeaveGroup}
                  disabled={isLeaving}
                  className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-full border border-[#990011] dark:border-red-400 text-[#990011] dark:text-red-400 text-sm font-semibold hover:bg-[#990011]/5 dark:hover:bg-red-400/10 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <LogOut size={16} />
                  <span>
                    {t?.chat?.userPanel?.leaveGroup || "Rời khỏi nhóm"}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsDeleteChatModalOpen(true)}
                  disabled={isClearingChat}
                  className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-full border border-[#990011] dark:border-red-400 text-[#990011] dark:text-red-400 text-sm font-semibold hover:bg-[#990011]/5 dark:hover:bg-red-400/10 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 size={16} />
                  <span>
                    {t?.chat?.userPanel?.deleteConversation || "Xóa đoạn chat"}
                  </span>
                </button>
              )}
            </div>
          </div>
        )
    }
  }

  return (
    <div className={containerClasses}>
      {/* ── Header ────────────────────────────────── */}
      <div className="flex items-center justify-between h-[72px] px-4 shrink-0">
        <div className="flex items-center gap-1 min-w-0">
          {currentView !== "main" && (
            <>
              <IconButton
                onClick={handleBack}
                variant="ghost"
                size="sm"
                aria-label={t?.chat?.goBack || t?.common?.back || "Go back"}
                title={t?.chat?.goBack || t?.common?.back || "Go back"}
              >
                <ArrowLeft />
              </IconButton>
              <span className="font-semibold text-gray-900 dark:text-white truncate">
                {headerTitle}
              </span>
            </>
          )}
        </div>
        <IconButton
          onClick={onClose}
          variant="ghost"
          size="sm"
          aria-label={t?.chat?.closePanel || t?.common?.close || "Close panel"}
          title={t?.chat?.closePanel || t?.common?.close || "Close panel"}
        >
          <X />
        </IconButton>
      </div>

      {/* ── Content (Animated Stack) ──────────────── */}
      <div className="relative flex-1 overflow-hidden">
        <AnimatePresence initial={false} custom={direction} mode="popLayout">
          <Motion.div
            key={currentView}
            custom={direction}
            variants={panelVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={panelTransition}
            className="absolute inset-0 flex flex-col"
          >
            {renderViewContent()}
          </Motion.div>
        </AnimatePresence>
      </div>

      {isGroup && canEditGroup && (
        <>
          <input
            type="file"
            ref={avatarInputRef}
            onChange={handleAvatarFileChange}
            accept="image/*"
            className="hidden"
          />
          <EditGroupModal
            open={isChangeNameModalOpen}
            onClose={() => setIsChangeNameModalOpen(false)}
            conversation={conversation}
          />
        </>
      )}

      <AddMembersModal
        open={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        conversationId={conversation.id}
        currentUser={currentUser}
        groupParticipantIds={groupParticipantIds}
      />

      <TransferOwnershipModal
        open={isTransferModalOpen}
        onClose={() => {
          setIsTransferModalOpen(false)
          setTransferTargetMember(null)
        }}
        conversation={conversation}
        currentUserId={currentUser.id}
        initialTargetAccountId={
          transferTargetMember?.accountId || transferTargetMember?.id
        }
      />

      {/* Share Contact Modal (1-1 chat) */}
      {!isGroup && otherUser && (
        <ShareContactModal
          open={isShareContactOpen}
          onClose={() => setIsShareContactOpen(false)}
          contact={otherUser}
          excludeConversationId={conversation.id}
        />
      )}

      {/* Create Poll Modal (Group chat only) */}
      {isGroup && (
        <CreatePollModal
          open={isCreatePollOpen}
          onClose={() => setIsCreatePollOpen(false)}
          onSuccess={() => {
            if (window.innerWidth < 1024) onClose?.()
          }}
          conversationId={conversation.id}
        />
      )}

      {/* Create Reminder Modal (1-1 & Group chat) */}
      <CreateReminderModal
        open={isCreateReminderOpen}
        onClose={() => setIsCreateReminderOpen(false)}
        onSuccess={() => {
          if (window.innerWidth < 1024) onClose?.()
        }}
        conversationId={conversation.id}
      />

      {/* Report Conversation Modal */}
      <ContentReportModal
        open={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        onSubmit={handleReportSubmit}
        isLoading={isReporting}
        title={t?.chat?.userPanel?.reportTitle}
        question={t?.chat?.userPanel?.reportQuestion}
      />

      {/* Mute Duration Modal (30m · 1h · 4h · Forever) */}
      <Modal
        open={isMuteModalOpen}
        onClose={() => {
          if (!isTogglingMute) setIsMuteModalOpen(false)
        }}
        title={
          t?.chat?.userPanel?.muteModalTitle || "Tắt thông báo cuộc trò chuyện"
        }
        className="md:max-w-sm w-full"
        bodyClassName="px-2 py-2"
        footer={
          <div className="flex justify-end px-4 pb-3">
            <PillButton
              variant="secondary"
              size="sm"
              disabled={isTogglingMute}
              onClick={() => setIsMuteModalOpen(false)}
            >
              {t?.chat?.cancel || "Hủy"}
            </PillButton>
          </div>
        }
      >
        <div className="flex flex-col">
          {[
            {
              key: "30m",
              minutes: 30,
              label: t?.chat?.userPanel?.muteDuration30m || "Trong 30 phút",
            },
            {
              key: "1h",
              minutes: 60,
              label: t?.chat?.userPanel?.muteDuration1h || "Trong 1 giờ",
            },
            {
              key: "4h",
              minutes: 240,
              label: t?.chat?.userPanel?.muteDuration4h || "Trong 4 giờ",
            },
            {
              key: "forever",
              minutes: null,
              label:
                t?.chat?.userPanel?.muteDurationForever ||
                "Cho đến khi tôi bật lại",
            },
          ].map((choice) => (
            <button
              key={choice.key}
              type="button"
              disabled={isTogglingMute}
              onClick={() => handleSelectMuteDuration(choice.minutes)}
              className="w-full flex items-center justify-between px-4 h-12 rounded-xl text-sm font-medium text-gray-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#272727] transition-colors disabled:opacity-50 cursor-pointer"
            >
              <span>{choice.label}</span>
              <ChevronRight size={16} className="text-neutral-400" />
            </button>
          ))}
        </div>
      </Modal>

      {/* Block 1-1 User Confirmation Modal */}
      <Modal
        open={isBlockModalOpen}
        onClose={() => {
          if (!isBlocking) setIsBlockModalOpen(false)
        }}
        title={t?.chat?.userPanel?.blockConfirmTitle || "Chặn người dùng này?"}
        className="md:max-w-sm w-full"
        bodyClassName="px-6 py-4"
        footer={
          <div className="flex justify-end gap-2.5 px-4 pb-3">
            <PillButton
              variant="secondary"
              size="sm"
              disabled={isBlocking}
              onClick={() => setIsBlockModalOpen(false)}
            >
              {t?.chat?.cancel || "Hủy"}
            </PillButton>
            <PillButton
              variant="primary"
              size="sm"
              loading={isBlocking}
              onClick={handleConfirmBlock}
            >
              {t?.chat?.userPanel?.blockUser || "Chặn người dùng"}
            </PillButton>
          </div>
        }
      >
        <p className="text-sm text-gray-600 dark:text-neutral-300 leading-relaxed">
          {t?.chat?.userPanel?.blockConfirmDesc ||
            "Hai bạn sẽ không thể nhắn tin, gọi điện 1–1 hoặc xem trang cá nhân của nhau. Nếu học chung nhóm lớp, tin nhắn trong nhóm vẫn hiển thị bình thường."}
        </p>
      </Modal>

      {/* Delete / Clear 1-1 Conversation Confirmation Modal */}
      <Modal
        open={isDeleteChatModalOpen}
        onClose={() => {
          if (!isClearingChat) setIsDeleteChatModalOpen(false)
        }}
        title={
          t?.chat?.userPanel?.deleteConversationTitle || "Xóa đoạn chat?"
        }
        className="md:max-w-sm w-full"
        bodyClassName="px-6 py-4"
        footer={
          <div className="flex justify-end gap-2.5 px-4 pb-3">
            <PillButton
              variant="secondary"
              size="sm"
              disabled={isClearingChat}
              onClick={() => setIsDeleteChatModalOpen(false)}
            >
              {t?.chat?.cancel || "Hủy"}
            </PillButton>
            <PillButton
              variant="primary"
              size="sm"
              loading={isClearingChat}
              onClick={handleConfirmDeleteConversation}
            >
              {t?.chat?.userPanel?.deleteConversationAction || "Xóa đoạn chat"}
            </PillButton>
          </div>
        }
      >
        <p className="text-sm text-gray-600 dark:text-neutral-300 leading-relaxed">
          {t?.chat?.userPanel?.deleteConversationConfirm ||
            "Toàn bộ lịch sử tin nhắn sẽ bị xóa ở phía bạn. Người kia vẫn xem được nội dung cũ."}
        </p>
      </Modal>
    </div>
  )
}

export default memo(ChatUserPanel)
