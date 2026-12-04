// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import StopVoucherModal from "./StopVoucherModal"
import enVouchers from "@/features/vouchers/i18n/en"

vi.mock("framer-motion", () => {
  const MOTION_KEYS = new Set(["initial", "animate", "exit", "transition", "whileHover", "whileTap"])
  const createMotionComponent = (tag) =>
    React.forwardRef(({ children, ...props }, ref) => {
      const domProps = Object.fromEntries(Object.entries(props).filter(([k]) => !MOTION_KEYS.has(k)))
      return React.createElement(tag, { ref, ...domProps }, children)
    })
  return {
    AnimatePresence: ({ children }) => <>{children}</>,
    motion: new Proxy(
      {},
      {
        get: (_, key) => createMotionComponent(typeof key === "string" ? key : "div"),
      },
    ),
  }
})

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "en",
    t: enVouchers?.vouchers ? enVouchers : { vouchers: enVouchers },
  }),
}))

describe("StopVoucherModal A11y (M3B)", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  it("renders accessible confirmation dialog with aria-labelledby, aria-describedby, and Escape close", async () => {
    const onClose = vi.fn()
    await act(async () => {
      root.render(
        <StopVoucherModal
          open
          voucherCode="CAT100"
          onClose={onClose}
          onConfirm={vi.fn()}
        />,
      )
    })

    const dialog = document.body.querySelector('[role="dialog"][aria-modal="true"]')
    expect(dialog).toBeTruthy()
    expect(dialog.getAttribute("aria-labelledby")).toBeTruthy()
    expect(dialog.getAttribute("aria-describedby")).toBeTruthy()
    expect(dialog.textContent).toContain("CAT100")

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
    })
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
