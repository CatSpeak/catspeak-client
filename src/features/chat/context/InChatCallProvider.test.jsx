// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  toast: Object.assign(vi.fn(), {
    error: vi.fn(),
    success: vi.fn(),
  }),
  initiateCallMutation: vi.fn(),
  joinCallMutation: vi.fn(),
  endCallMutation: vi.fn(),
  rejectCallMutation: vi.fn(),
  refetchActiveIncoming: vi.fn(),
  useConversationSignalR: vi.fn(),
  liveKitRoomProps: [],
}))

vi.mock("react-hot-toast", () => {
  const toast = mocks.toast
  return { default: toast, toast }
})

vi.mock("@/features/auth", () => ({
  useAuth: () => ({
    user: { accountId: 7, id: 7, username: "Tester" },
    isAuthenticated: true,
  }),
}))

vi.mock("@/store/api/userApi", () => ({
  useGetUserProfileQuery: () => ({ data: { username: "Tester" } }),
}))

vi.mock("@/store/api/social/conversationsApi", () => ({
  useGetConversationsQuery: () => ({ data: [] }),
  useInitiateCallMutation: () => [mocks.initiateCallMutation],
  useJoinCallMutation: () => [mocks.joinCallMutation],
  useEndCallMutation: () => [mocks.endCallMutation],
  useGetActiveIncomingCallQuery: () => ({
    data: null,
    refetch: mocks.refetchActiveIncoming,
  }),
  useRejectCallMutation: () => [mocks.rejectCallMutation],
}))

vi.mock("../hooks/useConversationSignalR", () => ({
  default: (...args) => mocks.useConversationSignalR(...args),
}))

vi.mock("../components/call/IncomingCallModal", () => ({
  default: () => null,
}))

vi.mock("@livekit/components-react", () => ({
  LiveKitRoom: (props) => {
    mocks.liveKitRoomProps.push(props)
    return null
  },
  RoomAudioRenderer: () => null,
  useParticipants: () => [],
  useLocalParticipant: () => ({
    isMicrophoneEnabled: false,
    isCameraEnabled: false,
    isScreenShareEnabled: false,
    localParticipant: { identity: "me" },
  }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "en", t: {} }),
}))

vi.mock("../components/call/ParticipantVideoTile", () => ({
  default: () => null,
}))
vi.mock("../components/call/RingingPlaceholderTile", () => ({
  default: () => null,
}))
vi.mock("../components/call/CallTopBar", () => ({ default: () => null }))
vi.mock("../components/call/CallBottomDock", () => ({ default: () => null }))

import { InChatCallContext } from "./InChatCallContext.js"
import { InChatCallProvider } from "./InChatCallProvider.jsx"
import InChatCallModal from "../components/call/InChatCallModal.jsx"
import { resolveInChatLiveKitUrl } from "../utils/inChatCallUrl"

const STORAGE_KEY = "catspeak_active_inchat_call_session"
const DYNAMIC_URL = "wss://standby-test.livekit.cloud"

let container
let root
let latestContext

const ContextProbe = () => {
  const contextValue = React.useContext(InChatCallContext)
  React.useEffect(() => {
    latestContext = contextValue
  })
  return null
}

const renderProvider = () => {
  act(() => {
    root.render(
      <InChatCallProvider>
        <ContextProbe />
      </InChatCallProvider>,
    )
  })
}

const mockMutationResult = (mockFn, response) => {
  mockFn.mockReturnValue({
    unwrap: () => Promise.resolve(response),
  })
}

const lastRoomProps = () =>
  mocks.liveKitRoomProps[mocks.liveKitRoomProps.length - 1]

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  vi.stubEnv("VITE_LIVEKIT_URL", "wss://livekit.catspeak.com.vn")
  sessionStorage.clear()
  document.body.innerHTML = ""
  vi.clearAllMocks()
  mocks.initiateCallMutation.mockReset()
  mocks.joinCallMutation.mockReset()
  mocks.endCallMutation.mockReset()
  mocks.rejectCallMutation.mockReset()
  mocks.toast.mockReset()
  mocks.toast.error.mockReset()
  mocks.toast.success.mockReset()
  mocks.liveKitRoomProps.length = 0
  latestContext = null
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.unstubAllEnvs()
})

