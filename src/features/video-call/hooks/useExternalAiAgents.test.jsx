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
  lastQueryArgs: null,
  toastInfo: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock("@/store/api/externalAgentsApi", () => ({
  useRegisterExternalAgentMutation: () => [
    mocks.registerMutation,
    { isLoading: false },
  ],
  useRefreshExternalAgentTokenMutation: () => [
    mocks.refreshMutation,
    { isLoading: false },
  ],
  useRemoveExternalAgentMutation: () => [
    mocks.removeMutation,
    { isLoading: false },
  ],
  useGetSessionExternalAgentsQuery: (sessionId, options) => {
    mocks.lastQueryArgs = { sessionId, options }
    return {
      data: options?.skip ? undefined : mocks.initialAgents,
      refetch: mocks.refetchList,
    }
  },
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
    emitData(topic, obj, participant = null) {
      const encoded = new TextEncoder().encode(JSON.stringify(obj))
      for (const cb of listeners.get(RoomEvent.DataReceived) || []) {
        cb(encoded, participant, undefined, topic)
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
  const rerender = async (nextProps) => {
    await act(async () => {
      root.render(<Harness hookRef={hookRef} {...nextProps} />)
    })
  }
  const getHook = () => hookRef.current
  getHook.rerender = rerender
  return getHook
}

beforeEach(() => {
  mocks.initialAgents = []
  mocks.lastQueryArgs = null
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
        metadata: JSON.stringify({
          is_external_agent: true,
          agent_id: "a1",
          owner_account_id: 20,
        }),
      },
    ]

    const getHook = await renderHook({
      sessionId: 101,
      lkRoom: createFakeLkRoom(),
      allParticipants,
      isHost: false,
      isCoHostWithAiSummary: true,
      isExternalAgentSupported: true,
      canManageExternalAgent: true,
      isAISession: false,
      user: { accountId: 20 },
      t: {},
    })

    expect(getHook().externalAgents).toHaveLength(2)
    expect(getHook().connectedExternalAgents).toHaveLength(1)
    expect(getHook().connectedExternalAgents[0].agentName).toBe("OpenClaw Bot")
    expect(getHook().hasConnectedExternalAgent).toBe(true)

    // Owner 20 (co-host with ai_summary) can remove a1, NOT a2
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
      isExternalAgentSupported: true,
      canManageExternalAgent: true,
      isAISession: false,
      user: { accountId: 10 },
      t: {},
    })

    expect(
      getHook().canRemoveAgent({ agentId: "other", ownerAccountId: 99 }),
    ).toBe(true)

    await act(async () => {
      await getHook().registerAgent("My Notetaker")
    })
    expect(mocks.registerMutation).toHaveBeenCalledWith({
      sessionId: 101,
      agentName: "My Notetaker",
    })
    expect(getHook().lastIssuedCredentials?.botToken).toBe("JWT_TOKEN_123")

    // Server-originated control packet (participant == null) triggers transparency toast & refetch
    await act(async () => {
      lkRoom.emitData(
        "external-agent-control",
        {
          action: "agent_registered",
          agent_id: "b2",
          agent_name: "Team Bot",
          owner_name: "Minh",
          owner_account_id: 30,
        },
        null,
      )
    })
    expect(mocks.toastInfo).toHaveBeenCalledTimes(1)
    expect(mocks.refetchList).toHaveBeenCalledTimes(1)

    // Backend emits `agent_added` as well — must also trigger refetch & toast
    await act(async () => {
      lkRoom.emitData(
        "external-agent-control",
        {
          action: "agent_added",
          agent_id: "b3",
          agent_name: "Summary Bot",
          owner_name: "Lan",
          owner_account_id: 31,
        },
        null,
      )
    })
    expect(mocks.toastInfo).toHaveBeenCalledTimes(2)
    expect(mocks.refetchList).toHaveBeenCalledTimes(2)
  })

  it("drops spoofed external-agent-control packets with non-null participant and accepts server packets", async () => {
    const lkRoom = createFakeLkRoom()
    const getHook = await renderHook({
      sessionId: 101,
      lkRoom,
      allParticipants: [],
      isHost: true,
      isExternalAgentSupported: true,
      canManageExternalAgent: true,
      isAISession: false,
      user: { accountId: 20 },
      t: {},
    })

    await act(async () => {
      await getHook().registerAgent("My Notetaker")
    })
    expect(getHook().lastIssuedCredentials?.agentId).toBe("a1")
    mocks.toastInfo.mockClear()
    mocks.refetchList.mockClear()

    // Spoofed removal packet from a participant (member or bot) must be silently dropped
    await act(async () => {
      lkRoom.emitData(
        "external-agent-control",
        {
          action: "agent_removed",
          agent_id: "a1",
          agent_name: "My Notetaker",
        },
        { identity: "99", name: "Spoofer" },
      )
      lkRoom.emitData(
        "external-agent-control",
        {
          action: "agent_registered",
          agent_id: "rogue",
          agent_name: "Rogue Bot",
          owner_account_id: 99,
          owner_name: "Spoofer",
        },
        { identity: "ext-agent-101-99-rogue", name: "Rogue Bot" },
      )
    })

    expect(getHook().lastIssuedCredentials?.botToken).toBe("JWT_TOKEN_123")
    expect(mocks.refetchList).not.toHaveBeenCalled()
    expect(mocks.toastInfo).not.toHaveBeenCalled()

    // Genuine server-originated control packet (participant == null) IS accepted
    await act(async () => {
      lkRoom.emitData(
        "external-agent-control",
        {
          action: "agent_removed",
          agent_id: "a1",
          agent_name: "My Notetaker",
        },
        null,
      )
    })

    expect(getHook().lastIssuedCredentials).toBeNull()
    expect(mocks.refetchList).toHaveBeenCalledTimes(1)
    expect(mocks.toastInfo).toHaveBeenCalledTimes(1)
  })

  it("enforces role-gated canRemoveAgent for host, ai_summary co-host, member, and plain co-host", async () => {
    const ownAgent = { agentId: "a1", ownerAccountId: 20 }
    const hostAgent = { agentId: "a0", ownerAccountId: 10 }
    const commonProps = {
      sessionId: 101,
      lkRoom: createFakeLkRoom(),
      allParticipants: [],
      isAISession: false,
      isExternalAgentSupported: true,
      user: { accountId: 20 },
      t: {},
    }

    // 1. Host can remove any agent
    const getHook = await renderHook({
      ...commonProps,
      isHost: true,
      isCoHostWithAiSummary: false,
      canManageExternalAgent: true,
    })
    expect(getHook().canRemoveAgent(ownAgent)).toBe(true)
    expect(getHook().canRemoveAgent(hostAgent)).toBe(true)

    // 2. Co-host with ai_summary can remove OWN only (denied removing Host's agent)
    await getHook.rerender({
      ...commonProps,
      isHost: false,
      isCoHostWithAiSummary: true,
      canManageExternalAgent: true,
    })
    expect(getHook().canRemoveAgent(ownAgent)).toBe(true)
    expect(getHook().canRemoveAgent(hostAgent)).toBe(false)

    // 3. Co-host without ai_summary returns false even for own agent
    await getHook.rerender({
      ...commonProps,
      isHost: false,
      isCoHostWithAiSummary: false,
      canManageExternalAgent: true,
    })
    expect(getHook().canRemoveAgent(ownAgent)).toBe(false)
    expect(getHook().canRemoveAgent(hostAgent)).toBe(false)

    // 4. Regular member returns false
    await getHook.rerender({
      ...commonProps,
      isHost: false,
      isCoHostWithAiSummary: false,
      canManageExternalAgent: false,
    })
    expect(getHook().canRemoveAgent(ownAgent)).toBe(false)
    expect(getHook().canRemoveAgent(hostAgent)).toBe(false)
  })

  it("skips RTK query and keeps externalAgents empty when isExternalAgentSupported is false", async () => {
    mocks.initialAgents = [
      {
        agentId: "a1",
        agentIdentity: "ext-agent-101-20-a1",
        agentName: "OpenClaw Bot",
        ownerAccountId: 20,
      },
    ]

    const getHook = await renderHook({
      sessionId: 101,
      lkRoom: createFakeLkRoom(),
      allParticipants: [{ identity: "20", name: "Quang", metadata: "{}" }],
      isHost: true,
      isExternalAgentSupported: false,
      canManageExternalAgent: false,
      isAISession: false,
      user: { accountId: 20 },
      t: {},
    })

    expect(mocks.lastQueryArgs?.options?.skip).toBe(true)
    expect(getHook().externalAgents).toEqual([])
    expect(getHook().connectedExternalAgents).toEqual([])
  })

  it("clears lastIssuedCredentials and local overrides when sessionId changes", async () => {
    const lkRoom = createFakeLkRoom()
    const baseProps = {
      sessionId: 101,
      lkRoom,
      allParticipants: [],
      isHost: true,
      isExternalAgentSupported: true,
      canManageExternalAgent: true,
      isAISession: false,
      user: { accountId: 20 },
      t: {},
    }
    const getHook = await renderHook(baseProps)

    await act(async () => {
      await getHook().registerAgent("My Notetaker")
    })
    expect(getHook().lastIssuedCredentials?.botToken).toBe("JWT_TOKEN_123")
    expect(getHook().externalAgents).toHaveLength(1)

    await getHook.rerender({
      ...baseProps,
      sessionId: 202,
    })

    expect(getHook().lastIssuedCredentials).toBeNull()
    expect(getHook().externalAgents).toEqual([])
  })

  it("preserves memoization stability when allParticipants gets a new array reference with unchanged external-agent signatures", async () => {
    const lkRoom = createFakeLkRoom()
    const user = { accountId: 20 }
    const t = {}
    const agentMeta = JSON.stringify({
      is_external_agent: true,
      agent_id: "a1",
      agent_name: "OpenClaw Bot",
      owner_account_id: 20,
      owner_name: "Quang",
    })

    const initialParticipants = [
      { identity: "20", name: "Quang", metadata: "{}" },
      {
        identity: "ext-agent-101-20-a1",
        name: "OpenClaw Bot",
        metadata: agentMeta,
      },
    ]

    const baseProps = {
      sessionId: 101,
      lkRoom,
      allParticipants: initialParticipants,
      isHost: true,
      isExternalAgentSupported: true,
      canManageExternalAgent: true,
      isAISession: false,
      user,
      t,
    }

    const getHook = await renderHook(baseProps)
    const firstResult = getHook()
    const firstConnected = firstResult.connectedExternalAgents

    // New array reference & churned human participant, but identical external agent signature
    const nextParticipants = [
      { identity: "20", name: "Quang (Speaking)", metadata: "{}" },
      { identity: "30", name: "Lan", metadata: "{}" },
      {
        identity: "ext-agent-101-20-a1",
        name: "OpenClaw Bot",
        metadata: agentMeta,
      },
    ]

    await getHook.rerender({
      ...baseProps,
      allParticipants: nextParticipants,
    })

    const secondResult = getHook()
    expect(Object.is(firstResult, secondResult)).toBe(true)
    expect(
      Object.is(firstConnected, secondResult.connectedExternalAgents),
    ).toBe(true)
  })
})
