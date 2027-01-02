import React, { useState } from "react"
import { useSelector } from "react-redux"
import {
  Video,
  VideoOff,
  MonitorUp,
  MonitorOff,
  Presentation,
  Mic,
  MicOff,
  Phone,
  MoreVertical,
  Hand,
  Split,
  MessageSquare,
} from "lucide-react"
import { useRaiseHandMutation } from "@/store/api/livekitApi"
import { useGetBreakoutStatusQuery } from "@/store/api/roomsApi"
import { isBreakoutSupported } from "@/features/video-call/utils/roomTypeHelpers"
import { useGlobalVideoCall as useVideoCallContext } from "@/features/video-call/context/GlobalVideoCallProvider"
import { useMeetingMediaControls } from "@/features/video-call/hooks/useMeetingMediaControls"
import ControlBarMoreMenu from "./ControlBarMoreMenu"
import StopRecordingModal from "./StopRecordingModal"
import { useLanguage } from "@/shared/context/LanguageContext"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import LeaveCallModal from "./LeaveCallModal"
import RightSideControls from "./RightSideControls"
import RecordingButton from "./RecordingButton"
import toast from "react-hot-toast"
import { safeSetLiveKitMetadata } from "@/features/video-call/utils/livekitMetadataUtils"

const VideoCallControlBar = () => {
  const { t } = useLanguage()
  const {
    isLocalScreenShare,
    isTogglingScreenShare,
    canShareScreen = true,
    showBreakout,
    setShowBreakout,
    handleToggleScreenShare,
    handleLeaveSession,
    // Leave Call Modal
    showLeaveModal,
    promptLeaveCall,
    cancelLeaveCall,
    // Recording
    isRecording,
    isTogglingRecording,
    isClassRoom,
    isClassExempt,
    handleToggleRecording,
    showStopModal,
    confirmStopRecording,
    cancelStopRecording,
    isHandRaised,
    sessionId,
    room,
    lkRoom,
    isAISession,
    isPresentationActive,
    showPresentationPicker,
    setShowPresentationPicker,
    canStartPresentation = true,
    // RC-11: mobile chat toggle + unread badge
    showChat,
    setShowChat,
    unreadRoomChat,
    unreadAiChat,
  } = useVideoCallContext()

  const { isBreakoutActive, parentSessionId } = useSelector((s) => s.videoCall)
  const {
    micOn,
    cameraOn,
    isMicDisabled,
    isCamDisabled,
    micLabel,
    camLabel,
    handleToggleMic: handleMicWithGate,
    handleToggleCam: handleCameraWithGate,
    isHost,
  } = useMeetingMediaControls()

  const { data: breakoutStatus } = useGetBreakoutStatusQuery(parentSessionId, {
    skip: !parentSessionId,
  })

  const [raiseHand, { isLoading: isTogglingHand }] = useRaiseHandMutation()
  const [showMoreMenu, setShowMoreMenu] = useState(false)

  const unreadChatTotal = (unreadRoomChat || 0) + (unreadAiChat || 0)
  const showMobileChatBadge = !showChat && unreadChatTotal > 0

  const handleToggleHand = async () => {
    const newRaised = !isHandRaised
    if (lkRoom?.localParticipant) {
      safeSetLiveKitMetadata(lkRoom.localParticipant, {
        handRaised: newRaised,
        handRaisedAt: newRaised ? Date.now() : 0,
      })
    }
    if (sessionId) {
      try {
        await raiseHand({ sessionId, isRaised: newRaised }).unwrap()
      } catch (error) {
        console.warn(
          "Backend raiseHand notification error (LiveKit metadata active):",
          error,
        )
      }
    }
  }

  return (
    <div className="relative flex h-16 w-full shrink-0 items-center bg-white dark:bg-[#1A1A1A] text-foreground dark:text-white px-4 pb-[calc(0.25rem+env(safe-area-inset-bottom,0px))]">
      <div className="relative flex min-h-[48px] w-full items-center justify-center">
        {/* Centered call controls across the entire bar width */}
        <div className="flex items-center justify-center gap-1.5 sm:gap-2">
        <IconButton
          variant={micOn ? "controlActive" : "control"}
          disabled={isMicDisabled}
          onClick={handleMicWithGate}
          title={micLabel}
          aria-label={micLabel}
          aria-pressed={micOn}
          className="z-10"
        >
          {micOn ? <Mic /> : <MicOff />}
        </IconButton>

        <IconButton
          variant={cameraOn ? "controlActive" : "control"}
          disabled={isCamDisabled}
          onClick={handleCameraWithGate}
          title={camLabel}
          aria-label={camLabel}
          aria-pressed={cameraOn}
        >
          {cameraOn ? <Video /> : <VideoOff />}
        </IconButton>

        <IconButton
          variant={isLocalScreenShare ? "controlActive" : "control"}
          disabled={!canShareScreen || isTogglingScreenShare}
          onClick={handleToggleScreenShare}
          className="hidden md:flex"
          title={
            !canShareScreen
              ? t.rooms?.videoCall?.participantList?.shareDeniedNoPerm ||
                "Bạn không có quyền chia sẻ màn hình."
              : isLocalScreenShare
                ? t.rooms?.videoCall?.controls?.shareOff || "Stop sharing"
                : t.rooms?.videoCall?.controls?.shareOn || "Share screen"
          }
        >
          {isLocalScreenShare ? <MonitorOff /> : <MonitorUp />}
        </IconButton>

        <IconButton
          variant={
            isPresentationActive || showPresentationPicker
              ? "controlActive"
              : "control"
          }
          disabled={!canStartPresentation}
          onClick={() => setShowPresentationPicker?.(!showPresentationPicker)}
          className="hidden md:flex"
          data-testid="control-bar-presentation-btn"
          title={
            t.rooms?.videoCall?.presentation?.buttonLabel ||
            t.rooms?.videoCall?.presentation?.title ||
            "Trình chiếu slide"
          }
          aria-label={
            t.rooms?.videoCall?.presentation?.buttonLabel ||
            t.rooms?.videoCall?.presentation?.title ||
            "Trình chiếu slide"
          }
        >
          <Presentation />
        </IconButton>

        {/* RC-11: mobile chat toggle + unread badge (desktop uses
            RightSideControls, which renders the same badge). */}
        <div className="relative md:hidden">
          <IconButton
            variant={showChat ? "controlActive" : "control"}
            onClick={() => setShowChat(!showChat)}
            title={t.rooms?.videoCall?.controls?.chat || "Chat"}
            aria-label={t.rooms?.videoCall?.controls?.chat || "Chat"}
          >
            <MessageSquare />
          </IconButton>
          {showMobileChatBadge && (
            <span className="pointer-events-none absolute -top-0.5 -right-0.5 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white shadow-sm">
              {unreadChatTotal > 9 ? "9+" : unreadChatTotal}
            </span>
          )}
        </div>

        <div className="relative hidden lg:block z-50">
          <RecordingButton
            isRecording={isRecording}
            isTogglingRecording={isTogglingRecording}
            onToggleRecording={handleToggleRecording}
            onStopRecording={confirmStopRecording}
          />
        </div>

        {!isAISession &&
          isBreakoutSupported(room?.roomType) &&
          (isHost || isBreakoutActive || breakoutStatus?.isBreakoutActive) && (
            <IconButton
              variant={showBreakout ? "controlActive" : "control"}
              onClick={() => setShowBreakout(!showBreakout)}
              title={
                t?.rooms?.breakoutRooms?.breakoutRoomOption || "Breakout Rooms"
              }
              aria-label={
                t?.rooms?.breakoutRooms?.breakoutRoomOption || "Breakout Rooms"
              }
              className="hidden lg:flex"
            >
              <Split />
            </IconButton>
          )}

        <IconButton
          variant={isHandRaised ? "controlActive" : "control"}
          disabled={isTogglingHand}
          onClick={handleToggleHand}
          title={
            isHandRaised
              ? t?.rooms?.videoCall?.controls?.lowerHand || "Lower hand"
              : t?.rooms?.videoCall?.controls?.raiseHand || "Raise hand"
          }
          aria-label={
            isHandRaised
              ? t?.rooms?.videoCall?.controls?.lowerHand || "Lower hand"
              : t?.rooms?.videoCall?.controls?.raiseHand || "Raise hand"
          }
        >
          <Hand />
        </IconButton>

        <div className="relative">
          <IconButton
            variant={showMoreMenu ? "controlActive" : "control"}
            onClick={() => setShowMoreMenu(!showMoreMenu)}
            title={t?.rooms?.videoCall?.moreOptions || "More options"}
            aria-label={t?.rooms?.videoCall?.moreOptions || "More options"}
            aria-haspopup="menu"
            aria-expanded={showMoreMenu}
          >
            <MoreVertical />
          </IconButton>
          <ControlBarMoreMenu
            showMoreMenu={showMoreMenu}
            setShowMoreMenu={setShowMoreMenu}
          />
        </div>

        <IconButton
          variant="danger"
          onClick={() => {
            if (isHost && isBreakoutActive) {
              toast.error(
                t.rooms?.videoCall?.leaveCallBlockedDesc ||
                  "Close all breakout rooms before leaving the call.",
              )
              return
            }
            promptLeaveCall()
          }}
          title={t?.rooms?.videoCall?.leaveCall || "Leave call"}
        >
          <Phone className="rotate-[135deg]" />
        </IconButton>
      </div>

        {/* Docked right-side controls on tablets, laptops, and desktops */}
        <div className="absolute right-0 top-1/2 -translate-y-1/2 hidden md:flex items-center">
          <RightSideControls className="gap-2" />
        </div>
      </div>

      {showStopModal && (
        <StopRecordingModal
          open={showStopModal}
          onClose={cancelStopRecording}
          onConfirm={confirmStopRecording}
          isClassRoom={Boolean(
            isClassRoom ||
              isClassExempt ||
              String(room?.roomType || "").toLowerCase() === "class" ||
              room?.isClassRoom,
          )}
        />
      )}

      {showLeaveModal && (
        <LeaveCallModal
          open={showLeaveModal}
          onClose={cancelLeaveCall}
          isHost={isHost}
          isBreakoutActive={isBreakoutActive}
          onConfirm={() => {
            if (isHost && isBreakoutActive) {
              toast.error(
                t.rooms?.videoCall?.leaveCallBlockedDesc ||
                  "Close all breakout rooms before leaving the call.",
              )
              return
            }
            cancelLeaveCall()
            handleLeaveSession()
          }}
        />
      )}
    </div>
  )
}

export default VideoCallControlBar
