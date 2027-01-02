import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
  useLayoutEffect,
  useSyncExternalStore,
} from "react"
import { useSelector, useDispatch } from "react-redux"
import { selectCurrentToken } from "@/store/slices/authSlice"
import {
  useMaybeRoomContext,
  useLocalParticipant,
  RoomAudioRenderer,
} from "@livekit/components-react"
import {
  useLiveKitConnectionState,
  useLiveKitParticipants,
  isLiveKitReconnectingState,
} from "@/features/video-call/hooks/useLiveKitRoomState"
import { ConnectionState, RoomEvent, Track, VideoPresets } from "livekit-client"
import { Cpu, AlertTriangle, Wifi, RefreshCw, Sparkles, X } from "lucide-react"
import { toast } from "react-hot-toast"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import { leaveCall } from "@/store/slices/videoCallSlice"
import { GlobalVideoCallContext, VideoTilePinContext } from "./videoCallContext"
import {
  EMPTY_UPLINK_STATS,
  EMPTY_CALL_ACTIVITY,
  areCallActivityEqual,
} from "./videoCallHotContexts"

import { useVideoCall } from "@/features/video-call/hooks/useVideoCall"
import { useScreenShare } from "@/features/video-call/hooks/useScreenShare"
import { useWatchTogether } from "@/features/video-call/hooks/useWatchTogether"
import { usePresentation } from "@/features/video-call/hooks/usePresentation"
import { useRecording } from "@/features/video-call/hooks/useRecording"
import { useRecordingStatus, computeServerClockOffsetMs } from "@/features/video-call/hooks/useRecordingStatus"
import { useVideoChatSignalR } from "@/features/video-call/hooks/useVideoChatSignalR"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useCallActions } from "@/features/video-call/hooks/useCallActions"
import { useDesktopWindowPiP } from "@/features/video-call/hooks/useDesktopWindowPiP"
import {
  useParticipantList,
  parseMetadata,
} from "@/features/video-call/hooks/useParticipantList"
import { safeSetLiveKitMetadata } from "@/features/video-call/utils/livekitMetadataUtils"
import { recordingsApi, useGetRecordingsBySessionQuery } from "@/store/api/recordingsApi"
import { useParticipantAudioEffect } from "@/features/video-call/hooks/useParticipantAudioEffect"
import { useSavedParticipantVolumes } from "@/features/video-call/hooks/useSavedParticipantVolumes"
import { useSubscriptionPolicy } from "@/features/video-call/hooks/useSubscriptionPolicy"
import { useCallTelemetry } from "@/features/video-call/hooks/useCallTelemetry"
import { createLowPowerOverloadTracker } from "@/features/video-call/utils/lowPowerSuggestion"
import {
  getNavigate,
  getLocation,
} from "@/features/video-call/hooks/useNavigateRef"
import { useSpeakingStats } from "@/features/video-call/hooks/useSpeakingStats"
import RoomClosingWarningModal from "@/features/video-call/components/RoomClosingWarningModal"
import DevPerfHud from "@/features/video-call/components/DevPerfHud"
import DesktopScreenPickerModal from "@/features/video-call/components/DesktopScreenPickerModal"
import { useRoomLifecycle } from "@/features/video-call/hooks/useRoomLifecycle.jsx"
import { roomsApi } from "@/store/api/roomsApi"
import {
  useGetRoomCoHostQuery,
  useGetRoomStateQuery,
  useGetRoomParticipantsQuery,
} from "@/store/api/roomsApi"
import {
  CO_HOST_PERMISSIONS,
  hasCoHostPermission,
  isCoHostUser as checkIsCoHostUser,
  normalizeCoHost,
} from "@/features/co-host/constants"
import { useChatManager } from "@/features/video-call/hooks/useChatManager"
import { useSubtitleControls } from "@/features/video-call/hooks/useSubtitleControls"
import { useExternalAiAgents } from "@/features/video-call/hooks/useExternalAiAgents"
import {
  clearExternalAgentAuthContext,
  setExternalAgentAuthContext,
} from "@/features/video-call/hooks/useAiMessages"
import ExternalAiAgentModal from "@/features/video-call/components/ExternalAiAgentModal"
import { useDeviceSelection } from "@/features/rooms/hooks/useDeviceSelection"
import {
  setRoomSetting,
  ROOM_SETTING_KEYS,
} from "@/features/video-call/utils/roomSettingHelpers"
import RoomSettingsModal from "@/features/video-call/components/settings/RoomSettingsModal"
import {
  canViewSpeakingTimeBalance,
  isCustomRoom,
  isRoomHost,
  isSpeakingTimeBalanceSupported,
} from "@/features/video-call/utils/roomTypeHelpers"
import {
  LARGE_ROOM_PARTICIPANT_THRESHOLD,
  normalizeMediaFlags,
  resolveCallPolicy,
} from "@/features/video-call/utils/callPolicy"
import { resolveNumericRoomId } from "@/features/video-call/utils/roomId"
import {
  useUplinkGuard,
  applyLiveSenderEncodings,
} from "@/features/video-call/hooks/useUplinkGuard"
import { useBroadcastLocalNetworkQuality } from "@/features/video-call/hooks/useParticipantConnectionQualities"
import { applyRoomSettingsChanged } from "@/features/video-call/utils/annotationPolicy"
import {
  moderationNoticeSeverity,
  resolveBlockAllMicsNotice,
  resolveRestrictionNotice,
} from "@/features/video-call/utils/moderationNotice"
import { isAuthorizedModerationSender } from "@/features/video-call/utils/moderationAuth"
import { buildRoomOptions } from "@/features/video-call/utils/roomOptions"
import { formatScreenShareTakeoverMessage } from "@/features/video-call/utils/screenShareTakeover"
import { isCatspeakDesktop } from "@/features/video-call/utils/desktopBridge"
import {
  LAYOUT_MODES,
  readLayoutSettingsFromStorage,
  writeLayoutSettingsToStorage,
  clampMaxTiles,
  getDefaultLayoutMode,
} from "@/features/video-call/utils/layoutConfig"

const NOOP_REJOIN = () => {}

const DEFAULT_CALL_BEAUTY_OPTIONS = {
  smoothing: 0,
  brightness: 0,
  warmth: 0,
  colorFilter: 0,
  faceSlim: 0,
  eyeEnlarge: 0,
  eyeBrighten: 0,
  teethWhiten: 0,
}

const readStoredCallBeautyOptions = () => {
  try {
    const raw = localStorage.getItem("catspeak:beautyOptions")
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === "object") {
        const next = { ...DEFAULT_CALL_BEAUTY_OPTIONS }
        Object.keys(DEFAULT_CALL_BEAUTY_OPTIONS).forEach((key) => {
          const value = parsed[key]
          if (typeof value === "boolean") {
            next[key] = value ? 50 : 0
          } else if (typeof value === "number" && !Number.isNaN(value)) {
            next[key] = Math.max(0, Math.min(100, Math.round(value)))
          }
        })
        return next
      }
    }
  } catch {
    /* ignore corrupt or unavailable storage */
  }
  return { ...DEFAULT_CALL_BEAUTY_OPTIONS }
}

const roomParticipantsList = (draft) =>
  Array.isArray(draft) ? draft : Array.isArray(draft?.data) ? draft.data : null

// Writes one restriction snapshot into the cached participant list, creating
// the row when the list has not seen that account yet. Returns the flags it
// replaced — the previous state a notice is derived from.
const writeCachedRestriction = (list, restriction) => {
  const cached = list.find(
    (p) => String(p.accountId) === String(restriction.accountId),
  )
  const previous = cached
    ? {
        isChatRestricted: !!cached.isChatRestricted,
        isVoiceRestricted: !!cached.isVoiceRestricted,
      }
    : null
  const row = cached ?? { accountId: restriction.accountId }
  row.isChatRestricted = !!restriction.isChatRestricted
  row.isVoiceRestricted = !!restriction.isVoiceRestricted
  if (!cached) list.push(row)
  return previous
}

const noopSubscribe = () => () => {}

const readClosingRemainingSeconds = (roomLifecycle) => {
  if (!roomLifecycle) return null
  const ref = roomLifecycle.closingRemainingSecondsRef
  if (ref) return ref.current ?? null
  return roomLifecycle.closingRemainingSeconds ?? null
}

const ConnectedRoomClosingWarningModal = ({
  subscribeCountdown,
  getCountdown,
  fallbackRemainingSeconds,
  t,
}) => {
  const fallbackSnapshot = useMemo(
    () => ({ closingRemainingSeconds: fallbackRemainingSeconds ?? null }),
    [fallbackRemainingSeconds],
  )
  const fallbackGetSnapshot = useCallback(
    () => fallbackSnapshot,
    [fallbackSnapshot],
  )
  const getSnapshot = getCountdown || fallbackGetSnapshot
  const countdown = useSyncExternalStore(
    subscribeCountdown || noopSubscribe,
    getSnapshot,
    getSnapshot,
  )
  return (
    <RoomClosingWarningModal
      remainingSeconds={countdown?.closingRemainingSeconds ?? null}
      t={t}
    />
  )
}

/**
 * Rendered inside <LiveKitRoom> when a call is active.
 *
 * Orchestrates LiveKit hooks, extracted action hooks, and composes
 * the context value that both the full call page and PiP widget consume.
 *
 * @param {{ receiveSystemMsgs: boolean, setReceiveSystemMsgs: Function, onSync: Function, onClear: Function }} props
 */
