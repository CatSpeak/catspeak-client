import React, { useState, useMemo, useRef } from "react"
import {
  motion as Motion,
  AnimatePresence,
  useReducedMotion,
} from "framer-motion"
import { MicOff, VideoOff, Hand, ShieldAlert, ChevronDown } from "lucide-react"
import { toast } from "react-hot-toast"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import ListItem from "@/shared/components/ui/ListItem"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGlobalVideoCall as useVideoCallContext } from "@/features/video-call/context/GlobalVideoCallProvider"
import {
  isRoomHost,
  isCustomRoom,
} from "@/features/video-call/utils/roomTypeHelpers"
import { safeSetLiveKitMetadata } from "@/features/video-call/utils/livekitMetadataUtils"
import {
  useMuteAllParticipantsMutation,
  useCameraOffAllMutation,
  useLowerAllHandsMutation,
  useRestrictVoiceAllMutation,
} from "@/store/api/roomsApi"
import {
  hasCoHostPermission,
  CO_HOST_PERMISSIONS,
} from "@/features/co-host/constants"
import { resolveCoHostErrorMessage } from "@/features/co-host/errors"
import { resolveNumericRoomId } from "@/features/video-call/utils/roomId"

const parseMetadata = (metadata) => {
  if (!metadata) return {}
  try {
    return JSON.parse(metadata)
  } catch {
    return {}
  }
}

/**
 * Collapsible accordion for room-wide moderation actions:
 * - Mute All
 * - Camera Off All
 * - Lower All Hands
 * - Restrict Voice All
 */
