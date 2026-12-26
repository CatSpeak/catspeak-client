import React, { useState } from "react"
import { useSelector } from "react-redux"
import {
  Video,
  VideoOff,
  MonitorUp,
  MonitorOff,
  Mic,
  MicOff,
  Phone,
  MoreVertical,
  Hand,
  Split,
  MessageSquare,
  Film,
  Presentation,
} from "lucide-react"
import { useRaiseHandMutation } from "@/store/api/livekitApi"
import { useGetBreakoutStatusQuery } from "@/store/api/roomsApi"
import {
  useGetRoomCoHostQuery,
  useGetRoomStateQuery,
} from "@/store/api/roomsApi"
import {
  isBreakoutSupported,
  isRoomHost,
} from "@/features/video-call/utils/roomTypeHelpers"
import { resolveNumericRoomId } from "@/features/video-call/utils/roomId"
import {
  normalizeCoHost,
  hasCoHostPermission,
  CO_HOST_PERMISSIONS,
} from "@/features/co-host/constants"
import { useGlobalVideoCall as useVideoCallContext } from "@/features/video-call/context/GlobalVideoCallProvider"
import ControlBarMoreMenu from "./ControlBarMoreMenu"
import StopRecordingModal from "./StopRecordingModal"
import { useLanguage } from "@/shared/context/LanguageContext"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import LeaveCallModal from "./LeaveCallModal"
import RightSideControls from "./RightSideControls"
import RecordingButton from "./RecordingButton"
import NetworkStatusPopover from "./NetworkStatusPopover"
import toast from "react-hot-toast"
import { safeSetLiveKitMetadata } from "@/features/video-call/utils/livekitMetadataUtils"

