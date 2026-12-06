// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { Provider } from "react-redux"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { store } from "@/store"
import OrderSummary from "./OrderSummary"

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

describe("OrderSummary modal XSS prevention", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
    document.body.innerHTML = ""
  })

  it("renders voucher code as escaped text instead of injecting raw HTML", async () => {
    const xssCode = "<img src=x onerror=alert(1)>"
    const voucher = {
      id: 1,
      code: xssCode,
      discountType: "FixedAmount",
      discountValue: 10000,
    }

    await act(async () => {
      root.render(
        <Provider store={store}>
          <OrderSummary
            unitPrice={100000}
            learnersCount={1}
            vouchers={[voucher]}
            suggestedTags={[]}
            selectedVouchers={[voucher]}
            onToggleVoucher={vi.fn()}
            onRemoveVoucher={vi.fn()}
            onOpenModal={vi.fn()}
            onCheckout={vi.fn()}
            isProcessing={false}
            isVoucherLoading={false}
            t={{
              billing: {
                checkoutClass: {
                  orderSummary: "Order Summary",
                  unitPrice: "Unit Price",
                  free: "Free",
                  perPerson: "/person",
                  learnerCount: "Learners",
                  subtotal: "Subtotal",
                  discount: "Discount",
                  totalPayment: "Total",
                  youSaved: "Saved {{amount}}",
                  processing: "Processing",
                  confirmPayment: "Confirm",
                  removeVoucherTitle: "Remove Voucher",
                  cancel: "Cancel",
                  voucherCode: "Voucher Code",
                  appliedCount: "{{count}} applied",
                  sponsorInstructor: "Instructor",
                  viewAllOffers: "View all offers",
                  removeVoucherConfirm: "Remove",
                  removeVoucherDesc:
                    "Remove {{code}} saving {{discountAmount}} from {{totalAmount}}?",
                },
              },
            }}
          />
        </Provider>,
      )
    })

    const removeBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.getAttribute("aria-label") || b.textContent.includes(xssCode),
    )
    if (removeBtn) {
      await act(async () => {
        removeBtn.click()
      })
    }

    expect(container.querySelector("img")).toBeNull()
    expect(document.body.querySelector("img")).toBeNull()
  })

  it("renders without React fullWidth DOM prop warnings and exposes accessible remove dialog", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    const voucher = {
      id: 2,
      code: "CAT50",
      discountType: "FixedAmount",
      discountValue: 50000,
    }

    await act(async () => {
      root.render(
        <Provider store={store}>
          <OrderSummary
            unitPrice={200000}
            learnersCount={1}
            vouchers={[voucher]}
            suggestedTags={[]}
            selectedVouchers={[voucher]}
            onToggleVoucher={vi.fn()}
            onRemoveVoucher={vi.fn()}
            onOpenModal={vi.fn()}
            onCheckout={vi.fn()}
            isProcessing={false}
            isVoucherLoading={false}
            t={{
              billing: {
                checkoutClass: {
                  orderSummary: "Order Summary",
                  unitPrice: "Unit Price",
                  free: "Free",
                  perPerson: "/person",
                  learnerCount: "Learners",
                  subtotal: "Subtotal",
                  discount: "Discount",
                  totalPayment: "Total",
                  youSaved: "Saved {{amount}}",
                  processing: "Processing",
                  confirmPayment: "Confirm",
                  removeVoucherTitle: "Remove Voucher",
                  cancel: "Cancel",
                  voucherCode: "Voucher Code",
                  appliedCount: "{{count}} applied",
                  sponsorInstructor: "Instructor",
                  viewAllOffers: "View all offers",
                  removeVoucherConfirm: "Remove",
                  removeVoucherDesc:
                    "Remove {{code}} saving {{discountAmount}} from {{totalAmount}}?",
                },
              },
            }}
          />
        </Provider>,
      )
    })

    const fullWidthWarnings = errorSpy.mock.calls.filter((call) =>
      String(call[0] || "").toLowerCase().includes("fullwidth"),
    )
    expect(fullWidthWarnings).toEqual([])
    errorSpy.mockRestore()

    const confirmBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent.includes("Confirm"),
    )
    expect(confirmBtn).toBeTruthy()
    expect(confirmBtn.getAttribute("fullwidth")).toBeNull()

    const removeTrigger = Array.from(container.querySelectorAll("button")).find(
      (b) => (b.getAttribute("title") || "").startsWith("Remove"),
    )
    expect(removeTrigger).toBeTruthy()
    await act(async () => {
      removeTrigger.click()
    })

    const dialog = document.body.querySelector('[role="dialog"][aria-modal="true"]')
    expect(dialog).toBeTruthy()
    const labelledBy = dialog.getAttribute("aria-labelledby")
    expect(labelledBy).toBeTruthy()
    expect(document.getElementById(labelledBy)?.textContent).toContain("Remove Voucher")
  })

  it("uses accessible emerald and gray contrast tokens for discounts and labels", async () => {
    const voucher = {
      id: 3,
      code: "CAT20",
      discountType: "FixedAmount",
      discountValue: 20000,
    }

    await act(async () => {
      root.render(
        <Provider store={store}>
          <OrderSummary
            unitPrice={200000}
            learnersCount={1}
            vouchers={[]}
            suggestedTags={[]}
            selectedVouchers={[voucher]}
            onToggleVoucher={vi.fn()}
            onRemoveVoucher={vi.fn()}
            onOpenModal={vi.fn()}
            onCheckout={vi.fn()}
            isProcessing={false}
            isVoucherLoading={false}
            t={{
              billing: {
                checkoutClass: {
                  orderSummary: "Order Summary",
                  unitPrice: "Unit Price",
                  free: "Free",
                  perPerson: "/person",
                  learnerCount: "Learners",
                  subtotal: "Subtotal",
                  discount: "Discount",
                  totalPayment: "Total",
                  youSaved: "Saved {{amount}}",
                  processing: "Processing",
                  confirmPayment: "Confirm",
                  removeVoucherTitle: "Remove Voucher",
                  cancel: "Cancel",
                  voucherCode: "Voucher Code",
                  appliedCount: "{{count}} applied",
                  sponsorInstructor: "Instructor",
                  viewAllOffers: "View all offers",
                  removeVoucherConfirm: "Remove",
                  noVouchersForClass: "No vouchers available for this class",
                  selectFromMyVouchers: "Select from my vouchers",
                  removeVoucherDesc:
                    "Remove {{code}} saving {{discountAmount}} from {{totalAmount}}?",
                },
              },
            }}
          />
        </Provider>,
      )
    })

    const classOf = (el) => el?.getAttribute("class") || ""

    const discountRow = Array.from(container.querySelectorAll("div")).find(
      (el) =>
        classOf(el).includes("text-emerald-700") &&
        el.textContent.includes("CAT20"),
    )
    expect(discountRow).toBeTruthy()
    expect(classOf(discountRow)).toContain("dark:text-emerald-300")

    const savedLine = Array.from(container.querySelectorAll("p")).find((el) =>
      el.textContent.includes("Saved"),
    )
    expect(savedLine).toBeTruthy()
    expect(classOf(savedLine)).toContain("text-emerald-700")
    expect(classOf(savedLine)).toContain("dark:text-emerald-300")

    const unitPriceLabel = Array.from(container.querySelectorAll("span")).find(
      (el) => el.textContent === "Unit Price",
    )
    expect(unitPriceLabel).toBeTruthy()
    expect(classOf(unitPriceLabel.parentElement)).toContain("text-gray-600")
    expect(classOf(unitPriceLabel.parentElement)).toContain("dark:text-gray-300")

    expect(container.innerHTML).not.toMatch(/#00A854|#E8F8F0|#F59F00/i)
  })
})
