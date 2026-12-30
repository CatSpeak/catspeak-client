import { useCallback, useState, useMemo, useRef, useEffect } from "react"
import {
  useRoomContext,
  useLocalParticipant,
  useTracks,
} from "@livekit/components-react"
import { RoomEvent, Track, VideoPreset } from "livekit-client"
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
import { extractParticipantAccountId } from "@/features/video-call/utils/moderationAuth"
import { isExternalAiAgent } from "@/features/video-call/utils/participantIdentity"

const FALLBACK_TAKEN_OVER_MESSAGE =
  "{{name}} đã bắt đầu chia sẻ màn hình. Phần chia sẻ của bạn đã tự động dừng."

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
  const pendingTakeoverTargetRef = useRef(null)
  const isScreenShareEnabledRef = useRef(isScreenShareEnabled)
  const isHostRef = useRef(Boolean(isHost))
  const roomDataRef = useRef(roomData)
  const tRef = useRef(t)

  useEffect(() => {
    isScreenShareEnabledRef.current = isScreenShareEnabled
    isHostRef.current = Boolean(isHost)
    roomDataRef.current = roomData
    tRef.current = t
  }, [isScreenShareEnabled, isHost, roomData, t])

  const sendTakeoverSignal = useCallback(
    (targetIdentity) => {
      if (!targetIdentity || !room?.localParticipant?.publishData) return
      const localIdentity =
        room.localParticipant.identity != null
          ? String(room.localParticipant.identity)
          : ""
      if (String(targetIdentity) === localIdentity) return

      try {
        const payload = new TextEncoder().encode(
          JSON.stringify({
            action: "SCREEN_SHARE_TAKEOVER",
            targetIdentity: String(targetIdentity),
            newPresenterIdentity: localIdentity,
            newPresenterName: room.localParticipant.name || "",
          }),
        )
        const result = room.localParticipant.publishData(payload, {
          topic: "moderation",
          reliable: true,
          destinationIdentities: [String(targetIdentity)],
        })
        if (result && typeof result.catch === "function") {
          result.catch(() => {})
        }
      } catch (err) {
        console.warn("[useScreenShare] Failed to send takeover signal:", err)
      }
    },
    [room],
  )

  useEffect(() => {
    if (!room || typeof room.on !== "function") return undefined

    const handleTakeoverData = (payload, participant, _kind, topic) => {
      if (topic !== "moderation") return
      if (!participant || isExternalAiAgent(participant)) return

      try {
        const decoded = new TextDecoder().decode(payload)
        const data = JSON.parse(decoded)
        if (data?.action !== "SCREEN_SHARE_TAKEOVER") return

        const localIdentity =
          room.localParticipant?.identity != null
            ? String(room.localParticipant.identity)
            : null
        if (
          !localIdentity ||
          data.targetIdentity == null ||
          String(data.targetIdentity) !== localIdentity
        ) {
          return
        }

        if (!isScreenShareEnabledRef.current) return

        // Host Protection: a non-host can never stop the host's screen share.
        if (isHostRef.current) {
          const senderAccountId = extractParticipantAccountId(participant)
          if (!isRoomHost(roomDataRef.current, senderAccountId)) {
            return
          }
        }

        try {
          Promise.resolve(
            room.localParticipant.setScreenShareEnabled(false),
          ).catch(() => {})
        } catch {
          /* ignore stop errors */
        }

        const safeName =
          (typeof data.newPresenterName === "string" &&
            data.newPresenterName.trim()) ||
          resolvePresenterDisplayName(participant) ||
          "Participant"

        const template =
          tRef.current?.rooms?.videoCall?.screenShare?.takenOverByOther ||
          FALLBACK_TAKEN_OVER_MESSAGE

        toast.info(template.replaceAll("{{name}}", () => safeName), {
          id: "screen-share-taken-over",
        })
      } catch (err) {
        console.warn(
          "[useScreenShare] Failed to handle screen-share takeover packet:",
          err,
        )
      }
    }

    room.on(RoomEvent.DataReceived, handleTakeoverData)
    return () => {
      room.off?.(RoomEvent.DataReceived, handleTakeoverData)
    }
  }, [room])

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
    pendingTakeoverTargetRef.current = null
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
    [screenShareVideoMode, participantCount],
  )

  const confirmScreenPicker = useCallback(
    async (source) => {
      if (isStartingScreenShareRef.current) return

      // The desktop display-media handler deliberately omits audio on macOS;
      // asking LiveKit for it there can reject the whole share.
      const requestAudio = shouldRequestDesktopShareAudio(desktopBridge?.platform)
      const payload = toSelectSourcePayload(source, { audio: requestAudio })
      if (!payload) {
        pendingTakeoverTargetRef.current = null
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
          pendingTakeoverTargetRef.current = null
          setScreenPickerError("BRIDGE_UNAVAILABLE")
          return
        }

        const selection = await desktopBridge.selectScreenSource(payload)
        if (!selection || selection.ok !== true) {
          pendingTakeoverTargetRef.current = null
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

        const takeoverTarget = pendingTakeoverTargetRef.current
        pendingTakeoverTargetRef.current = null
        if (takeoverTarget) {
          sendTakeoverSignal(takeoverTarget)
        }

        const metadata = screenShareSelectionMetadata(source)
        setScreenShareSelection(metadata)
        setShowScreenPicker(false)
        setScreenSources([])
        setScreenPermission(null)
        setShowTakeoverModal(false)
      } catch {
        // Never leave the picker spinning or a pending main-process selection.
        pendingTakeoverTargetRef.current = null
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
    [buildScreenShareOptions, desktopBridge, room, sendTakeoverSignal],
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
      const takeoverTarget = pendingTakeoverTargetRef.current
      pendingTakeoverTargetRef.current = null
      if (takeoverTarget) {
        sendTakeoverSignal(takeoverTarget)
      }
    } finally {
      pendingTakeoverTargetRef.current = null
      setIsTogglingScreenShare(false)
      setShowTakeoverModal(false)
    }
  }, [buildScreenShareOptions, room, sendTakeoverSignal])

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

  const remotePresenterIdentity =
    presenter && !presenter.isLocal && presenter.identity != null
      ? String(presenter.identity)
      : null

  const confirmTakeoverScreenShare = useCallback(async () => {
    pendingTakeoverTargetRef.current = remotePresenterIdentity
    await beginScreenShare()
  }, [remotePresenterIdentity, beginScreenShare])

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
    pendingTakeoverTargetRef.current = null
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
      confirmTakeoverScreenShare,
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
      confirmTakeoverScreenShare,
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