describe("resolveInChatLiveKitUrl", () => {
  it("resolves supported candidate fields in priority order", () => {
    expect(resolveInChatLiveKitUrl({ serverUrl: DYNAMIC_URL })).toBe(DYNAMIC_URL)
    expect(resolveInChatLiveKitUrl({ server_url: DYNAMIC_URL })).toBe(DYNAMIC_URL)
    expect(resolveInChatLiveKitUrl({ liveKitServerUrl: DYNAMIC_URL })).toBe(
      DYNAMIC_URL,
    )
    expect(resolveInChatLiveKitUrl({ livekitServerUrl: DYNAMIC_URL })).toBe(
      DYNAMIC_URL,
    )
    expect(resolveInChatLiveKitUrl({ liveKitUrl: DYNAMIC_URL })).toBe(DYNAMIC_URL)
    expect(resolveInChatLiveKitUrl({ livekit: { url: DYNAMIC_URL } })).toBe(
      DYNAMIC_URL,
    )
    expect(
      resolveInChatLiveKitUrl({
        serverUrl: "wss://primary.livekit.cloud",
        server_url: "wss://secondary.livekit.cloud",
        liveKitServerUrl: "wss://third.livekit.cloud",
        livekit: { url: "wss://fourth.livekit.cloud" },
      }),
    ).toBe("wss://primary.livekit.cloud")
  })

  it("accepts wss:// and ws:// URLs and trims surrounding whitespace", () => {
    expect(
      resolveInChatLiveKitUrl({ serverUrl: `  ${DYNAMIC_URL}  ` }),
    ).toBe(DYNAMIC_URL)
    expect(resolveInChatLiveKitUrl({ serverUrl: "ws://localhost:7880" })).toBe(
      "ws://localhost:7880",
    )
  })

  it("rejects non-WebSocket, protocol-relative, backslash, control char, and empty URLs", () => {
    const invalid = [
      "https://livekit.example.com",
      "http://livekit.example.com",
      "javascript:alert(1)",
      "//evil.example",
      "wss://host\\evil",
      "wss://host\n.evil",
      "wss://host\r.evil",
      "wss://host\t.evil",
      "wss://host\0.evil",
      "",
      "   ",
    ]
    for (const serverUrl of invalid) {
      expect(resolveInChatLiveKitUrl({ serverUrl })).toBeNull()
    }
    expect(resolveInChatLiveKitUrl(null)).toBeNull()
    expect(resolveInChatLiveKitUrl(undefined)).toBeNull()
    expect(resolveInChatLiveKitUrl({})).toBeNull()
  })

  it("continues to alias fields when the primary field is absent or empty", () => {
    expect(
      resolveInChatLiveKitUrl({
        serverUrl: "",
        server_url: DYNAMIC_URL,
      }),
    ).toBe(DYNAMIC_URL)
    expect(
      resolveInChatLiveKitUrl({
        serverUrl: null,
        livekit: { url: DYNAMIC_URL },
      }),
    ).toBe(DYNAMIC_URL)
  })

  it("fails closed when the primary serverUrl is malformed even if an alias is valid", () => {
    expect(
      resolveInChatLiveKitUrl({
        serverUrl: "javascript:alert(1)",
        server_url: DYNAMIC_URL,
        liveKitServerUrl: DYNAMIC_URL,
      }),
    ).toBeNull()
    expect(
      resolveInChatLiveKitUrl({
        serverUrl: "//evil.example",
        livekit: { url: DYNAMIC_URL },
      }),
    ).toBeNull()
  })
})

