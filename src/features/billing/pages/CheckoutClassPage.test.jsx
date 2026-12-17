// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const apiMocks = vi.hoisted(() => ({
  createCheckout: vi.fn(),
  lookupLearner: vi.fn(),
  dispatch: vi.fn(),
  navigate: vi.fn(),
}))

const toastMocks = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))

const walletState = vi.hoisted(() => ({
  value: { paidBalanceVnd: 200000, promoBalanceVnd: 50000 },
}))

const fxState = vi.hoisted(() => ({
  value: [
    {
      currency: "USD",
      rateToVnd: 25000,
      source: "VietcombankXml",
      fetchedAtUtc: "2026-12-14T00:00:00Z",
      isStale: false,
    },
    {
      currency: "JPY",
      rateToVnd: 165,
      source: "VietcombankXml",
      fetchedAtUtc: "2026-12-14T00:00:00Z",
      isStale: false,
    },
  ],
}))

vi.mock("react-hot-toast", () => ({ toast: toastMocks }))

vi.mock("react-redux", async (importOriginal) => ({
  ...(await importOriginal()),
  useDispatch: () => apiMocks.dispatch,
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useParams: () => ({ id: "12" }),
  useNavigate: () => apiMocks.navigate,
  useLocation: () => ({ pathname: "/explore-courses/class/12/checkout" }),
}))

vi.mock("@/shared/context/LanguageContext", async () => {
  const en = (await import("@/features/billing/i18n/en")).default
  return { useLanguage: () => ({ t: en, language: "en" }) }
})

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    formatWeeklySchedule: () => "",
    formatDate: () => "",
  }),
}))

vi.mock("@/shared/hooks/useSubmitLock", () => ({
  useSubmitLock: () => ({ runLocked: (fn) => fn() }),
}))

vi.mock("@/store/api/authApi", () => ({
  useGetProfileQuery: () => ({
    data: { id: 100, fullName: "Payer", email: "payer@example.com" },
  }),
}))

vi.mock("@/store/api/social/friendshipApi", () => ({
  useGetFriendsQuery: () => ({ data: [] }),
}))

vi.mock("@/store/api/voucherApi", () => ({
  useGetVouchersForClassQuery: () => ({
    data: {
      availableVouchers: [],
      suggestedTags: [],
      notApplicableForClass: [],
      notEligible: [],
      expired: [],
      exhausted: [],
    },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useLookupVoucherForClassMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetExploreClassDetailQuery: () => ({
    data: {
      id: 12,
      name: "Lớp A1",
      price: 500000,
      capacity: 10,
      remainingSlots: 5,
      enrolledCount: 0,
      totalSessions: 8,
      language: "English",
      levels: ["A1"],
      startDate: "2026-12-20T00:00:00Z",
      endDate: "2027-02-20T00:00:00Z",
      status: "OPEN_FOR_ENROLLMENT",
      teacher: { name: "Teacher" },
    },
    isLoading: false,
    error: undefined,
  }),
}))

vi.mock("@/store/api/paymentsApi", () => ({
  useCreateBillingCheckoutMutation: () => [
    apiMocks.createCheckout,
    { isLoading: false },
  ],
  useGetLearnerWalletQuery: () => ({ data: walletState.value }),
  useGetBillingFxRatesQuery: () => ({ data: fxState.value }),
  useLazyLookupLearnerQuery: () => [apiMocks.lookupLearner],
}))

vi.mock("@/store/api/baseApi", () => ({
  baseApi: {
    util: {
      invalidateTags: (tags) => ({ type: "api/invalidateTags", payload: tags }),
    },
  },
}))

vi.mock("@/features/billing/components/PayOSQrCheckoutPanel", () => ({
  default: ({ order, onPaid }) => (
    <div data-testid="payos-panel">
      <span>{order?.orderCode}</span>
      <button
        type="button"
        data-testid="simulate-paid"
        onClick={() => onPaid?.(order)}
      >
        paid
      </button>
    </div>
  ),
}))

vi.mock("@/features/billing/checkout-class/components/ClassInfoSection", () => ({
  default: () => null,
}))

vi.mock("@/features/billing/checkout-class/components/LearnerSection", () => ({
  default: ({ learners, onAddLearner }) => (
    <div data-testid="learner-section">
      <span data-testid="learner-count">{learners.length}</span>
      <button
        type="button"
        data-testid="add-learner"
        onClick={() => onAddLearner("friend@example.com")}
      >
        add
      </button>
    </div>
  ),
}))

vi.mock("@/features/billing/checkout-class/components/VoucherModal", () => ({
  default: () => null,
}))

import CheckoutClassPage from "./CheckoutClassPage"
import { CLASS_ENROLLMENT_SETTLEMENT_INVALIDATION_TAGS } from "../utils/payosCheckout"

const PENDING_ORDER = {
  orderCode: "888",
  status: "Pending",
  fulfillmentStatus: "Pending",
  qrPayload: "0002010102PAYLOAD",
  totalDueVnd: 1000000,
  gatewayDueVnd: 1000000,
  isWalletOnly: false,
}

const WALLET_ONLY_ORDER = {
  orderCode: "999",
  status: "Paid",
  fulfillmentStatus: "Fulfilled",
  qrPayload: null,
  totalDueVnd: 500000,
  paidWalletVnd: 500000,
  promoWalletVnd: 0,
  gatewayDueVnd: 0,
  isWalletOnly: true,
}

let container
let root

const assignMock = vi.fn()
const originalAssign = window.location.assign

const mount = () => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(<CheckoutClassPage />)
  })
  return container
}

