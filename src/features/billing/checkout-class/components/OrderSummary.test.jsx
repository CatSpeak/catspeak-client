// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { Provider } from "react-redux"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { store } from "@/store"
import OrderSummary from "./OrderSummary"
import { formatCurrency } from "../../utils/checkoutUtils"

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
                wallet: {
                  splitTenderTitle: "Split tender",
                  useWallet: "Use wallet balance for this order",
                  availableBalance: "Available balance: {{amount}}",
                  walletEmpty: "No wallet credit is available for this order.",
                  walletPays: "Wallet credit",
                  gatewayDue: "Pay via PayOS",
                },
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

    // The PayOS provider logo is expected; the injected markup must never
    // become a live element.
    expect(container.querySelector('img[src="x"]')).toBeNull()
    expect(container.querySelector("[onerror]")).toBeNull()
    expect(document.body.querySelector('img[src="x"]')).toBeNull()
    expect(document.body.querySelector("[onerror]")).toBeNull()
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
                wallet: {
                  splitTenderTitle: "Split tender",
                  useWallet: "Use wallet balance for this order",
                  availableBalance: "Available balance: {{amount}}",
                  walletEmpty: "No wallet credit is available for this order.",
                  walletPays: "Wallet credit",
                  gatewayDue: "Pay via PayOS",
                },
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
                wallet: {
                  splitTenderTitle: "Split tender",
                  useWallet: "Use wallet balance for this order",
                  availableBalance: "Available balance: {{amount}}",
                  walletEmpty: "No wallet credit is available for this order.",
                  walletPays: "Wallet credit",
                  gatewayDue: "Pay via PayOS",
                },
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

