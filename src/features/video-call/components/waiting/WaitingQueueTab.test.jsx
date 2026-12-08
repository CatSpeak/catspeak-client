// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("react-hot-toast", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    loading: vi.fn(() => "loading-id"),
    dismiss: vi.fn(),
  },
}))

const queueData = {
  data: {
    pending: [
      {
        accountId: 9,
        fullName: "Lan Nguyen",
        username: "lan.nguyen",
        avatarUrl: "https://cdn.example.com/lan.png",
      },
    ],
    pendingCount: 1,
  },
}

vi.mock("@/store/api/roomsApi", () => ({
  useGetWaitingQueueQuery: () => ({
    data: queueData,
    isLoading: false,
    refetch: vi.fn(),
  }),
  useAdmitWaitingMutation: () => [vi.fn(), { isLoading: false }],
  useRejectWaitingMutation: () => [vi.fn(), { isLoading: false }],
  useInviteToRoomMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      rooms: {
        videoCall: {
          waitingQueue: {
            userLabel: "Người dùng",
            pendingLabel: "Đang chờ duyệt",
            admit: "Duyệt",
            reject: "Từ chối",
          },
          participantList: {},
        },
      },
    },
  }),
}))

import WaitingQueueTab from "./WaitingQueueTab"

let mounted = null

const renderTab = async () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(<WaitingQueueTab roomId={42} />)
  })
  mounted = { container, root }
  return mounted
}

beforeEach(() => {
  mounted = null
})

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
})

// RC-08/RC-11: the waiting queue must show the real member identity carried by
// WaitingEntryDto, not a bare "User #1247" placeholder.
describe("WaitingQueueTab identity rendering", () => {
  it("renders the DTO fullName and avatar instead of the account id", async () => {
    const { container } = await renderTab()

    expect(container.textContent).toContain("Lan Nguyen")
    expect(container.textContent).not.toContain("Người dùng #9")
    expect(container.textContent).not.toContain("#9")

    const img = container.querySelector("img")
    const hasAvatarEverywhere =
      img?.getAttribute("src") === "https://cdn.example.com/lan.png" ||
      container.innerHTML.includes("https://cdn.example.com/lan.png")
    expect(hasAvatarEverywhere).toBe(true)
  })
})
