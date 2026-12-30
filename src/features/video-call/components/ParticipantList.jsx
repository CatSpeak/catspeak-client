import React, { useState, useMemo } from "react"
import { UserPlus, Settings2, Search, X, Hand, Users } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGlobalVideoCall as useVideoCallContext } from "@/features/video-call/context/GlobalVideoCallProvider"
import { isRoomHost } from "@/features/video-call/utils/roomTypeHelpers"
import { canViewBannedList } from "@/features/video-call/utils/roomAccess"
import {
  useGetRoomCoHostQuery,
  useGetRoomStateQuery,
  useGetWaitingQueueQuery,
} from "@/store/api/roomsApi"
import {
  normalizeCoHost,
  hasCoHostPermission,
  CO_HOST_PERMISSIONS,
} from "@/features/co-host/constants"
import { normalizeWaitingQueue } from "./waiting/waitingUtils"

import ParticipantItem from "./ParticipantItem"
import { useProximityVoice } from "@/features/video-call/lobby/proximity-voice/useProximityVoice"

import AdvancedModerationActions from "./AdvancedModerationActions"
import InviteParticipantModal from "./InviteParticipantModal"
import { IconButton, PillButton } from "@/shared/components/ui/buttons"
import Label from "@/shared/components/ui/Label"
import WaitingQueueTab from "./waiting/WaitingQueueTab"
import BannedListTab from "./settings/BannedListTab"
import RoomPoliciesTab from "./settings/RoomPoliciesTab"
import SearchInput from "@/shared/components/ui/inputs/SearchInput"
import { EmptyState } from "@/shared/components/ui/indicators"
import { AnimatePresence, motion as Motion } from "framer-motion"
import { accordionVariants } from "@/shared/constants/motion"

const parseMetadata = (metadata) => {
  if (!metadata) return {}
  try {
    return JSON.parse(metadata)
  } catch {
    return {}
  }
}

/**
 * Participant list panel.
 * Reads participants and local media state from VideoCallContext.
 * Features 4 tabs:
 * 1. Members (Participant list with search & bulk moderation actions)
 * 2. Waiting (Pre-join approval queue)
 * 3. Banned (Banned participant list & unban actions)
 * 4. Settings (Room policies, toggles & danger zone)
 */
