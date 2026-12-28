import React, { useState, useCallback, useEffect, useRef, useMemo } from "react"
import { useParams, useLocation, useNavigate, Navigate } from "react-router-dom"
import { useSelector, useDispatch } from "react-redux"
import { useMaybeRoomContext } from "@livekit/components-react"
import { ConnectionState, RoomEvent } from "livekit-client"
import { toast } from "react-hot-toast"
import { useAuth } from "@/features/auth"
import { useGetUserProfileQuery } from "@/store/api/userApi"
import { useGetLivekitTokenMutation } from "@/store/api/livekitApi"
import {
  useGetRoomByIdQuery,
  RoomLobbyScreen,
  useMediaPreview,
  useDeviceSelection,
} from "@/features/rooms"
import {
  useVerifyJoinRoomMutation,
  roomsApi,
  useGetRoomStateQuery,
} from "@/store/api/roomsApi"
import {
  useGetClassDetailQuery,
  useGetStudentClassDetailQuery,
  useJoinClassRoomMutation,
  useJoinStudentClassRoomMutation,
} from "@/store/api/coursesApi"
import { useRoleOverride } from "@/features/courses/components/RoleSwitcher"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getCommunityLang } from "@/shared/utils/navigation"
import {
  enterCall,
  setPiP,
  leaveCall,
  enterBreakout,
} from "@/store/slices/videoCallSlice"
import { unlockAudioContext } from "@/shared/utils/audioUnlockUtils"
import SwitchCallModal from "@/features/video-call/components/SwitchCallModal"
import {
  pingActiveCall,
  requestLeaveActiveCall,
} from "@/features/video-call/services/callBroadcastChannel"
import VideoCallLoading from "../components/VideoCallLoading"
import RoomNotFoundScreen from "../components/RoomNotFoundScreen"
import PasswordScreen from "../components/PasswordScreen"
import CallEndedScreen from "../components/CallEndedScreen"
import { PreJoinWaitingGate } from "../components/waiting/PreJoinWaitingGate"
import VideoCallErrorBoundary from "@/shared/components/VideoCallErrorBoundary"
import { isRoomExpired } from "@/shared/utils/dateUtils"
import { isRoomHost } from "@/features/video-call/utils/roomTypeHelpers"
import {
  extractEgressProfileFromJwt,
  normalizeEgressProfile,
  normalizeMediaFlags,
} from "@/features/video-call/utils/callPolicy"
import { useGlobalVideoCall } from "./videoCallContext"

const formatRoomFull = (template, max) =>
  template.replaceAll("{{max}}", String(max))

/**
 * Phases:
 *  - "verifying"         : Checking if user has access to a private room
 *  - "password-required" : Private room, no grant — user must enter password
 *  - "waiting"           : Room loaded, showing RoomLobbyScreen with media preview
 *  - "joining"           : User clicked "Join Now", fetching LiveKit token
 *  - "in-call"           : Token acquired, delegated to GlobalVideoCallProvider
 */
export const VideoCallProvider = ({ children }) => {
  const { id: roomId, lang } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const { t, language } = useLanguage()

  const { user } = useAuth()
  const { isCallReady } = useGlobalVideoCall()
  const lkRoom = useMaybeRoomContext()

  // RC-03: during a network drop LiveKit enters Reconnecting and stale
  // session-bound requests would fire spurious 404s. Derive the flag from the
  // room's current state and keep it live via the connection event.
  const [isReconnectFlagSet, setIsReconnectFlagSet] = useState(false)
  const isReconnecting =
    lkRoom?.state != null
      ? lkRoom.state === ConnectionState.Reconnecting
      : isReconnectFlagSet

  useEffect(() => {
    if (!lkRoom || typeof lkRoom.on !== "function") return undefined
    const syncConnectionState = (state) =>
      setIsReconnectFlagSet(state === ConnectionState.Reconnecting)
    lkRoom.on(RoomEvent.ConnectionStateChanged, syncConnectionState)
    return () => {
      lkRoom.off(RoomEvent.ConnectionStateChanged, syncConnectionState)
    }
  }, [lkRoom])

  const isClassRoom = roomId && roomId.startsWith("class-")
  const isLearningPathRoom = Boolean(
    (roomId && (roomId.startsWith("lp_") || roomId.startsWith("lp-"))) ||
      location.state?.isLearningPath ||
      new URLSearchParams(location.search).get("isLearningPath") === "true",
  )
  const isNumericRoomId = !isNaN(Number(roomId)) && Number(roomId) > 0

  // Check if there's already an active global call for this room BEFORE running
  // direct-URL expiration checks (server policy: active occupants in overtime
  // rooms are never kicked).
  const { isInCall, callInfo } = useSelector((s) => s.videoCall)
  const isReturningToCall =
    isInCall && callInfo?.roomId && String(callInfo.roomId) === String(roomId)

  // ── Room Expiration Check for Direct URL Access ──
  const { data: rawRoomData, isLoading: isLoadingRoomDataCheck } =
    useGetRoomByIdQuery(roomId, {
      skip:
        !roomId ||
        !user ||
        isClassRoom ||
        isLearningPathRoom ||
        !isNumericRoomId ||
        isReturningToCall,
    })

  const currentRoomObj = rawRoomData?.data || rawRoomData

  useEffect(() => {
    if (isReturningToCall || isInCall) return
    if (!currentRoomObj || isLoadingRoomDataCheck) return

    if (isRoomExpired(currentRoomObj)) {
      toast.error(
        t?.rooms?.callEnded?.expiredToast ||
          "Cuộc gọi đã kết thúc do hết thời lượng phòng",
      )
      const communityLang = getCommunityLang(language)
      navigate(`/${communityLang}/community`, { replace: true })
    }
  }, [
    isReturningToCall,
    isInCall,
    currentRoomObj,
    isLoadingRoomDataCheck,
    language,
    navigate,
    t,
  ])

  // If returning to an active call, exit PiP and render children directly.
  // The global provider already has LiveKitRoom + context running.
  useEffect(() => {
    if (isReturningToCall) {
      dispatch(setPiP(false))
    }
  }, [isReturningToCall, dispatch])

  if (isReturningToCall) {
    if (!isCallReady || !lkRoom) {
      return (
        <VideoCallErrorBoundary>
          <VideoCallLoading
            message={
              t?.rooms?.videoCall?.provider?.connecting ?? "Connecting..."
            }
          />
        </VideoCallErrorBoundary>
      )
    }
    return (
      <VideoCallErrorBoundary>
        {children}
      </VideoCallErrorBoundary>
    )
  }

  // Otherwise, render the normal waiting → joining → in-call flow
  return (
    <VideoCallErrorBoundary>
      <VideoCallProviderInner roomId={roomId} lang={lang} isReconnecting={isReconnecting}>
        {children}
      </VideoCallProviderInner>
    </VideoCallErrorBoundary>
  )
}

