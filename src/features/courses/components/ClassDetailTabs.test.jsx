// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import ClassDetailTabs from "./ClassDetailTabs"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

let root = null

afterEach(() => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  document.body.innerHTML = ""
})

describe("M3A ClassDetailTabs mobile scroll affordance & spacing", () => {
  it("uses shrink-0, compact mobile gap, and focus-visible rings", () => {
    const html = renderToStaticMarkup(
      <ClassDetailTabs
        activeTab="overview"
        onChange={vi.fn()}
        tabs={[
          { value: "overview", label: "Tổng quan" },
          { value: "members", label: "Thành viên", badge: 5 },
          { value: "lecture-hall", label: "Phòng học" },
        ]}
      />,
    )

    expect(html).toContain("gap-4 sm:gap-8")
    expect(html).toContain("shrink-0")
    expect(html).toContain("focus-visible:ring-2")
  })

  it("renders clickable scroll-right chevron button when tablist overflows", () => {
    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)

    const origResizeObserver = globalThis.ResizeObserver
    let observerCallback = null
    globalThis.ResizeObserver = class {
      constructor(cb) {
        observerCallback = cb
      }
      observe() {}
      disconnect() {}
    }

    act(() => {
      root.render(
        <ClassDetailTabs
          activeTab="overview"
          onChange={vi.fn()}
          tabs={[
            { value: "overview", label: "Tổng quan" },
            { value: "members", label: "Thành viên" },
            { value: "lecture-hall", label: "Phòng học" },
            { value: "grading", label: "Chấm điểm" },
            { value: "vouchers", label: "Ưu đãi" },
          ]}
        />,
      )
    })

    const scroller = container.querySelector('[role="tablist"]')
    expect(scroller).toBeTruthy()
    Object.defineProperty(scroller, "scrollWidth", { configurable: true, value: 600 })
    Object.defineProperty(scroller, "clientWidth", { configurable: true, value: 320 })
    Object.defineProperty(scroller, "scrollLeft", { configurable: true, writable: true, value: 0 })

    act(() => {
      observerCallback?.()
    })

    const scrollRightBtn = container.querySelector('button[aria-label="Scroll tabs right"]')
    expect(scrollRightBtn).toBeTruthy()

    globalThis.ResizeObserver = origResizeObserver
  })
})
