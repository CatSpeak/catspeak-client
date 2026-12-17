// @vitest-environment happy-dom
import React, { act } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const apiMocks = vi.hoisted(() => ({
  billingCheckout: vi.fn(),
  wallet: { paidBalanceVnd: 150000, promoBalanceVnd: 50000 },
  fxRates: [
    {
      currency: "USD",
      rateToVnd: 25000,
      source: "VietcombankXml",
      fetchedAtUtc: "2026-12-14T00:00:00Z",
      isStale: false,
    },
  ],
}))

const selectorProps = vi.hoisted(() => ({ value: null }))

const navMocks = vi.hoisted(() => ({
  navigate: vi.fn(),
}))

const locationMocks = vi.hoisted(() => ({
  state: { plan: { name: "Pro", price: 199000, id: 2 } },
}))

const toastMocks = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
}))

vi.mock("react-hot-toast", () => ({ toast: toastMocks }))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useLocation: () => ({
    state: locationMocks.state,
  }),
  useNavigate: () => navMocks.navigate,
}))

vi.mock("@/shared/context/LanguageContext", async () => {
  const en = (await import("@/features/billing/i18n/en")).default
  return { useLanguage: () => ({ t: en, language: "en" }) }
})

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ user: { fullName: "Nguyen Van A" } }),
}))

vi.mock("@/store/api/userApi", () => ({
  useGetUserProfileQuery: () => ({ data: null, isLoading: false }),
}))

vi.mock("@/store/api/paymentsApi", () => ({
  useCreateBillingCheckoutMutation: () => [
    apiMocks.billingCheckout,
    { isLoading: false },
  ],
  useGetBillingFxRatesQuery: () => ({ data: apiMocks.fxRates }),
  useGetLearnerWalletQuery: () => ({
    data: apiMocks.wallet,
  }),
}))

vi.mock("@/shared/hooks/useSubmitLock", () => ({
  useSubmitLock: () => ({ runLocked: (fn) => fn() }),
}))

vi.mock("../checkout/components/CheckoutBreadcrumbs", () => ({
  default: () => null,
}))
vi.mock("../checkout/components/BuyerInfoBox", () => ({
  default: () => <div data-testid="buyer-info" />,
}))
vi.mock("../checkout/components/PaymentMethodSelector", () => ({
  default: (props) => {
    selectorProps.value = props
    return null
  },
}))
vi.mock("../checkout/components/PaymentSummaryBox", () => ({
  default: ({ onSubmit, children }) => (
    <div>
      {children}
      <button type="button" data-testid="summary-submit" onClick={onSubmit}>
        Pay
      </button>
    </div>
  ),
}))
vi.mock("../components/PayOSQrCheckoutPanel", () => ({
  default: ({ order }) => (
    <div data-testid="payos-panel">{order?.orderCode}</div>
  ),
}))

import CheckoutPage from "./CheckoutPage"
import en from "@/features/billing/i18n/en"

const originalAssign = window.location.assign

