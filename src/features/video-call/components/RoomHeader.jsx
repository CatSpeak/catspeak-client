import React, { useState } from "react"
import { useParams, Link } from "react-router-dom"
import { MainLogo, MainLogoDark } from "@/shared/assets/icons/logo"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGlobalVideoCall as useVideoCallContext } from "@/features/video-call/context/GlobalVideoCallProvider"
import { useSessionTimer } from "@/features/video-call"
import { IconButton } from "@/shared/components/ui/buttons"
import { Copy, HelpCircle, RefreshCcw, Sparkles } from "lucide-react"
import { copyRoomLink } from "@/shared/utils/shareUtils"
import { isRoomHost } from "@/features/video-call/utils/roomTypeHelpers"
import { useCreateRoomInviteLinkMutation } from "@/store/api/roomsApi"
import BugReportModal from "@/features/bug-report/components/BugReportModal"
import { RoomBadges } from "@/features/rooms"

const RoomHeader = () => {
  const { t } = useLanguage()
  const { lang, id: routeRoomId } = useParams()
  const {
    room,
    user,
    closingRemainingSeconds,
    showTroubleshoot,
    setShowTroubleshoot,
    isAISession,
    isAiSummaryEnabled,
    setShowChat,
    setActiveChatTab,
  } = useVideoCallContext()
  const [createInviteLink] = useCreateRoomInviteLinkMutation()
  const [isReportOpen, setIsReportOpen] = useState(false)
  const { formattedRemaining, formattedMax, hasDuration, remainingSeconds } =
    useSessionTimer(room?.createDate, room?.duration, closingRemainingSeconds)

  const effectiveRemaining = closingRemainingSeconds ?? remainingSeconds

  const rawRoomName = room?.name || "General"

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
    <div className="flex items-center justify-between bg-white dark:bg-[#1A1A1A] px-4 min-h-14 py-1.5 shrink-0 border-b border-border dark:border-[#3F3F3F]">
      <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-1">
        <div className="hidden w-40 shrink-0 items-center md:flex">
          <div className="flex items-center gap-4 p-0">
            <Link
              to={`/${lang || "en"}/community`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <img
                src={MainLogo}
                alt="Cat Speak logo"
                className="h-10 w-auto dark:hidden"
              />
              <img
                src={MainLogoDark}
                alt="Cat Speak logo"
                className="h-10 w-auto hidden dark:block"
              />
            </Link>
          </div>
        </div>

        <div className="flex gap-1.5 sm:gap-2 items-center min-w-0 flex-1">
          <div
            className="font-bold text-foreground dark:text-white min-w-0 flex-1 line-clamp-2 break-words leading-snug sm:flex-none sm:line-clamp-1 sm:max-w-xs"
            title={rawRoomName}
          >
            {rawRoomName}
          </div>
          <IconButton
            variant="ghost"
            title={t?.rooms?.videoCall?.copyLink || "Copy meeting link"}
            aria-label={t?.rooms?.videoCall?.copyLink || "Copy meeting link"}
            onClick={handleCopyLink}
            className="shrink-0"
          >
            <Copy />
          </IconButton>
          <div className="hidden sm:flex shrink-0 max-w-full overflow-hidden">
            <RoomBadges room={room} />
          </div>
          {!isAISession && isAiSummaryEnabled && (
            <button
              type="button"
              onClick={() => {
                setActiveChatTab?.("ai")
                setShowChat?.(true)
              }}
              title={
                t?.rooms?.videoCall?.aiSummary?.listeningTooltip ||
                "Chỉ lưu tạm trong phiên họp, không ghi âm file gốc"
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 shrink-0 transition-colors cursor-pointer"
            >
              <Sparkles size={13} className="shrink-0 animate-pulse" aria-hidden="true" />
              <span className="hidden md:inline">
                {t?.rooms?.videoCall?.aiSummary?.listeningBadge ||
                  "AI đang nghe để hỗ trợ tóm tắt"}
              </span>
              <span className="md:hidden">
                {t?.rooms?.videoCall?.aiSummary?.listeningBadgeShort || "AI đang nghe"}
              </span>
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {hasDuration && (
          <div
            className={`hidden md:flex items-center justify-center text-xs md:text-sm font-semibold rounded-full py-1.5 px-3.5 h-9 transition-all select-none ${
              effectiveRemaining !== null && effectiveRemaining <= 60
                ? "bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/40 shadow-sm animate-pulse"
                : effectiveRemaining !== null && effectiveRemaining <= 300
                  ? "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200/90 dark:border-amber-900/40 shadow-sm"
                  : "bg-neutral-100/80 dark:bg-[#272727] text-neutral-600 dark:text-[#AAAAAA] border border-neutral-200/60 dark:border-[#3F3F3F]"
            }`}
          >
            <span>
              {formattedRemaining}{" "}
              <span className="opacity-40 font-normal">/ {formattedMax}</span>
            </span>
          </div>
        )}
        {/* Q2/Q9: [counter] [?] [troubleshoot] — cụm phải header, luôn hiện cả mobile */}
        <IconButton
          variant="ghost"
          onClick={() => setIsReportOpen(true)}
          title={
            t?.bugReport?.buttonTooltip ||
            t?.helpBox?.helpTooltip ||
            "Báo cáo sự cố"
          }
          aria-label={
            t?.bugReport?.buttonTooltip ||
            t?.helpBox?.helpTooltip ||
            "Báo cáo sự cố"
          }
        >
          <HelpCircle />
        </IconButton>
        <IconButton
          variant="ghost"
          onClick={() => setShowTroubleshoot?.(!showTroubleshoot)}
          title={t?.rooms?.videoCall?.reconnect || "Khắc phục sự cố kết nối"}
          aria-label={
            t?.rooms?.videoCall?.reconnect || "Khắc phục sự cố kết nối"
          }
          aria-pressed={Boolean(showTroubleshoot)}
        >
          <RefreshCcw />
        </IconButton>
      </div>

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
