// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { Provider } from "react-redux"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { store } from "@/store"
import en from "../../i18n/en"
import { formatCurrency } from "../../utils/checkoutUtils"
import OrderSummary from "./OrderSummary"
import CheckoutVouchers from "./CheckoutVouchers"

vi.mock("framer-motion", () => {
  const MOTION_KEYS = new Set(["initial", "animate", "exit", "transition", "whileHover", "whileTap", "layout"])
  const createMotionComponent = (tag) =>
    React.forwardRef(({ children, ...props }, ref) => {
      const domProps = Object.fromEntries(Object.entries(props).filter(([k]) => !MOTION_KEYS.has(k)))
      return React.createElement(tag, { ref, ...domProps }, children)
    })
  return {
    AnimatePresence: ({ children }) => <>{children}</>,
    useReducedMotion: () => true,
    motion: new Proxy(
      {},
      {
        get: (_, key) => createMotionComponent(typeof key === "string" ? key : "div"),
      },
    ),
  }
})

describe("OrderSummary", () => {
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

  const tc = en.billing.checkoutClass
  const fixed = { id: 1, code: "CAT50", discountType: "FixedAmount", discountValue: 50000 }
  const percent = { id: 2, code: "CAT10", discountType: "Percentage", discountValue: 10 }

  const renderSummary = async (props = {}) => {
    const {
      unitPrice = 200000,
      learnersCount = 1,
      selectedVouchers = [],
      onCheckout = vi.fn(),
      ...voucherProps
    } = props
    await act(async () => {
      root.render(
        <Provider store={store}>
          {unitPrice !== 0 && (
            <CheckoutVouchers
              subtotal={unitPrice * learnersCount}
              selectedVouchers={selectedVouchers}
              onToggleVoucher={vi.fn()}
              onRemoveVoucher={vi.fn()}
              onOpenModal={vi.fn()}
              t={en}
              {...voucherProps}
            />
          )}
          <OrderSummary {...{ unitPrice, learnersCount, selectedVouchers, onCheckout }} t={en} />
        </Provider>,
      )
    })
  }

  const getRemoveButton = (code) => {
    const trigger = Array.from(container.querySelectorAll("button")).find(
      button => button.title === tc.removeVoucherConfirm + " " + code,
    )
    expect(trigger).toBeTruthy()
    return trigger
  }

  it("renders voucher codes as text in the summary and removal control", async () => {
    const code = "<img src=x onerror=alert(1)>"
    await renderSummary({ selectedVouchers: [{ ...fixed, code }] })
    expect(container.textContent).toContain(code)
    expect(getRemoveButton(code).getAttribute("aria-label")).toContain(code)
    expect(document.body.querySelector("img")).toBeNull()
  })

  it("shows the sequential savings and recalculates the total after one-click removal", async () => {
    const onRemoveVoucher = vi.fn()
    await renderSummary({ selectedVouchers: [fixed, percent], onRemoveVoucher })

    const percentageRow = Array.from(container.querySelectorAll("li"))
      .find((row) => row.textContent.includes(percent.code))
    expect(percentageRow.textContent).toContain(
      tc.voucherOfferValue.replace("{{amount}}", formatCurrency(15000)),
    )
    const percentageLabel = Array.from(container.querySelectorAll("dt"))
      .find((label) => label.textContent === percent.code)
    expect(percentageLabel.nextElementSibling.textContent).toBe(formatCurrency(-15000))
    expect(container.textContent).not.toContain(tc.subtotal)
    expect(container.textContent).toContain(formatCurrency(135000))
    expect(container.textContent).not.toContain("Tuition")
    expect(container.querySelector("button[fullwidth]")).toBeNull()

    await act(async () => getRemoveButton(fixed.code).click())
    expect(onRemoveVoucher).toHaveBeenCalledWith(fixed.id)
    expect(document.body.querySelector('[role="dialog"]')).toBeNull()

    await renderSummary({ selectedVouchers: [percent] })
    const total = Array.from(container.querySelectorAll("dt"))
      .find(label => label.textContent === tc.totalPayment)
    expect(total.nextElementSibling.lastElementChild.textContent).toBe(formatCurrency(180000))
  })

  it("shows savings and pairs the original price with the final amount", async () => {
    await renderSummary({ selectedVouchers: [fixed] })
    const finalLabel = Array.from(container.querySelectorAll("dt"))
      .find(label => label.textContent === tc.totalPayment)
    const [savings, total] = finalLabel.closest("dl").querySelectorAll("dt")
    expect(savings.textContent).toBe(tc.totalSavings)
    expect(savings.nextElementSibling.textContent).toBe(formatCurrency(50000))
    expect(total).toBe(finalLabel)
    const prices = total.nextElementSibling
    expect(prices.querySelector("s").textContent).toBe(formatCurrency(200000))
    expect(prices.lastElementChild.textContent).toBe(formatCurrency(150000))
  })

  it("shows eligible suggestions in order of actual savings", async () => {
    const capped = { ...percent, discountValue: 50, maxDiscountAmount: 30000 }
    const onToggleVoucher = vi.fn()
    const onOpenModal = vi.fn()
    await renderSummary({
      vouchers: [capped, fixed],
      suggestedTags: [capped.code, "UNAVAILABLE", fixed.code],
      onToggleVoucher,
      onOpenModal,
    })

    expect(Array.from(container.querySelectorAll("li")).find(row => row.textContent.includes(fixed.code)).textContent).toContain(formatCurrency(50000))
    expect(Array.from(container.querySelectorAll("li")).find(row => row.textContent.includes(capped.code)).textContent).toContain(formatCurrency(30000))
    expect(container.textContent).not.toContain("UNAVAILABLE")
    const buttons = Array.from(container.querySelectorAll("button"))
    const suggestedButtons = buttons.filter(button => button.getAttribute("aria-label")?.startsWith(tc.applyCode))
    expect(suggestedButtons.map(button => button.getAttribute("aria-label"))).toEqual([
      tc.applyCode + " " + fixed.code,
      tc.applyCode + " " + capped.code,
    ])
    await act(async () => suggestedButtons[0].click())
    expect(onToggleVoucher).toHaveBeenCalledWith(expect.objectContaining({ id: fixed.id }))
    await act(async () => buttons.find(button => button.textContent === tc.viewAllOffers).click())
    expect(onOpenModal).toHaveBeenCalledOnce()
  })

  it("only recommends compatible vouchers and estimates savings on the remaining balance", async () => {
    const exclusive = { ...fixed, id: 3, code: "EXCLUSIVE", isNotCombineOther: true }
    await renderSummary({
      selectedVouchers: [fixed],
      vouchers: [fixed, percent, exclusive],
      suggestedTags: [fixed.code, percent.code, exclusive.code],
    })

    expect(Array.from(container.querySelectorAll("li")).find(row => row.textContent.includes(percent.code)).textContent).toContain(formatCurrency(15000))
    expect(container.textContent).not.toContain(exclusive.code)
    const suggestedButtons = Array.from(container.querySelectorAll("button"))
      .filter(button => button.getAttribute("aria-label")?.startsWith(tc.applyCode))
    expect(suggestedButtons.map(button => button.getAttribute("aria-label"))).toEqual([
      tc.applyCode + " " + percent.code,
    ])
  })

  it("keeps voucher discovery visible while eligibility is loading", async () => {
    await renderSummary({
      vouchers: [fixed],
      suggestedTags: [fixed.code],
      isVoucherLoading: true,
    })

    expect(container.textContent).toContain(tc.manualCodeLabel)
    expect(container.textContent).toContain(tc.noAppliedVouchers)
    expect(container.querySelector('[role="status"]')?.textContent).toBe(tc.loadingVouchers)
    expect(container.textContent).not.toContain(tc.noRecommendedVouchers)
    expect(container.textContent).toContain(tc.viewAllOffers)
    const summary = Array.from(container.querySelectorAll("h2"))
      .find(heading => heading.textContent === tc.orderSummary).closest("section")
    expect(summary.textContent).not.toContain(tc.viewAllOffers)
    expect(container.textContent).not.toContain(fixed.code)
    expect(container.querySelector("input")).toBeTruthy()
  })

  it("confirms enrollment for a free class through the checkout action", async () => {
    const onCheckout = vi.fn()
    await renderSummary({ unitPrice: 0, onCheckout })

    expect(container.textContent).toContain(tc.freeClassNote)
    expect(container.textContent).not.toContain(tc.manualCodeLabel)
    const action = Array.from(container.querySelectorAll("button")).find(
      button => button.textContent === tc.confirmEnrollment,
    )
    expect(action).toBeTruthy()
    await act(async () => action.click())
    expect(onCheckout).toHaveBeenCalledWith(false)
  })
})