const GlobalCallContent = ({
  receiveSystemMsgs,
  setReceiveSystemMsgs,
  joinLeaveSound,
  setJoinLeaveSound,
  autoPiP = true,
  setAutoPiP,
  isLowPower = false,
  setIsLowPower,
  toggleLowPower,
  panelState,
  speakingAssistantEnabled,
  setSpeakingAssistantEnabled,
  onSync,
  onClear,
  onSyncUplinkStats,
  onSyncActivity,
  onSyncSessionCountdown,
  subscribeSessionCountdown,
  getSessionCountdown,
}) => {
  const { t, language } = useLanguage()
  const dispatch = useDispatch()
  const {
    isInCall,
    isPiP,
    pipFallbackMode,
    pipTrigger,
    callInfo,
    isBreakoutActive,
    parentSessionId,
  } = useSelector((s) => s.videoCall)
  const { roomData, user } = callInfo ?? {}
  // Class rooms keep "class-{id}" as the URL roomId but carry the numeric
  // cath-api room id separately (callInfo.apiRoomId). Every room-governance
  // call and the SignalR room group must use the numeric id.
  const urlRoomId = callInfo?.roomId || roomData?.id
  // Canonical RTK Query key: a positive integer cath-api room id, else null.
  // A "class-42" string or numeric string must never become a cache key.
  const apiRoomId = resolveNumericRoomId(
    callInfo?.apiRoomId ?? roomData?.id,
    callInfo?.roomId,
  )
  const currentRoomId = apiRoomId ?? urlRoomId
  const isAISession = callInfo?.isAISession ?? false
  const mediaFlags = useMemo(
    () => normalizeMediaFlags(callInfo?.mediaFlags),
    [callInfo?.mediaFlags],
  )

  // ── Ticket 02: chat/voice restriction state ──
  // Fetched on join (and refreshed when moderation changes) so late joiners see
  // the correct state; SignalR patches this cache in place.
  const { data: participantsRestrictionData } = useGetRoomParticipantsQuery(
    currentRoomId,
    { skip: !currentRoomId },
  )

  const restrictionByAccountId = React.useMemo(() => {
    const map = {}
    const list = Array.isArray(participantsRestrictionData)
      ? participantsRestrictionData
      : Array.isArray(participantsRestrictionData?.data)
        ? participantsRestrictionData.data
        : []
    list.forEach((p) => {
      if (p?.accountId == null) return
      map[String(p.accountId)] = {
        isChatRestricted: !!p.isChatRestricted,
        isVoiceRestricted: !!p.isVoiceRestricted,
      }
    })
    return map
  }, [participantsRestrictionData])

  const localRestriction = useMemo(
    () =>
      restrictionByAccountId[String(user?.accountId)] || {
        isChatRestricted: false,
        isVoiceRestricted: false,
      },
    [restrictionByAccountId, user?.accountId],
  )

  // ── UI state ──
  const [showCC, setShowCC] = useState(false)
  const [showRoomSubtitles, setShowRoomSubtitles] = useState(false)
  const [subtitleSelectedLanguage, setSubtitleSelectedLanguage] = useState(null)
  const [beautyOptions, setBeautyOptions] = useState(() =>
    readStoredCallBeautyOptions(),
  )
  const [layoutSettings, setLayoutSettings] = useState(() =>
    readLayoutSettingsFromStorage(mediaFlags),
  )
  const layoutSettingsRef = useRef(layoutSettings)
  layoutSettingsRef.current = layoutSettings
  const mediaFlagsRef = useRef(mediaFlags)
  mediaFlagsRef.current = mediaFlags
  const { layoutMode, maxTiles, hideEmptyTiles } = layoutSettings

  const setLayoutMode = useCallback((nextOrUpdater) => {
    const prev = layoutSettingsRef.current
    const rawNext =
      typeof nextOrUpdater === "function"
        ? nextOrUpdater(prev.layoutMode)
        : nextOrUpdater
    const normalized =
      typeof rawNext === "string" ? rawNext.trim().toLowerCase() : ""
    const nextMode = LAYOUT_MODES.includes(normalized)
      ? normalized
      : getDefaultLayoutMode(mediaFlagsRef.current)
    const next = {
      ...prev,
      layoutMode: nextMode,
    }
    layoutSettingsRef.current = next
    setLayoutSettings(next)
    writeLayoutSettingsToStorage({
      layoutMode: next.layoutMode,
      maxTiles: next.maxTiles,
      hideEmptyTiles: next.hideEmptyTiles,
    })
  }, [])

  const setMaxTiles = useCallback((nextOrUpdater) => {
    const prev = layoutSettingsRef.current
    const rawNext =
      typeof nextOrUpdater === "function"
        ? nextOrUpdater(prev.maxTiles)
        : nextOrUpdater
    const next = {
      ...prev,
      maxTiles: clampMaxTiles(rawNext),
    }
    layoutSettingsRef.current = next
    setLayoutSettings(next)
    writeLayoutSettingsToStorage({
      layoutMode: next.layoutMode,
      maxTiles: next.maxTiles,
      hideEmptyTiles: next.hideEmptyTiles,
    })
  }, [])

  const setHideEmptyTiles = useCallback((nextOrUpdater) => {
    const prev = layoutSettingsRef.current
    const rawNext =
      typeof nextOrUpdater === "function"
        ? nextOrUpdater(prev.hideEmptyTiles)
        : nextOrUpdater
    const next = {
      ...prev,
      hideEmptyTiles: Boolean(rawNext),
    }
    layoutSettingsRef.current = next
    setLayoutSettings(next)
    writeLayoutSettingsToStorage({
      layoutMode: next.layoutMode,
      maxTiles: next.maxTiles,
      hideEmptyTiles: next.hideEmptyTiles,
    })
  }, [])

  const [screenShareVideoMode, setScreenShareVideoMode] = useState(false)

  // Ticket 02: participant the user pinned (spotlight) for the capped profile
  const [pinnedParticipantId, setPinnedParticipantId] = useState(null)
  const togglePinParticipant = useCallback((identity) => {
    if (!identity) return
    setPinnedParticipantId((prev) => (prev === identity ? null : identity))
  }, [])

  // ── LiveKit hooks & Device Selection ──
  const lkRoom = useMaybeRoomContext() ?? null

  const deviceSelection = useDeviceSelection()
  const deviceSelectionRef = useRef(deviceSelection)
  useEffect(() => {
    deviceSelectionRef.current = deviceSelection
  }, [deviceSelection])
  const [showRoomSettings, setShowRoomSettings] = useState(false)
  const [activeSettingsTab, setActiveSettingsTab] = useState("audio-video")

  const allParticipants = useLiveKitParticipants(lkRoom)
  const participantCount = allParticipants.length
  const isLargeRoom = participantCount > LARGE_ROOM_PARTICIPANT_THRESHOLD
  const localPart = useLocalParticipant()
  const localParticipant = localPart?.localParticipant ?? null

  // Room policy + co-host state are read before the SignalR subscription so
  // the RoomSettingsChanged handler can compare previous policy, gate the mic
  // and patch the same canonical cache key ControlBar reads.
  const isHostUser = isRoomHost(roomData, user?.accountId)
  const { data: liveCoHostData } = useGetRoomCoHostQuery(apiRoomId, {
    skip: !apiRoomId,
  })
  const liveCoHost = normalizeCoHost(liveCoHostData)
  const canSelfUnmute =
    isHostUser ||
    hasCoHostPermission(
      liveCoHost,
      user?.accountId,
      CO_HOST_PERMISSIONS.ALLOW_SELF_UNMUTE,
    )
  const { data: roomStateData } = useGetRoomStateQuery(apiRoomId, {
    skip: !apiRoomId,
  })
  const roomStateSettings =
    (roomStateData?.data ?? roomStateData)?.settings ?? {}

  // Neutral self-unmute policy notice: Custom rooms must say "members", not
  // "students". Shared toast id dedups the SignalR push against the legacy
  // moderation DataPacket so a policy change never double-toasts.
  const notifySelfUnmutePolicy = useCallback(
    (allow) => {
      const pl = t.rooms?.videoCall?.participantList || {}
      const isCustom = isCustomRoom(roomData?.roomType)
      const onText = isCustom
        ? pl.selfUnmuteOnRoom || pl.selfUnmuteOn
        : pl.selfUnmuteOn
      const offText = isCustom
        ? pl.selfUnmuteOffRoom || pl.selfUnmuteOff
        : pl.selfUnmuteOff
      toast.info(allow ? onText : offText, { id: "self-unmute-policy" })
    },
    [t, roomData?.roomType],
  )

  // Applies `allowSelfUnmute` to the cache, force-mutes an already-open mic
  // when the member may no longer self-unmute, then announces the change.
  const handleSelfUnmutePolicyChange = useCallback(
    (allow) => {
      if (apiRoomId) {
        dispatch(
          roomsApi.util.updateQueryData("getRoomState", apiRoomId, (draft) =>
            applyRoomSettingsChanged(draft, { allowSelfUnmute: allow }),
          ),
        )
        dispatch(
          roomsApi.util.invalidateTags([{ type: "RoomState", id: apiRoomId }]),
        )
      }
      if (!allow && !canSelfUnmute) {
        try {
          if (localParticipant?.isMicrophoneEnabled) {
            localParticipant.setMicrophoneEnabled(false)
          }
        } catch {
          /* ignore mic-lock errors */
        }
      }
      notifySelfUnmutePolicy(allow)
    },
    [
      apiRoomId,
      canSelfUnmute,
      localParticipant,
      dispatch,
      notifySelfUnmutePolicy,
    ],
  )

  // Ticket 04 (egress): live high-quality state. Initialised from the token
  // and kept in sync from the RoomState cache (single store) + moderation channel.
  const [roomHighQuality, setRoomHighQuality] = useState(
    callInfo?.highQuality ?? false,
  )
  const roomHighQualityRef = useRef(roomHighQuality)
  useEffect(() => {
    roomHighQualityRef.current = roomHighQuality
  }, [roomHighQuality])

  // Ticket 02: voice restriction forces the mic off and keeps it off — the
  // participant can still hear others. The ControlBar also blocks re-enabling.
  useEffect(() => {
    if (localRestriction.isVoiceRestricted && localParticipant) {
      try {
        localParticipant.setMicrophoneEnabled(false)
      } catch {
        /* ignore */
      }
    }
  }, [localRestriction.isVoiceRestricted, localParticipant])

  // Refresh hardware device list & sync active devices with LiveKit when settings modal opens
  useEffect(() => {
    if (!lkRoom) return

    const syncActiveDevices = async () => {
      try {
        const currentSelection = deviceSelectionRef.current
        currentSelection.refreshDevices?.()

        const activeMic =
          (await lkRoom.getActiveDevice?.("audioinput")) ||
          localParticipant
            ?.getTrackPublication?.("microphone")
            ?.track?.mediaStreamTrack?.getSettings()?.deviceId

        const activeSpeaker = await lkRoom.getActiveDevice?.("audiooutput")

        const activeCam =
          (await lkRoom.getActiveDevice?.("videoinput")) ||
          localParticipant
            ?.getTrackPublication?.("camera")
            ?.track?.mediaStreamTrack?.getSettings()?.deviceId

        if (activeMic && activeMic !== currentSelection.selectedMic) {
          currentSelection.setSelectedMic(activeMic)
        }
        if (
          activeSpeaker &&
          activeSpeaker !== currentSelection.selectedSpeaker
        ) {
          currentSelection.setSelectedSpeaker(activeSpeaker)
        }
        if (activeCam && activeCam !== currentSelection.selectedCamera) {
          currentSelection.setSelectedCamera(activeCam)
        }
      } catch (err) {
        console.warn("[GlobalCallContent] Sync active devices warning:", err)
      }
    }

    if (showRoomSettings) {
      syncActiveDevices()
    }
  }, [lkRoom, showRoomSettings, localParticipant])

  const connectionState = useLiveKitConnectionState(lkRoom)
  const isConnected = connectionState === ConnectionState.Connected

  // Automatically start WebAudio context if iOS Safari requires audio unlock upon connection
  useEffect(() => {
    if (lkRoom && isConnected && lkRoom.canPlayAudio === false) {
      lkRoom.startAudio().catch((err) => {
        console.warn("[GlobalCallContent] startAudio warning on connect:", err)
      })
    }
  }, [lkRoom, isConnected])

  // Only perform explicit device switching when room is connected and settings modal is active
  useEffect(() => {
    if (
      lkRoom &&
      isConnected &&
      showRoomSettings &&
      deviceSelection?.selectedMic &&
      deviceSelection.selectedMic !== "default" &&
      deviceSelection.selectedMic !== ""
    ) {
      lkRoom
        .switchActiveDevice("audioinput", deviceSelection.selectedMic)
        .catch((err) => {
          console.error(
            "[GlobalCallContent] Failed to switch audio input:",
            err,
          )
        })
    }
  }, [lkRoom, isConnected, showRoomSettings, deviceSelection?.selectedMic])

  useEffect(() => {
    if (
      lkRoom &&
      isConnected &&
      showRoomSettings &&
      deviceSelection?.selectedSpeaker &&
      deviceSelection.selectedSpeaker !== "default" &&
      deviceSelection.selectedSpeaker !== ""
    ) {
      lkRoom
        .switchActiveDevice("audiooutput", deviceSelection.selectedSpeaker)
        .catch((err) => {
          console.error(
            "[GlobalCallContent] Failed to switch audio output:",
            err,
          )
        })
    }
  }, [lkRoom, isConnected, showRoomSettings, deviceSelection?.selectedSpeaker])

  useEffect(() => {
    if (
      lkRoom &&
      isConnected &&
      showRoomSettings &&
      deviceSelection?.selectedCamera &&
      deviceSelection.selectedCamera !== "default" &&
      deviceSelection.selectedCamera !== ""
    ) {
      lkRoom
        .switchActiveDevice("videoinput", deviceSelection.selectedCamera)
        .catch((err) => {
          console.error(
            "[GlobalCallContent] Failed to switch video input:",
            err,
          )
        })
    }
  }, [lkRoom, isConnected, showRoomSettings, deviceSelection?.selectedCamera])

  // ── Synchronized Recording States ──
  const sessionId =
    callInfo?.sessionId || parseMetadata(localParticipant?.metadata)?.sessionId
  const token = useSelector(selectCurrentToken)

  // Keep speakingAssistantEnabled handler synchronized if toggled in legacy consumers
  useEffect(() => {
    if (!speakingAssistantEnabled) return
    setSpeakingAssistantEnabled(false)
  }, [speakingAssistantEnabled, setSpeakingAssistantEnabled])

  const [isRecording, setIsRecording] = useState(false)
  const [egressId, setEgressId] = useState(null)
  const [startedByAccountId, setStartedByAccountId] = useState(null)
  const [recordingStartTime, setRecordingStartTime] = useState(null)
  const [recordingClockOffsetMs, setRecordingClockOffsetMs] = useState(0)
  const isRecordingRef = useRef(isRecording)
  const notifiedRecordingStartKeysRef = useRef(new Set())
  const notifiedFinishedEgressRef = useRef(new Set())
  const lastCalibratedRecordingKeyRef = useRef("")
  const tRef = useRef(t)
  tRef.current = t
  const isClassRoomForRecordings =
    isSpeakingTimeBalanceSupported(roomData) ||
    String(roomData?.roomType || "").toLowerCase() === "class" ||
    Boolean(roomData?.isClassRoom)

  useEffect(() => {
    isRecordingRef.current = isRecording
  }, [isRecording])

  const {
    data: sessionRecordings,
    refetch: refetchSessionRecordings,
  } = useGetRecordingsBySessionQuery(sessionId, {
    skip: !sessionId,
    refetchOnMountOrArgChange: true,
  })

  // Synchronize recording state (two-way) from session recordings on mount/rejoin/refetch
  useEffect(() => {
    if (!Array.isArray(sessionRecordings)) return

    const activeRec = sessionRecordings.find(
      (r) => r.status === "started" || r.status === "active",
    )
    if (activeRec) {
      console.log(
        "[GlobalCallContent] Found active recording on load:",
        activeRec,
      )
      const wasAlreadyRecording = isRecordingRef.current
      setIsRecording(true)
      setEgressId(activeRec.egressId ?? null)
      setStartedByAccountId(activeRec.startedByAccountId ?? null)
      setRecordingStartTime(activeRec.createdAt ?? null)
      if (activeRec.serverNow) {
        const calKey = `${activeRec.egressId || activeRec.recordingId}:${activeRec.serverNow}`
        if (lastCalibratedRecordingKeyRef.current !== calKey) {
          lastCalibratedRecordingKeyRef.current = calKey
          setRecordingClockOffsetMs(
            computeServerClockOffsetMs(activeRec.serverNow),
          )
        }
      }

      const dedupKey = activeRec.egressId || `${sessionId}-started`
      const isStarter =
        user?.accountId != null &&
        activeRec.startedByAccountId != null &&
        String(activeRec.startedByAccountId) === String(user.accountId)
      if (
        !notifiedRecordingStartKeysRef.current.has(dedupKey) &&
        !(wasAlreadyRecording && isStarter)
      ) {
        notifiedRecordingStartKeysRef.current.add(dedupKey)
        toast.info(
          tRef.current.recordings?.actions?.lateJoinRecordingNotice ||
            "Cuộc họp này đang được ghi hình.",
          { id: `recording-active-${dedupKey}`, duration: 4000 },
        )
      }
      return
    }

    lastCalibratedRecordingKeyRef.current = ""
    // Two-way sync: clear local active state if a fresh fetch has no active recording.
    if (isRecordingRef.current) {
      setIsRecording(false)
      setEgressId(null)
      setStartedByAccountId(null)
      setRecordingStartTime(null)
      setRecordingClockOffsetMs(0)
    }

    // No active recording — check if there is a finished recording we haven't notified yet.
    const finishedRec = sessionRecordings.find(
      (r) => r.status === "completed" || r.status === "Partial Completed",
    )
    if (finishedRec) {
      const egressKey = finishedRec.egressId || null
      if (egressKey && notifiedFinishedEgressRef.current.has(egressKey)) {
        return
      }
      const toastKey = `toast-notified-finished-${finishedRec.recordingId}`
      if (!sessionStorage.getItem(toastKey)) {
        sessionStorage.setItem(toastKey, "true")
        if (egressKey) {
          notifiedFinishedEgressRef.current.add(egressKey)
        }
        const isClassRec = Boolean(
          finishedRec.isClassRecording || isClassRoomForRecordings,
        )
        if (finishedRec.status === "completed") {
          toast.success(
            isClassRec
              ? tRef.current.recordings?.actions?.classCompletedNotice ||
                  "Video bài giảng đã được lưu thành công trong lớp học."
              : tRef.current.recordings?.actions?.stopSuccess ||
                  "Recording trước đó đã được lưu thành công trong My Workspace.",
            { duration: 6000 },
          )
        } else if (finishedRec.status === "Partial Completed") {
          toast.error(
            isClassRec
              ? tRef.current.recordings?.errors?.classAutoStoppedGeneric ||
                  "Bản ghi lớp học đã tự động dừng và được lưu một phần."
              : tRef.current.recordings?.storage?.warningLimitReached ||
                  "Recording trước đó đã dừng và được lưu một phần.",
            { duration: 6000 },
          )
        }
      }
    }
  }, [sessionRecordings, sessionId, user?.accountId, isClassRoomForRecordings])

  const presentationRef = useRef(null)
  const {
    isConnected: isSignalRConnected,
    connection: signalRConnection,
    connectSeq: signalRConnectSeq,
  } = useVideoChatSignalR(
    sessionId,
    token,
    (event, data) => {
      if (event === "RoomSettingsChanged") {
        // Ticket 01: single store = RTK Query cache. Patch the room state in
        // place so every client (incl. late joiners) reflects policy instantly.
        const settings = data?.settings
        if (settings && apiRoomId) {
          const previousAllowSelfUnmute =
            typeof roomStateSettings.allowSelfUnmute === "boolean"
              ? roomStateSettings.allowSelfUnmute
              : true
          dispatch(
            roomsApi.util.updateQueryData("getRoomState", apiRoomId, (draft) =>
              applyRoomSettingsChanged(draft, settings),
            ),
          )
          dispatch(
            roomsApi.util.invalidateTags([{ type: "RoomState", id: apiRoomId }]),
          )
          // RC-06: when self-unmute is revoked, drop an already-open mic
          // immediately (not on the next click) and announce it neutrally.
          if (
            typeof settings.allowSelfUnmute === "boolean" &&
            settings.allowSelfUnmute !== previousAllowSelfUnmute
          ) {
            if (!settings.allowSelfUnmute && !canSelfUnmute) {
              try {
                if (localParticipant?.isMicrophoneEnabled) {
                  localParticipant.setMicrophoneEnabled(false)
                }
              } catch {
                /* ignore mic-lock errors */
              }
            }
            notifySelfUnmutePolicy(settings.allowSelfUnmute)
          }
        }
        return
      }
      if (event === "CoHostChanged") {
        // Ticket 03: host changed the co-host slice mid-session. Apply it to the
        // state store (and the co-host query used by the 12-code gates) at once.
        const coHost = data?.coHost ?? null
        if (currentRoomId) {
          const myAccountId = user?.accountId
          dispatch(
            roomsApi.util.updateQueryData(
              "getRoomState",
              apiRoomId,
              (draft) => {
                draft.coHost = coHost
                  ? {
                      accountId: coHost.accountId,
                      permissions: coHost.permissions ?? [],
                      isCoHost:
                        String(coHost.accountId) === String(myAccountId),
                    }
                  : null
              },
            ),
          )
          dispatch(
            roomsApi.util.updateQueryData("getRoomCoHost", apiRoomId, () =>
              coHost
                ? {
                    coHostAccountId: coHost.accountId,
                    permissions: coHost.permissions ?? [],
                  }
                : null,
            ),
          )
        }
        return
      }
      if (event === "WaitingQueueChanged") {
        // Ticket 04: real-time queue update (no 10s polling). Refetch the
        // WaitingQueue cache for host/co-host.
        if (currentRoomId) {
          dispatch(
            roomsApi.util.invalidateTags([
              { type: "WaitingQueue", id: currentRoomId },
            ]),
          )
        }
        return
      }
      if (event === "ParticipantRestrictionChanged") {
        // Ticket 05: room-scoped chat/voice restriction changed. Patch the
        // participant-list cache in place (no reload) so badges and the chat
        // input react immediately; late joiners read the same table on join.
        const restriction = data?.restriction
        let notice = null
        if (restriction?.accountId != null && currentRoomId) {
          dispatch(
            roomsApi.util.updateQueryData(
              "getRoomParticipants",
              currentRoomId,
              (draft) => {
                const list = roomParticipantsList(draft)
                if (!list) return
                notice = resolveRestrictionNotice(
                  writeCachedRestriction(list, restriction),
                  restriction,
                )
              },
            ),
          )
        }

        const isTarget =
          restriction?.accountId != null &&
          String(restriction.accountId) === String(user?.accountId)
        if (isTarget && notice) {
          const pl = t.rooms?.videoCall?.participantList || {}
          toast[notice.severity](pl[notice.messageKey])
        }
        return
      }

      if (event === "ParticipantRestrictionsChanged") {
        // Ticket 05: Block All Mics — one message carries the whole list, so it
        // announces itself once instead of once per restricted member.
        const restrictions = Array.isArray(data?.restrictions)
          ? data.restrictions
          : []
        if (restrictions.length > 0 && currentRoomId) {
          dispatch(
            roomsApi.util.updateQueryData(
              "getRoomParticipants",
              currentRoomId,
              (draft) => {
                const list = roomParticipantsList(draft)
                if (!list) return
                restrictions.forEach((restriction) => {
                  if (restriction?.accountId == null) return
                  writeCachedRestriction(list, restriction)
                })
              },
            ),
          )
        }

        const notice = resolveBlockAllMicsNotice(
          restrictions.map((restriction) => restriction?.accountId),
          user?.accountId,
        )
        if (notice) {
          const pl = t.rooms?.videoCall?.participantList || {}
          toast[notice.severity](pl[notice.messageKey])
        }
        return
      }
      if (event === "RecordingStatusChanged") {
        const isActive = data.status === "started" || data.status === "active"
        setIsRecording(isActive)
        setEgressId(isActive ? (data.egressId ?? null) : null)
        setStartedByAccountId(isActive ? (data.startedByAccountId ?? null) : null)
        setRecordingStartTime((prev) =>
          isActive ? (data.createdAt ?? prev ?? new Date().toISOString()) : null,
        )
        if (isActive && data.serverNow) {
          setRecordingClockOffsetMs(computeServerClockOffsetMs(data.serverNow))
        } else if (!isActive) {
          setRecordingClockOffsetMs(0)
        }
        // Invalidate RTK Query Recordings cache so leaving/rejoining never reads stale empty data.
        if (recordingsApi?.util?.invalidateTags) {
          dispatch(recordingsApi.util.invalidateTags(["Recordings"]))
        }

        if (isActive) {
          const dedupKey = data.egressId || `${sessionId}-started`
          const isAuto = data.reason === "auto_class_start"
          const isLocalStarter =
            user?.accountId != null &&
            data.startedByAccountId != null &&
            String(data.startedByAccountId) === String(user.accountId)
          if (
            !notifiedRecordingStartKeysRef.current.has(dedupKey) &&
            (isAuto || !isLocalStarter)
          ) {
            notifiedRecordingStartKeysRef.current.add(dedupKey)
            toast.info(
              isAuto
                ? t.recordings?.actions?.autoRecordStartedNotice ||
                    "Lớp học đang được tự động ghi hình."
                : t.recordings?.actions?.recordingStartedNotice ||
                    "Buổi họp đã bắt đầu ghi hình.",
              { id: `recording-active-${dedupKey}`, duration: 4000 },
            )
          }
        }

        if (data.status === "Partial Completed") {
          let partialMsg = null
          if (data.reason === "storage_exceeded") {
            partialMsg =
              t.recordings?.storage?.warningLimitReached ||
              "Recording đã tự động dừng do vượt quá dung lượng lưu trữ. File recording đã được lưu một phần."
          } else if (data.reason === "max_duration_exceeded") {
            partialMsg =
              t.recordings?.errors?.classMaxDurationStopped ||
              "Bản ghi lớp học đã tự động dừng do đạt giới hạn thời lượng tối đa (6 giờ). Video đã được lưu một phần."
          } else if (data.reason === "teacher_absent_timeout") {
            partialMsg =
              t.recordings?.errors?.classTeacherAbsentStopped ||
              "Bản ghi lớp học đã tự động dừng do giảng viên rời phòng quá 5 phút. Video đã được lưu một phần."
          } else if (data.reason === "reconnect_timeout") {
            partialMsg =
              t.recordings?.errors?.interrupted ||
              "Recording trước đó đã bị gián đoạn. File recording đã được lưu một phần."
          }
          if (partialMsg) {
            if (data.egressId) {
              notifiedFinishedEgressRef.current.add(data.egressId)
            }
            toast.error(partialMsg, { duration: 6000 })
          }
        } else if (data.status === "completed" && data.egressId) {
          notifiedFinishedEgressRef.current.add(data.egressId)
        }
      } else if (event === "RecordingWarning") {
        toast.error(
          t.recordings?.storage?.warningAlmostFull ||
            "Dung lượng lưu trữ sắp đầy. Recording có thể tự động dừng nếu vượt quá giới hạn.",
          { icon: "⚠️", duration: 6000 },
        )
      } else if (event === "MediaEnded") {
        toast.info(
          t?.rooms?.videoCall?.watchTogether?.ended ||
            "Video chung đã kết thúc.",
          { duration: 5000 },
        )
        // Server marked the playback stopped (live webhook / natural end) —
        // reset this viewer's synced copy so the spotlight hides even when the
        // host could not publish a stop message itself.
        watchTogether.stopLocal?.()
      } else if (event === "PresentationStateChanged") {
        presentationRef.current?.handleSignalRPresentationState?.(
          data?.sessionId,
          data?.state,
        )
      }
    },
    apiRoomId,
  )

  // Close initial-join / reconnect SignalR races where auto-record fires just before JoinSession completes.
  useEffect(() => {
    if (
      signalRConnectSeq > 0 &&
      sessionId &&
      typeof refetchSessionRecordings === "function"
    ) {
      refetchSessionRecordings()
    }
  }, [signalRConnectSeq, sessionId, refetchSessionRecordings])

  const prevConnectionState = useRef(connectionState)
  useEffect(() => {
    if (isRecording) {
      if (isLiveKitReconnectingState(connectionState)) {
        toast.error(
          t.recordings?.errors?.disconnected ||
            "Kết nối bị gián đoạn. Recording tạm dừng...",
          { id: "rec-disconnect", duration: 99999 },
        )
      } else if (
        connectionState === ConnectionState.Connected &&
        isLiveKitReconnectingState(prevConnectionState.current)
      ) {
        toast.dismiss("rec-disconnect")
        toast.success(
          t.recordings?.actions?.reconnected ||
            "Kết nối đã được khôi phục. Recording tiếp tục.",
          { duration: 3000 },
        )
      }
    }
    prevConnectionState.current = connectionState
  }, [connectionState, isRecording, t])

  const effectsTimingRef = useRef({
    segP95Ms: null,
    beautyAvgMs: null,
    lastSegMs: null,
    sampleCount: 0,
  })
  const handleEffectsTimingUpdate = useCallback((stats) => {
    effectsTimingRef.current = {
      segP95Ms: stats?.segP95Ms ?? null,
      beautyAvgMs: stats?.beautyAvgMs ?? null,
      lastSegMs: stats?.lastSegMs ?? null,
      sampleCount: stats?.sampleCount ?? 0,
    }
  }, [])
  const [processorConstraints, setProcessorConstraints] = useState({
    targetMaxDimension: null,
    cpuConstrained: false,
    egressProfile: callInfo?.egressProfile ?? null,
    isScreenSharing: false,
    adaptiveEffectsCaps: mediaFlags.adaptiveEffectsCaps,
    onTimingUpdate: handleEffectsTimingUpdate,
  })
  const videoCallState = useVideoCall(t, {
    ...processorConstraints,
    enabled: !isLowPower,
  })

  // Ticket 03: turning Low-Power Mode on mid-call disables active effects.
  // Only react to a false -> true transition so joining with Low-Power already
  // on does not wipe the user's saved background/beauty settings.
  const { disableAllEffects } = videoCallState
  const prevLowPowerRef = useRef(isLowPower)
  useEffect(() => {
    if (!prevLowPowerRef.current && isLowPower) {
      disableAllEffects?.()
    }
    prevLowPowerRef.current = isLowPower
  }, [isLowPower, disableAllEffects])

  useEffect(() => {
    if (typeof document === "undefined") return undefined
    if (isLowPower) {
      document.documentElement.dataset.lowPower = "true"
    } else {
      delete document.documentElement.dataset.lowPower
    }
    return () => {
      delete document.documentElement.dataset.lowPower
    }
  }, [isLowPower])
  // Ticket 02: student-share + member-recording gates come from the room-state
  // cache (single store). The state + co-host slice are read above so the
  // SignalR RoomSettingsChanged handler can read the previous policy.
  const allowStudentShare = roomStateSettings.allowStudentShare ?? true
  const allowMemberRecording = roomStateSettings.allowMemberRecording ?? true

  // Ticket 03: high-quality room policy now comes from the RoomState cache.
  const serverHighQuality = roomStateSettings.highQuality
  useEffect(() => {
    if (serverHighQuality !== undefined) {
      setRoomHighQuality(serverHighQuality === true)
    }
  }, [serverHighQuality])

  const screenShareState = useScreenShare({
    roomData,
    user,
    isHost: isHostUser,
    coHost: liveCoHost,
    allowStudentShare,
    screenShareVideoMode,
    participantCount,
    t,
  })

  const isMobileDevice =
    typeof window !== "undefined" &&
    /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)
  const isLocalScreenSharing = Boolean(screenShareState.isLocalScreenShare)
  const presenterId = screenShareState.presenterId
  const isPresenter = Boolean(
    isHostUser ||
      isLocalScreenSharing ||
      (presenterId && String(presenterId) === String(user?.accountId)) ||
      (presenterId &&
        localParticipant?.identity != null &&
        String(presenterId) === String(localParticipant.identity)),
  )

  const localMetadata = useMemo(() => {
    if (!localParticipant?.metadata) return {}
    try {
      return JSON.parse(localParticipant.metadata)
    } catch {
      return {}
    }
  }, [localParticipant?.metadata])

  // Identify host/teacher remote participant identity as primary fallback when
  // no tile is pinned or presenting screen share.
  const hostParticipantIdentity = useMemo(() => {
    const hostId =
      roomData?.creatorId ?? roomData?.teacherId ?? roomData?.instructorId
    if (hostId == null || !Array.isArray(allParticipants)) return null
    const match = allParticipants.find((p) => {
      if (!p || p.isLocal) return false
      const accId = parseMetadata(p.metadata)?.accountId ?? p.identity
      return accId != null && String(accId) === String(hostId)
    })
    return match?.identity ?? null
  }, [allParticipants, roomData?.creatorId, roomData?.teacherId, roomData?.instructorId])

  const [mainLayoutSubState, setMainLayoutSubState] = useState({
    visibleParticipantIds: null,
    spotlightParticipantId: null,
    isStripCollapsed: false,
  })
  const mainLayoutSubKeyRef = useRef("")
  const [pipLayoutSubState, setPipLayoutSubState] = useState(null)
  const pipLayoutSubKeyRef = useRef("")
  const reportLayoutSubscriptionState = useCallback((payload = {}) => {
    const safePayload = payload && typeof payload === "object" ? payload : {}
    const isPipSource = safePayload.source === "pip"
    if (isPipSource && safePayload.clear === true) {
      pipLayoutSubKeyRef.current = ""
      setPipLayoutSubState((prev) => (prev === null ? prev : null))
      return
    }

    const ids = Array.isArray(safePayload.visibleParticipantIds)
      ? safePayload.visibleParticipantIds.filter(
          (id) => typeof id === "string" && id.length > 0,
        )
      : null
    const normalizedSpotlight = safePayload.spotlightParticipantId ?? null
    const normalizedCollapsed = Boolean(safePayload.isStripCollapsed)
    const key = JSON.stringify([ids, normalizedSpotlight, normalizedCollapsed])
    const targetKeyRef = isPipSource ? pipLayoutSubKeyRef : mainLayoutSubKeyRef
    if (targetKeyRef.current === key) return
    targetKeyRef.current = key

    const nextState = {
      visibleParticipantIds: ids,
      spotlightParticipantId: normalizedSpotlight,
      isStripCollapsed: normalizedCollapsed,
    }
    if (isPipSource) {
      setPipLayoutSubState(nextState)
    } else {
      setMainLayoutSubState(nextState)
    }
  }, [])

  const activeLayoutSubState =
    isPiP && pipLayoutSubState ? pipLayoutSubState : mainLayoutSubState

  const raisedHandIds = useMemo(() => {
    if (!Array.isArray(allParticipants) || allParticipants.length === 0) {
      return []
    }
    const ids = []
    for (const p of allParticipants) {
      if (!p || typeof p.identity !== "string" || !p.identity) continue
      const meta = parseMetadata(p.metadata)
      if (meta?.handRaised === true) {
        ids.push(p.identity)
      }
    }
    return ids
  }, [allParticipants])

  // Ticket 17: per-session Data Saver (never persisted; resets OFF on new join).
  const activeSessionId = callInfo?.sessionId || localMetadata?.sessionId
  const [isDataSaver, setIsDataSaver] = useState(false)
  const toggleDataSaver = useCallback(() => {
    setIsDataSaver((prev) => !prev)
  }, [])
  useEffect(() => {
    setIsDataSaver(false)
  }, [activeSessionId])

  // Ticket 03: Low-Power Mode suggestion (once per session, sustained overload).
  const overloadTrackerRef = useRef(createLowPowerOverloadTracker())
  const lowPowerSuggestedSessionRef = useRef(null)
  const [lowPowerSuggestionVisible, setLowPowerSuggestionVisible] =
    useState(false)
  const isLowPowerRef = useRef(isLowPower)
  isLowPowerRef.current = Boolean(isLowPower)
  const activeSessionIdRef = useRef(activeSessionId)
  activeSessionIdRef.current = activeSessionId
  const lowPowerSuggestionEnabledRef = useRef(
    mediaFlags.lowPowerSuggestionEnabled !== false,
  )
  lowPowerSuggestionEnabledRef.current =
    mediaFlags.lowPowerSuggestionEnabled !== false

  useEffect(() => {
    overloadTrackerRef.current.reset()
    lowPowerSuggestedSessionRef.current = null
    setLowPowerSuggestionVisible(false)
  }, [activeSessionId])

  useEffect(() => {
    if (isLowPower || mediaFlags.lowPowerSuggestionEnabled === false) {
      setLowPowerSuggestionVisible(false)
      overloadTrackerRef.current.reset()
    }
  }, [isLowPower, mediaFlags.lowPowerSuggestionEnabled])

  const handleTelemetrySample = useCallback((sample) => {
    if (isLowPowerRef.current || !lowPowerSuggestionEnabledRef.current) return
    if (lowPowerSuggestedSessionRef.current === activeSessionIdRef.current) {
      return
    }
    const { triggered } = overloadTrackerRef.current.record(sample)
    if (triggered) {
      lowPowerSuggestedSessionRef.current = activeSessionIdRef.current
      setLowPowerSuggestionVisible(true)
    }
  }, [])

  // Ticket 02: cap remote video subscriptions for standard (foreign) profiles
  const subscriptionPolicyState = useSubscriptionPolicy({
    room: lkRoom,
    egressProfile: callInfo?.egressProfile,
    highQuality: roomHighQuality,
    pinnedParticipantId,
    primaryParticipantId:
      screenShareState.presenterId ?? hostParticipantIdentity ?? null,
    visibleParticipantIds: activeLayoutSubState.visibleParticipantIds,
    spotlightParticipantId: activeLayoutSubState.spotlightParticipantId,
    isStripCollapsed: activeLayoutSubState.isStripCollapsed,
    hostParticipantId: hostParticipantIdentity,
    presenterParticipantId: screenShareState.presenterId ?? null,
    raisedHandIds,
    isDataSaver,
    isLowPower: Boolean(isLowPower),
    isInAppPiP: Boolean(isPiP),
    isNativePiP: Boolean(isPiP && !pipFallbackMode),
    enforceRoomSizeGuard: true,
  })

  const uplinkMetricsRef = useRef(EMPTY_UPLINK_STATS)
  const uplinkRttRef = useRef(null)
  const pushUplinkStats = useCallback(
    (rttMs) => {
      onSyncUplinkStats?.({
        ...uplinkMetricsRef.current,
        segP95Ms: effectsTimingRef.current?.segP95Ms ?? null,
        beautyAvgMs: effectsTimingRef.current?.beautyAvgMs ?? null,
        rttMs: rttMs ?? null,
      })
    },
    [onSyncUplinkStats],
  )
  const handleRttChange = useCallback(
    (nextRttMs) => {
      uplinkRttRef.current = nextRttMs ?? null
      pushUplinkStats(nextRttMs ?? null)
    },
    [pushUplinkStats],
  )

  // Ticket 15: zero-render client telemetry. All telemetry state stays in
  // refs; nothing is written to React state or the context value.
  const telemetryConfig = callInfo?.telemetryConfig ?? null
  const joinMetricsRef = useRef({
    joinStartedAt: null,
    joinMs: null,
    firstRemoteVideoMs: null,
    autoRejoinCount: 0,
  })
  useEffect(() => {
    if (!lkRoom) return
    joinMetricsRef.current = {
      joinStartedAt: Date.now(),
      joinMs: null,
      firstRemoteVideoMs: null,
      autoRejoinCount: 0,
    }
  }, [lkRoom])
  useEffect(() => {
    if (!lkRoom || !isConnected) return
    const metrics = joinMetricsRef.current
    if (metrics.joinMs == null && metrics.joinStartedAt != null) {
      metrics.joinMs = Math.max(0, Math.round(Date.now() - metrics.joinStartedAt))
    }
  }, [lkRoom, isConnected])
  const hasBeauty =
    !isLowPower &&
    Object.values(beautyOptions).some(
      (value) => typeof value === "number" && value > 0,
    )
  const hasVirtualBg = Boolean(videoCallState?.hasVirtualBg)
  const watchTogetherActiveRef = useRef(false)
  const callTelemetry = useCallTelemetry({
    room: lkRoom,
    sessionId: callInfo?.sessionId || localMetadata?.sessionId,
    authToken: token,
    telemetryConfig,
    participantCount,
    uplinkMetricsRef,
    effectsTimingRef,
    hasBeauty,
    hasVirtualBg,
    subscriberPausedCountRef: subscriptionPolicyState.subscriberPausedCountRef,
    joinMetricsRef,
    isNativePiP: Boolean(isPiP && !pipFallbackMode),
    isScreenSharing: isLocalScreenSharing,
    isDataSaver,
    isLowPower: Boolean(isLowPower),
    onTelemetrySample: handleTelemetrySample,
    watchTogetherActiveRef,
  })
  const handleAutoRejoinTelemetry = useCallback(() => {
    joinMetricsRef.current.autoRejoinCount += 1
  }, [])
  const handleBeforeLeaveTelemetry = useCallback(() => {
    callTelemetry.flushNow({ keepalive: true, cleanLeave: true })
  }, [callTelemetry])

  const uplinkGuard = useUplinkGuard({
    room: lkRoom,
    isScreenSharing: isLocalScreenSharing,
    isCameraEnabled: videoCallState.cameraOn,
    hasVideoEffects: videoCallState.hasVideoEffects,
    screenShareVideoMode,
    disableVideoEffects: videoCallState.disableAllEffects,
    isLargeRoom,
    // Live timing metrics are read via ref on every poll without re-rendering.
    segP95MsRef: effectsTimingRef,
    adaptiveEffectsCaps: mediaFlags.adaptiveEffectsCaps,
    syncRttToState: false,
    onRttChange: handleRttChange,
    onStatsSample: callTelemetry.ingestUplinkSample,
  })

  const legacyUplinkGuard = useMemo(() => {
    const proxied = { ...uplinkGuard }
    Object.defineProperty(proxied, "rttMs", {
      enumerable: true,
      configurable: true,
      get() {
        return uplinkGuard.rttMsRef
          ? uplinkGuard.rttMsRef.current
          : uplinkGuard.rttMs
      },
    })
    return proxied
  }, [uplinkGuard])

  useBroadcastLocalNetworkQuality(lkRoom)

  useEffect(() => {
    setProcessorConstraints((prev) => {
      const next = {
        targetMaxDimension: uplinkGuard.targetEffectMaxDim,
        cpuConstrained: uplinkGuard.cpuConstrained,
        egressProfile: callInfo?.egressProfile ?? null,
        isScreenSharing: isLocalScreenSharing,
        adaptiveEffectsCaps: mediaFlags.adaptiveEffectsCaps,
        onTimingUpdate: handleEffectsTimingUpdate,
      }
      return prev.targetMaxDimension === next.targetMaxDimension &&
        prev.cpuConstrained === next.cpuConstrained &&
        prev.egressProfile === next.egressProfile &&
        prev.isScreenSharing === next.isScreenSharing &&
        prev.adaptiveEffectsCaps === next.adaptiveEffectsCaps &&
        prev.onTimingUpdate === next.onTimingUpdate
        ? prev
        : next
    })
  }, [
    uplinkGuard.targetEffectMaxDim,
    uplinkGuard.cpuConstrained,
    isLocalScreenSharing,
    callInfo?.egressProfile,
    mediaFlags.adaptiveEffectsCaps,
    handleEffectsTimingUpdate,
  ])

  const callPolicy = React.useMemo(
    () =>
      resolveCallPolicy(callInfo?.egressProfile, roomHighQuality, {
        isScreenSharing: isLocalScreenSharing,
        isMobile: isMobileDevice,
        screenShareVideoMode,
        participantCount,
        isPresenter,
        mediaFlags,
        isLowPower: Boolean(isLowPower),
      }),
    [
      callInfo?.egressProfile,
      roomHighQuality,
      isLocalScreenSharing,
      isMobileDevice,
      screenShareVideoMode,
      participantCount,
      isPresenter,
      mediaFlags,
      isLowPower,
    ],
  )

  useEffect(() => {
    const downlinkConstrained = Boolean(
      subscriptionPolicyState.isDownlinkConstrained,
    )
    uplinkMetricsRef.current = {
      tier: uplinkGuard.tier ?? 0,
      uplinkStatus: uplinkGuard.uplinkStatus || "good",
      downlinkStatus:
        uplinkGuard.downlinkStatus || (downlinkConstrained ? "poor" : "good"),
      cpuConstrained: Boolean(uplinkGuard.cpuConstrained),
      cameraAutoPaused: Boolean(uplinkGuard.cameraAutoPaused),
      uplinkNotice: Boolean(uplinkGuard.uplinkNotice),
      cpuNotice: Boolean(uplinkGuard.cpuNotice),
      dismissCpuNotice: uplinkGuard.dismissCpuNotice,
      reEnableCamera: uplinkGuard.reEnableCamera,
      segP95Ms: effectsTimingRef.current?.segP95Ms ?? null,
      beautyAvgMs: effectsTimingRef.current?.beautyAvgMs ?? null,
      iosEffectsAutoPaused: uplinkGuard.iosEffectsAutoPaused,
      dismissIosEffectsNotice: uplinkGuard.dismissIosEffectsNotice,
      isDownlinkConstrained: downlinkConstrained,
      tabHiddenPaused: Boolean(subscriptionPolicyState.tabHiddenPaused),
    }
    pushUplinkStats(uplinkRttRef.current)
  }, [
    uplinkGuard.tier,
    uplinkGuard.uplinkStatus,
    uplinkGuard.downlinkStatus,
    uplinkGuard.cpuConstrained,
    uplinkGuard.cameraAutoPaused,
    uplinkGuard.uplinkNotice,
    uplinkGuard.cpuNotice,
    uplinkGuard.dismissCpuNotice,
    uplinkGuard.reEnableCamera,
    uplinkGuard.iosEffectsAutoPaused,
    uplinkGuard.dismissIosEffectsNotice,
    subscriptionPolicyState.isDownlinkConstrained,
    subscriptionPolicyState.tabHiddenPaused,
    pushUplinkStats,
  ])

  const activitySnapshotRef = useRef(EMPTY_CALL_ACTIVITY)
  const connectionQualityMapRef = useRef({})

  useEffect(() => {
    if (!lkRoom) return undefined

    const readActiveSpeakerIds = () => {
      const speakers = lkRoom.activeSpeakers
      if (!Array.isArray(speakers)) return []
      const ids = []
      speakers.forEach((speaker) => {
        if (speaker?.identity != null) ids.push(String(speaker.identity))
      })
      return ids
    }

    const pushActivity = (patch) => {
      const previous = activitySnapshotRef.current
      const next = {
        activeSpeakerIds:
          patch.activeSpeakerIds ?? previous.activeSpeakerIds,
        connectionQualityByIdentity:
          patch.connectionQualityByIdentity ??
          previous.connectionQualityByIdentity,
      }
      if (areCallActivityEqual(previous, next)) return
      activitySnapshotRef.current = next
      onSyncActivity?.(next)
    }

    const handleActiveSpeakersChanged = (speakers) => {
      const activeSpeakerIds = Array.isArray(speakers)
        ? speakers
            .filter((speaker) => speaker?.identity != null)
            .map((speaker) => String(speaker.identity))
        : []
      pushActivity({ activeSpeakerIds })
    }

    const handleConnectionQualityChanged = (quality, participant) => {
      if (participant?.identity == null) return
      const identity = String(participant.identity)
      const previousMap = connectionQualityMapRef.current
      const nextQuality = quality ?? null
      if (nextQuality == null) {
        if (!(identity in previousMap)) return
        const nextMap = { ...previousMap }
        delete nextMap[identity]
        connectionQualityMapRef.current = nextMap
        pushActivity({ connectionQualityByIdentity: nextMap })
        return
      }
      if (Object.is(previousMap[identity], nextQuality)) return
      const nextMap = { ...previousMap, [identity]: nextQuality }
      connectionQualityMapRef.current = nextMap
      pushActivity({ connectionQualityByIdentity: nextMap })
    }

    const initialQualityMap = {}
    const recordQuality = (participant) => {
      if (participant?.identity == null) return
      if (participant.connectionQuality == null) return
      initialQualityMap[String(participant.identity)] =
        participant.connectionQuality
    }
    lkRoom.remoteParticipants?.forEach?.((participant) => recordQuality(participant))
    recordQuality(lkRoom.localParticipant)
    connectionQualityMapRef.current = initialQualityMap

    const initialSnapshot = {
      activeSpeakerIds: readActiveSpeakerIds(),
      connectionQualityByIdentity: initialQualityMap,
    }
    activitySnapshotRef.current = initialSnapshot
    onSyncActivity?.(initialSnapshot)

    const handleParticipantDisconnected = (participant) => {
      if (participant?.identity == null) return
      const identity = String(participant.identity)
      const previousMap = connectionQualityMapRef.current
      if (!(identity in previousMap)) return
      const nextMap = { ...previousMap }
      delete nextMap[identity]
      connectionQualityMapRef.current = nextMap
      pushActivity({ connectionQualityByIdentity: nextMap })
    }

    lkRoom.on?.(RoomEvent.ActiveSpeakersChanged, handleActiveSpeakersChanged)
    lkRoom.on?.(
      RoomEvent.ConnectionQualityChanged,
      handleConnectionQualityChanged,
    )
    lkRoom.on?.(
      RoomEvent.ParticipantDisconnected,
      handleParticipantDisconnected,
    )

    return () => {
      lkRoom.off?.(RoomEvent.ActiveSpeakersChanged, handleActiveSpeakersChanged)
      lkRoom.off?.(
        RoomEvent.ConnectionQualityChanged,
        handleConnectionQualityChanged,
      )
      lkRoom.off?.(
        RoomEvent.ParticipantDisconnected,
        handleParticipantDisconnected,
      )
    }
  }, [lkRoom, onSyncActivity])

  // Apply live high-quality, co-publish camera cap, and screen-share budget
  // updates directly onto lkRoom.options AND active RTCRtpSenders.
  useEffect(() => {
    if (!lkRoom || !localParticipant) return

    const { videoCaptureDefaults, publishDefaults } = buildRoomOptions(
      callPolicy,
      {
        isMobile: isMobileDevice,
        isScreenSharing: isLocalScreenSharing,
        screenShareVideoMode,
        participantCount,
      },
    )

    if (lkRoom.options) {
      lkRoom.options.videoCaptureDefaults = {
        ...(lkRoom.options.videoCaptureDefaults || {}),
        resolution: videoCaptureDefaults.resolution,
      }
      lkRoom.options.publishDefaults = {
        ...(lkRoom.options.publishDefaults || {}),
        ...publishDefaults,
      }
      if (!publishDefaults.videoSimulcastLayers) {
        delete lkRoom.options.publishDefaults.videoSimulcastLayers
      }
    }

    // Never overwrite Uplink Guard's active congestion caps while tier >= 1.
    if (uplinkGuard.tier >= 1) {
      return
    }

    applyLiveSenderEncodings(lkRoom, {
      cameraEncoding: callPolicy.publish.videoEncoding,
      screenShareEncoding: callPolicy.publish.screenShareEncoding,
    }).catch(() => {})

    const ssTrack = localParticipant.getTrackPublication?.(
      Track.Source.ScreenShare,
    )?.videoTrack?.mediaStreamTrack
    if (ssTrack && "contentHint" in ssTrack) {
      try {
        ssTrack.contentHint = screenShareVideoMode ? "motion" : "detail"
      } catch {
        /* ignore readonly contentHint */
      }
    }
  }, [
    lkRoom,
    localParticipant,
    callPolicy,
    isMobileDevice,
    isLocalScreenSharing,
    screenShareVideoMode,
    participantCount,
    uplinkGuard.tier,
  ])

  // Resize the local camera only on an actual capture-preset transition
  // (e.g. h720 <-> h360). Never keyed on callPolicy identity, screen-share
  // mode or uplink tier, and never retried for an already-attempted preset on
  // the same physical track.
  const cameraPreset = callPolicy.publish.cameraPreset
  const lastCameraPresetRef = useRef(cameraPreset)
  const attemptedPresetsByTrackRef = useRef(new Map())
  useEffect(() => {
    const previousPreset = lastCameraPresetRef.current
    lastCameraPresetRef.current = cameraPreset
    if (!lkRoom || !localParticipant) return
    if (previousPreset === cameraPreset) return

    const publication = localParticipant.getTrackPublication?.(
      Track.Source.Camera,
    )
    const localVideoTrack = publication?.videoTrack
    const mediaStreamTrack = localVideoTrack?.mediaStreamTrack
    if (!localVideoTrack || !mediaStreamTrack) return

    const trackKey =
      mediaStreamTrack.id || localVideoTrack.sid || "camera"
    let attempted = attemptedPresetsByTrackRef.current.get(trackKey)
    if (!attempted) {
      attempted = new Set()
      attemptedPresetsByTrackRef.current.set(trackKey, attempted)
    }
    if (attempted.has(cameraPreset)) return

    const targetResolution =
      VideoPresets[cameraPreset]?.resolution ?? VideoPresets.h720.resolution

    const resizeCamera = async () => {
      if (typeof mediaStreamTrack.applyConstraints === "function") {
        try {
          await mediaStreamTrack.applyConstraints({
            width: { ideal: targetResolution.width },
            height: { ideal: targetResolution.height },
          })
          // A successful switch re-enables switching back to the old preset.
          attemptedPresetsByTrackRef.current.delete(trackKey)
          return
        } catch {
          /* fall through to restartTrack */
        }
      }
      attempted.add(cameraPreset)
      if (typeof localVideoTrack.restartTrack !== "function") return
      const settings =
        typeof mediaStreamTrack.getSettings === "function"
          ? mediaStreamTrack.getSettings()
          : {}
      const restartOpts = {
        resolution: targetResolution,
        ...(settings?.deviceId ? { deviceId: settings.deviceId } : {}),
        ...(settings?.facingMode ? { facingMode: settings.facingMode } : {}),
      }
      try {
        await localVideoTrack.restartTrack(restartOpts)
        // Only a real track swap resets the per-track attempt guard; a capped
        // device that keeps the same track stays protected from retry loops.
        const nextMediaStreamTrack = localVideoTrack.mediaStreamTrack
        if (
          nextMediaStreamTrack &&
          nextMediaStreamTrack !== mediaStreamTrack &&
          nextMediaStreamTrack.id !== trackKey
        ) {
          attemptedPresetsByTrackRef.current.delete(trackKey)
        }
      } catch {
        /* capped or non-16:9 webcam — attempted set prevents retries */
      }
    }

    resizeCamera()
  }, [lkRoom, localParticipant, cameraPreset])
  const watchTogether = useWatchTogether({
    sessionId,
    isHost: isHostUser,
    t,
    lkRoom,
  })
  watchTogetherActiveRef.current = Boolean(watchTogether?.isMediaActive)
  const stopActiveScreenShareForPresentation = useCallback(async () => {
    if (screenShareState.isLocalScreenShare) {
      return screenShareState.toggleScreenShare?.()
    }
    const remotePresenter = screenShareState.screenShareTrackRef?.participant
    if (!screenShareState.screenShareOn || !remotePresenter) return false

    const canStopRemoteShare =
      isHostUser ||
      hasCoHostPermission(
        liveCoHost,
        user?.accountId,
        CO_HOST_PERMISSIONS.STOP_MEMBER_SHARE,
      )
    if (!canStopRemoteShare) return false

    const remoteMeta = remotePresenter.metadata
      ? parseMetadata(remotePresenter.metadata)
      : {}
    const targetAccountId = Number(
      remoteMeta.accountId || remotePresenter.identity,
    )
    if (
      apiRoomId &&
      Number.isInteger(targetAccountId) &&
      targetAccountId > 0 &&
      roomsApi.endpoints?.muteParticipant?.initiate
    ) {
      try {
        await dispatch(
          roomsApi.endpoints.muteParticipant.initiate({
            id: apiRoomId,
            targetAccountId,
            trackKind: "screen",
            muted: true,
          }),
        ).unwrap()
      } catch {
        /* best-effort remote screen-share stop; do not block presentation start */
        return false
      }
    }

    if (lkRoom?.localParticipant) {
      try {
        const payload = new TextEncoder().encode(
          JSON.stringify({
            action: "MUTE_PARTICIPANT",
            targetId: String(
              remoteMeta.accountId || remotePresenter.identity || "",
            ),
            targetIdentity: String(remotePresenter.identity || ""),
            trackKind: "screen",
            muted: true,
            senderId: String(user?.accountId ?? ""),
            senderIdentity: String(lkRoom.localParticipant.identity ?? ""),
          }),
        )
        lkRoom.localParticipant.publishData(payload, {
          topic: "moderation",
          reliable: true,
        })
      } catch {
        /* best-effort moderation DataPacket */
      }
    }
    return true
  }, [
    apiRoomId,
    dispatch,
    isHostUser,
    liveCoHost,
    lkRoom,
    screenShareState,
    user?.accountId,
  ])

  const presentation = usePresentation({
    sessionId,
    roomData,
    lkRoom,
    user,
    token,
    isHost: isHostUser,
    coHost: liveCoHost,
    allowStudentShare,
    isLowPower: Boolean(isLowPower),
    isDataSaver,
    hasActiveScreenShare: Boolean(screenShareState.screenShareOn),
    onStopScreenShare: stopActiveScreenShareForPresentation,
    hasActiveWatchTogether: Boolean(watchTogether.isMediaActive),
    onStopWatchTogether: () => watchTogether.stopMedia?.(),
    t,
  })
  presentationRef.current = presentation
  const recordingState = useRecording(lkRoom, {
    isRecording,
    setIsRecording,
    egressId,
    setEgressId,
    startedByAccountId,
    setStartedByAccountId,
    setRecordingStartTime,
    setRecordingClockOffsetMs,
    sessionId,
    roomId: currentRoomId,
    room: roomData,
    isHost: isRoomHost(roomData, user?.accountId),
    accountId: user?.accountId,
    coHost: liveCoHost,
    allowMemberRecording,
  })

  const isRecordingStarter = Boolean(
    isRecording &&
      startedByAccountId != null &&
      ((user?.accountId != null &&
        String(startedByAccountId) === String(user.accountId)) ||
        (localParticipant?.identity != null &&
          String(startedByAccountId) === String(localParticipant.identity))),
  )

  const recordingStatus = useRecordingStatus(
    isRecording,
    recordingState.confirmStopRecording,
    sessionId,
    {
      isRecordingStarter,
      recordingStartTime,
      serverClockOffsetMs: recordingClockOffsetMs,
      isClassRoom: recordingState.isClassRoom,
      isHost: isHostUser,
      canSharedRecord: recordingState.canSharedRecord,
    },
  )

  const subtitleControls = useSubtitleControls({
    sessionId,
    room: roomData,
    setShowRoomSubtitles,
    setSubtitleSelectedLanguage,
  })

  const isCoHostUser = checkIsCoHostUser(liveCoHost, user?.accountId)
  const isCoHostWithAiSummary = hasCoHostPermission(
    liveCoHost,
    user?.accountId,
    CO_HOST_PERMISSIONS.AI_SUMMARY,
  )
  // Room-level check: the co-host account holds AI_SUMMARY regardless of
  // which browser (host/member) is currently viewing the room.
  const coHostHasAiSummary = hasCoHostPermission(
    liveCoHost,
    liveCoHost?.coHostAccountId,
    CO_HOST_PERMISSIONS.AI_SUMMARY,
  )

  const isBreakoutSession = Boolean(
    isBreakoutActive ||
      callInfo?.isBreakout ||
      callInfo?.parentSessionId ||
      roomData?.parentSessionId ||
      (parentSessionId &&
        callInfo?.sessionId &&
        String(parentSessionId) !== String(callInfo.sessionId)),
  )
  const isExternalAgentSupported =
    isCustomRoom(roomData?.roomType) && !isBreakoutSession && !isAISession
  const canManageExternalAgent =
    isExternalAgentSupported && (isHostUser || isCoHostWithAiSummary)
  const externalAgentSharerIdentities = useMemo(() => {
    const ids = []
    if (roomData?.creatorId != null) ids.push(String(roomData.creatorId))
    if (coHostHasAiSummary && liveCoHost?.coHostAccountId != null) {
      ids.push(String(liveCoHost.coHostAccountId))
    }
    return ids
  }, [
    roomData?.creatorId,
    coHostHasAiSummary,
    liveCoHost?.coHostAccountId,
  ])

  const externalAiAgents = useExternalAiAgents({
    sessionId,
    lkRoom,
    allParticipants,
    isHost: isHostUser,
    isCoHost: isCoHostUser,
    isAISession,
    isExternalAgentSupported,
    canManageExternalAgent,
    isCoHostWithAiSummary,
    user,
    t,
  })

  // Keep the AI-message external-agent verification context in sync even
  // though useChatManager (outside this slice) only forwards `participants`.
  useEffect(() => {
    setExternalAgentAuthContext({
      connectedExternalAgents: externalAiAgents.connectedExternalAgents,
      hostAccountId: roomData?.creatorId ?? null,
      coHostAccountId: coHostHasAiSummary
        ? liveCoHost?.coHostAccountId ?? null
        : null,
    })
    return () => clearExternalAgentAuthContext()
  }, [
    externalAiAgents.connectedExternalAgents,
    roomData?.creatorId,
    coHostHasAiSummary,
    liveCoHost?.coHostAccountId,
  ])

  // Audio is handled by <RoomAudioRenderer /> in the JSX below.

  // ── Participants ──
  const { participants, isHandRaised } = useParticipantList(
    allParticipants,
    localParticipant,
  )

  // ── Join/Leave Audio (personal preference, off by default) ──
  useParticipantAudioEffect(participants, joinLeaveSound)

  // ── Auto-apply saved participant volume levels ──
  useSavedParticipantVolumes(allParticipants, user?.accountId)

  const currentUserId = user?.accountId

  // ── Chat Manager ──
  const {
    chatSend,
    chatMessages,
    combinedAiMessages,
    addOptimisticAiMessage,
    updateAiInteraction,
    isCurrentUserPrompting,
    startNewThread,
    continueThread,
    appendAssistantTurn,
    getConversationThread,
    triggerStarterGreeting,
    loadMoreMeetingSuggestions,
    chatPublicAi,
    chatPrivateAi,
    unreadRoomChat,
    setUnreadRoomChat,
    unreadAiChat,
    setUnreadAiChat,
  } = useChatManager({
    lkRoom,
    receiveSystemMsgs,
    currentUserId,
    participants,
    panelState,
  })

  const shareAutoPipDismissedRef = useRef(false)
  const dismissShareAutoPiP = useCallback(() => {
    shareAutoPipDismissedRef.current = true
  }, [])
  const clearShareAutoPiP = useCallback(() => {
    shareAutoPipDismissedRef.current = false
  }, [])

  // ── Action handlers ──
  const actions = useCallActions({
    t,
    language,
    isPiP,
    callInfo,
    toggleAudioFn: videoCallState.toggleAudio,
    toggleVideoFn: videoCallState.toggleVideo,
    leaveMeetingFn: videoCallState.leaveMeeting,
    screenShareState,
    chatSend,
    setActiveSidePanel: panelState.setActiveSidePanel,
    autoPiP,
    pipTrigger,
    onDismissShareAutoPiP: dismissShareAutoPiP,
    onClearShareAutoPiP: clearShareAutoPiP,
  })

  useDesktopWindowPiP({
    isInCall,
    isCallReady: Boolean(lkRoom) && isConnected,
    isPiP,
    autoPiP: Boolean(autoPiP && !presentation.isPresentationActive),
    enterPiP: actions.enterPiP,
    exitPiP: actions.exitPiP,
  })

  const { enterPiP, exitPiP } = actions
  const handleToggleScreenShare = useCallback(async () => {
    if (
      presentationRef.current?.isPresentationActive &&
      !screenShareState.screenShareOn
    ) {
      if (!presentationRef.current?.canControlPresentation) {
        toast.error(
          t?.rooms?.videoCall?.presentation?.errors?.conflict ||
            "Another presentation is currently active.",
        )
        return false
      }
      const closed = await presentationRef.current?.closePresentation?.()
      if (!closed) return false
    }
    return actions.handleToggleScreenShare?.()
  }, [actions, screenShareState.screenShareOn, t])
  const isPiPRef = useRef(isPiP)
  isPiPRef.current = isPiP
  const isLocalScreenShareRef = useRef(screenShareState.isLocalScreenShare)
  isLocalScreenShareRef.current = screenShareState.isLocalScreenShare

  // Sync MediaSession metadata & hardware state cleanly without dummy tracks
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return undefined
    }

    const ms = navigator.mediaSession
    try {
      ms.playbackState = isConnected ? "playing" : "none"
    } catch {
      /* ignore */
    }

    if (isConnected && typeof MediaMetadata === "function") {
      try {
        ms.metadata = new MediaMetadata({
          title: roomData?.name || callInfo?.session?.name || "CatSpeak Meeting",
          artist: "CatSpeak",
        })
      } catch {
        /* ignore */
      }
    }

    try {
      ms.setMicrophoneActive?.(Boolean(videoCallState.micOn))
    } catch {
      /* ignore */
    }
    try {
      ms.setCameraActive?.(Boolean(videoCallState.cameraOn))
    } catch {
      /* ignore */
    }

    return () => {
      try {
        ms.playbackState = "none"
      } catch {
        /* ignore */
      }
    }
  }, [
    isConnected,
    roomData?.name,
    callInfo?.session?.name,
    videoCallState.micOn,
    videoCallState.cameraOn,
  ])

  // Browser-compliant tab-switch Automatic Picture-in-Picture
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return undefined
    }

    const ms = navigator.mediaSession
    if (!isConnected || !autoPiP || isCatspeakDesktop()) {
      try {
        ms.setActionHandler("enterpictureinpicture", null)
      } catch {
        /* ignore unsupported action handler */
      }
      return undefined
    }

    try {
      ms.setActionHandler("enterpictureinpicture", () => {
        if (isPiPRef.current) return
        if (presentationRef.current?.isPresentationActive) return
        if (isLocalScreenShareRef.current && shareAutoPipDismissedRef.current) {
          return
        }
        enterPiP(undefined, { silent: true, trigger: "auto-tab" })
      })
    } catch {
      /* ignore unsupported action handler */
    }

    return () => {
      try {
        ms.setActionHandler("enterpictureinpicture", null)
      } catch {
        /* ignore unsupported action handler */
      }
    }
  }, [isConnected, autoPiP, enterPiP])

  // Auto-close tab-switch PiP when returning to the visible meeting tab
  useEffect(() => {
    if (typeof document === "undefined") return undefined
    const handleVisibilityChange = () => {
      if (
        document.visibilityState === "visible" &&
        isPiP &&
        pipTrigger === "auto-tab" &&
        !pipFallbackMode
      ) {
        exitPiP()
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange)
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange)
    }
  }, [isPiP, pipTrigger, pipFallbackMode, exitPiP])

  const [showLeaveModal, setShowLeaveModal] = useState(false)
  const [showWatchTogether, setShowWatchTogether] = useState(false)
  const promptLeaveCall = () => {
    if (isPiP) {
      actions.returnToCall()
    }
    setShowLeaveModal(true)
  }

  const cancelLeaveCall = () => {
    setShowLeaveModal(false)
  }

  // ── Moderation Listener (Real-Time Kick & Mute) ──
  useEffect(() => {
    if (!lkRoom) return

    const handleModerationData = (payload, participant, kind, topic) => {
      if (topic !== "moderation") return

      try {
        const decoded = new TextDecoder().decode(payload)
        const data = JSON.parse(decoded)
        if (
          !isAuthorizedModerationSender({
            participant,
            data,
            roomData,
            liveCoHost,
          })
        ) {
          console.warn("[Moderation] Ignored unauthorized moderation packet", {
            action: data?.action,
            senderIdentity: participant?.identity,
          })
          return
        }

        const currentAccId =
          user?.accountId != null ? String(user.accountId) : null
        const localIdent =
          localParticipant?.identity != null
            ? String(localParticipant.identity)
            : null

        const isTarget =
          (data.targetId != null && String(data.targetId) === currentAccId) ||
          (data.targetIdentity != null &&
            String(data.targetIdentity) === localIdent)

        const pl = t.rooms?.videoCall?.participantList || {}
        const isHost = isRoomHost(roomData, user?.accountId)

        // Ticket 02: mute-all từ host hoặc co-host có mute_all.
        // Không tự mute (khong tu khoa) + host không bị co-host mute.
        if (data.action === "MUTE_ALL") {
          const senderIsMe =
            (data.senderId != null && String(data.senderId) === currentAccId) ||
            (data.senderIdentity != null &&
              String(data.senderIdentity) === localIdent)
          if (!senderIsMe && !isHost && localParticipant) {
            localParticipant.setMicrophoneEnabled(false)
            toast[moderationNoticeSeverity(data.action)](
              pl.hostMutedAll ||
                "Host đã tắt tiếng tất cả mọi người trong phòng.",
            )
          }
          return
        }

        // Room-scope "tắt camera toàn bộ" (camera_off_all).
        if (data.action === "CAMERA_OFF_ALL") {
          const senderIsMe =
            (data.senderId != null && String(data.senderId) === currentAccId) ||
            (data.senderIdentity != null &&
              String(data.senderIdentity) === localIdent)
          if (!senderIsMe && !isHost && localParticipant) {
            localParticipant.setCameraEnabled(false)
            toast[moderationNoticeSeverity(data.action)](
              pl.hostCameraOffAll ||
                "Host đã tắt camera tất cả mọi người trong phòng.",
            )
          }
          return
        }

        if (data.action === "SELF_UNMUTE_POLICY") {
          // Legacy moderation DataPacket — same shared toast id and cache patch
          // as the SignalR RoomSettingsChanged handler so it never double-toasts.
          handleSelfUnmutePolicyChange(data.allow !== false)
          return
        }

        // Ticket 02: self-camera gate changed — state arrives via the server
        // RoomSettingsChanged push; this data-channel event is just a toast.
        if (data.action === "SELF_CAMERA_POLICY") {
          toast.info(
            data.allow
              ? pl.selfCameraOn || "Host đã cho phép học viên tự bật camera."
              : pl.selfCameraOff || "Host đã tắt quyền học viên tự bật camera.",
          )
          return
        }

        // Ticket 02: student share gate changed — patch the room-state cache
        // (single store). Students with an active share keep it; new starts
        // are gated.
        if (data.action === "STUDENT_SHARE_POLICY") {
          dispatch(
            roomsApi.util.updateQueryData(
              "getRoomState",
              apiRoomId,
              (draft) => {
                if (!draft?.settings) return
                draft.settings = {
                  ...draft.settings,
                  allowStudentShare: data.allow !== false,
                }
              },
            ),
          )
          toast.info(
            data.allow
              ? pl.studentShareOn ||
                  "Host đã cho phép học viên chia sẻ màn hình."
              : pl.studentShareOff ||
                  "Host đã tắt quyền học viên chia sẻ màn hình.",
          )
          return
        }

        // Ticket 02: member recording gate changed — patch the room-state
        // cache (single store) + toast.
        if (data.action === "MEMBER_RECORDING_POLICY") {
          dispatch(
            roomsApi.util.updateQueryData(
              "getRoomState",
              apiRoomId,
              (draft) => {
                if (!draft?.settings) return
                draft.settings = {
                  ...draft.settings,
                  allowMemberRecording: data.allow !== false,
                }
              },
            ),
          )
          toast.info(
            data.allow !== false
              ? pl.hostAllowedRecording ||
                  "Host đã CHO PHÉP thành viên ghi hình cuộc họp."
              : pl.hostDisabledRecording ||
                  "Host đã TẮT quyền ghi hình cuộc họp đối với thành viên.",
          )
          return
        }

        // Ticket 04 (egress): high-quality room policy changed live — apply
        // immediately (publish 720p; the foreign tile cap still wins).
        if (data.action === "HIGH_QUALITY_POLICY") {
          const enabled = data.enabled === true
          setRoomHighQuality(enabled)
          // Ticket 03: high-quality now lives in the room-state cache.
          dispatch(
            roomsApi.util.updateQueryData(
              "getRoomState",
              apiRoomId,
              (draft) => {
                if (!draft?.settings) return
                draft.settings = { ...draft.settings, highQuality: enabled }
              },
            ),
          )
          toast.info(
            enabled
              ? pl.hostHighQualityOn ||
                  "Host đã bật chế độ chất lượng cao cho phòng."
              : pl.hostHighQualityOff ||
                  "Host đã tắt chế độ chất lượng cao cho phòng.",
          )
          return
        }

        // Ticket 04: room lock changed — patch the room-state cache + toast.
        if (data.action === "ROOM_LOCK_CHANGED") {
          const locked = data.locked === true
          dispatch(
            roomsApi.util.updateQueryData(
              "getRoomState",
              apiRoomId,
              (draft) => {
                if (!draft?.settings) return
                draft.settings = { ...draft.settings, roomLocked: locked }
              },
            ),
          )
          toast.info(
            locked
              ? pl.hostLockedRoom ||
                  "Host đã khóa phòng. Người mới không thể tham gia."
              : pl.hostUnlockedRoom || "Host đã mở khóa phòng.",
          )
          return
        }

        // Ticket 04: host/co-host ended the live for everyone —
        // drop the LiveKit room and land on the end screen (rejoin
        // creates a brand-new session; room/class state untouched).
        if (data.action === "ROOM_ENDED") {
          toast.error(pl.hostEndedSession || "Host đã kết thúc buổi live.", {
            id: "room-ended",
            duration: 5000,
          })
          try {
            lkRoom?.disconnect()
          } catch {
            /* ignore disconnect errors */
          }
          dispatch(leaveCall())
          const nav = getNavigate()
          const loc = getLocation()
          if (nav && loc && loc.pathname.includes("/meet/")) {
            nav(loc.pathname, {
              replace: true,
              state: { callEnded: true, reason: "ended" },
            })
          }
          return
        }

        if (data.action === "LOWER_ALL_HANDS") {
          if (localParticipant) {
            safeSetLiveKitMetadata(localParticipant, {
              handRaised: false,
              handRaisedAt: 0,
            })
          }
          actions.setIsHandRaised?.(false)
          toast.info(
            pl.hostLoweredAllHands || "Host đã hạ tất cả các tay xuống.",
          )
          return
        }

        // Ticket 02: legacy local toggle — member recording now lives in the
        // room-state cache, so patch it there (no localStorage).
        if (data.action === "TOGGLE_MEMBER_RECORDING") {
          dispatch(
            roomsApi.util.updateQueryData(
              "getRoomState",
              apiRoomId,
              (draft) => {
                if (!draft?.settings) return
                draft.settings = {
                  ...draft.settings,
                  allowMemberRecording: data.allowed !== false,
                }
              },
            ),
          )
          toast.info(
            data.allowed
              ? pl.hostAllowedRecording ||
                  "Host đã CHO PHÉP thành viên ghi hình cuộc họp."
              : pl.hostDisabledRecording ||
                  "Host đã TẮT quyền ghi hình cuộc họp đối với thành viên.",
          )
          if (!isHost && !data.allowed && isRecording) {
            recordingState.handleToggleRecording?.()
          }
          return
        }

        if (data.action === "TOGGLE_MEMBER_PRIVATE_AI") {
          setRoomSetting(
            currentRoomId,
            ROOM_SETTING_KEYS.MEMBER_PRIVATE_AI,
            data.allowed,
          )
          window.dispatchEvent(
            new Event("catspeak_member_private_ai_allowed_changed"),
          )
          toast.info(
            data.allowed
              ? pl.hostAllowedPrivateAi ||
                  "Host đã CHO PHÉP thành viên sử dụng AI Chat riêng tư."
              : pl.hostDisabledPrivateAi ||
                  "Host đã TẮT quyền sử dụng AI Chat riêng tư đối với thành viên.",
          )
          return
        }

        if (!isTarget) return

        if (data.action === "KICK_PARTICIPANT") {
          toast.error(pl.kickedByHost || "Bạn đã bị Host mời ra khỏi phòng.", {
            id: "participant-kicked",
            duration: 5000,
          })
          actions.handleLeaveSession()
        } else if (data.action === "MUTE_PARTICIPANT") {
          // Ticket 02: host/co-host mute (muted=true) hoặc bật giùm (muted=false).
          // Bật giùm luôn được phép kể cả khi gate tự bật mic đang tắt.
          const shouldMute = data.muted !== false
          if (data.trackKind === "audio" && localParticipant) {
            localParticipant.setMicrophoneEnabled(!shouldMute)
            const msg = shouldMute
              ? pl.hostMutedMic || "Host đã tắt mic của bạn."
              : pl.hostUnmutedMic || "Host đã bật mic của bạn."
            toast[moderationNoticeSeverity(data.action)](msg)
          } else if (data.trackKind === "video" && localParticipant) {
            localParticipant.setCameraEnabled(!shouldMute)
            const msg = shouldMute
              ? pl.hostMutedCam || "Host đã tắt camera của bạn."
              : pl.hostUnmutedCam || "Host đã bật camera của bạn."
            toast[moderationNoticeSeverity(data.action)](msg)
          } else if (
            (data.trackKind === "screen" ||
              data.trackKind === "screen_share") &&
            localParticipant
          ) {
            if (shouldMute) {
              localParticipant.setScreenShareEnabled(false)
              toast[moderationNoticeSeverity(data.action)](
                pl.hostStoppedScreen ||
                  "Host đã dừng chia sẻ màn hình của bạn.",
              )
            }
          }
        }
      } catch (err) {
        console.error("[Moderation] Error parsing moderation payload:", err)
      }
    }

    // Ticket 01: the settings handshake is gone — policy now arrives via the
    // GET /rooms/{id}/state snapshot + SignalR RoomSettingsChanged.
    lkRoom.on(RoomEvent.DataReceived, handleModerationData)
    return () => {
      lkRoom.off(RoomEvent.DataReceived, handleModerationData)
    }
  }, [
    lkRoom,
    localParticipant,
    user?.accountId,
    roomData,
    liveCoHost,
    actions,
    currentRoomId,
    apiRoomId,
    dispatch,
    isRecording,
    recordingState,
    handleSelfUnmutePolicyChange,
    t.rooms?.videoCall?.participantList,
  ])

  // ── Room Lifecycle ──
  const handleCountdownChange = useCallback(
    (nextSeconds) => {
      onSyncSessionCountdown?.({
        closingRemainingSeconds: nextSeconds ?? null,
      })
    },
    [onSyncSessionCountdown],
  )
  const roomLifecycle = useRoomLifecycle({
    lkRoom,
    activeSessionId,
    language,
    t,
    signalRConnection,
    isSignalingConnected: isSignalRConnected,
    syncCountdownToState: false,
    onCountdownChange: handleCountdownChange,
    onAutoRejoin: handleAutoRejoinTelemetry,
    onBeforeLeave: handleBeforeLeaveTelemetry,
  })

  useLayoutEffect(() => {
    onSyncSessionCountdown?.({
      closingRemainingSeconds: readClosingRemainingSeconds(roomLifecycle),
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onSyncSessionCountdown, activeSessionId, lkRoom])

  // ── Student Floating Speaking Widget ──
  const [showStudentSpeakingWidget, setShowStudentSpeakingWidget] =
    useState(false)

  // ── Realtime Speaking Statistics ──
  const {
    statsMap: speakingStatsMap,
    participantsList: speakingParticipantsList,
    roomTotalDuration,
    roomTotalStudentDuration,
    roomTotalDurationMs,
    roomTotalStudentDurationMs,
    teacherDurationMs: speakingTeacherDurationMs,
    teacherDurationSeconds: speakingTeacherDurationSeconds,
    teacherSpeakingPercent: speakingTeacherSpeakingPercent,
    studentSpeakingPercent: speakingStudentSpeakingPercent,
    teacherStatus: speakingTeacherStatus,
    studentCount: speakingStudentCount,
    expectedSharePercent: speakingExpectedSharePercent,
    hasAnySpeechData: speakingHasAnySpeechData,
    lowSpeakingCount: speakingLowSpeakingCount,
    hasWarning: speakingHasWarning,
    lastUpdated: speakingStatsLastUpdated,
    isLoading: isSpeakingStatsLoading,
    isFetching: isSpeakingStatsFetching,
    isError: isSpeakingStatsError,
    refetchStats: refetchSpeakingStats,
  } = useSpeakingStats(lkRoom, activeSessionId, {
    // F15: the AI endpoint requires Teacher/Host/Admin; students would get 403.
    enabled:
      isSpeakingTimeBalanceSupported(roomData) &&
      canViewSpeakingTimeBalance(user, isHostUser) &&
      (panelState.showSpeakingTimeBalance || showStudentSpeakingWidget),
    pollingInterval: 60000,
    // Only the numeric cath-api room id is valid for the AI service; class
    // rooms also carry "class-{id}" in the URL, which must never be sent.
    roomId: apiRoomId,
  })

  // ── Context value ──
  const value = useMemo(
    () => ({
      // Call lifecycle
      isInCall,
      isPiP,
      pipTrigger,
      autoPiP,
      setAutoPiP,
      isLowPower: Boolean(isLowPower),
      setIsLowPower,
      toggleLowPower,
      getLatestTelemetryStats: callTelemetry.getLatestStats,
      dismissShareAutoPiP,
      enterPiP: actions.enterPiP,
      exitPiP: actions.exitPiP,
      returnToCall: actions.returnToCall,
      isPiPSupported: actions.isPiPSupported,
      showLeaveModal,
      promptLeaveCall,
      cancelLeaveCall,

      // Session
      id: currentRoomId,
      apiRoomId,
      sessionId: callInfo?.sessionId || localMetadata?.sessionId,
      get closingRemainingSeconds() {
        return readClosingRemainingSeconds(roomLifecycle)
      },
      navigate: getNavigate(),
      location: getLocation(),
      room: roomData,
      lkRoom,
      lkRoomName: lkRoom?.name,
      sessionError: null,

      // Speaking stats
      speakingStatsMap,
      speakingParticipantsList,
      roomTotalDuration,
      roomTotalStudentDuration,
      roomTotalDurationMs,
      roomTotalStudentDurationMs,
      speakingTeacherDurationMs,
      speakingTeacherDurationSeconds,
      speakingTeacherSpeakingPercent,
      speakingStudentSpeakingPercent,
      speakingTeacherStatus,
      speakingStudentCount,
      speakingExpectedSharePercent,
      speakingHasAnySpeechData,
      speakingLowSpeakingCount,
      speakingHasWarning,
      speakingStatsLastUpdated,
      isSpeakingStatsLoading,
      isSpeakingStatsFetching,
      isSpeakingStatsError,
      refetchSpeakingStats,

      // User
      user,
      currentUserId: user?.accountId,

      // Participants
      localParticipant,
      participants,
      isHandRaised,

      // Ticket 02: moderation restriction state
      restrictionByAccountId,
      isChatRestricted: localRestriction.isChatRestricted,
      isVoiceRestricted: localRestriction.isVoiceRestricted,

      // Media state
      micOn: videoCallState.micOn,
      cameraOn: videoCallState.cameraOn,
      isConnected,
      isTogglingMic: videoCallState.isTogglingMic,
      isTogglingCam: videoCallState.isTogglingCam,

      // Data saver & reconnect recovery
      isDataSaver,
      setIsDataSaver,
      toggleDataSaver,
      rejoinExhausted: Boolean(roomLifecycle?.rejoinExhausted),
      manualRejoin: roomLifecycle?.manualRejoin ?? NOOP_REJOIN,

      // Beauty & Resilience
      beautyOptions,
      setBeautyOptions,
      switchBeauty: videoCallState.switchBeauty,
      processorStatus: videoCallState.processorStatus,
      disableVideoEffects: videoCallState.disableAllEffects,
      uplinkGuard: legacyUplinkGuard,
      isDownlinkConstrained: subscriptionPolicyState.isDownlinkConstrained,
      tabHiddenPaused: subscriptionPolicyState.tabHiddenPaused,
      screenShareVideoMode,
      setScreenShareVideoMode,

      // UI panels
      ...panelState,
      showStudentSpeakingWidget,
      setShowStudentSpeakingWidget,
      showTroubleshoot: panelState.showTroubleshoot,
      setShowTroubleshoot: panelState.setShowTroubleshoot,
      unreadRoomChat,
      setUnreadRoomChat,
      unreadAiChat,
      setUnreadAiChat,
      showCC,
      setShowCC,
      isAISession,
      isHost: isRoomHost(roomData, user),

      // Room subtitles
      showRoomSubtitles,
      setShowRoomSubtitles,
      subtitleSelectedLanguage,
      setSubtitleSelectedLanguage,
      isSubtitleActive: showRoomSubtitles,
      isStartingSubtitles: subtitleControls.isStarting,
      isStoppingSubtitles: subtitleControls.isStopping,
      subtitleSupportedLangs: subtitleControls.subtitleSupportedLangs,
      startSubtitles: subtitleControls.startSubtitles,
      stopSubtitles: subtitleControls.stopSubtitles,
      changeSubtitleLanguage: subtitleControls.changeSubtitleLanguage,

      // BYO External AI Agents (LiveKit Bot Token)
      externalAgents: externalAiAgents.externalAgents,
      connectedExternalAgents: externalAiAgents.connectedExternalAgents,
      hasConnectedExternalAgent: externalAiAgents.hasConnectedExternalAgent,
      isExternalAgentSupported,
      canManageExternalAgent,
      externalAgentSharerIdentities,
      myExternalAgent: externalAiAgents.myExternalAgent,
      lastIssuedCredentials: externalAiAgents.lastIssuedCredentials,
      showExternalAgentModal: externalAiAgents.showExternalAgentModal,
      setShowExternalAgentModal: externalAiAgents.setShowExternalAgentModal,
      modalError: externalAiAgents.modalError,
      isRegisteringExternalAgent: externalAiAgents.isRegistering,
      isRefreshingExternalAgent: externalAiAgents.isRefreshing,
      isRemovingExternalAgent: externalAiAgents.isRemoving,
      canRemoveExternalAgent: externalAiAgents.canRemoveAgent,
      registerExternalAgent: externalAiAgents.registerAgent,
      refreshExternalAgentToken: externalAiAgents.refreshAgentToken,
      removeExternalAgent: externalAiAgents.removeAgent,

      // Chat
      messages: chatMessages,
      aiMessages: combinedAiMessages,
      addOptimisticAiMessage,
      chatPublicAi,
      chatPrivateAi,
      receiveSystemMsgs,
      setReceiveSystemMsgs,
      speakingAssistantEnabled,
      setSpeakingAssistantEnabled,
      joinLeaveSound,
      setJoinLeaveSound,
      updateAiInteraction,
      isCurrentUserPrompting,
      startNewThread,
      continueThread,
      appendAssistantTurn,
      getConversationThread,
      triggerStarterGreeting,
      loadMoreMeetingSuggestions,

      // Actions
      handleToggleMic: actions.handleToggleMic,
      handleToggleCam: actions.handleToggleCam,
      handleSendMessage: actions.handleSendMessage,
      handleLeaveSession: actions.handleLeaveSession,
      handleCopyLink: actions.handleCopyLink,

      // Screen share
      screenShareOn: screenShareState.screenShareOn,
      screenShareTrackRef: screenShareState.screenShareTrackRef,
      screenShareTracks: screenShareState.screenShareTracks,
      screenSharePresenterId: screenShareState.presenterId,
      isLocalScreenShare: screenShareState.isLocalScreenShare,
      presenterDisplayName: screenShareState.presenterDisplayName,
      handleToggleScreenShare,
      isTogglingScreenShare: screenShareState.isTogglingScreenShare,
      canShareScreen: screenShareState.canShareScreen,
      // Ticket 08/09: selected desktop source, including full-display displayId.
      screenShareSelection: screenShareState.screenShareSelection,
      // Watch together (YouTube, client-sync over the watch-sync DataChannel)
      mediaActive: watchTogether.isMediaActive,
      mediaVideoId: watchTogether.videoId,
      mediaTitle: watchTogether.mediaTitle,
      isMediaHost: watchTogether.isMediaHost,
      isStartingMedia: watchTogether.isStarting,
      isStoppingMedia: watchTogether.isStopping,
      startMedia: watchTogether.startMedia,
      stopMedia: watchTogether.stopMedia,
      mediaPlayerRef: watchTogether.playerRef,
      needsTapToSync: watchTogether.needsTapToSync,
      syncError: watchTogether.syncError,
      tapToSync: watchTogether.tapToSync,
      reportSyncError: watchTogether.reportError,
      showWatchTogether,
      setShowWatchTogether,
      // In-room presentation
      presentationState: presentation.activeState,
      isPresentationActive: presentation.isPresentationActive,
      showPresentationPicker: presentation.showPicker,
      setShowPresentationPicker: presentation.setShowPicker,
      presentationTakeoverRequest: presentation.takeoverRequest,
      confirmPresentationTakeover: presentation.confirmTakeover,
      cancelPresentationTakeover: presentation.cancelTakeover,
      isPresentationUploading: presentation.isUploading,
      isPresentationPreparing: presentation.isPreparing,
      presentationUploadError: presentation.uploadError,
      clearPresentationUploadError: presentation.clearUploadError,
      uploadAndStartPresentation: presentation.uploadAndStartDeck,
      startPresentationFromMaterial: presentation.startFromMaterial,
      goToPresentationPage: presentation.goToPage,
      closePresentation: presentation.closePresentation,
      presentationPageUrl: presentation.activePageUrl,
      presentationPageLoading: presentation.activePageLoading,
      presentationPageError: presentation.activePageError,
      presentationPageDimensions: presentation.activePageDimensions,
      retryPresentationPage: presentation.retryActivePage,
      isClassRoom: presentation.isClassRoom,
      presentationClassId: presentation.classId,
      isTeacher: presentation.isTeacher,
      canStartPresentation: presentation.canStartPresentation,
      canControlPresentation: presentation.canControlPresentation,
      isPresentationPresenter: presentation.isPresentationPresenter,
      isPresentationBusy: presentation.isActionBusy,
      // Recording
      isRecording: isRecording,
      isTogglingRecording: recordingState.isTogglingRecording,
      hasPersonalRecordPrivilege: recordingState.hasPersonalRecordPrivilege,
      hasRecordPrivilege:
        recordingState.hasRecordPrivilege ??
        recordingState.hasPersonalRecordPrivilege,
      isClassExempt: Boolean(recordingStatus?.isClassExempt),
      recordingStartTime,
      handleToggleRecording: recordingState.handleToggleRecording,
      showStopModal: recordingState.showStopModal,
      confirmStopRecording: recordingState.confirmStopRecording,
      cancelStopRecording: recordingState.cancelStopRecording,
      egressId: egressId,
      startedByAccountId: startedByAccountId,
      recordingStatus,
      layoutMode,
      setLayoutMode,
      pinnedParticipantId,
      setPinnedParticipantId,
      // Ticket 04 (egress): live high-quality room policy
      roomHighQuality,
      setRoomHighQuality,
      maxTiles,
      setMaxTiles,
      hideEmptyTiles,
      setHideEmptyTiles,
      reportLayoutSubscriptionState,

      deviceSelection,
      showRoomSettings,
      setShowRoomSettings,
      activeSettingsTab,
      setActiveSettingsTab,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      isInCall,
      isPiP,
      pipTrigger,
      autoPiP,
      setAutoPiP,
      isLowPower,
      setIsLowPower,
      toggleLowPower,
      callTelemetry.getLatestStats,
      dismissShareAutoPiP,
      showLeaveModal,
      isConnected,
      currentRoomId,
      apiRoomId,
      callInfo,
      localMetadata,
      roomData,
      lkRoom,
      speakingStatsMap,
      speakingParticipantsList,
      roomTotalDuration,
      roomTotalStudentDuration,
      roomTotalDurationMs,
      roomTotalStudentDurationMs,
      speakingTeacherDurationMs,
      speakingTeacherDurationSeconds,
      speakingTeacherSpeakingPercent,
      speakingStudentSpeakingPercent,
      speakingTeacherStatus,
      speakingStudentCount,
      speakingExpectedSharePercent,
      speakingHasAnySpeechData,
      speakingLowSpeakingCount,
      speakingHasWarning,
      speakingStatsLastUpdated,
      isSpeakingStatsLoading,
      isSpeakingStatsFetching,
      isSpeakingStatsError,
      refetchSpeakingStats,
      user,
      localParticipant,
      participants,
      isHandRaised,
      restrictionByAccountId,
      localRestriction,
      videoCallState,
      beautyOptions,
      panelState,
      showStudentSpeakingWidget,
      unreadRoomChat,
      unreadAiChat,
      showCC,
      isAISession,
      showRoomSubtitles,
      subtitleSelectedLanguage,
      subtitleControls,
      externalAiAgents,
      isExternalAgentSupported,
      canManageExternalAgent,
      externalAgentSharerIdentities,
      chatMessages,
      combinedAiMessages,
      addOptimisticAiMessage,
      chatPublicAi,
      chatPrivateAi,
      receiveSystemMsgs,
      speakingAssistantEnabled,
      joinLeaveSound,
      updateAiInteraction,
      isCurrentUserPrompting,
      startNewThread,
      continueThread,
      appendAssistantTurn,
      getConversationThread,
      triggerStarterGreeting,
      loadMoreMeetingSuggestions,
      actions,
      handleToggleScreenShare,
      screenShareState,
      watchTogether,
      presentation,
      showWatchTogether,
      isRecording,
      recordingStartTime,
      recordingState,
      egressId,
      startedByAccountId,
      recordingStatus,
      layoutMode,
      pinnedParticipantId,
      roomHighQuality,
      maxTiles,
      hideEmptyTiles,
      reportLayoutSubscriptionState,
      deviceSelection,
      showRoomSettings,
      activeSettingsTab,
      legacyUplinkGuard,
      subscriptionPolicyState,
      screenShareVideoMode,
      isDataSaver,
      toggleDataSaver,
      roomLifecycle?.rejoinExhausted,
      roomLifecycle?.manualRejoin,
    ],
  )

  // Publish the live room + context value to GlobalVideoCallProvider so the
  // fixed app tree (outside this lazy chunk) can consume the same context.
  useLayoutEffect(() => {
    onSync?.(lkRoom, value)
  }, [lkRoom, value, onSync])

  useEffect(() => () => onClear?.(), [onClear])

  const pinContextValue = useMemo(
    () => ({
      pinnedParticipantId,
      setPinnedParticipantId,
      togglePinParticipant,
      pausedCameraIds: subscriptionPolicyState.pausedCameraIds,
      pauseReason: subscriptionPolicyState.pauseReason,
    }),
    [
      pinnedParticipantId,
      togglePinParticipant,
      subscriptionPolicyState.pausedCameraIds,
      subscriptionPolicyState.pauseReason,
    ],
  )

  const [uplinkBannerDismissed, setUplinkBannerDismissed] = useState(false)
  const [prevUplinkNotice, setPrevUplinkNotice] = useState(
    Boolean(uplinkGuard.uplinkNotice),
  )
  if (Boolean(uplinkGuard.uplinkNotice) !== prevUplinkNotice) {
    setPrevUplinkNotice(Boolean(uplinkGuard.uplinkNotice))
    if (!uplinkGuard.uplinkNotice) {
      setUplinkBannerDismissed(false)
    }
  }

  const [downlinkBannerDismissed, setDownlinkBannerDismissed] = useState(false)
  const [prevDownlinkConstrained, setPrevDownlinkConstrained] = useState(
    Boolean(subscriptionPolicyState.isDownlinkConstrained),
  )
  if (
    Boolean(subscriptionPolicyState.isDownlinkConstrained) !==
    prevDownlinkConstrained
  ) {
    setPrevDownlinkConstrained(
      Boolean(subscriptionPolicyState.isDownlinkConstrained),
    )
    if (!subscriptionPolicyState.isDownlinkConstrained) {
      setDownlinkBannerDismissed(false)
    }
  }

  const banners = t.rooms?.videoCall?.banners || {}
  const showCpuBanner = Boolean(uplinkGuard.cpuNotice)
  const showIosEffectsPausedBanner = Boolean(uplinkGuard.iosEffectsAutoPaused)
  const showUplinkBanner = Boolean(
    uplinkGuard.cameraAutoPaused ||
      (uplinkGuard.uplinkNotice && !uplinkBannerDismissed),
  )
  const showLowPowerSuggestionBanner = Boolean(
    lowPowerSuggestionVisible &&
      !isLowPower &&
      mediaFlags.lowPowerSuggestionEnabled !== false &&
      !showCpuBanner,
  )
  const showDownlinkBanner = Boolean(
    subscriptionPolicyState.isDownlinkConstrained && !downlinkBannerDismissed,
  )
  const activeBanner = showIosEffectsPausedBanner
    ? "ios"
    : showUplinkBanner
      ? "uplink"
      : showCpuBanner || showLowPowerSuggestionBanner
        ? "cpu"
        : showDownlinkBanner
          ? "downlink"
          : null

  return (
    <VideoTilePinContext.Provider value={pinContextValue}>
      <GlobalVideoCallContext.Provider value={value}>
        <RoomAudioRenderer />
        <DevPerfHud
          getLatestTelemetryStats={callTelemetry.getLatestStats}
          isLowPower={Boolean(isLowPower)}
          isDataSaver={Boolean(isDataSaver)}
          room={lkRoom}
        />
        {isInCall && !isPiP && activeBanner && (
            <div
              aria-live="polite"
              data-testid="call-status-banners"
              className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-40 flex w-full max-w-xl flex-col items-center gap-2 px-3"
            >
              {activeBanner === "cpu" &&
                (showCpuBanner ? (
                  <div
                    role="status"
                    data-testid="banner-cpu-effects"
                    className="pointer-events-auto flex w-full items-center justify-between gap-2 rounded-2xl border border-amber-300/80 dark:border-amber-700/60 bg-white dark:bg-[#1E1E1E] px-3.5 py-2 text-xs text-neutral-900 dark:text-neutral-100 shadow-lg"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Cpu
                        size={16}
                        className="shrink-0 text-amber-600 dark:text-amber-400"
                        aria-hidden="true"
                      />
                      <span className="font-medium leading-snug">
                        {banners.cpuNotice ||
                          "High CPU load from background/beauty effects. Frame rate and resolution were lowered."}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => videoCallState.disableAllEffects?.()}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 px-3 text-xs font-semibold text-white transition-colors cursor-pointer"
                      >
                        <Sparkles size={14} aria-hidden="true" />
                        <span>
                          {banners.disableEffects || "Disable effects"}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => uplinkGuard.dismissCpuNotice?.()}
                        aria-label={t.common?.close || t.close || "Close"}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-[#2F2F2F] cursor-pointer"
                      >
                        <X size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    role="status"
                    data-testid="banner-low-power-suggestion"
                    className="pointer-events-auto flex w-full flex-col gap-2 rounded-2xl border border-amber-300/80 dark:border-amber-700/60 bg-white dark:bg-[#1E1E1E] px-3.5 py-2 text-xs text-neutral-900 dark:text-neutral-100 shadow-lg sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Cpu
                        size={16}
                        className="shrink-0 text-amber-600 dark:text-amber-400"
                        aria-hidden="true"
                      />
                      <div className="flex min-w-0 flex-col">
                        <span className="font-medium leading-snug">
                          {banners.lowPowerSuggestTitle ||
                            "Your device is under heavy load. Turn on Low-Power Mode to keep the call smooth."}
                        </span>
                        <span className="mt-0.5 text-[11px] font-normal leading-snug opacity-80">
                          {banners.lowPowerSuggestBody ||
                            "Low-Power Mode reduces video quality and pauses background/beauty effects."}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center justify-end gap-1.5 sm:justify-start">
                      <button
                        type="button"
                        data-testid="low-power-suggest-accept"
                        onClick={() => {
                          setIsLowPower?.(true)
                          setLowPowerSuggestionVisible(false)
                        }}
                        className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-amber-600 hover:bg-amber-700 px-3 text-xs font-semibold text-white transition-colors cursor-pointer"
                      >
                        <span>
                          {banners.lowPowerSuggestAction ||
                            "Turn on Low-Power Mode"}
                        </span>
                      </button>
                      <button
                        type="button"
                        data-testid="low-power-suggest-dismiss"
                        onClick={() => setLowPowerSuggestionVisible(false)}
                        aria-label={
                          banners.lowPowerSuggestDismiss ||
                          t.common?.close ||
                          t.close ||
                          "Not now"
                        }
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-[#2F2F2F] cursor-pointer"
                      >
                        <X size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}

              {activeBanner === "ios" && (
                <div
                  role="status"
                  data-testid="banner-ios-effects-paused"
                  className="pointer-events-auto flex w-full items-center justify-between gap-2 rounded-2xl border border-amber-300/80 dark:border-amber-700/60 bg-white dark:bg-[#1E1E1E] px-3.5 py-2 text-xs text-neutral-900 dark:text-neutral-100 shadow-lg"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Cpu
                      size={16}
                      className="shrink-0 text-amber-600 dark:text-amber-400"
                      aria-hidden="true"
                    />
                    <span className="font-medium leading-snug">
                      {banners.iosEffectsAutoPaused ||
                        "Background/beauty effects were paused to prevent overheating on iOS Safari. You can continue the call smoothly."}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => uplinkGuard.dismissIosEffectsNotice?.()}
                    aria-label={t.common?.close || t.close || "Close"}
                    className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-[#2F2F2F] cursor-pointer"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
              )}

              {activeBanner === "uplink" && (
                <div
                  role="status"
                  data-testid="banner-uplink"
                  className={`pointer-events-auto flex w-full items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 text-xs shadow-lg ${
                    uplinkGuard.cameraAutoPaused
                      ? "border-red-300/80 dark:border-red-800/60 bg-white dark:bg-[#1E1E1E] text-neutral-900 dark:text-neutral-100"
                      : "border-amber-300/80 dark:border-amber-700/60 bg-white dark:bg-[#1E1E1E] text-neutral-900 dark:text-neutral-100"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <AlertTriangle
                      size={16}
                      className={`shrink-0 ${
                        uplinkGuard.cameraAutoPaused
                          ? "text-red-600 dark:text-red-400"
                          : "text-amber-600 dark:text-amber-400"
                      }`}
                      aria-hidden="true"
                    />
                    <div className="flex min-w-0 flex-col">
                      <span className="font-medium leading-snug">
                        {uplinkGuard.cameraAutoPaused
                          ? banners.cameraAutoPaused ||
                            "Camera was paused to keep your audio and screen share stable."
                          : banners.uplinkNotice ||
                            "Weak upload connection — your outgoing video quality was lowered."}
                      </span>
                      {(uplinkGuard.cameraAutoPaused ||
                        (uplinkGuard.tier ?? 0) >= 2) && (
                        <span
                          data-testid="banner-vpn-warp-hint"
                          className="mt-0.5 text-[11px] font-normal leading-snug opacity-80"
                        >
                          {banners.vpnWarpHint ||
                            "If you are using a VPN or WARP, try turning it off to reduce lag."}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {uplinkGuard.cameraAutoPaused ? (
                      <button
                        type="button"
                        onClick={() => uplinkGuard.reEnableCamera?.()}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-cath-red-700 hover:bg-cath-red-800 px-3 text-xs font-semibold text-white transition-colors cursor-pointer"
                      >
                        <RefreshCw size={14} aria-hidden="true" />
                        <span>
                          {banners.reEnableCamera || "Re-enable camera"}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setUplinkBannerDismissed(true)}
                        aria-label={t.common?.close || t.close || "Close"}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-[#2F2F2F] cursor-pointer"
                      >
                        <X size={16} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {activeBanner === "downlink" && (
                <div
                  role="status"
                  data-testid="banner-downlink"
                  className="pointer-events-auto flex w-full items-center justify-between gap-2 rounded-2xl border border-sky-300/80 dark:border-sky-700/60 bg-white dark:bg-[#1E1E1E] px-3.5 py-2 text-xs text-neutral-900 dark:text-neutral-100 shadow-lg"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Wifi
                      size={16}
                      className="shrink-0 text-sky-600 dark:text-sky-400"
                      aria-hidden="true"
                    />
                    <span className="font-medium leading-snug">
                      {banners.downlinkNotice ||
                        "Weak download connection — incoming video quality was reduced to keep audio smooth."}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDownlinkBannerDismissed(true)}
                    aria-label={t.common?.close || t.close || "Close"}
                    className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-[#2F2F2F] cursor-pointer"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          )}
      <ConnectedRoomClosingWarningModal
        subscribeCountdown={subscribeSessionCountdown}
        getCountdown={getSessionCountdown}
        fallbackRemainingSeconds={readClosingRemainingSeconds(roomLifecycle)}
        t={t}
      />
      <RoomSettingsModal
        open={showRoomSettings}
        onClose={() => setShowRoomSettings(false)}
        initialTab={activeSettingsTab}
      />
      {isExternalAgentSupported ? (
        <ExternalAiAgentModal
          open={externalAiAgents.showExternalAgentModal}
          onClose={() => externalAiAgents.setShowExternalAgentModal(false)}
          externalAgents={externalAiAgents.externalAgents}
          canRemoveAgent={externalAiAgents.canRemoveAgent}
          myExternalAgent={externalAiAgents.myExternalAgent}
          lastIssuedCredentials={externalAiAgents.lastIssuedCredentials}
          onRegister={externalAiAgents.registerAgent}
          onRefresh={externalAiAgents.refreshAgentToken}
          onRemove={externalAiAgents.removeAgent}
          isRegistering={externalAiAgents.isRegistering}
          isRefreshing={externalAiAgents.isRefreshing}
          isRemoving={externalAiAgents.isRemoving}
          isExternalAgentSupported={isExternalAgentSupported}
          canManageExternalAgent={canManageExternalAgent}
          isHost={isHostUser}
          sessionId={sessionId}
          currentUserId={user?.accountId}
          modalError={externalAiAgents.modalError}
        />
      ) : null}
      <ConfirmationModal
        open={screenShareState.showTakeoverModal}
        onClose={() => screenShareState.setShowTakeoverModal(false)}
        onConfirm={
          actions.handleConfirmTakeoverScreenShare ||
          screenShareState.confirmTakeoverScreenShare
        }
        title={
          t.rooms?.videoCall?.screenShare?.takeoverTitle ||
          "Chia sẻ màn hình thay thế?"
        }
        message={formatScreenShareTakeoverMessage(
          t.rooms?.videoCall?.screenShare?.takeoverMessage,
          screenShareState.presenterDisplayName,
        )}
        confirmText={
          t.rooms?.videoCall?.screenShare?.takeoverConfirm || "Chia sẻ thay thế"
        }
        confirmVariant="primary"
        isPending={screenShareState.isTogglingScreenShare}
      />
      <DesktopScreenPickerModal
        open={screenShareState.showScreenPicker}
        onClose={screenShareState.closeScreenPicker}
        onConfirm={screenShareState.confirmScreenPicker}
        onRefresh={screenShareState.refreshScreenSources}
        onOpenPermissionSettings={
          screenShareState.openScreenPermissionSettings
        }
        sources={screenShareState.screenSources}
        permission={screenShareState.screenPermission}
        loading={screenShareState.isLoadingScreenSources}
        error={screenShareState.screenPickerError}
        isPending={screenShareState.isTogglingScreenShare}
        t={t}
      />
    </GlobalVideoCallContext.Provider>
    </VideoTilePinContext.Provider>
  )
}

export default GlobalCallContent
