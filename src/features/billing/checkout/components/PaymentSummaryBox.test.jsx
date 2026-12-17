// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import PaymentSummaryBox from "./PaymentSummaryBox"
import en from "@/features/billing/i18n/en"
import viLocale from "@/features/billing/i18n/vi"
import ja from "@/features/billing/i18n/ja"
import zh from "@/features/billing/i18n/zh"

describe("M-12: PaymentSummaryBox Split-Tender, PayPal FX & Stale-FX Guard", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  const renderBox = (props = {}) => {
    act(() => {
      root.render(
        <PaymentSummaryBox
          t={en}
          language="en"
          plan={{ name: "Pro", interval: "month", price: 200000 }}
          isProcessing={false}
          onSubmit={vi.fn()}
          {...props}
        />,
      )
    })
    return container
  }

  it("shows Split-Tender Promo + Paid credit breakdown and remaining Gateway Due VND", () => {
    const rendered = renderBox({
      useWallet: true,
      wallet: {
        paidBalanceVnd: 100000,
        promoBalanceVnd: 40000,
        activeLots: [
          {
            id: 1,
            status: "Active",
            remainingVnd: 40000,
            expiresAtUtc: "2027-01-01T00:00:00Z",
          },
        ],
      },
    })

    expect(rendered.querySelector('[data-testid="split-tender-breakdown"]')).toBeTruthy()
    expect(rendered.querySelector('[data-testid="split-promo-used"]').textContent).toBe(
      "-40,000₫",
    )
    expect(rendered.querySelector('[data-testid="split-paid-used"]').textContent).toBe(
      "-100,000₫",
    )
    expect(rendered.querySelector('[data-testid="split-gateway-due"]').textContent).toBe(
      "60,000₫",
    )
    expect(rendered.querySelector('[data-testid="summary-total-vnd"]').textContent).toBe(
      "60,000₫",
    )
  })

  it("renders PayPal presentment FX estimate and locked FX notice for fresh rates", () => {
    const rendered = renderBox({
      selectedProvider: "PayPal",
      selectedCurrency: "USD",
      fxRates: [
        {
          currency: "USD",
          rateToVnd: 25000,
          source: "VietcombankXml",
          isStale: false,
        },
      ],
    })

    const fxBox = rendered.querySelector('[data-testid="paypal-fx-estimate"]')
    expect(fxBox).toBeTruthy()
    expect(fxBox.textContent).toContain("Estimated: $8.00")
    expect(fxBox.textContent).toContain("VietcombankXml")
    expect(fxBox.textContent).toContain(en.billing.gatewaySelector.fxLockedNotice)
    expect(rendered.querySelector('[data-testid="paypal-stale-fx-banner"]')).toBeNull()

    const agree = rendered.querySelector("#agree-checkbox")
    act(() => {
      agree.click()
    })
    const submitBtn = rendered.querySelector('button[type="button"]')
    expect(submitBtn.disabled).toBe(false)
  })

  it("displays stale-FX warning banner and disables submit when PayPal FX > 72h stale, while PayOS stays active", () => {
    const staleRates = [
      {
        currency: "USD",
        rateToVnd: 25000,
        source: "VietcombankXml",
        isStale: true,
      },
    ]

    const paypalRendered = renderBox({
      selectedProvider: "PayPal",
      selectedCurrency: "USD",
      fxRates: staleRates,
    })

    const agree = paypalRendered.querySelector("#agree-checkbox")
    act(() => {
      agree.click()
    })

    const banner = paypalRendered.querySelector('[data-testid="paypal-stale-fx-banner"]')
    expect(banner).toBeTruthy()
    expect(banner.textContent).toContain(en.billing.gatewaySelector.fxStaleNotice)
    const submitBtn = paypalRendered.querySelector('button[type="button"]')
    expect(submitBtn.disabled).toBe(true)

    // Switching to PayOS restores submit
    renderBox({
      selectedProvider: "PayOS",
      selectedCurrency: "VND",
      fxRates: staleRates,
    })
    expect(paypalRendered.querySelector('[data-testid="paypal-stale-fx-banner"]')).toBeNull()
    expect(paypalRendered.querySelector('button[type="button"]').disabled).toBe(false)
  })

  it("keeps submit enabled when wallet covers 100% even if PayPal FX is stale", () => {
    const rendered = renderBox({
      useWallet: true,
      wallet: { paidBalanceVnd: 200000, promoBalanceVnd: 0 },
      selectedProvider: "PayPal",
      selectedCurrency: "USD",
      fxRates: [{ currency: "USD", rateToVnd: 25000, isStale: true }],
    })

    act(() => {
      rendered.querySelector("#agree-checkbox").click()
    })
    expect(rendered.querySelector('[data-testid="paypal-stale-fx-banner"]')).toBeNull()
    expect(rendered.querySelector('button[type="button"]').disabled).toBe(false)
  })

  it("renders terms copy in vi, en, ja, and zh without fallback English leaks", () => {
    const locales = [
      { lang: "vi", dict: viLocale, expected: "Tôi đồng ý với" },
      { lang: "en", dict: en, expected: "I agree to the" },
      { lang: "ja", dict: ja, expected: "に同意します" },
      { lang: "zh", dict: zh, expected: "我同意" },
    ]
    for (const { lang, dict, expected } of locales) {
      const rendered = renderBox({ t: dict, language: lang })
      expect(rendered.textContent).toContain(expected)
    }
  })
})
