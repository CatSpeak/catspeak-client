// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import LowPowerEffectsConfirmDialog from "./LowPowerEffectsConfirmDialog"
import VirtualBackgroundPicker from "./VirtualBackgroundPicker"
import BeautyPicker from "./BeautyPicker"
import DevPerfHud from "./DevPerfHud"

const harness = vi.hoisted(() => ({
  videoCall: {},
  setActive: null,
  uploadCustom: null,
  getCurrent: null,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => harness.videoCall,
}))

vi.mock("@/shared/hooks/usePlanFeatures", () => ({
  usePlanFeatures: () => ({
    hasFeature: () => true,
    isPro: true,
  }),
}))

vi.mock("react-hot-toast", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}))

vi.mock("@/store/api/userApi", () => ({
  useGetSampleBackgroundsQuery: () => ({
    data: [
      "https://example.test/background-1.jpg",
      "https://example.test/background-2.jpg",
    ],
    isLoading: false,
  }),
  useGetCurrentBackgroundQuery: () => ({
    data: { activeBackgroundUrl: null },
  }),
  useLazyGetCurrentBackgroundQuery: () => [vi.fn()],
  useUploadCustomBackgroundMutation: () => [harness.uploadCustom],
  useSetActiveBackgroundMutation: () => [
    harness.setActive,
    { isLoading: false },
  ],
}))

let container
let root

const render = (element) => {
  act(() => {
    root.render(element)
  })
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  localStorage.removeItem("catspeak:beautyOptions")
  harness.videoCall = {
    isLowPower: true,
    setIsLowPower: vi.fn(),
    beautyOptions: {},
    setBeautyOptions: vi.fn(),
    switchBeauty: vi.fn(),
  }
  harness.setActive = vi.fn(() => ({
    unwrap: vi.fn().mockResolvedValue({}),
  }))
  harness.uploadCustom = vi.fn(() => ({
    unwrap: vi.fn().mockResolvedValue({}),
  }))
  harness.getCurrent = vi.fn()
  window.history.replaceState(null, "", "/")
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  window.history.replaceState(null, "", "/")
})

describe("LowPowerEffectsConfirmDialog", () => {
  it("renders title, description, and buttons when open and wires cancel/confirm", () => {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    render(
      <LowPowerEffectsConfirmDialog
        open
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    )

    const dialog = container.querySelector('[role="alertdialog"]')
    expect(dialog).not.toBeNull()
    expect(dialog.textContent).toContain("Tắt Chế độ máy yếu")
    expect(dialog.textContent).toContain("Bật hiệu ứng nền hoặc làm đẹp sẽ tắt")

    const cancel = container.querySelector(
      '[data-testid="low-power-confirm-cancel"]',
    )
    const accept = container.querySelector(
      '[data-testid="low-power-confirm-accept"]',
    )
    expect(cancel).not.toBeNull()
    expect(accept).not.toBeNull()

    act(() => {
      cancel.click()
    })
    expect(onCancel).toHaveBeenCalledTimes(1)

    act(() => {
      accept.click()
    })
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it("cancels on Escape and renders nothing when closed", () => {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    render(
      <LowPowerEffectsConfirmDialog
        open={false}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    )
    expect(container.querySelector('[role="alertdialog"]')).toBeNull()

    render(
      <LowPowerEffectsConfirmDialog
        open
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    )
    act(() => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      )
    })
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()
  })
})