const click = (element) =>
  act(() => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }))
  })

const clickAsync = async (element) => {
  await act(async () => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    await Promise.resolve()
  })
}

const submitPayment = async (rendered) => {
  const payButton = confirmButton(rendered)
  expect(payButton).toBeTruthy()
  await clickAsync(payButton)
}

const confirmButton = (rendered) =>
  [...rendered.querySelectorAll("button")].find((button) =>
    button.textContent.includes("Confirm payment"),
  )

const providerButton = (rendered, label) =>
  [...rendered.querySelectorAll('[role="radio"]')].find((button) =>
    button.textContent.trim().startsWith(label),
  )

const currencyButton = (rendered, code) =>
  [...rendered.querySelectorAll("button[aria-pressed]")].find(
    (button) => button.textContent.trim() === code,
  )

const DEFAULT_FX_RATES = [
  {
    currency: "USD",
    rateToVnd: 25000,
    source: "VietcombankXml",
    fetchedAtUtc: "2026-12-14T00:00:00Z",
    isStale: false,
  },
  {
    currency: "JPY",
    rateToVnd: 165,
    source: "VietcombankXml",
    fetchedAtUtc: "2026-12-14T00:00:00Z",
    isStale: false,
  },
]

const PENDING_PROVIDER_ORDER = (provider, checkoutUrl) => ({
  orderCode: `CS${provider.toUpperCase().slice(0, 4)}20261214`,
  provider,
  status: "Pending",
  fulfillmentStatus: "Pending",
  qrPayload: null,
  checkoutUrl,
  totalDueVnd: 1000000,
  gatewayDueVnd: 1000000,
  isWalletOnly: false,
})

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  walletState.value = { paidBalanceVnd: 200000, promoBalanceVnd: 50000 }
  fxState.value = DEFAULT_FX_RATES
  assignMock.mockReset()
  // happy-dom exposes `location.assign` on the prototype, so a per-instance
  // stub is what keeps a real navigation from being attempted.
  Object.defineProperty(window.location, "assign", {
    configurable: true,
    writable: true,
    value: assignMock,
  })
  apiMocks.createCheckout.mockReset()
  apiMocks.lookupLearner.mockReset()
  apiMocks.dispatch.mockReset()
  apiMocks.navigate.mockReset()
  toastMocks.success.mockReset()
  toastMocks.error.mockReset()
  apiMocks.createCheckout.mockReturnValue({
    unwrap: () => Promise.resolve(PENDING_ORDER),
  })
  apiMocks.lookupLearner.mockReturnValue({
    unwrap: () =>
      Promise.resolve({
        accountId: 200,
        displayName: "Friend",
        maskedEmail: "f***@example.com",
      }),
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

describe("Ticket 24D: group class checkout on v1/billing/checkout", () => {
  it("sends every learner id to the unified split-tender endpoint", async () => {
    const rendered = mount()

    expect(
      rendered.querySelector('[data-testid="learner-count"]').textContent,
    ).toBe("1")

    await clickAsync(rendered.querySelector('[data-testid="add-learner"]'))
    expect(
      rendered.querySelector('[data-testid="learner-count"]').textContent,
    ).toBe("2")

    await submitPayment(rendered)

    expect(apiMocks.createCheckout).toHaveBeenCalledWith({
      idempotencyKey: expect.any(String),
      productType: "ClassEnrollment",
      classId: 12,
      learnerAccountIds: [100, 200],
      voucherIds: [],
      useWallet: false,
      provider: "PayOS",
      preferredCurrency: "VND",
    })
    // No client-calculated discount override is ever sent as billing truth.
    const [payload] = apiMocks.createCheckout.mock.calls[0]
    expect(payload).not.toHaveProperty("expectedTotalDiscountVnd")
    expect(payload).not.toHaveProperty("paymentType")

    const panel = rendered.querySelector('[data-testid="payos-panel"]')
    expect(panel).toBeTruthy()
    expect(panel.textContent).toContain("888")
    expect(apiMocks.navigate).not.toHaveBeenCalled()
  })

  it("keeps the wallet opt-in at a 44px touch target and disables it without balance", () => {
    walletState.value = { paidBalanceVnd: 0, promoBalanceVnd: 0 }
    const rendered = mount()

    const toggle = rendered.querySelector('[data-testid="wallet-toggle"]')
    expect(toggle).toBeTruthy()
    expect(toggle.disabled).toBe(true)
    expect(toggle.closest("label").className).toContain("min-h-[44px]")
    expect(rendered.textContent).toContain(
      "No wallet credit is available for this order.",
    )
    expect(rendered.textContent).toContain("Split tender")
  })

  it("forwards useWallet: true when the learner credit wallet is applied", async () => {
    const rendered = mount()

    const walletToggle = rendered.querySelector('[data-testid="wallet-toggle"]')
    expect(walletToggle).toBeTruthy()
    expect(walletToggle.disabled).toBe(false)
    click(walletToggle)

    expect(rendered.textContent).toContain("Wallet credit")
    expect(rendered.textContent).toContain("Selected gateway due")

    await submitPayment(rendered)

    expect(apiMocks.createCheckout).toHaveBeenCalledWith(
      expect.objectContaining({
        productType: "ClassEnrollment",
        classId: 12,
        useWallet: true,
      }),
    )
  })

  it("settles a wallet-only order immediately and refreshes the class caches", async () => {
    apiMocks.createCheckout.mockReturnValue({
      unwrap: () => Promise.resolve(WALLET_ONLY_ORDER),
    })
    const rendered = mount()

    click(rendered.querySelector('[data-testid="wallet-toggle"]'))
    await submitPayment(rendered)

    expect(rendered.querySelector('[data-testid="payos-panel"]')).toBeNull()
    expect(apiMocks.navigate).toHaveBeenCalledWith("/workspace/learning/class/12")
    expect(toastMocks.success).toHaveBeenCalledWith("Payment successful!")

    const invalidation = apiMocks.dispatch.mock.calls
      .map(([action]) => action)
      .find((action) => String(action?.type || "").endsWith("/invalidateTags"))
    expect(invalidation).toBeTruthy()
    expect(invalidation.payload).toEqual(
      CLASS_ENROLLMENT_SETTLEMENT_INVALIDATION_TAGS,
    )
    expect(CLASS_ENROLLMENT_SETTLEMENT_INVALIDATION_TAGS).toEqual(
      expect.arrayContaining(["Wallet", "BillingOrders", "ClassDetail"]),
    )
  })

  it("navigates after the inline PayOS panel confirms payment", async () => {
    const rendered = mount()

    await submitPayment(rendered)
    expect(rendered.querySelector('[data-testid="payos-panel"]')).toBeTruthy()

    await clickAsync(rendered.querySelector('[data-testid="simulate-paid"]'))

    expect(apiMocks.navigate).toHaveBeenCalledWith("/workspace/learning/class/12")
    expect(toastMocks.success).toHaveBeenCalledWith("Payment successful!")
  })

  it("routes an HTTP 409 BILLING_CLASS_FULL error to the localized class-full toast", async () => {
    apiMocks.createCheckout.mockReturnValue({
      unwrap: () =>
        Promise.reject({
          status: 409,
          data: {
            errorCode: "BILLING_CLASS_FULL",
            message: "raw backend conflict message",
          },
        }),
    })
    const rendered = mount()

    await submitPayment(rendered)

    expect(toastMocks.error).toHaveBeenCalledWith(
      "Sorry, this class is currently full.",
    )
    expect(toastMocks.error).not.toHaveBeenCalledWith("Schedule Conflict")
  })

  it("routes an HTTP 409 BILLING_ALREADY_ENROLLED error to its localized message", async () => {
    apiMocks.createCheckout.mockReturnValue({
      unwrap: () =>
        Promise.reject({
          status: 409,
          data: {
            errorCode: "BILLING_ALREADY_ENROLLED",
            message: "raw backend conflict message",
          },
        }),
    })
    const rendered = mount()

    await submitPayment(rendered)

    expect(toastMocks.error).toHaveBeenCalledWith(
      "This learner is already enrolled in this class.",
    )
    expect(toastMocks.error).not.toHaveBeenCalledWith("Schedule Conflict")
  })

  it("shows the localized schedule-conflict toast for BILLING_SCHEDULE_CONFLICT", async () => {
    apiMocks.createCheckout.mockReturnValue({
      unwrap: () =>
        Promise.reject({
          status: 409,
          data: {
            errorCode: "BILLING_SCHEDULE_CONFLICT",
            message: "raw backend conflict message",
          },
        }),
    })
    const rendered = mount()

    await submitPayment(rendered)

    expect(toastMocks.error).toHaveBeenCalledWith("Schedule Conflict")
  })

  it("disables the wallet toggle and shows the frozen notice when the wallet is frozen", () => {
    walletState.value = {
      paidBalanceVnd: 200000,
      promoBalanceVnd: 50000,
      isFrozen: true,
    }
    const rendered = mount()

    const toggle = rendered.querySelector('[data-testid="wallet-toggle"]')
    expect(toggle).toBeTruthy()
    expect(toggle.disabled).toBe(true)
    expect(toggle.checked).toBe(false)
    expect(rendered.textContent).toContain("Credit wallet is frozen")
    expect(rendered.textContent).not.toContain(
      "No wallet credit is available for this order.",
    )
    expect(rendered.textContent).not.toContain("Wallet credit")
  })
})

describe("Ticket #25: provider selection and safe gateway redirects", () => {
  it("sends provider MoMo with VND and redirects only to the MoMo gateway", async () => {
    apiMocks.createCheckout.mockReturnValue({
      unwrap: () =>
        Promise.resolve(
          PENDING_PROVIDER_ORDER("MoMo", "https://payment.momo.vn/pay/abc123"),
        ),
    })
    const rendered = mount()

    await clickAsync(providerButton(rendered, "MoMo"))
    await submitPayment(rendered)

    expect(apiMocks.createCheckout).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "MoMo",
        preferredCurrency: "VND",
      }),
    )
    expect(rendered.querySelector('[data-testid="payos-panel"]')).toBeNull()
    expect(assignMock).toHaveBeenCalledTimes(1)
    expect(assignMock).toHaveBeenCalledWith(
      "https://payment.momo.vn/pay/abc123",
    )
    expect(apiMocks.navigate).not.toHaveBeenCalled()
  })

  it("sends PayPal with the selected presentment currency (USD then JPY)", async () => {
    apiMocks.createCheckout.mockReturnValue({
      unwrap: () =>
        Promise.resolve(
          PENDING_PROVIDER_ORDER(
            "PayPal",
            "https://www.paypal.com/checkoutnow?token=PAY-1",
          ),
        ),
    })
    const rendered = mount()

    await clickAsync(providerButton(rendered, "PayPal"))
    await submitPayment(rendered)

    expect(apiMocks.createCheckout).toHaveBeenLastCalledWith(
      expect.objectContaining({
        provider: "PayPal",
        preferredCurrency: "USD",
      }),
    )
    expect(assignMock).toHaveBeenLastCalledWith(
      "https://www.paypal.com/checkoutnow?token=PAY-1",
    )

    await clickAsync(currencyButton(rendered, "JPY"))
    await submitPayment(rendered)

    expect(apiMocks.createCheckout).toHaveBeenLastCalledWith(
      expect.objectContaining({
        provider: "PayPal",
        preferredCurrency: "JPY",
      }),
    )
  })

  it("rejects an off-allowlist MoMo checkoutUrl without redirecting", async () => {
    apiMocks.createCheckout.mockReturnValue({
      unwrap: () =>
        Promise.resolve(
          PENDING_PROVIDER_ORDER("MoMo", "https://evil.example/pay"),
        ),
    })
    const rendered = mount()

    await clickAsync(providerButton(rendered, "MoMo"))
    await submitPayment(rendered)

    expect(toastMocks.error).toHaveBeenCalledWith(
      "Invalid payment link. Please try again.",
    )
    expect(assignMock).not.toHaveBeenCalled()
    expect(rendered.querySelector('[data-testid="payos-panel"]')).toBeNull()
  })

  it("rejects a PayPal checkoutUrl returned for a MoMo order without redirecting", async () => {
    apiMocks.createCheckout.mockReturnValue({
      unwrap: () =>
        Promise.resolve(
          PENDING_PROVIDER_ORDER(
            "MoMo",
            "https://www.paypal.com/checkoutnow?token=PAY-1",
          ),
        ),
    })
    const rendered = mount()

    await clickAsync(providerButton(rendered, "MoMo"))
    await submitPayment(rendered)

    expect(toastMocks.error).toHaveBeenCalledWith(
      "Invalid payment link. Please try again.",
    )
    expect(assignMock).not.toHaveBeenCalled()
  })

  it("disables PayPal on a stale FX snapshot while PayOS and MoMo stay usable", async () => {
    fxState.value = [
      {
        currency: "USD",
        rateToVnd: 25000,
        source: "VietcombankXml",
        fetchedAtUtc: "2026-12-01T00:00:00Z",
        isStale: true,
      },
      {
        currency: "JPY",
        rateToVnd: 165,
        source: "VietcombankXml",
        fetchedAtUtc: "2026-12-01T00:00:00Z",
        isStale: true,
      },
    ]
    const rendered = mount()

    expect(providerButton(rendered, "PayPal").disabled).toBe(true)
    expect(providerButton(rendered, "PayOS").disabled).toBe(false)
    expect(providerButton(rendered, "MoMo").disabled).toBe(false)
    expect(rendered.textContent).toContain(
      "PayPal is temporarily unavailable",
    )

    await submitPayment(rendered)

    expect(apiMocks.createCheckout).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "PayOS",
        preferredCurrency: "VND",
      }),
    )
    expect(rendered.querySelector('[data-testid="payos-panel"]')).toBeTruthy()
  })

  it("locks only a stale JPY while USD, PayOS, MoMo and Confirm stay usable", async () => {
    fxState.value = [
      {
        currency: "USD",
        rateToVnd: 25000,
        source: "VietcombankXml",
        fetchedAtUtc: "2026-12-14T00:00:00Z",
        isStale: false,
      },
      {
        currency: "JPY",
        rateToVnd: 165,
        source: "VietcombankXml",
        fetchedAtUtc: "2026-12-01T00:00:00Z",
        isStale: true,
      },
    ]
    const rendered = mount()

    await clickAsync(providerButton(rendered, "PayPal"))

    expect(currencyButton(rendered, "JPY").disabled).toBe(true)
    expect(currencyButton(rendered, "USD").disabled).toBe(false)
    expect(providerButton(rendered, "PayPal").disabled).toBe(false)
    expect(providerButton(rendered, "PayOS").disabled).toBe(false)
    expect(providerButton(rendered, "MoMo").disabled).toBe(false)
    expect(confirmButton(rendered).disabled).toBe(false)
  })

  it("blocks Confirm payment on PayPal's stale selected currency only", async () => {
    fxState.value = [
      {
        currency: "USD",
        rateToVnd: 25000,
        source: "VietcombankXml",
        fetchedAtUtc: "2026-12-01T00:00:00Z",
        isStale: true,
      },
      {
        currency: "JPY",
        rateToVnd: 165,
        source: "VietcombankXml",
        fetchedAtUtc: "2026-12-14T00:00:00Z",
        isStale: false,
      },
    ]
    const rendered = mount()

    await clickAsync(providerButton(rendered, "PayPal"))

    // PayPal's default USD snapshot is stale, so the redirect must not fire.
    expect(providerButton(rendered, "PayPal").disabled).toBe(false)
    expect(confirmButton(rendered).disabled).toBe(true)

    await clickAsync(providerButton(rendered, "PayOS"))
    expect(confirmButton(rendered).disabled).toBe(false)

    await clickAsync(providerButton(rendered, "PayPal"))
    await clickAsync(currencyButton(rendered, "JPY"))
    expect(confirmButton(rendered).disabled).toBe(false)
  })

  it("coordinates the < lg 3-step progressive accordion while preserving lg: 2-column layout", async () => {
    const rendered = mount()

    const step1Btn = rendered.querySelector('[data-testid="checkout-accordion-step-1"]')
    const step2Btn = rendered.querySelector('[data-testid="checkout-accordion-step-2"]')
    const step3Btn = rendered.querySelector('[data-testid="checkout-accordion-step-3"]')
    const learnerSection = rendered.querySelector('[data-testid="learner-section"]')
    const leftColumn = learnerSection.parentElement

    expect(step1Btn.getAttribute("aria-expanded")).toBe("true")
    expect(leftColumn.className).toContain("lg:col-span-2")
    expect(leftColumn.className).toContain("block")

    await clickAsync(rendered.querySelector('[data-testid="checkout-accordion-next-1"]'))
    expect(step1Btn.getAttribute("aria-expanded")).toBe("false")
    expect(step2Btn.getAttribute("aria-expanded")).toBe("true")
    expect(leftColumn.className).toContain("hidden lg:block")

    await clickAsync(rendered.querySelector('[data-testid="checkout-accordion-next-2"]'))
    expect(step2Btn.getAttribute("aria-expanded")).toBe("false")
    expect(step3Btn.getAttribute("aria-expanded")).toBe("true")
  })
})