describe("Ticket 23D / Blocker R1: /checkout subscription checkout", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    apiMocks.billingCheckout.mockReset()
    navMocks.navigate.mockReset()
    toastMocks.success.mockReset()
    toastMocks.error.mockReset()
    locationMocks.state = { plan: { name: "Pro", price: 199000, id: 2 } }
    apiMocks.wallet = { paidBalanceVnd: 150000, promoBalanceVnd: 50000 }
    apiMocks.billingCheckout.mockReturnValue({
      unwrap: () =>
        Promise.resolve({ orderCode: "CS20261214001", isWalletOnly: true }),
    })
  })

  afterEach(() => {
    Object.defineProperty(window.location, "assign", {
      configurable: true,
      writable: true,
      value: originalAssign,
    })
    if (root) act(() => root.unmount())
    container?.remove()
    document.body.innerHTML = ""
    vi.clearAllMocks()
  })

  const mount = () => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => {
      root.render(<CheckoutPage />)
    })
    return container
  }

  it("keeps responsive padding, buyer info and split tender without the retired manual transfer box", () => {
    const html = renderToStaticMarkup(<CheckoutPage />)

    expect(html).toContain("px-4 sm:px-8 lg:px-12")
    expect(html).not.toContain("mx-auto px-12 pt-6")
    expect(html).toContain("text-2xl sm:text-3xl md:text-4xl")
    expect(html).toContain("rounded-2xl sm:rounded-3xl p-4 sm:p-6")
    expect(html).toContain('data-testid="buyer-info"')
    expect(html).toContain("Split tender")
    expect(html).not.toContain("Transfer Information")
    expect(html).not.toContain("Thông tin bên nhận")
    // Minor: the wallet balance uses the active locale (en-US here).
    expect(html).toContain("200,000₫")
    expect(html).not.toContain("200.000₫")
  })

  it("creates the subscription order on v1/billing/checkout and redirects to the result page", async () => {
    const rendered = mount()

    const walletToggle = rendered.querySelector('input[type="checkbox"]')
    expect(walletToggle).toBeTruthy()
    act(() => {
      walletToggle.click()
    })

    const submit = rendered.querySelector('[data-testid="summary-submit"]')
    await act(async () => {
      submit.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
    })

    expect(apiMocks.billingCheckout).toHaveBeenCalledWith(
      expect.objectContaining({
        idempotencyKey: expect.any(String),
        productType: "Subscription",
        targetReferenceId: 2,
        provider: "WalletOnly",
        preferredCurrency: "VND",
        useWallet: true,
        returnUrl: `${window.location.origin}/billing/result`,
        cancelUrl: `${window.location.origin}/billing/result?cancel=true`,
      }),
    )
    expect(navMocks.navigate).toHaveBeenCalledWith(
      "/billing/result?orderCode=CS20261214001&source=v2",
    )
    expect(rendered.querySelector('[data-testid="payos-panel"]')).toBeNull()
  })

  it("submits a subscription upgrade through v1/billing/checkout", async () => {
    locationMocks.state = {
      subscriptionUpgrade: {
        targetPlanId: 9,
        targetPlanCode: "PRO",
        upgradeFromSubscriptionId: 44,
        preview: { netDueVnd: 120000 },
      },
    }

    const rendered = mount()
    const submit = rendered.querySelector('[data-testid="summary-submit"]')
    await act(async () => {
      submit.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
    })

    expect(apiMocks.billingCheckout).toHaveBeenCalledWith({
      productType: "Subscription",
      targetReferenceId: 9,
      upgradeFromSubscriptionId: 44,
      provider: "PayOS",
      preferredCurrency: "VND",
      useWallet: false,
    })
    expect(apiMocks.billingCheckout).toHaveBeenCalledTimes(1)
    expect(navMocks.navigate).toHaveBeenCalledWith(
      "/billing/result?orderCode=CS20261214001&source=v2",
    )
    expect(selectorProps.value.amountVnd).toBe(120000)
  })

  it("disables the wallet toggle and forces useWallet off when the wallet is frozen", async () => {
    apiMocks.wallet = {
      paidBalanceVnd: 150000,
      promoBalanceVnd: 50000,
      isFrozen: true,
    }
    locationMocks.state = {
      subscriptionUpgrade: {
        targetPlanId: 9,
        targetPlanCode: "PRO",
        upgradeFromSubscriptionId: 44,
        preview: { netDueVnd: 120000 },
      },
    }
    apiMocks.billingCheckout.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          orderCode: "CS20261214001",
          qrPayload: "0002010102PAYLOAD",
          gatewayDueVnd: 120000,
          provider: "PayOS",
        }),
    })

    const rendered = mount()
    const walletToggle = rendered.querySelector('input[type="checkbox"]')
    expect(walletToggle.disabled).toBe(true)
    expect(walletToggle.checked).toBe(false)

    const submit = rendered.querySelector('[data-testid="summary-submit"]')
    await act(async () => {
      submit.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
    })

    expect(apiMocks.billingCheckout).toHaveBeenCalledWith({
      productType: "Subscription",
      targetReferenceId: 9,
      upgradeFromSubscriptionId: 44,
      provider: "PayOS",
      preferredCurrency: "VND",
      useWallet: false,
    })
    expect(rendered.querySelector('[data-testid="payos-panel"]')).toBeTruthy()
  })

  it("clears a prior 403 WALLET_FROZEN banner when a later checkout attempt succeeds", async () => {
    apiMocks.billingCheckout.mockReturnValueOnce({
      unwrap: () =>
        Promise.reject({ status: 403, data: { errorCode: "WALLET_FROZEN" } }),
    })
    const rendered = mount()
    const submit = rendered.querySelector('[data-testid="summary-submit"]')

    await act(async () => {
      submit.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(
      rendered.querySelector('[data-testid="wallet-frozen-banner"]'),
    ).toBeTruthy()

    apiMocks.billingCheckout.mockReturnValueOnce({
      unwrap: () =>
        Promise.resolve({ orderCode: "CS20261214001", isWalletOnly: true }),
    })
    await act(async () => {
      submit.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(
      rendered.querySelector('[data-testid="wallet-frozen-banner"]'),
    ).toBeNull()
    expect(navMocks.navigate).toHaveBeenCalledWith(
      "/billing/result?orderCode=CS20261214001&source=v2",
    )
  })

  it("redirects a PayPal order through the provider-pinned URL validator", async () => {
    const assignMock = vi.fn()
    Object.defineProperty(window.location, "assign", {
      configurable: true,
      writable: true,
      value: assignMock,
    })
    apiMocks.billingCheckout.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          orderCode: "CS20261214002",
          checkoutUrl: "https://www.paypal.com/checkoutnow?token=XYZ",
          provider: "PayPal",
          gatewayDueVnd: 199000,
        }),
    })

    const rendered = mount()
    const submit = rendered.querySelector('[data-testid="summary-submit"]')
    await act(async () => {
      submit.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
    })

    expect(toastMocks.error).not.toHaveBeenCalled()
    expect(assignMock).toHaveBeenCalledWith(
      "https://www.paypal.com/checkoutnow?token=XYZ",
    )
    expect(rendered.querySelector('[data-testid="payos-panel"]')).toBeNull()
  })

  it("renders the PayOS QR panel when a billing-shaped order is returned", async () => {
    apiMocks.billingCheckout.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          orderCode: "777",
          provider: "PayOS",
          qrPayload: "0002010102PAYLOAD",
          gatewayDueVnd: 149000,
          isWalletOnly: false,
        }),
    })

    const rendered = mount()
    const submit = rendered.querySelector('[data-testid="summary-submit"]')
    await act(async () => {
      submit.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
    })

    const panel = rendered.querySelector('[data-testid="payos-panel"]')
    expect(panel).toBeTruthy()
    expect(panel.textContent).toContain("777")
    expect(navMocks.navigate).not.toHaveBeenCalled()
  })

  it("forwards the gateway allowlist, FX snapshot, amount and language to the selector", () => {
    mount()

    expect(selectorProps.value).toBeTruthy()
    expect(selectorProps.value.allowedProviders).toEqual([
      "PayOS",
      "MoMo",
      "PayPal",
      "Stripe",
    ])
    expect(selectorProps.value.fxRates).toBe(apiMocks.fxRates)
    expect(selectorProps.value.amountVnd).toBe(199000)
    expect(selectorProps.value.language).toBe("en")
  })

  it("keeps provider as PayOS when useWallet only partially covers the subscription price", async () => {
    apiMocks.wallet = { paidBalanceVnd: 50000, promoBalanceVnd: 0 }
    apiMocks.billingCheckout.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          orderCode: "CS20261214PARTIAL",
          provider: "PayOS",
          qrPayload: "0002010102PAYLOAD",
          gatewayDueVnd: 149000,
          isWalletOnly: false,
        }),
    })

    const rendered = mount()
    const walletToggle = rendered.querySelector('input[type="checkbox"]')
    act(() => {
      walletToggle.click()
    })

    const submit = rendered.querySelector('[data-testid="summary-submit"]')
    await act(async () => {
      submit.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
    })

    expect(apiMocks.billingCheckout).toHaveBeenCalledWith(
      expect.objectContaining({
        productType: "Subscription",
        targetReferenceId: 2,
        provider: "PayOS",
        useWallet: true,
      }),
    )
    expect(rendered.querySelector('[data-testid="payos-panel"]')).toBeTruthy()
  })

  it("rejects a rogue checkoutUrl without redirecting the buyer", async () => {
    const assignMock = vi.fn()
    Object.defineProperty(window.location, "assign", {
      configurable: true,
      writable: true,
      value: assignMock,
    })
    apiMocks.billingCheckout.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          orderCode: "CS20261214ROGUE",
          checkoutUrl: "https://evil.example/pay",
          gatewayDueVnd: 149000,
          isWalletOnly: false,
        }),
    })

    const rendered = mount()
    const submit = rendered.querySelector('[data-testid="summary-submit"]')
    await act(async () => {
      submit.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
    })

    expect(toastMocks.error).toHaveBeenCalledWith(
      en.billing.checkout.invalidPaymentUrl,
    )
    expect(assignMock).not.toHaveBeenCalled()
    expect(navMocks.navigate).not.toHaveBeenCalled()
    expect(rendered.querySelector('[data-testid="payos-panel"]')).toBeNull()
  })
})
