import React, {
  useCallback,
  useState,
  useEffect,
  useMemo,
  useSyncExternalStore,
  lazy,
  Suspense,
} from "react"
import { useSelector, useDispatch } from "react-redux"
import { LiveKitRoom, RoomContext, useMaybeRoomContext } from "@livekit/components-react"
import { ConnectionState, RoomEvent, Track } from "livekit-client"
import { useSidePanelState } from "@/features/video-call/hooks/useSidePanelState"
import { leaveCall } from "@/store/slices/videoCallSlice"
import {
  normalizeMediaFlags,
  resolveCallPolicy,
} from "@/features/video-call/utils/callPolicy"
import { buildRoomOptions } from "@/features/video-call/utils/roomOptions"
import {
  subscribeToCallBroadcast,
  broadcastCallEvent,
  BROADCAST_EVENT_TYPES,
} from "@/features/video-call/services/callBroadcastChannel"
import {
  getUserPref,
  setUserPref,
} from "@/features/video-call/utils/userPreferences"
import { useVideoCallAuthHeartbeat } from "@/features/video-call/hooks/useVideoCallAuthHeartbeat"
import { setAppInActiveCall } from "@/shared/utils/appVersion"
import {
  GlobalVideoCallContext,
  IDLE_VALUE,
  VideoTilePinContext,
} from "./videoCallContext"
import {
  CallUplinkStatsContext,
  CallActivityContext,
  SessionCountdownContext,
  EMPTY_UPLINK_STATS,
  EMPTY_CALL_ACTIVITY,
  EMPTY_SESSION_COUNTDOWN,
  shallowEqualObjects,
  areCallActivityEqual,
} from "./videoCallHotContexts"

// Preserve existing import path for legacy consumers outside video-call index
/* eslint-disable react-refresh/only-export-components */
export { GlobalVideoCallContext as VideoCallContext, useGlobalVideoCall } from "./videoCallContext"

export {
  CallUplinkStatsContext,
  useCallUplinkStats,
  CallActivityContext,
  useCallActivity,
  useActiveSpeakerIds,
  SessionCountdownContext,
  useSessionCountdown,
} from "./videoCallHotContexts"
/* eslint-enable react-refresh/only-export-components */

const GlobalCallContent = lazy(() => import("./GlobalCallContent"))

const PREF_KEYS = {
  RECEIVE_SYSTEM_MSGS: "receiveSystemMsgs",
  JOIN_LEAVE_SOUND: "joinLeaveSound",
  AUTO_PIP: "autoPiP",
  LOW_POWER_MODE: "lowPowerMode",
}

const EMPTY_CALL_SNAPSHOT = { room: null, value: null, sessionId: null }

/**
 * One-way bridge from <GlobalCallContent> (inside <LiveKitRoom>) to the app
 * tree. Publishing only notifies its own subscribers, so GlobalCallContent can
 * never re-render GlobalVideoCallProvider / LiveKitRoom / itself through this
 * channel — the loop that caused minified React error #185.
 */
const createHotChannel = (initialSnapshot, equals) => {
  let snapshot = initialSnapshot
  const listeners = new Set()

  const notify = () => {
    listeners.forEach((listener) => listener())
  }

  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getSnapshot() {
      return snapshot
    },
    sync(next) {
      if (next == null || typeof next !== "object") return
      if (equals(snapshot, next)) return
      snapshot = next
      notify()
    },
    clear() {
      if (snapshot === initialSnapshot) return
      snapshot = initialSnapshot
      notify()
    },
  }
}