const VideoCallControlBar = () => {
  const { t } = useLanguage()
  const {
    micOn,
    cameraOn,
    isLocalScreenShare,
    isTogglingMic,
    isTogglingCam,
    isTogglingScreenShare,
    canShareScreen = true,
    showBreakout,
    setShowBreakout,
    handleToggleMic,
    handleToggleCam,
    handleToggleScreenShare,
    handleLeaveSession,
    // Leave Call Modal
    showLeaveModal,
    promptLeaveCall,
    cancelLeaveCall,
    // Recording
    isRecording,
    isTogglingRecording,
    handleToggleRecording,
    showStopModal,
    confirmStopRecording,
    cancelStopRecording,
    isHandRaised,
    sessionId,
    room,
    lkRoom,
    user,
    isAISession,
    isHost: isHostFromContext,
    apiRoomId: contextApiRoomId,
    id: roomId,
    isVoiceRestricted,
    screenShareVideoMode = false,
    setScreenShareVideoMode,
    // RC-11: mobile chat toggle + unread badge
    showChat,
    setShowChat,
    unreadRoomChat,
    unreadAiChat,
  } = useVideoCallContext()

  const { isBreakoutActive, parentSessionId } = useSelector((s) => s.videoCall)
  const isHost = isHostFromContext || isRoomHost(room, user?.accountId)

  const { data: breakoutStatus } = useGetBreakoutStatusQuery(parentSessionId, {
    skip: !parentSessionId,
  })

  // Canonical positive-integer apiRoomId so class rooms ("class-42") never
  // hit numeric room-governance endpoints or split the RTK Query cache.
  const apiRoomId =
    resolveNumericRoomId(contextApiRoomId, roomId) ??
    resolveNumericRoomId(room?.id)

  // Ticket 02: gate tự bật mic — khi tắt, học viên đang mute không tự bật lại được.
  // Host/co-host vẫn bật giùm được (qua popover + MUTE_PARTICIPANT muted=false).
  const { data: coHostData } = useGetRoomCoHostQuery(apiRoomId, {
    skip: !apiRoomId,
  })
  const { data: roomState } = useGetRoomStateQuery(apiRoomId, {
    skip: !apiRoomId,
  })
  const roomStatePayload = roomState?.data ?? roomState
  const allowSelfUnmute = roomStatePayload?.settings?.allowSelfUnmute ?? true
  // Ticket 02: separate gate for the student self-camera toggle.
  const allowSelfCamera = roomStatePayload?.settings?.allowSelfCamera ?? true
  // Ticket 03: bypass the self-media lock by *permission*, never by co-host
  // identity — a co-host only self-unmutes if granted allow_self_unmute.
  const coHost = normalizeCoHost(coHostData)
  const canSelfUnmute =
    isHost ||
    hasCoHostPermission(
      coHost,
      user?.accountId,
      CO_HOST_PERMISSIONS.ALLOW_SELF_UNMUTE,
    )
  const canSelfCamera =
    isHost ||
    hasCoHostPermission(
      coHost,
      user?.accountId,
      CO_HOST_PERMISSIONS.ALLOW_SELF_CAMERA,
    )

  const handleMicWithGate = async () => {
    const tryingToUnmute = !micOn
    // Ticket 02: voice-restricted users cannot re-enable their mic.
    if (tryingToUnmute && isVoiceRestricted) {
      toast.error(
        t.rooms?.videoCall?.participantList?.voiceRestrictedBlocked ||
          "Bạn đang bị hạn chế bật mic. Vui lòng chờ Host gỡ hạn chế.",
      )
      return
    }
    if (tryingToUnmute && !allowSelfUnmute && !canSelfUnmute) {
      toast.error(
        t.rooms?.videoCall?.participantList?.selfUnmuteBlocked ||
          "Host đã tắt quyền tự bật mic. Vui lòng chờ host bật giùm.",
      )
      return
    }
    await handleToggleMic()
  }

  // RC-06: the mic control is locked when the host disabled self-unmute (and
  // this user has no co-host grant) or when the user is voice-restricted.
  const isMicLocked = (!allowSelfUnmute && !canSelfUnmute) || isVoiceRestricted

  // Ticket 02: gate the camera self toggle the same way as the mic one. When
  // the host turns off allow_self_camera, students can no longer turn it on;
  // host/co-host can still turn it on for them via the participant popover.
  const handleCameraWithGate = async () => {
    const tryingToEnable = !cameraOn
    if (tryingToEnable && !allowSelfCamera && !canSelfCamera) {
      toast.error(
        t.rooms?.videoCall?.participantList?.selfCameraBlocked ||
          "Host đã tắt quyền tự bật camera. Vui lòng chờ host bật giùm.",
      )
      return
    }
    await handleToggleCam()
  }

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
    <div className="relative flex h-16 w-full shrink-0 items-center bg-white dark:bg-[#1A1A1A] text-foreground dark:text-white px-2 sm:px-4 pb-[calc(0.25rem+env(safe-area-inset-bottom,0px))]">
      <div className="relative flex min-h-[48px] w-full items-center justify-center">
        {/* Centered call controls across the entire bar width */}
        <div className="flex items-center justify-center gap-0.5 sm:gap-2">
        <IconButton
          variant={micOn ? "controlActive" : "control"}
          disabled={isTogglingMic || isMicLocked}
          onClick={handleMicWithGate}
          title={
            isVoiceRestricted
              ? t.rooms?.videoCall?.participantList?.voiceRestrictedBlocked ||
                "Bạn đang bị hạn chế bật mic. Vui lòng chờ Host gỡ hạn chế."
              : isMicLocked
                ? t.rooms?.videoCall?.participantList?.selfUnmuteBlocked ||
                  "Host đã tắt quyền tự bật mic. Vui lòng chờ Host bật giùm."
                : micOn
                  ? t.rooms?.videoCall?.controls?.micOff || "Turn microphone off"
                  : t.rooms?.videoCall?.controls?.micOn || "Turn microphone on"
          }
          className="z-10"
        >
          {micOn ? <Mic /> : <MicOff />}
        </IconButton>

        <IconButton
          variant={cameraOn ? "controlActive" : "control"}
          disabled={isTogglingCam}
          onClick={handleCameraWithGate}
          title={
            !allowSelfCamera && !canSelfCamera
              ? t.rooms?.videoCall?.participantList?.selfCameraBlocked ||
                "Host đã tắt quyền tự bật camera. Vui lòng chờ host bật giùm."
              : cameraOn
                ? t.rooms?.videoCall?.controls?.camOff || "Turn camera off"
                : t.rooms?.videoCall?.controls?.camOn || "Turn camera on"
          }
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

        {canShareScreen && typeof setScreenShareVideoMode === "function" && (
          <button
            type="button"
            data-testid="screen-share-video-mode-toggle"
            aria-pressed={Boolean(screenShareVideoMode)}
            onClick={() => setScreenShareVideoMode(!screenShareVideoMode)}
            title={
              screenShareVideoMode
                ? t.rooms?.videoCall?.screenShareMode?.videoTooltip ||
                  "Video mode (15 fps smooth motion)"
                : t.rooms?.videoCall?.screenShareMode?.slidesTooltip ||
                  "Slides mode (8 fps crisp text)"
            }
            aria-label={
              screenShareVideoMode
                ? t.rooms?.videoCall?.screenShareMode?.videoLabel ||
                  "Video (15 fps)"
                : t.rooms?.videoCall?.screenShareMode?.slidesLabel ||
                  "Slides (8 fps)"
            }
            className={`${
              isLocalScreenShare ? "inline-flex" : "hidden md:inline-flex"
            } min-h-[44px] min-w-[44px] h-11 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors cursor-pointer shrink-0 touch-manipulation ${
              screenShareVideoMode
                ? "bg-cath-red-600 hover:bg-cath-red-700 text-white shadow-sm"
                : "bg-primaryBg hover:bg-[#E6E6E6] text-gray-800 dark:bg-[#272727] dark:hover:bg-[#3D3D3D] dark:text-gray-100 shadow-sm"
            }`}
          >
            {screenShareVideoMode ? (
              <Film size={16} aria-hidden="true" />
            ) : (
              <Presentation size={16} aria-hidden="true" />
            )}
            <span className="hidden xl:inline">
              {screenShareVideoMode
                ? t.rooms?.videoCall?.screenShareMode?.videoLabel ||
                  "Video (15 fps)"
                : t.rooms?.videoCall?.screenShareMode?.slidesLabel ||
                  "Slides (8 fps)"}
            </span>
          </button>
        )}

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

        <NetworkStatusPopover />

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
