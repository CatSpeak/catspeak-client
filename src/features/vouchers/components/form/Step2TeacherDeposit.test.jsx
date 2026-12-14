// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import Step2TeacherDeposit from "./Step2TeacherDeposit"
import { VOUCHER_DEPOSIT_INVALIDATION_TAGS } from "../../constants/voucherConstants"
import { PaymentPolicy, getPolicyComponent } from "@/features/auth/components/popups/policies"

const apiMocks = vi.hoisted(() => ({
  createCheckout: vi.fn(),
  dispatch: vi.fn(),
}))

vi.mock("react-redux", async (importOriginal) => ({
  ...(await importOriginal()),
  useDispatch: () => apiMocks.dispatch,
}))

vi.mock("@/shared/context/LanguageContext", async () => {
  const en = (await import("@/features/billing/i18n/en")).default
  const { en: voucherEn } = await import("@/features/vouchers/i18n/en")
  return {
    useLanguage: () => ({
      t: { ...en, vouchers: voucherEn.vouchers },
      language: "en",
    }),
  }
})

vi.mock("../../api/vouchersApi", () => ({
  useGetVoucherDepositInfoQuery: () => ({
    data: { data: { amount: 100000, transactionContent: "VOUCHER-ABC" } },
    isLoading: false,
  }),
}))

vi.mock("@/store/api/paymentsApi", () => ({
  useCreateBillingCheckoutMutation: () => [
    apiMocks.createCheckout,
    { isLoading: false },
  ],
}))

vi.mock("@/features/billing/components/PayOSQrCheckoutPanel", () => ({
  default: ({ order, onPaid }) => (
    <div data-testid="payos-panel">
      <span>{order.orderCode}</span>
      <button type="button" data-testid="simulate-paid" onClick={() => onPaid(order)}>
        paid
      </button>
    </div>
  ),
}))

vi.mock("@/features/auth/components/popups/PolicyModal", () => ({
  default: ({ open, title }) =>
    open ? <div data-testid="policy-modal">{title}</div> : null,
}))

let container
let root
let onConfirmSuccess

const render = () => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(
      <Step2TeacherDeposit
        voucherId={1}
        form={{ code: "SALE10", title: "Voucher", discountValue: 10 }}
        estimatedDeposit={100000}
        onConfirmSuccess={onConfirmSuccess}
      />,
    )
  })
  return container
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  onConfirmSuccess = vi.fn()
  apiMocks.dispatch.mockReset()
  apiMocks.createCheckout.mockReset()
  apiMocks.createCheckout.mockReturnValue({
    unwrap: () =>
      Promise.resolve({
        orderCode: "987654321",
        status: "Pending",
        fulfillmentStatus: "Pending",
        qrPayload: "0002010102PAYLOAD",
        expiresAtUtc: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
        gatewayDueVnd: 100000,
        totalDueVnd: 100000,
        isWalletOnly: false,
      }),
  })
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  document.body.innerHTML = ""
  vi.clearAllMocks()
})

const click = (element) =>
  act(() => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }))
  })

describe("Ticket 23D: Step2TeacherDeposit unified checkout", () => {
  it("opens the deposit terms modal without toggling the agreement checkbox", () => {
    const rendered = render()

    const checkbox = rendered.querySelector('[role="checkbox"]')
    expect(checkbox.getAttribute("aria-checked")).toBe("false")

    const termsButton = [...rendered.querySelectorAll("button")].find((button) =>
      button.textContent.includes("Deposit and refund terms"),
    )
    expect(termsButton).toBeTruthy()

    click(termsButton)

    expect(rendered.querySelector('[data-testid="policy-modal"]')).toBeTruthy()
    expect(checkbox.getAttribute("aria-checked")).toBe("false")
  })

  it("keeps the pay button disabled until the terms are accepted", () => {
    const rendered = render()

    const payButton = [...rendered.querySelectorAll("button")].find((button) =>
      button.textContent.includes("Pay deposit"),
    )

    expect(payButton.disabled).toBe(true)
    expect(payButton.innerHTML).toContain("bg-[#BFBFBF]")
    expect(payButton.innerHTML).not.toContain("bg-cath-red-700")
  })

  it("creates a VoucherDeposit PayOS checkout and renders the QR panel", async () => {
    const rendered = render()

    click(rendered.querySelector('[role="checkbox"]'))

    const payButton = [...rendered.querySelectorAll("button")].find((button) =>
      button.textContent.includes("Pay deposit"),
    )
    await act(async () => {
      payButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
    })

    expect(apiMocks.createCheckout).toHaveBeenCalledWith({
      productType: "VoucherDeposit",
      voucherId: 1,
      useWallet: false,
    })
    const panel = rendered.querySelector('[data-testid="payos-panel"]')
    expect(panel).toBeTruthy()
    expect(panel.textContent).toContain("987654321")
    expect(rendered.textContent.toLowerCase()).not.toContain("vietqr")
    expect(rendered.textContent).not.toContain("Bank account")
  })

  it("forwards the wallet opt-in and invalidates voucher/wallet caches once the QR settles", async () => {
    const rendered = render()

    const walletToggle = rendered.querySelector('input[type="checkbox"]')
    expect(walletToggle).toBeTruthy()
    expect(walletToggle.parentElement.className).toContain("min-h-[44px]")
    click(walletToggle)
    click(rendered.querySelector('[role="checkbox"]'))

    const payButton = [...rendered.querySelectorAll("button")].find((button) =>
      button.textContent.includes("Pay deposit"),
    )
    await act(async () => {
      payButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
    })

    expect(apiMocks.createCheckout).toHaveBeenCalledWith({
      productType: "VoucherDeposit",
      voucherId: 1,
      useWallet: true,
    })

    click(rendered.querySelector('[data-testid="simulate-paid"]'))

    const invalidation = apiMocks.dispatch.mock.calls
      .map(([action]) => action)
      .find((action) => String(action?.type || "").endsWith("/invalidateTags"))
    expect(invalidation).toBeTruthy()
    expect(invalidation.payload).toEqual(VOUCHER_DEPOSIT_INVALIDATION_TAGS)
    expect(VOUCHER_DEPOSIT_INVALIDATION_TAGS).toEqual([
      "Vouchers",
      "VoucherDetail",
      "VoucherStats",
      "Wallet",
    ])
  })

  it("settles instantly for wallet-only deposits without a manual submit", async () => {
    apiMocks.createCheckout.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          orderCode: "111222333",
          status: "Paid",
          fulfillmentStatus: "Fulfilled",
          qrPayload: null,
          gatewayDueVnd: 0,
          totalDueVnd: 100000,
          paidWalletVnd: 100000,
          promoWalletVnd: 0,
          isWalletOnly: true,
        }),
    })
    const rendered = render()

    click(rendered.querySelector('[role="checkbox"]'))

    const payButton = [...rendered.querySelectorAll("button")].find((button) =>
      button.textContent.includes("Pay deposit"),
    )
    await act(async () => {
      payButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
    })

    expect(rendered.querySelector('[data-testid="payos-panel"]')).toBeNull()
    expect(onConfirmSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        code: "SALE10",
        depositAmount: 100000,
        orderCode: "111222333",
      }),
    )
  })

  it("maps every deposit-terms title to the real PaymentPolicy content", () => {
    for (const title of [
      "Điều khoản cọc và hoàn tiền",
      "Deposit and Refund Terms",
      "押金和退款条款",
      "デポジットおよび返金規約",
    ]) {
      expect(getPolicyComponent(title)).toBe(PaymentPolicy)
    }
  })
})
