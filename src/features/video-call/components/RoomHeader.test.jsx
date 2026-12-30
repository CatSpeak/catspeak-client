// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import RoomHeader from "./RoomHeader"

const harness = vi.hoisted(() => ({
  context: null,
}))

vi.mock("react-router-dom", () => ({
  useParams: () => ({ lang: "en", id: "42" }),
  Link: ({ children, to, ...rest }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}))

vi.mock("@/shared/assets/icons/logo", () => ({
  MainLogo: "main.svg",
  MainLogoDark: "main-dark.svg",
  IconLogo: "icon.svg",
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => harness.context,
}))

vi.mock("@/features/video-call", () => ({
  useSessionTimer: () => ({
    formattedRemaining: "10:00",
    formattedMax: "30:00",
    hasDuration: false,
  }),
}))

vi.mock("@/store/api/roomsApi", () => ({
  useCreateRoomInviteLinkMutation: () => [vi.fn()],
}))

vi.mock("@/features/bug-report/components/BugReportModal", () => ({
  default: () => null,
}))

vi.mock("@/features/rooms", () => ({
  RoomBadges: () => null,
}))

vi.mock("@/features/rooms/utils/formatters", () => ({
  formatLevel: (v) => v,
  formatTopic: (v) => v,
  getValidRoomTopics: () => [],
}))

describe("RoomHeader & NetworkStatusPopover", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    harness.context = {
      room: { id: 42, name: "Speaking Practice", creatorId: 7 },
      user: { accountId: 7 },
      closingRemainingSeconds: null,
      showTroubleshoot: false,
      setShowTroubleshoot: vi.fn(),
      isAISession: false,
      isExternalAgentSupported: false,
      connectedExternalAgents: [],
      setShowExternalAgentModal: vi.fn(),
      isDownlinkConstrained: false,
      tabHiddenPaused: false,
      isDataSaver: false,
      toggleDataSaver: vi.fn(),
      disableVideoEffects: vi.fn(),
      uplinkGuard: {
        tier: 2,
        rttMs: 145,
        uplinkStatus: "poor",
        downlinkStatus: "good",
        cpuConstrained: true,
        cameraAutoPaused: true,
        reEnableCamera: vi.fn(),
      },
    }
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("renders NetworkStatusPopover in RoomHeader opening downward with RTT, status, and >=44px recovery buttons", () => {
    act(() => {
      root.render(<RoomHeader />)
    })

    const trigger = container.querySelector(
      '[data-testid="network-status-trigger"]',
    )
    expect(trigger).not.toBeNull()
    expect(trigger.getAttribute("data-placement")).toBe("bottom")
    expect(trigger.className).toContain("min-h-[44px]")
    expect(trigger.className).toContain("min-w-[44px]")
    expect(trigger.textContent).toContain("145ms")

    act(() => {
      trigger.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const popover = container.querySelector(
      '[data-testid="network-status-popover"]',
    )
    expect(popover).not.toBeNull()
    expect(popover.getAttribute("data-placement")).toBe("bottom")
    expect(popover.className).toContain("sm:absolute")
    expect(popover.className).toContain("sm:top-full")
    expect(popover.className).toContain("sm:w-80")
    expect(popover.className).toContain("max-w-[calc(100vw-1rem)]")
    expect(
      popover.querySelector('[data-testid="network-rtt-value"]').textContent,
    ).toBe("145 ms")
    expect(
      popover.querySelector('[data-testid="network-vpn-warp-hint"]'),
    ).not.toBeNull()
    expect(popover.textContent).toContain(
      "If you are using a VPN or WARP, try turning it off to reduce lag.",
    )

    const buttons = Array.from(popover.querySelectorAll("button"))
    const disableBtn = buttons.find((b) =>
      b.textContent.includes("Disable effects"),
    )
    const reEnableBtn = buttons.find((b) =>
      b.textContent.includes("Re-enable camera"),
    )
    expect(disableBtn).toBeTruthy()
    expect(disableBtn.className).toContain("min-h-[44px]")
    expect(reEnableBtn).toBeTruthy()
    expect(reEnableBtn.className).toContain("min-h-[44px]")

    act(() => {
      disableBtn.click()
      reEnableBtn.click()
    })
    expect(harness.context.disableVideoEffects).toHaveBeenCalled()
    expect(harness.context.uplinkGuard.reEnableCamera).toHaveBeenCalled()

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
    })
    expect(
      container.querySelector('[data-testid="network-status-popover"]'),
    ).toBeNull()
  })

  it("shows the data saver pill only when active and toggles it on click", () => {
    act(() => {
      root.render(<RoomHeader />)
    })
    expect(
      container.querySelector('[data-testid="data-saver-pill"]'),
    ).toBeNull()

    harness.context.isDataSaver = true
    act(() => {
      root.render(<RoomHeader />)
    })

    const pill = container.querySelector('[data-testid="data-saver-pill"]')
    expect(pill).not.toBeNull()
    expect(pill.getAttribute("type")).toBe("button")
    expect(pill.getAttribute("aria-pressed")).toBe("true")
    expect(pill.className).toContain("min-h-[44px]")
    expect(pill.className).toContain("min-w-[44px]")
    expect(pill.textContent).toContain("Data saver")

    act(() => {
      pill.click()
    })
    expect(harness.context.toggleDataSaver).toHaveBeenCalledTimes(1)
  })

  it("renders REC badge with live elapsed timer anchored to recordingStartTime only while recording", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-12-30T05:00:05.000Z"))

    try {
      act(() => {
        root.render(<RoomHeader />)
      })
      expect(
        container.querySelector('[data-testid="room-header-rec-badge"]'),
      ).toBeNull()

      harness.context.isRecording = true
      harness.context.recordingStartTime = "2026-12-30T04:58:00.000Z"

      await act(async () => {
        root.render(<RoomHeader />)
        await Promise.resolve()
      })

      const badge = container.querySelector(
        '[data-testid="room-header-rec-badge"]',
      )
      const timer = container.querySelector(
        '[data-testid="room-header-rec-timer"]',
      )
      expect(badge).not.toBeNull()
      expect(badge.getAttribute("role")).toBe("status")
      expect(badge.getAttribute("aria-live")).toBe("off")
      expect(badge.textContent).toContain("REC")
      expect(timer.textContent).toBe("02:05")

      await act(async () => {
        await vi.advanceTimersByTimeAsync(2_000)
      })
      expect(timer.textContent).toBe("02:07")
    } finally {
      vi.useRealTimers()
    }
  })
})
