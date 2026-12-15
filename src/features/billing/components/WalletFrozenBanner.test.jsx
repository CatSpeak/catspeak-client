// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import WalletFrozenBanner from "./WalletFrozenBanner"
import {
  getBillingErrorText,
  isWalletFrozenError,
} from "../utils/billingErrorCodes"
import HeaderUserControls from "@/shared/components/Header/HeaderUserControls"
import CheckoutPage from "../pages/CheckoutPage"
import en from "@/features/billing/i18n/en"

const state = vi.hoisted(() => ({
  wallet: { paidBalanceVnd: 0, promoBalanceVnd: 0, isFrozen: false },
  checkout: vi.fn(),
  billingCheckout: vi.fn(),
  navigate: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}))

vi.mock("react-hot-toast", () => ({
  toast: { error: state.toastError, success: state.toastSuccess },
}))

vi.mock("react-router-dom", () => ({
  Link: ({ to, children, ...rest }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
  useNavigate: () => state.navigate,
  useLocation: () => ({
    state: { plan: { id: 2, name: "Pro", price: 100000 } },
  }),
}))

vi.mock("@/shared/context/LanguageContext", async () => {
  const enLocale = (await import("@/features/billing/i18n/en")).default
  return { useLanguage: () => ({ t: enLocale, language: "en" }) }
})

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ isAuthenticated: true, user: { fullName: "Test User" } }),
}))

vi.mock("@/features/user/components/ProfileDropdown", () => ({
  default: () => <div data-testid="profile-dropdown" />,
}))
vi.mock("@/features/chat", () => ({
  MessageWidget: () => null,
}))
vi.mock("@/features/notifications", () => ({
  NotificationWidget: () => null,
}))
vi.mock("@/store/api/userApi", () => ({
  useGetUserProfileQuery: () => ({ data: null, isLoading: false }),
}))
vi.mock("@/store/api/paymentsApi", () => ({
  useGetLearnerWalletQuery: () => ({ data: state.wallet }),
  useCheckoutMutation: () => [state.checkout, { isLoading: false }],
  useCreateBillingCheckoutMutation: () => [
    state.billingCheckout,
    { isLoading: false },
  ],
  useGetBillingFxRatesQuery: () => ({ data: [] }),
}))
vi.mock("@/shared/hooks/useSubmitLock", () => ({
  useSubmitLock: () => ({ runLocked: (fn) => fn() }),
}))
vi.mock("@/features/billing/checkout/components/CheckoutBreadcrumbs", () => ({
  default: () => null,
}))
vi.mock("@/features/billing/checkout/components/BuyerInfoBox", () => ({
  default: () => null,
}))
vi.mock("@/features/billing/checkout/components/PaymentMethodSelector", () => ({
  default: () => null,
}))
vi.mock("@/features/billing/checkout/components/PaymentSummaryBox", () => ({
  default: ({ children, onSubmit }) => (
    <div data-testid="payment-summary-card">
      {children}
      <button type="button" data-testid="summary-submit" onClick={onSubmit}>
        Pay
      </button>
    </div>
  ),
}))
vi.mock("@/features/billing/components/PayOSQrCheckoutPanel", () => ({
  default: () => null,
}))

let container
let root

const mount = (ui) => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(ui)
  })
  return container
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  state.wallet = { paidBalanceVnd: 0, promoBalanceVnd: 0, isFrozen: false }
  state.checkout.mockReset()
  state.billingCheckout.mockReset()
  state.navigate.mockReset()
  state.toastError.mockReset()
  state.toastSuccess.mockReset()
})

afterEach(() => {
  if (root) act(() => root.unmount())
  root = null
  container?.remove()
  container = null
  document.body.innerHTML = ""
})

