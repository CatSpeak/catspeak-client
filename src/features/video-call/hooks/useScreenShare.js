import { useCallback, useState, useMemo, useRef, useEffect } from "react"
import {
  useRoomContext,
  useLocalParticipant,
  useTracks,
} from "@livekit/components-react"
import { Track, VideoPreset } from "livekit-client"
import { toast } from "react-hot-toast"
import { isRoomHost } from "@/features/video-call/utils/roomTypeHelpers"
import { parseMetadata } from "@/features/video-call/hooks/useParticipantList"
import { isCatspeakDesktop } from "@/features/video-call/utils/desktopBridge"
import {
  loadDesktopScreenSources,
  screenShareSelectionMetadata,
  shouldRequestDesktopShareAudio,
  toSelectSourcePayload,
} from "@/features/video-call/utils/desktopScreenShare"
import {
  isCoHostUser,
  hasCoHostPermission,
  CO_HOST_PERMISSIONS,
} from "@/features/co-host/constants"
import { resolvePresenterDisplayName } from "@/features/video-call/utils/screenShareTakeover"

/**
 * Encapsulates screen-share state & actions using LiveKit.
 *
 * - Detects active screen shares via useTracks(ScreenShare)
 * - Toggle via room.localParticipant.setScreenShareEnabled()
 */