const createCallBridge = () => {
  let snapshot = EMPTY_CALL_SNAPSHOT
  const listeners = new Set()

  const notify = () => {
    listeners.forEach((listener) => listener())
  }

  const uplinkStats = createHotChannel(EMPTY_UPLINK_STATS, shallowEqualObjects)
  const activity = createHotChannel(EMPTY_CALL_ACTIVITY, areCallActivityEqual)
  const sessionCountdown = createHotChannel(
    EMPTY_SESSION_COUNTDOWN,
    shallowEqualObjects,
  )

  return {
    publish(room, value) {
      const next = {
        room: room ?? null,
        value: value ?? null,
        sessionId: value?.sessionId ?? null,
      }
      if (
        snapshot.room === next.room &&
        snapshot.value === next.value &&
        snapshot.sessionId === next.sessionId
      ) {
        return
      }
      snapshot = next
      notify()
    },
    clear() {
      const mainChanged = snapshot !== EMPTY_CALL_SNAPSHOT
      snapshot = EMPTY_CALL_SNAPSHOT
      uplinkStats.clear()
      activity.clear()
      sessionCountdown.clear()
      if (mainChanged) notify()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getSnapshot() {
      return snapshot
    },
    uplinkStats,
    activity,
    sessionCountdown,
  }
}

const readPrefs = (accountId) => ({
  receiveSystemMsgs: getUserPref(accountId, PREF_KEYS.RECEIVE_SYSTEM_MSGS, {
    defaultValue: true,
    legacyKey: PREF_KEYS.RECEIVE_SYSTEM_MSGS,
  }),
  // User-level join/leave chime: each participant chooses for themselves and
  // it is off by default (previously a host-controlled room policy).
  joinLeaveSound: getUserPref(accountId, PREF_KEYS.JOIN_LEAVE_SOUND, {
    defaultValue: false,
  }),
  autoPiP: getUserPref(accountId, PREF_KEYS.AUTO_PIP, {
    defaultValue: true,
  }),
  lowPowerMode: getUserPref(accountId, PREF_KEYS.LOW_POWER_MODE, {
    defaultValue: false,
  }),
})

const BridgedUplinkStatsProvider = React.memo(
  function BridgedUplinkStatsProvider({ bridge, children }) {
    const snap = useSyncExternalStore(
      bridge.uplinkStats.subscribe,
      bridge.uplinkStats.getSnapshot,
      bridge.uplinkStats.getSnapshot,
    )
    return (
      <CallUplinkStatsContext.Provider value={snap}>
        {children}
      </CallUplinkStatsContext.Provider>
    )
  },
)

const BridgedCallActivityProvider = React.memo(
  function BridgedCallActivityProvider({ bridge, children }) {
    const snap = useSyncExternalStore(
      bridge.activity.subscribe,
      bridge.activity.getSnapshot,
      bridge.activity.getSnapshot,
    )
    return (
      <CallActivityContext.Provider value={snap}>
        {children}
      </CallActivityContext.Provider>
    )
  },
)

const BridgedSessionCountdownProvider = React.memo(
  function BridgedSessionCountdownProvider({ bridge, children }) {
    const snap = useSyncExternalStore(
      bridge.sessionCountdown.subscribe,
      bridge.sessionCountdown.getSnapshot,
      bridge.sessionCountdown.getSnapshot,
    )
    return (
      <SessionCountdownContext.Provider value={snap}>
        {children}
      </SessionCountdownContext.Provider>
    )
  },
)

/**
 * Isolated subscriber that mounts the fixed app tree. Only this component
 * re-renders when GlobalCallContent publishes a new (lkRoom, value) pair.
 */
const BridgedVideoCallTree = ({
  bridge,
  callActive,
  callInfo,
  idleValue,
  children,
}) => {
  const activeCall = useSyncExternalStore(
    bridge.subscribe,
    bridge.getSnapshot,
    bridge.getSnapshot,
  )

  const isSyncedForCurrentCall =
    callActive &&
    Boolean(activeCall.value) &&
    (activeCall.sessionId ?? null) === (callInfo?.sessionId ?? null)

  const effectiveValue = useMemo(() => {
    if (!callActive) return idleValue
    if (isSyncedForCurrentCall) {
      // Preserve property descriptors (e.g. getters like closingRemainingSeconds)
      // instead of flattening them into static values.
      const descriptors = Object.getOwnPropertyDescriptors(activeCall.value)
      descriptors.isCallReady = {
        value: true,
        writable: true,
        enumerable: true,
        configurable: true,
      }
      return Object.defineProperties({}, descriptors)
    }
    // Tokens are already in Redux but the lazy call chunk has not synced yet.
    // Keep the app tree mounted with a usable identity so no consumer redirects
    // to "/" while the chunk loads.
    return {
      ...idleValue,
      isInCall: true,
      isCallReady: false,
      user: callInfo?.user ?? null,
      room: callInfo?.roomData ?? null,
      sessionId: callInfo?.sessionId ?? null,
    }
  }, [callActive, isSyncedForCurrentCall, activeCall.value, idleValue, callInfo])

  const roomContextValue =
    callActive && isSyncedForCurrentCall
      ? activeCall.room ?? undefined
      : undefined

  const pinContextValue = useMemo(
    () => ({
      pinnedParticipantId: effectiveValue.pinnedParticipantId ?? null,
      setPinnedParticipantId: effectiveValue.setPinnedParticipantId ?? null,
    }),
    [effectiveValue.pinnedParticipantId, effectiveValue.setPinnedParticipantId],
  )

  return (
    <RoomContext.Provider value={roomContextValue}>
      <VideoTilePinContext.Provider value={pinContextValue}>
        <GlobalVideoCallContext.Provider value={effectiveValue}>
          <BridgedUplinkStatsProvider bridge={bridge}>
            <BridgedCallActivityProvider bridge={bridge}>
              <BridgedSessionCountdownProvider bridge={bridge}>
                {children}
              </BridgedSessionCountdownProvider>
            </BridgedCallActivityProvider>
          </BridgedUplinkStatsProvider>
        </GlobalVideoCallContext.Provider>
      </VideoTilePinContext.Provider>
    </RoomContext.Provider>
  )
}

const STAGGERED_CAMERA_DELAY_MS = 500

/**
 * Connects audio/signaling first (LiveKitRoom receives video={false}) and
 * enables the camera ~500ms after RoomEvent.Connected if initCamOn was set
 * and the user did not manually toggle the camera beforehand.
 */
const StaggeredCameraInit = ({ initCamOn }) => {
  const room = useMaybeRoomContext()

  useEffect(() => {
    if (!room || !initCamOn) return undefined

    let cancelled = false
    let timerId = null
    let fired = false

    const clearTimer = () => {
      if (timerId !== null) {
        clearTimeout(timerId)
        timerId = null
      }
    }

    const scheduleEnable = () => {
      if (cancelled || fired || timerId !== null) return
      if (room.__catspeakManualCameraToggle) return
      if (room.localParticipant?.isCameraEnabled) return

      timerId = setTimeout(() => {
        timerId = null
        if (cancelled || fired) return
        if (room.__catspeakManualCameraToggle) return
        if (room.localParticipant?.isCameraEnabled) return
        fired = true
        Promise.resolve(room.localParticipant?.setCameraEnabled?.(true)).catch(
          () => {},
        )
      }, STAGGERED_CAMERA_DELAY_MS)
    }

    const handleDisconnected = () => {
      clearTimer()
    }

    const handleLocalTrackPublished = (pub) => {
      if (pub?.source === Track.Source.Camera) {
        fired = true
        clearTimer()
      }
    }

    room.on?.(RoomEvent.Connected, scheduleEnable)
    room.on?.(RoomEvent.Disconnected, handleDisconnected)
    room.on?.(RoomEvent.LocalTrackPublished, handleLocalTrackPublished)
    room.localParticipant?.on?.(
      "localTrackPublished",
      handleLocalTrackPublished,
    )

    if (room.state === ConnectionState.Connected) {
      scheduleEnable()
    }

    return () => {
      cancelled = true
      clearTimer()
      room.off?.(RoomEvent.Connected, scheduleEnable)
      room.off?.(RoomEvent.Disconnected, handleDisconnected)
      room.off?.(RoomEvent.LocalTrackPublished, handleLocalTrackPublished)
      room.localParticipant?.off?.(
        "localTrackPublished",
        handleLocalTrackPublished,
      )
    }
  }, [room, initCamOn])

  return null
}

// --- Main Provider ----------------------------------------------------------

export const GlobalVideoCallProvider = ({ children }) => {
  useVideoCallAuthHeartbeat()
  const dispatch = useDispatch()
  const { isInCall, livekitToken, livekitServerUrl, callInfo } = useSelector(
    (s) => s.videoCall,
  )

  const panelState = useSidePanelState()
  const accountId = useSelector((s) => s.auth?.user?.accountId)

  // Personal preferences are account-scoped and reused across rooms. Legacy
  // global keys are migrated on first read (see userPreferences util).
  const [initialPrefs] = useState(() => readPrefs(accountId))
  const [receiveSystemMsgs, setReceiveSystemMsgs] = useState(
    initialPrefs.receiveSystemMsgs,
  )
  const [joinLeaveSound, setJoinLeaveSound] = useState(
    initialPrefs.joinLeaveSound,
  )
  const [autoPiP, setAutoPiP] = useState(initialPrefs.autoPiP)
  const [isLowPower, setIsLowPower] = useState(initialPrefs.lowPowerMode)

  // Reload preferences when the signed-in account changes (shared browser).
  // Render-time adjustment, the React-recommended alternative to an effect.
  const [prefsAccountId, setPrefsAccountId] = useState(accountId)
  if (prefsAccountId !== accountId) {
    setPrefsAccountId(accountId)
    const next = readPrefs(accountId)
    setReceiveSystemMsgs(next.receiveSystemMsgs)
    setJoinLeaveSound(next.joinLeaveSound)
    setAutoPiP(next.autoPiP)
    setIsLowPower(next.lowPowerMode)
  }

  const [speakingAssistantEnabled, setSpeakingAssistantEnabled] = useState(() => {
    const saved = localStorage.getItem("speakingAssistantEnabled")
    return saved !== null ? JSON.parse(saved) : false
  })

  useEffect(() => {
    setUserPref(accountId, PREF_KEYS.RECEIVE_SYSTEM_MSGS, receiveSystemMsgs)
  }, [accountId, receiveSystemMsgs])

  useEffect(() => {
    localStorage.setItem(
      "speakingAssistantEnabled",
      JSON.stringify(speakingAssistantEnabled),
    )
  }, [speakingAssistantEnabled])

  useEffect(() => {
    setUserPref(accountId, PREF_KEYS.JOIN_LEAVE_SOUND, joinLeaveSound)
  }, [accountId, joinLeaveSound])

  useEffect(() => {
    setUserPref(accountId, PREF_KEYS.AUTO_PIP, autoPiP)
  }, [accountId, autoPiP])

  useEffect(() => {
    setUserPref(accountId, PREF_KEYS.LOW_POWER_MODE, isLowPower)
  }, [accountId, isLowPower])

  const toggleLowPower = useCallback(() => setIsLowPower((prev) => !prev), [])

  // Cross-tab call state broadcast listener
  useEffect(() => {
    const unsubscribe = subscribeToCallBroadcast(({ type }) => {
      if (type === BROADCAST_EVENT_TYPES.PING_ACTIVE_CALL) {
        if (isInCall) {
          broadcastCallEvent(BROADCAST_EVENT_TYPES.PONG_ACTIVE_CALL, {
            isInCall: true,
            callInfo,
          })
        }
      } else if (type === BROADCAST_EVENT_TYPES.REQUEST_LEAVE_CALL) {
        if (isInCall) {
          dispatch(leaveCall())
        }
      }
    })
    return unsubscribe
  }, [isInCall, callInfo, dispatch])

  const idleValue = useMemo(
    () => ({
      ...IDLE_VALUE,
      receiveSystemMsgs,
      setReceiveSystemMsgs,
      speakingAssistantEnabled,
      setSpeakingAssistantEnabled,
      joinLeaveSound,
      setJoinLeaveSound,
      autoPiP,
      setAutoPiP,
      isLowPower,
      setIsLowPower,
      toggleLowPower,
      isDataSaver: false,
      setIsDataSaver: () => {},
      toggleDataSaver: () => {},
      rejoinExhausted: false,
      manualRejoin: () => {},
    }),
    [
      receiveSystemMsgs,
      speakingAssistantEnabled,
      joinLeaveSound,
      autoPiP,
      isLowPower,
      toggleLowPower,
    ],
  )

  // Stable bridge + stable callbacks: publishing (lkRoom, value) never calls
  // setState on this provider.
  const [bridge] = useState(() => createCallBridge())

  const handleCallSync = useCallback(
    (room, value) => {
      bridge.publish(room, value)
    },
    [bridge],
  )

  const handleCallClear = useCallback(() => {
    bridge.clear()
  }, [bridge])

  const handleSyncUplinkStats = useCallback(
    (next) => {
      bridge.uplinkStats.sync(next)
    },
    [bridge],
  )

  const handleSyncActivity = useCallback(
    (next) => {
      bridge.activity.sync(next)
    },
    [bridge],
  )

  const handleSyncSessionCountdown = useCallback(
    (next) => {
      bridge.sessionCountdown.sync(next)
    },
    [bridge],
  )

  const handleSubscribeSessionCountdown = useCallback(
    (listener) => bridge.sessionCountdown.subscribe(listener),
    [bridge],
  )

  const handleGetSessionCountdown = useCallback(
    () => bridge.sessionCountdown.getSnapshot(),
    [bridge],
  )

  // Stable LiveKitRoom callbacks: re-rendering the provider must not hand the
  // room new handler identities on every render (RC-03).
  const handleRoomDisconnected = useCallback((reason) => {
    console.error(
      "[GlobalVideoCallProvider] LiveKitRoom onDisconnected:",
      reason,
    )
  }, [])

  const handleRoomError = useCallback((err) => {
    console.error("[GlobalVideoCallProvider] LiveKitRoom onError:", {
      name: err?.name,
      message: err?.message,
      stack: err?.stack,
      raw: err,
    })
  }, [])

  const callActive = Boolean(isInCall && livekitToken)

  useEffect(() => {
    setAppInActiveCall(callActive)
    return () => setAppInActiveCall(false)
  }, [callActive])

  const isMobileDevice =
    typeof window !== "undefined" &&
    /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)

  const mediaFlags = useMemo(
    () => normalizeMediaFlags(callInfo?.mediaFlags),
    [callInfo?.mediaFlags],
  )

  const callPolicy = useMemo(
    () =>
      resolveCallPolicy(
        callInfo?.egressProfile,
        callInfo?.highQuality ?? false,
        {
          isMobile: isMobileDevice,
          mediaFlags,
        },
      ),
    [
      callInfo?.egressProfile,
      callInfo?.highQuality,
      isMobileDevice,
      mediaFlags,
    ],
  )

  const roomOptions = useMemo(
    () =>
      buildRoomOptions(callPolicy, {
        isMobile: isMobileDevice,
      }),
    [callPolicy, isMobileDevice],
  )

  const connectOptions = useMemo(
    () => ({ subscriberAllowPause: mediaFlags.subscriberAllowPause !== false }),
    [mediaFlags.subscriberAllowPause],
  )

  return (
    <>
      {/* One fixed position for the app tree: entering/leaving a call never
          unmounts AppRouter, presence, SignalR or Firestore listeners. */}
      <BridgedVideoCallTree
        bridge={bridge}
        callActive={callActive}
        callInfo={callInfo}
        idleValue={idleValue}
      >
        {children}
      </BridgedVideoCallTree>

      {callActive && (
        <LiveKitRoom
          key={callInfo?.sessionId}
          serverUrl={livekitServerUrl}
          token={livekitToken}
          connect={true}
          audio={callInfo?.initMicOn ?? false}
          video={false}
          className="contents"
          options={roomOptions}
          connectOptions={connectOptions}
          onDisconnected={handleRoomDisconnected}
          onError={handleRoomError}
        >
          <StaggeredCameraInit initCamOn={Boolean(callInfo?.initCamOn)} />
          <Suspense fallback={null}>
            <GlobalCallContent
              receiveSystemMsgs={receiveSystemMsgs}
              setReceiveSystemMsgs={setReceiveSystemMsgs}
              joinLeaveSound={joinLeaveSound}
              setJoinLeaveSound={setJoinLeaveSound}
              autoPiP={autoPiP}
              setAutoPiP={setAutoPiP}
              isLowPower={isLowPower}
              setIsLowPower={setIsLowPower}
              toggleLowPower={toggleLowPower}
              panelState={panelState}
              speakingAssistantEnabled={speakingAssistantEnabled}
              setSpeakingAssistantEnabled={setSpeakingAssistantEnabled}
              onSync={handleCallSync}
              onClear={handleCallClear}
              onSyncUplinkStats={handleSyncUplinkStats}
              onSyncActivity={handleSyncActivity}
              onSyncSessionCountdown={handleSyncSessionCountdown}
              subscribeSessionCountdown={handleSubscribeSessionCountdown}
              getSessionCountdown={handleGetSessionCountdown}
            />
          </Suspense>
        </LiveKitRoom>
      )}
    </>
  )
}