describe("InChatCallProvider dynamic serverUrl handling", () => {
  it("startCall respects the dynamic serverUrl instead of VITE_LIVEKIT_URL", async () => {
    renderProvider()
    mockMutationResult(mocks.initiateCallMutation, {
      token: "start-token",
      serverUrl: DYNAMIC_URL,
      roomName: "room-1",
    })

    await act(async () => {
      await latestContext.startCall({ id: 11, name: "Friend" }, "video")
    })

    expect(mocks.toast.error).not.toHaveBeenCalled()
    expect(latestContext.activeCallSession.serverUrl).toBe(DYNAMIC_URL)
    expect(latestContext.isCallModalOpen).toBe(true)
    expect(JSON.parse(sessionStorage.getItem(STORAGE_KEY))).toMatchObject({
      token: "start-token",
      serverUrl: DYNAMIC_URL,
    })
    expect(lastRoomProps().serverUrl).toBe(DYNAMIC_URL)
    expect(lastRoomProps().token).toBe("start-token")
  })

  it.each([
    ["server_url", { token: "join-token", server_url: DYNAMIC_URL }],
    [
      "liveKitServerUrl",
      { token: "join-token", liveKitServerUrl: DYNAMIC_URL },
    ],
    [
      "livekit.url",
      { token: "join-token", livekit: { url: DYNAMIC_URL } },
    ],
  ])("joinCall respects dynamic serverUrl from %s", async (_label, response) => {
    renderProvider()
    mockMutationResult(mocks.joinCallMutation, response)

    await act(async () => {
      await latestContext.joinCall(
        { id: 21, name: "Friend" },
        { callType: "video" },
      )
    })

    expect(mocks.toast.error).not.toHaveBeenCalled()
    expect(latestContext.activeCallSession.serverUrl).toBe(DYNAMIC_URL)
    expect(latestContext.isCallModalOpen).toBe(true)
    expect(JSON.parse(sessionStorage.getItem(STORAGE_KEY)).serverUrl).toBe(
      DYNAMIC_URL,
    )
    expect(lastRoomProps().serverUrl).toBe(DYNAMIC_URL)
  })

  it.each([
    ["missing", { token: "t" }],
    ["javascript:", { token: "t", serverUrl: "javascript:alert(1)" }],
    ["protocol-relative", { token: "t", serverUrl: "//evil.example" }],
  ])("startCall fails closed when serverUrl is %s", async (_label, response) => {
    renderProvider()
    mockMutationResult(mocks.initiateCallMutation, response)

    await act(async () => {
      await latestContext.startCall({ id: 31, name: "Friend" }, "video")
    })

    expect(mocks.toast.error).toHaveBeenCalledWith(
      "Failed to acquire call server URL",
    )
    expect(latestContext.isCallModalOpen).toBe(false)
    expect(latestContext.activeCallSession).toBeNull()
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
    expect(mocks.liveKitRoomProps).toHaveLength(0)
  })

  it.each([
    ["missing", { token: "t" }],
    ["javascript:", { token: "t", serverUrl: "javascript:alert(1)" }],
    ["protocol-relative", { token: "t", serverUrl: "//evil.example" }],
  ])("joinCall fails closed when serverUrl is %s", async (_label, response) => {
    renderProvider()
    mockMutationResult(mocks.joinCallMutation, response)

    await act(async () => {
      await latestContext.joinCall(
        { id: 41, name: "Friend" },
        { callType: "video" },
      )
    })

    expect(mocks.toast.error).toHaveBeenCalledWith(
      "Failed to acquire call server URL",
    )
    expect(latestContext.isCallModalOpen).toBe(false)
    expect(latestContext.activeCallSession).toBeNull()
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
    expect(mocks.liveKitRoomProps).toHaveLength(0)
  })

  it("clears stored sessions lacking a valid serverUrl and keeps the modal closed", () => {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ token: "stale-token", serverUrl: "https://not-ws.example" }),
    )
    renderProvider()

    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
    expect(latestContext.activeCallSession).toBeNull()
    expect(latestContext.isCallModalOpen).toBe(false)
    expect(mocks.liveKitRoomProps).toHaveLength(0)
  })

  it("clears stored session missing serverUrl entirely", () => {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ token: "stale-token" }),
    )
    renderProvider()

    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
    expect(latestContext.activeCallSession).toBeNull()
    expect(latestContext.isCallModalOpen).toBe(false)
  })

  it("clears malformed stored session JSON", () => {
    sessionStorage.setItem(STORAGE_KEY, "{not-valid-json")
    renderProvider()

    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()
    expect(latestContext.activeCallSession).toBeNull()
    expect(latestContext.isCallModalOpen).toBe(false)
  })

  it("preserves a stored session with a valid dynamic serverUrl", () => {
    const stored = {
      token: "stored-token",
      serverUrl: DYNAMIC_URL,
      roomName: "room-stored",
      callType: "video",
      isInitiator: true,
      conversation: { id: 51, name: "Friend" },
      conversationId: 51,
    }
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
    renderProvider()

    expect(latestContext.activeCallSession).toEqual(stored)
    expect(latestContext.isCallModalOpen).toBe(true)
    expect(JSON.parse(sessionStorage.getItem(STORAGE_KEY))).toEqual(stored)
    expect(lastRoomProps().serverUrl).toBe(DYNAMIC_URL)
  })
})

describe("InChatCallModal serverUrl handling", () => {
  it("passes the dynamic serverUrl to LiveKitRoom", () => {
    act(() => {
      root.render(
        <InChatCallModal
          open
          onClose={() => {}}
          callSession={{
            token: "modal-token",
            serverUrl: DYNAMIC_URL,
            callType: "video",
          }}
          onEndCall={() => {}}
          conversation={{ id: 61, name: "Friend" }}
          currentUser={{ id: 7, name: "Tester" }}
        />,
      )
    })

    expect(mocks.liveKitRoomProps).toHaveLength(1)
    expect(mocks.liveKitRoomProps[0].serverUrl).toBe(DYNAMIC_URL)
    expect(mocks.liveKitRoomProps[0].token).toBe("modal-token")
  })

  it.each([
    ["missing", { token: "modal-token" }],
    [
      "malformed",
      { token: "modal-token", serverUrl: "javascript:alert(1)" },
    ],
    [
      "protocol-relative",
      { token: "modal-token", serverUrl: "//evil.example" },
    ],
  ])(
    "returns null when callSession.serverUrl is %s even with VITE_LIVEKIT_URL set",
    (_label, callSession) => {
      expect(import.meta.env.VITE_LIVEKIT_URL).toBe(
        "wss://livekit.catspeak.com.vn",
      )

      act(() => {
        root.render(
          <InChatCallModal
            open
            onClose={() => {}}
            callSession={callSession}
            onEndCall={() => {}}
            conversation={{ id: 61, name: "Friend" }}
            currentUser={{ id: 7, name: "Tester" }}
          />,
        )
      })

      expect(mocks.liveKitRoomProps).toHaveLength(0)
      // Only the mount container remains in document.body (no portal rendered).
      expect(document.body.children).toHaveLength(1)
    },
  )
})
