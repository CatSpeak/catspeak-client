import React, { useMemo, useState } from "react"
import {
  Users,
  Check,
  Pencil,
  Trash2,
  Clock,
  Link2,
  Lock,
  MoreVertical,
  Crown,
  UserPlus,
  UserMinus,
} from "lucide-react"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import Badge from "@/shared/components/ui/indicators/Badge"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import Popover from "@/shared/components/ui/Popover"
import MenuList from "@/shared/components/ui/MenuList"
import MenuItem from "@/shared/components/ui/MenuItem"
import RoomBadges from "./RoomBadges"
import Avatar from "@/shared/components/ui/Avatar"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useAuth, useGetProfileQuery } from "@/features/auth"
import { useCoHostManager } from "@/features/co-host/useCoHostManager"
import CoHostModals from "@/features/co-host/CoHostModals"
import { normalizeCoHost } from "@/features/co-host/constants"
import {
  useGetRoomCoHostQuery,
  useAssignRoomCoHostMutation,
  useUpdateRoomCoHostMutation,
  useRevokeRoomCoHostMutation,
} from "@/store/api/roomsApi"
import { getRoomFallbackThumbnail } from "@/features/rooms/utils/roomFallbackThumbnail"
import { filterHumanParticipants } from "@/features/video-call/utils/participantIdentity"

