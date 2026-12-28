// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import NetworkStatusPopover from "./NetworkStatusPopover"

const harness = vi.hoisted(() => ({
  context: null,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}))

vi.mock(
  "@/features/video-call/context/GlobalVideoCallProvider",
  () => ({
    useGlobalVideoCall: () => harness.context,
  }),
)

vi.mock("../context/videoCallHotContexts", () => ({
  useCallUplinkStats: (fallback) => fallback,
}))

vi.mock("./NetworkQualityBadge", () => ({
  default: () => null,
}))

vi.mock("./StatsForNerdsPanel", () => ({
  default: () => null,
}))

describe("NetworkStatusPopover data saver switch", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    harness.context = {
      uplinkGuard: {
        tier: 2,
        rttMs: 145,
        uplinkStatus: "poor",
        downlinkStatus: "good",
        cpuConstrained: false,
        cameraAutoPaused: false,
      },
      isDownlinkConstrained: false,
      tabHiddenPaused: false,
      isDataSaver: false,
      toggleDataSaver: vi.fn(),
    }
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("defaults OFF, pairs with the VPN/WARP hint when degraded, and toggles via toggleDataSaver", () => {
    act(() => {
      root.render(<NetworkStatusPopover />)
    })

    const trigger = container.querySelector(
      '[data-testid="network-status-trigger"]',
    )
    expect(trigger).not.toBeNull()
    act(() => {
      trigger.click()
    })

    const popover = container.querySelector(
      '[data-testid="network-status-popover"]',
    )
    expect(popover).not.toBeNull()

    const toggle = popover.querySelector(
      '[data-testid="network-data-saver-toggle"]',
    )
    expect(toggle).not.toBeNull()
    expect(toggle.getAttribute("role")).toBe("switch")
    expect(toggle.getAttribute("aria-checked")).toBe("false")
    expect(toggle.className).toContain("min-h-[44px]")
    expect(popover.textContent).toContain("Tiết kiệm dữ liệu")
    expect(
      popover.querySelector('[data-testid="network-vpn-warp-hint"]'),
    ).not.toBeNull()

    act(() => {
      toggle.click()
    })
    expect(harness.context.toggleDataSaver).toHaveBeenCalledTimes(1)
  })

  it("reflects active state and hides the VPN/WARP hint when the connection is healthy", () => {
    harness.context.isDataSaver = true
    harness.context.uplinkGuard = {
      tier: 0,
      rttMs: 40,
      uplinkStatus: "good",
      downlinkStatus: "good",
      cpuConstrained: false,
      cameraAutoPaused: false,
    }

    act(() => {
      root.render(<NetworkStatusPopover />)
    })

    act(() => {
      container
        .querySelector('[data-testid="network-status-trigger"]')
        .click()
    })

    const popover = container.querySelector(
      '[data-testid="network-status-popover"]',
    )
    const toggle = popover.querySelector(
      '[data-testid="network-data-saver-toggle"]',
    )
    expect(toggle.getAttribute("aria-checked")).toBe("true")
    expect(toggle.querySelector(".bg-amber-600")).not.toBeNull()
    expect(
      popover.querySelector('[data-testid="network-vpn-warp-hint"]'),
    ).toBeNull()
  })
})