describe("VirtualBackgroundPicker low-power confirmation", () => {
  const getBackgroundTile = (index = 1) => {
    const img = container.querySelector(`img[alt="Background ${index}"]`)
    expect(img).not.toBeNull()
    return img.parentElement.parentElement
  }

  const getNoneTile = () =>
    Array.from(container.querySelectorAll("span"))
      .find((span) => span.textContent.trim() === "None")
      ?.closest('[class*="aspect-video"]')

  it("opens confirmation without selecting, then applies selection after confirm", async () => {
    render(<VirtualBackgroundPicker />)

    await act(async () => {
      getBackgroundTile(1).click()
    })
    expect(container.querySelector('[role="alertdialog"]')).not.toBeNull()
    expect(harness.setActive).not.toHaveBeenCalled()
    expect(harness.videoCall.setIsLowPower).not.toHaveBeenCalled()

    await act(async () => {
      container.querySelector('[data-testid="low-power-confirm-accept"]').click()
    })
    expect(harness.videoCall.setIsLowPower).toHaveBeenCalledWith(false)
    expect(harness.setActive).toHaveBeenCalledWith({
      backgroundUrl: "https://example.test/background-1.jpg",
    })
    expect(container.querySelector('[role="alertdialog"]')).toBeNull()
  })

  it("cancel closes dialog without changing low power or active background", async () => {
    render(<VirtualBackgroundPicker />)

    await act(async () => {
      getBackgroundTile(1).click()
    })
    expect(container.querySelector('[role="alertdialog"]')).not.toBeNull()

    act(() => {
      container.querySelector('[data-testid="low-power-confirm-cancel"]').click()
    })
    expect(container.querySelector('[role="alertdialog"]')).toBeNull()
    expect(harness.videoCall.setIsLowPower).not.toHaveBeenCalled()
    expect(harness.setActive).not.toHaveBeenCalled()
  })

  it("clicking None clears immediately without opening the dialog", async () => {
    render(<VirtualBackgroundPicker />)
    const noneTile = getNoneTile()
    expect(noneTile).not.toBeNull()

    await act(async () => {
      noneTile.click()
    })
    expect(container.querySelector('[role="alertdialog"]')).toBeNull()
    expect(harness.videoCall.setIsLowPower).not.toHaveBeenCalled()
    expect(harness.setActive).toHaveBeenCalledWith({ backgroundUrl: null })
  })
})

describe("BeautyPicker low-power confirmation", () => {
  const setRange = (input, value) => {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    ).set
    setter.call(input, String(value))
    input.dispatchEvent(new Event("input", { bubbles: true }))
    input.dispatchEvent(new Event("change", { bubbles: true }))
  }

  const firstRange = () => container.querySelector('input[type="range"]')

  it("confirms low power off and applies the beauty change when moving above 0", () => {
    render(<BeautyPicker />)
    const range = firstRange()
    expect(range).not.toBeNull()

    act(() => {
      setRange(range, 40)
    })
    expect(container.querySelector('[role="alertdialog"]')).not.toBeNull()
    expect(harness.videoCall.setBeautyOptions).not.toHaveBeenCalled()
    expect(harness.videoCall.setIsLowPower).not.toHaveBeenCalled()

    act(() => {
      container.querySelector('[data-testid="low-power-confirm-accept"]').click()
    })
    expect(harness.videoCall.setIsLowPower).toHaveBeenCalledWith(false)
    expect(harness.videoCall.setBeautyOptions).toHaveBeenCalledWith({
      smoothing: 40,
    })
    expect(harness.videoCall.switchBeauty).toHaveBeenCalledWith({
      smoothing: 40,
    })
    expect(container.querySelector('[role="alertdialog"]')).toBeNull()
  })

  it("cancel leaves low power and beauty options untouched", () => {
    render(<BeautyPicker />)

    act(() => {
      setRange(firstRange(), 30)
    })
    expect(container.querySelector('[role="alertdialog"]')).not.toBeNull()

    act(() => {
      container.querySelector('[data-testid="low-power-confirm-cancel"]').click()
    })
    expect(container.querySelector('[role="alertdialog"]')).toBeNull()
    expect(harness.videoCall.setIsLowPower).not.toHaveBeenCalled()
    expect(harness.videoCall.setBeautyOptions).not.toHaveBeenCalled()
    expect(harness.videoCall.switchBeauty).not.toHaveBeenCalled()
  })

  it("lowering/resetting to 0 bypasses the dialog", () => {
    harness.videoCall.beautyOptions = { smoothing: 60 }
    render(<BeautyPicker />)
    const range = firstRange()
    expect(range.value).toBe("60")

    act(() => {
      setRange(range, 0)
    })
    expect(container.querySelector('[role="alertdialog"]')).toBeNull()
    expect(harness.videoCall.setIsLowPower).not.toHaveBeenCalled()
    expect(harness.videoCall.setBeautyOptions).toHaveBeenCalledWith({
      smoothing: 0,
    })
    expect(harness.videoCall.switchBeauty).toHaveBeenCalledWith({
      smoothing: 0,
    })
  })
})