describe("OrderSummary split-tender wallet states", () => {
  let container
  let root

  const t = {
    billing: {
      wallet: {
        splitTenderTitle: "Split tender",
        useWallet: "Use wallet balance for this order",
        availableBalance: "Available balance: {{amount}}",
        walletEmpty: "No wallet credit is available for this order.",
        frozenTitle: "Credit wallet is frozen",
        walletPays: "Wallet credit",
        gatewayDue: "Pay via PayOS",
      },
      checkoutClass: {
        orderSummary: "Order Summary",
        unitPrice: "Unit Price",
        free: "Free",
        perPerson: "/person",
        learnerCount: "Learners",
        subtotal: "Subtotal",
        discount: "Discount",
        maxDiscount: "Max:",
        tuition: "Tuition",
        totalPayment: "Total",
        youSaved: "Saved {{amount}}",
        processing: "Processing",
        confirmPayment: "Confirm",
        removeVoucherTitle: "Remove Voucher",
        removeVoucherConfirm: "Remove",
        cancel: "Cancel",
        removeVoucherDesc:
          "Remove {{code}} saving {{discountAmount}} from {{totalAmount}}?",
        voucherCode: "Voucher Code",
        appliedCount: "{{count}} applied",
        sponsorInstructor: "Instructor",
        notCombinableHint: "This code cannot be combined with another voucher.",
        manualCodeLabel: "Enter a discount code",
        manualCodePlaceholder: "e.g. CAT-XXXXXX",
        applyCode: "Apply",
        applyingCode: "Checking...",
        manualCodeHint: "Enter a standard voucher code.",
        noVouchersForClass: "No vouchers available for this class",
        selectFromMyVouchers: "Select from my vouchers",
        viewAllOffers: "View all offers",
      },
    },
  }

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

  const render = async (props = {}) => {
    await act(async () => {
      root.render(
        <Provider store={store}>
          <OrderSummary
            unitPrice={200000}
            learnersCount={1}
            vouchers={[]}
            suggestedTags={[]}
            selectedVouchers={[]}
            onToggleVoucher={vi.fn()}
            onRemoveVoucher={vi.fn()}
            onOpenModal={vi.fn()}
            onCheckout={vi.fn()}
            isProcessing={false}
            isVoucherLoading={false}
            wallet={{ paidBalanceVnd: 0, promoBalanceVnd: 0 }}
            useWallet={false}
            onToggleWallet={vi.fn()}
            t={t}
            {...props}
          />
        </Provider>,
      )
    })
    return container
  }

  it("disables the wallet toggle and shows the frozen notice for a frozen wallet", async () => {
    const rendered = await render({
      wallet: {
        paidBalanceVnd: 200000,
        promoBalanceVnd: 50000,
        isFrozen: true,
      },
    })

    const toggle = rendered.querySelector('[data-testid="wallet-toggle"]')
    expect(toggle).toBeTruthy()
    expect(toggle.disabled).toBe(true)
    expect(rendered.textContent).toContain("Credit wallet is frozen")
    expect(rendered.textContent).not.toContain(
      "No wallet credit is available for this order.",
    )
    expect(rendered.textContent).not.toContain("Wallet credit")
  })

  it("disables the wallet toggle with the empty notice when no balance remains", async () => {
    const rendered = await render()

    const toggle = rendered.querySelector('[data-testid="wallet-toggle"]')
    expect(toggle.disabled).toBe(true)
    expect(rendered.textContent).toContain(
      "No wallet credit is available for this order.",
    )
    expect(rendered.textContent).not.toContain("Credit wallet is frozen")
  })

  it("hides the split-tender opt-in when a voucher covers the whole order", async () => {
    const voucher = {
      id: 9,
      code: "CAT100",
      discountType: "Percentage",
      discountValue: 100,
    }

    const rendered = await render({
      vouchers: [voucher],
      selectedVouchers: [voucher],
      wallet: { paidBalanceVnd: 200000, promoBalanceVnd: 0 },
    })

    expect(rendered.querySelector('[data-testid="wallet-toggle"]')).toBeNull()
    expect(rendered.textContent).not.toContain("Split tender")
    expect(rendered.textContent).toContain("Free")
  })

  it("enables the split-tender opt-in when wallet credit is available", async () => {
    const onToggleWallet = vi.fn()

    const rendered = await render({
      wallet: { paidBalanceVnd: 200000, promoBalanceVnd: 50000 },
      onToggleWallet,
    })

    const toggle = rendered.querySelector('[data-testid="wallet-toggle"]')
    expect(toggle).toBeTruthy()
    expect(toggle.disabled).toBe(false)
    expect(toggle.checked).toBe(false)
    expect(rendered.textContent).toContain(
      `Available balance: ${formatCurrency(250000)}`,
    )
    expect(toggle.closest("label").className).toContain("min-h-[44px]")

    await act(async () => {
      toggle.click()
    })
    expect(onToggleWallet).toHaveBeenCalledWith(true)
  })

  it("previews the wallet and gateway split when the opt-in is applied", async () => {
    const rendered = await render({
      wallet: { paidBalanceVnd: 200000, promoBalanceVnd: 50000 },
      useWallet: true,
    })

    expect(rendered.textContent).toContain("Wallet credit")
    expect(rendered.textContent).toContain(
      `-${formatCurrency(200000)}`,
    )
    expect(rendered.textContent).toContain("Pay via PayOS")
  })

  it("keeps Confirm payment enabled when the wallet covers the whole order despite a stale PayPal FX rate", async () => {
    const staleFxRates = [
      { currency: "USD", rateToVnd: 25400, isStale: true },
    ]

    const findConfirm = (node) =>
      [...node.querySelectorAll("button")].find(
        (button) => button.textContent.trim() === "Confirm",
      )

    // gatewayDue === 0: the order never reaches PayPal, so a stale FX
    // snapshot must not block the checkout button.
    const covered = await render({
      wallet: { paidBalanceVnd: 200000, promoBalanceVnd: 0 },
      useWallet: true,
      selectedProvider: "PayPal",
      selectedCurrency: "USD",
      fxRates: staleFxRates,
    })

    const coveredConfirm = findConfirm(covered)
    expect(coveredConfirm).toBeTruthy()
    expect(coveredConfirm.disabled).toBe(false)

    // gatewayDue > 0: the remainder settles through PayPal, so the stale
    // snapshot still blocks checkout.
    const partiallyCovered = await render({
      wallet: { paidBalanceVnd: 100000, promoBalanceVnd: 0 },
      useWallet: true,
      selectedProvider: "PayPal",
      selectedCurrency: "USD",
      fxRates: staleFxRates,
    })

    const blockedConfirm = findConfirm(partiallyCovered)
    expect(blockedConfirm).toBeTruthy()
    expect(blockedConfirm.disabled).toBe(true)
  })
})

