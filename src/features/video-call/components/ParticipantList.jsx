import React, { useState, useMemo, useContext } from "react"
import {
  UserPlus,
  Search,
  X,
  Users,
  ChevronLeft,
} from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGlobalVideoCall as useVideoCallContext } from "@/features/video-call/context/GlobalVideoCallProvider"
import { VideoTilePinContext } from "@/features/video-call/context/videoCallContext"
import { isRoomHost } from "@/features/video-call/utils/roomTypeHelpers"
import { canViewBannedList } from "@/features/video-call/utils/roomAccess"
import { resolveNumericRoomId } from "@/features/video-call/utils/roomId"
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
import Tabs from "@/shared/components/ui/navigation/Tabs"
import { AnimatePresence, motion as Motion } from "framer-motion"
import { accordionVariants, M3_MOTION } from "@/shared/constants/motion"
import { useTabAnimation } from "@/shared/hooks/useTabAnimation"

const tabSlideVariants = {
  enter: (direction) => ({ x: direction > 0 ? "100%" : "-100%" }),
  active: { x: "0%" },
  exit: (direction) => ({ x: direction > 0 ? "-100%" : "100%" }),
}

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
    apiRoomId: contextApiRoomId,
    id: roomId,
    room,
    lkRoom,
    user,
    isHost: isHostFromContext,
  } = useVideoCallContext()
  const { locations: proximityLocations } = useProximityVoice(lkRoom)
  const { pinnedParticipantId } = useContext(VideoTilePinContext) || {}
  const apiRoomId = resolveNumericRoomId(contextApiRoomId, roomId)

  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [activeTab, setActiveTab] = useState("members")

  const pl = t.rooms.videoCall.participantList
  const isHost = isHostFromContext || isRoomHost(room, user?.accountId)

  // Co-host data & permissions
  const { data: coHostData } = useGetRoomCoHostQuery(apiRoomId, {
    skip: !apiRoomId,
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
  const { data: roomState } = useGetRoomStateQuery(apiRoomId, {
    skip: !apiRoomId,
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

  const { data: waitingQueueData } = useGetWaitingQueueQuery(apiRoomId, {
    skip: !apiRoomId || !canViewWaiting,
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

  const waitingTabLabel = t?.rooms?.videoCall?.waitingQueue?.tab || "Chờ"
  const { shouldReduceMotion } = useTabAnimation()

  const panelTabs = useMemo(() => {
    const items = [
      {
        id: "members",
        label: pl.membersTab || pl.title,
      },
    ]

    if (canViewWaiting) {
      items.push({
        id: "waiting",
        label: waitingTabLabel,
        badge: pendingCount > 0 ? pendingCount : undefined,
        badgeColor: safeActiveTab === "waiting" ? "cath-red" : "amber",
      })
    }

    if (canViewBanned) {
      items.push({
        id: "banned",
        label: pl.bannedTabShort || "Bị cấm",
      })
    }

    if (canManagePolicies) {
      items.push({
        id: "settings",
        label: pl.settingsTab || "Cài đặt",
        badge: isLocked ? (
          <span className="flex h-2 w-2 rounded-full shrink-0 bg-cath-red-700 dark:bg-red-500" />
        ) : undefined,
      })
    }

    return items
  }, [
    pl.membersTab,
    pl.title,
    pl.bannedTabShort,
    pl.settingsTab,
    waitingTabLabel,
    canViewWaiting,
    pendingCount,
    safeActiveTab,
    canViewBanned,
    canManagePolicies,
    isLocked,
  ])

  const [prevTab, setPrevTab] = useState(safeActiveTab)
  const [tabDirection, setTabDirection] = useState(1)

  if (safeActiveTab !== prevTab) {
    const tabIds = panelTabs.map((item) => item.id)
    const prevIdx = tabIds.indexOf(prevTab)
    const nextIdx = tabIds.indexOf(safeActiveTab)
    if (prevIdx !== -1 && nextIdx !== -1) {
      setTabDirection(nextIdx >= prevIdx ? 1 : -1)
    }
    setPrevTab(safeActiveTab)
  }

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

  const raisedHandIdSet = useMemo(
    () => new Set(raisedHandParticipants.map((p) => p.identity)),
    [raisedHandParticipants],
  )
  const regularParticipants = useMemo(
    () =>
      filteredParticipants.filter((p) => !raisedHandIdSet.has(p.identity)),
    [filteredParticipants, raisedHandIdSet],
  )

  const isParticipantPinned = (p) => {
    if (pinnedParticipantId == null || !p) return false
    const meta = parseMetadata(p.metadata)
    const key = p.identity ?? meta.accountId ?? null
    return key != null && String(pinnedParticipantId) === String(key)
  }

  return (
    <div className="flex flex-col h-full w-full bg-white dark:bg-[#1A1A1A] text-foreground dark:text-white overflow-hidden">
      {/* Header — row 1: title + actions. On mobile (hideTitle), render a
          back button instead of a trailing close button so the tab row stays
          dedicated to Tabs only. */}
      <div className="shrink-0 bg-white dark:bg-[#1A1A1A]">
        <div
          className={`flex items-center justify-between min-h-16 gap-1 ${
            hideTitle ? "pl-1 pr-1" : "pl-4 pr-1"
          }`}
        >
          {hideTitle && onClose && (
            <IconButton
              variant="ghost"
              onClick={onClose}
              title={t?.back || "Back"}
              aria-label={t?.back || "Back"}
            >
              <ChevronLeft />
            </IconButton>
          )}

          <span className="text-xl font-bold truncate flex-1 min-w-0">
            {pl.membersTab || pl.title}
          </span>

          {/* Action buttons: Search, Invite & Close (desktop/tablet) */}
          <div className="flex items-center shrink-0">
            <IconButton
              variant="ghost"
              onClick={() => {
                if (safeActiveTab !== "members") {
                  setActiveTab("members")
                  setIsSearchOpen(true)
                  return
                }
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

            {!hideTitle && onClose && (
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

        {(hideTitle ||
          canViewWaiting ||
          canViewBanned ||
          canManagePolicies) && (
          <div className="min-w-0">
            <Tabs
              id="participant-list-tabs"
              tabs={panelTabs}
              activeTab={safeActiveTab}
              onChange={setActiveTab}
            />
          </div>
        )}
      </div>

      <div className="grid flex-1 min-h-0 overflow-hidden">
        <AnimatePresence initial={false} custom={tabDirection}>
          <Motion.div
            key={safeActiveTab}
            custom={tabDirection}
            variants={shouldReduceMotion ? undefined : tabSlideVariants}
            initial={shouldReduceMotion ? false : "enter"}
            animate="active"
            exit={shouldReduceMotion ? undefined : "exit"}
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : { x: M3_MOTION.standard.spatial.fast }
            }
            className="col-start-1 row-start-1 flex flex-col min-h-0 min-w-0 overflow-hidden"
          >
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
                          placeholder={
                            pl.searchPlaceholder || "Tìm theo tên..."
                          }
                        />
                      </div>
                    </Motion.div>
                  )}
                </AnimatePresence>

                {/* Thao tác nâng cao (Collapsible advanced actions toolbar & modals) */}
                <AdvancedModerationActions coHost={coHost} />

                {/* Participant list items */}
                <div className="flex-1 overflow-y-auto pb-4">
                  {/* Empty search */}
                  {filteredParticipants.length === 0 && searchQuery && (
                    <EmptyState
                      icon={Search}
                      title={
                        pl.noSearchResults || "Không tìm thấy thành viên nào."
                      }
                      variant="component"
                    >
                      <PillButton
                        variant="ghost"
                        onClick={() => setSearchQuery("")}
                        className="mt-2"
                        innerClassName="!text-cath-red-700 hover:!text-cath-red-800 dark:!text-red-400 dark:hover:!text-red-300 font-semibold"
                      >
                        {t?.courses?.clearSearch ||
                          pl?.clearSearch ||
                          "Xóa tìm kiếm"}
                      </PillButton>
                    </EmptyState>
                  )}

                  {/* Section: Đang giơ tay (Google Meet style: separate queue at
                top; raised-hand members are deduplicated from Members below) */}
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
                          <li
                            key={`raised-${participant.identity}`}
                            className="w-full"
                          >
                            <ParticipantItem
                              participant={participant}
                              hostAccountId={room?.creatorId}
                              coHostAccountId={coHost?.coHostAccountId}
                              isPinned={isParticipantPinned(participant)}
                              showOnlyHand
                              location={proximityLocations?.[participant.identity]}
                            />
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Section: Tất cả thành viên */}
                  {regularParticipants.length > 0 && (
                    <div>
                      <Label as="div" className="px-4 pt-4 mb-1">
                        <span>
                          {pl.membersTab || pl.title} (
                          {regularParticipants.length})
                        </span>
                      </Label>
                      <ul className="flex flex-col">
                        {regularParticipants.map((participant) => (
                          <li key={participant.identity} className="w-full">
                            <ParticipantItem
                              participant={participant}
                              hostAccountId={room?.creatorId}
                              coHostAccountId={coHost?.coHostAccountId}
                              isPinned={isParticipantPinned(participant)}
                              location={proximityLocations?.[participant.identity]}
                            />
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Empty state: bạn là người duy nhất trong phòng */}
                  {!searchQuery && filteredParticipants.length === 0 && (
                    <EmptyState
                      icon={Users}
                      title={pl.emptyRoomTitle || "Chỉ có bạn trong phòng"}
                      description={
                        pl.emptyRoomHint ||
                        "Mời thành viên tham gia để bắt đầu trò chuyện."
                      }
                      variant="component"
                    >
                      <PillButton
                        variant="primary"
                        startIcon={<UserPlus />}
                        onClick={() => setIsInviteModalOpen(true)}
                        className="mt-3"
                      >
                        {t.rooms?.videoCall?.inviteParticipant ||
                          "Mời tham gia phòng"}
                      </PillButton>
                    </EmptyState>
                  )}
                </div>
              </div>
            )}

            {/* Tab 2: Waiting Queue */}
            {canViewWaiting && safeActiveTab === "waiting" && (
              <div className="flex-1 overflow-y-auto">
                <WaitingQueueTab
                  roomId={apiRoomId}
                  externalPending={externalPending}
                />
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
          </Motion.div>
        </AnimatePresence>
      </div>

      {/* Invite Modal */}
      <InviteParticipantModal
        open={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        roomId={apiRoomId}
      />
    </div>
  )
}

export default ParticipantList
