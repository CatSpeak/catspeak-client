import { createSlice } from "@reduxjs/toolkit"
import { logout } from "./authSlice"
import {
  DEFAULT_MEDIA_FLAGS,
  normalizeMediaFlags,
} from "@/features/video-call/utils/callPolicy"

const initialState = {
  /** Whether a call is currently active (LiveKit connected) */
  isInCall: false,
  /** Whether the user navigated away from the full call page */
  isPiP: false,
  /** In-app draggable PiP widget (Document PiP unavailable/blocked) */
  pipFallbackMode: false,
  /** How current PiP session was opened ("manual" | "auto-tab" | "auto-share" | null) */
  pipTrigger: null,
  /** LiveKit token for the active connection */
  livekitToken: null,
  /** LiveKit WebSocket server URL */
  livekitServerUrl: null,
  /** Static info about the active call */
  callInfo: {
    roomId: null,
    // Numeric cath-api room id (differs from roomId for class rooms).
    apiRoomId: null,
    sessionId: null,
    callPath: null, // e.g. "/en/meet/42"
    roomData: null, // room object snapshot
    user: null,
    initMicOn: false,
    initCamOn: false,
    isAISession: false,
    /** Egress profile resolved by the token API ("standard" | "full") */
    egressProfile: null,
    /** Participant country — informational only; the server's egressProfile decides caps */
    country: null,
    /** Room-level high-quality flag (ticket 04) */
    highQuality: false,
    /** Server-resolved media feature flags (ticket 12) */
    mediaFlags: DEFAULT_MEDIA_FLAGS,
    /** Server-resolved telemetry config (ticket 12) */
    telemetryConfig: null,
  },
  /** Breakout Rooms State */
  isBreakoutActive: false,
  breakoutRoomName: null,
  mainRoomCache: null, // caches { sessionId, livekitToken }
  parentSessionId: null,
}

