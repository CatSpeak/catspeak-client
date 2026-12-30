// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  MIN_MAX_TILES,
  MAX_MAX_TILES,
} from "@/features/video-call/utils/layoutConfig"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  layoutMode: "auto",
  setLayoutMode: vi.fn(),
  maxTiles: 9,
  setMaxTiles: vi.fn(),
  hideEmptyTiles: false,
  setHideEmptyTiles: vi.fn(),
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => ({
    layoutMode: harness.layoutMode,
    setLayoutMode: harness.setLayoutMode,
    maxTiles: harness.maxTiles,
    setMaxTiles: harness.setMaxTiles,
    hideEmptyTiles: harness.hideEmptyTiles,
    setHideEmptyTiles: harness.setHideEmptyTiles,
  }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      common: { close: "Đóng" },
      toggle: { on: "On", off: "Off" },
      rooms: {
        videoCall: {
          changeLayout: {
            title: "Điều chỉnh chế độ xem",
            auto: "Tự động (linh động)",
            grid: "Lưới",
            spotlight: "Tiêu điểm",
            sidebar: "Thanh bên",
            tilesLabel: "Số ô",
            tilesDescription:
              "Số ô tối đa được hiển thị, tùy vào kích thước cửa sổ.",
            hideNonVideo: "Ẩn ô không có video",
          },
        },
      },
    },
  }),
}))

import ChooseLayoutPanel from "./ChooseLayoutPanel"

describe("ChooseLayoutPanel", () => {
  let container
  let root

  beforeEach(() => {
    harness.layoutMode = "auto"
    harness.maxTiles = 9
    harness.hideEmptyTiles = false
    harness.setLayoutMode.mockClear()
    harness.setMaxTiles.mockClear()
    harness.setHideEmptyTiles.mockClear()
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it('renders ["auto", "grid", "spotlight", "sidebar"] in order with role="radiogroup", role="radio", and aria-checked', () => {
    harness.layoutMode = "grid"

    act(() => {
      root.render(<ChooseLayoutPanel />)
    })

    const radioGroup = container.querySelector('[role="radiogroup"]')
    expect(radioGroup).not.toBeNull()

    const radios = Array.from(radioGroup.querySelectorAll('[role="radio"]'))
    expect(radios).toHaveLength(4)

    expect(radios.map((el) => el.textContent.trim())).toEqual([
      "Tự động (linh động)",
      "Lưới",
      "Tiêu điểm",
      "Thanh bên",
    ])

    expect(radios.map((el) => el.getAttribute("aria-checked"))).toEqual([
      "false",
      "true",
      "false",
      "false",
    ])
  })

  it("renders slider bounds matching MIN_MAX_TILES (4) .. MAX_MAX_TILES (16)", () => {
    act(() => {
      root.render(<ChooseLayoutPanel />)
    })

    const slider = container.querySelector('input[type="range"]')
    expect(slider).not.toBeNull()
    expect(MIN_MAX_TILES).toBe(4)
    expect(MAX_MAX_TILES).toBe(16)
    expect(slider.getAttribute("min")).toBe(String(MIN_MAX_TILES))
    expect(slider.getAttribute("max")).toBe(String(MAX_MAX_TILES))
    expect(slider.getAttribute("step")).toBe("1")
    expect(slider.value).toBe("9")
  })

  it("clamps slider value and calls setMaxTiles with clamped integer on change", () => {
    act(() => {
      root.render(<ChooseLayoutPanel />)
    })

    const slider = container.querySelector('input[type="range"]')
    const nativeValueSetter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    ).set

    const dispatchRangeChange = (rawValue) => {
      nativeValueSetter.call(slider, String(rawValue))
      slider._valueTracker?.setValue?.("")
      act(() => {
        slider.dispatchEvent(new Event("input", { bubbles: true }))
        slider.dispatchEvent(new Event("change", { bubbles: true }))
      })
    }

    dispatchRangeChange(12)
    expect(harness.setMaxTiles).toHaveBeenLastCalledWith(12)

    dispatchRangeChange(2)
    expect(harness.setMaxTiles).toHaveBeenLastCalledWith(MIN_MAX_TILES)

    dispatchRangeChange(99)
    expect(harness.setMaxTiles).toHaveBeenLastCalledWith(MAX_MAX_TILES)

    dispatchRangeChange(10.6)
    expect(harness.setMaxTiles).toHaveBeenLastCalledWith(11)

    // Out-of-bounds context maxTiles is also clamped on render
    harness.maxTiles = 99
    act(() => {
      root.render(<ChooseLayoutPanel />)
    })
    expect(container.querySelector('input[type="range"]').value).toBe(
      String(MAX_MAX_TILES),
    )

    harness.maxTiles = 1
    act(() => {
      root.render(<ChooseLayoutPanel />)
    })
    expect(container.querySelector('input[type="range"]').value).toBe(
      String(MIN_MAX_TILES),
    )
  })

  it("calls setLayoutMode when clicking each radio option", () => {
    act(() => {
      root.render(<ChooseLayoutPanel />)
    })

    const radios = Array.from(container.querySelectorAll('[role="radio"]'))
    const expectedModes = ["auto", "grid", "spotlight", "sidebar"]

    radios.forEach((radio, index) => {
      act(() => {
        radio.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      })
      expect(harness.setLayoutMode).toHaveBeenLastCalledWith(
        expectedModes[index],
      )
    })
    expect(harness.setLayoutMode).toHaveBeenCalledTimes(4)
  })
})