describe("WalletFrozenBanner helpers", () => {
  it("detects 403 WALLET_FROZEN by errorCode/code and fallback errorCode", () => {
    expect(
      isWalletFrozenError({ status: 403, data: { errorCode: "WALLET_FROZEN" } }),
    ).toBe(true)
    expect(
      isWalletFrozenError({ status: 403, data: { code: "WALLET_FROZEN" } }),
    ).toBe(true)
    expect(isWalletFrozenError({ data: { errorCode: "WALLET_FROZEN" } })).toBe(
      true,
    )
    expect(
      isWalletFrozenError({ status: 400, data: { code: "WALLET_FROZEN" } }),
    ).toBe(false)
    expect(isWalletFrozenError(null)).toBe(false)
  })

  it("resolves localized billing errors then falls back to server messages", () => {
    expect(
      getBillingErrorText(
        { data: { errorCode: "WALLET_FROZEN" } },
        en,
        "fallback",
      ),
    ).toBe(en.billing.errorCodes.WALLET_FROZEN)
    expect(
      getBillingErrorText(
        { data: { message: "server msg" } },
        en,
        "fallback",
      ),
    ).toBe("server msg")
    expect(getBillingErrorText({}, en, "fallback")).toBe("fallback")
  })
})

describe("WalletFrozenBanner", () => {
  it("renders an accessible rose alert with badge and guidance", () => {
    const rendered = mount(<WalletFrozenBanner reason="Reason text" />)
    const alert = rendered.querySelector('[role="alert"]')

    expect(alert).toBeTruthy()
    expect(alert.className).toContain("bg-rose-50")
    expect(alert.className).not.toContain("bg-cath-red-50")
    expect(alert.textContent).toContain(en.billing.wallet.frozenTitle)
    expect(alert.textContent).toContain(en.billing.wallet.frozenDesc)
    expect(alert.textContent).toContain(en.billing.wallet.frozenActionHint)
    expect(alert.textContent).toContain("WALLET_FROZEN")
    expect(alert.textContent).toContain("Reason text")
  })
})

describe("HeaderUserControls frozen wallet pill", () => {
  it("shows the frozen badge and updates aria-label when wallet is frozen", () => {
    state.wallet = {
      paidBalanceVnd: 100000,
      promoBalanceVnd: 0,
      isFrozen: true,
    }
    const rendered = mount(<HeaderUserControls />)

    const badge = rendered.querySelector(
      '[data-testid="header-wallet-frozen-badge"]',
    )
    expect(badge).toBeTruthy()
    expect(badge.textContent).toContain(en.billing.wallet.frozenBadge)

    const pill = rendered.querySelector('[data-testid="header-wallet-pill"]')
    expect(pill.getAttribute("aria-label")).toContain(
      en.billing.wallet.frozenBadge,
    )
  })

  it("omits the frozen badge for an active wallet", () => {
    state.wallet = {
      paidBalanceVnd: 100000,
      promoBalanceVnd: 0,
      isFrozen: false,
    }
    const rendered = mount(<HeaderUserControls />)

    expect(
      rendered.querySelector('[data-testid="header-wallet-frozen-badge"]'),
    ).toBeNull()
  })
})

describe("CheckoutPage WALLET_FROZEN handling", () => {
  it("sets checkoutWalletFrozen and toasts localized message on 403 WALLET_FROZEN", async () => {
    state.checkout.mockReturnValue({
      unwrap: () =>
        Promise.reject({ status: 403, data: { errorCode: "WALLET_FROZEN" } }),
    })
    const rendered = mount(<CheckoutPage />)

    expect(
      rendered.querySelector('[data-testid="wallet-frozen-banner"]'),
    ).toBeNull()

    await act(async () => {
      rendered
        .querySelector('[data-testid="summary-submit"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(state.toastError).toHaveBeenCalledWith(
      en.billing.errorCodes.WALLET_FROZEN,
    )
    const banner = rendered.querySelector('[data-testid="wallet-frozen-banner"]')
    expect(banner).toBeTruthy()
    expect(banner.textContent).toContain("WALLET_FROZEN")
  })

  it("shows the banner inside the payment summary card when wallet is frozen", () => {
    state.wallet = { paidBalanceVnd: 0, promoBalanceVnd: 0, isFrozen: true }
    const rendered = mount(<CheckoutPage />)

    const card = rendered.querySelector('[data-testid="payment-summary-card"]')
    expect(card.querySelector('[data-testid="wallet-frozen-banner"]')).toBeTruthy()
  })
})
