// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import QueuePage from "./QueuePage"

const harness = vi.hoisted(() => ({
  navigate: vi.fn(),
  handlers: null,
  locationState: null,
  joinQueue: vi.fn(() => Promise.resolve()),
  leaveQueue: vi.fn(() => Promise.resolve()),
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => harness.navigate,
  useLocation: () => ({ state: harness.locationState }),
}))

vi.mock("@store", () => ({
  store: { getState: () => ({ auth: { token: "jwt" } }) },
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      rooms: {
        queue: {
          waitingForPairing: "Đang tìm bạn",
          matchFound: "Đã ghép",
          error: "{{msg}}",
          connectingToQueue: "Đang kết nối",
        },
      },
    },
  }),
}))

vi.mock("@/features/queue", () => ({
  useQueueSignaling: (handlers) => {
    harness.handlers = handlers
    return {
      isConnected: true,
      joinQueue: harness.joinQueue,
      leaveQueue: harness.leaveQueue,
    }
  },
  QueueStatusCard: () => <div data-testid="queue-status-card" />,
}))

describe("ISS-53: QueuePage background adapts to dark mode", () => {
  let container
  let root

  beforeEach(() => {
    harness.navigate.mockReset()
    harness.handlers = null
    harness.locationState = null
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => {
      root.render(<QueuePage />)
    })
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
    document.body.innerHTML = ""
    vi.unstubAllGlobals()
  })

  it("swaps the pink gradient for dark surfaces", () => {
    const page = container.firstElementChild
    expect(page.className).toContain("dark:from-[#0F0F0F]")
    expect(page.className).toContain("dark:to-[#241014]")
    expect(page.className).toContain("dark:text-white")
  })
})

describe("RC-01: queue matchmaking fallback", () => {
  let container
  let root

  const renderQueue = async () => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root.render(<QueuePage />)
    })
  }

  beforeEach(() => {
    vi.useFakeTimers()
    harness.navigate.mockReset()
    harness.handlers = null
    harness.locationState = { roomType: "OneToOne", language: "en" }
    harness.joinQueue.mockClear()
  })

  afterEach(() => {
    act(() => {
      root?.unmount()
    })
    container?.remove()
    document.body.innerHTML = ""
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it("polls /api/queue/status and navigates with the matched sessionId", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        status: "success",
        data: { roomId: 784, sessionId: 55, position: 0 },
      }),
    })
    vi.stubGlobal("fetch", fetchMock)

    await renderQueue()

    await act(async () => {
      harness.handlers.QueueJoined({ position: 1 })
    })

    await act(async () => {
      vi.advanceTimersByTime(3000)
      await Promise.resolve()
      await Promise.resolve()
    })

    await act(async () => {
      vi.advanceTimersByTime(1000)
    })

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/queue/status"),
      expect.objectContaining({
        headers: { Authorization: "Bearer jwt" },
      }),
    )
    expect(harness.navigate).toHaveBeenCalledWith("/en/meet/784", {
      state: { fromQueue: true, sessionId: 55 },
    })
  })

  it("passes sessionId through the SignalR MatchFound payload", async () => {
    await renderQueue()

    await act(async () => {
      harness.handlers.MatchFound({ roomId: 9, sessionId: 77 })
    })

    await act(async () => {
      vi.advanceTimersByTime(1000)
    })

    expect(harness.navigate).toHaveBeenCalledWith("/en/meet/9", {
      state: { fromQueue: true, sessionId: 77 },
    })
  })
})
