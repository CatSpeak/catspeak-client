import React, { useState } from "react"
import { useSelector } from "react-redux"
import { toast } from "react-hot-toast"
import {
  Users,
  MessageSquare,
  MonitorUp,
  MonitorOff,
  Captions,
  Circle,
  Loader2,
  Copy,
  Settings,
  BarChart2,
  Split,
  Clapperboard,
  Lock,
  Gamepad2,
  Sparkles,
  Sun,
  Moon,
  SunMoon,
  FileText,
} from "lucide-react"
import { useTheme } from "@/shared/context/ThemeContext"
import GameSetupModal from "@/features/games/components/shared/GameSetupModal"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useSessionTimer } from "../hooks/useSessionTimer"
import { getShareUrlWithVersion } from "@/shared/utils/shareUtils"
import {
  canViewSpeakingTimeBalance,
  isBreakoutSupported,
  isSpeakingTimeBalanceSupported,
} from "@/features/video-call/utils/roomTypeHelpers"
import { useGameControlStatus } from "@/features/games/hooks/useGameControlStatus"

const MoreMenuMobileGeneralView = ({
  setShowMoreMenu,
  setShowMobileSettings,
  setShowSubtitlePicker,
}) => {
  const { t } = useLanguage()
  const { theme, setTheme } = useTheme()
  const { isBreakoutActive } = useSelector((s) => s.videoCall)
  const {
    showParticipants,
    setShowParticipants,
    showChat,
    setShowChat,
    showSpeakingTimeBalance,
    setShowSpeakingTimeBalance,
    showVirtualBackground,
    setShowVirtualBackground,
    showBreakout,
    setShowBreakout,
    participants,
    unreadRoomChat,
    unreadAiChat,
    isLocalScreenShare,
    isTogglingScreenShare,
    handleToggleScreenShare,
    canShareScreen = true,
    isAISession,
    showCC,
    setShowCC,
    isRecording,
    isTogglingRecording,
    hasPersonalRecordPrivilege = true,
    handleToggleRecording,
    confirmStopRecording,
    room,
    user,
    closingRemainingSeconds,
    isSubtitleActive,
    isStartingSubtitles,
    isStoppingSubtitles,
    stopSubtitles,
    showWatchTogether,
    setShowWatchTogether,
    isAiSummaryEnabled,
    isStartingAiSummary,
    isStoppingAiSummary,
    canManageAiSummary,
    startAiSummary,
    setShowStopAiSummaryModal,
    requestHostEnableAiSummary,
    setActiveChatTab,
  } = useGlobalVideoCall()

  const { isHost, canStartGame, gameDisabledReason } = useGameControlStatus()

  const [showGameSetup, setShowGameSetup] = useState(false)

  const { formattedRemaining, formattedMax, hasDuration } = useSessionTimer(
    room?.createDate,
    room?.duration,
    closingRemainingSeconds,
  )

  const unreadMessages = (unreadRoomChat || 0) + (unreadAiChat || 0)

  const handleCopyLink = () => {
    navigator.clipboard.writeText(getShareUrlWithVersion(window.location.href))
    toast.success(t?.rooms?.videoCall?.linkCopied || "Link copied!")
    setShowMoreMenu(false)
  }

  return (
    <>
      {hasDuration && (
        <div
          className={`flex items-center justify-center text-base font-medium rounded-xl py-2 px-5 h-12 w-full transition-all ${
            closingRemainingSeconds !== null && closingRemainingSeconds <= 60
              ? "bg-red-100 text-red-700 border border-red-300 dark:bg-red-950/60 dark:text-red-300 dark:border-red-900/60 font-bold animate-pulse shadow-sm"
              : closingRemainingSeconds !== null && closingRemainingSeconds <= 300
              ? "bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-900/60 font-bold animate-pulse shadow-sm"
              : "bg-[#F5F5F5] dark:bg-[#272727] text-black dark:text-white"
          }`}
        >
          {t?.rooms?.videoCall?.remainingTime || "Thời gian còn lại"}:{" "}
          {formattedRemaining} / {formattedMax}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => {
            setShowParticipants(!showParticipants)
            setShowMoreMenu(false)
          }}
          className={`h-14 rounded-xl flex items-center justify-center gap-2 font-medium transition-colors ${
            showParticipants
              ? "bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400"
              : "bg-[#F5F5F5] dark:bg-[#272727] text-black dark:text-white"
          }`}
        >
          <Users size={20} />
          <span>
            {t.rooms?.videoCall?.controls?.participants || "Participants"}
            {participants?.length > 0 ? ` (${participants.length})` : ""}
          </span>
        </button>

        <button
          onClick={() => {
            setShowChat(!showChat)
            setShowMoreMenu(false)
          }}
          className={`relative h-14 rounded-xl flex items-center justify-center gap-2 font-medium transition-colors ${
            showChat ? "bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400" : "bg-[#F5F5F5] dark:bg-[#272727] text-black dark:text-white"
          }`}
        >
          <MessageSquare size={20} />
          <span>{t.rooms?.videoCall?.controls?.chat || "Chat"}</span>
          {unreadMessages > 0 && (
            <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white shadow-sm">
              {unreadMessages > 9 ? "9+" : unreadMessages}
            </span>
          )}
        </button>
      </div>

      {/* RC-11: Games and Backgrounds & Effects are surfaced at the top level
          of the mobile More menu instead of being buried in Settings. */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => {
            if (!canStartGame) return
            setShowGameSetup(true)
          }}
          disabled={!canStartGame}
          title={gameDisabledReason || undefined}
          aria-label={t?.rooms?.videoCall?.controls?.playGames || "Trò chơi"}
          className={`h-14 rounded-xl flex items-center justify-center gap-2 font-medium transition-colors ${
            !canStartGame
              ? "bg-[#F5F5F5] dark:bg-[#272727] text-neutral-400 dark:text-neutral-500 opacity-60 cursor-not-allowed"
              : "bg-[#F5F5F5] dark:bg-[#272727] text-black dark:text-white hover:bg-neutral-200 dark:hover:bg-[#3D3D3D]"
          }`}
        >
          <Gamepad2 size={20} className="shrink-0" />
          <span className="truncate">
            {t?.rooms?.videoCall?.controls?.playGames || "Trò chơi"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setShowVirtualBackground(!showVirtualBackground)
            setShowMoreMenu(false)
          }}
          aria-label={
            t?.rooms?.videoCall?.backgroundsAndEffects ||
            "Nền và hiệu ứng"
          }
          className={`h-14 rounded-xl flex items-center justify-center gap-2 font-medium transition-colors ${
            showVirtualBackground
              ? "bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400"
              : "bg-[#F5F5F5] dark:bg-[#272727] text-black dark:text-white hover:bg-neutral-200 dark:hover:bg-[#3D3D3D]"
          }`}
        >
          <Sparkles size={20} className="shrink-0" />
          <span className="truncate">
            {t?.rooms?.videoCall?.backgroundsAndEffects ||
              "Nền và hiệu ứng"}
          </span>
        </button>
      </div>

      {(!isAISession &&
        ((isSpeakingTimeBalanceSupported(room) &&
          canViewSpeakingTimeBalance(user, isHost)) ||
          (isBreakoutSupported(room?.roomType) &&
            (isHost || isBreakoutActive)))) && (
        <div
          className={`grid ${
            isSpeakingTimeBalanceSupported(room) &&
            isBreakoutSupported(room?.roomType) &&
            (isHost || isBreakoutActive)
              ? "grid-cols-2"
              : "grid-cols-1"
          } gap-3`}
        >
          {isSpeakingTimeBalanceSupported(room) &&
            canViewSpeakingTimeBalance(user, isHost) && (
            <button
              onClick={() => {
                setShowSpeakingTimeBalance(!showSpeakingTimeBalance)
                setShowMoreMenu(false)
              }}
              className={`h-14 rounded-xl flex items-center justify-center gap-2 font-medium transition-colors px-3 ${
                showSpeakingTimeBalance
                  ? "bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400"
                  : "bg-[#F5F5F5] dark:bg-[#272727] text-black dark:text-white"
              }`}
            >
              <BarChart2 size={20} className="shrink-0" />
              <span className="truncate">
                {t.rooms?.videoCall?.controls?.speakingTimeBalance ||
                  "Speaking Time Balance"}
              </span>
            </button>
          )}

          {isBreakoutSupported(room?.roomType) &&
            (isHost || isBreakoutActive) && (
              <button
                onClick={() => {
                  setShowBreakout(!showBreakout)
                  setShowMoreMenu(false)
                }}
                className={`h-14 rounded-xl flex items-center justify-center gap-2 font-medium transition-colors px-3 ${
                  showBreakout
                    ? "bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400"
                    : "bg-[#F5F5F5] dark:bg-[#272727] text-black dark:text-white"
                }`}
              >
                <Split size={20} className="shrink-0" />
                <span className="truncate">
                  {t?.rooms?.breakoutRooms?.breakoutRoomOption || "Breakout Rooms"}
                </span>
              </button>
            )}
        </div>
      )}

      <div className={`grid gap-2 ${!isAISession && isBreakoutSupported(room?.roomType) && isHost ? 'grid-cols-4' : 'grid-cols-3'}`}>
        <button
          type="button"
          onClick={() => {
            handleToggleScreenShare()
            setShowMoreMenu(false)
          }}
          disabled={isTogglingScreenShare || !canShareScreen}
          title={
            !canShareScreen
              ? t.rooms?.videoCall?.participantList?.shareDeniedNoPerm ||
                "Bạn không có quyền chia sẻ màn hình."
              : isLocalScreenShare
                ? t?.rooms?.videoCall?.controls?.shareOff || "Dừng chia sẻ"
                : t?.rooms?.videoCall?.controls?.shareOn || "Chia sẻ màn hình"
          }
          aria-label={
            isLocalScreenShare
              ? t?.rooms?.videoCall?.controls?.shareOff || "Dừng chia sẻ"
              : t?.rooms?.videoCall?.controls?.shareOn || "Chia sẻ màn hình"
          }
          className={`min-h-[68px] py-2.5 px-2 rounded-xl flex flex-col items-center justify-center gap-1 text-center transition-colors ${
            isLocalScreenShare ? "bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400" : "bg-[#F5F5F5] dark:bg-[#272727] text-neutral-800 dark:text-white hover:bg-neutral-200 dark:hover:bg-[#3D3D3D]"
          } ${!canShareScreen ? "opacity-50 cursor-not-allowed" : ""}`}
        >
          {isLocalScreenShare ? (
            <MonitorOff size={24} />
          ) : (
            <MonitorUp size={24} />
          )}
          <span className="text-[11px] font-medium leading-tight line-clamp-2 break-words">
            {isLocalScreenShare
              ? t?.rooms?.videoCall?.controls?.shareOff || "Dừng chia sẻ"
              : t?.rooms?.videoCall?.controls?.shareOn || "Chia sẻ màn hình"}
          </span>
        </button>

        {!isAISession && isHost && (
          <button
            type="button"
            onClick={() => {
              setShowWatchTogether(!showWatchTogether)
              setShowMoreMenu(false)
            }}
            title={
              t?.rooms?.videoCall?.watchTogether?.toggleButton ||
              "Watch together"
            }
            aria-label={
              t?.rooms?.videoCall?.watchTogether?.toggleButton ||
              "Watch together"
            }
            className={`min-h-[68px] py-2.5 px-2 rounded-xl flex flex-col items-center justify-center gap-1 text-center transition-colors ${
              showWatchTogether ? "bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400" : "bg-[#F5F5F5] dark:bg-[#272727] text-neutral-800 dark:text-white hover:bg-neutral-200 dark:hover:bg-[#3D3D3D]"
            }`}
          >
            <Clapperboard size={24} />
            <span className="text-[11px] font-medium leading-tight line-clamp-2 break-words">
              {t?.rooms?.videoCall?.watchTogether?.toggleButton ||
                "Watch together"}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            if (isAISession) {
              setShowCC(!showCC)
              setShowMoreMenu(false)
            } else {
              if (isSubtitleActive) {
                stopSubtitles()
                setShowMoreMenu(false)
              } else {
                setShowSubtitlePicker(true)
              }
            }
          }}
          disabled={!isAISession && (isStartingSubtitles || isStoppingSubtitles)}
          title={t?.rooms?.videoCall?.subtitles || "Phụ đề"}
          aria-label={t?.rooms?.videoCall?.subtitles || "Phụ đề"}
          className={`min-h-[68px] py-2.5 px-2 rounded-xl flex flex-col items-center justify-center gap-1 text-center transition-colors ${
            (isAISession ? showCC : isSubtitleActive)
              ? "bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400"
              : "bg-[#F5F5F5] dark:bg-[#272727] text-neutral-800 dark:text-white hover:bg-neutral-200 dark:hover:bg-[#3D3D3D]"
          } ${!isAISession && (isStartingSubtitles || isStoppingSubtitles) ? "opacity-70 cursor-not-allowed" : ""}`}
        >
          <Captions size={24} />
          <span className="text-[11px] font-medium leading-tight line-clamp-2 break-words">
            {t?.rooms?.videoCall?.subtitles || "Phụ đề"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (isRecording) {
              confirmStopRecording()
            } else {
              handleToggleRecording()
            }
            setShowMoreMenu(false)
          }}
          disabled={isTogglingRecording}
          title={
            isRecording
              ? t?.rooms?.videoCall?.controls?.recordOff || "Stop recording"
              : t?.rooms?.videoCall?.controls?.recordOn || "Start recording"
          }
          aria-label={
            isRecording
              ? t?.rooms?.videoCall?.controls?.recordOff || "Stop recording"
              : t?.rooms?.videoCall?.controls?.recordOn || "Start recording"
          }
          className={`relative min-h-[68px] py-2.5 px-2 rounded-xl flex flex-col items-center justify-center gap-1 text-center transition-colors ${
            isRecording
              ? "bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 animate-pulse"
              : "bg-[#F5F5F5] dark:bg-[#272727] text-neutral-800 dark:text-white hover:bg-neutral-200 dark:hover:bg-[#3D3D3D]"
          }`}
        >
          {isTogglingRecording ? (
            <Loader2 size={24} className="animate-spin" />
          ) : (
            <Circle
              size={24}
              className={isRecording ? "fill-red-600 text-red-600" : ""}
            />
          )}
          <span className="text-[11px] font-medium leading-tight line-clamp-2 break-words">
            {isRecording
              ? t?.rooms?.videoCall?.controls?.recordOff || "Stop recording"
              : t?.rooms?.videoCall?.controls?.recordOn || "Start recording"}
          </span>
          {!isRecording && !hasPersonalRecordPrivilege && (
            <span className="absolute top-2 right-2 inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#990011] text-white">
              <Lock size={11} aria-hidden="true" />
            </span>
          )}
        </button>
      </div>

      {!isAISession && (
        <button
          type="button"
          onClick={() => {
            if (canManageAiSummary) {
              if (isAiSummaryEnabled) {
                setShowStopAiSummaryModal?.(true)
              } else {
                startAiSummary?.()
              }
            } else if (isAiSummaryEnabled) {
              setActiveChatTab?.("ai")
              setShowChat?.(true)
            } else {
              requestHostEnableAiSummary?.()
            }
            setShowMoreMenu(false)
          }}
          disabled={isStartingAiSummary || isStoppingAiSummary}
          className={`w-full h-14 rounded-xl flex items-center justify-center gap-2 font-medium transition-colors px-3 ${
            isAiSummaryEnabled
              ? "bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-300/60 dark:border-emerald-800/60"
              : "bg-[#F5F5F5] dark:bg-[#272727] text-black dark:text-white hover:bg-neutral-200 dark:hover:bg-[#3D3D3D]"
          } ${isStartingAiSummary || isStoppingAiSummary ? "opacity-60 cursor-not-allowed" : ""}`}
        >
          <FileText size={20} className="shrink-0" />
          <span className="truncate">
            {canManageAiSummary
              ? isAiSummaryEnabled
                ? t?.rooms?.videoCall?.aiSummary?.stopButton || "Tắt AI Ghi chú"
                : t?.rooms?.videoCall?.aiSummary?.startButton ||
                  "AI Ghi chú & Tóm tắt"
              : isAiSummaryEnabled
                ? t?.rooms?.videoCall?.aiSummary?.openSummaryButton ||
                  "Mở tóm tắt AI"
                : t?.rooms?.videoCall?.aiSummary?.requestHostButton ||
                  "Đề xuất bật AI Ghi chú"}
          </span>
        </button>
      )}

      <button
        type="button"
        onClick={handleCopyLink}
        className="w-full h-16 bg-[#F5F5F5] dark:bg-[#272727] text-black dark:text-white hover:bg-neutral-200 dark:hover:bg-[#3D3D3D] rounded-xl flex items-center justify-center gap-2 font-medium transition-colors"
      >
        <Copy size={20} />
        {t?.rooms?.videoCall?.copyLink || "Sao chép liên kết"}
      </button>

      {/* RC-11: Dark / Light / System theme toggle directly in the mobile menu. */}
      <div
        className="rounded-xl bg-[#F5F5F5] dark:bg-[#272727] p-2"
        role="group"
        aria-label={t?.nav?.themeTitle || "Giao diện"}
      >
        <div className="mb-1.5 px-1 text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-[#AAAAAA]">
          {t?.nav?.themeTitle || "Giao diện"}
        </div>
        <div className="grid grid-cols-3 gap-1">
          {[
            {
              key: "light",
              icon: Sun,
              label: t?.nav?.themeLight || "Sáng",
              iconClass: "text-amber-500",
            },
            {
              key: "dark",
              icon: Moon,
              label: t?.nav?.themeDark || "Tối",
              iconClass: "text-amber-400",
            },
            {
              key: "system",
              icon: SunMoon,
              label: t?.nav?.themeSystem || "Hệ thống",
              iconClass: "text-slate-500 dark:text-neutral-400",
            },
          ].map((option) => {
            const OptionIcon = option.icon
            const isActive = theme === option.key
            return (
              <button
                key={option.key}
                type="button"
                onClick={() => setTheme(option.key)}
                aria-pressed={isActive}
                className={`inline-flex min-h-[36px] min-w-0 items-center justify-center gap-1.5 rounded-lg px-1 text-[11px] font-semibold transition-colors ${
                  isActive
                    ? "bg-white text-neutral-900 shadow-sm dark:bg-[#3D3D3D] dark:text-white"
                    : "text-neutral-600 hover:text-neutral-900 dark:text-[#AAAAAA] dark:hover:text-white"
                }`}
              >
                <OptionIcon
                  size={14}
                  className={`shrink-0 ${option.iconClass}`}
                  aria-hidden="true"
                />
                <span className="truncate">{option.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Q10: troubleshoot đã move ra RoomHeader, xóa khỏi More menu */}
      <div className="grid grid-cols-1 gap-3">
        <button
          type="button"
          onClick={() => setShowMobileSettings(true)}
          title={t?.header?.settings || "Settings"}
          aria-label={t?.header?.settings || "Settings"}
          className="h-16 bg-[#F5F5F5] dark:bg-[#272727] text-black dark:text-white hover:bg-neutral-200 dark:hover:bg-[#3D3D3D] rounded-xl flex items-center justify-center gap-2 font-medium transition-colors"
        >
          <Settings size={24} />
          <span>{t?.header?.settings || "Settings"}</span>
        </button>
      </div>

      {/* Host game setup stays available from the top-level mobile menu. */}
      <GameSetupModal
        open={showGameSetup}
        onClose={() => {
          setShowGameSetup(false)
          setShowMoreMenu(false)
        }}
      />
    </>
  )
}

export default MoreMenuMobileGeneralView
