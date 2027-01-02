import React, { useState, useRef, useEffect, useCallback } from "react"
import { Navigate, useParams } from "react-router-dom"
import {
  ChevronRight,
  Loader2,
  Clock,
  AlertTriangle,
  PictureInPicture2,
} from "lucide-react"
import { motion as Motion, AnimatePresence } from "framer-motion"
import { ConnectionState } from "livekit-client"
import { useLiveKitConnectionState } from "@/features/video-call/hooks/useLiveKitRoomState"
import { useSelector, useDispatch } from "react-redux"
import { selectCurrentUser } from "@/store/slices/authSlice"
import {
  useStopBreakoutRoomsMutation,
} from "@/store/api/roomsApi"
import { exitBreakout } from "@/store/slices/videoCallSlice"
import { toast } from "react-hot-toast"

import {
  VideoGrid,
  ParticipantList,
  ChatBox,
  ControlBar as VideoCallControlBar,
  RoomHeader,
} from "@/features/video-call"
import BackgroundsAndEffectsPanel from "@/features/video-call/components/BackgroundsAndEffectsPanel"
import TroubleshootModal from "@/features/video-call/components/TroubleshootModal"
import VirtualBackgroundPicker from "@/features/video-call/components/VirtualBackgroundPicker"
import AvatarUrlPicker from "@/features/video-call/components/AvatarUrlPicker"
import ChooseLayoutPanel from "@/features/video-call/components/ChooseLayoutPanel"
import SubtitleOverlay from "@/features/video-call/components/SubtitleOverlay"
import SubtitleOverlayNonAI from "@/features/video-call/components/SubtitleOverlayNonAI"
import SyncedYouTubePlayer from "@/features/video-call/components/SyncedYouTubePlayer"
import MediaParticipantStrip from "@/features/video-call/components/MediaParticipantStrip"
import WatchTogetherToolbar from "@/features/video-call/components/WatchTogetherToolbar"
import WatchTogetherPanel from "@/features/video-call/components/WatchTogetherPanel"
import PresentationPickerModal from "@/features/video-call/components/presentation/PresentationPickerModal"
import PresentationTakeoverModal from "@/features/video-call/components/presentation/PresentationTakeoverModal"
import BreakoutBanner from "@/features/video-call/components/breakout-rooms/active/BreakoutBanner"
import BreakoutSidebarPanel from "@/features/video-call/components/breakout-rooms/BreakoutSidebarPanel"
import SpeakingTimeBalancePanel from "@/features/video-call/components/SpeakingTimeBalancePanel"

import { useGlobalVideoCall as useVideoCallContext } from "@/features/video-call/context/GlobalVideoCallProvider"

import { VideoCallProvider } from "@/features/video-call/context/VideoCallProvider"
import { GameProvider } from "@/features/games/context/GameContext"
import { useLanguage } from "@/shared/context/LanguageContext"
import VideoCallLoading from "@/features/video-call/components/VideoCallLoading"
import {
  canViewSpeakingTimeBalance,
  isBreakoutSupported,
  isSpeakingTimeBalanceSupported,
} from "@/features/video-call/utils/roomTypeHelpers"
import { useBreakoutTimer } from "@/features/video-call/hooks/useBreakoutTimer"
import { shouldShowCenterPlay } from "@/features/video-call/utils/watchPlayerVars"
import { getWatchMediaUnitClass } from "@/features/video-call/utils/watchMediaLayout"
import { useMediaQuery } from "@/shared/hooks/useMediaQuery"

