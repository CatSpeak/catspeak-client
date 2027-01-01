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

function makeEmptyRoom() {
  return {
    engine: {
      pcManager: {
        publisher: { getStats: vi.fn(async () => new Map()) },
        subscriber: { getStats: vi.fn(async () => new Map()) },
      },
    },
    localParticipant: {
      getTrackPublication: () => null,
      videoTrackPublications: new Map(),
    },
    remoteParticipants: new Map(),
  }
}

describe("NetworkStatusPopover low-power mode & ADR-0026 stats", () => {
  let container
  let root
  let originalClipboard

  const flush = async () => {
    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
      await Promise.resolve()
      await Promise.resolve()
    })
  }

  const mountPopover = () => {
    act(() => {
      root.render(<NetworkStatusPopover />)
    })
    act(() => {
      container
        .querySelector('[data-testid="network-status-trigger"]')
        .click()
    })
  }

  const openStats = async () => {
    await act(async () => {
      container
        .querySelector('[data-testid="stats-for-nerds-toggle"]')
        .click()
    })
    await flush()
  }

  const rowValue = (key) =>
    container.querySelector(`[data-testid="stats-row-${key}"] dd`)
      ?.textContent ?? ""

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    harness.context = {
      uplinkGuard: {
        tier: 2,
        rttMs: 120,
        uplinkStatus: "poor",
        downlinkStatus: "good",
        cpuConstrained: false,
        cameraAutoPaused: false,
      },
      isDownlinkConstrained: false,
      tabHiddenPaused: false,
      isDataSaver: false,
      toggleDataSaver: vi.fn(),
      isLowPower: false,
      toggleLowPower: vi.fn(),
      getLatestTelemetryStats: vi.fn(() => null),
      lkRoom: null,
    }
    originalClipboard = navigator.clipboard
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    Object.defineProperty(navigator, "clipboard", {
      value: originalClipboard,
      configurable: true,
    })
  })

  it("toggles Low-Power Mode independently from Data Saver", () => {
    mountPopover()
    const dataSaver = container.querySelector(
      '[data-testid="network-data-saver-toggle"]',
    )
    const lowPower = container.querySelector(
      '[data-testid="network-low-power-toggle"]',
    )
    expect(dataSaver).not.toBeNull()
    expect(lowPower).not.toBeNull()
    expect(lowPower.getAttribute("role")).toBe("switch")
    expect(lowPower.getAttribute("aria-checked")).toBe("false")
    expect(lowPower.className).toContain("min-h-[44px]")

    act(() => {
      lowPower.click()
    })
    expect(harness.context.toggleLowPower).toHaveBeenCalledTimes(1)
    expect(harness.context.toggleDataSaver).not.toHaveBeenCalled()

    act(() => {
      dataSaver.click()
    })
    expect(harness.context.toggleDataSaver).toHaveBeenCalledTimes(1)
    expect(harness.context.toggleLowPower).toHaveBeenCalledTimes(1)

    harness.context.isLowPower = true
    act(() => {
      root.render(<NetworkStatusPopover />)
    })
    const activeLowPower = container.querySelector(
      '[data-testid="network-low-power-toggle"]',
    )
    expect(activeLowPower.getAttribute("aria-checked")).toBe("true")
    expect(activeLowPower.querySelector(".bg-sky-600")).not.toBeNull()
  })

  it("renders ADR-0026 telemetry fields when StatsForNerdsPanel is expanded", async () => {
    const telemetry = {
      deviceTier: "mid",
      osFamily: "windows",
      browserFamily: "chrome",
      hwEncoder: true,
      hwDecoder: false,
      encodeMsPerFrame: 8.4,
      decodeMsPerFrame: 5.2,
      droppedVideoFrameRatio: 1.25,
      audioConcealmentRatio: 0.5,
      uiFps: 58.6,
      inpMs: 74.3,
      longTaskTimeMs: 120,
      longTaskTimeRatio: 2.1,
      longTaskCount: 4,
      maxLongTaskMs: 120.4,
      qLimitCpuMs: 0,
      jsHeapMb: 123.4,
      jsHeapPeakMb: 234.5,
      activeVideoElements: 3,
      activeCanvasElements: 2,
      abnormalReloadCount: 0,
      activeFeaturesMask: 64,
    }
    harness.context.getLatestTelemetryStats = vi.fn(() => telemetry)
    harness.context.isLowPower = true
    harness.context.isDataSaver = true
    harness.context.lkRoom = makeEmptyRoom()
    mountPopover()
    await openStats()

    expect(rowValue("deviceTier")).toBe(
      "mid · windows / chrome · enc HW / dec SW",
    )
    expect(rowValue("mediaCompute")).toBe("enc 8.4 ms / dec 5.2 ms")
    expect(rowValue("dropsGlitch")).toBe("drop 1.25% / audio glitch 0.5%")
    expect(rowValue("uiSmooth")).toBe(
      "FPS 58.6 / INP 74.3 ms / LT 120.4 ms",
    )
    expect(rowValue("memoryDom")).toBe(
      "heap 123.4 MB (peak 234.5) / V:3 C:2",
    )

    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    })
    await act(async () => {
      container.querySelector('[data-testid="stats-copy-button"]').click()
    })
    await flush()

    expect(writeText).toHaveBeenCalledTimes(1)
    const parsed = JSON.parse(writeText.mock.calls[0][0])
    expect(parsed.deviceTier).toBe("mid")
    expect(parsed.osFamily).toBe("windows")
    expect(parsed.browserFamily).toBe("chrome")
    expect(parsed.hwEncoder).toBe(true)
    expect(parsed.hwDecoder).toBe(false)
    expect(parsed.encodeMsPerFrame).toBe(8.4)
    expect(parsed.decodeMsPerFrame).toBe(5.2)
    expect(parsed.droppedVideoFrameRatio).toBe(1.25)
    expect(parsed.audioConcealmentRatio).toBe(0.5)
    expect(parsed.uiFps).toBe(58.6)
    expect(parsed.inpMs).toBe(74.3)
    expect(parsed.maxLongTaskMs).toBe(120.4)
    expect(parsed.jsHeapMb).toBe(123.4)
    expect(parsed.jsHeapPeakMb).toBe(234.5)
    expect(parsed.activeVideoElements).toBe(3)
    expect(parsed.activeCanvasElements).toBe(2)
    expect(parsed.isLowPower).toBe(true)
    expect(parsed.isDataSaver).toBe(true)
  })

  it("renders — for null unsupported fields and preserves null in copied JSON", async () => {
    const telemetry = {
      deviceTier: "mid",
      osFamily: null,
      browserFamily: null,
      hwEncoder: null,
      hwDecoder: null,
      encodeMsPerFrame: null,
      decodeMsPerFrame: null,
      droppedVideoFrameRatio: null,
      audioConcealmentRatio: null,
      uiFps: null,
      inpMs: null,
      maxLongTaskMs: null,
      longTaskTimeRatio: null,
      jsHeapMb: null,
      jsHeapPeakMb: null,
      activeVideoElements: null,
      activeCanvasElements: null,
      activeFeaturesMask: null,
    }
    harness.context.getLatestTelemetryStats = vi.fn(() => telemetry)
    harness.context.isLowPower = true
    harness.context.isDataSaver = false
    harness.context.lkRoom = makeEmptyRoom()
    mountPopover()
    await openStats()

    expect(rowValue("deviceTier")).toBe("mid · — / — · enc — / dec —")
    expect(rowValue("mediaCompute")).toBe("enc — / dec —")
    expect(rowValue("dropsGlitch")).toBe("drop — / audio glitch —")
    expect(rowValue("uiSmooth")).toBe("FPS — / INP — / LT —")
    expect(rowValue("memoryDom")).toBe("heap — MB (peak —) / V:— C:—")
    for (const key of [
      "deviceTier",
      "mediaCompute",
      "dropsGlitch",
      "uiSmooth",
      "memoryDom",
    ]) {
      expect(rowValue(key)).not.toContain("0")
    }

    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    })
    await act(async () => {
      container.querySelector('[data-testid="stats-copy-button"]').click()
    })
    await flush()

    const parsed = JSON.parse(writeText.mock.calls[0][0])
    expect(parsed.encodeMsPerFrame).toBeNull()
    expect(parsed.decodeMsPerFrame).toBeNull()
    expect(parsed.droppedVideoFrameRatio).toBeNull()
    expect(parsed.audioConcealmentRatio).toBeNull()
    expect(parsed.uiFps).toBeNull()
    expect(parsed.inpMs).toBeNull()
    expect(parsed.maxLongTaskMs).toBeNull()
    expect(parsed.jsHeapMb).toBeNull()
    expect(parsed.activeVideoElements).toBeNull()
    expect(parsed.activeCanvasElements).toBeNull()
    expect(parsed.isLowPower).toBe(true)
    expect(parsed.isDataSaver).toBe(false)
  })
})
