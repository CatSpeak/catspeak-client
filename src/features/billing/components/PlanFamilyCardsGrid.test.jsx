// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import PlanFamilyCardsGrid from "./PlanFamilyCardsGrid"
import en from "@/features/billing/i18n/en"

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  setWalletAutoDebit: vi.fn(),
}))

vi.mock("react-router-dom", () => ({
  useNavigate: () => mocks.navigate,
}))

vi.mock("@/shared/context/LanguageContext", async () => {
  const enLocale = (await import("@/features/billing/i18n/en")).default
  return { useLanguage: () => ({ t: enLocale, language: "en" }) }
})

vi.mock("@/store/api/plansApi", () => ({
  useSetWalletAutoDebitMutation: () => [
    mocks.setWalletAutoDebit,
    { isLoading: false, isError: false },
  ],
  useCancelSubscriptionAtPeriodEndMutation: () => [
    vi.fn(),
    { isLoading: false, isError: false },
  ],
  useResumeSubscriptionMutation: () => [
    vi.fn(),
    { isLoading: false, isError: false },
  ],
}))

vi.mock("./SubscriptionUpgradeProrationModal", () => ({
  default: () => null,
}))

const overview = {
  wallet: { paidBalanceVnd: 500000, promoBalanceVnd: 0, isFrozen: false },
  families: [
    {
      planFamily: "PlatformCore",
      live: {
        subscriptionId: 42,
        planFamily: "PlatformCore",
        planName: "Platform Core PRO",
        status: "Active",
        renewalMode: "WalletAutoDebit",
        billingAnchorDay: 1,
        currentPeriodEndUtc: "2027-01-01T00:00:00Z",
        lockedCurrency: "VND",
        lockedPriceMinor: 100000,
      },
    },
  ],
}

let container
let root

const mount = () => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(<PlanFamilyCardsGrid overview={overview} catalog={{ families: [] }} />)
  })
  return container
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  mocks.navigate.mockReset()
  mocks.setWalletAutoDebit.mockReset()
})

afterEach(() => {
  if (root) act(() => root.unmount())
  root = null
  container?.remove()
  container = null
  document.body.innerHTML = ""
})

describe("PlanFamilyCardsGrid WALLET_FROZEN auto-debit handling", () => {
  it("shows the localized WALLET_FROZEN message when auto-debit is rejected", async () => {
    mocks.setWalletAutoDebit.mockReturnValue({
      unwrap: () =>
        Promise.reject({ status: 403, data: { errorCode: "WALLET_FROZEN" } }),
    })
    const rendered = mount()

    const toggle = rendered.querySelector('input[role="switch"]')
    expect(toggle).toBeTruthy()
    await act(async () => {
      toggle.click()
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(mocks.setWalletAutoDebit).toHaveBeenCalledWith({
      subscriptionId: 42,
      enabled: false,
    })
    const error = rendered.querySelector('[data-testid="auto-debit-error"]')
    expect(error).toBeTruthy()
    expect(error.textContent).toContain(en.billing.errorCodes.WALLET_FROZEN)
  })
})
