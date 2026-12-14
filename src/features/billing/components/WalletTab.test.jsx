// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import WalletTab from "./WalletTab"

const apiMocks = vi.hoisted(() => ({
  wallet: null,
  createCheckout: vi.fn(),
}))

const toastMocks = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))

vi.mock("react-hot-toast", () => ({ toast: toastMocks }))

vi.mock("@/store/api/paymentsApi", () => ({
  useGetLearnerWalletQuery: () => ({
    data: apiMocks.wallet,
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useCreateBillingCheckoutMutation: () => [
    apiMocks.createCheckout,
    { isLoading: false },
  ],
  useGetBillingOrderQuery: () => ({ data: null, isError: false }),
  useGetBillingFxRatesQuery: () => ({ data: [] }),
}))

vi.mock("@/shared/context/LanguageContext", async () => {
  const en = (await import("@/features/billing/i18n/en")).default
  return { useLanguage: () => ({ t: en, language: "en" }) }
})

const RAW_TLV =
  "00020101021238570010A000000727012700069704160113302180375802VN5913CATSPEAK6007HANOI6304ABCD"

const baseWallet = {
  paidBalanceVnd: 250000,
  promoBalanceVnd: 80000,
  reservedBalanceVnd: 50000,
  isFrozen: false,
  activeLots: [
    {
      id: 2,
      campaignCode: "LATE-LOT",
      grantSource: "Campaign",
      remainingAmountVnd: 30000,
      expiresAtUtc: "2026-03-01T00:00:00.000Z",
      status: "Active",
    },
    {
      id: 1,
      campaignCode: "EARLY-LOT",
      grantSource: "Campaign",
      remainingAmountVnd: 50000,
      expiresAtUtc: "2026-02-01T00:00:00.000Z",
      status: "Active",
    },
  ],
  recentLedger: [
    {
      entryId: 9,
      direction: "Credit",
      amountVnd: 100000,
      balanceAfterVnd: 250000,
      eventType: "WalletTopUp",
      description: "Wallet top-up",
      postedAtUtc: "2026-01-10T10:00:00.000Z",
    },
  ],
}

let container
let root

const assignMock = vi.fn()
const originalAssign = window.location.assign

const render = () => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(<WalletTab />)
  })
  return container
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  apiMocks.wallet = baseWallet
  apiMocks.createCheckout.mockReset()
  toastMocks.success.mockReset()
  toastMocks.error.mockReset()
  assignMock.mockReset()
  // happy-dom exposes `location.assign` on the prototype, so a per-instance
  // stub is what keeps a real navigation from being attempted.
  Object.defineProperty(window.location, "assign", {
    configurable: true,
    writable: true,
    value: assignMock,
  })
  apiMocks.createCheckout.mockReturnValue({
    unwrap: () =>
      Promise.resolve({
        orderCode: "777888999",
        status: "Pending",
        fulfillmentStatus: "Pending",
        qrPayload: RAW_TLV,
        checkoutUrl: "https://pay.payos.vn/web/topup",
        expiresAtUtc: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
        totalDueVnd: 200000,
        promoWalletVnd: 0,
        paidWalletVnd: 0,
        gatewayDueVnd: 200000,
        isWalletOnly: false,
      }),
  })
})

afterEach(() => {
  Object.defineProperty(window.location, "assign", {
    configurable: true,
    writable: true,
    value: originalAssign,
  })
  act(() => root.unmount())
  container.remove()
  document.body.innerHTML = ""
  vi.clearAllMocks()
})