describe("DevPerfHud", () => {
  const hotkey = (options = {}) => {
    const event = new KeyboardEvent("keydown", {
      key: "P",
      ctrlKey: true,
      shiftKey: true,
      altKey: true,
      bubbles: true,
      cancelable: true,
      ...options,
    })
    act(() => {
      window.dispatchEvent(event)
    })
  }

  it("is hidden by default and opens via Ctrl+Shift+Alt+P while ignoring repeat", () => {
    render(<DevPerfHud />)
    expect(container.querySelector('[data-testid="dev-perf-hud"]')).toBeNull()

    hotkey({ repeat: true })
    expect(container.querySelector('[data-testid="dev-perf-hud"]')).toBeNull()

    hotkey()
    expect(container.querySelector('[data-testid="dev-perf-hud"]')).not.toBeNull()

    hotkey({ repeat: true })
    expect(container.querySelector('[data-testid="dev-perf-hud"]')).not.toBeNull()
  })

  it("opens on mount when URL has ?perfHud=1 and closes via close button", () => {
    window.history.replaceState(null, "", "/?perfHud=1")
    render(<DevPerfHud />)
    expect(container.querySelector('[data-testid="dev-perf-hud"]')).not.toBeNull()

    act(() => {
      container.querySelector('[data-testid="dev-perf-hud-close"]').click()
    })
    expect(container.querySelector('[data-testid="dev-perf-hud"]')).toBeNull()
  })

  it("renders ADR-0026 metrics with PASS/FAIL/N/A badges and — for null values", () => {
    const stats = {
      deviceTier: "mid",
      audioConcealmentRatio: 0.5,
      droppedVideoFrameRatio: 3.2,
      encodeMsPerFrame: null,
      decodeMsPerFrame: 5,
      inpMs: null,
      uiFps: 60,
      maxLongTaskMs: 180,
      longTaskTimeRatio: null,
      jsHeapMb: 200,
    }
    const getLatestTelemetryStats = vi.fn(() => stats)
    render(<DevPerfHud getLatestTelemetryStats={getLatestTelemetryStats} />)
    hotkey()

    const hud = container.querySelector('[data-testid="dev-perf-hud"]')
    expect(hud).not.toBeNull()
    expect(
      hud.querySelector('[data-testid="dev-perf-hud-tier"]').textContent.trim(),
    ).toBe("mid")

    const metric = (key) =>
      hud.querySelector(`[data-testid="dev-perf-metric-${key}"]`)
    const badge = (key) =>
      Array.from(metric(key).querySelectorAll("span")).find((span) =>
        ["PASS", "FAIL", "WARN", "N/A"].includes(span.textContent.trim()),
      )
    const value = (key) =>
      Array.from(metric(key).querySelectorAll("span"))
        .find((span) => span.className.includes("font-semibold"))
        .textContent.trim()

    expect(
      metric("audioConcealmentRatio").getAttribute("data-metric-status"),
    ).toBe("pass")
    expect(badge("audioConcealmentRatio").textContent.trim()).toBe("PASS")
    expect(
      metric("droppedVideoFrameRatio").getAttribute("data-metric-status"),
    ).toBe("fail")
    expect(badge("droppedVideoFrameRatio").textContent.trim()).toBe("FAIL")
    expect(metric("encodeMsPerFrame").getAttribute("data-metric-status")).toBe(
      "na",
    )
    expect(badge("encodeMsPerFrame").textContent.trim()).toBe("N/A")
    expect(value("encodeMsPerFrame")).toBe("—")
    expect(metric("longTaskTimeRatio").getAttribute("data-metric-status")).toBe(
      "na",
    )
    expect(badge("longTaskTimeRatio").textContent.trim()).toBe("N/A")
    expect(value("longTaskTimeRatio")).toBe("—")
    expect(metric("decodeMsPerFrame").getAttribute("data-metric-status")).toBe(
      "pass",
    )
    expect(metric("uiFps").getAttribute("data-metric-status")).toBe("pass")
    expect(metric("maxLongTaskMs").getAttribute("data-metric-status")).toBe(
      "fail",
    )
    expect(metric("jsHeapMb").getAttribute("data-metric-status")).toBe("pass")
  })
})
