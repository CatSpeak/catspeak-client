// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({
  isCallReady: false,
  lkRoom: null,
  isInCall: true,
  callInfo: { roomId: "42", sessionId: "s1" },
  params: { id: "42", lang: "vi" },
  location: { search: "", state: {}, pathname: "/vi/meet/42" },
  roomData: null,
  roomExpired: false,
  userProfile: { data: { accountId: 7 }, isLoading: false },
  navigate: vi.fn(),
  getToken: vi.fn(),
  isTeacher: false,
  studentClass: { data: null, isLoading: false },
  teacherClass: { data: null, isLoading: false },
  joinStudent: vi.fn(),
  joinTeacher: vi.fn(),
  actions: [],
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useParams: () => state.params,
  useLocation: () => state.location,
  useNavigate: () => state.navigate,
  Navigate: ({ to }) => <div data-testid="navigate">{to}</div>,
}))

vi.mock("react-redux", () => ({
  useSelector: (selector) =>
    selector({
      videoCall: { isInCall: state.isInCall, callInfo: state.callInfo },
      auth: { user: { accountId: 7 } },
    }),
  useDispatch: () => (action) => {
    state.actions.push(action)
    return action
  },
}))

vi.mock("react-hot-toast", () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ user: { accountId: 7 }, isAuthenticated: true }),
}))

vi.mock("@/store/api/userApi", () => ({
  useGetUserProfileQuery: () => state.userProfile,
}))

vi.mock("@/store/api/livekitApi", () => ({
  useGetLivekitTokenMutation: () => [state.getToken],
}))

vi.mock("@/features/rooms", () => ({
  useGetRoomByIdQuery: () => ({ data: state.roomData, isLoading: false }),
  RoomLobbyScreen: ({ onJoin }) => (
    <button type="button" data-testid="join" onClick={() => onJoin?.()}>
      join
    </button>
  ),
  useMediaPreview: () => ({
    micOn: false,
    cameraOn: false,
    localStream: null,
    lkVideoTrack: null,
    toggleMic: vi.fn(),
    toggleCamera: vi.fn(),
    stopAllPreviewTracks: vi.fn(),
  }),
  useDeviceSelection: () => ({}),
}))

vi.mock("@/store/api/roomsApi", () => ({
  useVerifyJoinRoomMutation: () => [vi.fn(), { isLoading: false }],
  roomsApi: { util: { upsertQueryData: vi.fn() } },
  useGetRoomStateQuery: () => ({ data: null }),
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetClassDetailQuery: () => state.teacherClass,
  useGetStudentClassDetailQuery: () => state.studentClass,
  useJoinClassRoomMutation: () => [state.joinTeacher],
  useJoinStudentClassRoomMutation: () => [state.joinStudent],
}))

vi.mock("@/features/courses/components/RoleSwitcher", () => ({
  useRoleOverride: () => ({
    isTeacher: state.isTeacher,
    isRoleResolved: true,
  }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "vi",
    t: { rooms: { videoCall: { provider: { connecting: "Connecting..." } } } },
  }),
}))

vi.mock("@/shared/utils/navigation", () => ({
  getCommunityLang: () => "vi",
}))

vi.mock("@/store/slices/videoCallSlice", () => ({
  enterCall: (payload) => ({ type: "enterCall", payload }),
  setPiP: (payload) => ({ type: "setPiP", payload }),
  leaveCall: () => ({ type: "leaveCall" }),
  enterBreakout: (payload) => ({ type: "enterBreakout", payload }),
}))

vi.mock("@/shared/utils/audioUnlockUtils", () => ({
  unlockAudioContext: vi.fn(),
}))

vi.mock("@/features/video-call/components/SwitchCallModal", () => ({
  default: () => <div>switch-modal</div>,
}))

vi.mock("@/features/video-call/services/callBroadcastChannel", () => ({
  pingActiveCall: async () => false,
  requestLeaveActiveCall: vi.fn(),
}))

vi.mock("../components/VideoCallLoading", () => ({
  default: ({ message }) => <div data-testid="loading">{message}</div>,
}))

