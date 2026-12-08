// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

// RC-09 wave-2 games slice. These live under `src/features/video-call/**` because
// that is the only vitest include glob covering the game hub wiring
// (`GameSpotlight` is a video-call tile component). Providers/modals are mocked
// so the tests only exercise the game files changed by this slice.
const harness = vi.hoisted(() => ({
  game: { gameState: "idle", gameType: null, isSpectator: false, exitGame: () => {} },
  apiRoomId: 42,
  historyArgs: null,
  historyState: { data: null, isLoading: false, isFetching: false, isError: false },
  signalr: { buildCalls: 0, startCalls: 0 },
}))

vi.mock("@/features/games/context/GameContext", () => ({
  useGame: () => harness.game,
  isObserverParticipant: () => false,
}))

vi.mock("@/features/games/components/picture-it/components/PictureITOverlay", () => ({
  default: ({ mode }) => <div data-testid="picture-overlay">{mode}</div>,
}))

vi.mock("@/features/games/components/crack-it/CrackItOverlay", () => ({
  default: ({ mode }) => <div data-testid="crack-overlay">{mode}</div>,
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ token: "test-token" }),
}))

vi.mock("@store", () => ({
  store: { getState: () => ({ auth: { token: "test-token" } }) },
}))

vi.mock("react-redux", () => ({
  useSelector: () => harness.apiRoomId,
}))

vi.mock("@/store/api/roomsApi", () => ({
  useGetGameHistoryQuery: (args, options) => {
    harness.historyArgs = { args, options }
    return harness.historyState
  },
}))

vi.mock("@microsoft/signalr", () => {
  class HubConnectionBuilder {
    withUrl() {
      return this
    }
    withAutomaticReconnect() {
      return this
    }
    configureLogging() {
      return this
    }
    build() {
      harness.signalr.buildCalls += 1
      return {
        on: () => {},
        start: () => {
          harness.signalr.startCalls += 1
          return Promise.resolve()
        },
        stop: () => Promise.resolve(),
        invoke: () => Promise.resolve(),
        state: 1,
      }
    }
  }
  return {
    HubConnectionBuilder,
    HubConnectionState: { Connected: 1, Connecting: 0 },
    LogLevel: { None: 0 },
    HttpTransportType: { ServerSentEvents: 1, LongPolling: 2 },
  }
})

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {}, language: "en" }),
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ children }) => <div>{children}</div>,
}))
vi.mock("@/shared/components/ui/buttons/IconButton", () => ({
  default: () => null,
}))
vi.mock("@/shared/components/ui/Label", () => ({ default: () => null }))
vi.mock("@/shared/components/ui/indicators/LoadingSpinner", () => ({
  default: () => <div data-testid="loading" />,
}))
vi.mock("@/shared/components/ui/indicators/EmptyState", () => ({
  default: ({ message }) => <div data-testid="empty-state">{message}</div>,
}))
vi.mock("@/shared/components/ui/inputs/DatePicker", () => ({
  default: () => null,
}))
vi.mock("@/shared/components/ui/animations", () => ({
  StackTransition: ({ children }) => <div>{children}</div>,
}))
vi.mock("@/features/games/components/shared/HistoryMatchItem", () => ({
  default: () => null,
}))
vi.mock("@/features/games/components/shared/HistoryMatchDetail", () => ({
  default: () => null,
}))

import { useGameSignaling } from "@/features/games/hooks/useGameSignaling"
import GameSpotlight from "@/features/video-call/components/GameSpotlight"
import GameHistoryModal from "@/features/games/components/shared/GameHistoryModal"
import PuzzleCenter from "@/features/games/components/crack-it/PuzzleCenter"

let mounted = null

const render = async (ui) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(ui)
  })
  mounted = { container, root }
  return mounted
}

beforeEach(() => {
  harness.game = {
    gameState: "idle",
    gameType: null,
    isSpectator: false,
    exitGame: () => {},
  }
  harness.apiRoomId = 42
  harness.historyArgs = null
  harness.historyState = {
    data: null,
    isLoading: false,
    isFetching: false,
    isError: false,
  }
  harness.signalr.buildCalls = 0
  harness.signalr.startCalls = 0
})

