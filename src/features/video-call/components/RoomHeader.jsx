import React, { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { AnimatePresence, motion as Motion } from "framer-motion"
import { useParams, Link } from "react-router-dom"
import { MainLogo, MainLogoDark, IconLogo } from "@/shared/assets/icons/logo"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGlobalVideoCall as useVideoCallContext } from "@/features/video-call/context/GlobalVideoCallProvider"
import { useSessionCountdown } from "../context/videoCallHotContexts"
import { useSessionTimer } from "@/features/video-call"
import { IconButton } from "@/shared/components/ui/buttons"
import Badge from "@/shared/components/ui/indicators/Badge"
import ListItem from "@/shared/components/ui/ListItem"
import { Copy, HelpCircle, RefreshCcw, Bot, MoreVertical, Leaf, Zap } from "lucide-react"
import { copyRoomLink } from "@/shared/utils/shareUtils"
import {
  isCustomRoom,
  isRoomHost,
} from "@/features/video-call/utils/roomTypeHelpers"
import { useCreateRoomInviteLinkMutation } from "@/store/api/roomsApi"
import BugReportModal from "@/features/bug-report/components/BugReportModal"
import { RoomBadges } from "@/features/rooms"
import NetworkStatusPopover from "./NetworkStatusPopover"
import {
  formatLevel,
  formatTopic,
  getValidRoomTopics,
} from "@/features/rooms/utils/formatters"

import {
  formatRecordingElapsed,
  parseRecordingStartTimeMs,
} from "@/features/video-call/hooks/useRecordingStatus"