vi.mock("../components/RoomNotFoundScreen", () => ({
  default: () => <div>not-found</div>,
}))
vi.mock("../components/PasswordScreen", () => ({
  default: () => <div>password</div>,
}))
vi.mock("../components/CallEndedScreen", () => ({
  default: () => <div>ended</div>,
}))
vi.mock("../components/waiting/PreJoinWaitingGate", () => ({
  PreJoinWaitingGate: () => <div>pre-join</div>,
}))

vi.mock("@/shared/components/VideoCallErrorBoundary", () => ({
  default: ({ children }) => <div>{children}</div>,
}))

vi.mock("@/shared/utils/dateUtils", () => ({
  isRoomExpired: () => state.roomExpired,
}))
vi.mock("@/features/video-call/utils/roomTypeHelpers", () => ({
  isRoomHost: () => false,
}))

vi.mock("@livekit/components-react", () => ({
  useMaybeRoomContext: () => state.lkRoom,
}))

vi.mock("./videoCallContext", () => ({
  useGlobalVideoCall: () => ({ isCallReady: state.isCallReady }),
}))

import { toast } from "react-hot-toast"
import { VideoCallProvider } from "./VideoCallProvider"

const resetState = () => {
  state.isCallReady = false
  state.lkRoom = null
  state.isInCall = true
  state.callInfo = { roomId: "42", sessionId: "s1" }
  state.params = { id: "42", lang: "vi" }
  state.location = { search: "", state: {}, pathname: "/vi/meet/42" }
  state.roomData = null
  state.roomExpired = false
  state.userProfile = { data: { accountId: 7 }, isLoading: false }
  state.navigate = vi.fn()
  state.getToken = vi.fn()
  state.isTeacher = false
  state.studentClass = { data: null, isLoading: false }
  state.teacherClass = { data: null, isLoading: false }
  state.joinStudent = vi.fn()
  state.joinTeacher = vi.fn()
  state.actions = []
}

describe("ISS-79: VideoCallProvider waits for the lazy call context", () => {
  beforeEach(resetState)

  it("shows the connecting screen and keeps children unmounted before sync", () => {
    state.isCallReady = false
    state.lkRoom = null

    const html = renderToStaticMarkup(
      <VideoCallProvider>
        <div data-testid="call-children">call-children</div>
      </VideoCallProvider>,
    )

    expect(html).toContain('data-testid="loading"')
    expect(html).toContain("Connecting...")
    expect(html).not.toContain("call-children")
    expect(html).not.toContain('data-testid="navigate"')
  })

  it("mounts children once both isCallReady and the LiveKit room are available", () => {
    state.isCallReady = true
    state.lkRoom = { name: "lk-room" }

    const html = renderToStaticMarkup(
      <VideoCallProvider>
        <div data-testid="call-children">call-children</div>
      </VideoCallProvider>,
    )

    expect(html).toContain("call-children")
    expect(html).not.toContain('data-testid="loading"')
    expect(html).not.toContain('data-testid="navigate"')
  })
})

