// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import en from "@/features/billing/i18n/en"
import ja from "@/features/billing/i18n/ja"
import zh from "@/features/billing/i18n/zh"
import PaymentMethodSelector from "./PaymentMethodSelector"

const render = (props = {}) =>
  renderToStaticMarkup(
    <PaymentMethodSelector
      t={en}
      selectedMethod="payos"
      onMethodChange={() => {}}
      {...props}
    />,
  )

const parse = (html) => {
  const container = document.createElement("div")
  container.innerHTML = html
  return container
}

const buttons = (container) => [
  ...container.querySelectorAll('[role="radio"]'),
]

const providerButton = (container, label) =>
  buttons(container).find((button) => button.textContent.includes(label))

describe("Ticket #25: PaymentMethodSelector multi-gateway UI", () => {
  it("enables PayOS, MoMo and PayPal while keeping Stripe as coming soon", () => {
    const container = parse(render())
    const group = container.querySelector('[role="radiogroup"]')

    expect(group).toBeTruthy()
    expect(group.getAttribute("aria-label")).toBe(
      en.billing.gatewaySelector.ariaLabel,
    )

    for (const label of ["PayOS", "MoMo", "PayPal"]) {
      const button = providerButton(container, label)
      expect(button, label).toBeTruthy()
      expect(button.disabled, label).toBe(false)
      expect(button.className).toContain("min-h-[44px]")
    }

    const stripe = providerButton(container, "Stripe")
    expect(stripe.disabled).toBe(true)
    expect(stripe.textContent).toContain(en.billing.gatewaySelector.comingSoon)
  })

  it("marks exactly one provider as checked and only disables Stripe", () => {
    const container = parse(render({ selectedMethod: "payos" }))
    const checked = buttons(container).filter(
      (button) => button.getAttribute("aria-checked") === "true",
    )

    expect(checked).toHaveLength(1)
    expect(checked[0].textContent).toContain("PayOS")
    expect(buttons(container).filter((button) => button.disabled)).toHaveLength(1)
  })

  it("shows the USD/JPY toggle, estimate and FX snapshot when PayPal is selected", () => {
    const html = render({
      selectedMethod: "paypal",
      selectedCurrency: "USD",
      amountVnd: 500000,
      language: "en",
      fxRates: [
        {
          currency: "USD",
          rateToVnd: 25000,
          source: "SBV",
          fetchedAtUtc: "2026-12-14T00:00:00Z",
          isStale: false,
        },
      ],
    })
    const container = parse(html)

    const usd = [...container.querySelectorAll("button")].find((button) =>
      button.textContent.trim() === "USD" && button.hasAttribute("aria-pressed"),
    )
    const jpy = [...container.querySelectorAll("button")].find((button) =>
      button.textContent.trim() === "JPY" && button.hasAttribute("aria-pressed"),
    )
    expect(usd.getAttribute("aria-pressed")).toBe("true")
    expect(jpy.getAttribute("aria-pressed")).toBe("false")
    expect(usd.className).toContain("min-h-[44px]")

    expect(html).toContain("Estimated: $20.00")
    expect(html).toContain(
      en.billing.gatewaySelector.paypalUsdDecimals,
    )
    expect(html).toContain(
      en.billing.gatewaySelector.fxSnapshotLabel
        .replace("{{source}}", "SBV")
        .replace("{{currency}}", "USD")
        .replace("{{rate}}", (25000).toLocaleString("en")),
    )
    expect(html).not.toContain(en.billing.gatewaySelector.fxStaleNotice)
  })

  it("defaults PayPal to JPY for ja and to USD for zh", () => {
    const rates = [
      { currency: "USD", rateToVnd: 25000, source: "SBV", isStale: false },
      { currency: "JPY", rateToVnd: 165, source: "SBV", isStale: false },
    ]

    const jaHtml = render({
      t: ja,
      language: "ja",
      selectedMethod: "paypal",
      amountVnd: 500000,
      fxRates: rates,
    })
    expect(jaHtml).toContain("¥3,030")
    expect(jaHtml).toContain(
      ja.billing.gatewaySelector.fxSnapshotLabel
        .replace("{{source}}", "SBV")
        .replace("{{currency}}", "JPY")
        .replace("{{rate}}", (165).toLocaleString("ja")),
    )

    const zhContainer = parse(
      render({
        t: zh,
        language: "zh",
        selectedMethod: "paypal",
        amountVnd: 500000,
        fxRates: rates,
      }),
    )
    const usd = [...zhContainer.querySelectorAll("button")].find(
      (button) =>
        button.textContent.trim() === "USD" && button.hasAttribute("aria-pressed"),
    )
    expect(usd.getAttribute("aria-pressed")).toBe("true")
  })

  it("explains the zh V1 USD checkout while CNY waits for Stripe/OnePAY", () => {
    const html = render({ t: zh, language: "zh" })
    expect(html).toContain(zh.billing.gatewaySelector.zhV1UsdNote)
  })

  it("disables PayPal and explains the stale FX snapshot", () => {
    const html = render({
      selectedMethod: "payos",
      amountVnd: 500000,
      fxRates: [
        {
          currency: "USD",
          rateToVnd: 25000,
          source: "SBV",
          fetchedAtUtc: "2026-12-01T00:00:00Z",
          isStale: true,
        },
        {
          currency: "JPY",
          rateToVnd: 165,
          source: "SBV",
          fetchedAtUtc: "2026-12-01T00:00:00Z",
          isStale: true,
        },
      ],
    })
    const container = parse(html)

    expect(providerButton(container, "PayPal").disabled).toBe(true)
    expect(html).toContain(en.billing.gatewaySelector.fxStaleNotice)
  })

  it("locks only the stale presentment currency and keeps USD usable", () => {
    const html = render({
      selectedMethod: "paypal",
      selectedCurrency: "USD",
      amountVnd: 500000,
      language: "en",
      fxRates: [
        {
          currency: "USD",
          rateToVnd: 25000,
          source: "SBV",
          fetchedAtUtc: "2026-12-14T00:00:00Z",
          isStale: false,
        },
        {
          currency: "JPY",
          rateToVnd: 165,
          source: "SBV",
          fetchedAtUtc: "2026-12-01T00:00:00Z",
          isStale: true,
        },
      ],
    })
    const container = parse(html)
    const currencyButton = (code) =>
      [...container.querySelectorAll("button[aria-pressed]")].find(
        (button) => button.textContent.trim() === code,
      )

    // PayPal stays selectable because USD is still fresh...
    expect(providerButton(container, "PayPal").disabled).toBe(false)
    // ...while the stale JPY option cannot be picked.
    expect(currencyButton("JPY").disabled).toBe(true)
    expect(currencyButton("USD").disabled).toBe(false)
    expect(providerButton(container, "PayOS").disabled).toBe(false)
    expect(providerButton(container, "MoMo").disabled).toBe(false)
    expect(html).not.toContain(en.billing.gatewaySelector.fxStaleNotice)
  })

  it("fires onMethodChange with the provider id for clickable rows", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    const onMethodChange = vi.fn()
    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)

    act(() => {
      root.render(
        <PaymentMethodSelector
          t={en}
          selectedMethod="payos"
          onMethodChange={onMethodChange}
          allowedProviders={["PayOS", "MoMo"]}
        />,
      )
    })

    act(() => {
      providerButton(container, "MoMo").click()
    })

    expect(onMethodChange).toHaveBeenCalledWith("momo")
    expect(providerButton(container, "PayPal")).toBeUndefined()

    act(() => root.unmount())
    container.remove()
  })
})