const RecordingIndicatorBadge = ({
  isRecording,
  recordingStartTime,
  formattedTime: sharedFormattedTime,
  t,
}) => {
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [prevRecording, setPrevRecording] = useState(isRecording)
  const hasSharedTimer = sharedFormattedTime != null

  if (isRecording !== prevRecording) {
    setPrevRecording(isRecording)
    setElapsedSeconds(0)
  }

  // Only run a local fallback timer when context does not supply recordingStatus.formattedTime
  // (keeps RoomHeader & RecordingButton on one synchronized clock in production).
  useEffect(() => {
    if (!isRecording || hasSharedTimer) return undefined
    let cancelled = false
    const parsedStart = parseRecordingStartTimeMs(recordingStartTime)
    const anchorMs = parsedStart ?? Date.now()
    const update = () => {
      if (!cancelled) {
        setElapsedSeconds(
          Math.max(0, Math.floor((Date.now() - anchorMs) / 1000)),
        )
      }
    }
    Promise.resolve().then(update)
    const timer = setInterval(update, 1000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [isRecording, recordingStartTime, hasSharedTimer])

  if (!isRecording) return null

  const formattedTime = hasSharedTimer
    ? sharedFormattedTime
    : formatRecordingElapsed(elapsedSeconds)
  const recText = t?.recordings?.badge?.rec || "REC"
  const recAria =
    t?.recordings?.badge?.recordingAria || "Recording in progress"

  return (
    <div
      data-testid="room-header-rec-badge"
      role="status"
      aria-live="off"
      aria-label={`${recAria} (${formattedTime})`}
      title={`${recAria} (${formattedTime})`}
      className="mr-1 inline-flex shrink-0 items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700 dark:border-red-800/70 dark:bg-red-950/80 dark:text-red-200"
    >
      <span
        className="relative flex h-2 w-2 shrink-0 items-center justify-center"
        aria-hidden="true"
      >
        <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-red-600 dark:bg-red-400 opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-red-600 dark:bg-red-400" />
      </span>
      <span className="tracking-wider uppercase">{recText}</span>
      <span
        data-testid="room-header-rec-timer"
        className="tabular-nums font-semibold"
      >
        {formattedTime}
      </span>
    </div>
  )
}

const RoomHeader = () => {
  const { t } = useLanguage()
  const { lang, id: routeRoomId } = useParams()
  const {
    room,
    user,
    closingRemainingSeconds: fallbackClosingRemainingSeconds,
    showTroubleshoot,
    setShowTroubleshoot,
    isAISession,
    isExternalAgentSupported: contextExternalAgentSupported,
    connectedExternalAgents = [],
    setShowExternalAgentModal,
    isDataSaver = false,
    toggleDataSaver,
    isLowPower = false,
    toggleLowPower,
    isRecording = false,
    recordingStartTime = null,
    recordingStatus = null,
  } = useVideoCallContext()
  const closingRemainingSeconds = useSessionCountdown({
    closingRemainingSeconds: fallbackClosingRemainingSeconds ?? null,
  })?.closingRemainingSeconds
  // Fail closed: fall back to the custom-room check only when the context
  // does not provide an explicit support flag.
  const isExternalAgentSupported =
    contextExternalAgentSupported !== undefined
      ? Boolean(contextExternalAgentSupported)
      : isCustomRoom(room?.roomType)
  const [createInviteLink] = useCreateRoomInviteLinkMutation()
  const [isReportOpen, setIsReportOpen] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const { formattedRemaining, formattedMax, hasDuration } = useSessionTimer(
    room?.createDate,
    room?.duration,
    closingRemainingSeconds,
  )

  const rawRoomName = room?.name || "General"
  const roomMetaItems = [
    room?.requiredLevel ? formatLevel(room.requiredLevel, t) : null,
    ...getValidRoomTopics(room).map((topic) => formatTopic(topic, t)),
  ].filter(Boolean)
  const copyLinkLabel = t?.rooms?.videoCall?.copyLink || "Copy meeting link"
  const reportBugLabel =
    t?.bugReport?.buttonTooltip || t?.helpBox?.helpTooltip || "Báo cáo sự cố"
  const troubleshootLabel =
    t?.rooms?.videoCall?.reconnect || "Khắc phục sự cố kết nối"

  useEffect(() => {
    if (!isMobileMenuOpen) return
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setIsMobileMenuOpen(false)
    }
    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [isMobileMenuOpen])

  const handleCopyLink = () => {
    copyRoomLink({
      baseUrl: window.location.href,
      room,
      successMessage: t?.rooms?.videoCall?.linkCopied,
      isHost: isRoomHost(room, user?.accountId),
      requestInviteLink: (id) => createInviteLink(id).unwrap(),
    })
  }

  return (
    <div className="flex items-center justify-between bg-white dark:bg-[#1A1A1A] pl-4 pr-1 gap-1 h-16 shrink-0">
      {/* Left: Logo + room title & metadata */}
      <div className="flex items-center gap-4 min-w-0 flex-1 overflow-hidden">
        {/* Logo: compact icon on mobile, full wordmark on md+ */}
        <div className="flex shrink-0 items-center">
          <div className="flex items-center gap-4 p-0">
            <Link
              to={`/${lang || "en"}/community`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <img
                src={IconLogo}
                alt="Cat Speak logo"
                className="h-10 w-10 shrink-0 md:hidden"
              />
              <img
                src={MainLogo}
                alt="Cat Speak logo"
                className="hidden h-10 w-auto md:block dark:hidden"
              />
              <img
                src={MainLogoDark}
                alt="Cat Speak logo"
                className="hidden h-10 w-auto md:dark:block"
              />
            </Link>
          </div>
        </div>

        {/* Room title (line 1) + timer & desktop badges (line 2) */}
        <div className="flex flex-col min-w-0 flex-1">
          <div
            className="text-xl font-bold text-foreground dark:text-white truncate"
            title={rawRoomName}
          >
            {rawRoomName}
          </div>
          <div className="flex items-center gap-2 min-w-0 overflow-hidden text-xs text-secondary dark:text-[#AAAAAA]">
            {hasDuration && (
              <span className="tabular-nums shrink-0">
                {formattedRemaining} / {formattedMax}
              </span>
            )}
            {/* Level & topics as quiet muted text on md+ (badges stay in the mobile sheet) */}
            {roomMetaItems.length > 0 && (
              <div className="hidden md:flex items-center gap-2 min-w-0 overflow-hidden">
                {roomMetaItems.map((item, idx) => (
                  <React.Fragment key={`${item}-${idx}`}>
                    {(hasDuration || idx > 0) && (
                      <span
                        aria-hidden="true"
                        className="h-1 w-1 rounded-full bg-current opacity-60 shrink-0"
                      />
                    )}
                    <span className="truncate">{item}</span>
                  </React.Fragment>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right: live recording badge + live AI agent indicator + header actions */}
      <div className="flex items-center shrink-0">
        <RecordingIndicatorBadge
          isRecording={Boolean(isRecording)}
          recordingStartTime={recordingStartTime}
          formattedTime={recordingStatus?.formattedTime ?? null}
          t={t}
        />
        {/* External AI agent badge (kept visible on mobile for privacy) */}
        {!isAISession &&
          isExternalAgentSupported &&
          connectedExternalAgents.length > 0 && (
            <button
              type="button"
              onClick={() => setShowExternalAgentModal?.(true)}
              title={
                t?.rooms?.videoCall?.externalAiAgent?.listeningTooltip ||
                "AI Agent của thành viên chỉ nhận âm thanh, video camera và chia sẻ màn hình cuộc họp — Bấm để xem hoặc gỡ"
              }
              aria-label={
                t?.rooms?.videoCall?.externalAiAgent?.ariaOpenAgentSettings ||
                "Open external AI agent settings"
              }
              className="mr-1 inline-flex shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer"
            >
              <Badge
                color="emerald"
                size="sm"
                className="cursor-pointer hover:bg-emerald-200/80 dark:hover:bg-emerald-900/60 transition-colors"
              >
                <Bot
                  size={12}
                  className="shrink-0 animate-pulse motion-reduce:animate-none"
                  aria-hidden="true"
                />
                <span className="hidden xl:inline-block max-w-[160px] truncate">
                  {connectedExternalAgents.length === 1
                    ? (
                        t?.rooms?.videoCall?.externalAiAgent
                          ?.listeningBadgeSingle || "{{name}} đang nghe"
                      ).replace(
                        "{{name}}",
                        connectedExternalAgents[0].agentName,
                      )
                    : (
                        t?.rooms?.videoCall?.externalAiAgent
                          ?.listeningBadgeMulti ||
                        "{{count}} AI Agents đang nghe"
                      ).replace(
                        "{{count}}",
                        String(connectedExternalAgents.length),
                      )}
                </span>
                <span className="xl:hidden whitespace-nowrap">
                  {connectedExternalAgents.length} AI
                </span>
              </Badge>
            </button>
          )}
        {isDataSaver && (
          <button
            type="button"
            data-testid="data-saver-pill"
            onClick={() => toggleDataSaver?.()}
            aria-pressed={true}
            aria-label={
              t?.rooms?.videoCall?.network?.dataSaverPillAria ||
              "Data saver is active. Click to turn off"
            }
            title={
              t?.rooms?.videoCall?.network?.dataSaverPillAria ||
              "Data saver is active. Click to turn off"
            }
            className="mr-1 inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60 transition-colors cursor-pointer touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-600"
          >
            <Leaf size={14} className="shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">
              {t?.rooms?.videoCall?.network?.dataSaverPill || "Data saver"}
            </span>
          </button>
        )}
        {isLowPower && (
          <button
            type="button"
            data-testid="low-power-pill"
            onClick={() => toggleLowPower?.()}
            aria-pressed={true}
            aria-label={
              t?.rooms?.videoCall?.network?.lowPowerPillAria ||
              t?.rooms?.videoCall?.network?.lowPowerPill ||
              "Low-Power Mode is active. Click to turn off"
            }
            title={
              t?.rooms?.videoCall?.network?.lowPowerPillAria ||
              t?.rooms?.videoCall?.network?.lowPowerPill ||
              "Low-Power Mode is active. Click to turn off"
            }
            className="mr-1 inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-sky-100 px-2.5 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:hover:bg-sky-900/60 transition-colors cursor-pointer touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-600"
          >
            <Zap size={14} className="shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">
              {t?.rooms?.videoCall?.network?.lowPowerPill || "Low-Power"}
            </span>
          </button>
        )}
        <NetworkStatusPopover placement="bottom" />
        {/* Desktop action group */}
        <div className="hidden md:flex items-center">
          <IconButton
            variant="ghost"
            title={copyLinkLabel}
            aria-label={copyLinkLabel}
            onClick={handleCopyLink}
          >
            <Copy />
          </IconButton>
          <IconButton
            variant="ghost"
            onClick={() => setIsReportOpen(true)}
            title={reportBugLabel}
            aria-label={reportBugLabel}
          >
            <HelpCircle />
          </IconButton>
          <IconButton
            variant="ghost"
            onClick={() => setShowTroubleshoot?.(!showTroubleshoot)}
            title={troubleshootLabel}
            aria-label={troubleshootLabel}
            aria-pressed={Boolean(showTroubleshoot)}
          >
            <RefreshCcw />
          </IconButton>
        </div>

        {/* Mobile overflow trigger */}
        <IconButton
          variant="ghost"
          className="md:hidden"
          onClick={() => setIsMobileMenuOpen(true)}
          title={t?.common?.more || "More options"}
          aria-label={t?.common?.more || "More options"}
          aria-expanded={isMobileMenuOpen}
          aria-haspopup="dialog"
        >
          <MoreVertical />
        </IconButton>
      </div>

      {/* Mobile bottom sheet: full room info + grouped actions */}
      {createPortal(
        <AnimatePresence>
          {isMobileMenuOpen && (
            <Motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-[1200] flex flex-col justify-end bg-black/50 md:hidden"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              <Motion.div
                role="dialog"
                aria-modal="true"
                aria-label={t?.common?.more || "More options"}
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: "tween", duration: 0.2, ease: "easeOut" }}
                className="flex w-full flex-col bg-white dark:bg-[#1A1A1A] text-foreground dark:text-white shadow-xl rounded-t-3xl overflow-hidden pb-[max(1rem,env(safe-area-inset-bottom))]"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Drag handle */}
                <div
                  className="w-full flex justify-center pt-3 pb-2 shrink-0 cursor-pointer"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  <div className="w-10 h-1.5 bg-gray-300 dark:bg-white/20 rounded-full" />
                </div>

                {/* Full room name + badges */}
                <div className="p-4 border-b border-border dark:border-[#3F3F3F]">
                  <div className="text-xl font-bold text-foreground dark:text-white break-words">
                    {rawRoomName}
                  </div>

                  <RoomBadges
                    room={room}
                    className="flex flex-wrap items-center gap-1 mt-2"
                  />
                </div>

                {/* Grouped actions */}
                <div className="flex flex-col">
                  <ListItem
                    hoverEffect
                    leftContent={<Copy />}
                    onClick={() => {
                      setIsMobileMenuOpen(false)
                      handleCopyLink()
                    }}
                  >
                    {copyLinkLabel}
                  </ListItem>
                  <ListItem
                    hoverEffect
                    leftContent={<HelpCircle />}
                    onClick={() => {
                      setIsMobileMenuOpen(false)
                      setIsReportOpen(true)
                    }}
                  >
                    {reportBugLabel}
                  </ListItem>
                  <ListItem
                    hoverEffect
                    leftContent={<RefreshCcw />}
                    selected={Boolean(showTroubleshoot)}
                    onClick={() => {
                      setIsMobileMenuOpen(false)
                      setShowTroubleshoot?.(!showTroubleshoot)
                    }}
                  >
                    {troubleshootLabel}
                  </ListItem>
                </div>
              </Motion.div>
            </Motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}

      <BugReportModal
        open={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        roomContext={{
          roomId: room?.id || routeRoomId || "",
          roomName: room?.name || routeRoomId || rawRoomName,
        }}
      />
    </div>
  )
}

export default RoomHeader
