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
  History,
  Sparkles,
  UserCircle,
  Sun,
  Moon,
  SunMoon,
  Bot,
  ChevronRight,
  Presentation,
} from "lucide-react"
import { useTheme } from "@/shared/context/ThemeContext"
import ListItem from "@/shared/components/ui/ListItem"
import GameSetupModal from "@/features/games/components/shared/GameSetupModal"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import { useSessionCountdown } from "../context/videoCallHotContexts"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useSessionTimer } from "../hooks/useSessionTimer"
import { getShareUrlWithVersion } from "@/shared/utils/shareUtils"
import { getCommunityPath } from "@/shared/utils/navigation"
import {
  canViewSpeakingTimeBalance,
  isBreakoutSupported,
  isSpeakingTimeBalanceSupported,
} from "@/features/video-call/utils/roomTypeHelpers"
import { useGameControlStatus } from "@/features/games/hooks/useGameControlStatus"

const ACTIVE_ROW_CLASS = "text-red-600 dark:text-red-400"
const ACTIVE_HOVER_CLASS = "hover:bg-red-50 dark:hover:bg-red-950/30"

const MoreMenuMobileGeneralView = ({
  setShowMoreMenu,
  setShowGameHistory,
  setShowSubtitlePicker,
  setShowThemePicker,
}) => {
  const { t, language } = useLanguage()
  const { theme } = useTheme()
  const themeOptions = [
    {
      key: "light",
      icon: Sun,
      label: t?.nav?.themeLight || "Sáng",
    },
    {
      key: "dark",
      icon: Moon,
      label: t?.nav?.themeDark || "Tối",
    },
    {
      key: "system",
      icon: SunMoon,
      label: t?.nav?.themeSystem || "Hệ thống",
    },
  ]
  const activeThemeOption =
    themeOptions.find((opt) => opt.key === theme) || themeOptions[2]
  const ActiveThemeIcon = activeThemeOption.icon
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
    showAvatarPicker,
    setShowAvatarPicker,
    enterPiP,
    isPiPSupported,
    isPiP,
    exitPiP,
    setActiveSettingsTab,
    setShowRoomSettings,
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
    closingRemainingSeconds: fallbackClosingRemainingSeconds,
    isSubtitleActive,
    isStartingSubtitles,
    isStoppingSubtitles,
    stopSubtitles,
    showWatchTogether,
    setShowWatchTogether,
    connectedExternalAgents = [],
    setShowExternalAgentModal,
    isExternalAgentSupported = false,
    isJamboardOpen = false,
    canStartJamboard = false,
    toggleJamboard = () => {},
  } = useGlobalVideoCall()

  const closingRemainingSeconds = useSessionCountdown({
    closingRemainingSeconds: fallbackClosingRemainingSeconds ?? null,
  })?.closingRemainingSeconds

  const { isHost, canStartGame, gameDisabledReason } = useGameControlStatus()

  const [showGameSetup, setShowGameSetup] = useState(false)

  const { formattedRemaining, formattedMax, hasDuration } = useSessionTimer(
    room?.createDate,
    room?.duration,
    closingRemainingSeconds,
  )

  const unreadMessages = (unreadRoomChat || 0) + (unreadAiChat || 0)
  const isSubtitleOn = isAISession ? showCC : isSubtitleActive
  const isSubtitleBusy = !isAISession && (isStartingSubtitles || isStoppingSubtitles)

  const handleCopyLink = () => {
    navigator.clipboard.writeText(getShareUrlWithVersion(window.location.href))
    toast.success(t?.rooms?.videoCall?.linkCopied || "Link copied!")
    setShowMoreMenu(false)
  }

  return (
    <>
      {hasDuration && (
        <div className="px-4 pb-2">
          <div
            className={`flex items-center justify-center text-sm font-medium rounded-xl py-2.5 px-4 w-full ${
              closingRemainingSeconds !== null && closingRemainingSeconds <= 60
                ? "bg-red-100 text-red-700 border border-red-300 dark:bg-red-950/60 dark:text-red-300 dark:border-red-900/60 font-bold animate-pulse"
                : closingRemainingSeconds !== null &&
                    closingRemainingSeconds <= 300
                  ? "bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-900/60 font-bold animate-pulse"
                  : "bg-[#F5F5F5] dark:bg-[#272727] text-black dark:text-white"
            }`}
          >
            {t?.rooms?.videoCall?.remainingTime || "Thời gian còn lại"}:{" "}
            {formattedRemaining} / {formattedMax}
          </div>
        </div>
      )}

      {/* Primary navigation rows */}
      <div className="flex flex-col">
        <ListItem
          onClick={() => {
            setShowParticipants(!showParticipants)
            setShowMoreMenu(false)
          }}
          hoverEffect={true}
          hoverBgColor={showParticipants ? ACTIVE_HOVER_CLASS : undefined}
          className={showParticipants ? ACTIVE_ROW_CLASS : undefined}
          leftContent={
            <Users
              size={22}
              className={showParticipants ? ACTIVE_ROW_CLASS : undefined}
            />
          }
          rightText={participants?.length > 0 ? participants.length : undefined}
        >
          {t.rooms?.videoCall?.controls?.participants || "Participants"}
        </ListItem>

        <ListItem
          onClick={() => {
            setShowChat(!showChat)
            setShowMoreMenu(false)
          }}
          hoverEffect={true}
          hoverBgColor={showChat ? ACTIVE_HOVER_CLASS : undefined}
          className={showChat ? ACTIVE_ROW_CLASS : undefined}
          leftContent={
            <MessageSquare
              size={22}
              className={showChat ? ACTIVE_ROW_CLASS : undefined}
            />
          }
          rightContent={
            unreadMessages > 0 ? (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">
                {unreadMessages > 9 ? "9+" : unreadMessages}
              </span>
            ) : undefined
          }
        >
          {t.rooms?.videoCall?.controls?.chat || "Chat"}
        </ListItem>
      </div>

      <div className="border-t border-border dark:border-[#2E2E2E]" />

      {/* Call actions */}
      <div className="flex flex-col">
        <ListItem
          onClick={() => {
            if (isTogglingScreenShare || !canShareScreen) return
            handleToggleScreenShare()
            setShowMoreMenu(false)
          }}
          hoverEffect={canShareScreen && !isTogglingScreenShare}
          hoverBgColor={isLocalScreenShare ? ACTIVE_HOVER_CLASS : undefined}
          className={`${isLocalScreenShare ? ACTIVE_ROW_CLASS : ""} ${
            !canShareScreen || isTogglingScreenShare
              ? "opacity-50 cursor-not-allowed"
              : ""
          }`}
          title={
            !canShareScreen
              ? t.rooms?.videoCall?.participantList?.shareDeniedNoPerm ||
                "Bạn không có quyền chia sẻ màn hình."
              : undefined
          }
          leftContent={
            isLocalScreenShare ? (
              <MonitorOff size={22} className={ACTIVE_ROW_CLASS} />
            ) : (
              <MonitorUp size={22} />
            )
          }
        >
          {isLocalScreenShare
            ? t?.rooms?.videoCall?.controls?.shareOff || "Dừng chia sẻ"
            : t?.rooms?.videoCall?.controls?.shareOn || "Chia sẻ màn hình"}
        </ListItem>

        <ListItem
          onClick={() => {
            if (isSubtitleBusy) return
            if (isAISession) {
              setShowCC(!showCC)
              setShowMoreMenu(false)
            } else if (isSubtitleActive) {
              stopSubtitles()
              setShowMoreMenu(false)
            } else {
              setShowSubtitlePicker(true)
            }
          }}
          hoverEffect={!isSubtitleBusy}
          hoverBgColor={isSubtitleOn ? ACTIVE_HOVER_CLASS : undefined}
          className={`${isSubtitleOn ? ACTIVE_ROW_CLASS : ""} ${
            isSubtitleBusy ? "opacity-60 cursor-not-allowed" : ""
          }`}
          leftContent={
            <Captions
              size={22}
              className={isSubtitleOn ? ACTIVE_ROW_CLASS : undefined}
            />
          }
          rightContent={
            !isAISession && !isSubtitleActive ? (
              <ChevronRight size={18} className="text-neutral-400" />
            ) : undefined
          }
        >
          {t?.rooms?.videoCall?.subtitles || "Phụ đề"}
        </ListItem>

        <ListItem
          onClick={() => {
            if (isTogglingRecording) return
            if (isRecording) {
              confirmStopRecording()
            } else {
              handleToggleRecording()
            }
            setShowMoreMenu(false)
          }}
          hoverEffect={!isTogglingRecording}
          hoverBgColor={isRecording ? ACTIVE_HOVER_CLASS : undefined}
          className={isRecording ? ACTIVE_ROW_CLASS : undefined}
          leftContent={
            isTogglingRecording ? (
              <Loader2 size={22} className="animate-spin" />
            ) : (
              <Circle
                size={22}
                className={isRecording ? "fill-red-600 text-red-600" : ""}
              />
            )
          }
          rightContent={
            !isRecording && !hasPersonalRecordPrivilege ? (
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#990011] text-white">
                <Lock size={11} aria-hidden="true" />
              </span>
            ) : undefined
          }
        >
          {isRecording
            ? t?.rooms?.videoCall?.controls?.recordOff || "Stop recording"
            : t?.rooms?.videoCall?.controls?.recordOn || "Start recording"}
        </ListItem>

        {!isAISession && isHost && (
          <ListItem
            onClick={() => {
              setShowWatchTogether(!showWatchTogether)
              setShowMoreMenu(false)
            }}
            hoverEffect={true}
            hoverBgColor={showWatchTogether ? ACTIVE_HOVER_CLASS : undefined}
            className={showWatchTogether ? ACTIVE_ROW_CLASS : undefined}
            leftContent={
              <Clapperboard
                size={22}
                className={showWatchTogether ? ACTIVE_ROW_CLASS : undefined}
              />
            }
          >
            {t?.rooms?.videoCall?.watchTogether?.toggleButton ||
              "Watch together"}
          </ListItem>
        )}

      {!isAISession && (
        <ListItem
          onClick={() => {
            if (!isJamboardOpen && !canStartJamboard) return
            toggleJamboard()
            setShowMoreMenu(false)
          }}
          hoverEffect={isJamboardOpen || canStartJamboard}
          hoverBgColor={isJamboardOpen ? ACTIVE_HOVER_CLASS : undefined}
          className={`${isJamboardOpen ? ACTIVE_ROW_CLASS : ""} ${
            !isJamboardOpen && !canStartJamboard
              ? "opacity-50 cursor-not-allowed"
              : ""
          }`}
          leftContent={
            <Presentation
              size={22}
              className={isJamboardOpen ? ACTIVE_ROW_CLASS : undefined}
            />
          }
        >
          {isJamboardOpen
            ? t?.rooms?.videoCall?.jamboard?.closeForAll || "Close Jamboard"
            : t?.rooms?.videoCall?.jamboard?.title || "Jamboard"}
        </ListItem>
      )}

        <ListItem
          onClick={() => {
            if (!canStartGame) return
            setShowGameSetup(true)
          }}
          hoverEffect={canStartGame}
          className={!canStartGame ? "opacity-50 cursor-not-allowed" : ""}
          title={gameDisabledReason || undefined}
          leftContent={<Gamepad2 size={22} />}
        >
          {t?.rooms?.videoCall?.controls?.playGames || "Trò chơi"}
        </ListItem>

        <ListItem
          onClick={() => {
            setShowMoreMenu(false)
            setShowGameHistory?.(true)
          }}
          hoverEffect={true}
          leftContent={<History size={22} />}
        >
          {t.rooms?.game?.crackIt?.gameHistory || "Game History"}
        </ListItem>

        <ListItem
          onClick={() => {
            setShowVirtualBackground(!showVirtualBackground)
            setShowMoreMenu(false)
          }}
          hoverEffect={true}
          hoverBgColor={showVirtualBackground ? ACTIVE_HOVER_CLASS : undefined}
          className={showVirtualBackground ? ACTIVE_ROW_CLASS : undefined}
          leftContent={
            <Sparkles
              size={22}
              className={showVirtualBackground ? ACTIVE_ROW_CLASS : undefined}
            />
          }
        >
          {t?.rooms?.videoCall?.backgroundsAndEffects || "Nền và hiệu ứng"}
        </ListItem>

        <ListItem
          onClick={() => {
            setShowAvatarPicker?.(!showAvatarPicker)
            setShowMoreMenu(false)
          }}
          hoverEffect={true}
          leftContent={<UserCircle size={22} />}
        >
          {t?.rooms?.videoCall?.changeAvatar || "Change meeting avatar"}
        </ListItem>

        {(isPiPSupported ??
          (typeof window !== "undefined" &&
            "documentPictureInPicture" in window)) && (
          <ListItem
            onClick={() => {
              if (isPiP) {
                exitPiP?.()
              } else {
                enterPiP?.(getCommunityPath(language))
              }
              setShowMoreMenu(false)
            }}
            hoverEffect={true}
            leftContent={<MonitorUp size={22} />}
          >
            {t?.rooms?.videoCall?.pictureInPicture || "Picture-in-Picture"}
          </ListItem>
        )}

        {!isAISession &&
          isSpeakingTimeBalanceSupported(room) &&
          canViewSpeakingTimeBalance(user, isHost) && (
            <ListItem
              onClick={() => {
                setShowSpeakingTimeBalance(!showSpeakingTimeBalance)
                setShowMoreMenu(false)
              }}
              hoverEffect={true}
              hoverBgColor={
                showSpeakingTimeBalance ? ACTIVE_HOVER_CLASS : undefined
              }
              className={showSpeakingTimeBalance ? ACTIVE_ROW_CLASS : undefined}
              leftContent={
                <BarChart2
                  size={22}
                  className={
                    showSpeakingTimeBalance ? ACTIVE_ROW_CLASS : undefined
                  }
                />
              }
            >
              {t.rooms?.videoCall?.controls?.speakingTimeBalance ||
                "Speaking Time Balance"}
            </ListItem>
          )}

        {!isAISession &&
          isBreakoutSupported(room?.roomType) &&
          (isHost || isBreakoutActive) && (
            <ListItem
              onClick={() => {
                setShowBreakout(!showBreakout)
                setShowMoreMenu(false)
              }}
              hoverEffect={true}
              hoverBgColor={showBreakout ? ACTIVE_HOVER_CLASS : undefined}
              className={showBreakout ? ACTIVE_ROW_CLASS : undefined}
              leftContent={
                <Split
                  size={22}
                  className={showBreakout ? ACTIVE_ROW_CLASS : undefined}
                />
              }
            >
              {t?.rooms?.breakoutRooms?.breakoutRoomOption || "Breakout Rooms"}
            </ListItem>
          )}

        {!isAISession && isExternalAgentSupported && (
          <ListItem
            onClick={() => {
              setShowExternalAgentModal?.(true)
              setShowMoreMenu(false)
            }}
            hoverEffect={true}
            className={
              connectedExternalAgents.length > 0
                ? "text-emerald-700 dark:text-emerald-300"
                : undefined
            }
            leftContent={
              <Bot
                size={22}
                className={
                  connectedExternalAgents.length > 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : undefined
                }
              />
            }
            rightText={
              connectedExternalAgents.length > 0
                ? connectedExternalAgents.length
                : undefined
            }
          >
            {t?.rooms?.videoCall?.externalAiAgent?.menuButton ||
              "AI Agent của bạn"}
          </ListItem>
        )}
      </div>

      <div className="border-t border-border dark:border-[#2E2E2E]" />

      {/* Utilities & settings */}
      <div className="flex flex-col">
        <ListItem
          onClick={() => setShowThemePicker?.(true)}
          hoverEffect={true}
          leftContent={<ActiveThemeIcon size={22} />}
          rightContent={<ChevronRight size={18} className="text-neutral-400" />}
        >
          {`${t?.nav?.themeTitle || "Giao diện"}: ${activeThemeOption.label}`}
        </ListItem>

        <ListItem
          onClick={handleCopyLink}
          hoverEffect={true}
          leftContent={<Copy size={22} />}
        >
          {t?.rooms?.videoCall?.copyLink || "Sao chép liên kết"}
        </ListItem>

        <ListItem
          onClick={() => {
            setActiveSettingsTab?.("audio-video")
            setShowRoomSettings?.(true)
            setShowMoreMenu(false)
          }}
          hoverEffect={true}
          leftContent={<Settings size={22} />}
        >
          {t?.rooms?.waitingScreen?.deviceSettings ||
            t?.header?.settings ||
            "Settings"}
        </ListItem>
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