const AdvancedModerationActions = ({ coHost }) => {
  const { t } = useLanguage()
  const pl = t.rooms.videoCall.participantList
  const prefersReducedMotion = useReducedMotion()

  const {
    participants,
    apiRoomId: contextApiRoomId,
    id: roomId,
    room,
    user,
    lkRoom,
    isHost: isHostFromContext,
    restrictionByAccountId,
  } = useVideoCallContext()
  const apiRoomId = resolveNumericRoomId(contextApiRoomId, roomId)

  const isCustom = isCustomRoom(room?.roomType)
  const isHost = isHostFromContext || isRoomHost(room, user?.accountId)

  const [advancedOpen, setAdvancedOpen] = useState(false)

  // Permissions
  const canMuteAll =
    isHost ||
    hasCoHostPermission(coHost, user?.accountId, CO_HOST_PERMISSIONS.MUTE_ALL)
  const canCameraOffAll =
    isHost ||
    hasCoHostPermission(
      coHost,
      user?.accountId,
      CO_HOST_PERMISSIONS.CAMERA_OFF_ALL,
    )
  const canLowerAllHands =
    isHost ||
    hasCoHostPermission(
      coHost,
      user?.accountId,
      CO_HOST_PERMISSIONS.LOWER_ALL_HANDS,
    )
  const canBlockAllMics =
    isHost ||
    hasCoHostPermission(
      coHost,
      user?.accountId,
      CO_HOST_PERMISSIONS.BLOCK_ALL_MICS,
    )

  // Modals state
  const [muteAllConfirmOpen, setMuteAllConfirmOpen] = useState(false)
  const [cameraOffAllConfirmOpen, setCameraOffAllConfirmOpen] = useState(false)
  const [lowerHandsConfirmOpen, setLowerHandsConfirmOpen] = useState(false)
  const [blockAllMicsConfirmOpen, setBlockAllMicsConfirmOpen] = useState(false)

  // Mutations
  const [muteAllApi, { isLoading: isMutingAll }] =
    useMuteAllParticipantsMutation()
  const [cameraOffAllApi, { isLoading: isCameraOffAll }] =
    useCameraOffAllMutation()
  const [lowerAllHandsApi, { isLoading: isLoweringHands }] =
    useLowerAllHandsMutation()
  const [blockAllMicsApi, { isLoading: isBlockingAllMics }] =
    useRestrictVoiceAllMutation()

  // RC-11: one synchronous in-flight lock shared by every bulk moderation
  // action so a double-click (or a double-tapped confirm) can never fire the
  // same request twice.
  const bulkInFlightRef = useRef(false)

  // Computed counts
  const totalRaisedHands = useMemo(() => {
    return participants.filter((p) => {
      const meta = parseMetadata(p.metadata)
      return meta.handRaised === true
    }).length
  }, [participants])

  const voiceBlockAllMicsCount = useMemo(() => {
    return participants.filter((p) => {
      const meta = parseMetadata(p.metadata)
      const accountId = meta.accountId
      if (accountId == null || accountId === "") return false
      if (String(accountId) === String(user?.accountId)) return false
      if (String(accountId) === String(room?.creatorId)) return false
      return (
        restrictionByAccountId?.[String(accountId)]?.isVoiceRestricted !== true
      )
    }).length
  }, [participants, user?.accountId, room?.creatorId, restrictionByAccountId])

  // Handlers
  const handleMuteAll = () => {
    setMuteAllConfirmOpen(true)
  }

  const confirmMuteAll = async () => {
    setMuteAllConfirmOpen(false)
    if (!apiRoomId || bulkInFlightRef.current) return
    bulkInFlightRef.current = true
    try {
      await muteAllApi(apiRoomId).unwrap()
    } catch (err) {
      console.warn("Backend mute-all API response:", err)
      toast.error(resolveCoHostErrorMessage(err, t, pl.forbiddenMuteAll))
      return
    } finally {
      bulkInFlightRef.current = false
    }
    if (lkRoom?.localParticipant) {
      try {
        const payload = new TextEncoder().encode(
          JSON.stringify({
            action: "MUTE_ALL",
            senderId: String(user?.accountId ?? ""),
            senderIdentity: String(lkRoom.localParticipant.identity ?? ""),
          }),
        )
        lkRoom.localParticipant.publishData(payload, {
          topic: "moderation",
          reliable: true,
        })
      } catch (e) {
        console.error("Failed to broadcast MUTE_ALL:", e)
      }
    }
    toast.success(pl.successMuteAll)
  }

  const confirmCameraOffAll = async () => {
    setCameraOffAllConfirmOpen(false)
    if (!apiRoomId || bulkInFlightRef.current) return
    bulkInFlightRef.current = true
    try {
      await cameraOffAllApi(apiRoomId).unwrap()
    } catch (err) {
      toast.error(
        resolveCoHostErrorMessage(
          err,
          t,
          pl.forbiddenCameraOffAll || pl.forbiddenMedia,
        ),
      )
      return
    } finally {
      bulkInFlightRef.current = false
    }
    if (lkRoom?.localParticipant) {
      try {
        const payload = new TextEncoder().encode(
          JSON.stringify({
            action: "CAMERA_OFF_ALL",
            senderId: String(user?.accountId ?? ""),
            senderIdentity: String(lkRoom.localParticipant.identity ?? ""),
          }),
        )
        lkRoom.localParticipant.publishData(payload, {
          topic: "moderation",
          reliable: true,
        })
      } catch (e) {
        console.error("Failed to broadcast CAMERA_OFF_ALL:", e)
      }
    }
    toast.success(
      pl.successCameraOffAll || "Đã tắt camera tất cả mọi người (trừ bạn).",
    )
  }

  const handleLowerAllHands = () => {
    if (totalRaisedHands === 0) {
      toast(pl.noHandsRaised)
      return
    }
    setLowerHandsConfirmOpen(true)
  }

  const confirmLowerAllHands = async () => {
    setLowerHandsConfirmOpen(false)
    if (!apiRoomId || bulkInFlightRef.current) return
    bulkInFlightRef.current = true
    try {
      const res = await lowerAllHandsApi(apiRoomId).unwrap()
      if (lkRoom?.localParticipant) {
        safeSetLiveKitMetadata(lkRoom.localParticipant, {
          handRaised: false,
          handRaisedAt: 0,
        })
        try {
          const payload = new TextEncoder().encode(
            JSON.stringify({ action: "LOWER_ALL_HANDS" }),
          )
          lkRoom.localParticipant.publishData(payload, {
            topic: "moderation",
            reliable: true,
          })
        } catch (e) {
          console.error("Failed to broadcast LOWER_ALL_HANDS:", e)
        }
      }
      const loweredCount =
        res?.data?.loweredCount ?? res?.loweredCount ?? totalRaisedHands
      toast.success(
        pl.successLowerAllHands.replace("{count}", String(loweredCount)),
      )
    } catch (err) {
      toast.error(resolveCoHostErrorMessage(err, t, pl.forbiddenLowerHands))
    } finally {
      bulkInFlightRef.current = false
    }
  }

  const handleBlockAllMics = () => {
    setBlockAllMicsConfirmOpen(true)
  }

  const confirmBlockAllMics = async () => {
    setBlockAllMicsConfirmOpen(false)
    if (!apiRoomId || bulkInFlightRef.current) return
    bulkInFlightRef.current = true
    try {
      const res = await blockAllMicsApi(apiRoomId).unwrap()
      const restrictedCount =
        res?.data?.restrictedCount ??
        res?.restrictedCount ??
        voiceBlockAllMicsCount
      toast.success(
        (isCustom
          ? pl.successRestrictVoiceAllRoom || pl.successRestrictVoiceAll
          : pl.successRestrictVoiceAll
        ).replace("{count}", String(restrictedCount)),
      )
    } catch (err) {
      const msg = err?.data?.message || err?.error || ""
      if (err?.status === 404) {
        toast.error(pl.noActiveSession)
      } else if (err?.status === 409) {
        toast.error(msg || pl.alreadyVoiceRestricted)
      } else {
        toast.error(
          resolveCoHostErrorMessage(err, t, pl.forbiddenRestrictVoice),
        )
      }
    } finally {
      bulkInFlightRef.current = false
    }
  }

  const canShowActions =
    isHost ||
    canMuteAll ||
    canCameraOffAll ||
    canBlockAllMics ||
    canLowerAllHands

  if (!canShowActions) return null

  return (
    <>
      <div className="shrink-0 border-b border-border dark:border-[#3F3F3F]">
        <button
          type="button"
          onClick={() => setAdvancedOpen((v) => !v)}
          aria-expanded={advancedOpen}
          className="flex h-14 w-full items-center justify-between px-4 text-left text-gray-900 dark:text-gray-100 transition-colors hover:bg-neutral-100 dark:hover:bg-[#272727] cursor-pointer"
        >
          <span className="text-base font-medium">
            {pl.advancedActions || "Thao tác nâng cao"}
          </span>
          <ChevronDown
            size={24}
            aria-hidden="true"
            className={`shrink-0 text-neutral-500 dark:text-[#AAAAAA] transition-transform duration-200 ${
              advancedOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        <AnimatePresence initial={false}>
          {advancedOpen && (
            <Motion.div
              key="advanced-actions"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.18, ease: "easeInOut" }
              }
              className="overflow-hidden"
            >
              <div className="flex flex-col">
                {(isHost || canMuteAll) && (
                  <ListItem
                    hoverEffect
                    onClick={isMutingAll ? undefined : handleMuteAll}
                    aria-disabled={isMutingAll}
                    className={
                      isMutingAll
                        ? "opacity-45 pointer-events-none"
                        : "cursor-pointer"
                    }
                    leftContent={<MicOff aria-hidden="true" />}
                  >
                    <span className="truncate">{pl.muteAll}</span>
                  </ListItem>
                )}

                {canCameraOffAll && (
                  <ListItem
                    hoverEffect
                    onClick={
                      isCameraOffAll
                        ? undefined
                        : () => setCameraOffAllConfirmOpen(true)
                    }
                    aria-disabled={isCameraOffAll}
                    className={
                      isCameraOffAll
                        ? "opacity-45 pointer-events-none"
                        : "cursor-pointer"
                    }
                    leftContent={<VideoOff aria-hidden="true" />}
                  >
                    <span className="truncate">{pl.cameraOffAll}</span>
                  </ListItem>
                )}

                {(isHost || canLowerAllHands) && (
                  <ListItem
                    hoverEffect
                    onClick={
                      totalRaisedHands === 0 || isLoweringHands
                        ? undefined
                        : handleLowerAllHands
                    }
                    title={
                      totalRaisedHands === 0
                        ? pl.noHandsRaised
                        : pl.lowerAllHands
                    }
                    aria-disabled={totalRaisedHands === 0 || isLoweringHands}
                    className={
                      totalRaisedHands === 0 || isLoweringHands
                        ? "opacity-45 pointer-events-none"
                        : "cursor-pointer"
                    }
                    leftContent={<Hand aria-hidden="true" />}
                    rightText={
                      totalRaisedHands > 0 ? (
                        <span className="text-secondary">
                          {totalRaisedHands}
                        </span>
                      ) : undefined
                    }
                  >
                    <span className="truncate">{pl.lowerAllHands}</span>
                  </ListItem>
                )}

                {(isHost || canBlockAllMics) && (
                  <ListItem
                    hoverEffect
                    onClick={isBlockingAllMics ? undefined : handleBlockAllMics}
                    aria-disabled={isBlockingAllMics}
                    className={
                      isBlockingAllMics
                        ? "opacity-45 pointer-events-none"
                        : "cursor-pointer"
                    }
                    leftContent={<ShieldAlert aria-hidden="true" />}
                  >
                    <span className="truncate">{pl.restrictVoiceAll}</span>
                  </ListItem>
                )}
              </div>
            </Motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Confirmation Modals for Bulk Moderation */}
      <ConfirmationModal
        open={muteAllConfirmOpen}
        onClose={() => setMuteAllConfirmOpen(false)}
        onConfirm={confirmMuteAll}
        title={pl.confirmMuteAllTitle || pl.muteAll}
        message={pl.confirmMuteAll}
        confirmText={pl.muteAll}
        confirmVariant="destructive"
      />

      <ConfirmationModal
        open={cameraOffAllConfirmOpen}
        onClose={() => setCameraOffAllConfirmOpen(false)}
        onConfirm={confirmCameraOffAll}
        title={
          pl.confirmCameraOffAllTitle || pl.cameraOffAll || "Tắt camera tất cả"
        }
        message={
          pl.confirmCameraOffAll ||
          "Bạn có chắc muốn tắt camera của tất cả mọi người trong phòng?"
        }
        confirmText={pl.cameraOffAll || "Tắt camera tất cả"}
        confirmVariant="destructive"
        isPending={isCameraOffAll}
      />

      <ConfirmationModal
        open={lowerHandsConfirmOpen}
        onClose={() => setLowerHandsConfirmOpen(false)}
        onConfirm={confirmLowerAllHands}
        title={pl.confirmLowerHandsTitle || pl.lowerAllHands}
        message={pl.confirmLowerHands.replace(
          "{count}",
          String(totalRaisedHands),
        )}
        confirmText={pl.lowerAllHands}
        confirmVariant="default"
        isPending={isLoweringHands}
      />

      <ConfirmationModal
        open={blockAllMicsConfirmOpen}
        onClose={() => setBlockAllMicsConfirmOpen(false)}
        onConfirm={confirmBlockAllMics}
        title={
          isCustom
            ? pl.confirmRestrictVoiceAllTitleRoom ||
              pl.restrictVoiceAllRoom ||
              pl.confirmRestrictVoiceAllTitle ||
              pl.restrictVoiceAll
            : pl.confirmRestrictVoiceAllTitle || pl.restrictVoiceAll
        }
        message={
          isCustom
            ? (
                pl.confirmRestrictVoiceAllRoom || pl.confirmRestrictVoiceAll
              ).replace("{count}", String(voiceBlockAllMicsCount))
            : pl.confirmRestrictVoiceAll.replace(
                "{count}",
                String(voiceBlockAllMicsCount),
              )
        }
        confirmText={
          isCustom
            ? pl.restrictVoiceAllRoom || pl.restrictVoiceAll
            : pl.restrictVoiceAll
        }
        confirmVariant="destructive"
        isPending={isBlockingAllMics}
      />
    </>
  )
}

export default AdvancedModerationActions