describe("Ticket 23D: WalletTab", () => {
  it("renders paid, promo and reserved balances and sorts promo lots by earliest expiry", () => {
    const rendered = render()

    expect(rendered.querySelector('[data-testid="wallet-paid-balance"]').textContent).toContain("250,000")
    expect(rendered.querySelector('[data-testid="wallet-promo-balance"]').textContent).toContain("80,000")
    expect(rendered.querySelector('[data-testid="wallet-reserved-balance"]').textContent).toContain("50,000")

    const lots = [...rendered.querySelectorAll('[data-testid="wallet-promo-lots"] li')]
    expect(lots).toHaveLength(2)
    expect(lots[0].textContent).toContain("EARLY-LOT")
    expect(lots[1].textContent).toContain("LATE-LOT")

    expect(rendered.textContent).toContain("Wallet top-up")
  })

  it("shows SBV Decree 52/2024 and Circular 40/2024 closed-loop disclosures", () => {
    const rendered = render()
    const text = rendered.textContent

    expect(text).toContain("Decree 52/2024")
    expect(text).toContain("Circular 40/2024")
    expect(text).toContain("closed-loop")
    expect(text).toContain("VND only")
    expect(text).toContain("does not bear interest")
  })

  it("disables split-tender and voucher campaigns and submits a 1:1 WalletTopUp with an SVG QR", async () => {
    const rendered = render()

    const disabledInputs = [...rendered.querySelectorAll("input[type=checkbox]")].filter(
      (input) => input.disabled,
    )
    expect(disabledInputs).toHaveLength(2)

    const preset = [...rendered.querySelectorAll("button")].find((button) =>
      button.textContent.includes("200"),
    )
    act(() => {
      preset.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const submit = [...rendered.querySelectorAll("button")].find((button) =>
      button.textContent.includes("Top up with PayOS"),
    )
    await act(async () => {
      submit.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
    })

    expect(apiMocks.createCheckout).toHaveBeenCalledWith({
      productType: "WalletTopUp",
      amountVnd: 200000,
      useWallet: false,
      provider: "PayOS",
      preferredCurrency: "VND",
    })
    expect(apiMocks.createCheckout.mock.calls[0][0]).not.toHaveProperty("voucherId")

    const svg = rendered.querySelector('[data-testid="payos-qr-svg"]')
    expect(svg).toBeTruthy()
    expect(rendered.textContent).not.toContain("0002010102")
    expect(rendered.textContent).not.toContain(RAW_TLV)
  })

  it("shows a frozen wallet alert with the WALLET_FROZEN code", () => {
    apiMocks.wallet = { ...baseWallet, isFrozen: true }
    const rendered = render()

    const alert = rendered.querySelector('[role="alert"]')
    expect(alert).toBeTruthy()
    expect(alert.textContent).toContain("WALLET_FROZEN")
    expect(alert.textContent).toContain("frozen")
  })
})

describe("Ticket #25: WalletTab gateway options", () => {
  const providerButtons = (rendered) => [
    ...rendered.querySelectorAll('[role="radio"]'),
  ]

  const providerButton = (rendered, label) =>
    providerButtons(rendered).find((button) =>
      button.textContent.trim().startsWith(label),
    )

  const submitTopUp = async (rendered) => {
    const submit = [...rendered.querySelectorAll("button")].find((button) =>
      button.textContent.trim().startsWith("Top up with "),
    )
    expect(submit).toBeTruthy()
    await act(async () => {
      submit.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
    })
  }

  it("offers only PayOS and MoMo in VND and never PayPal", () => {
    const rendered = render()
    const buttons = providerButtons(rendered)

    expect(buttons).toHaveLength(2)
    expect(buttons.map((button) => button.querySelector("p").textContent)).toEqual([
      "PayOS",
      "MoMo",
    ])
    for (const button of buttons) {
      expect(button.disabled).toBe(false)
      expect(button.textContent).toContain("VND")
    }

    expect(providerButton(rendered, "PayPal")).toBeUndefined()
    expect(rendered.textContent).not.toContain("PayPal")
  })

  it("sends the selected MoMo provider with VND and redirects to the MoMo gateway", async () => {
    apiMocks.createCheckout.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          orderCode: "CSMOMO20261214",
          provider: "MoMo",
          status: "Pending",
          fulfillmentStatus: "Pending",
          qrPayload: null,
          checkoutUrl: "https://payment.momo.vn/pay/topup",
          totalDueVnd: 200000,
          gatewayDueVnd: 200000,
          isWalletOnly: false,
        }),
    })
    const rendered = render()

    act(() => {
      providerButton(rendered, "MoMo").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })
    await submitTopUp(rendered)

    expect(apiMocks.createCheckout).toHaveBeenCalledWith({
      productType: "WalletTopUp",
      amountVnd: 200000,
      useWallet: false,
      provider: "MoMo",
      preferredCurrency: "VND",
    })
    expect(assignMock).toHaveBeenCalledWith("https://payment.momo.vn/pay/topup")
    expect(toastMocks.error).not.toHaveBeenCalled()
  })

  it("blocks an off-allowlist MoMo checkoutUrl without redirecting", async () => {
    apiMocks.createCheckout.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          orderCode: "CSMOMO20261215",
          provider: "MoMo",
          status: "Pending",
          fulfillmentStatus: "Pending",
          qrPayload: null,
          checkoutUrl: "https://evil.example/pay",
          totalDueVnd: 200000,
          gatewayDueVnd: 200000,
          isWalletOnly: false,
        }),
    })
    const rendered = render()

    act(() => {
      providerButton(rendered, "MoMo").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })
    await submitTopUp(rendered)

    expect(toastMocks.error).toHaveBeenCalledWith(
      "Invalid payment link. Please try again.",
    )
    expect(assignMock).not.toHaveBeenCalled()
    expect(rendered.querySelector('[data-testid="payos-qr-svg"]')).toBeNull()
  })
})