const VideoCallRoomContent = () => {
  const { t } = useLanguage()
  const {
    // Presentation stage (Slice 5C2)
    showPresentationPicker,
    setShowPresentationPicker,
    presentationClassId,
    isClassRoom,
    isTeacher,
    isPresentationUploading,
    isPresentationPreparing,
    presentationUploadError,
    clearPresentationUploadError,
    uploadAndStartPresentation,
    startPresentationFromMaterial,
    presentationTakeoverRequest,
    confirmPresentationTakeover,
    cancelPresentationTakeover,
    isPresentationBusy,
    showChat,
    showParticipants,
    showLayout,
    showSpeakingTimeBalance,
    showVirtualBackground,
    showAvatarPicker,
    showBreakout,
    activeSidePanel,
    setActiveSidePanel,
    showTroubleshoot,
    setShowTroubleshoot,
    isAISession,
    showCC,
    // Auth guard
    user,
    location,
    // Header info
    sessionId,
    room,
    // ChatBox props (presentational component — keeps props-based API)
    messages,
    handleSendMessage,
    isConnected,
    // PiP controls
    exitPiP,
    isLocalScreenShare,
    // Room subtitles
    showRoomSubtitles,
    // Recording
    participants,
    isHost: isHostFromContext,
    // Watch together (YouTube, client-sync)
    mediaActive,
    mediaVideoId,
    mediaTitle,
    isMediaHost,
    isStartingMedia,
    isStoppingMedia,
    startMedia,
    stopMedia,
    mediaPlayerRef,
    needsTapToSync,
    syncError,
    tapToSync,
    reportSyncError,
    showWatchTogether,
    setShowWatchTogether,
    rejoinExhausted = false,
    manualRejoin,
    isLowPower = false,
  } = useVideoCallContext()

  const {
    isBreakoutActive,
    breakoutRoomName,
    parentSessionId,
    isPiP,
    pipFallbackMode,
  } = useSelector((s) => s.videoCall)
  const authUser = useSelector(selectCurrentUser)
  const callUser = useSelector((s) => s.videoCall?.callInfo?.user)
  const isHost = isHostFromContext
  const mediaRef = useRef(null)
  // Native YT state of the host copy (viewers follow via watch-sync and never
  // report). Drives the host-only center play button over the shield.
  const [hostPlayerState, setHostPlayerState] = useState(null)

  const dispatch = useDispatch()
  const [stopBreakoutRooms] = useStopBreakoutRoomsMutation()

  // Auto-close the panel on success only (Q2=A, Q10=A). Failures return
  // null/false from the hook, leaving the panel open to fix the link (Q5=A).
  // The panel also closes itself; this covers the toolbar Stop button.
  const handleStartWatchTogether = useCallback(
    async (url) => {
      const result = await startMedia(url)
      if (result) setShowWatchTogether(false)
      return result
    },
    [startMedia, setShowWatchTogether],
  )
  const handleStopWatchTogether = useCallback(async () => {
    const result = await stopMedia()
    if (result) setShowWatchTogether(false)
    return result
  }, [stopMedia, setShowWatchTogether])

  const handleTimerEnd = useCallback(() => {
    if (isHost && parentSessionId) {
      stopBreakoutRooms(parentSessionId).unwrap().catch(console.error)
      dispatch(exitBreakout())
      toast.success(
        t?.rooms?.breakoutRooms?.timerEndToast ??
          "Hết thời gian! Đã tự động đóng phòng nhóm.",
        { id: "breakout-timer-end" },
      )
    }
  }, [isHost, parentSessionId, stopBreakoutRooms, dispatch, t])

  const {
    countdownSeconds,
    formattedTime,
    breakoutStatus,
    isSessionBreakoutActive,
  } = useBreakoutTimer(parentSessionId, isBreakoutActive, handleTimerEnd)

  // Prevent host from accidentally closing/refreshing tab during active breakout
  useEffect(() => {
    if (!isHost || !isBreakoutActive) return
    const handleBeforeUnload = (e) => {
      e.preventDefault()
      e.returnValue =
        t?.rooms?.breakoutRooms?.leavePageConfirm ||
        "Breakout rooms are active. Are you sure you want to leave this page?"
      return e.returnValue
    }
    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [isHost, isBreakoutActive, t])

  const isSidePanelOpen = activeSidePanel !== null

  // One side-panel DOM tree per viewport (RC-11/RC-13). Previously the desktop,
  // tablet and mobile trees were all mounted (only CSS-hidden), duplicating
  // ChatInput / [data-placeholder] nodes and their subscriptions.
  // Desktop (≥ 1024px) uses one inline 360px panel so the video grid always
  // keeps ≥ ~630px; smaller viewports (< 1024px) use the overlay/fullscreen
  // panel instead of squishing the grid into ~360px.
  const isMobile = useMediaQuery("(max-width: 1023px)")

  // ISS-82: Escape closes the active side panel, unless a modal (invite,
  // confirmation, …) is stacked above it and owns the key.
  useEffect(() => {
    if (!isSidePanelOpen) return undefined
    const handleKeyDown = (event) => {
      if (event.key !== "Escape") return
      const openDialog = document.querySelector(
        '[role="dialog"][aria-modal="true"]',
      )
      if (openDialog) return
      setActiveSidePanel(null)
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isSidePanelOpen, setActiveSidePanel])

  const sidePanelTitle = showParticipants
    ? (t?.rooms?.videoCall?.participantList?.title ?? "Participants")
    : showLayout
      ? (t?.rooms?.videoCall?.changeLayout?.title ?? "Điều chỉnh chế độ xem")
      : showSpeakingTimeBalance
        ? t.rooms?.videoCall?.speakingTimeBalance?.title ||
          "Speaking Time Balance"
        : showVirtualBackground
          ? t?.rooms?.videoCall?.backgroundsAndEffects ||
            "Backgrounds and effects"
          : showAvatarPicker
            ? t?.rooms?.avatarPicker?.title || "Meeting Avatar"
            : showBreakout
              ? isBreakoutActive
                ? (t?.rooms?.breakoutRooms?.panelTitleActive ??
                  "Phòng thảo luận")
                : (t?.rooms?.breakoutRooms?.panelTitleSetup ??
                  "Phòng họp nhóm")
              : (t?.rooms?.chatBox?.title ?? "Chat")

  // Desktop/tablet inline panel content (reflows the grid).
  const renderInlinePanelContent = () => (
    <>
      {showParticipants && (
        <ParticipantList onClose={() => setActiveSidePanel(null)} />
      )}
      {showLayout && (
        <ChooseLayoutPanel onClose={() => setActiveSidePanel(null)} />
      )}
      {showSpeakingTimeBalance &&
        canViewSpeakingTimeBalance(user, isHost) &&
        isSpeakingTimeBalanceSupported(room) && (
          <SpeakingTimeBalancePanel
            onClose={() => setActiveSidePanel(null)}
          />
        )}
      {showVirtualBackground && (
        <BackgroundsAndEffectsPanel
          onClose={() => setActiveSidePanel(null)}
        />
      )}
      {showAvatarPicker && (
        <AvatarUrlPicker onClose={() => setActiveSidePanel(null)} />
      )}
      {showBreakout && isBreakoutSupported(room?.roomType) && (
        <BreakoutSidebarPanel
          sessionId={parentSessionId}
          onClose={() => setActiveSidePanel(null)}
        />
      )}
      {showChat && (
        <ChatBox
          messages={messages}
          currentUser={user}
          onSendMessage={handleSendMessage}
          isConnected={isConnected}
          onClose={() => setActiveSidePanel(null)}
          className="h-full w-full"
        />
      )}
    </>
  )

  // Mobile bottom-sheet content.
  const renderMobilePanelContent = () =>
    showChat ? (
      <ChatBox
        messages={messages}
        currentUser={user}
        onSendMessage={handleSendMessage}
        isConnected={isConnected}
        className="flex-1 min-h-0 w-full"
        hideTitle
      />
    ) : showParticipants ? (
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-white dark:bg-[#1A1A1A]">
        <ParticipantList hideTitle onClose={() => setActiveSidePanel(null)} />
      </div>
    ) : showLayout ? (
      <div className="min-h-0 flex flex-col overflow-y-auto bg-white dark:bg-[#1A1A1A] pb-4">
        <ChooseLayoutPanel
          hideTitle
          onClose={() => setActiveSidePanel(null)}
          className="h-auto"
        />
      </div>
    ) : (
      <div className="flex-1 overflow-y-auto bg-white dark:bg-[#1A1A1A] min-h-0">
        {showSpeakingTimeBalance &&
          canViewSpeakingTimeBalance(user, isHost) &&
          isSpeakingTimeBalanceSupported(room) && (
            <SpeakingTimeBalancePanel
              onClose={() => setActiveSidePanel(null)}
            />
          )}
        {showVirtualBackground && (
          <BackgroundsAndEffectsPanel
            onClose={() => setActiveSidePanel(null)}
            hideTitle
          />
        )}
        {showAvatarPicker && (
          <AvatarUrlPicker
            onClose={() => setActiveSidePanel(null)}
            hideTitle
          />
        )}
        {showBreakout && isBreakoutSupported(room?.roomType) && (
          <BreakoutSidebarPanel
            sessionId={parentSessionId}
            onClose={() => setActiveSidePanel(null)}
          />
        )}
      </div>
    )

  // ── LiveKit connection gate ──
  // The "Connecting…" loading screen from VideoCallProvider is dismissed
  // as soon as phase flips to "in-call", but LiveKit may still be
  // negotiating the WebSocket at that point.  Keep showing a loader
  // until the connection is fully established so that participant
  // metadata (name, avatar, etc.) is available when VideoGrid renders.
  const connectionState = useLiveKitConnectionState()
  const [hasConnected, setHasConnected] = useState(
    connectionState === ConnectionState.Connected,
  )
  if (!hasConnected && connectionState === ConnectionState.Connected) {
    setHasConnected(true)
  }

  const livekitReady =
    hasConnected || connectionState === ConnectionState.Connected
  const isReconnecting = connectionState === ConnectionState.Reconnecting
  const isSignalReconnecting =
    connectionState === ConnectionState.SignalReconnecting
  const [signalBannerReady, setSignalBannerReady] = useState(false)

  useEffect(() => {
    if (!isSignalReconnecting) return undefined
    const timer = setTimeout(() => setSignalBannerReady(true), 2500)
    return () => {
      clearTimeout(timer)
      setSignalBannerReady(false)
    }
  }, [isSignalReconnecting])

  const showSignalBanner = isSignalReconnecting && signalBannerReady

  const [wasBreakoutActive, setWasBreakoutActive] = useState(false)
  if (isBreakoutActive && !wasBreakoutActive) setWasBreakoutActive(true)
  if (!isBreakoutActive && livekitReady && wasBreakoutActive) {
    setWasBreakoutActive(false)
  }

  useEffect(() => {
    // Prevent iOS/macOS swipe-to-go-back gestures during the call
    document.body.style.overscrollBehaviorX = "none"
    return () => {
      document.body.style.overscrollBehaviorX = "auto"
    }
  }, [])

  if (!user && !callUser && !authUser) {
    return (
      <Navigate
        to="/"
        state={{
          requireLogin: true,
          redirectTo: location?.pathname
            ? location.pathname + (location.search || "") + (location.hash || "")
            : typeof window !== "undefined"
              ? window.location.pathname + window.location.search + window.location.hash
              : "/",
        }}
        replace
      />
    )
  }

  if (!livekitReady) {
    if (isBreakoutActive || wasBreakoutActive) {
      const isReturning = !isBreakoutActive && wasBreakoutActive
      const message = isReturning
        ? (t?.rooms?.breakoutRooms?.returningTitle ??
          "Quay lại phòng chính...")
        : (t?.rooms?.breakoutRooms?.movingTitle ??
          "Di chuyển vào phòng nhóm...")
      return <VideoCallLoading message={message} />
    }
    return (
      <VideoCallLoading
        message={t?.rooms?.videoCall?.provider?.connecting ?? "Connecting..."}
      />
    )
  }

  return (
    <div
      className="flex h-full w-full flex-col relative overflow-hidden bg-primaryBg dark:bg-[#0F0F0F]"
      data-low-power={isLowPower ? "true" : undefined}
    >
      {isReconnecting && !rejoinExhausted && (
        <div className="absolute inset-0 z-[100] flex flex-col items-center justify-center bg-black/50 backdrop-blur-md text-white">
          <div className="relative flex items-center justify-center h-16 w-16 mb-6">
            <span className="absolute inline-flex h-full w-full animate-[ping_2s_ease-in-out_infinite] rounded-full bg-white opacity-20"></span>
            <span className="absolute inline-flex h-12 w-12 animate-[ping_1.5s_ease-in-out_infinite] rounded-full bg-white opacity-30"></span>
            <span className="relative inline-flex h-5 w-5 rounded-full bg-white shadow-[0_0_15px_rgba(255,255,255,1)]"></span>
          </div>
          <p className="text-lg font-medium tracking-wide animate-pulse">
            {t.rooms?.videoCall?.provider?.reconnecting ??
              "Reconnecting to call..."}
          </p>
        </div>
      )}
      {rejoinExhausted && (
        <div
          role="alert"
          data-testid="reconnect-exhausted-banner"
          className="flex flex-wrap items-center justify-center gap-2 bg-red-50 dark:bg-red-950/90 border-b border-red-200 dark:border-red-800/70 px-3 py-2 text-xs font-medium text-red-800 dark:text-red-200 shrink-0"
        >
          <AlertTriangle size={14} className="shrink-0" aria-hidden="true" />
          <span>
            {t?.rooms?.videoCall?.banners?.reconnectExhausted ||
              "Connection lost. Automatic reconnect stopped."}
          </span>
          <button
            type="button"
            data-testid="reconnect-now-button"
            onClick={() => manualRejoin?.()}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-cath-red-700 hover:bg-cath-red-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            {t?.rooms?.videoCall?.banners?.reconnectNow ||
              "Reconnect now"}
          </button>
        </div>
      )}
      {!isReconnecting && !rejoinExhausted && showSignalBanner && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-center gap-2 bg-amber-500/15 border-b border-amber-500/30 px-3 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-200 shrink-0"
        >
          <Loader2 size={14} className="animate-spin shrink-0" />
          <span>
            {t.rooms?.videoCall?.provider?.reconnecting ??
              "Reconnecting to call..."}
          </span>
        </div>
      )}
      {/* Top Bar */}
      <RoomHeader />

      {/* Main Content Area — the only scrollable region; header above and
          control bar below stay pinned to the viewport */}
      <div className="p-4 relative flex flex-1 min-h-0 flex-col overflow-y-auto overflow-x-hidden overscroll-contain md:flex-row bg-primaryBg dark:bg-[#0F0F0F] gap-4 lg:gap-0">
        <div className="absolute inset-0 bg-[url('/bg-pattern.svg')] opacity-[0.03] pointer-events-none" />
        {/* Video Area */}
        <div className="relative flex flex-1 flex-col min-h-0 overflow-hidden">
          {isSessionBreakoutActive && (
            <BreakoutBanner
              breakoutRoomName={breakoutRoomName}
              breakoutStatus={breakoutStatus}
              countdownSeconds={countdownSeconds}
              formattedTime={formattedTime}
            />
          )}
          <div className="flex flex-1 min-h-0 relative">
            {mediaActive && mediaVideoId ? (
              <div className="flex h-full w-full min-h-0 flex-col overflow-y-auto p-3 sm:p-4">
                <div className={getWatchMediaUnitClass()}>
                  {/* Cinematic fullscreen: only this card (video + toolbar)
                      goes fullscreen on a deep-black stage. Participant strip
                      stays in the normal layout behind. */}
                  <div
                    ref={mediaRef}
                    className="watch-fs-card w-full shrink-0 overflow-hidden rounded-2xl bg-white dark:bg-[#1A1A1A] shadow-lg ring-1 ring-black/[0.06] dark:ring-white/10"
                  >
                    <SyncedYouTubePlayer
                      ref={mediaPlayerRef}
                      videoId={mediaVideoId}
                      needsTapToSync={isMediaHost ? false : needsTapToSync}
                      onTapToSync={tapToSync}
                      onError={reportSyncError}
                      onStateChange={
                        isMediaHost ? setHostPlayerState : undefined
                      }
                      showCenterPlay={shouldShowCenterPlay(hostPlayerState, {
                        isHost: isMediaHost,
                        needsTapToSync: isMediaHost ? false : needsTapToSync,
                        hasError: !!syncError,
                      })}
                      onCenterPlay={() => mediaPlayerRef.current?.play?.()}
                      syncError={syncError}
                      t={t}
                      className="rounded-none watch-fs-video"
                    />
                    <WatchTogetherToolbar
                      isHost={isMediaHost}
                      mediaTitle={mediaTitle}
                      playerRef={mediaPlayerRef}
                      mediaRef={mediaRef}
                      onChangeVideo={() => setShowWatchTogether(true)}
                      onStop={handleStopWatchTogether}
                      isStopping={isStoppingMedia}
                      needsTapToSync={isMediaHost ? false : needsTapToSync}
                      onTapToSync={tapToSync}
                      playerState={isMediaHost ? hostPlayerState : null}
                      t={t}
                    />
                  </div>
                  <MediaParticipantStrip participants={participants} />
                </div>
              </div>
            ) : isPiP && !pipFallbackMode ? (
              <div
                data-testid="pip-active-stage-placeholder"
                className="flex h-full w-full flex-col items-center justify-center gap-4 rounded-xl bg-neutral-950 px-6 text-center text-white"
              >
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 bg-neutral-900 text-white shadow-sm">
                  <PictureInPicture2 size={28} aria-hidden="true" />
                </div>
                <div className="max-w-md space-y-1.5">
                  <h2 className="text-lg font-semibold">
                    {isLocalScreenShare
                      ? t?.rooms?.videoCall?.screenShare?.pipScreenShareTitle ||
                        "Chế độ hình trong hình đang mở vì bạn đang chia sẻ màn hình"
                      : t?.rooms?.videoCall?.pipReturnBanner ||
                        "Bạn đang xem phòng trong cửa sổ nổi."}
                  </h2>
                  <p className="text-sm text-neutral-400">
                    {t?.rooms?.videoCall?.screenShare?.pipScreenShareHint ||
                      "Tính năng hình trong hình giúp bạn nhìn thấy mọi người trong cuộc gọi khi đang chia sẻ màn hình."}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="pip-bring-call-back"
                  onClick={() => exitPiP?.()}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-blue-300 transition-colors hover:bg-white/15 hover:text-blue-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  {t?.rooms?.videoCall?.screenShare?.pipBringCallBack ||
                    t?.rooms?.videoCall?.pipReturnToRoom ||
                    "Đưa cuộc gọi về lại cửa sổ này"}
                </button>
              </div>
            ) : (
              <VideoGrid />
            )}

          </div>
          {/* Watch Together host panel */}
          <WatchTogetherPanel
            open={showWatchTogether}
            onClose={() => setShowWatchTogether(false)}
            sessionId={sessionId}
            isHost={isMediaHost}
            isStarting={isStartingMedia}
            isStopping={isStoppingMedia}
            onStart={handleStartWatchTogether}
            onStop={handleStopWatchTogether}
          />
          <PresentationPickerModal
            isOpen={Boolean(showPresentationPicker)}
            onClose={() => setShowPresentationPicker?.(false)}
            classId={presentationClassId}
            isClassRoom={Boolean(isClassRoom)}
            isTeacher={Boolean(isTeacher)}
            isUploading={Boolean(isPresentationUploading)}
            isPreparing={Boolean(isPresentationPreparing)}
            uploadError={presentationUploadError}
            onClearUploadError={clearPresentationUploadError}
            onUploadFile={uploadAndStartPresentation}
            onSelectMaterial={startPresentationFromMaterial}
            t={t}
          />
          <PresentationTakeoverModal
            isOpen={Boolean(presentationTakeoverRequest)}
            reason={presentationTakeoverRequest?.reason}
            presenterName={presentationTakeoverRequest?.presenterName}
            isBusy={Boolean(isPresentationBusy)}
            onConfirm={confirmPresentationTakeover}
            onCancel={cancelPresentationTakeover}
            t={t}
          />
          {/* AI Room subtitles — only show in AI rooms when enabled */}
          {isAISession && showCC && <SubtitleOverlay />}
          {/* Non-AI Room subtitles — only show in non-AI rooms when enabled */}
          {!isAISession && showRoomSubtitles && (
            <SubtitleOverlayNonAI showRoomSubtitles={showRoomSubtitles} />
          )}
        </div>

        {/* Inline side panel — shared across desktop and tablet (≥ 768px).
            Explicitly kept at 360px (not narrowed on tablet) so panel content
            has enough space to render cleanly without looking cramped.
            Reflows the video grid instead of overlaying participant B's tile (RC-11). */}
        <AnimatePresence initial={false}>
          {isSidePanelOpen && !isMobile && (
            <Motion.div
              key="side-panel-inline"
              initial={{ width: 0, marginLeft: 0 }}
              animate={{
                width: 360,
                marginLeft: 16,
              }}
              exit={{ width: 0, marginLeft: 0 }}
              transition={{ duration: 0.15, ease: [0.32, 0.72, 0, 1] }}
              className="flex flex-col overflow-hidden relative shrink-0"
            >
              <div className="w-[360px] min-w-[360px] h-full flex flex-col shrink-0 bg-white dark:bg-[#1A1A1A] text-foreground dark:text-white rounded-xl shadow-sm overflow-hidden">
                {renderInlinePanelContent()}
              </div>
            </Motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Mobile Overlay Side Panel — single tree. Lifted above the control bar
          (z-[70]) while the meeting-avatar picker is open so it cannot be
          occluded (RC-11). */}
      <AnimatePresence initial={false}>
        {isSidePanelOpen && isMobile && (
          <div className="lg:hidden">
            <Motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className={`fixed inset-0 ${
                showAvatarPicker ? "z-[70]" : "z-[30]"
              } flex flex-col justify-end bg-black/50 ${
                showParticipants
                  ? ""
                  : "items-center pt-[72px] min-[641px]:pt-[56px] min-[641px]:px-[56px]"
              }`}
              onClick={() => setActiveSidePanel(null)}
            >
              <Motion.div
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: "tween", duration: 0.2, ease: "easeOut" }}
                className={`flex flex-col bg-white dark:bg-[#1A1A1A] text-foreground dark:text-white shadow-xl overflow-hidden ${
                  showParticipants
                    ? "w-full h-[100dvh] rounded-none"
                    : showLayout
                      ? "w-full max-w-[640px] max-h-full rounded-t-3xl"
                      : "w-full max-w-[640px] h-[75vh] max-h-full rounded-t-3xl"
                }`}
                onClick={(e) => e.stopPropagation()}
              >
                {!showParticipants && (
                  <div
                    className="w-full flex justify-center py-4 shrink-0 cursor-pointer"
                    onClick={() => setActiveSidePanel(null)}
                  >
                    <div className="w-10 h-1.5 bg-gray-300 dark:bg-white/20 rounded-full" />
                  </div>
                )}

                {!showChat && !showParticipants && !showLayout && (
                  <button
                    type="button"
                    className="text-foreground dark:text-white flex w-full items-center gap-2 border-b border-border dark:border-[#3F3F3F] px-4 py-3 text-left hover:bg-gray-50 dark:hover:bg-[#272727] shrink-0"
                    onClick={() => setActiveSidePanel(null)}
                  >
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary2/10 dark:bg-white/10 dark:text-white">
                      <ChevronRight className="rotate-180" />
                    </span>
                    <div className="text-base font-semibold">
                      {sidePanelTitle}
                    </div>
                  </button>
                )}

                {renderMobilePanelContent()}
              </Motion.div>
            </Motion.div>
          </div>
        )}
      </AnimatePresence>

      <TroubleshootModal
        open={showTroubleshoot}
        onClose={() => setShowTroubleshoot?.(false)}
      />

      <VideoCallControlBar />
    </div>
  )
}

const ROOM_LANGUAGE_BY_TYPE = {
  chinese: "zh",
  vietnamese: "vi",
  english: "en",
}

export { VideoCallRoomContent }

const VideoCallRoomWrapper = () => {
  const { lang } = useParams()
  const roomData = useSelector((state) => state.videoCall?.callInfo?.roomData)
  const roomLanguageCode =
    ROOM_LANGUAGE_BY_TYPE[String(roomData?.languageType || "").toLowerCase()]
  const urlLanguage = ["zh", "vi", "en"].includes(lang) ? lang : "en"
  // Japanese rooms fall back to English because the game bank supports en/zh/vi.
  const gameLanguage =
    roomLanguageCode || (["zh", "vi"].includes(urlLanguage) ? urlLanguage : "en")
  return (
    <VideoCallProvider>
      <GameProvider roomLanguage={gameLanguage}>
        <VideoCallRoomContent />
      </GameProvider>
    </VideoCallProvider>
  )
}

export default VideoCallRoomWrapper