afterEach(async () => {
  if (mounted) {
    const { container, root } = mounted
    await act(async () => {
      root.unmount()
    })
    container.remove()
  }
  mounted = null
})

describe("useGameSignaling lazy /hubs/game", () => {
  it("does not open a connection until ensureConnected() is awaited", async () => {
    const apiRef = { current: null }
    const Probe = () => {
      const api = useGameSignaling({}, false)
      useEffect(() => {
        apiRef.current = api
      }, [api])
      return null
    }

    await render(<Probe />)
    expect(harness.signalr.buildCalls).toBe(0)

    // Kick the lazy connect, then let act flush the effect that resolves it.
    let pending
    await act(async () => {
      pending = apiRef.current.ensureConnected()
    })
    const connected = await pending

    expect(connected).toBe(true)
    expect(harness.signalr.buildCalls).toBe(1)
    expect(harness.signalr.startCalls).toBe(1)
  })

  it("opens immediately when the hub is enabled by the provider", async () => {
    const Probe = () => {
      useGameSignaling({}, true)
      return null
    }

    await render(<Probe />)
    expect(harness.signalr.buildCalls).toBe(1)
  })
})

describe("GameSpotlight overlay selection", () => {
  it("picks the Crack It overlay for crack_it without conditional hooks", async () => {
    harness.game = { gameState: "playing", gameType: "crack_it" }
    const { container } = await render(<GameSpotlight />)
    expect(container.querySelector('[data-testid="crack-overlay"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="picture-overlay"]')).toBeNull()
  })

  it("picks the Picture IT overlay for picture_it", async () => {
    harness.game = { gameState: "playing", gameType: "picture_it" }
    const { container } = await render(<GameSpotlight />)
    expect(container.querySelector('[data-testid="picture-overlay"]')).not.toBeNull()
  })

  it("renders nothing while the game is idle", async () => {
    harness.game = { gameState: "idle", gameType: "crack_it" }
    const { container } = await render(<GameSpotlight />)
    expect(container.firstChild).toBeNull()
  })
})

describe("GameHistoryModal canonical apiRoomId", () => {
  it("passes the numeric redux room id for a class-room slug", async () => {
    harness.apiRoomId = 42
    harness.historyState = {
      data: { items: [] },
      isLoading: false,
      isFetching: false,
      isError: false,
    }

    await render(
      <GameHistoryModal open onClose={() => {}} roomName="class-42" />,
    )

    expect(harness.historyArgs.args.roomId).toBe(42)
    expect(typeof harness.historyArgs.args.roomId).toBe("number")
    expect(harness.historyArgs.options.skip).toBe(false)
  })

  it("skips the query when no canonical room id can be derived", async () => {
    harness.apiRoomId = null

    await render(
      <GameHistoryModal open onClose={() => {}} roomName="class-abc" />,
    )

    expect(harness.historyArgs.args.roomId).toBeNull()
    expect(harness.historyArgs.options.skip).toBe(true)
  })

  it("shows the error empty state when the history request fails", async () => {
    harness.historyState = {
      data: undefined,
      isLoading: false,
      isFetching: false,
      isError: true,
    }

    const { container } = await render(
      <GameHistoryModal open onClose={() => {}} roomName={42} />,
    )

    expect(container.querySelector('[data-testid="empty-state"]')).not.toBeNull()
  })
})

describe("PuzzleCenter image fallback", () => {
  it("shows a fallback and retry control when the image fails to load", async () => {
    harness.game = {
      puzzle: {
        image_url: "https://image.pollinations.ai/prompt/cat",
        word_mask: "-",
        word_count: 1,
      },
      currentRound: null,
      gameLanguage: "en",
    }

    const { container } = await render(<PuzzleCenter />)
    const img = container.querySelector("img")
    expect(img).not.toBeNull()

    await act(async () => {
      img.dispatchEvent(new window.Event("error"))
    })

    const text = container.textContent
    expect(text).toContain("Image unavailable")
    expect(
      Array.from(container.querySelectorAll("button")).some((button) =>
        /retry/i.test(button.textContent || ""),
      ),
    ).toBe(true)
  })
})
