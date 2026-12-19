// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { Provider } from "react-redux"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { store } from "@/store"
import VoucherModal from "./VoucherModal"

vi.mock("framer-motion", () => {
  const MOTION_KEYS = new Set([
    "initial",
    "animate",
    "exit",
    "transition",
    "whileHover",
    "whileTap",
    "layout",
    "variants",
  ])
  const createMotionComponent = (tag) =>
    React.forwardRef(({ children, ...props }, ref) => {
      const domProps = Object.fromEntries(
        Object.entries(props).filter(([key]) => !MOTION_KEYS.has(key)),
      )
      return React.createElement(tag, { ref, ...domProps }, children)
    })
  return {
    AnimatePresence: ({ children }) => <>{children}</>,
    useReducedMotion: () => true,
    motion: new Proxy(
      {},
      {
        get: (_, key) =>
          createMotionComponent(typeof key === "string" ? key : "div"),
      },
    ),
  }
})

const tc = {
  myOffers: "My offers",
  searchOffers: "Search offers",
  manualCodeLabel: "Enter a discount code",
  manualCodePlaceholder: "Enter code",
  applyCode: "Apply",
  applyingCode: "Checking...",
  manualCodeHint: "Standard or CAT-XXXXXX codes",
  manualCodeEmpty: "Please enter a code",
  ineligible: "Not eligible",
  notCombinableHint: "Cannot combine with another voucher",
  pointVoucherBadge: "Point voucher",
  noOffersTitle: "No offers",
  noOffersDesc: "No offers description",
  categoryValid: "Available",
  categoryInvalidClass: "Not applicable for this class",
  categoryIneligible: "Ineligible",
  categoryExpired: "Expired",
  categoryExhausted: "Out of uses",
  voucherCountSuffix: "code(s)",
  sponsorInstructorBadge: "INSTRUCTOR",
  maxDiscountLabel: "Max discount:",
  expiry: "Exp:",
  neverExpires: "Never expires",
  applied: "Applied",
  removeVoucherConfirm: "Remove",
  use: "Use",
  reasonMinOrder: "Minimum order {{minAmount}} (Subtotal: {{currentAmount}})",
  reasonNotApplicableForClass: "This code does not apply to this class",
  reasonNotStartedYet: "Not started yet",
  close: "Close",
}

const t = { billing: { checkoutClass: tc } }

const pointVoucher = {
  id: 1,
  code: "CAT-AB12CD",
  title: "Point voucher",
  description: "Redeemed with points",
  isPointRedeemed: true,
  redeemedCode: "CAT-AB12CD",
  sponsorType: "CatSpeak",
  discountType: "FixedAmount",
  discountValue: 50000,
  isNeverExpired: true,
}

const nonCombinable = {
  id: 2,
  code: "GV-LOCKED",
  title: "Exclusive voucher",
  description: "Cannot combine",
  isNotCombineOther: true,
  sponsorType: "Instructor",
  discountType: "Percentage",
  discountValue: 10,
  isNeverExpired: true,
}

const invalidForClass = {
  id: 3,
  code: "GV-OTHER",
  title: "Other class voucher",
  description: "Only for another class",
  sponsorType: "Instructor",
  discountType: "FixedAmount",
  discountValue: 10000,
  isNeverExpired: true,
  ineligibleReasonCode: "NOT_APPLICABLE_FOR_CLASS",
}

const belowMinimum = {
  id: 4,
  code: "GV-MIN",
  title: "Minimum spend voucher",
  description: "Needs a bigger order",
  sponsorType: "Instructor",
  discountType: "FixedAmount",
  discountValue: 20000,
  isNeverExpired: true,
  ineligibleReasonCode: "MIN_ORDER_AMOUNT_NOT_MET",
  minOrderAmount: 500000,
}

const voucherData = {
  availableVouchers: [pointVoucher, nonCombinable],
  notApplicableForClass: [invalidForClass],
  notEligible: [belowMinimum],
  expired: [],
  exhausted: [],
}

const setInputValue = (input, value) => {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value",
  ).set
  setter.call(input, value)
  input.dispatchEvent(new window.Event("input", { bubbles: true }))
}

describe("VoucherModal manual lookup, badges and categories", () => {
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
    document.body.innerHTML = ""
  })

  const renderModal = async (props = {}) => {
    await act(async () => {
      root.render(
        <Provider store={store}>
          <VoucherModal
            isOpen
            onClose={vi.fn()}
            voucherData={voucherData}
            selectedVouchers={[nonCombinable]}
            onToggleVoucher={vi.fn()}
            onApplyCode={vi.fn().mockResolvedValue({ success: true })}
            orderAmount={250000}
            t={t}
            {...props}
          />
        </Provider>,
      )
    })
  }

  it("renders the point-voucher badge with the redeemed code", async () => {
    await renderModal()

    expect(document.body.textContent).toContain("Point voucher")
    expect(document.body.textContent).toContain("CAT-AB12CD")
  })

  it("renders the not-applicable and not-eligible sections with localized reasons", async () => {
    await renderModal()

    expect(document.body.textContent).toContain("Not applicable for this class")
    expect(document.body.textContent).toContain(
      "This code does not apply to this class",
    )
    expect(document.body.textContent).toContain("Ineligible")
    expect(document.body.textContent).toContain("Minimum order")
  })

  it("blocks a second voucher while a non-combinable voucher is selected", async () => {
    await renderModal()

    expect(document.body.textContent).toContain(
      "Cannot combine with another voucher",
    )
    const useButtons = Array.from(document.body.querySelectorAll("button")).filter(
      (button) => button.textContent.trim() === "Use",
    )
    expect(useButtons.length).toBeGreaterThan(0)
    expect(useButtons.every((button) => button.disabled)).toBe(true)
  })

  it("keeps selected vouchers removable when the limit is reached", async () => {
    const onToggleVoucher = vi.fn()
    await renderModal({
      selectedVouchers: [pointVoucher, { ...pointVoucher, id: 99 }],
      onToggleVoucher,
    })

    const buttons = Array.from(document.body.querySelectorAll("button"))
    const use = buttons.find((button) => button.textContent.trim() === "Use")
    const remove = buttons.find((button) => button.textContent.trim() === "Remove")

    expect(use?.disabled).toBe(true)
    expect(remove?.disabled).toBe(false)
    await act(async () => remove.click())
    expect(onToggleVoucher).toHaveBeenCalledWith(pointVoucher)
  })

  it("submits a manual code from the modal", async () => {
    const onApplyCode = vi.fn().mockResolvedValue({ success: true })
    await renderModal({ onApplyCode })

    const input = document.querySelector("#modal-voucher-code-input")
    expect(input).toBeTruthy()
    await act(async () => {
      setInputValue(input, "CAT-AB12CD")
    })
    const applyBtn = Array.from(document.body.querySelectorAll("button")).find(
      (button) => button.textContent.includes("Apply"),
    )
    await act(async () => {
      applyBtn.click()
    })

    expect(onApplyCode).toHaveBeenCalledWith("CAT-AB12CD")
  })
})
