import { useState, useEffect, useMemo, useCallback, useRef } from "react"
import { createPortal } from "react-dom"
import {
  LiveKitRoom,
  RoomAudioRenderer,
  useParticipants,
  useLocalParticipant,
} from "@livekit/components-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import toast from "react-hot-toast"
import DesktopScreenPickerModal from "@/features/video-call/components/DesktopScreenPickerModal"
import { isCatspeakDesktop } from "@/features/video-call/utils/desktopBridge"
import {
  loadDesktopScreenSources,
  shouldRequestDesktopShareAudio,
  toSelectSourcePayload,
} from "@/features/video-call/utils/desktopScreenShare"

import ParticipantVideoTile from "./ParticipantVideoTile"
import RingingPlaceholderTile from "./RingingPlaceholderTile"
import CallTopBar from "./CallTopBar"
import CallBottomDock from "./CallBottomDock"

/**
 * CallControlsInner — Renders in-call media controllers, top window bar,
 * floating bottom dock, and the responsive participant video grid.
 */
const CallControlsInner = ({
  onEndCall,
  isMinimized,
  onToggleMinimize,
  callType,
  conversation,
  currentUser,
  isFullscreen,
  onToggleFullscreen,
  callSession,
}) => {
  const { t } = useLanguage()
  const participants = useParticipants()
  const {
    isMicrophoneEnabled,
    isCameraEnabled,
    isScreenShareEnabled,
    localParticipant,
  } = useLocalParticipant()

  const [callDuration, setCallDuration] = useState(0)

  // Desktop (Electron) screen picker state for in-chat calls.
  const desktopBridge =
    typeof window !== "undefined" ? window.catspeakDesktop : undefined
  const hasDesktopScreenPicker = Boolean(
    isCatspeakDesktop({ bridge: desktopBridge }) &&
      desktopBridge &&
      typeof desktopBridge.getScreenSources === "function",
  )
  const [showScreenPicker, setShowScreenPicker] = useState(false)
  const [screenSources, setScreenSources] = useState([])
  const [screenPermission, setScreenPermission] = useState(null)
  const [isLoadingScreenSources, setIsLoadingScreenSources] = useState(false)
  const [screenPickerError, setScreenPickerError] = useState(null)
  const [isStartingScreenShare, setIsStartingScreenShare] = useState(false)
  const startingShareRef = useRef(false)

  // Extract React Compiler-safe scalars for Desktop call.setActive reporting.
  const activeCallRoomId =
    callSession?.roomName ??
    callSession?.roomId ??
    callSession?.conversationId ??
    conversation?.id ??
    null
  const activeCallSessionId =
    callSession?.callId ?? callSession?.sessionId ?? null
  const normalizedCallRoomId =
    activeCallRoomId != null ? String(activeCallRoomId) : null
  const normalizedCallSessionId =
    activeCallSessionId != null ? String(activeCallSessionId) : null

  useEffect(() => {
    const callBridge =
      typeof window !== "undefined" ? window.catspeakDesktop?.call : undefined
    if (!callBridge || typeof callBridge.setActive !== "function") return
    Promise.resolve(
      callBridge.setActive({
        active: true,
        roomId: normalizedCallRoomId,
        sessionId: normalizedCallSessionId,
        isRecording: false,
      }),
    ).catch(() => {})
  }, [normalizedCallRoomId, normalizedCallSessionId])

  useEffect(() => {
    return () => {
      const bridge =
        typeof window !== "undefined" ? window.catspeakDesktop : undefined
      if (typeof bridge?.clearScreenSource === "function") {
        Promise.resolve(bridge.clearScreenSource()).catch(() => {})
      }
      if (typeof bridge?.call?.setActive === "function") {
        Promise.resolve(bridge.call.setActive({ active: false })).catch(
          () => {},
        )
      }
    }
  }, [])

  // Clear pending/active desktop screen source whenever screen share stops.
  useEffect(() => {
    if (isScreenShareEnabled) return
    if (desktopBridge && typeof desktopBridge.clearScreenSource === "function") {
      Promise.resolve(desktopBridge.clearScreenSource()).catch(() => {})
    }
  }, [desktopBridge, isScreenShareEnabled])

  useEffect(() => {
    const timer = setInterval(() => {
      setCallDuration((d) => d + 1)
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  const toggleMic = async () => {
    try {
      if (localParticipant) {
        await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled)
      }
    } catch (err) {
      console.error("Failed to toggle mic:", err)
      toast.error(t?.chat?.call?.micError || "Failed to toggle microphone")
    }
  }

  const toggleCam = async () => {
    try {
      if (localParticipant) {
        await localParticipant.setCameraEnabled(!isCameraEnabled)
      }
    } catch (err) {
      console.error("Failed to toggle camera:", err)
      toast.error(t?.chat?.call?.camError || "Failed to toggle camera")
    }
  }

  const loadScreenSources = useCallback(async () => {
    setIsLoadingScreenSources(true)
    setScreenPickerError(null)
    const result = await loadDesktopScreenSources(desktopBridge)
    if (result.ok) {
      setScreenSources(result.sources)
      setScreenPermission(result.permission)
    } else {
      setScreenSources([])
      setScreenPermission(null)
      setScreenPickerError(result.error)
    }
    setIsLoadingScreenSources(false)
  }, [desktopBridge])

  const closeScreenPicker = useCallback(() => {
    setShowScreenPicker(false)
    setScreenSources([])
    setScreenPermission(null)
    setScreenPickerError(null)
    setIsLoadingScreenSources(false)
    if (desktopBridge && typeof desktopBridge.clearScreenSource === "function") {
      Promise.resolve(desktopBridge.clearScreenSource()).catch(() => {})
    }
  }, [desktopBridge])

  const openScreenPermissionSettings = useCallback(async () => {
    if (
      !desktopBridge ||
      typeof desktopBridge.openScreenPermissionSettings !== "function"
    ) {
      return
    }
    try {
      await desktopBridge.openScreenPermissionSettings()
    } catch {
      // Keep manual permission guidance visible.
    }
  }, [desktopBridge])

  const confirmScreenPicker = useCallback(
    async (source) => {
      if (startingShareRef.current || !localParticipant) return
      const requestAudio = shouldRequestDesktopShareAudio(
        desktopBridge?.platform,
      )
      const payload = toSelectSourcePayload(source, { audio: requestAudio })
      if (!payload) {
        setScreenPickerError("INVALID_SOURCE")
        return
      }

      startingShareRef.current = true
      setIsStartingScreenShare(true)
      setScreenPickerError(null)

      try {
        if (
          !desktopBridge ||
          typeof desktopBridge.selectScreenSource !== "function"
        ) {
          setScreenPickerError("BRIDGE_UNAVAILABLE")
          return
        }

        const selection = await desktopBridge.selectScreenSource(payload)
        if (!selection || selection.ok !== true) {
          setScreenPickerError(selection?.error || "SELECT_FAILED")
          return
        }

        await localParticipant.setScreenShareEnabled(true, {
          audio: requestAudio,
          contentHint: "detail",
        })

        setShowScreenPicker(false)
        setScreenSources([])
        setScreenPermission(null)
      } catch (err) {
        console.error("Failed to start desktop in-chat screen share:", err)
        setScreenPickerError("SCREEN_SHARE_FAILED")
        try {
          await desktopBridge?.clearScreenSource?.()
        } catch {
          // Best-effort cleanup.
        }
      } finally {
        startingShareRef.current = false
        setIsStartingScreenShare(false)
      }
    },
    [desktopBridge, localParticipant],
  )

  const toggleScreenShare = async () => {
    if (!localParticipant) return
    if (isScreenShareEnabled) {
      try {
        await localParticipant.setScreenShareEnabled(false)
      } catch (err) {
        console.error("Failed to stop screen share:", err)
        toast.error(
          t?.rooms?.videoCall?.screenShare?.error ||
            "Failed to toggle screen share",
        )
      } finally {
        if (
          desktopBridge &&
          typeof desktopBridge.clearScreenSource === "function"
        ) {
          Promise.resolve(desktopBridge.clearScreenSource()).catch(() => {})
        }
      }
      return
    }

    if (hasDesktopScreenPicker) {
      setShowScreenPicker(true)
      void loadScreenSources()
      return
    }

    try {
      await localParticipant.setScreenShareEnabled(true)
    } catch (err) {
      console.error("Failed to toggle screen share:", err)
      toast.error(
        t?.rooms?.videoCall?.screenShare?.error ||
          "Failed to toggle screen share",
      )
    }
  }

  // Header display details
  const activeConversation = callSession?.conversation || conversation
  const chatTitle =
    activeConversation?.name ||
    activeConversation?.friend?.username ||
    (callType === "video"
      ? t?.chat?.call?.videoCall || "Video Call"
      : t?.chat?.call?.voiceCall || "Voice Call")

  const isDirect1on1 = !activeConversation?.isGroup
  const friendUser =
    activeConversation?.friend ||
    activeConversation?.participants?.find(
      (p) =>
        Number(p.accountId || p.id) !==
        Number(currentUser?.id || currentUser?.accountId),
    )
  const isWaitingForFriend =
    isDirect1on1 && participants.length === 1 && friendUser

  // Filter remote participants for spotlight selection in minimized/PiP mode
  const remoteParticipants = useMemo(
    () => participants.filter((p) => p !== localParticipant),
    [participants, localParticipant],
  )

  // Track the most recent active remote speaker to avoid rapid switching during pauses
  const [lastSpeakerId, setLastSpeakerId] = useState(null)
  const activeRemoteSpeaker = remoteParticipants.find((p) => p.isSpeaking)
  useEffect(() => {
    if (activeRemoteSpeaker && lastSpeakerId !== activeRemoteSpeaker.identity) {
      setLastSpeakerId(activeRemoteSpeaker.identity)
    }
  }, [activeRemoteSpeaker, lastSpeakerId])

  // Determine single spotlight participant when minimized
  const spotlightParticipant = useMemo(() => {
    if (isDirect1on1) {
      return remoteParticipants[0] || localParticipant
    }
    // Group call priority:
    // 1. Any remote participant currently sharing screen
    const screenSharer = remoteParticipants.find((p) => p.isScreenShareEnabled)
    if (screenSharer) return screenSharer

    // 2. Currently active remote speaker
    const activeSpeaker = remoteParticipants.find((p) => p.isSpeaking)
    if (activeSpeaker) return activeSpeaker

    // 3. Most recent speaker
    if (lastSpeakerId) {
      const last = remoteParticipants.find((p) => p.identity === lastSpeakerId)
      if (last) return last
    }

    // 4. Fallback to first remote participant or self
    return remoteParticipants[0] || localParticipant
  }, [isDirect1on1, remoteParticipants, localParticipant, lastSpeakerId])

  return (
    <div className="flex flex-col h-full w-full justify-between bg-white dark:bg-[#1A1A1A] text-black dark:text-white select-none">
      {/* ── Top Bar ── */}
      <CallTopBar
        chatTitle={chatTitle}
        callDuration={callDuration}
        isFullscreen={isFullscreen}
        isMinimized={isMinimized}
        onToggleFullscreen={onToggleFullscreen}
        onToggleMinimize={onToggleMinimize}
      />

      {/* ── Main View (Single Spotlight Tile when Minimized, Grid when Expanded) ── */}
      <div className="flex-1 p-4 overflow-y-auto min-h-0 bg-primaryBg dark:bg-[#0F0F0F]">
        {isMinimized ? (
          <div className="w-full h-full">
            {isWaitingForFriend ? (
              <RingingPlaceholderTile friend={friendUser} />
            ) : spotlightParticipant ? (
              <ParticipantVideoTile
                key={spotlightParticipant.identity}
                participant={spotlightParticipant}
                isLocal={spotlightParticipant === localParticipant}
                isSolo={false}
                isInitiator={Boolean(callSession?.isInitiator)}
                conversation={activeConversation}
                currentUser={currentUser}
              />
            ) : null}
          </div>
        ) : (
          <div
            className={`w-full h-full grid gap-2 ${
              isDirect1on1
                ? "grid-cols-1 sm:grid-cols-2 grid-rows-2 sm:grid-rows-1"
                : participants.length <= 1
                  ? "grid-cols-1"
                  : participants.length === 2
                    ? "grid-cols-1 sm:grid-cols-2 grid-rows-2 sm:grid-rows-1"
                    : participants.length <= 4
                      ? "grid-cols-2 auto-rows-fr"
                      : "grid-cols-2 sm:grid-cols-3 auto-rows-fr"
            }`}
          >
            {participants.map((p) => (
              <ParticipantVideoTile
                key={p.identity}
                participant={p}
                isLocal={p === localParticipant}
                isSolo={!isDirect1on1 && participants.length <= 1}
                isInitiator={Boolean(callSession?.isInitiator)}
                conversation={activeConversation}
                currentUser={currentUser}
              />
            ))}

            {/* Discord-style dimmed placeholder for recipient in 1-on-1 calls while waiting */}
            {isWaitingForFriend && (
              <RingingPlaceholderTile friend={friendUser} />
            )}
          </div>
        )}
      </div>

      {/* ── Bottom Controls Bar / Dock ── */}
      <CallBottomDock
        isMicrophoneEnabled={isMicrophoneEnabled}
        toggleMic={toggleMic}
        isCameraEnabled={isCameraEnabled}
        toggleCam={toggleCam}
        isScreenShareEnabled={isScreenShareEnabled}
        toggleScreenShare={toggleScreenShare}
        isMinimized={isMinimized}
        onEndCall={onEndCall}
      />

      {hasDesktopScreenPicker && (
        <DesktopScreenPickerModal
          open={showScreenPicker}
          onClose={closeScreenPicker}
          onConfirm={confirmScreenPicker}
          onRefresh={loadScreenSources}
          onOpenPermissionSettings={openScreenPermissionSettings}
          sources={screenSources}
          permission={screenPermission}
          loading={isLoadingScreenSources}
          error={screenPickerError}
          isPending={isStartingScreenShare}
          overlayClassName="z-[1350]"
          t={t}
        />
      )}
    </div>
  )
}

/**
 * InChatCallModal — Main wrapper orchestrating LiveKit connection and
 * rendering full, centered, or floating PiP call window via createPortal.
 */
const InChatCallModal = ({
  open,
  onClose,
  callSession,
  onEndCall,
  conversation,
  currentUser,
}) => {
  const [isMinimized, setIsMinimized] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)

  if (!open || !callSession?.token) return null

  const livekitServerUrl =
    callSession.serverUrl ||
    callSession.liveKitServerUrl ||
    import.meta.env.VITE_LIVEKIT_URL ||
    "wss://livekit.catspeak.com.vn"

  const callType = callSession.callType || "video"

  const containerClasses = isMinimized
    ? "fixed bottom-5 right-5 z-[1301] w-72 sm:w-80 h-96 rounded-2xl shadow-2xl overflow-hidden border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] flex flex-col animate-in zoom-in-95 duration-200"
    : isFullscreen
      ? "fixed inset-0 z-[1301] bg-white dark:bg-[#1A1A1A] flex flex-col overflow-hidden animate-in fade-in duration-200"
      : "fixed inset-3 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-[94vw] sm:max-w-4xl sm:h-[82vh] sm:max-h-[720px] z-[1301] rounded-2xl shadow-2xl overflow-hidden border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] flex flex-col animate-in fade-in zoom-in-95 duration-200"

  return createPortal(
    <>
      {/* Backdrop for full view */}
      {!isMinimized && (
        <div
          className="fixed inset-0 z-[1300] bg-black/40 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => setIsMinimized(true)}
        />
      )}

      <div className={containerClasses}>
        <LiveKitRoom
          serverUrl={livekitServerUrl}
          token={callSession.token}
          connect={true}
          audio={true}
          video={false}
          onDisconnected={onClose}
          className="w-full h-full flex flex-col"
        >
          <RoomAudioRenderer />
          <CallControlsInner
            onEndCall={onEndCall}
            isMinimized={isMinimized}
            onToggleMinimize={() => setIsMinimized((prev) => !prev)}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => setIsFullscreen((prev) => !prev)}
            callType={callType}
            conversation={callSession?.conversation || conversation}
            currentUser={currentUser}
            callSession={callSession}
          />
        </LiveKitRoom>
      </div>
    </>,
    document.body,
  )
}

export default InChatCallModal
