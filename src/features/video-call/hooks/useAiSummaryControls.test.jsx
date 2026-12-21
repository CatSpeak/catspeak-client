// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { RoomEvent } from "livekit-client"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  startMutation: vi.fn(),
  stopMutation: vi.fn(),
  statusQueryData: null,
  toastInfo: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock("@/store/api/aiSummaryApi", () => ({
  useStartAiSummaryMutation: () => [mocks.startMutation, { isLoading: false }],
  useStopAiSummaryMutation: () => [mocks.stopMutation, { isLoading: false }],
  useGetAiSummaryStatusQuery: () => ({ data: mocks.statusQueryData }),
}))

vi.mock("react-hot-toast", () => ({
  toast: {
    info: mocks.toastInfo,
    success: mocks.toastSuccess,
    error: mocks.toastError,
  },
}))

import { useAiSummaryControls } from "./useAiSummaryControls"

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
    emitData(topic, obj, participant = { name: "Member A", identity: "20" }) {
      const encoded = new TextEncoder().encode(JSON.stringify(obj))
      for (const cb of listeners.get(RoomEvent.DataReceived) || []) {
        cb(encoded, participant, undefined, topic)
      }
    },
  }
}

let mounted = null

const Harness = ({ hookRef, ...props }) => {
  const result = useAiSummaryControls(props)
  React.useEffect(() => {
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
  mocks.startMutation.mockReset().mockReturnValue({
    unwrap: vi.fn().mockResolvedValue({
      enabled: true,
      startedAt: 1797760000000,
      startedBy: "10",
      language: "multi",
    }),
  })
  mocks.stopMutation.mockReset().mockReturnValue({
    unwrap: vi.fn().mockResolvedValue({
      enabled: false,
      startedAt: null,
      language: "multi",
    }),
  })
  mocks.statusQueryData = null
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

describe("useAiSummaryControls", () => {
  it("hydrates initial enabled status from backend query for late joiners", async () => {
    mocks.statusQueryData = {
      enabled: true,
      startedAt: 1797760000000,
      startedBy: "10",
      language: "multi",
    }
    const lkRoom = createFakeLkRoom()
    const getHook = await renderHook({
      sessionId: 101,
      lkRoom,
      isHost: false,
      isCoHost: false,
      isAISession: false,
      user: { accountId: 20, fullName: "Bob" },
      t: {},
    })

    expect(getHook().isAiSummaryEnabled).toBe(true)
    expect(getHook().aiSummaryStartedAt).toBe(1797760000000)
    expect(getHook().canManageAiSummary).toBe(false)
  })

  it("updates state in real time on summary-control enable and disable packets", async () => {
    const lkRoom = createFakeLkRoom()
    const getHook = await renderHook({
      sessionId: 101,
      lkRoom,
      isHost: false,
      isCoHost: false,
      isAISession: false,
      user: { accountId: 20, fullName: "Bob" },
      t: {},
    })

    expect(getHook().isAiSummaryEnabled).toBe(false)

    await act(async () => {
      lkRoom.emitData("summary-control", {
        action: "enable_summary",
        enabled: true,
        started_at: 1797760123000,
        started_by: "10",
        language: "multi",
      })
    })
    expect(getHook().isAiSummaryEnabled).toBe(true)
    expect(getHook().aiSummaryStartedAt).toBe(1797760123000)

    await act(async () => {
      lkRoom.emitData("summary-control", {
        action: "disable_summary",
        enabled: false,
        assets_deleted: true,
      })
    })
    expect(getHook().isAiSummaryEnabled).toBe(false)
    expect(getHook().aiSummaryStartedAt).toBeNull()
  })

  it("notifies host when a member sends summary-request packet", async () => {
    const lkRoom = createFakeLkRoom()
    await renderHook({
      sessionId: 101,
      lkRoom,
      isHost: true,
      isCoHost: false,
      isAISession: false,
      user: { accountId: 10, fullName: "Host" },
      t: {},
    })

    await act(async () => {
      lkRoom.emitData("summary-request", {
        action: "request_enable_summary",
        requester_id: "20",
        requester_name: "Minh",
      })
    })

    expect(mocks.toastInfo).toHaveBeenCalledTimes(1)
    expect(mocks.toastInfo.mock.calls[0][0]).toContain("Minh")
  })

  it("calls start and stop mutations with deleteAssets flag for host", async () => {
    const lkRoom = createFakeLkRoom()
    const getHook = await renderHook({
      sessionId: 101,
      lkRoom,
      isHost: true,
      isCoHost: false,
      isAISession: false,
      user: { accountId: 10, fullName: "Host" },
      t: {},
    })

    await act(async () => {
      await getHook().startAiSummary()
    })
    expect(mocks.startMutation).toHaveBeenCalledWith({
      sessionId: 101,
      language: "multi",
    })
    expect(getHook().isAiSummaryEnabled).toBe(true)

    await act(async () => {
      await getHook().stopAiSummary(true)
    })
    expect(mocks.stopMutation).toHaveBeenCalledWith({
      sessionId: 101,
      deleteAssets: true,
    })
    expect(getHook().isAiSummaryEnabled).toBe(false)
  })

  it("publishes summary-request packet with cooldown for non-host members", async () => {
    const lkRoom = createFakeLkRoom()
    const publishData = vi.fn().mockResolvedValue(undefined)
    const getHook = await renderHook({
      sessionId: 101,
      lkRoom,
      localParticipant: { publishData },
      isHost: false,
      isCoHost: false,
      isAISession: false,
      user: { accountId: 20, fullName: "Quang" },
      t: {},
    })

    await act(async () => {
      await getHook().requestHostEnableAiSummary()
    })
    expect(publishData).toHaveBeenCalledTimes(1)
    const [encoded, opts] = publishData.mock.calls[0]
    expect(opts.topic).toBe("summary-request")
    const decoded = JSON.parse(new TextDecoder().decode(encoded))
    expect(decoded.requester_name).toBe("Quang")

    // Second immediate click blocked by cooldown
    await act(async () => {
      await getHook().requestHostEnableAiSummary()
    })
    expect(publishData).toHaveBeenCalledTimes(1)
  })
})
