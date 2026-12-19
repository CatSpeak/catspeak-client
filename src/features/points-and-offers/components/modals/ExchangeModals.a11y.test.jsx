// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}))

vi.mock("framer-motion", async () => {
  const React = await import("react")
  return {
    AnimatePresence: ({ children }) => children,
    motion: new Proxy(
      {},
      {
        get: () =>
          React.forwardRef((props, ref) => {
            const domProps = { ...props }
            for (const key of ["initial", "animate", "exit", "transition", "variants"]) {
              delete domProps[key]
            }
            return React.createElement("div", { ref, ...domProps })
          }),
      },
    ),
  }
})

import ExchangeConfirmModal from "./ExchangeConfirmModal"
import ExchangeErrorModal from "./ExchangeErrorModal"
import ExchangeProcessingModal from "./ExchangeProcessingModal"
import ExchangeSuccessModal from "./ExchangeSuccessModal"

const voucher = { code: "CAT50K", title: "Giảm 50K", name: "Giảm 50K", pointsRequired: 500 }

describe("points-and-offers exchange modals accessibility", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    document.body.innerHTML = ""
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const render = (element) => act(() => root.render(element))

  const getDialog = () => document.querySelector('[role="dialog"]')

  it("ExchangeConfirmModal exposes a named modal dialog", () => {
    render(<ExchangeConfirmModal isOpen voucher={voucher} availablePoints={1000} onClose={vi.fn()} onConfirm={vi.fn()} />)
    const dialog = getDialog()
    expect(dialog).not.toBeNull()
    expect(dialog.getAttribute("aria-modal")).toBe("true")
    expect(dialog.getAttribute("aria-label")).toBe("Xác nhận đổi Voucher")
  })

  it("ExchangeErrorModal names the dialog from the error title", () => {
    render(<ExchangeErrorModal isOpen errorType="network" onClose={vi.fn()} onRetry={vi.fn()} />)
    expect(getDialog().getAttribute("aria-label")).toBe("Không thể kết nối")
  })

  it("ExchangeProcessingModal announces a named busy dialog", () => {
    render(<ExchangeProcessingModal isOpen />)
    expect(getDialog().getAttribute("aria-label")).toBe("Đang xử lý đổi voucher")
    expect(document.body.textContent).toContain("Đang xử lý đổi voucher...")
  })

  it("ExchangeSuccessModal names the dialog from its title", () => {
    render(<ExchangeSuccessModal isOpen voucher={voucher} onClose={vi.fn()} onViewVault={vi.fn()} onCopyCode={vi.fn()} />)
    expect(getDialog().getAttribute("aria-label")).toBe("Đổi Voucher thành công")
  })

  it("closes the top-most dialog on Escape", () => {
    const onClose = vi.fn()
    render(<ExchangeSuccessModal isOpen voucher={voucher} onClose={onClose} onViewVault={vi.fn()} onCopyCode={vi.fn()} />)
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
    })
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
