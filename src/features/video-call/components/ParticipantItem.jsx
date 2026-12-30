import React, { useMemo, useContext } from "react"
import { motion as Motion, useReducedMotion } from "framer-motion"
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Hand,
  MessageSquareOff,
  ShieldAlert,
  Pin,
} from "lucide-react"
import { useIsSpeaking } from "@livekit/components-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import Avatar from "@/shared/components/ui/Avatar"
import { ParticipantActionPopover } from "./ParticipantActionPopover"
import NetworkQualityBadge from "./NetworkQualityBadge"
import { useParticipantConnectionQuality } from "@/features/video-call/hooks/useParticipantConnectionQualities"
import { useGlobalVideoCall as useVideoCallContext } from "@/features/video-call/context/GlobalVideoCallProvider"
import { VideoTilePinContext } from "@/features/video-call/context/videoCallContext"
import { getParticipantTheme } from "@/features/video-call/utils/participantTheme"
import { sanitizeAvatarUrl } from "@/features/video-call/utils/livekitMetadataUtils"

/**
 * A single row in the participant list.
 * Uses LiveKit Participant object properties directly.
 */
const ParticipantItem = React.memo(function ParticipantItem({
  participant,
  hostAccountId,
  coHostAccountId,
  networkQuality,
  isPinned: isPinnedProp,
  showOnlyHand = false,
  location,
}) {
  const { t } = useLanguage()
  const {
    micOn: localMicOn,
    cameraOn: localCameraOn,
    user,
    restrictionByAccountId,
  } = useVideoCallContext()
  const pinContext = useContext(VideoTilePinContext)
  const isSpeaking = useIsSpeaking(participant)
  const effectiveQuality = useParticipantConnectionQuality(
    participant,
    networkQuality,
  )
  const prefersReducedMotion = useReducedMotion()
  const pl = t.rooms.videoCall.participantList

  const isLocal = participant.isLocal
  const isMicOn = isLocal
    ? localMicOn
    : (participant.isMicrophoneEnabled ?? false)
  const isCameraOn = isLocal
    ? localCameraOn
    : (participant.isCameraEnabled ?? false)

  const parseMetadata = (metadata) => {
    if (!metadata) return {}
    try {
      return JSON.parse(metadata)
    } catch {
      return {}
    }
  }
  const meta = parseMetadata(participant.metadata)
  const accountId = meta.accountId || (isLocal ? user?.accountId : null)
  const isHandRaised = meta.handRaised === true
  const avatarUrl = sanitizeAvatarUrl(meta.avatarImageUrl)
  const pinKey = participant.identity ?? accountId ?? null
  const isPinned =
    isPinnedProp !== undefined
      ? Boolean(isPinnedProp)
      : Boolean(
          pinContext?.pinnedParticipantId != null &&
            pinKey != null &&
            String(pinContext.pinnedParticipantId) === String(pinKey),
        )

  // Ticket 02: live chat/voice restriction badges.
  const restriction =
    accountId != null ? restrictionByAccountId?.[String(accountId)] || {} : {}
  const isChatRestricted = restriction.isChatRestricted === true
  const isVoiceRestricted = restriction.isVoiceRestricted === true

  // Role chip: host wins over co-host; a participant can only be one of them.
  const isThisHost =
    accountId != null &&
    hostAccountId != null &&
    String(accountId) === String(hostAccountId)
  const isThisCoHost =
    !isThisHost &&
    accountId != null &&
    coHostAccountId != null &&
    String(accountId) === String(coHostAccountId)

  const name =
    participant.name || participant.identity || (isLocal ? pl.you : pl.guest)

  const theme = useMemo(
    () => getParticipantTheme(participant.identity || name),
    [participant.identity, name],
  )

  const leftContent = (
    <div className="relative shrink-0">
      <Avatar
        size={40}
        name={name}
        src={avatarUrl}
        speaking={isSpeaking}
        className={theme?.avatarClass || ""}
      />
    </div>
  )

  const hasRole = isThisHost || isThisCoHost
  const roleLabel = [
    isThisHost && (pl.hostBadge || "Chủ phòng"),
    isThisCoHost && (pl.coHostBadge || "Co-host"),
  ]
    .filter(Boolean)
    .join(" · ")

  const isThreeLine = hasRole

  const statusChip = (on, onTitle, offTitle, onIcon, offIcon) => {
    const icon = on ? onIcon : offIcon
    return (
      <span
        title={on ? onTitle : offTitle}
        className={`flex items-center justify-center shrink-0 ${
          on
            ? "text-cath-red-700 dark:text-red-400"
            : "text-neutral-400 dark:text-[#AAAAAA]"
        }`}
      >
        {React.isValidElement(icon)
          ? React.cloneElement(icon, { size: icon.props.size ?? 18 })
          : icon}
        <span className="sr-only">{on ? onTitle : offTitle}</span>
      </span>
    )
  }

  const handIcon =
    showOnlyHand && isHandRaised ? (
      <Motion.div
        animate={
          prefersReducedMotion
            ? undefined
            : { rotate: [0, 20, -10, 20, -10, 0] }
        }
        transition={
          prefersReducedMotion
            ? undefined
            : {
                repeat: Infinity,
                duration: 1.5,
                ease: "easeInOut",
                repeatDelay: 1,
              }
        }
        style={{ originX: 0.7, originY: 0.7 }}
        className="flex flex-shrink-0 items-center justify-center"
      >
        <Hand
          size={18}
          className="text-amber-500 dark:text-amber-400"
          aria-hidden="true"
        />
      </Motion.div>
    ) : null

  const statusIconsRow = (
    <div className="flex h-5 items-center gap-1">
      {isChatRestricted && (
        <span
          title={pl.chatRestrictedBadge || "Chat restricted"}
          className="flex shrink-0 items-center justify-center text-amber-600 dark:text-amber-400"
        >
          <MessageSquareOff size={18} aria-hidden="true" />
          <span className="sr-only">
            {pl.chatRestrictedBadge || "Chat restricted"}
          </span>
        </span>
      )}
      {isVoiceRestricted && (
        <span
          title={pl.voiceRestrictedBadge || "Voice restricted"}
          className="flex shrink-0 items-center justify-center text-amber-600 dark:text-amber-400"
        >
          <ShieldAlert size={18} aria-hidden="true" />
          <span className="sr-only">
            {pl.voiceRestrictedBadge || "Voice restricted"}
          </span>
        </span>
      )}
      {statusChip(
        isMicOn,
        pl.micOn,
        pl.micOff,
        <Mic size={18} />,
        <MicOff size={18} />,
      )}
      {statusChip(
        isCameraOn,
        pl.camOn,
        pl.camOff,
        <Video size={18} />,
        <VideoOff size={18} />,
      )}
      <NetworkQualityBadge
        quality={effectiveQuality}
        participantName={name}
        className="ml-0.5"
      />
    </div>
  )

  return (
    <ParticipantActionPopover
      participant={participant}
      className="w-full block"
      triggerClassName="w-full block text-left"
    >
      <div
        className={`flex w-full gap-4 px-4 text-gray-900 dark:text-gray-100 hover:bg-neutral-100 dark:hover:bg-[#272727] cursor-pointer active:bg-itemActiveHover dark:active:bg-[#3D3D3D] ${
          isThreeLine ? "items-start py-3" : "h-[72px] items-center"
        }`}
      >
        {leftContent}

        <div className="flex min-w-0 flex-1 flex-col">
          {hasRole && (
            <span className="truncate text-xs text-secondary">{roleLabel}</span>
          )}
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="min-w-0 truncate text-neutral-900 dark:text-neutral-100 font-medium">
              {name} {isLocal && pl.youSuffix}
            </span>
            {isPinned && (
              <span
                data-testid="participant-pinned-badge"
                title={t?.rooms?.videoCall?.videoTile?.pinned || "Đã ghim"}
                className="inline-flex shrink-0 items-center justify-center rounded-full bg-cath-red-700/10 px-1.5 py-0.5 text-cath-red-700 dark:bg-red-500/20 dark:text-red-400"
              >
                <Pin size={12} className="fill-current" aria-hidden="true" />
                <span className="sr-only">
                  {t?.rooms?.videoCall?.videoTile?.pinned || "Đã ghim"}
                </span>
              </span>
            )}
            {location?.mode === "3d" ? (
              <span
                title={`3D${location.scene ? ` · ${location.scene}` : ""}`}
                className="shrink-0 rounded-md bg-emerald-100 dark:bg-emerald-950/50 px-1.5 py-px text-[9px] font-semibold text-emerald-700 dark:text-emerald-300"
              >
                3D{location.scene ? ` · ${location.scene}` : ""}
              </span>
            ) : location?.mode === "2d" ? (
              <span
                title="2D"
                className="shrink-0 rounded-md bg-neutral-100 dark:bg-neutral-800 px-1.5 py-px text-[9px] font-semibold text-neutral-600 dark:text-neutral-300"
              >
                2D
              </span>
            ) : null}
          </div>
          {statusIconsRow}
        </div>

        {handIcon}
      </div>
    </ParticipantActionPopover>
  )
})

ParticipantItem.displayName = "ParticipantItem"

export default ParticipantItem
