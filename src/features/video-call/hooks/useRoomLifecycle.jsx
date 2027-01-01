import { useState, useEffect, useRef, useCallback } from "react"
import { useDispatch, useSelector, useStore } from "react-redux"
import {
  ConnectionState,
  RoomEvent,
  DisconnectReason,
  Track,
} from "livekit-client"
import { toast } from "react-hot-toast"
import {
  consumeLocalEndLive,
  isLocalEndLive,
} from "@/features/video-call/utils/endLiveIntent"
import {
  leaveCall,
  enterBreakout,
  exitBreakout,
  updateLivekitToken,
  updateLivekitSession,
} from "@/store/slices/videoCallSlice"
import { getNavigate, getLocation } from "@/features/video-call/hooks/useNavigateRef"
import { getCommunityPath } from "@/shared/utils/navigation"
import { ensureDate } from "@/shared/utils/dateUtils"
import { applyStoredParticipantVolume } from "@/features/video-call/utils/participantVolumePreferences"
import { suspendSharedAudioContext } from "@/shared/utils/audioUnlockUtils"
import { roomsApi } from "@/store/api/roomsApi"
import { livekitApi } from "@/store/api/livekitApi"
import { Megaphone, X } from "lucide-react"
import { IconButton, PillButton } from "@/shared/components/ui/buttons"

const MAX_AUTO_REJOIN_ATTEMPTS = 3
const AUTO_REJOIN_BACKOFF_MS = [1000, 2000, 4000]
const REJOIN_CONNECT_TIMEOUT_MS = 8000
const SIGNAL_STALL_TIMEOUT_MS = 15000
const TERMINAL_TOKEN_STATUSES = new Set([401, 403, 404, 409, 410])

export function isTerminalDisconnectReason(reason) {
  return (
    reason === DisconnectReason.CLIENT_INITIATED ||
    reason === DisconnectReason.DUPLICATE_IDENTITY ||
    reason === DisconnectReason.PARTICIPANT_REMOVED ||
    reason === DisconnectReason.ROOM_DELETED ||
    reason === DisconnectReason.ROOM_CLOSED ||
    reason === DisconnectReason.USER_REJECTED ||
    reason === DisconnectReason.SIP_TRUNK_FAILURE
  )
}