const CustomRoomCard = ({
  room,
  onEdit,
  onDelete,
  onCopyLink,
  onJoin,
  copiedId,
  isDeleting,
  ct: propsCt = {},
}) => {
  const { t } = useLanguage()
  const { user } = useAuth()
  const customRooms = { ...(t.rooms?.customRooms || {}), ...propsCt }
  const roomId = room.id || room.roomId
  const isCopied = copiedId === roomId
  const [imageError, setImageError] = useState(false)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const creatorAccountId =
    room.creatorId ?? room.creator?.accountId ?? room.creator?.id
  const isRoomOwner =
    user?.accountId != null &&
    creatorAccountId != null &&
    String(user.accountId) === String(creatorAccountId)

  const { data: profileData } = useGetProfileQuery(undefined, {
    skip: !user || isRoomOwner,
  })
  const currentUserProfile = {
    ...(user ?? {}),
    ...(profileData?.data ?? profileData ?? {}),
  }

  const { data: roomCoHostData } = useGetRoomCoHostQuery(roomId, {
    skip: roomId == null || room.coHost !== undefined,
  })
  const [assignRoomCoHost, { isLoading: isAssigningCoHost }] =
    useAssignRoomCoHostMutation()
  const [updateRoomCoHost, { isLoading: isUpdatingCoHost }] =
    useUpdateRoomCoHostMutation()
  const [revokeRoomCoHost, { isLoading: isRevokingCoHost }] =
    useRevokeRoomCoHostMutation()
  const roomCoHost = normalizeCoHost(room.coHost ?? roomCoHostData)

  const coHostCandidates = useMemo(
    () =>
      (Array.isArray(room.currentParticipants) ? room.currentParticipants : [])
        .map((p) => ({
          accountId: p?.accountId ?? p?.id ?? p?.userId,
          name:
            p?.name ??
            p?.fullName ??
            p?.nickname ??
            p?.username ??
            p?.email ??
            "",
          email: p?.email ?? "",
          avatar: p?.avatar ?? p?.avatarUrl ?? "",
        }))
        .filter(
          (p) =>
            p.accountId != null &&
            String(p.accountId) !== String(creatorAccountId),
        ),
    [room.currentParticipants, creatorAccountId],
  )
  const coHostExcludeIds = useMemo(
    () => (creatorAccountId != null ? [creatorAccountId] : []),
    [creatorAccountId],
  )

  const coHostState = useCoHostManager({
    roomId,
    roomType: room.isClass || room.roomType === 3 ? "class" : "room",
    coHost: roomCoHost,
    candidates: coHostCandidates,
    enableFriendSearch: true,
    excludeAccountIds: coHostExcludeIds,
    onAssign: (body) => assignRoomCoHost({ id: roomId, ...body }).unwrap(),
    onUpdate: (body) => updateRoomCoHost({ id: roomId, ...body }).unwrap(),
    onRevoke: () => revokeRoomCoHost(roomId).unwrap(),
  })

  const {
    hasCoHost,
    assignedName,
    assignedAvatar,
    assignedInitials,
    isPending,
    setModalOpen: setCoHostModalOpen,
    setConfirmOpen: setCoHostConfirmOpen,
  } = coHostState

  const fallbackThumbnail = getRoomFallbackThumbnail(room.languageType)
  const displayThumbnail =
    imageError || !room.thumbnailUrl ? fallbackThumbnail : room.thumbnailUrl

  const isPrivate =
    room.privacy === "Private" ||
    room.isPrivate ||
    room.privacy === 1 ||
    room.Privacy === 1
  const hasPassword =
    isPrivate ||
    room.hasPassword ||
    room.isPasswordProtected ||
    !!room.password ||
    !!room.Password

  const participants = filterHumanParticipants(
    Array.isArray(room.currentParticipants) ? room.currentParticipants : [],
  )
  const currentCount = room.currentParticipantCount ?? participants.length ?? 0
  const maxParticipantsDisplay =
    room.maxParticipants && room.maxParticipants > 0
      ? room.maxParticipants
      : null

  const roomTypeVal = room.roomType ?? room.RoomType
  const isCustomType =
    roomTypeVal === 4 || roomTypeVal === "4" || roomTypeVal === "Custom"
  const hasMenuActions = Boolean(onCopyLink || isRoomOwner || onDelete)
  let isUnlimitedRoom = isCustomType || room.duration === null
  if (room.isUnlimited !== undefined && room.isUnlimited !== null) {
    isUnlimitedRoom = room.isUnlimited
  } else if (room.IsUnlimited !== undefined && room.IsUnlimited !== null) {
    isUnlimitedRoom = room.IsUnlimited
  }

  const isExpired =
    !isUnlimitedRoom &&
    (room.remainingSeconds === 0 ||
      room.RemainingSeconds === 0 ||
      room.remainingTime === "00:00")
  const durationText = (() => {
    if (isExpired) return customRooms.expiredLabel || "Expired"
    if (isUnlimitedRoom) {
      return customRooms.unlimited || t.rooms?.noLimit || "Unlimited"
    }
    if (room.remainingTime) return `${room.remainingTime}`
    if (room.RemainingTime) return `${room.RemainingTime}`
    if (room.remainingSeconds != null) {
      const s = room.remainingSeconds
      const m = Math.floor(s / 60)
      const sec = s % 60
      return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
    }
    if (room.RemainingSeconds != null) {
      const s = room.RemainingSeconds
      const m = Math.floor(s / 60)
      const sec = s % 60
      return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
    }
    if (room.duration && room.duration > 0) {
      return `${room.duration} ${t.rooms?.minutes || "phút"}`
    }
    return customRooms.unlimited || t.rooms?.noLimit || "Unlimited"
  })()

  const deleteConfirmMessage = (
    customRooms.deleteConfirmMessage ||
    `Bạn có chắc chắn muốn xóa "${room.name}"? Hành động này không thể hoàn tác.`
  ).replace("{{name}}", room.name || "")

  const handleCardClick = () => {
    if (isExpired) return
    if (onJoin) onJoin(roomId)
  }

  return (
    <>
      <div
        onClick={handleCardClick}
        style={{
          fontFamily: "var(--font-primary)",
          WebkitFontSmoothing: "antialiased",
        }}
        className={`group/card relative h-full w-full rounded-xl bg-white dark:bg-[#1A1A1A] flex flex-col overflow-hidden [isolation:isolate] border border-border dark:border-darkBorder shadow-sm select-none outline-offset-4 touch-manipulation ${
          isExpired
            ? "cursor-default"
            : "cursor-pointer hover:bg-[#F2F2F2] dark:hover:bg-[#272727] active:bg-[#E6E6E6] dark:active:bg-[#3D3D3D] [&:has(button:active)]:bg-[#F2F2F2] dark:[&:has(button:active)]:bg-[#272727]"
        }`}
      >
        {/* Top Header: Co-host Info & Action Menu */}
        <div
          className="pl-4 pr-1 py-3 flex items-center justify-between gap-2"
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="flex min-w-0 items-center gap-4">
            {!isRoomOwner ? (
              <>
                <Avatar
                  size={40}
                  src={currentUserProfile?.avatarImageUrl}
                  alt={currentUserProfile?.username || "User"}
                  name={
                    currentUserProfile?.nickname ||
                    currentUserProfile?.fullName ||
                    currentUserProfile?.username
                  }
                />
                <div className="min-w-0 leading-tight">
                  <p
                    className="truncate text-base font-bold text-gray-800 dark:text-neutral-100"
                    title={
                      currentUserProfile?.fullName ||
                      currentUserProfile?.nickname ||
                      currentUserProfile?.username ||
                      undefined
                    }
                  >
                    {currentUserProfile?.fullName ||
                      currentUserProfile?.nickname ||
                      currentUserProfile?.username ||
                      t.rooms?.coHost?.youAreCoHost ||
                      "Bạn là Co-host"}
                  </p>
                  <p className="text-sm font-medium text-secondary dark:text-[#AAAAAA]">
                    {t.rooms?.coHost?.badge || "Co-host"}
                  </p>
                </div>
              </>
            ) : hasCoHost ? (
              <>
                <Avatar
                  size={40}
                  src={assignedAvatar}
                  alt={assignedName || "Co-host"}
                  name={assignedName}
                  fallback={assignedInitials || <Crown aria-hidden="true" />}
                />
                <div className="min-w-0 leading-tight">
                  <p
                    className="truncate text-base font-bold text-gray-800 dark:text-neutral-100"
                    title={assignedName || undefined}
                  >
                    {assignedName ||
                      t.rooms?.assignedCoHost ||
                      "Co-host assigned"}
                  </p>
                  <p
                    className={`text-sm ${
                      isPending
                        ? "font-semibold text-amber-600 dark:text-amber-400"
                        : "font-medium text-secondary dark:text-[#AAAAAA]"
                    }`}
                  >
                    {isPending
                      ? t.courses?.createClass?.coHostPendingStatus ||
                        "Pending enrollment"
                      : "Co-host"}
                  </p>
                </div>
              </>
            ) : (
              <>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-dashed border-gray-300 bg-gray-50 text-gray-500 dark:border-neutral-700 dark:bg-neutral-800/60 dark:text-neutral-400">
                  <UserPlus aria-hidden="true" />
                </span>
                <p className="truncate text-base font-medium text-gray-500 dark:text-neutral-400">
                  {t.rooms?.coHost?.emptyShort ||
                    t.rooms?.coHost?.emptyRoom ||
                    "Chưa phân công co-host"}
                </p>
              </>
            )}
          </div>

          {hasMenuActions && (
            <div className="shrink-0">
              <Popover
                placement="bottom-right"
                estimatedWidth={200}
                estimatedHeight={200}
                trigger={
                  <IconButton
                    variant="ghost"
                    aria-label={customRooms.moreActions || "Thao tác"}
                    title={customRooms.moreActions || "Thao tác"}
                  >
                    <MoreVertical />
                  </IconButton>
                }
                content={(close) => (
                  <MenuList>
                    {onCopyLink && (
                      <MenuItem
                        icon={
                          isCopied ? (
                            <Check className="text-emerald-600" />
                          ) : (
                            <Link2 />
                          )
                        }
                        label={
                          customRooms.copyLink ||
                          t?.rooms?.copyLinkTooltip ||
                          "Copy link"
                        }
                        onClick={(e) => {
                          e.stopPropagation()
                          close()
                          onCopyLink(roomId)
                        }}
                      />
                    )}
                    {onEdit && isRoomOwner && (
                      <MenuItem
                        icon={<Pencil />}
                        label={customRooms.editTitle || "Chỉnh sửa"}
                        onClick={(e) => {
                          e.stopPropagation()
                          close()
                          onEdit(room)
                        }}
                      />
                    )}
                    {isRoomOwner && (
                      <MenuItem
                        icon={hasCoHost ? <Crown /> : <UserPlus />}
                        label={
                          hasCoHost
                            ? t.rooms?.coHost?.manage || "Manage co-host"
                            : t.rooms?.coHost?.add || "Add co-host"
                        }
                        onClick={(e) => {
                          e.stopPropagation()
                          close()
                          setCoHostModalOpen(true)
                        }}
                      />
                    )}
                    {isRoomOwner && hasCoHost && (
                      <MenuItem
                        icon={<UserMinus />}
                        label={t.rooms?.coHost?.removeCoHost || "Gỡ co-host"}
                        onClick={(e) => {
                          e.stopPropagation()
                          close()
                          setCoHostConfirmOpen(true)
                        }}
                      />
                    )}
                    {onDelete && (
                      <MenuItem
                        icon={<Trash2 />}
                        label={customRooms.deleteRoom || "Xóa phòng"}
                        className="text-red-600 dark:text-red-400"
                        onClick={(e) => {
                          e.stopPropagation()
                          close()
                          setIsDeleteModalOpen(true)
                        }}
                      />
                    )}
                  </MenuList>
                )}
              />
            </div>
          )}
        </div>

        {/* Thumbnail */}
        <div className="relative aspect-video w-full shrink-0 overflow-hidden border-y border-border dark:border-darkBorder">
          <div
            className="absolute inset-0 z-0 bg-cover bg-center blur-2xl scale-110 opacity-60"
            style={{ backgroundImage: `url(${displayThumbnail})` }}
          />
          <img
            src={displayThumbnail}
            onError={() => setImageError(true)}
            alt={room.name || "Room Cover"}
            className={`relative z-10 h-full w-full ${!imageError && room.thumbnailUrl ? "object-contain" : "object-cover"}`}
          />

          {!isExpired && (
            <div className="absolute inset-0 z-10 pointer-events-none group-hover/card:bg-black/20 dark:group-hover/card:bg-black/35" />
          )}

          {/* Top Left: Badges (Privacy, Level, Topic) */}
          <div className="absolute left-2 top-2 max-w-[calc(100%-16px)] flex items-center gap-2 z-20">
            {(isPrivate || hasPassword) && (
              <Badge
                color="dark"
                title={
                  isPrivate
                    ? t?.rooms?.filters?.visibilities?.Private || "Private room"
                    : customRooms.passwordRequired || "Password protected"
                }
                aria-label={
                  isPrivate
                    ? t?.rooms?.filters?.visibilities?.Private || "Private room"
                    : customRooms.passwordRequired || "Password protected"
                }
              >
                <Lock size={12} className="text-white shrink-0" />
              </Badge>
            )}
            <RoomBadges
              room={room}
              maxTopics={1}
              topicClassName="max-w-[120px] truncate"
            />
          </div>
        </div>

        {/* Content Section */}
        <div className="flex flex-1 flex-col p-4 gap-4">
          <h3 className="text-base font-bold line-clamp-2 text-black dark:text-white leading-snug">
            {room.name}
          </h3>

          {/* Footer Info */}
          <div className="mt-auto flex justify-between items-center gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Users
                size={18}
                className="shrink-0 text-secondary dark:text-[#AAAAAA]"
                aria-hidden="true"
              />
              <span className="text-sm text-secondary dark:text-[#AAAAAA] whitespace-nowrap">
                {maxParticipantsDisplay
                  ? `${currentCount}/${maxParticipantsDisplay} ${t.rooms?.people || "people"}`
                  : `${currentCount} ${t.rooms?.people || "people"}`}
              </span>
            </div>

            <div
              className="flex items-center gap-2"
              title={
                isExpired
                  ? customRooms.expiredWarning || "Expired — will be deleted"
                  : undefined
              }
            >
              <Clock
                size={18}
                className="shrink-0 text-secondary dark:text-[#AAAAAA]"
                aria-hidden="true"
              />
              <span className="text-sm text-secondary dark:text-[#AAAAAA] whitespace-nowrap">
                {durationText}
              </span>
            </div>
          </div>
        </div>
      </div>

      {isRoomOwner && (
        <CoHostModals
          roomName={room.name}
          roomType="room"
          enableFriendSearch
          isSaving={isAssigningCoHost || isUpdatingCoHost}
          isRevoking={isRevokingCoHost}
          coHostState={coHostState}
        />
      )}

      <ConfirmationModal
        open={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={() => {
          onDelete(roomId)
          setIsDeleteModalOpen(false)
        }}
        title={
          customRooms.deleteConfirmTitle ||
          customRooms.deleteConfirm ||
          "Xóa phòng?"
        }
        message={deleteConfirmMessage}
        cancelText={t.cancel || t.common?.cancel || "Hủy"}
        confirmText={isDeleting ? "..." : customRooms.delete || "Xóa"}
        confirmVariant="destructive"
      />
    </>
  )
}

export default React.memo(CustomRoomCard)
