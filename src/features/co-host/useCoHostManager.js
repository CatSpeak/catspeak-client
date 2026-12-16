import { useMemo, useState } from "react"
import { toast } from "react-hot-toast"
import { useAuth } from "@/features/auth"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGetBannedParticipantsQuery } from "@/store/api/roomsApi"
import { useGetFriendsQuery } from "@/store/api/social/friendshipApi"
import { resolveCoHostErrorMessage } from "./errors"

const mapFriendCandidate = (item) => {
  const friend = item?.friend || item?.user || item || {}
  const accountId =
    friend.accountId ?? friend.id ?? friend.userId ?? item?.accountId
  if (accountId == null) return null
  return {
    accountId,
    name:
      friend.username || friend.name || friend.nickname || friend.email || "",
    email: friend.email || "",
    avatar:
      friend.avatarImageUrl ||
      friend.avatarUrl ||
      friend.meetingAvatarUrl ||
      "",
  }
}

const extractBannedIds = (payload) => {
  const list = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.data)
      ? payload.data
      : Array.isArray(payload?.data?.data)
        ? payload.data.data
        : []
  return list
    .map((item) => item?.accountId ?? item?.bannedAccountId ?? item?.id)
    .filter((id) => id != null)
}

/**
 * Manages co-host candidate resolution, modal state, and assign/update/revoke mutations.
 */
export const useCoHostManager = ({
  roomId,
  roomType = "room",
  coHost,
  candidates = [],
  enableFriendSearch = false,
  excludeAccountIds = [],
  onAssign,
  onUpdate,
  onRevoke,
}) => {
  const { t } = useLanguage()
  const { user } = useAuth()
  const [modalOpen, setModalOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [revokeSuccessOpen, setRevokeSuccessOpen] = useState(false)

  const currentUserId = user?.accountId ?? user?.id ?? user?.userId

  const { data: friendsData, isFetching: isFriendsFetching } =
    useGetFriendsQuery(currentUserId, {
      skip: !enableFriendSearch || !currentUserId || !modalOpen,
    })
  const { data: bannedData } = useGetBannedParticipantsQuery(roomId, {
    skip: !enableFriendSearch || roomId == null || !modalOpen,
  })

  const hasCoHost = coHost?.coHostAccountId != null
  const initialAccountId = coHost?.coHostAccountId ?? null
  const initialPermissions = useMemo(
    () => coHost?.permissions ?? [],
    [coHost],
  )

  const participantIds = useMemo(
    () =>
      new Set(
        (candidates || [])
          .map((c) => c?.accountId)
          .filter((id) => id != null)
          .map(String),
      ),
    [candidates],
  )

  const mergedCandidates = useMemo(() => {
    const excluded = new Set(
      [...excludeAccountIds, currentUserId]
        .filter((id) => id != null)
        .map(String),
    )
    const banned = new Set(extractBannedIds(bannedData).map(String))
    const byId = new Map()

    const add = (candidate, { keep = false } = {}) => {
      if (!candidate || candidate.accountId == null) return
      const key = String(candidate.accountId)
      if (byId.has(key)) return
      if (!keep && (excluded.has(key) || banned.has(key))) return
      byId.set(key, candidate)
    }

    if (coHost?.coHostAccountId != null) {
      const assignedId = String(coHost.coHostAccountId)
      add(
        {
          accountId: coHost.coHostAccountId,
          name: coHost.coHostName || coHost.name || "",
          email: coHost.coHostEmail || coHost.email || "",
          avatar: coHost.coHostAvatarUrl || coHost.avatar || "",
          inRoom: participantIds.has(assignedId),
        },
        { keep: true },
      )
    }

    ;(candidates || []).forEach((p) =>
      add({
        accountId: p?.accountId,
        name:
          p?.name ?? p?.fullName ?? p?.nickname ?? p?.username ?? p?.email ?? "",
        email: p?.email ?? "",
        avatar: p?.avatar ?? p?.avatarUrl ?? "",
        inRoom: true,
      }),
    )

    if (enableFriendSearch) {
      const friends = Array.isArray(friendsData)
        ? friendsData
        : Array.isArray(friendsData?.data)
          ? friendsData.data
          : []
      friends.forEach((item) => {
        const friend = mapFriendCandidate(item)
        if (friend) add({ ...friend, inRoom: false })
      })
    }

    return [...byId.values()]
  }, [
    candidates,
    coHost,
    excludeAccountIds,
    currentUserId,
    bannedData,
    participantIds,
    enableFriendSearch,
    friendsData,
  ])

  const assignedCandidate = useMemo(
    () =>
      mergedCandidates.find(
        (c) => String(c.accountId) === String(coHost?.coHostAccountId),
      ),
    [mergedCandidates, coHost],
  )
  const assignedName =
    assignedCandidate?.name || coHost?.coHostName || coHost?.name || ""
  const assignedAvatar =
    assignedCandidate?.avatar ||
    coHost?.coHostAvatarUrl ||
    coHost?.avatar ||
    coHost?.avatarUrl ||
    coHost?.avatarImageUrl ||
    ""
  const assignedInitials = assignedName
    ? assignedName.trim().slice(0, 2).toUpperCase()
    : ""

  const handleSubmit = async ({ coHostAccountId, permissions }) => {
    try {
      if (hasCoHost) {
        const samePerson =
          String(coHost?.coHostAccountId) === String(coHostAccountId)
        if (samePerson) {
          await onUpdate?.({ permissions })
          toast.success(
            t.rooms?.coHost?.permissionsUpdated ||
              "Co-host permissions updated.",
          )
        } else {
          await onAssign?.({ coHostAccountId, permissions })
          toast.success(t.rooms?.coHost?.replaced || "Co-host replaced.")
        }
      } else {
        await onAssign?.({ coHostAccountId, permissions })
        toast.success(t.rooms?.coHost?.assigned || "Co-host assigned.")
      }
      setModalOpen(false)
    } catch (err) {
      toast.error(
        resolveCoHostErrorMessage(
          err,
          t,
          err?.data?.message ||
            t.rooms?.coHost?.assignError ||
            "Could not assign co-host. Please try again.",
          roomType,
        ),
      )
    }
  }

  const handleRevoke = async () => {
    try {
      await onRevoke?.()
      setConfirmOpen(false)
      setModalOpen(false)
      setRevokeSuccessOpen(true)
    } catch (err) {
      toast.error(
        resolveCoHostErrorMessage(
          err,
          t,
          err?.data?.message ||
            t.rooms?.coHost?.revokeError ||
            "Could not remove co-host. Please try again.",
          roomType,
        ),
      )
    }
  }

  return {
    hasCoHost,
    isPending: Boolean(coHost?.isPending),
    assignedName,
    assignedAvatar,
    assignedInitials,
    initialAccountId,
    initialPermissions,
    mergedCandidates,
    isFriendsFetching,
    modalOpen,
    setModalOpen,
    confirmOpen,
    setConfirmOpen,
    revokeSuccessOpen,
    setRevokeSuccessOpen,
    handleSubmit,
    handleRevoke,
  }
}
