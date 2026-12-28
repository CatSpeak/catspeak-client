import React from "react"
import { ShieldAlert, ShieldCheck, UserCheck } from "lucide-react"
import { toast } from "react-hot-toast"
import Avatar from "@/shared/components/ui/Avatar"
import { EmptyState } from "@/shared/components/ui/indicators"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGlobalVideoCall as useVideoCallContext } from "@/features/video-call/context/GlobalVideoCallProvider"
import { isRoomHost } from "@/features/video-call/utils/roomTypeHelpers"
import { canViewBannedList } from "@/features/video-call/utils/roomAccess"
import { resolveNumericRoomId } from "@/features/video-call/utils/roomId"
import { normalizeCoHost } from "@/features/co-host/constants"
import {
  useGetBannedParticipantsQuery,
  useGetRoomCoHostQuery,
  useUnbanParticipantMutation,
} from "@/store/api/roomsApi"

const BannedListTab = () => {
  const { t } = useLanguage()
  const pl = t?.rooms?.videoCall?.participantList || {}
  const {
    apiRoomId: contextApiRoomId,
    room,
    user,
    id: roomId,
    isHost: isHostFromContext,
  } = useVideoCallContext()
  const apiRoomId =
    resolveNumericRoomId(contextApiRoomId, roomId) ??
    resolveNumericRoomId(room?.id)
  const isHost = isHostFromContext || isRoomHost(room, user?.accountId)

  // Mirror the server contract: host + co-host with remove_student
  const { data: coHostData } = useGetRoomCoHostQuery(apiRoomId, {
    skip: !apiRoomId,
  })
  const canView = canViewBannedList({
    isHost,
    coHost: normalizeCoHost(coHostData),
    accountId: user?.accountId,
  })

  const {
    data: bannedData,
    isLoading: isBannedLoading,
    isError: isBannedError,
  } = useGetBannedParticipantsQuery(apiRoomId, {
    skip: !canView || !apiRoomId,
  })
  const [unbanParticipant, { isLoading: isUnbanning }] =
    useUnbanParticipantMutation()

  const bannedList = React.useMemo(() => {
    if (Array.isArray(bannedData)) return bannedData
    if (Array.isArray(bannedData?.data)) return bannedData.data
    if (Array.isArray(bannedData?.data?.data)) return bannedData.data.data
    return []
  }, [bannedData])

  const handleUnban = async (targetAccountId, name) => {
    if (!apiRoomId || isUnbanning) return
    try {
      await unbanParticipant({ id: apiRoomId, targetAccountId }).unwrap()
      toast.success(
        `${pl.successUnban || "Unbanned member"} ${name ? `(${name})` : ""}`
      )
    } catch (err) {
      toast.error(
        err?.data?.message ||
          pl.unbanFailed ||
          "Could not unban. Please try again.",
      )
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Loading state */}
      {isBannedLoading ? (
        <div className="bg-white dark:bg-[#272727] rounded-xl border border-[#e5e5e5] dark:border-[#3F3F3F] p-8 text-center text-sm text-neutral-400 dark:text-[#AAAAAA]">
          {t?.rooms?.waitingScreen?.loading || pl.loading || "Loading..."}
        </div>
      ) : isBannedError ? (
        <EmptyState
          icon={ShieldAlert}
          title={
            pl.forbiddenBannedList ||
            "You do not have permission to view this room's ban list."
          }
          variant="component"
        />
      ) : bannedList.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title={pl.noBannedMembersTitle || "No banned members yet"}
          description={
            pl.noBannedMembersDesc ||
            "Members removed by the host and banned from rejoining will appear here."
          }
          variant="component"
        />
      ) : (
        /* Banned Users List Card */
        <div className="bg-white dark:bg-[#272727] rounded-xl border border-[#e5e5e5] dark:border-[#3F3F3F] divide-y divide-[#e5e5e5] dark:divide-[#3F3F3F] overflow-hidden">
          {bannedList.map((item) => (
            <div
              key={item.accountId}
              className="flex items-center justify-between p-4 hover:bg-neutral-50/50 dark:hover:bg-[#333333] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Avatar
                  src={item.avatarImageUrl}
                  name={item.fullName}
                  size={40}
                />
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                    {item.fullName || `User #${item.accountId}`}
                  </span>
                  {/* RC-08: raw email is PII and is no longer returned/rendered. */}
                  <span className="text-xs text-neutral-500 dark:text-[#AAAAAA] truncate">
                    {pl.bannedTabShort || "Bị cấm"}
                  </span>
                </div>
              </div>

              <button
                type="button"
                className="shrink-0 min-h-[36px] text-xs font-semibold px-3.5 py-2 rounded-lg border border-neutral-300 dark:border-[#3F3F3F] text-neutral-700 dark:text-neutral-200 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-900/50 transition-all disabled:opacity-50 flex items-center gap-1.5"
                onClick={() => handleUnban(item.accountId, item.fullName)}
                disabled={isUnbanning}
              >
                <UserCheck size={14} />
                <span>{pl.unban || "Gỡ cấm"}</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default BannedListTab
