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
import { resolveScreenShareProfile } from "@/features/video-call/utils/callPolicy"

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
  participantCount = 0,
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
  const screenShareTracks = useMemo(
    () =>
      allScreenShareTracks.filter(
        (t) => t.source === Track.Source.ScreenShare,
      ),
    [allScreenShareTracks],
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
      const profile = resolveScreenShareProfile({
        screenShareVideoMode,
        participantCount,
      })

      const captureOptions = {
        audio: requestAudio,
        resolution: profile.resolution,
        contentHint: profile.contentHint,
        ...(!hasDesktopScreenPicker ? { selfBrowserSurface: "exclude" } : {}),
      }
      // livekit-client v2.18 LocalParticipant.ts:1089-1105 overrides VP9 screen
      // share scalabilityMode to 'L1T3' and forces contentHint='motion'. Use VP8
      // with backupCodec disabled and an explicit 540p lower layer so the
      // 2-layer 1080p+540p simulcast works and slides keep contentHint='detail'.
      const publishOptions = {
        videoCodec: profile.videoCodec,
        backupCodec: profile.backupCodec,
        screenShareSimulcastLayers: [
          new VideoPreset(
            profile.lowerLayer.width,
            profile.lowerLayer.height,
            profile.lowerLayer.maxBitrate,
            profile.lowerLayer.maxFramerate,
          ),
        ],
        screenShareEncoding: { ...profile.encoding },
        videoEncoding: { ...profile.encoding },
      }
      return { captureOptions, publishOptions }
    },
    [screenShareVideoMode, participantCount, hasDesktopScreenPicker],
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

  const startScreenShare = useCallback(
    async ({ onCaptureReady } = {}) => {
      if (isStartingScreenShareRef.current) return false
      isStartingScreenShareRef.current = true
      setIsTogglingScreenShare(true)
      try {
        const { captureOptions, publishOptions } = buildScreenShareOptions(true)
        const localParticipant = room?.localParticipant

        if (
          typeof localParticipant?.createScreenTracks === "function" &&
          typeof localParticipant?.publishTrack === "function"
        ) {
          const localTracks =
            await localParticipant.createScreenTracks(captureOptions)
          if (!Array.isArray(localTracks) || localTracks.length === 0) {
            return false
          }

          // WHY (2026-12-31 / ADR-0025): Open Document PiP immediately after
          // OS source selection while transient user activation is still fresh
          // and run WebRTC/SDP publishing in parallel.
          try {
            onCaptureReady?.()
          } catch {
            /* ignore */
          }

          try {
            const published = await Promise.all(
              localTracks.map((tr) =>
                localParticipant.publishTrack(tr, publishOptions),
              ),
            )
            return Boolean(published?.[0])
          } catch (err) {
            localTracks.forEach((tr) => {
              try {
                tr?.stop?.()
              } catch {
                /* ignore */
              }
            })
            throw err
          }
        }

        const publication = await localParticipant.setScreenShareEnabled(
          true,
          captureOptions,
          publishOptions,
        )
        return Boolean(publication)
      } finally {
        isStartingScreenShareRef.current = false
        setIsTogglingScreenShare(false)
        setShowTakeoverModal(false)
      }
    },
    [buildScreenShareOptions, room],
  )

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
  const beginScreenShare = useCallback(
    async (options) => {
      if (hasDesktopScreenPicker) {
        openScreenPicker()
        return false
      }

      return await startScreenShare(options)
    },
    [hasDesktopScreenPicker, openScreenPicker, startScreenShare],
  )

  const toggleScreenShare = useCallback(
    async (options) => {
      if (isTogglingScreenShare) return false

      // If local user is currently sharing, stop it directly
      if (isScreenShareEnabled) {
        await stopScreenShare()
        return false
      }

      // Ticket 05: self-share gate — host bypasses; co-host needs
      // share_screen; students share by default while the student-share
      // gate is open (host/co-host always bypass that gate).
      if (!isHost && !canShareScreen) {
        toast.error(
          t?.rooms?.videoCall?.participantList?.shareDeniedNoPerm ||
            "Bạn không có quyền chia sẻ màn hình."
        )
        return false
      } else if (!isHost && !isSelfCoHost && !allowStudentShare) {
        toast.error(
          t?.rooms?.videoCall?.participantList?.studentShareBlocked ||
            "Host đã tắt quyền chia sẻ màn hình của học viên."
        )
        return false
      }

      // If someone else is currently sharing screen
      if (screenShareOn && !isLocalScreenShare) {
        // Host Protection Rule: If presenter is the Room Creator / Host and local user is NOT the host, block takeover
        if (isPresenterHost && !isHost) {
          toast.error(
            t?.rooms?.videoCall?.screenShare?.hostProtected ||
              "Chủ phòng đang thuyết trình. Bạn không thể ghi đè màn hình của chủ phòng.",
          )
          return false
        }

        setShowTakeoverModal(true)
        return false
      }

      // Otherwise, start screen share directly
      return await beginScreenShare(options)
    },
    [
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
    ],
  )

  return useMemo(
    () => ({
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
    }),
    [
      screenShareOn,
      screenShareTrackRef,
      screenShareTracks,
      presenter,
      isLocalScreenShare,
      isTogglingScreenShare,
      canShareScreen,
      toggleScreenShare,
      presenterDisplayName,
      showTakeoverModal,
      setShowTakeoverModal,
      beginScreenShare,
      showScreenPicker,
      screenSources,
      screenPermission,
      isLoadingScreenSources,
      screenPickerError,
      screenShareSelection,
      closeScreenPicker,
      confirmScreenPicker,
      loadScreenSources,
      openScreenPermissionSettings,
    ],
  )
}
