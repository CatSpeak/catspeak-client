// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { RoomEvent } from "livekit-client"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  registerMutation: vi.fn(),
  refreshMutation: vi.fn(),
  removeMutation: vi.fn(),
  refetchList: vi.fn(),
  initialAgents: [],
  toastInfo: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock("@/store/api/externalAgentsApi", () => ({
  useRegisterExternalAgentMutation: () => [mocks.registerMutation, { isLoading: false }],
  useRefreshExternalAgentTokenMutation: () => [mocks.refreshMutation, { isLoading: false }],
  useRemoveExternalAgentMutation: () => [mocks.removeMutation, { isLoading: false }],
  useGetSessionExternalAgentsQuery: () => ({
    data: mocks.initialAgents,
    refetch: mocks.refetchList,
  }),
}))

vi.mock("react-hot-toast", () => ({
  toast: {
    info: mocks.toastInfo,
    success: mocks.toastSuccess,
    error: mocks.toastError,
  },
}))

import { useExternalAiAgents } from "./useExternalAiAgents"

const createFakeLkRoom = () => {
  const listeners = new Map()
  return {
    on: vi.fn((event, cb) => {
      if (!listeners.has(event)) listeners.set(event, new Set())
      listeners.get(event).add(cb)
    }),
    off: vi.fn((event, cb) => {
      listeners.get(event)?.delete(cb)
    }),
    emitData(topic, obj) {
      const encoded = new TextEncoder().encode(JSON.stringify(obj))
      for (const cb of listeners.get(RoomEvent.DataReceived) || []) {
        cb(encoded, null, undefined, topic)
      }
    },
  }
}

let mounted = null

const Harness = ({ hookRef, ...props }) => {
  const result = useExternalAiAgents(props)
  useEffect(() => {
    hookRef.current = result
  })
  return null
}

const renderHook = async (props) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  const hookRef = { current: null }
  await act(async () => {
    root.render(<Harness hookRef={hookRef} {...props} />)
  })
  mounted = { container, root }
  return () => hookRef.current
}

beforeEach(() => {
  mocks.initialAgents = []
  mocks.refetchList.mockReset()
  mocks.registerMutation.mockReset().mockReturnValue({
    unwrap: vi.fn().mockResolvedValue({
      agentId: "a1",
      agentIdentity: "ext-agent-101-20-a1",
      agentName: "My Notetaker",
      ownerAccountId: 20,
      ownerName: "Quang",
      serverUrl: "wss://livekit.test",
      roomName: "cs-session-101",
      botToken: "JWT_TOKEN_123",
      tokenExpiresAt: Date.now() + 600_000,
      requestTopic: "external-agent-request",
      responseTopic: "external-agent-response",
    }),
  })
  mocks.refreshMutation.mockReset().mockReturnValue({
    unwrap: vi.fn().mockResolvedValue({
      agentId: "a1",
      agentIdentity: "ext-agent-101-20-a1",
      agentName: "My Notetaker",
      ownerAccountId: 20,
      ownerName: "Quang",
      serverUrl: "wss://livekit.test",
      roomName: "cs-session-101",
      botToken: "JWT_TOKEN_REFRESHED",
      tokenExpiresAt: Date.now() + 600_000,
    }),
  })
  mocks.removeMutation.mockReset().mockReturnValue({
    unwrap: vi.fn().mockResolvedValue(true),
  })
  mocks.toastInfo.mockClear()
  mocks.toastSuccess.mockClear()
  mocks.toastError.mockClear()
})

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
})

describe("useExternalAiAgents", () => {
  it("merges registered agents with live LiveKit external agent participants", async () => {
    mocks.initialAgents = [
      {
        agentId: "a1",
        agentIdentity: "ext-agent-101-20-a1",
        agentName: "OpenClaw Bot",
        ownerAccountId: 20,
        ownerName: "Quang",
      },
      {
        agentId: "a2",
        agentIdentity: "ext-agent-101-30-a2",
        agentName: "Waiting Bot",
        ownerAccountId: 30,
        ownerName: "Lan",
      },
    ]

    const allParticipants = [
      { identity: "20", name: "Quang", metadata: "{}" },
      {
        identity: "ext-agent-101-20-a1",
        name: "OpenClaw Bot",
        metadata: JSON.stringify({ is_external_agent: true, agent_id: "a1", owner_account_id: 20 }),
      },
    ]

    const getHook = await renderHook({
      sessionId: 101,
      lkRoom: createFakeLkRoom(),
      allParticipants,
      isHost: false,
      isCoHost: false,
      isAISession: false,
      user: { accountId: 20 },
      t: {},
    })

    expect(getHook().externalAgents).toHaveLength(2)
    expect(getHook().connectedExternalAgents).toHaveLength(1)
    expect(getHook().connectedExternalAgents[0].agentName).toBe("OpenClaw Bot")
    expect(getHook().hasConnectedExternalAgent).toBe(true)

    // Owner 20 can remove a1, NOT a2
    expect(getHook().canRemoveAgent(getHook().externalAgents[0])).toBe(true)
    expect(getHook().canRemoveAgent(getHook().externalAgents[1])).toBe(false)
  })

  it("allows Host to remove any member's external agent and registers credentials in memory only", async () => {
    const lkRoom = createFakeLkRoom()
    const getHook = await renderHook({
      sessionId: 101,
      lkRoom,
      allParticipants: [],
      isHost: true,
      isCoHost: false,
      isAISession: false,
      user: { accountId: 10 },
      t: {},
    })

    expect(getHook().canRemoveAgent({ agentId: "other", ownerAccountId: 99 })).toBe(true)

    await act(async () => {
      await getHook().registerAgent("My Notetaker")
    })
    expect(mocks.registerMutation).toHaveBeenCalledWith({
      sessionId: 101,
      agentName: "My Notetaker",
    })
    expect(getHook().lastIssuedCredentials?.botToken).toBe("JWT_TOKEN_123")

    // Control packet from another participant triggers transparency toast & refetch
    await act(async () => {
      lkRoom.emitData("external-agent-control", {
        action: "agent_registered",
        agent_id: "b2",
        agent_name: "Team Bot",
        owner_name: "Minh",
        owner_account_id: 30,
      })
    })
    expect(mocks.toastInfo).toHaveBeenCalled()
    expect(mocks.refetchList).toHaveBeenCalled()
  })
})
