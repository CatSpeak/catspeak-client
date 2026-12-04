import React, { useState } from "react"
import { Check, UserPlus, Users } from "lucide-react"
import RequestButton from "@/shared/components/ui/buttons/RequestButton"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"

const TeacherFriendCard = ({
  user,
  t,
  isAuthenticated,
  isOwnProfile,
  onOpen,
  onFollowToggle,
  onAuthRequired,
  isFollowPending,
  viewerAccountId,
}) => {
  const name = user?.fullName || user?.username || "Người dùng"
  const safeCoverUrl = getSafeMediaUrl(user?.coverImageUrl)
  const safeAvatarUrl = getSafeMediaUrl(user?.avatarImageUrl)
  const [failedCoverUrl, setFailedCoverUrl] = useState(null)
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null)
  const coverError = Boolean(safeCoverUrl) && failedCoverUrl === safeCoverUrl
  const avatarError = Boolean(safeAvatarUrl) && failedAvatarUrl === safeAvatarUrl

  const friendshipStatus = user?.friendshipStatus
  const isFollowing = Boolean(user?.isFollowing)
  const isSelf =
    user?.isSelf ||
    (viewerAccountId != null &&
      String(user?.accountId) === String(viewerAccountId))

  return (
    <article
      onClick={() => onOpen?.(user)}
      className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-[#3F3F3F] dark:bg-[#1A1A1A]"
    >
      <div className="relative h-20 bg-gradient-to-r from-slate-800 to-zinc-900">
        {safeCoverUrl && !coverError && (
          <img
            src={safeCoverUrl}
            alt=""
            onError={() => setFailedCoverUrl(safeCoverUrl)}
            className="h-full w-full object-cover"
          />
        )}
        <div className="absolute -bottom-6 left-3 h-14 w-14 overflow-hidden rounded-full border-2 border-white bg-slate-200 dark:border-[#1A1A1A] dark:bg-[#2A2A2A]">
          {safeAvatarUrl && !avatarError ? (
            <img
              src={safeAvatarUrl}
              alt={name}
              onError={() => setFailedAvatarUrl(safeAvatarUrl)}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center text-sm font-black text-slate-500 dark:text-gray-300">
              {name.slice(0, 1).toUpperCase()}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2 px-4 pb-4 pt-8">
        <h3 className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              onOpen?.(user)
            }}
            className="block max-w-full truncate text-left hover:underline focus:outline-none focus-visible:underline"
          >
            {name}
          </button>
        </h3>

        {isAuthenticated && user?.mutualFriendsCount != null && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-gray-400">
            <Users size={12} />
            {t?.profile?.teacherProfile?.mutualFriends?.replace(
              "{{count}}",
              user.mutualFriendsCount,
            ) || `${user.mutualFriendsCount} bạn chung`}
          </span>
        )}

        {!isOwnProfile && !isSelf && (
          <div
            className="mt-auto flex items-center gap-1.5 pt-2"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              disabled={isFollowPending}
              onClick={() => onFollowToggle?.(user)}
              className={`inline-flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold transition disabled:opacity-60 ${
                isFollowing
                  ? "border border-slate-200 text-slate-600 dark:border-[#3F3F3F] dark:text-gray-300"
                  : "bg-[#990011]/10 text-[#990011] hover:bg-[#990011]/15 dark:bg-[#FF6B6B]/15 dark:text-[#FF8A8A]"
              }`}
            >
              {isFollowing ? <Check size={12} /> : <UserPlus size={12} />}
              {isFollowing
                ? t?.profile?.teacherProfile?.following || "Đang theo dõi"
                : t?.profile?.teacherProfile?.follow || "Theo dõi"}
            </button>

            {isAuthenticated ? (
              <RequestButton
                id={user?.accountId}
                relationship={{
                  isFriend: friendshipStatus === "Friends",
                  friendshipStatus,
                  friendshipId: user?.friendshipId,
                  isFollowing,
                  isOutgoingRequest: friendshipStatus === "PendingSent",
                  isIncomingRequest: friendshipStatus === "PendingReceived",
                }}
                t={t}
                className="!flex-1 !rounded-lg !px-2 !py-1.5 !text-[11px]"
              />
            ) : (
              <button
                type="button"
                onClick={onAuthRequired}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#990011] px-2 py-1.5 text-[11px] font-bold text-white dark:bg-[#B20514]"
              >
                <UserPlus size={12} />
                {t?.profile?.teacherProfile?.addFriend || "Kết bạn +"}
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  )
}

export default TeacherFriendCard