export const useRoomLifecycle = ({
  lkRoom,
  activeSessionId,
  language,
  t,
  signalRConnection = null,
  isSignalingConnected = false,
  syncCountdownToState = true,
  onCountdownChange = null,
  onAutoRejoin = null,
  onBeforeLeave = null,
}) => {
  const dispatch = useDispatch()
  const store = useStore()
  const parentSessionId = useSelector((s) => s.videoCall.parentSessionId)
  const isBreakoutActive = useSelector((s) => s.videoCall.isBreakoutActive)
  const isBreakoutActiveRef = useRef(isBreakoutActive)
  useEffect(() => {
    isBreakoutActiveRef.current = isBreakoutActive
  }, [isBreakoutActive])

  const callInfo = useSelector((s) => s.videoCall.callInfo)
  const roomId = callInfo?.roomId
  const [closingTargetMs, setClosingTargetMs] = useState(null)
  const [closingRemainingSeconds, setClosingRemainingSeconds] = useState(null)
  const [rejoinExhausted, setRejoinExhausted] = useState(false)
  const closingRemainingSecondsRef = useRef(null)
  const countdownSyncRef = useRef({ syncCountdownToState, onCountdownChange })
  const onAutoRejoinRef = useRef(onAutoRejoin)
  const onBeforeLeaveRef = useRef(onBeforeLeave)
  useEffect(() => {
    onAutoRejoinRef.current = onAutoRejoin
    onBeforeLeaveRef.current = onBeforeLeave
  }, [onAutoRejoin, onBeforeLeave])
  useEffect(() => {
    countdownSyncRef.current = { syncCountdownToState, onCountdownChange }
  }, [syncCountdownToState, onCountdownChange])

  const commitClosingRemainingSeconds = useCallback((nextSeconds) => {
    if (closingRemainingSecondsRef.current !== nextSeconds) {
      closingRemainingSecondsRef.current = nextSeconds
      countdownSyncRef.current.onCountdownChange?.(nextSeconds)
    }
    if (countdownSyncRef.current.syncCountdownToState !== false) {
      setClosingRemainingSeconds(nextSeconds)
    }
  }, [])

  // Session end provenance. VideoCallProvider uses these reasons to decide
  // between <CallEndedScreen />, a community redirect, or the waiting lobby.
  const sessionEndReasonRef = useRef(null)
  const leaveSentRef = useRef(false)
  const broadcastAudioCtxRef = useRef(null)
  const activeSessionIdRef = useRef(activeSessionId)
  const callInfoSessionRef = useRef(callInfo?.sessionId)
  const mountedSessionIdRef = useRef(activeSessionId ?? callInfo?.sessionId)
  const isUnmountedRef = useRef(false)
  const isRejoiningRef = useRef(false)
  const rejoinTimerRef = useRef(null)
  const attemptAutoRejoinRef = useRef(null)
  const intentionalDisconnectRef = useRef(false)
  const lastMediaPrefsRef = useRef({
    initMicOn: Boolean(callInfo?.initMicOn),
    initCamOn: Boolean(callInfo?.initCamOn),
  })
  const authToken = useSelector((s) => s.auth?.token)
  const authTokenRef = useRef(authToken)

  useEffect(() => {
    activeSessionIdRef.current = activeSessionId
  }, [activeSessionId])
  useEffect(() => {
    callInfoSessionRef.current = callInfo?.sessionId
  }, [callInfo?.sessionId])
  useEffect(() => {
    authTokenRef.current = authToken
  }, [authToken])

  // RC-03: explicit leave endpoint. sendBeacon cannot carry a Bearer header,
  // so use a keepalive fetch instead. Deduped: only the first leave wins.
  const sendExplicitLeave = useCallback(() => {
    if (leaveSentRef.current) return
    const sessionId = Number(
      activeSessionIdRef.current ?? callInfoSessionRef.current,
    )
    if (!Number.isInteger(sessionId) || sessionId <= 0) return

    leaveSentRef.current = true
    try {
      onBeforeLeaveRef.current?.()
    } catch {
      /* telemetry flush is best-effort and must never block leave */
    }
    const apiBase = (import.meta.env.VITE_API_BASE_URL || "/api").replace(
      /\/+$/,
      "",
    )
    const token = authTokenRef.current
    try {
      fetch(`${apiBase}/livekit/leave`, {
        method: "POST",
        keepalive: true,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ sessionId }),
      }).catch(() => {})
    } catch {
      /* best-effort: never block the leave UI */
    }
  }, [])

  // Close the notification AudioContext and suspend the shared WebAudio
  // context on room teardown (RC-13) so the audio thread stops working once the
  // call is over.
  useEffect(
    () => () => {
      const ctx = broadcastAudioCtxRef.current
      broadcastAudioCtxRef.current = null
      if (ctx && typeof ctx.close === "function" && ctx.state !== "closed") {
        Promise.resolve(ctx.close()).catch(() => {})
      }
      suspendSharedAudioContext()
    },
    [],
  )

  const handleRoomClosingWarning = useCallback(
    (warnSessionId, remainingSeconds) => {
      let localRemainingSeconds = null
      let driftSeconds = null

      const createDate = callInfo?.roomData?.createDate
      const duration = callInfo?.roomData?.duration
      const startDate = ensureDate(createDate)

      if (startDate && typeof duration === "number") {
        const maxSeconds = duration * 60
        const elapsed = (Date.now() - startDate.getTime()) / 1000
        localRemainingSeconds = Math.max(0, Math.round(maxSeconds - elapsed))
        driftSeconds = localRemainingSeconds - remainingSeconds
      }

      console.info("[SignalR] RoomClosingWarning received:", {
        warnSessionId,
        serverRemainingSeconds: remainingSeconds,
        localRemainingSeconds,
        driftSeconds:
          driftSeconds !== null
            ? `${driftSeconds > 0 ? "+" : ""}${driftSeconds}s`
            : "N/A",
        activeSessionId,
      })

      if (
        activeSessionId != null &&
        String(warnSessionId) === String(activeSessionId)
      ) {
        const targetMs = Date.now() + remainingSeconds * 1000
        setClosingTargetMs(targetMs)
      }
    },
    [activeSessionId, callInfo],
  )

  // Fallback: If SignalR event was missed (e.g. tab backgrounded / network drop),
  // trigger the closing warning modal locally when local remaining time is <= 300s (5 minutes).
  useEffect(() => {
    if (closingTargetMs !== null) return

    const createDate = callInfo?.roomData?.createDate
    const duration = callInfo?.roomData?.duration
    const startDate = ensureDate(createDate)
    if (!startDate || typeof duration !== "number") return

    const checkLocalWarning = () => {
      const endMs = startDate.getTime() + duration * 60 * 1000
      const remainingSeconds = (endMs - Date.now()) / 1000

      if (remainingSeconds > 0 && remainingSeconds <= 300) {
        console.info(
          "[RoomLifecycle] Local warning fallback triggered:",
          Math.round(remainingSeconds),
          "s remaining",
        )
        setClosingTargetMs(endMs)
      }
    }

    checkLocalWarning()
    const intervalId = setInterval(checkLocalWarning, 1000)
    return () => clearInterval(intervalId)
  }, [callInfo, closingTargetMs])

  useEffect(() => {
    if (closingTargetMs === null) return

    const updateRemaining = () => {
      const remaining = Math.max(
        0,
        Math.ceil((closingTargetMs - Date.now()) / 1000),
      )
      commitClosingRemainingSeconds(remaining)

      // RC-03: never disconnect client-side at 00:00. The backend closes the
      // session; forcing a local disconnect races the server and drops members
      // without a reason. Only record the expiry for the ended screen.
      if (remaining <= 0 && sessionEndReasonRef.current !== "expired") {
        sessionEndReasonRef.current = "expired"
      }
    }

    updateRemaining()
    const intervalId = setInterval(updateRemaining, 1000)
    return () => clearInterval(intervalId)
  }, [closingTargetMs, commitClosingRemainingSeconds])

  const handleJoinBreakoutRoom = useCallback(
    (subSessionId, roomName, token) => {
      console.info("[SignalR] JoinBreakoutRoom received:", {
        subSessionId,
        roomName,
      })
      dispatch(roomsApi.util.invalidateTags([{ type: "Breakout" }]))
      if (parentSessionId && subSessionId === parentSessionId) {
        sessionEndReasonRef.current = "breakout_transition"
        toast.success(
          t?.rooms?.breakoutRooms?.returnToMainSuccess ??
            "Đang quay trở lại phòng chính...",
          { id: "breakout-room-transition" },
        )
        dispatch(exitBreakout())
        dispatch(updateLivekitToken(token))
      } else {
        sessionEndReasonRef.current = "breakout_transition"
        toast.success(
          t?.rooms?.breakoutRooms?.joinedRoomSuccess
            ? `${t.rooms.breakoutRooms.joinedRoomSuccess} ${roomName || ""}`
            : `Đang di chuyển vào ${roomName || "phòng thảo luận"}...`,
          { id: "breakout-room-transition" },
        )
        dispatch(enterBreakout({ subSessionId, roomName, token }))
      }
    },
    [dispatch, parentSessionId, t],
  )

  const handleReturnToMainRoom = useCallback(
    (parentSessionIdValue, roomName, token) => {
      console.info("[SignalR] ReturnToMainRoom received:", {
        parentSessionIdValue,
        roomName,
        isBreakoutActive: isBreakoutActiveRef.current,
      })
      // Only process and notify if the participant is currently in a breakout sub-room or receiving a new token
      if (!isBreakoutActiveRef.current && !token) {
        return
      }

      sessionEndReasonRef.current = "breakout_transition"
      toast.success(
        t?.rooms?.breakoutRooms?.roomsClosedReturnMain ??
          "Phòng thảo luận đã kết thúc. Đang quay trở lại phòng chính...",
        { id: "breakout-room-transition" },
      )
      dispatch(roomsApi.util.invalidateTags([{ type: "Breakout" }]))
      dispatch(exitBreakout())
      if (token) {
        dispatch(updateLivekitToken(token))
      } else {
        const activeRoomId = roomId || callInfo?.roomId || callInfo?.roomData?.id
        const targetSessionId = parentSessionIdValue || parentSessionId || callInfo?.sessionId
        if (activeRoomId) {
          // Fetch a fresh token for the main room
          dispatch(
            livekitApi.endpoints.getLivekitToken.initiate({
              roomId: Number(activeRoomId),
              sessionId: targetSessionId ? Number(targetSessionId) : undefined,
            }),
          )
            .unwrap()
            .then((res) => {
              const freshToken = res?.participantToken || res?.token || res?.cathspeak?.participant_token
              if (freshToken) {
                dispatch(updateLivekitToken(freshToken))
              }
            })
            .catch((err) => {
              console.error("[SignalR] Failed to fetch main room token:", err)
            })
        }
      }
    },
    [dispatch, roomId, callInfo?.roomId, callInfo?.roomData?.id, callInfo?.sessionId, parentSessionId, t],
  )

  const handleBreakoutStatusChanged = useCallback(
    async (parentSessionIdValue) => {
      console.info(
        "[SignalR] BreakoutStatusChanged received:",
        parentSessionIdValue,
      )
      dispatch(
        roomsApi.util.invalidateTags([
          { type: "Breakout" },
          { type: "Breakout", id: parentSessionIdValue },
        ]),
      )

      // Only check and auto-return if this client is ACTUALLY in a breakout sub-session
      if (!isBreakoutActiveRef.current) {
        return
      }

      const targetSessionId = parentSessionIdValue || parentSessionId
      if (targetSessionId) {
        try {
          const res = await dispatch(
            roomsApi.endpoints.getBreakoutStatus.initiate(targetSessionId, {
              forceRefetch: true,
            }),
          ).unwrap()

          if (res && res.isBreakoutActive === false) {
            // Breakout is closed, ensure participant returns to main room
            handleReturnToMainRoom(targetSessionId)
          }
        } catch {
          // Ignore
        }
      }
    },
    [dispatch, parentSessionId, handleReturnToMainRoom],
  )

  const handleParticipantLeft = useCallback(
    (sessionId, accountId) => {
      console.info("[SignalR] ParticipantLeft received:", { sessionId, accountId })
      dispatch(
        roomsApi.util.invalidateTags([
          { type: "Breakout" },
          { type: "Breakout", id: sessionId },
        ]),
      )
    },
    [dispatch],
  )

  const handleBroadcastNotification = useCallback(
    (parentSessionIdValue, message) => {
      const broadcastText =
        (typeof message === "string" && message) ||
        (typeof parentSessionIdValue === "string" && parentSessionIdValue) ||
        ""
      console.info("[SignalR] BroadcastNotification received:", {
        parentSessionIdValue,
        message,
        broadcastText,
      })
      if (!broadcastText) return

      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext
        if (AudioContext) {
          const previousCtx = broadcastAudioCtxRef.current
          if (
            previousCtx &&
            typeof previousCtx.close === "function" &&
            previousCtx.state !== "closed"
          ) {
            Promise.resolve(previousCtx.close()).catch(() => {})
          }
          const ctx = new AudioContext()
          broadcastAudioCtxRef.current = ctx
          const now = ctx.currentTime
          const osc = ctx.createOscillator()
          const gain = ctx.createGain()
          osc.type = "sine"
          osc.frequency.setValueAtTime(587.33, now) // D5
          osc.frequency.exponentialRampToValueAtTime(880, now + 0.15) // A5
          gain.gain.setValueAtTime(0.2, now)
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4)
          osc.connect(gain)
          gain.connect(ctx.destination)
          osc.start(now)
          osc.stop(now + 0.4)
          osc.onended = () => {
            if (broadcastAudioCtxRef.current === ctx) {
              broadcastAudioCtxRef.current = null
            }
            if (typeof ctx.close === "function" && ctx.state !== "closed") {
              Promise.resolve(ctx.close()).catch(() => {})
            }
          }
        }
      } catch {
        /* ignore audio restriction */
      }

      const title =
        t?.rooms?.breakoutRooms?.broadcastToastTitle ?? "Thông báo từ Host"
      toast.custom(
        (toastInstance) => (
          <div
            className={`${
              toastInstance.visible ? "animate-enter" : "animate-leave"
            } flex items-center gap-4 w-[90vw] max-w-[480px] rounded-xl bg-white p-3.5 shadow-lg border border-amber-200 dark:bg-[#1A1A1A] dark:border-amber-900/40`}
          >
            <div className="bg-[#FEF5C7] border border-amber-300 rounded-full w-10 h-10 flex items-center justify-center shrink-0 dark:bg-amber-950/40 dark:border-amber-900/40">
              <Megaphone color="#F4AB1B" size={20} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-base text-amber-600 leading-tight dark:text-amber-300">
                {title}
              </p>
              <p className="text-sm text-slate-700 mt-1 break-words font-medium dark:text-neutral-200">
                {broadcastText}
              </p>
            </div>
            <IconButton
              onClick={() => toast.dismiss(toastInstance.id)}
              size="sm"
              variant="filled"
            >
              <X size={16} color="#6B7280" />
            </IconButton>
          </div>
        ),
        { duration: 12000, id: "breakout-broadcast-banner" },
      )
    },
    [t],
  )

  // Server push: host/co-host ended the live for everyone. The backend sends
  // this before it drops participants from LiveKit, so the toast lands while we
  // are still connected. The client that ended it is skipped.
  const handleSessionEnded = useCallback(
    (sessionId) => {
      console.info("[SignalR] SessionEnded received:", { sessionId })
      if (isLocalEndLive()) return
      sessionEndReasonRef.current = "host_ended"
      toast.error(
        t?.rooms?.videoCall?.participantList?.hostEndedSession ??
          "Host đã kết thúc buổi live.",
        { id: "room-ended", duration: 5000 },
      )
      try {
        lkRoom?.disconnect()
      } catch {
        /* ignore disconnect errors */
      }
    },
    [lkRoom, t],
  )

  // Server push: a host/co-host removed this user. Sent to us only, right
  // before LiveKit drops us.
  const handleParticipantKicked = useCallback(
    (sessionId, accountId, banRejoin) => {
      console.info("[SignalR] ParticipantKicked received:", {
        sessionId,
        accountId,
        banRejoin,
      })
      const myId = callInfo?.user?.accountId
      if (myId != null && String(accountId) !== String(myId)) return
      sessionEndReasonRef.current = banRejoin ? "banned" : "kicked"
      toast.error(
        t?.rooms?.videoCall?.participantList?.kickedByHost ??
          "Bạn đã bị Host mời ra khỏi phòng.",
        { id: "participant-kicked", duration: 5000 },
      )
      try {
        lkRoom?.disconnect()
      } catch {
        /* ignore disconnect errors */
      }
    },
    [callInfo, lkRoom, t],
  )

  // Consolidated signalling (RC-13): this hook no longer opens a second
  // /hubs/videochat connection. It registers the room-lifecycle events on the
  // single connection owned by useVideoChatSignalR and joins the parent/active
  // session groups on it.
  useEffect(() => {
    if (!signalRConnection) return undefined
    const handlers = {
      RoomClosingWarning: handleRoomClosingWarning,
      JoinBreakoutRoom: handleJoinBreakoutRoom,
      ReturnToMainRoom: handleReturnToMainRoom,
      BreakoutStatusChanged: handleBreakoutStatusChanged,
      ParticipantLeft: handleParticipantLeft,
      BroadcastNotification: handleBroadcastNotification,
      SessionEnded: handleSessionEnded,
      ParticipantKicked: handleParticipantKicked,
    }
    const entries = Object.entries(handlers)
    entries.forEach(([event, handler]) => signalRConnection.on(event, handler))
    return () => {
      entries.forEach(([event, handler]) => signalRConnection.off(event, handler))
    }
  }, [
    signalRConnection,
    handleRoomClosingWarning,
    handleJoinBreakoutRoom,
    handleReturnToMainRoom,
    handleBreakoutStatusChanged,
    handleParticipantLeft,
    handleBroadcastNotification,
    handleSessionEnded,
    handleParticipantKicked,
  ])

  useEffect(() => {
    if (!signalRConnection || !isSignalingConnected) return
    // Never re-join a session group after the call has ended (host-ended,
    // kicked, expired, …) — the id is stale and the reconnect would 404.
    if (sessionEndReasonRef.current) return
    const join = (rawId) => {
      const numeric = Number(rawId)
      if (!Number.isInteger(numeric) || numeric <= 0) return
      signalRConnection.invoke("JoinSession", numeric).catch(() => {})
    }
    if (parentSessionId) join(parentSessionId)
    if (activeSessionId && activeSessionId !== parentSessionId) {
      join(activeSessionId)
    }
  }, [
    signalRConnection,
    isSignalingConnected,
    activeSessionId,
    parentSessionId,
  ])

  // RC-10: one room-level listener re-applies each participant's saved volume
  // to newly subscribed audio tracks. ParticipantActionPopover unmounts when
  // closed, so it cannot do this itself.
  useEffect(() => {
    if (!lkRoom) return undefined
    const handleTrackSubscribed = (track, _publication, participant) => {
      if (!track) return
      if (track.kind != null && track.kind !== "audio") return
      applyStoredParticipantVolume(participant, track)
    }
    lkRoom.on(RoomEvent.TrackSubscribed, handleTrackSubscribed)
    return () => {
      lkRoom.off(RoomEvent.TrackSubscribed, handleTrackSubscribed)
    }
  }, [lkRoom])

  useEffect(() => {
    if (!lkRoom) return

    const clearRejoinTimer = () => {
      if (rejoinTimerRef.current) {
        clearTimeout(rejoinTimerRef.current)
        rejoinTimerRef.current = null
      }
    }

    const resolvePublicationKind = (publication) => {
      if (!publication) return null
      const kind =
        publication.kind ?? publication.track?.kind ?? publication.trackKind
      const source = publication.source
      if (source === Track.Source.Microphone || kind === Track.Kind.Audio) {
        return "mic"
      }
      if (
        source === Track.Source.Camera ||
        (kind === Track.Kind.Video &&
          source !== Track.Source.ScreenShare &&
          source !== Track.Source.ScreenShareAudio)
      ) {
        return "cam"
      }
      return null
    }

    const isLocalMediaParticipant = (participant) => {
      if (!participant) return true
      const localParticipant = lkRoom.localParticipant
      if (!localParticipant) return participant.isLocal === true
      if (participant === localParticipant || participant.isLocal === true) {
        return true
      }
      return (
        localParticipant.identity != null &&
        participant.identity === localParticipant.identity
      )
    }

    const setMediaPref = (mediaKind, enabled) => {
      if (mediaKind === "mic") {
        lastMediaPrefsRef.current = {
          ...lastMediaPrefsRef.current,
          initMicOn: enabled,
        }
      } else if (mediaKind === "cam") {
        lastMediaPrefsRef.current = {
          ...lastMediaPrefsRef.current,
          initCamOn: enabled,
        }
      }
    }

    const snapshotMediaPrefs = () => {
      const current = lastMediaPrefsRef.current
      if (!lkRoom || lkRoom.state === ConnectionState.Disconnected) {
        return current
      }
      const localParticipant = lkRoom.localParticipant
      if (!localParticipant) return current
      const next = { ...current }
      const publications =
        typeof localParticipant.trackPublications?.values === "function"
          ? Array.from(localParticipant.trackPublications.values())
          : []
      let micPublished = false
      let micUnmuted = false
      let camPublished = false
      let camUnmuted = false
      publications.forEach((publication) => {
        const mediaKind = resolvePublicationKind(publication)
        if (!mediaKind) return
        const muted =
          publication?.isMuted === true ||
          publication?.track?.isMuted === true
        if (mediaKind === "mic") {
          micPublished = true
          if (!muted) micUnmuted = true
        } else {
          camPublished = true
          if (!muted) camUnmuted = true
        }
      })
      if (micPublished) {
        next.initMicOn = micUnmuted
      } else if (typeof localParticipant.isMicrophoneEnabled === "boolean") {
        const isOwnProperty = Object.prototype.hasOwnProperty.call(
          localParticipant,
          "isMicrophoneEnabled",
        )
        if (isOwnProperty || localParticipant.isMicrophoneEnabled === true) {
          next.initMicOn = localParticipant.isMicrophoneEnabled
        }
      }
      if (camPublished) {
        next.initCamOn = camUnmuted
      } else if (typeof localParticipant.isCameraEnabled === "boolean") {
        const isOwnProperty = Object.prototype.hasOwnProperty.call(
          localParticipant,
          "isCameraEnabled",
        )
        if (isOwnProperty || localParticipant.isCameraEnabled === true) {
          next.initCamOn = localParticipant.isCameraEnabled
        }
      }
      lastMediaPrefsRef.current = next
      return next
    }

    const handleLocalMediaEvent = (action, publication, participant) => {
      if (!lkRoom || lkRoom.state === ConnectionState.Disconnected) return
      if (!isLocalMediaParticipant(participant)) return
      const mediaKind = resolvePublicationKind(publication)
      if (!mediaKind) return
      if (action === "unpublished" || action === "muted") {
        setMediaPref(mediaKind, false)
        return
      }
      const muted =
        publication?.isMuted === true || publication?.track?.isMuted === true
      setMediaPref(mediaKind, action === "unmuted" ? true : !muted)
    }
    const handleLocalTrackPublished = (publication, participant) =>
      handleLocalMediaEvent("published", publication, participant)
    const handleLocalTrackUnpublished = (publication, participant) =>
      handleLocalMediaEvent("unpublished", publication, participant)
    const handleTrackMuted = (publication, participant) =>
      handleLocalMediaEvent("muted", publication, participant)
    const handleTrackUnmuted = (publication, participant) =>
      handleLocalMediaEvent("unmuted", publication, participant)

    const finalizeDisconnect = (reason, endedByThisClient, { skipExplicitLeave = false } = {}) => {
      clearRejoinTimer()
      isRejoiningRef.current = false
      toast.dismiss("livekit-auto-rejoin")

      const endReason = sessionEndReasonRef.current
      dispatch(leaveCall())
      dispatch(roomsApi.util.invalidateTags(["Rooms"]))
      const navigateFn = getNavigate()
      const locationObj = getLocation()
      if (!locationObj || !locationObj.pathname.includes("/meet/")) return

      const startDate = ensureDate(callInfo?.roomData?.createDate)
      const duration = callInfo?.roomData?.duration
      const latestClosingSeconds = closingRemainingSecondsRef.current
      const timeExpired =
        endReason === "expired" ||
        (latestClosingSeconds !== null && latestClosingSeconds <= 0) ||
        (startDate &&
          typeof duration === "number" &&
          Date.now() >= startDate.getTime() + duration * 60 * 1000)

      if (timeExpired) {
        sessionEndReasonRef.current = "expired"
        navigateFn(getCommunityPath(language), { replace: true })
        toast.error(
          t?.rooms?.callEnded?.expiredToast ??
            "Cuộc gọi đã kết thúc do hết thời lượng phòng",
          { id: "room-ended" },
        )
        return
      }

      if (
        endReason === "duplicate_identity" ||
        reason === DisconnectReason.DUPLICATE_IDENTITY
      ) {
        sessionEndReasonRef.current = "duplicate_identity"
        toast.error(
          t?.rooms?.videoCall?.provider?.duplicateIdentity ??
            "Tài khoản của bạn vừa đăng nhập ở một thiết bị khác. Phiên này đã kết thúc.",
          { id: "duplicate-identity", duration: 6000 },
        )
        navigateFn(getCommunityPath(language), { replace: true })
        return
      }

      if (
        endReason === "kicked" ||
        endReason === "banned" ||
        reason === DisconnectReason.PARTICIPANT_REMOVED
      ) {
        // Same id as SignalR ParticipantKicked so the two sources never
        // double-toast the same removal.
        toast.error(
          t?.rooms?.videoCall?.participantList?.kickedByHost ??
            (endReason === "banned"
              ? "Bạn đã bị cấm khỏi phòng này."
              : "Bạn đã bị Host mời ra khỏi phòng."),
          { id: "participant-kicked", duration: 5000 },
        )
        navigateFn(getCommunityPath(language), { replace: true })
        return
      }

      const endedByHost =
        !endedByThisClient &&
        (reason === DisconnectReason.ROOM_DELETED ||
          reason === DisconnectReason.ROOM_CLOSED ||
          endReason === "host_ended")
      if (endedByHost) {
        sessionEndReasonRef.current = "host_ended"
        // Host/co-host ended the live for everyone: the backend deleted the
        // room, so this disconnect is the members' only signal. Keep them on
        // /meet/:id and let VideoCallProvider render <CallEndedScreen />.
        toast.error(
          t?.rooms?.videoCall?.participantList?.hostEndedSession ??
            "Host đã kết thúc buổi live.",
          { id: "room-ended", duration: 5000 },
        )
        navigateFn(locationObj.pathname, {
          replace: true,
          state: { callEnded: true, reason: "ended" },
        })
        return
      }

      if (skipExplicitLeave) {
        sessionEndReasonRef.current = "connection_lost"
        return
      }

      // Voluntary leave: report it explicitly so the participant cache and the
      // session row close immediately instead of waiting for the worker.
      if (!sessionEndReasonRef.current) {
        sessionEndReasonRef.current = "voluntary"
      }
      if (sessionEndReasonRef.current === "voluntary") {
        sendExplicitLeave()
      }
    }

    const attemptAutoRejoin = async (reason) => {
      if (isRejoiningRef.current || isUnmountedRef.current) return
      const targetRoomId =
        callInfo?.apiRoomId ?? (Number(roomId) > 0 ? Number(roomId) : null)
      const targetSessionId = Number(
        activeSessionIdRef.current ?? callInfoSessionRef.current,
      )
      const hasValidSession = Number.isInteger(targetSessionId) && targetSessionId > 0
      if (!targetRoomId && !hasValidSession) {
        finalizeDisconnect(reason, false, { skipExplicitLeave: true })
        return
      }

      isRejoiningRef.current = true
      setRejoinExhausted(false)
      const preservedMediaPrefs = snapshotMediaPrefs()
      try {
        onAutoRejoinRef.current?.()
      } catch {
        /* telemetry callback must never block auto-rejoin */
      }
      toast.loading(
        t?.rooms?.videoCall?.reconnecting ??
          "Mất kết nối tạm thời. Đang tự động kết nối lại...",
        { id: "livekit-auto-rejoin" },
      )

      const shouldPreDisconnect =
        reason === "signal_stalled" ||
        lkRoom.state === ConnectionState.SignalReconnecting ||
        (reason === "manual" && lkRoom.state !== ConnectionState.Connected)
      if (shouldPreDisconnect) {
        intentionalDisconnectRef.current = true
        try {
          await lkRoom.disconnect?.()
        } catch {
          /* ignore disconnect errors before reconnect */
        } finally {
          intentionalDisconnectRef.current = false
        }
        if (isUnmountedRef.current || sessionEndReasonRef.current) {
          toast.dismiss("livekit-auto-rejoin")
          isRejoiningRef.current = false
          return
        }
      }

      const waitDelay = (ms) =>
        new Promise((resolve) => {
          clearRejoinTimer()
          rejoinTimerRef.current = setTimeout(() => {
            rejoinTimerRef.current = null
            resolve()
          }, ms)
        })

      const waitForConnectedOrUnmount = (timeoutMs) =>
        new Promise((resolve) => {
          if (
            isUnmountedRef.current ||
            sessionEndReasonRef.current ||
            lkRoom.state === ConnectionState.Connected
          ) {
            resolve(true)
            return
          }

          let settled = false
          const finish = (connected) => {
            if (settled) return
            settled = true
            clearRejoinTimer()
            lkRoom.off?.(RoomEvent.Connected, onConnected)
            lkRoom.off?.(RoomEvent.ConnectionStateChanged, onStateChanged)
            resolve(connected)
          }

          const onConnected = () => finish(true)
          const onStateChanged = (nextState) => {
            if (nextState === ConnectionState.Connected) finish(true)
          }

          lkRoom.on?.(RoomEvent.Connected, onConnected)
          lkRoom.on?.(RoomEvent.ConnectionStateChanged, onStateChanged)

          clearRejoinTimer()
          rejoinTimerRef.current = setTimeout(() => {
            rejoinTimerRef.current = null
            finish(
              isUnmountedRef.current ||
                lkRoom.state === ConnectionState.Connected,
            )
          }, timeoutMs)
        })

      let terminalFailure = false
      for (let attempt = 0; attempt < MAX_AUTO_REJOIN_ATTEMPTS; attempt++) {
        const backoffMs =
          reason === "manual" && attempt === 0
            ? 0
            : (AUTO_REJOIN_BACKOFF_MS[attempt] ?? 4000)
        await waitDelay(backoffMs)
        if (isUnmountedRef.current || sessionEndReasonRef.current) {
          toast.dismiss("livekit-auto-rejoin")
          isRejoiningRef.current = false
          return
        }
        if (lkRoom.state === ConnectionState.Connected) {
          toast.dismiss("livekit-auto-rejoin")
          isRejoiningRef.current = false
          return
        }

        try {
          const tokenReq = {}
          if (targetRoomId) tokenReq.roomId = Number(targetRoomId)
          if (hasValidSession) tokenReq.sessionId = targetSessionId

          const res = await dispatch(
            livekitApi.endpoints.getLivekitToken.initiate(tokenReq),
          ).unwrap()

          const freshToken =
            res?.participantToken ||
            res?.token ||
            res?.cathspeak?.participant_token
          const freshSessionId = Number(
            res?.sessionId ?? res?.cathspeak?.session_id,
          )
          const freshServerUrl =
            res?.serverUrl || res?.server_url || res?.cathspeak?.server_url

          if (freshToken && !isUnmountedRef.current && !sessionEndReasonRef.current) {
            const sessionChanged =
              Number.isInteger(freshSessionId) &&
              freshSessionId > 0 &&
              String(freshSessionId) !== String(activeSessionIdRef.current)

            if (sessionChanged) {
              dispatch(
                updateLivekitSession({
                  livekitToken: freshToken,
                  sessionId: freshSessionId,
                  serverUrl: freshServerUrl,
                  initMicOn: preservedMediaPrefs.initMicOn,
                  initCamOn: preservedMediaPrefs.initCamOn,
                }),
              )
            } else {
              dispatch(updateLivekitToken(freshToken))
            }

            // Wait for LiveKitRoom to actually reach Connected (or remount on
            // sessionId change). Without this check, a silent room.connect()
            // failure leaves a zombie UI stuck on "Đang kết nối...".
            const reconnected = await waitForConnectedOrUnmount(
              REJOIN_CONNECT_TIMEOUT_MS,
            )
            if (
              reconnected ||
              isUnmountedRef.current ||
              sessionEndReasonRef.current
            ) {
              toast.dismiss("livekit-auto-rejoin")
              isRejoiningRef.current = false
              return
            }

            console.warn(
              `[RoomLifecycle] Auto-rejoin attempt ${attempt + 1}/${MAX_AUTO_REJOIN_ATTEMPTS} timed out waiting for LiveKit Connected`,
            )
          }
        } catch (err) {
          const status = err?.status ?? err?.originalStatus
          console.warn(
            `[RoomLifecycle] Auto-rejoin attempt ${attempt + 1}/${MAX_AUTO_REJOIN_ATTEMPTS} failed:`,
            err,
          )
          if (typeof status === "number" && TERMINAL_TOKEN_STATUSES.has(status)) {
            terminalFailure = true
            break
          }
        }
      }

      if (isUnmountedRef.current || sessionEndReasonRef.current) {
        toast.dismiss("livekit-auto-rejoin")
        isRejoiningRef.current = false
        return
      }

      toast.dismiss("livekit-auto-rejoin")
      isRejoiningRef.current = false
      if (terminalFailure) {
        toast.error(
          t?.rooms?.videoCall?.reconnectFailed ??
            "Không thể tự động kết nối lại phòng gọi. Vui lòng thử vào lại.",
          { id: "livekit-rejoin-failed", duration: 5000 },
        )
        finalizeDisconnect(reason, false, { skipExplicitLeave: true })
        return
      }
      setRejoinExhausted(true)
    }

    let signalStallTimer = null
    const clearSignalStallTimer = () => {
      if (signalStallTimer) {
        clearTimeout(signalStallTimer)
        signalStallTimer = null
      }
    }

    const handleConnected = () => {
      clearRejoinTimer()
      clearSignalStallTimer()
      isRejoiningRef.current = false
      intentionalDisconnectRef.current = false
      snapshotMediaPrefs()
      setRejoinExhausted(false)
      toast.dismiss("livekit-auto-rejoin")
    }

    const handleConnectionStateChanged = (state) => {
      if (state === ConnectionState.SignalReconnecting) {
        clearSignalStallTimer()
        signalStallTimer = setTimeout(() => {
          signalStallTimer = null
          if (
            !isUnmountedRef.current &&
            !sessionEndReasonRef.current &&
            lkRoom.state === ConnectionState.SignalReconnecting
          ) {
            console.warn(
              "[RoomLifecycle] LiveKit stuck in SignalReconnecting — triggering auto-rejoin",
            )
            void attemptAutoRejoin("signal_stalled")
          }
        }, SIGNAL_STALL_TIMEOUT_MS)
        return
      }
      clearSignalStallTimer()
      if (state === ConnectionState.Connected) {
        handleConnected()
      }
    }

    const handleForegroundResume = () => {
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      ) {
        return
      }
      if (
        !isUnmountedRef.current &&
        !sessionEndReasonRef.current &&
        lkRoom.state === ConnectionState.Disconnected
      ) {
        void attemptAutoRejoin("foreground_resume")
      }
    }

    const handleDisconnected = (reason) => {
      clearSignalStallTimer()
      // The client that tapped "End live" already got its own success toast.
      const endedByThisClient = consumeLocalEndLive()
      if (endedByThisClient && !sessionEndReasonRef.current) {
        sessionEndReasonRef.current = "host_ended"
      }

      const endReason = sessionEndReasonRef.current
      if (endReason === "breakout_transition") {
        return
      }

      if (
        !endedByThisClient &&
        !endReason &&
        ((intentionalDisconnectRef.current &&
          reason === DisconnectReason.CLIENT_INITIATED) ||
          (isRejoiningRef.current && !isTerminalDisconnectReason(reason)))
      ) {
        return
      }

      const isRecoverable =
        !endedByThisClient &&
        !endReason &&
        !isTerminalDisconnectReason(reason)

      if (isRecoverable) {
        console.warn(
          "[RoomLifecycle] Recoverable LiveKit disconnect detected — attempting auto-rejoin:",
          { reason },
        )
        void attemptAutoRejoin(reason)
        return
      }

      finalizeDisconnect(reason, endedByThisClient)
    }

    attemptAutoRejoinRef.current = attemptAutoRejoin
    lkRoom.on(RoomEvent.Connected, handleConnected)
    lkRoom.on(RoomEvent.ConnectionStateChanged, handleConnectionStateChanged)
    lkRoom.on(RoomEvent.Disconnected, handleDisconnected)
    lkRoom.on(RoomEvent.LocalTrackPublished, handleLocalTrackPublished)
    lkRoom.on(RoomEvent.LocalTrackUnpublished, handleLocalTrackUnpublished)
    lkRoom.on(RoomEvent.TrackMuted, handleTrackMuted)
    lkRoom.on(RoomEvent.TrackUnmuted, handleTrackUnmuted)
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", handleForegroundResume)
    }
    if (typeof window !== "undefined") {
      window.addEventListener("online", handleForegroundResume)
    }
    return () => {
      clearSignalStallTimer()
      attemptAutoRejoinRef.current = null
      intentionalDisconnectRef.current = false
      lkRoom.off(RoomEvent.Connected, handleConnected)
      lkRoom.off(RoomEvent.ConnectionStateChanged, handleConnectionStateChanged)
      lkRoom.off(RoomEvent.Disconnected, handleDisconnected)
      lkRoom.off(RoomEvent.LocalTrackPublished, handleLocalTrackPublished)
      lkRoom.off(RoomEvent.LocalTrackUnpublished, handleLocalTrackUnpublished)
      lkRoom.off(RoomEvent.TrackMuted, handleTrackMuted)
      lkRoom.off(RoomEvent.TrackUnmuted, handleTrackUnmuted)
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleForegroundResume)
      }
      if (typeof window !== "undefined") {
        window.removeEventListener("online", handleForegroundResume)
      }
    }
  }, [lkRoom, dispatch, language, t, callInfo, roomId, sendExplicitLeave])

  useEffect(() => {
    return () => {
      if (rejoinTimerRef.current) {
        clearTimeout(rejoinTimerRef.current)
        rejoinTimerRef.current = null
      }
    }
  }, [lkRoom])

  const manualRejoin = useCallback(() => {
    if (!isUnmountedRef.current && !sessionEndReasonRef.current) {
      void attemptAutoRejoinRef.current?.("manual")
    }
  }, [])

  // Explicit leave on tab close / unload and on hook unmount. Host-ended,
  // kicked, banned, expired, duplicate-identity and breakout-transition paths
  // never hit the leave endpoint.
  useEffect(() => {
    isUnmountedRef.current = false
    const mountedSessionId =
      activeSessionIdRef.current ??
      callInfoSessionRef.current ??
      mountedSessionIdRef.current
    if (typeof window === "undefined") return undefined

    const handlePageHide = (event) => {
      // Mobile Safari / bfcache fires pagehide with persisted=true when the
      // user switches apps or locks the screen without closing the tab.
      // Closing the DB session here splits the room (RC-2B).
      if (event?.persisted) {
        return
      }
      sendExplicitLeave()
    }

    const handlePageShow = () => {
      // If the page returned from bfcache/background, allow a future real leave.
      leaveSentRef.current = false
    }

    window.addEventListener("pagehide", handlePageHide)
    window.addEventListener("pageshow", handlePageShow)
    return () => {
      isUnmountedRef.current = true
      if (rejoinTimerRef.current) {
        clearTimeout(rejoinTimerRef.current)
        rejoinTimerRef.current = null
      }
      toast.dismiss("livekit-auto-rejoin")
      window.removeEventListener("pagehide", handlePageHide)
      window.removeEventListener("pageshow", handlePageShow)

      const latestVideoCall = store.getState?.()?.videoCall
      const isCallStillActive = Boolean(
        latestVideoCall?.isInCall && latestVideoCall?.livekitToken,
      )
      const isBreakoutSwap =
        isCallStillActive &&
        latestVideoCall?.callInfo?.sessionId != null &&
        mountedSessionId != null &&
        String(latestVideoCall.callInfo.sessionId) !== String(mountedSessionId)

      if (isBreakoutSwap) {
        sessionEndReasonRef.current = "breakout_transition"
        return
      }

      // React StrictMode dev double-mount, Vite HMR, or any remount while Redux
      // still holds an active call must NOT send POST /api/livekit/leave.
      if (isCallStillActive) {
        return
      }

      const reason = sessionEndReasonRef.current
      if (!reason || reason === "voluntary") {
        sendExplicitLeave()
      }
    }
  }, [sendExplicitLeave, store])

  return {
    closingRemainingSeconds,
    closingRemainingSecondsRef,
    rejoinExhausted,
    manualRejoin,
  }
}