export const useScreenShare = ({
  roomData,
  user,
  isHost,
  coHost = null,
  allowStudentShare = true,
  screenShareVideoMode = false,
  t,
} = {}) => {
  const room = useRoomContext()
  const { isScreenShareEnabled } = useLocalParticipant()

  // Subscribe to both video and audio screen share tracks.
  // Audio tracks are handled automatically by <RoomAudioRenderer />.
  const allScreenShareTracks = useTracks([
    Track.Source.ScreenShare,
    Track.Source.ScreenShareAudio,
  ])

  // Expose video tracks
  const screenShareTracks = allScreenShareTracks.filter(
    (t) => t.source === Track.Source.ScreenShare,
  )

  // Find the first active screen share (legacy support)
  const screenShareTrackRef =
    screenShareTracks.length > 0 ? screenShareTracks[0] : null

  const presenter = screenShareTrackRef?.participant ?? null
  const isLocalScreenShare = isScreenShareEnabled
  const screenShareOn = screenShareTracks.length > 0
  const presenterDisplayName = resolvePresenterDisplayName(presenter)

  // Check if current active presenter is the Room Creator / Host (backend creatorId)
  const isPresenterHost = useMemo(() => {
    if (!presenter || !roomData) return false
    const meta = presenter.metadata ? parseMetadata(presenter.metadata) : {}
    const presenterAccountId = meta.accountId || presenter.identity
    return isRoomHost(roomData, presenterAccountId)
  }, [presenter, roomData])

  const [isTogglingScreenShare, setIsTogglingScreenShare] = useState(false)
  const [showTakeoverModal, setShowTakeoverModal] = useState(false)

  // Desktop (Electron) screen picker. The browser flow never opens it.
  const desktopBridge =
    typeof window !== "undefined" ? window.catspeakDesktop : undefined
  const isDesktopApp = isCatspeakDesktop({ bridge: desktopBridge })
  const hasDesktopScreenPicker = Boolean(
    isDesktopApp &&
      desktopBridge &&
      typeof desktopBridge.getScreenSources === "function",
  )
  const [showScreenPicker, setShowScreenPicker] = useState(false)
  const [screenSources, setScreenSources] = useState([])
  const [screenPermission, setScreenPermission] = useState(null)
  const [isLoadingScreenSources, setIsLoadingScreenSources] = useState(false)
  const [screenPickerError, setScreenPickerError] = useState(null)
  const [screenShareSelection, setScreenShareSelection] = useState(null)
  const isStartingScreenShareRef = useRef(false)

  const clearScreenShareSelection = useCallback(() => {
    setScreenShareSelection(null)
  }, [])

  // A remote stop, a track loss or the user stopping the share elsewhere must
  // drop the stale full-display selection so the OS overlay cannot reopen for
  // a track that is no longer being shared.
  useEffect(() => {
    if (isScreenShareEnabled) return
    clearScreenShareSelection()
    if (desktopBridge && typeof desktopBridge.clearScreenSource === "function") {
      Promise.resolve(desktopBridge.clearScreenSource()).catch(() => {})
    }
  }, [clearScreenShareSelection, desktopBridge, isScreenShareEnabled])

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

  const openScreenPicker = useCallback(() => {
    setShowScreenPicker(true)
    setShowTakeoverModal(false)
    loadScreenSources()
  }, [loadScreenSources])

  const closeScreenPicker = useCallback(() => {
    setShowScreenPicker(false)
    setScreenSources([])
    setScreenPermission(null)
    setScreenPickerError(null)
    setIsLoadingScreenSources(false)

    // Cancel must drop any pending selection in the main process.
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
      // The modal keeps the manual System Settings instructions visible.
    }
  }, [desktopBridge])

  const buildScreenShareOptions = useCallback(
    (requestAudio) => {
      const frameRate = screenShareVideoMode ? 15 : 8
      const maxBitrate = screenShareVideoMode ? 1_500_000 : 900_000
      const contentHint = screenShareVideoMode ? "motion" : "detail"

      const captureOptions = {
        audio: requestAudio,
        resolution: { width: 1920, height: 1080, frameRate },
        contentHint,
      }
      // livekit-client v2.18 LocalParticipant.ts:1089-1105 overrides VP9 screen
      // share scalabilityMode to 'L1T3' and forces contentHint='motion'. Use VP8
      // with an explicit 540p lower layer so 1080p+540p simulcast works and slides
      // keep contentHint='detail'.
      const publishOptions = {
        videoCodec: "vp8",
        backupCodec: false,
        screenShareSimulcastLayers: [
          new VideoPreset(
            960,
            540,
            screenShareVideoMode ? 450_000 : 300_000,
            screenShareVideoMode ? 8 : 5,
          ),
        ],
        screenShareEncoding: { maxBitrate, maxFramerate: frameRate },
        videoEncoding: { maxBitrate, maxFramerate: frameRate },
      }
      return { captureOptions, publishOptions }
    },
    [screenShareVideoMode],
  )

  const confirmScreenPicker = useCallback(
    async (source) => {
      if (isStartingScreenShareRef.current) return

      // The desktop display-media handler deliberately omits audio on macOS;
      // asking LiveKit for it there can reject the whole share.
      const requestAudio = shouldRequestDesktopShareAudio(desktopBridge?.platform)
      const payload = toSelectSourcePayload(source, { audio: requestAudio })
      if (!payload) {
        setScreenPickerError("INVALID_SOURCE")
        return
      }

      isStartingScreenShareRef.current = true
      setIsTogglingScreenShare(true)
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

        const { captureOptions, publishOptions } =
          buildScreenShareOptions(requestAudio)
        await room.localParticipant.setScreenShareEnabled(
          true,
          captureOptions,
          publishOptions,
        )

        const metadata = screenShareSelectionMetadata(source)
        setScreenShareSelection(metadata)
        setShowScreenPicker(false)
        setScreenSources([])
        setScreenPermission(null)
        setShowTakeoverModal(false)
      } catch {
        // Never leave the picker spinning or a pending main-process selection.
        setScreenPickerError("SCREEN_SHARE_FAILED")
        try {
          await desktopBridge?.clearScreenSource?.()
        } catch {
          // Best effort; the handler also consumes/clears on the next request.
        }
      } finally {
        isStartingScreenShareRef.current = false
        setIsTogglingScreenShare(false)
      }
    },
    [buildScreenShareOptions, desktopBridge, room],
  )

  // Ticket 06 (G7): co-host screen-share capability follows share_screen.
  // Host and students are unaffected (server-side grant is authoritative).
  const isSelfCoHost = isCoHostUser(coHost, user?.accountId)
  const canShareScreen =
    !isSelfCoHost ||
    hasCoHostPermission(coHost, user?.accountId, CO_HOST_PERMISSIONS.SHARE_SCREEN)

  const startScreenShare = useCallback(async () => {
    setIsTogglingScreenShare(true)
    try {
      const { captureOptions, publishOptions } = buildScreenShareOptions(true)
      await room.localParticipant.setScreenShareEnabled(
        true,
        captureOptions,
        publishOptions,
      )
    } finally {
      setIsTogglingScreenShare(false)
      setShowTakeoverModal(false)
    }
  }, [buildScreenShareOptions, room])

  const stopScreenShare = useCallback(async () => {
    setIsTogglingScreenShare(true)
    try {
      await room.localParticipant.setScreenShareEnabled(false)
    } finally {
      setIsTogglingScreenShare(false)
      clearScreenShareSelection()
      if (
        desktopBridge &&
        typeof desktopBridge.clearScreenSource === "function"
      ) {
        Promise.resolve(desktopBridge.clearScreenSource()).catch(() => {})
      }
    }
  }, [clearScreenShareSelection, desktopBridge, room])

  // Desktop opens the picker; the browser keeps its native getDisplayMedia
  // flow byte-for-byte. A desktop build without the bridge falls back to the
  // browser flow instead of opening an unusable modal.
  const beginScreenShare = useCallback(async () => {
    if (hasDesktopScreenPicker) {
      openScreenPicker()
      return
    }

    await startScreenShare()
  }, [hasDesktopScreenPicker, openScreenPicker, startScreenShare])

  const toggleScreenShare = useCallback(async () => {
    if (isTogglingScreenShare) return

    // If local user is currently sharing, stop it directly
    if (isScreenShareEnabled) {
      await stopScreenShare()
      return
    }

    // Ticket 05: self-share gate — host bypasses; co-host needs
    // share_screen; students share by default while the student-share
    // gate is open (host/co-host always bypass that gate).
    if (!isHost && !canShareScreen) {
      toast.error(
        t?.rooms?.videoCall?.participantList?.shareDeniedNoPerm ||
          "Bạn không có quyền chia sẻ màn hình."
      )
      return
    } else if (!isHost && !isSelfCoHost && !allowStudentShare) {
      toast.error(
        t?.rooms?.videoCall?.participantList?.studentShareBlocked ||
          "Host đã tắt quyền chia sẻ màn hình của học viên."
      )
      return
    }

    // If someone else is currently sharing screen
    if (screenShareOn && !isLocalScreenShare) {
      // Host Protection Rule: If presenter is the Room Creator / Host and local user is NOT the host, block takeover
      if (isPresenterHost && !isHost) {
        toast.error(
          t?.rooms?.videoCall?.screenShare?.hostProtected ||
            "Chủ phòng đang thuyết trình. Bạn không thể ghi đè màn hình của chủ phòng.",
        )
        return
      }

      setShowTakeoverModal(true)
      return
    }

    // Otherwise, start screen share directly
    await beginScreenShare()
  }, [
    isTogglingScreenShare,
    isScreenShareEnabled,
    screenShareOn,
    isLocalScreenShare,
    isPresenterHost,
    isHost,
    isSelfCoHost,
    canShareScreen,
    allowStudentShare,
    t,
    stopScreenShare,
    beginScreenShare,
  ])

  return {
    screenShareOn,
    screenShareTrackRef, // Keep for backward compatibility/quick access
    screenShareTracks,   // Expose all tracks
    presenterId: presenter?.identity ?? null,
    isLocalScreenShare,
    isTogglingScreenShare,
    canShareScreen,
    toggleScreenShare,
    presenterDisplayName,
    showTakeoverModal,
    setShowTakeoverModal,
    confirmTakeoverScreenShare: beginScreenShare,
    // Desktop picker (ticket 08). Ticket 09 reads the full-display metadata to
    // decide whether to show the OS overlay.
    showScreenPicker,
    screenSources,
    screenPermission,
    isLoadingScreenSources,
    screenPickerError,
    screenShareSelection,
    closeScreenPicker,
    confirmScreenPicker,
    refreshScreenSources: loadScreenSources,
    openScreenPermissionSettings,
  }
}