describe("W1-06: class room numeric id resolution", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    resetState()
    state.isCallReady = true
    state.lkRoom = { name: "lk-room" }
    state.isInCall = false
    state.callInfo = null
    state.params = { id: "class-5", lang: "vi" }
    state.studentClass = {
      data: { id: 5, name: "Class Five", title: "Class Five" },
      isLoading: false,
    }
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
    document.body.innerHTML = ""
    vi.clearAllMocks()
  })

  const joinClassRoom = async () => {
    await act(async () => {
      root.render(
        <VideoCallProvider>
          <div>call-children</div>
        </VideoCallProvider>,
      )
    })
    const joinButton = container.querySelector('[data-testid="join"]')
    expect(joinButton).not.toBeNull()
    await act(async () => {
      joinButton.click()
      await new Promise((resolve) => setTimeout(resolve, 400))
    })
    return state.actions.find((action) => action.type === "enterCall")
  }

  it("falls back to the token roomId when class detail omits roomId", async () => {
    state.joinStudent = vi.fn(() => ({
      unwrap: () =>
        Promise.resolve({
          token: "livekit-token",
          serverUrl: "wss://livekit.test",
          sessionId: "session-1",
          roomId: 77,
        }),
    }))

    const enterAction = await joinClassRoom()

    expect(enterAction).toBeDefined()
    expect(enterAction.payload.apiRoomId).toBe(77)
  })

  it("prefers the class detail roomId when present", async () => {
    state.studentClass = {
      data: { id: 5, name: "Class Five", roomId: 55 },
      isLoading: false,
    }
    state.joinStudent = vi.fn(() => ({
      unwrap: () =>
        Promise.resolve({
          token: "livekit-token",
          serverUrl: "wss://livekit.test",
          sessionId: "session-1",
          roomId: 77,
        }),
    }))

    const enterAction = await joinClassRoom()

    expect(enterAction.payload.apiRoomId).toBe(55)
  })

  it("shows a single deduped toast id when the class join fails", async () => {
    state.joinStudent = vi.fn(() => ({
      unwrap: () => Promise.reject({ status: 403 }),
    }))

    await joinClassRoom()

    expect(toast.error).toHaveBeenCalled()
    const [, options] = toast.error.mock.calls.at(-1)
    expect(options).toMatchObject({ id: "class-room-join-error" })
  })

  it("forwards normalized mediaFlags and telemetryConfig from class join into enterCall", async () => {
    const telemetryConfig = { sampleIntervalMs: 5000 }
    state.joinStudent = vi.fn(() => ({
      unwrap: () =>
        Promise.resolve({
          token: "livekit-token",
          serverUrl: "wss://livekit.test",
          sessionId: "session-1",
          roomId: 77,
          media_flags: {
            camera_codec: "vp8",
            subscriber_allow_pause: false,
          },
          telemetry_config: telemetryConfig,
        }),
    }))

    const enterAction = await joinClassRoom()

    expect(enterAction.payload.mediaFlags).toEqual({
      cameraCodec: "vp8",
      subscriberAllowPause: false,
      layoutAutoDefault: true,
      adaptiveEffectsCaps: true,
      lowPowerSuggestionEnabled: true,
    })
    expect(enterAction.payload.telemetryConfig).toEqual(telemetryConfig)
  })
})

describe("RC-01: queue-matched session reuse", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    resetState()
    state.isCallReady = true
    state.lkRoom = { name: "lk-room" }
    state.isInCall = false
    state.callInfo = null
    state.params = { id: "42", lang: "vi" }
    state.location = {
      pathname: "/vi/meet/42",
      search: "",
      state: { fromQueue: true, sessionId: 55 },
    }
    state.roomData = {
      id: 42,
      name: "Queue room",
      maxParticipants: 5,
      currentParticipantCount: 0,
    }
    state.getToken = vi.fn(() => ({
      unwrap: () =>
        Promise.resolve({
          participantToken: "livekit-token",
          serverUrl: "wss://livekit.test",
          sessionId: 55,
          roomId: 42,
        }),
    }))
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
    document.body.innerHTML = ""
    vi.clearAllMocks()
  })

  it("sends the matched sessionId in the LiveKit token request", async () => {
    await act(async () => {
      root.render(
        <VideoCallProvider>
          <div>call-children</div>
        </VideoCallProvider>,
      )
    })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })

    expect(state.getToken).toHaveBeenCalledWith({
      roomId: 42,
      sessionId: 55,
    })
  })

  it("forwards normalized mediaFlags and telemetryConfig from token response into enterCall", async () => {
    const telemetryConfig = { sampleIntervalMs: 1000 }
    state.getToken = vi.fn(() => ({
      unwrap: () =>
        Promise.resolve({
          participantToken: "livekit-token",
          serverUrl: "wss://livekit.test",
          sessionId: 55,
          roomId: 42,
          mediaFlags: {
            cameraCodec: "vp9",
            subscriberAllowPause: false,
          },
          telemetryConfig,
        }),
    }))

    await act(async () => {
      root.render(
        <VideoCallProvider>
          <div>call-children</div>
        </VideoCallProvider>,
      )
    })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })

    const enterAction = state.actions.find((action) => action.type === "enterCall")
    expect(enterAction).toBeDefined()
    expect(enterAction.payload.mediaFlags).toEqual({
      cameraCodec: "vp9",
      subscriberAllowPause: false,
      layoutAutoDefault: true,
      adaptiveEffectsCaps: true,
      lowPowerSuggestionEnabled: true,
    })
    expect(enterAction.payload.telemetryConfig).toEqual(telemetryConfig)
  })
})

