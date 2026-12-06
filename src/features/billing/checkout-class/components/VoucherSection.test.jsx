// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { Provider } from "react-redux"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { store } from "@/store"
import VoucherSection from "./VoucherSection"

const tc = {
  voucherCode: "Voucher code",
  appliedCount: "{{count}} applied",
  sponsorInstructor: "Instructor",
  pointVoucherBadge: "Point voucher",
  notCombinableHint: "Cannot combine with another voucher",
  removeVoucherConfirm: "Remove",
  removeVoucherTitle: "Remove",
  manualCodeLabel: "Enter a discount code",
  manualCodePlaceholder: "Enter code",
  applyCode: "Apply",
  applyingCode: "Checking...",
  manualCodeHint: "Standard or CAT-XXXXXX codes",
  manualCodeEmpty: "Please enter a code",
  ineligible: "Not eligible",
  searchVoucher: "Search",
  viewAllOffers: "View all",
  noVouchersForClass: "No vouchers",
  selectFromMyVouchers: "Select",
  maxDiscount: "Max",
  expiry: "Exp",
  neverExpires: "Never",
}

const t = { billing: { checkoutClass: tc } }

const voucherA = {
  id: 11,
  code: "CAT-AAA111",
  title: "Point voucher A",
  isPointRedeemed: true,
  redeemedCode: "CAT-AAA111",
  discountType: "FixedAmount",
  discountValue: 50000,
}
const voucherB = {
  id: 22,
  code: "GV-BBB222",
  title: "Voucher B",
  isNotCombineOther: true,
  discountType: "Percentage",
  discountValue: 10,
}

const setInputValue = (input, value) => {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value",
  ).set
  setter.call(input, value)
  input.dispatchEvent(new window.Event("input", { bubbles: true }))
}

describe("VoucherSection applied state", () => {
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

  const renderSection = async (props = {}) => {
    await act(async () => {
      root.render(
        <Provider store={store}>
          <VoucherSection
            vouchers={[voucherA, voucherB]}
            suggestedTags={[]}
            selectedVouchers={[voucherA, voucherB]}
            onToggleVoucher={vi.fn()}
            onRemoveVoucher={vi.fn()}
            onOpenModal={vi.fn()}
            onApplyCode={vi.fn().mockResolvedValue({ success: true })}
            t={t}
            {...props}
          />
        </Provider>,
      )
    })
  }

  it("removes exactly the clicked voucher instead of always the first one", async () => {
    const onRemoveVoucher = vi.fn()
    await renderSection({ onRemoveVoucher })

    const removeB = container.querySelector('button[aria-label="Remove GV-BBB222"]')
    expect(removeB).toBeTruthy()

    await act(async () => {
      removeB.click()
    })

    expect(onRemoveVoucher).toHaveBeenCalledTimes(1)
    expect(onRemoveVoucher).toHaveBeenCalledWith(
      expect.objectContaining({ id: 22, code: "GV-BBB222" }),
    )
  })

  it("renders the point-redemption badge with its redeemed code", async () => {
    await renderSection()

    expect(container.textContent).toContain("Point voucher")
    expect(container.textContent).toContain("CAT-AAA111")
    expect(container.textContent).toContain("Cannot combine with another voucher")
  })

  it("looks up a manually entered code and clears the input on success", async () => {
    const onApplyCode = vi.fn().mockResolvedValue({ success: true })
    await renderSection({ onApplyCode })

    const input = container.querySelector("#voucher-code-input")
    expect(input).toBeTruthy()

    await act(async () => {
      setInputValue(input, "CAT-AB12CD")
    })
    await act(async () => {
      input.dispatchEvent(
        new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      )
    })

    expect(onApplyCode).toHaveBeenCalledWith("CAT-AB12CD")
    expect(container.querySelector("#voucher-code-input").value).toBe("")
  })

  it("shows the localized lookup error inline when the code is rejected", async () => {
    const onApplyCode = vi
      .fn()
      .mockResolvedValue({ success: false, message: "Minimum order not met" })
    await renderSection({ onApplyCode })

    const input = container.querySelector("#voucher-code-input")
    await act(async () => {
      setInputValue(input, "GV-NOPE")
    })
    const applyBtn = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent.includes("Apply"),
    )
    await act(async () => {
      applyBtn.click()
    })

    const alert = container.querySelector('[role="alert"]')
    expect(alert?.textContent).toContain("Minimum order not met")
    expect(container.querySelector("#voucher-code-input").value).toBe("GV-NOPE")
  })
})