describe("M-13: OrderSummary < lg 3-step progressive accordion", () => {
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

  it("renders 3 min-h-[44px] accordion steps with 1-line collapsed summaries and desktop lg:block preservation", async () => {
    const voucher = {
      id: 10,
      code: "SAVE50",
      discountType: "FixedAmount",
      discountValue: 50000,
    }
    await act(async () => {
      root.render(
        <Provider store={store}>
          <OrderSummary
            unitPrice={200000}
            learnersCount={2}
            vouchers={[voucher]}
            suggestedTags={[]}
            selectedVouchers={[voucher]}
            onToggleVoucher={vi.fn()}
            onRemoveVoucher={vi.fn()}
            onOpenModal={vi.fn()}
            onCheckout={vi.fn()}
            isProcessing={false}
            isVoucherLoading={false}
            wallet={{ paidBalanceVnd: 100000, promoBalanceVnd: 50000 }}
            useWallet={true}
            onToggleWallet={vi.fn()}
            selectedProvider="PayOS"
            t={{
              billing: {
                wallet: {
                  splitTenderTitle: "Split tender",
                  useWallet: "Use wallet balance",
                  availableBalance: "Available: {{amount}}",
                  walletEmpty: "Empty",
                  walletPays: "Wallet credit",
                  gatewayDue: "Gateway due",
                },
                payos: {
                  promoWallet: "Promo credit",
                  paidWallet: "Paid credit",
                },
                checkoutClass: {
                  orderSummary: "Order summary",
                  unitPrice: "Unit price",
                  free: "Free",
                  perPerson: "/person",
                  learnerCount: "Learners",
                  subtotal: "Subtotal",
                  discount: "Discount",
                  tuition: "Tuition",
                  totalPayment: "Total payment",
                  youSaved: "Saved {{amount}}",
                  processing: "Processing",
                  confirmPayment: "Confirm",
                  removeVoucherTitle: "Remove",
                  removeVoucherConfirm: "Remove",
                  cancel: "Cancel",
                  voucherCode: "Voucher",
                  appliedCount: "{{count}} applied",
                  sponsorInstructor: "Instructor",
                  viewAllOffers: "All",
                  noVouchersForClass: "None",
                  selectFromMyVouchers: "Select",
                  accordion: {
                    step1Title: "Order, Seats & Vouchers",
                    step2Title: "Funding & Split-Tender Wallet",
                    step3Title: "Gateway & Pay",
                    seatsSummary: "{{count}} seat(s)",
                    discountSummary: "-{{amount}}",
                    walletAppliedSummary: "Wallet: -{{amount}}",
                    walletUnusedSummary: "No wallet · {{amount}} due",
                    walletFrozenSummary: "Wallet frozen",
                    nextStep: "Continue",
                  },
                },
              },
            }}
          />
        </Provider>,
      )
    })

    const step1 = container.querySelector('[data-testid="checkout-accordion-step-1"]')
    const step2 = container.querySelector('[data-testid="checkout-accordion-step-2"]')
    const step3 = container.querySelector('[data-testid="checkout-accordion-step-3"]')
    const panel1 = container.querySelector('[data-testid="checkout-accordion-panel-1"]')
    const panel2 = container.querySelector('[data-testid="checkout-accordion-panel-2"]')
    const panel3 = container.querySelector('[data-testid="checkout-accordion-panel-3"]')

    expect(step1.className).toContain("min-h-[44px]")
    expect(step2.className).toContain("min-h-[44px]")
    expect(step3.className).toContain("min-h-[44px]")
    expect(step1.className).toContain("lg:hidden")
    expect(step1.getAttribute("aria-expanded")).toBe("true")
    expect(step2.getAttribute("aria-expanded")).toBe("false")
    expect(step3.getAttribute("aria-expanded")).toBe("false")
    expect(panel1.className).toContain("block")
    expect(panel2.className).toContain("hidden lg:block")
    expect(panel3.className).toContain("hidden lg:block")

    expect(
      container.querySelector('[data-testid="checkout-accordion-summary-2"]').textContent,
    ).toContain(`Wallet: -${formatCurrency(150000)}`)
    expect(
      container.querySelector('[data-testid="checkout-accordion-summary-3"]').textContent,
    ).toContain(`PayOS · ${formatCurrency(200000)}`)

    await act(async () => {
      container.querySelector('[data-testid="checkout-accordion-next-1"]').click()
    })
    expect(step1.getAttribute("aria-expanded")).toBe("false")
    expect(step2.getAttribute("aria-expanded")).toBe("true")
    expect(panel1.className).toContain("hidden lg:block")
    expect(panel2.className).toContain("block")
    expect(
      container.querySelector('[data-testid="checkout-accordion-summary-1"]').textContent,
    ).toContain("2 seat(s)")
    expect(
      container.querySelector('[data-testid="checkout-accordion-summary-1"]').textContent,
    ).toContain(formatCurrency(350000))

    await act(async () => {
      container.querySelector('[data-testid="checkout-accordion-next-2"]').click()
    })
    expect(step2.getAttribute("aria-expanded")).toBe("false")
    expect(step3.getAttribute("aria-expanded")).toBe("true")
    expect(panel3.className).toContain("block")
  })
})