const ParticipantList = ({ hideTitle, externalPending, onClose }) => {
  const { t } = useLanguage()
  const {
    participants,
    id: roomId,
    room,
    lkRoom,
    user,
    isHost: isHostFromContext,
  } = useVideoCallContext()
  const { locations: proximityLocations } = useProximityVoice(lkRoom)

  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [activeTab, setActiveTab] = useState("members")

  const pl = t.rooms.videoCall.participantList
  const isHost = isHostFromContext || isRoomHost(room, user?.accountId)

  // Co-host data & permissions
  const { data: coHostData } = useGetRoomCoHostQuery(roomId, {
    skip: !roomId,
  })
  const coHost = normalizeCoHost(coHostData)

  const canMuteAll =
    isHost ||
    hasCoHostPermission(coHost, user?.accountId, CO_HOST_PERMISSIONS.MUTE_ALL)
  const canToggleSelfUnmute =
    isHost ||
    hasCoHostPermission(
      coHost,
      user?.accountId,
      CO_HOST_PERMISSIONS.ALLOW_SELF_UNMUTE,
    )
  const canToggleSelfCamera =
    isHost ||
    hasCoHostPermission(
      coHost,
      user?.accountId,
      CO_HOST_PERMISSIONS.ALLOW_SELF_CAMERA,
    )
  const canManageLock =
    isHost ||
    hasCoHostPermission(coHost, user?.accountId, CO_HOST_PERMISSIONS.LOCK_CLASS)
  const canEndLive =
    isHost ||
    hasCoHostPermission(coHost, user?.accountId, CO_HOST_PERMISSIONS.END_CLASS)
  const canManageStudentShare =
    isHost ||
    hasCoHostPermission(
      coHost,
      user?.accountId,
      CO_HOST_PERMISSIONS.MANAGE_STUDENT_SHARE,
    )
  const canManageMemberRecording =
    isHost ||
    hasCoHostPermission(
      coHost,
      user?.accountId,
      CO_HOST_PERMISSIONS.ALLOW_MEMBER_RECORDING,
    )
  const canManageGame = isHost

  const canManagePolicies =
    isHost ||
    canMuteAll ||
    canToggleSelfUnmute ||
    canToggleSelfCamera ||
    canManageLock ||
    canEndLive ||
    canManageStudentShare ||
    canManageMemberRecording ||
    canManageGame

  // Room state for waiting queue / lock indicator
  const { data: roomState } = useGetRoomStateQuery(roomId, {
    skip: !roomId,
  })
  const roomStatePayload = roomState?.data ?? roomState
  const requireApproval = roomStatePayload?.settings?.requireApproval ?? false
  const isLocked = roomStatePayload?.settings?.roomLocked ?? false

  // Tab permissions
  const canViewWaiting =
    requireApproval &&
    (isHost ||
      hasCoHostPermission(
        coHost,
        user?.accountId,
        CO_HOST_PERMISSIONS.ADMIT_WAITING,
      ))

  const canViewBanned = canViewBannedList({
    isHost,
    coHost,
    accountId: user?.accountId,
  })

  const { data: waitingQueueData } = useGetWaitingQueueQuery(roomId, {
    skip: !roomId || !canViewWaiting,
  })
  const pendingCount =
    normalizeWaitingQueue(waitingQueueData)?.pendingCount ??
    normalizeWaitingQueue(waitingQueueData)?.pending?.length ??
    0

  // Fall back to "members" when the current tab becomes unauthorized. Derive
  // the effective tab during render instead of a cascading state effect.
  const safeActiveTab =
    (activeTab === "settings" && !canManagePolicies) ||
    (activeTab === "waiting" && !canViewWaiting) ||
    (activeTab === "banned" && !canViewBanned)
      ? "members"
      : activeTab

  // Participant list filtering & grouping
  const filteredParticipants = useMemo(() => {
    if (!searchQuery.trim()) return participants
    const q = searchQuery.toLowerCase().trim()
    return participants.filter((p) => {
      const name = (p.name || p.identity || "").toLowerCase()
      const meta = parseMetadata(p.metadata)
      const accountId = String(meta.accountId || "")
      return name.includes(q) || accountId.includes(q)
    })
  }, [participants, searchQuery])

  const raisedHandParticipants = useMemo(() => {
    return filteredParticipants.filter((p) => {
      const meta = parseMetadata(p.metadata)
      return meta.handRaised === true
    })
  }, [filteredParticipants])

  const otherParticipants = useMemo(() => {
    return filteredParticipants.filter((p) => {
      const meta = parseMetadata(p.metadata)
      return meta.handRaised !== true
    })
  }, [filteredParticipants])

  return (
    <div className="flex flex-col h-full w-full bg-white dark:bg-[#1A1A1A] text-foreground dark:text-white overflow-hidden">
      {/* Header — row 1: title + actions (desktop/tablet). On the mobile sheet
          (hideTitle) the redundant 52px action row is removed and the actions
          are folded into the single tab row to drop the ~40px dead space. */}
      <div className="shrink-0 bg-white dark:bg-[#1A1A1A]">
        {!hideTitle && (
          <div className="flex items-center justify-between pl-4 pr-1 min-h-[52px] gap-2">
            <span className="text-xl font-bold text-neutral-800 dark:text-white truncate flex-1 min-w-0">
              {pl.membersTab || pl.title} ({participants.length})
            </span>

            {/* Action buttons: Search, Invite & Close */}
            <div className="flex items-center shrink-0">
              <IconButton
                variant="ghost"
                onClick={() => {
                  setIsSearchOpen((prev) => !prev)
                  if (isSearchOpen && searchQuery) {
                    setSearchQuery("")
                  }
                }}
                title={pl.searchPlaceholder || "Tìm kiếm"}
                aria-label={pl.searchPlaceholder || "Tìm kiếm"}
              >
                <Search />
              </IconButton>

              <IconButton
                variant="ghost"
                onClick={() => setIsInviteModalOpen(true)}
                title={
                  t.rooms?.videoCall?.inviteParticipant || "Mời tham gia phòng"
                }
                aria-label={
                  t.rooms?.videoCall?.inviteParticipant || "Mời tham gia phòng"
                }
              >
                <UserPlus />
              </IconButton>

              {onClose && (
                <IconButton
                  variant="ghost"
                  onClick={onClose}
                  title={t?.close || "Close"}
                  aria-label={t?.close || "Close"}
                >
                  <X />
                </IconButton>
              )}
            </div>
          </div>
        )}

        {(hideTitle || canViewWaiting || canViewBanned || canManagePolicies) && (
          <div className="px-2 pb-1.5 border-b border-border dark:border-[#3F3F3F]">
            <div
              className="flex flex-nowrap items-center gap-1"
              role="tablist"
              aria-label={pl.membersTab || pl.title}
            >
              <button
                type="button"
                role="tab"
                aria-selected={safeActiveTab === "members"}
                onClick={() => setActiveTab("members")}
                className={`inline-flex min-h-[36px] min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-lg px-1.5 py-1.5 text-xs font-semibold transition-all sm:text-sm ${
                  safeActiveTab === "members"
                    ? "bg-cath-red-700 text-white shadow-xs"
                    : "text-neutral-600 dark:text-[#AAAAAA] hover:bg-cath-red-700/[0.08] dark:hover:bg-cath-red-700/20 hover:text-cath-red-700 dark:hover:text-red-400"
                }`}
              >
                <span className="truncate">{pl.membersTab || pl.title}</span>
                <span className="ml-1 hidden shrink-0 text-[11px] opacity-80 sm:inline">
                  ({participants.length})
                </span>
              </button>

              {canViewWaiting && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={safeActiveTab === "waiting"}
                  onClick={() => setActiveTab("waiting")}
                  className={`inline-flex min-h-[36px] min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-lg px-1.5 py-1.5 text-xs font-semibold transition-all gap-1 sm:text-sm ${
                    safeActiveTab === "waiting"
                      ? "bg-cath-red-700 text-white shadow-xs"
                      : "text-neutral-600 dark:text-[#AAAAAA] hover:bg-cath-red-700/[0.08] dark:hover:bg-cath-red-700/20 hover:text-cath-red-700 dark:hover:text-red-400"
                  }`}
                >
                  <span className="truncate">
                    {t?.rooms?.videoCall?.waitingQueue?.tab || "Chờ"}
                  </span>
                  {pendingCount > 0 && (
                    <span
                      className={`inline-flex items-center justify-center px-1.5 py-0.5 rounded-full text-xs font-bold ${
                        safeActiveTab === "waiting"
                          ? "bg-white text-cath-red-700"
                          : "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300"
                      }`}
                    >
                      {pendingCount}
                    </span>
                  )}
                </button>
              )}

              {canViewBanned && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={safeActiveTab === "banned"}
                  onClick={() => setActiveTab("banned")}
                  className={`inline-flex min-h-[36px] min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-lg px-1.5 py-1.5 text-xs font-semibold transition-all sm:text-sm ${
                    safeActiveTab === "banned"
                      ? "bg-cath-red-700 text-white shadow-xs"
                      : "text-neutral-600 dark:text-[#AAAAAA] hover:bg-cath-red-700/[0.08] dark:hover:bg-cath-red-700/20 hover:text-cath-red-700 dark:hover:text-red-400"
                  }`}
                >
                  <span className="truncate">
                    {pl.bannedTabShort || "Bị cấm"}
                  </span>
                </button>
              )}

              {canManagePolicies && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={safeActiveTab === "settings"}
                  onClick={() => setActiveTab("settings")}
                  className={`inline-flex min-h-[36px] min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-lg px-1.5 py-1.5 text-xs font-semibold transition-all gap-1 sm:text-sm ${
                    safeActiveTab === "settings"
                      ? "bg-cath-red-700 text-white shadow-xs"
                      : "text-neutral-600 dark:text-[#AAAAAA] hover:bg-cath-red-700/[0.08] dark:hover:bg-cath-red-700/20 hover:text-cath-red-700 dark:hover:text-red-400"
                  }`}
                >
                  <Settings2 size={15} className="shrink-0" />
                  <span className="truncate">{pl.settingsTab || "Cài đặt"}</span>
                  {isLocked && (
                    <span
                      className={`flex h-2 w-2 rounded-full shrink-0 ${
                        safeActiveTab === "settings"
                          ? "bg-white"
                          : "bg-cath-red-700 dark:bg-red-500"
                      }`}
                    />
                  )}
                </button>
              )}

              {/* Mobile sheet: actions folded into the tab row (no extra row). */}
              {hideTitle && (
                <div className="flex items-center shrink-0">
                  <IconButton
                    variant="ghost"
                    onClick={() => {
                      setIsSearchOpen((prev) => !prev)
                      if (isSearchOpen && searchQuery) {
                        setSearchQuery("")
                      }
                    }}
                    title={pl.searchPlaceholder || "Tìm kiếm"}
                    aria-label={pl.searchPlaceholder || "Tìm kiếm"}
                  >
                    <Search />
                  </IconButton>
                  <IconButton
                    variant="ghost"
                    onClick={() => setIsInviteModalOpen(true)}
                    title={
                      t.rooms?.videoCall?.inviteParticipant ||
                      "Mời tham gia phòng"
                    }
                    aria-label={
                      t.rooms?.videoCall?.inviteParticipant ||
                      "Mời tham gia phòng"
                    }
                  >
                    <UserPlus />
                  </IconButton>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Tab 1: Members */}
      {safeActiveTab === "members" && (
        <div className="flex flex-col flex-1 min-h-0">
          {/* Integrated Search Input (when toggled open or when search query is active) */}
          <AnimatePresence initial={false}>
            {(isSearchOpen || searchQuery) && (
              <Motion.div
                variants={accordionVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className="overflow-hidden shrink-0"
              >
                <div
                  className={`p-4 ${
                    raisedHandParticipants.length > 0 ? "pb-0" : ""
                  }`}
                >
                  <SearchInput
                    value={searchQuery}
                    onChange={setSearchQuery}
                    onClear={() => setSearchQuery("")}
                    placeholder={pl.searchPlaceholder || "Tìm theo tên..."}
                  />
                </div>
              </Motion.div>
            )}
          </AnimatePresence>

          {/* Thao tác nâng cao (Collapsible advanced actions toolbar & modals) */}
          <AdvancedModerationActions coHost={coHost} />

          {/* Participant list items */}
          <div className="flex-1 overflow-y-auto">
            {/* Empty search */}
            {filteredParticipants.length === 0 && searchQuery && (
              <EmptyState
                icon={Search}
                title={pl.noSearchResults || "Không tìm thấy thành viên nào."}
                variant="component"
              >
                <PillButton
                  variant="ghost"
                  onClick={() => setSearchQuery("")}
                  className="mt-2"
                  innerClassName="!text-cath-red-700 hover:!text-cath-red-800 dark:!text-red-400 dark:hover:!text-red-300 font-semibold"
                >
                  {t?.courses?.clearSearch || pl?.clearSearch || "Xóa tìm kiếm"}
                </PillButton>
              </EmptyState>
            )}

            {/* Section: Đang giơ tay */}
            {raisedHandParticipants.length > 0 && (
              <div>
                <Label as="div" className="px-4 pt-4 mb-1">
                  <span>
                    {pl.raisedHandsSection || "Đang giơ tay"} (
                    {raisedHandParticipants.length})
                  </span>
                </Label>

                <ul className="flex flex-col">
                  {raisedHandParticipants.map((participant) => (
                    <li key={participant.identity} className="w-full">
                      <ParticipantItem
                        participant={participant}
                        hostAccountId={room?.creatorId}
                        coHostAccountId={coHost?.coHostAccountId}
                        location={proximityLocations?.[participant.identity]}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Section: Các thành viên khác */}
            {otherParticipants.length > 0 && (
              <div>
                {raisedHandParticipants.length > 0 && (
                  <Label as="div" className="px-4 pt-4 mb-1">
                    <span>
                      {pl.membersSection || "Thành viên khác"} (
                      {otherParticipants.length})
                    </span>
                  </Label>
                )}
                <ul className="flex flex-col">
                  {otherParticipants.map((participant) => (
                    <li key={participant.identity} className="w-full">
                      <ParticipantItem
                        participant={participant}
                        hostAccountId={room?.creatorId}
                        coHostAccountId={coHost?.coHostAccountId}
                        location={proximityLocations?.[participant.identity]}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Empty state: bạn là người duy nhất trong phòng */}
            {!searchQuery &&
              raisedHandParticipants.length === 0 &&
              otherParticipants.length === 0 && (
                <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 dark:bg-[#272727] text-neutral-400 dark:text-[#AAAAAA]">
                    <Users size={22} aria-hidden="true" />
                  </div>
                  <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-200">
                    {pl.emptyRoomTitle || "Chỉ có bạn trong phòng"}
                  </span>
                  <span className="text-[11px] leading-relaxed text-neutral-500 dark:text-[#AAAAAA]">
                    {pl.emptyRoomHint ||
                      "Mời thành viên tham gia để bắt đầu trò chuyện."}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsInviteModalOpen(true)}
                    className="mt-1 inline-flex h-8 items-center gap-1.5 rounded-lg bg-cath-red-700 px-3 text-xs font-semibold text-white transition-all hover:bg-cath-red-800 active:scale-[0.98]"
                  >
                    <UserPlus size={14} aria-hidden="true" />
                    <span>
                      {t.rooms?.videoCall?.inviteParticipant ||
                        "Mời tham gia phòng"}
                    </span>
                  </button>
                </div>
              )}
          </div>
        </div>
      )}

      {/* Tab 2: Waiting Queue */}
      {canViewWaiting && safeActiveTab === "waiting" && (
        <div className="flex-1 overflow-y-auto">
          <WaitingQueueTab roomId={roomId} externalPending={externalPending} />
        </div>
      )}

      {/* Tab 3: Banned List */}
      {canViewBanned && safeActiveTab === "banned" && (
        <div className="flex-1 overflow-y-auto p-3">
          <BannedListTab />
        </div>
      )}

      {/* Tab 4: Settings & Policies */}
      {canManagePolicies && safeActiveTab === "settings" && (
        <RoomPoliciesTab coHost={coHost} />
      )}

      {/* Invite Modal */}
      <InviteParticipantModal
        open={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        roomId={roomId}
      />
    </div>
  )
}

export default ParticipantList
