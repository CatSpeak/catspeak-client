// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import BillingRefundTriageBar from "../BillingRefundTriageBar"
import enBilling from "@/features/billing/i18n/en"

const mocks = vi.hoisted(() => ({
  rows: [],
  navigate: vi.fn(),
  selectDestination: vi.fn(),
  convertToWallet: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock("react-hot-toast", () => ({
  toast: { error: mocks.toastError, success: vi.fn() },
}))

vi.mock("react-router-dom", () => ({
  useNavigate: () => mocks.navigate,
}))

vi.mock("@/shared/context/LanguageContext", async () => {
  const en = (await import("@/features/billing/i18n/en")).default
  return { useLanguage: () => ({ t: en, language: "en" }) }
})

vi.mock("@/features/billing/api/billingRefundsApi", () => ({
  REFUND_DESTINATION: { WalletPaidCredit: "WalletPaidCredit" },
  REFUND_STATUS: {
    AwaitingDestinationChoice: "AwaitingDestinationChoice",
    NeedsBankCorrection: "NeedsBankCorrection",
  },
  useGetBillingRefundsQuery: () => ({ data: { items: mocks.rows } }),
  useSelectBillingRefundDestinationMutation: () => [mocks.selectDestination],
  useConvertBillingRefundToWalletMutation: () => [mocks.convertToWallet],
}))

let container
let root

const render = () => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(<BillingRefundTriageBar />)
  })
  return container
}

const click = async (element) => {
  await act(async () => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    await Promise.resolve()
  })
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  mocks.rows = []
  mocks.navigate.mockReset()
  mocks.selectDestination.mockReset()
  mocks.convertToWallet.mockReset()
  mocks.toastError.mockReset()
})

afterEach(() => {
  if (root) act(() => root.unmount())
  root = null
  container?.remove()
  container = null
  document.body.innerHTML = ""
})

describe("BillingRefundTriageBar direct mount", () => {
  it("calls convertToWallet for NeedsBankCorrection instant Paid Credit", async () => {
    mocks.rows = [
      { refundId: 503, refundCode: "RF-503", status: "NeedsBankCorrection" },
    ]
    mocks.convertToWallet.mockReturnValue({
      unwrap: () => Promise.resolve({}),
    })
    const rendered = render()

    const button = rendered.querySelector(
      '[data-testid="refund-triage-instant-503"]',
    )
    expect(button).toBeTruthy()
    await click(button)

    expect(mocks.convertToWallet).toHaveBeenCalledWith({ refundId: 503 })
    expect(mocks.selectDestination).not.toHaveBeenCalled()
  })

  it("calls selectDestination WalletPaidCredit for AwaitingDestinationChoice", async () => {
    mocks.rows = [
      {
        refundId: 501,
        refundCode: "RF-501",
        status: "AwaitingDestinationChoice",
      },
    ]
    mocks.selectDestination.mockReturnValue({
      unwrap: () => Promise.resolve({}),
    })
    const rendered = render()

    const button = rendered.querySelector(
      '[data-testid="refund-triage-instant-501"]',
    )
    expect(button).toBeTruthy()
    await click(button)

    expect(mocks.selectDestination).toHaveBeenCalledWith({
      refundId: 501,
      destinationType: "WalletPaidCredit",
    })
    expect(mocks.convertToWallet).not.toHaveBeenCalled()
  })

  it("shows the localized WALLET_FROZEN toast on 403 WALLET_FROZEN", async () => {
    mocks.rows = [
      {
        refundId: 502,
        refundCode: "RF-502",
        status: "AwaitingDestinationChoice",
      },
    ]
    mocks.selectDestination.mockReturnValue({
      unwrap: () =>
        Promise.reject({ status: 403, data: { errorCode: "WALLET_FROZEN" } }),
    })
    const rendered = render()

    await click(
      rendered.querySelector('[data-testid="refund-triage-instant-502"]'),
    )

    expect(mocks.toastError).toHaveBeenCalledWith(
      enBilling.billing.errorCodes.WALLET_FROZEN,
    )
  })
})