describe("Bug 1 room call stability — VideoCallProvider guards", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    resetState()
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
    document.body.innerHTML = ""
    vi.clearAllMocks()
  })

  it("does not kick an active caller out to community when an overtime room reports isRoomExpired", async () => {
    state.isInCall = true
    state.isCallReady = true
    state.lkRoom = { name: "lk-room" }
    state.callInfo = { roomId: "42", sessionId: "s1" }
    state.roomData = { id: 42, name: "Overtime Room" }
    state.roomExpired = true

    await act(async () => {
      root.render(
        <VideoCallProvider>
          <div data-testid="call-children">active-call</div>
        </VideoCallProvider>,
      )
    })

    expect(state.navigate).not.toHaveBeenCalled()
    expect(toast.error).not.toHaveBeenCalled()
    expect(container.textContent).toContain("active-call")
  })

  it("falls back to Redux auth user instead of redirecting to login when getUserProfile fails transiently", async () => {
    state.isInCall = false
    state.callInfo = null
    state.userProfile = { data: undefined, isLoading: false }
    state.roomData = {
      id: 42,
      name: "Normal Room",
      maxParticipants: 5,
      currentParticipantCount: 0,
    }

    await act(async () => {
      root.render(
        <VideoCallProvider>
          <div>call-children</div>
        </VideoCallProvider>,
      )
    })

    expect(container.querySelector('[data-testid="navigate"]')).toBeNull()
  })
})

describe("ADR-0022: egressProfile JWT fallback & Learning Path navigation state", () => {
  let container
  let root

  const makeJwt = (payloadObj) => {
    const encode = (obj) => {
      const bytes = new TextEncoder().encode(JSON.stringify(obj))
      let binary = ""
      for (let i = 0; i < bytes.length; i += 1) {
        binary += String.fromCharCode(bytes[i])
      }
      return btoa(binary)
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/g, "")
    }
    return `${encode({ alg: "HS256", typ: "JWT" })}.${encode(payloadObj)}.sig`
  }

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    resetState()
    state.isCallReady = true
    state.lkRoom = { name: "lk-room" }
    state.isInCall = false
    state.callInfo = null
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
    document.body.innerHTML = ""
    vi.clearAllMocks()
  })

  it("falls back to JWT metadata.egressProfile when REST token response omits egressProfile", async () => {
    const jwtWithStandard = makeJwt({
      metadata: JSON.stringify({ egressProfile: "standard" }),
    })
    state.params = { id: "42", lang: "vi" }
    state.location = {
      pathname: "/vi/meet/42",
      search: "",
      state: { fromQueue: true, sessionId: 88 },
    }
    state.roomData = {
      id: 42,
      name: "Normal Room",
      maxParticipants: 5,
      currentParticipantCount: 0,
    }
    state.getToken = vi.fn(() => ({
      unwrap: () =>
        Promise.resolve({
          participantToken: jwtWithStandard,
          serverUrl: "wss://livekit.test",
          sessionId: 88,
          roomId: 42,
        }),
    }))

    await act(async () => {
      root.render(
        <VideoCallProvider>
          <div>call-children</div>
        </VideoCallProvider>,
      )
    })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })

    const enterAction = state.actions.find((a) => a.type === "enterCall")
    expect(enterAction).toBeDefined()
    expect(enterAction.payload.egressProfile).toBe("standard")
  })

  it("preserves egressProfile and highQuality from Learning Path navigation state", async () => {
    const jwtToken = makeJwt({ metadata: {} })
    state.params = { id: "lp_9", lang: "vi" }
    state.location = {
      pathname: "/vi/meet/lp_9",
      search: "",
      state: {
        fromQueue: true,
        isLearningPath: true,
        sessionId: "lp-s-9",
        livekitToken: jwtToken,
        livekitServerUrl: "wss://livekit.test",
        egressProfile: "standard",
        highQuality: true,
      },
    }

    await act(async () => {
      root.render(
        <VideoCallProvider>
          <div>call-children</div>
        </VideoCallProvider>,
      )
    })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })

    const enterAction = state.actions.find((a) => a.type === "enterCall")
    expect(enterAction).toBeDefined()
    expect(enterAction.payload.egressProfile).toBe("standard")
    expect(enterAction.payload.highQuality).toBe(true)
  })
})