const videoCallSlice = createSlice({
  name: "videoCall",
  initialState,
  reducers: {
    /**
     * Transition to in-call state. Called when the user successfully joins
     * a video session and the LiveKit token is acquired.
     */
    enterCall(state, action) {
      const {
        livekitToken,
        livekitServerUrl,
        roomId,
        apiRoomId,
        sessionId,
        callPath,
        roomData,
        user,
        initMicOn,
        initCamOn,
        isAISession,
        egressProfile,
        country,
        highQuality,
        mediaFlags,
        telemetryConfig,
      } = action.payload

      state.isInCall = true
      state.isPiP = false
      state.pipTrigger = null
      state.livekitToken = livekitToken
      state.livekitServerUrl = livekitServerUrl ?? state.livekitServerUrl
      state.callInfo = {
        roomId,
        // Ticket 04: numeric cath-api room id used for room-governance calls.
        // Class rooms keep "class-{id}" as the URL roomId but expose the numeric
        // id here so governance endpoints / the SignalR room group stay valid.
        apiRoomId: apiRoomId ?? (Number(roomId) > 0 ? Number(roomId) : null),
        sessionId,
        callPath,
        roomData,
        user,
        initMicOn: initMicOn ?? false,
        initCamOn: initCamOn ?? false,
        isAISession: isAISession ?? false,
        egressProfile: egressProfile ?? null,
        country: country ?? null,
        highQuality: highQuality ?? false,
        mediaFlags: normalizeMediaFlags(mediaFlags),
        telemetryConfig: telemetryConfig ?? null,
      }
      state.isBreakoutActive = false
      state.breakoutRoomName = null
      state.mainRoomCache = null
      state.parentSessionId = sessionId

      try {
        const roomSnapshot = {
          roomId,
          roomTitle: roomData?.name || roomData?.title || `Phòng #${roomId}`,
          callPath: callPath || `/zh/meet/${roomId}`,
          joinedAt: Date.now(),
        }
        localStorage.setItem("catspeak_last_room", JSON.stringify(roomSnapshot))
      } catch {
        /* Ignored */
      }
    },

    /**
     * Toggle PiP mode (user navigated away from or returned to the call page).
     */
    setPiP(state, action) {
      state.isPiP = action.payload
      if (!action.payload) {
        state.pipFallbackMode = false
        state.pipTrigger = null
      }
    },

    /**
     * Toggle the in-app floating PiP widget when the native Document PiP
     * window is unavailable or blocked by the browser (ISS-85).
     */
    setPipFallbackMode(state, action) {
      state.pipFallbackMode = Boolean(action.payload)
    },

    /**
     * Track what triggered the current PiP window ("manual" | "auto-tab" | "auto-share" | null).
     */
    setPipTrigger(state, action) {
      state.pipTrigger = action.payload ?? null
    },

    /**
     * Fully leave the call and reset all state.
     */
    leaveCall() {
      return initialState
    },

    /**
     * Enter a breakout room and cache main room info.
     */
    enterBreakout(state, action) {
      const {
        subSessionId,
        roomName,
        token,
        mediaFlags,
        telemetryConfig,
      } = action.payload
      if (!state.mainRoomCache && state.callInfo) {
        state.mainRoomCache = {
          livekitToken: state.livekitToken,
          sessionId: state.callInfo.sessionId,
        }
      }
      state.isBreakoutActive = true
      state.breakoutRoomName = roomName
      state.livekitToken = token
      if (state.callInfo) {
        state.callInfo.sessionId = subSessionId
        // Preserve the parent's media flags/telemetry unless the breakout
        // payload explicitly supplies its own override.
        if (mediaFlags !== undefined) {
          state.callInfo.mediaFlags = normalizeMediaFlags(mediaFlags)
        }
        if (telemetryConfig !== undefined) {
          state.callInfo.telemetryConfig = telemetryConfig ?? null
        }
      }
    },

    /**
     * Exit breakout rooms and restore main room info.
     */
    exitBreakout(state) {
      if (state.mainRoomCache) {
        state.livekitToken = state.mainRoomCache.livekitToken
        if (state.callInfo) {
          state.callInfo.sessionId = state.mainRoomCache.sessionId
        }
        state.mainRoomCache = null
      } else if (state.parentSessionId && state.callInfo) {
        state.callInfo.sessionId = state.parentSessionId
      }
      state.isBreakoutActive = false
      state.breakoutRoomName = null
    },

    /**
     * Manually update the active LiveKit token.
     */
    updateLivekitToken(state, action) {
      state.livekitToken = action.payload
    },

    /**
     * Update LiveKit token together with server-resolved sessionId / serverUrl
     * (used during auto-rejoin when the previous session closed and the backend
     * converged onto a newer active session for the same room).
     */
    updateLivekitSession(state, action) {
      const {
        livekitToken,
        token,
        serverUrl,
        sessionId,
        mediaFlags,
        telemetryConfig,
        initMicOn,
        initCamOn,
      } = action.payload ?? {}
      const resolvedToken = livekitToken ?? token
      if (resolvedToken) {
        state.livekitToken = resolvedToken
      }
      if (serverUrl) {
        state.livekitServerUrl = serverUrl
      }
      const numericSessionId = Number(sessionId)
      if (
        Number.isInteger(numericSessionId) &&
        numericSessionId > 0 &&
        state.callInfo
      ) {
        state.callInfo.sessionId = numericSessionId
        if (!state.isBreakoutActive) {
          state.parentSessionId = numericSessionId
        }
      }
      if (state.callInfo && mediaFlags !== undefined) {
        state.callInfo.mediaFlags = normalizeMediaFlags(mediaFlags)
      }
      if (state.callInfo && telemetryConfig !== undefined) {
        state.callInfo.telemetryConfig = telemetryConfig ?? null
      }
      if (state.callInfo && typeof initMicOn === "boolean") {
        state.callInfo.initMicOn = initMicOn
      }
      if (state.callInfo && typeof initCamOn === "boolean") {
        state.callInfo.initCamOn = initCamOn
      }
    },

    setSessionMediaPreferences(state, action) {
      if (!state.callInfo) return
      const { initMicOn, initCamOn } = action.payload ?? {}
      if (typeof initMicOn === "boolean") {
        state.callInfo.initMicOn = initMicOn
      }
      if (typeof initCamOn === "boolean") {
        state.callInfo.initCamOn = initCamOn
      }
    },
  },
  extraReducers: (builder) => {
    // Automatically leave the call and clear state when the user logs out
    builder.addCase(logout, () => {
      return initialState
    })
  },
})

export const {
  enterCall,
  setPiP,
  setPipFallbackMode,
  setPipTrigger,
  leaveCall,
  enterBreakout,
  exitBreakout,
  updateLivekitToken,
  updateLivekitSession,
  setSessionMediaPreferences,
} = videoCallSlice.actions

export default videoCallSlice.reducer