// ─── Inner provider (only rendered for new calls, not returns) ──────────
const VideoCallProviderInner = ({ children, roomId, lang, isReconnecting = false }) => {
  const location = useLocation()
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const { t, language } = useLanguage()

  const { isInCall, callInfo } = useSelector((s) => s.videoCall)

  // Detect if user arrived from queue match
  const fromQueue = location.state?.fromQueue === true

  // AI sessions are flagged via navigation state (set in RoomsPage).
  const isAISession = location.state?.isAISession === true

  // Phase state machine — skip waiting if from queue, or go to ended if returned from call
  const endedOnArrival =
    location.state?.callEnded === true ||
    location.state?.sessionEndReason === "host_ended" ||
    location.state?.reason === "host_ended"
  const [phase, setPhase] = useState(
    endedOnArrival ? "ended" : fromQueue ? "joining" : "verifying",
  )

  // Sync phase if location.state updates after initial mount (e.g., when ending a call)
  useEffect(() => {
    const shouldEnd =
      location.state?.callEnded === true ||
      location.state?.sessionEndReason === "host_ended" ||
      location.state?.reason === "host_ended"
    if (shouldEnd) {
      setPhase("ended")
    } else if (phase === "ended") {
      verifyTriggered.current = false
      setPhase(fromQueue ? "joining" : "verifying")
    }
  }, [
    location.state?.callEnded,
    location.state?.sessionEndReason,
    location.state?.reason,
    phase,
    fromQueue,
  ])

  // Preload the lazy GlobalCallContent chunk while the user is in the waiting
  // screen or joining so it mounts immediately when <LiveKitRoom> connects.
  useEffect(() => {
    if (phase === "waiting" || phase === "joining") {
      import("./GlobalCallContent").catch(() => {})
    }
  }, [phase])

  // If the active call ends (or user leaves), phase returns to "waiting" lobby
  useEffect(() => {
    if (!isInCall && phase === "in-call") {
      setPhase("waiting")
    }
  }, [isInCall, phase])

  const [showSwitchModal, setShowSwitchModal] = useState(false)
  const [pendingJoinArgs, setPendingJoinArgs] = useState(null)

  // Password verification state
  const [passwordError, setPasswordError] = useState("")
  const [verifyJoinRoom, { isLoading: isVerifying }] =
    useVerifyJoinRoomMutation()

  const { isAuthenticated, user: authUser } = useAuth()
  const { isTeacher: isRoleTeacher, isRoleResolved } = useRoleOverride()

  // --- User data ---
  const { data: userData, isLoading: isLoadingUser } = useGetUserProfileQuery(
    undefined,
    { skip: !isAuthenticated },
  )
  // Fallback to cached Redux auth user so a transient /api/user-profile error
  // never bounces an authenticated caller back to login.
  const user = userData?.data ?? userData ?? authUser ?? null

  const isClassRoom = roomId && roomId.startsWith("class-")
  const classId = isClassRoom ? roomId.replace("class-", "") : null
  const isLearningPathRoom = Boolean(
    (roomId && (roomId.startsWith("lp_") || roomId.startsWith("lp-"))) ||
      location.state?.isLearningPath ||
      new URLSearchParams(location.search).get("isLearningPath") === "true",
  )
  const isNumericRoomId = !isNaN(Number(roomId)) && Number(roomId) > 0

  const learningPathTokenRef = useRef(
    location.state?.livekitToken ||
      new URLSearchParams(location.search).get("token") ||
      null,
  )
  const learningPathServerUrlRef = useRef(
    location.state?.livekitServerUrl || null,
  )
  const learningPathSessionIdRef = useRef(
    location.state?.sessionId ||
      new URLSearchParams(location.search).get("sessionId") ||
      null,
  )
  const learningPathEgressProfileRef = useRef(
    location.state?.egressProfile ?? location.state?.egress_profile ?? null,
  )
  const learningPathHighQualityRef = useRef(
    location.state?.highQuality ?? location.state?.high_quality ?? null,
  )
  const learningPathMediaFlagsRef = useRef(
    location.state?.mediaFlags ?? location.state?.media_flags ?? null,
  )
  const learningPathTelemetryConfigRef = useRef(
    location.state?.telemetryConfig ?? location.state?.telemetry_config ?? null,
  )

  // RC-08: signed invite links and legacy passwords must never stay in the
  // address bar (referrer leaks, screenshots, chat previews). Read them once on
  // mount and scrub the URL immediately; keep the values in refs.
  const inviteTokenRef = useRef(null)
  const passwordRef = useRef(null)
  const credentialsScrubbedRef = useRef(false)
  // Queue state is cleared right before auto-join, so keep the matched session
  // id in a ref for the token request (RC-01).
  const queueSessionIdRef = useRef(null)

  useEffect(() => {
    if (credentialsScrubbedRef.current) return
    credentialsScrubbedRef.current = true
    if (typeof window === "undefined") return

    const params = new URLSearchParams(location.search)
    const invite = params.get("invite")
    const pwd = params.get("pwd")
    if (invite) inviteTokenRef.current = invite
    if (pwd) passwordRef.current = pwd
    if (!invite && !pwd) return

    params.delete("invite")
    params.delete("pwd")
    const query = params.toString()
    window.history.replaceState(
      window.history.state,
      "",
      `${location.pathname}${query ? `?${query}` : ""}${location.hash || ""}`,
    )
  }, [location.hash, location.pathname, location.search])

  // Check active role override (student mode vs teacher mode).
  const isTeacher = isRoleResolved
    ? !!isRoleTeacher
    : user
      ? !!user.isTeacher
      : false

  // --- Class room detail ---
  const {
    data: teacherClassResponse,
    isLoading: isLoadingTeacherClass,
    error: teacherClassError,
  } = useGetClassDetailQuery(classId, {
    skip: !isClassRoom || !user || !isTeacher,
  })

  const {
    data: studentClassResponse,
    isLoading: isLoadingStudentClass,
    error: studentClassError,
  } = useGetStudentClassDetailQuery(classId, {
    skip: !isClassRoom || !user || isTeacher,
  })

  const classResponse = isTeacher ? teacherClassResponse : studentClassResponse
  const isLoadingClass = isTeacher
    ? isLoadingTeacherClass
    : isLoadingStudentClass
  const classError = isTeacher ? teacherClassError : studentClassError
  const classData = classResponse?.data || classResponse

  // C9 pre-join: classData.studentCount is the enrolled/seat count, not who is
  // in the room now. Resolve the numeric room id first so the pre-join screen
  // can read the live participant count (0 until the room detail arrives)
  // instead of showing "+3 / 3 đang ở đây" for an empty room.
  const apiRoomId = isClassRoom
    ? Number(classData?.roomId) > 0
      ? Number(classData.roomId)
      : null
    : Number(roomId) > 0
      ? Number(roomId)
      : null

  const { data: classRoomLiveData } = useGetRoomByIdQuery(apiRoomId, {
    skip: !isClassRoom || !apiRoomId || isReconnecting,
  })
  const classRoomLiveCount =
    classRoomLiveData?.data?.currentParticipantCount ??
    classRoomLiveData?.currentParticipantCount ??
    0

  // --- Room data (fetched by roomId from URL) ---
  const isRoomQuerySkipped =
    !roomId || !user || isClassRoom || (!isNumericRoomId && isLearningPathRoom)
  const {
    data: rawRoom,
    isLoading: isLoadingRoom,
    error: roomError,
  } = useGetRoomByIdQuery(roomId, {
    skip: isRoomQuerySkipped,
  })

  // Map class or learning-path details to the room structure expected by video call features
  const room = useMemo(() => {
    if (isClassRoom) {
      if (!classData) return null
      return {
        id: roomId,
        name: classData.name || classData.title || "Untitled Class",
        topic:
          classData.courseName || classData.courseTitle || "Classroom Session",
        privacy: "Public",
        hasPassword: false,
        maxParticipants: classData.slots || 10,
        currentParticipantCount: classRoomLiveCount,
        isClassRoom: true,
        classId: classId,
        creatorId:
          classData.teacherId ||
          classData.instructorId ||
          classData.teacher?.id ||
          classData.teacher?.accountId,
      }
    }
    if (isLearningPathRoom && (!rawRoom || roomError)) {
      const searchParams = new URLSearchParams(location.search)
      return {
        id: roomId,
        name: "Lộ trình học AI",
        topic: searchParams.get("topicTitle") || "Luyện nói lộ trình AI",
        privacy: "Public",
        hasPassword: false,
        maxParticipants: 2,
        currentParticipantCount: 1,
        isLearningPath: true,
        creatorId: user?.accountId,
      }
    }
    return rawRoom?.data || rawRoom
  }, [
    isClassRoom,
    isLearningPathRoom,
    classData,
    rawRoom,
    roomId,
    classId,
    user?.accountId,
    classRoomLiveCount,
    roomError,
    location.search,
  ])

  const isLoadingRoomData = isClassRoom
    ? isLoadingClass
    : isLearningPathRoom && !isNumericRoomId
      ? false
      : isLoadingRoom
  const errorRoomData = isClassRoom
    ? classError
    : isLearningPathRoom && !isNumericRoomId
      ? null
      : roomError

  // Ticket 04: apiRoomId (resolved above) is the cath-api RoomId used by the
  // waiting/approval endpoints; class rooms expose it as classData.roomId
  // (distinct from the URL "class-{id}").

  // Ticket 04: pre-join approval gate state, read from the RoomState cache.
  const { data: roomStateData } = useGetRoomStateQuery(apiRoomId, {
    skip: !apiRoomId || isReconnecting,
  })
  const roomStatePayload = roomStateData?.data ?? roomStateData
  const requireApproval = roomStatePayload?.settings?.requireApproval ?? false
  const isViewerCoHost = roomStatePayload?.coHost?.isCoHost === true
  const isHost = isRoomHost(room, user?.accountId)
  // Once admitted, don't re-open the approval gate on the follow-up join.
  const approvalAdmittedRef = useRef(false)

  // --- Device Selection ---
  const deviceSelection = useDeviceSelection()

  // --- Media Preview (for waiting screen) ---
  const {
    micOn,
    cameraOn,
    localStream,
    lkVideoTrack,
    toggleMic: hookToggleMic,
    toggleCamera: hookToggleCamera,
    stopAllPreviewTracks,
  } = useMediaPreview({
    audioDeviceId: deviceSelection.selectedMic,
    videoDeviceId: deviceSelection.selectedCamera,
  })

  const toggleMic = async () => {
    await hookToggleMic()
  }

  const toggleCamera = async () => {
    await hookToggleCamera()
  }

  // --- LiveKit token mutation ---
  const [getLivekitToken] = useGetLivekitTokenMutation()
  const [joinClassRoom] = useJoinClassRoomMutation()
  const [joinStudentClassRoom] = useJoinStudentClassRoomMutation()

  // Room full check
  const currentParticipantCount = room?.currentParticipantCount ?? 0
  const maxParticipants = room?.maxParticipants ?? null
  const isRoomFull =
    maxParticipants !== null && currentParticipantCount >= maxParticipants

  // --- Cleanup media preview tracks when transitioning to in-call ---
  const cleanupMediaPreview = useCallback(async () => {
    if (stopAllPreviewTracks) {
      try {
        await stopAllPreviewTracks()
      } catch {
        /* ignore */
      }
    } else if (localStream) {
      localStream.getTracks().forEach((track) => track.stop())
    }
  }, [stopAllPreviewTracks, localStream])

  // ── Privacy verification: run once when room data is available ──
  const verifyTriggered = useRef(false)

  useEffect(() => {
    if (
      phase !== "verifying" ||
      verifyTriggered.current ||
      !room ||
      !user ||
      isLoadingRoomData ||
      isLoadingUser ||
      fromQueue || // Queue-matched users skip password check
      isReconnecting
    ) {
      return
    }

    // Rooms without a password — skip verification
    if (!room.hasPassword) {
      verifyTriggered.current = true
      setPhase("waiting")
      return
    }

    // Private room — check for URL pwd param or existing grant
    verifyTriggered.current = true
    ;(async () => {
      try {
        const searchParams = new URLSearchParams(location.search)
        const pwdParam = passwordRef.current || searchParams.get("pwd")
        const inviteToken =
          inviteTokenRef.current || searchParams.get("invite")
        const payload = {
          roomId: Number(roomId),
          ...(pwdParam ? { password: pwdParam } : {}),
          ...(inviteToken ? { inviteToken } : {}),
        }
        const result = await verifyJoinRoom(payload).unwrap()
        const isAuthorized = result?.authorized ?? result?.data?.authorized
        if (isAuthorized) {
          setPhase("waiting")
        } else {
          setPhase("password-required")
        }
      } catch {
        // 403 = no grant yet → show password screen
        setPhase("password-required")
      }
    })()
  }, [
    room,
    user,
    isLoadingRoomData,
    isLoadingUser,
    fromQueue,
    isReconnecting,
    roomId,
    location.search,
    phase,
    verifyJoinRoom,
  ])

  // ── Handle password submission from PasswordScreen ──
  const handlePasswordSubmit = async (password) => {
    setPasswordError("")
    try {
      const result = await verifyJoinRoom({
        roomId: Number(roomId),
        password,
        ...(inviteTokenRef.current
          ? { inviteToken: inviteTokenRef.current }
          : {}),
      }).unwrap()

      if (result.authorized) {
        setPhase("waiting")
      }
    } catch (err) {
      const status = err?.status

      if (status === 403) {
        // If the backend says unauthorized, it means the password was incorrect.
        setPasswordError(t.rooms.passwordScreen.incorrectPassword)
      } else if (status === 404) {
        setPasswordError(t.rooms.passwordScreen.roomNotFound)
      } else {
        setPasswordError(t.rooms.passwordScreen.genericError)
      }
    }
  }

  const handleConfirmSwitch = () => {
    setShowSwitchModal(false)
    handleJoinClick({ ...pendingJoinArgs, confirmedSwitch: true })
  }

  const handleCancelSwitch = () => {
    setShowSwitchModal(false)
    if (pendingJoinArgs?.isAutoJoin && callInfo?.callPath) {
      navigate(callInfo.callPath)
    }
    setPendingJoinArgs(null)
  }

  // --- Handle "Join Now" click ---
  const handleJoinClick = async ({
    skipRoomFullCheck = false,
    confirmedSwitch = false,
    isAutoJoin = false,
    skipApproval = false,
  } = {}) => {
    // Synchronously unlock WebAudio AudioContext on user gesture for iOS Safari
    unlockAudioContext()

    // If we are already in a call (local or in another tab), show switch modal
    if (!confirmedSwitch) {
      const activeRemoteCall = await pingActiveCall()
      if (isInCall || activeRemoteCall) {
        setShowSwitchModal(true)
        setPendingJoinArgs({ skipRoomFullCheck, isAutoJoin })
        return
      }
    }

    // If switching from another call, cleanly leave it first (both locally and remote tabs)
    if (confirmedSwitch) {
      requestLeaveActiveCall()
      if (isInCall) {
        dispatch(leaveCall())
      }
    }

    // Room full check (moved from deleted useJoinVideoSession hook)
    if (isRoomFull && !skipRoomFullCheck) {
      toast.error(
        formatRoomFull(
          t.rooms.waitingScreen.roomFull ||
            "Phòng đã đủ người (tối đa {{max}}).",
          maxParticipants ?? 5,
        ),
      )
      return
    }

    // Ticket 04: require-approval gate. Knock and wait BEFORE any token is
    // fetched / LiveKit connects (no mic/camera publish while pending).
    // Host/co-host/invited bypass (server also enforces this).
    if (
      !skipApproval &&
      requireApproval &&
      apiRoomId &&
      !isHost &&
      !isViewerCoHost &&
      !approvalAdmittedRef.current
    ) {
      setPhase("approval")
      return
    }

    setPhase("joining")

    try {
      let token,
        serverUrl,
        sessionId,
        activeSubSessionId,
        activeSubSessionName,
        egressProfile,
        highQuality,
        rawMediaFlags,
        rawTelemetryConfig,
        roomState,
        tokenRoomId

      if (isClassRoom) {
        // Fetch LiveKit token using the appropriate endpoint based on user role
        const tokenRes = isTeacher
          ? await joinClassRoom(classId).unwrap()
          : await joinStudentClassRoom(classId).unwrap()
        token = tokenRes?.token
        serverUrl = tokenRes?.serverUrl
        sessionId = tokenRes?.sessionId
        tokenRoomId = tokenRes?.roomId
        activeSubSessionId = tokenRes?.activeSubSessionId
        activeSubSessionName = tokenRes?.activeSubSessionName
        egressProfile = tokenRes?.egressProfile ?? tokenRes?.egress_profile
        highQuality = tokenRes?.highQuality ?? tokenRes?.high_quality
        rawMediaFlags =
          tokenRes?.mediaFlags ??
          tokenRes?.media_flags ??
          location.state?.mediaFlags ??
          location.state?.media_flags ??
          null
        rawTelemetryConfig =
          tokenRes?.telemetryConfig ??
          tokenRes?.telemetry_config ??
          location.state?.telemetryConfig ??
          location.state?.telemetry_config ??
          null
        // Ticket 02: the class-room gRPC join path now carries the governance
        // snapshot too (as JSON); parse it so class late joiners get the
        // correct media policies immediately, same as the token path.
        const rawClassRoomState =
          tokenRes?.roomState ??
          tokenRes?.roomStateJson ??
          tokenRes?.room_state_json
        if (rawClassRoomState && typeof rawClassRoomState === "string") {
          try {
            roomState = JSON.parse(rawClassRoomState)
          } catch {
            roomState = null
          }
        } else {
          roomState = rawClassRoomState
        }
      } else if (
        isLearningPathRoom &&
        (learningPathTokenRef.current ||
          location.state?.livekitToken ||
          new URLSearchParams(location.search).get("token"))
      ) {
        const searchParams = new URLSearchParams(location.search)
        token =
          learningPathTokenRef.current ||
          location.state?.livekitToken ||
          searchParams.get("token")
        serverUrl =
          learningPathServerUrlRef.current ||
          location.state?.livekitServerUrl ||
          import.meta.env.VITE_LIVEKIT_SERVER_URL
        sessionId =
          learningPathSessionIdRef.current ||
          location.state?.sessionId ||
          searchParams.get("sessionId")
        egressProfile =
          learningPathEgressProfileRef.current ??
          location.state?.egressProfile ??
          location.state?.egress_profile ??
          searchParams.get("egressProfile")
        highQuality =
          learningPathHighQualityRef.current ??
          location.state?.highQuality ??
          location.state?.high_quality
        rawMediaFlags =
          learningPathMediaFlagsRef.current ??
          location.state?.mediaFlags ??
          location.state?.media_flags ??
          null
        rawTelemetryConfig =
          learningPathTelemetryConfigRef.current ??
          location.state?.telemetryConfig ??
          location.state?.telemetry_config ??
          null
      } else {
        // Fetch LiveKit token to validate connectivity and join
        const livekitTokenBody = {
          roomId: Number(roomId),
        }
        // RC-01: queue matches must reuse the session the matcher created,
        // otherwise join governance treats them as a second, new participant.
        const queueSessionId = Number(
          queueSessionIdRef.current ?? location.state?.sessionId,
        )
        if (Number.isInteger(queueSessionId) && queueSessionId > 0) {
          livekitTokenBody.sessionId = queueSessionId
        }
        const tokenRes = await getLivekitToken(livekitTokenBody).unwrap()
        token = tokenRes?.participantToken
        serverUrl = tokenRes?.serverUrl
        sessionId = tokenRes?.sessionId
        tokenRoomId = tokenRes?.roomId
        activeSubSessionId = tokenRes?.activeSubSessionId
        activeSubSessionName = tokenRes?.activeSubSessionName
        egressProfile = tokenRes?.egressProfile ?? tokenRes?.egress_profile
        highQuality = tokenRes?.highQuality ?? tokenRes?.high_quality
        rawMediaFlags = tokenRes?.mediaFlags ?? tokenRes?.media_flags ?? null
        rawTelemetryConfig =
          tokenRes?.telemetryConfig ?? tokenRes?.telemetry_config ?? null
        // Ticket 01: seed the RoomState cache from the join snapshot so the
        // correct policy (mic lock etc.) is known immediately, no handshake.
        roomState = tokenRes?.roomState
      }

      if (!token || typeof token !== "string") {
        throw new Error("Invalid LiveKit token received from backend")
      }

      const resolvedEgressProfile = normalizeEgressProfile(
        egressProfile ??
          location.state?.egressProfile ??
          location.state?.egress_profile ??
          learningPathEgressProfileRef.current ??
          extractEgressProfileFromJwt(token),
      )
      const resolvedHighQuality = Boolean(
        highQuality ??
          location.state?.highQuality ??
          location.state?.high_quality ??
          learningPathHighQualityRef.current ??
          false,
      )
      const resolvedMediaFlags = normalizeMediaFlags(
        rawMediaFlags ??
          location.state?.mediaFlags ??
          location.state?.media_flags ??
          null,
      )
      const resolvedTelemetryConfig =
        rawTelemetryConfig ??
        location.state?.telemetryConfig ??
        location.state?.telemetry_config ??
        null

      // Defensive fallback: class detail may omit roomId (older payloads), but
      // the join/token response still carries the numeric room id.
      const resolvedApiRoomId =
        apiRoomId ??
        (Number(tokenRoomId) > 0 ? Number(tokenRoomId) : null)

      if (roomState && resolvedApiRoomId) {
        dispatch(
          roomsApi.util.upsertQueryData(
            "getRoomState",
            resolvedApiRoomId,
            roomState,
          ),
        )
      }

      console.log("[VideoCallProvider] LiveKit token fetched successfully:", {
        serverUrl,
        sessionId,
        tokenLength: token?.length,
        micOn,
        cameraOn,
      })

      // Stop preview tracks before entering the call & give iOS hardware 300ms
      // to release only when a preview track was actually published (RC-03/13).
      await cleanupMediaPreview()
      if (micOn || cameraOn) {
        await new Promise((resolve) => setTimeout(resolve, 300))
      }

      // Build the call path for PiP return navigation
      const callPath = `/${lang || language}/meet/${roomId}`

      // Dispatch to global provider — this triggers LiveKitRoom rendering
      dispatch(
        enterCall({
          livekitToken: token,
          livekitServerUrl: serverUrl,
          roomId,
          // Ticket 04: numeric room id for room-governance endpoints / SignalR
          // room group. Class rooms keep "class-{id}" only for navigation/URL.
          apiRoomId: resolvedApiRoomId,
          sessionId,
          callPath,
          roomData: room,
          user,
          initMicOn: micOn,
          initCamOn: cameraOn,
          isAISession: isAISession || isLearningPathRoom,
          isLearningPath: isLearningPathRoom || location.state?.isLearningPath,
          egressProfile: resolvedEgressProfile,
          highQuality: resolvedHighQuality,
          mediaFlags: resolvedMediaFlags,
          telemetryConfig: resolvedTelemetryConfig,
          country: user?.country,
        }),
      )

      // Set phase to in-call after Redux call state is active
      setPhase("in-call")

      // Auto-restore breakout state if user was in a sub-room before refresh/reconnect
      if (activeSubSessionId) {
        dispatch(
          enterBreakout({
            subSessionId: activeSubSessionId,
            roomName: activeSubSessionName || "Phòng thảo luận",
            token,
          }),
        )
      }
    } catch (err) {
      console.error("[VideoCall] LiveKit token fetch failed:", err)

      // Ticket 04: server-side approval gate — show the waiting room instead
      // of a generic error (covers the race where requireApproval wasn't loaded).
      if (err?.data?.errorCode === "WAITING_NOT_ADMITTED") {
        setPhase("approval")
        return
      }

      const backendMessage = err?.data?.message || err?.data
      const errorCode = err?.data?.errorCode ?? err?.data?.error_code
      const isRoomLocked = errorCode === "ROOM_LOCKED"
      const isBanned =
        errorCode === "PARTICIPANT_BANNED" ||
        (err?.status === 403 &&
          typeof backendMessage === "string" &&
          (backendMessage.includes("cấm") ||
            backendMessage.includes("banned") ||
            backendMessage.includes("禁止")))

      let errorMsg = ""
      // Distinct ids keep lock/ban/invite toasts from deduping into one
      // misleading message (RC-08).
      let toastId = "class-room-join-error"
      if (isRoomLocked) {
        toastId = "room-locked"
        errorMsg =
          t.rooms?.videoCall?.roomLocked ||
          "Phòng đã bị khóa. Vui lòng chờ Host mở khóa hoặc xin vào lại."
      } else if (isBanned) {
        toastId = "participant-banned"
        errorMsg =
          t.rooms?.videoCall?.participantList?.bannedFromRoom ||
          "Your account has been banned from joining this room by the Host."
      } else if (errorCode === "INVITE_LINK_INVALID") {
        toastId = "invite-link-invalid"
        errorMsg =
          t.rooms?.videoCall?.inviteLinkInvalid ||
          "Liên kết mời không hợp lệ hoặc đã hết hạn. Vui lòng xin Host gửi lại."
      } else if (isClassRoom && err?.status) {
        const status = err.status
        const errorBody = err.data?.message || err.data

        if (status === 404 || errorBody === "CLASS_NOT_FOUND") {
          errorMsg =
            t.rooms?.videoCall?.error?.classNotFound ||
            "Class not found or has finished."
        } else if (status === 403) {
          if (errorBody === "NO_ACTIVE_SESSION") {
            errorMsg =
              t.rooms?.videoCall?.error?.noActiveSession ||
              "No active session. You can only join from 5 minutes before start time until the end of the session."
          } else {
            errorMsg =
              t.rooms?.videoCall?.error?.notYourClass ||
              "Access denied. This is not your class."
          }
        } else if (status === 400 || errorBody === "ROOM_NOT_CREATED") {
          errorMsg =
            t.rooms?.videoCall?.error?.classNotStarted ||
            "It's not time for class yet."
        }
      } else if (typeof backendMessage === "string" && backendMessage.trim()) {
        errorMsg = backendMessage
      } else {
        errorMsg =
          t.rooms?.videoCall?.provider?.tokenError ||
          "Failed to connect to video service. Please try again."
      }

      // A 404 while LiveKit is reconnecting is usually the stale-session probe
      // racing the network drop; do not surface two spurious errors (RC-03).
      if (isReconnecting && err?.status === 404) {
        setPhase("waiting")
        return
      }

      // Fixed id keeps a failed JoinRoom retry loop from stacking 50 toasts.
      toast.error(errorMsg, {
        id: toastId,
        duration: 5000,
      })
      setPhase("waiting")
    }
  }

  // --- Auto-join for queue-matched users or learning-path users (skip RoomLobbyScreen) ---
  const autoJoinTriggered = useRef(false)
  const shouldAutoJoin =
    fromQueue ||
    (isLearningPathRoom &&
      Boolean(
        location.state?.fromQueue ||
          learningPathTokenRef.current ||
          location.state?.livekitToken,
      ))
  useEffect(() => {
    if (
      shouldAutoJoin &&
      !autoJoinTriggered.current &&
      !isReconnecting &&
      user &&
      room &&
      !isLoadingUser &&
      !isLoadingRoom
    ) {
      autoJoinTriggered.current = true
      queueSessionIdRef.current = location.state?.sessionId ?? null
      // Clear fromQueue state to prevent re-trigger on page refresh
      navigate(location.pathname + location.search, { replace: true, state: {} })
      // Auto-join with mic/camera OFF, bypassing room-full check
      handleJoinClick({ skipRoomFullCheck: true, isAutoJoin: true })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    shouldAutoJoin,
    isReconnecting,
    user,
    room,
    isLoadingUser,
    isLoadingRoom,
  ])

  // ========================================
  //  RENDER: Guards & phase-based rendering
  // ========================================

  const switchModal = (
    <SwitchCallModal
      open={showSwitchModal}
      onCancel={handleCancelSwitch}
      onConfirm={handleConfirmSwitch}
    />
  )

  // Loading user data
  if (isLoadingUser && !user) {
    return (
      <VideoCallLoading
        message={t?.rooms?.waitingScreen?.loadingRoom || "Loading room..."}
      />
    )
  }

  // User not authenticated
  if (!user) {
    return (
      <Navigate
        to="/"
        state={{
          requireLogin: true,
          redirectTo: location.pathname + location.search + location.hash,
        }}
        replace
      />
    )
  }

  // Loading room data
  if (
    isLoadingUser ||
    isLoadingRoomData ||
    (!isClassRoom && !isLearningPathRoom && isRoomQuerySkipped)
  ) {
    return (
      <VideoCallLoading
        message={t?.rooms?.waitingScreen?.loadingRoom || "Loading room..."}
      />
    )
  }

  // Room not found
  if (errorRoomData || !room) {
    return <RoomNotFoundScreen />
  }

  // ---- PHASE: VERIFYING (silent check for private room grant) ----
  if (phase === "verifying") {
    return (
      <VideoCallLoading
        message={t?.rooms?.waitingScreen?.loadingRoom || "Loading room..."}
      />
    )
  }

  // ---- PHASE: PASSWORD REQUIRED ----
  if (phase === "password-required") {
    return (
      <PasswordScreen
        room={room}
        error={passwordError}
        isLoading={isVerifying}
        onSubmit={handlePasswordSubmit}
      />
    )
  }

  // ---- PHASE: APPROVAL (pre-join waiting room) ----
  if (phase === "approval") {
    return (
      <>
        {switchModal}
        <PreJoinWaitingGate
          apiRoomId={apiRoomId}
          roomName={room?.name}
          onAdmitted={() => {
            approvalAdmittedRef.current = true
            handleJoinClick({ skipApproval: true })
          }}
          onCancel={() => setPhase("waiting")}
        />
      </>
    )
  }

  // ---- PHASE: WAITING / JOINING ----
  if (phase === "waiting" || (phase === "joining" && !shouldAutoJoin)) {
    const displaySession = {
      name: room.name,
      roomName: room.name,
      topic: room.topic,
      requiredLevel: room.requiredLevel,
      participants: [],
    }

    return (
      <>
        {switchModal}
        <RoomLobbyScreen
          session={displaySession}
          room={room}
          participantCount={currentParticipantCount}
          user={user}
          micOn={micOn}
          cameraOn={cameraOn}
          localStream={localStream}
          lkVideoTrack={lkVideoTrack}
          onToggleMic={toggleMic}
          onToggleCam={toggleCamera}
          onJoin={handleJoinClick}
          isJoining={phase === "joining"}
          isFull={isRoomFull}
          maxParticipants={maxParticipants}
          deviceSelection={deviceSelection}
        />
      </>
    )
  }

  // ---- PHASE: JOINING (auto-join or direct join) ----
  if (phase === "joining") {
    return (
      <>
        {switchModal}
        <VideoCallLoading
          message={t.rooms.videoCall.provider.connecting ?? "Connecting..."}
        />
      </>
    )
  }

  // ---- PHASE: ENDED ----
  if (phase === "ended") {
    return (
      <>
        {switchModal}
        <CallEndedScreen />
      </>
    )
  }

  // ---- PHASE: IN-CALL ----
  // If Redux indicates the call has ended or was torn down, render RoomLobbyScreen
  // so user can choose to rejoin or exit cleanly.
  if (!isInCall) {
    const displaySession = {
      name: room?.name,
      roomName: room?.name,
      topic: room?.topic,
      requiredLevel: room?.requiredLevel,
      participants: [],
    }

    return (
      <>
        {switchModal}
        <RoomLobbyScreen
          session={displaySession}
          room={room}
          participantCount={currentParticipantCount}
          user={user}
          micOn={micOn}
          cameraOn={cameraOn}
          localStream={localStream}
          lkVideoTrack={lkVideoTrack}
          onToggleMic={toggleMic}
          onToggleCam={toggleCamera}
          onJoin={handleJoinClick}
          isJoining={phase === "joining"}
          isFull={isRoomFull}
          maxParticipants={maxParticipants}
          deviceSelection={deviceSelection}
        />
      </>
    )
  }

  // The global provider is now rendering LiveKitRoom.
  // Just render children — they get context from GlobalCallContent.
  return <>{children}</>
}
