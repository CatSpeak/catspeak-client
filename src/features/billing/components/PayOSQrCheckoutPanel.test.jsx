// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import PayOSQrCheckoutPanel from "./PayOSQrCheckoutPanel"
import {
  buildTransferMemo,
  formatCountdown,
} from "../utils/payosCheckout"

const apiMocks = vi.hoisted(() => ({
  useGetBillingOrderQuery: vi.fn(),
}))

vi.mock("@/store/api/paymentsApi", () => ({
  useGetBillingOrderQuery: (...args) =>
    apiMocks.useGetBillingOrderQuery(...args),
}))

vi.mock("@/shared/context/LanguageContext", async () => {
  const en = (await import("@/features/billing/i18n/en")).default
  return { useLanguage: () => ({ t: en, language: "en" }) }
})

const RAW_TLV =
  "00020101021238570010A000000727012700069704160113302180375802VN5913CATSPEAK TEST6007HANOI6304ABCD"

const baseOrder = {
  orderCode: "123456789",
  productType: "ClassEnrollment",
  status: "Pending",
  fulfillmentStatus: "Pending",
  qrPayload: RAW_TLV,
  checkoutUrl: "https://pay.payos.vn/web/abc123",
  expiresAtUtc: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
  totalDueVnd: 500000,
  promoWalletVnd: 0,
  paidWalletVnd: 0,
  gatewayDueVnd: 500000,
  isWalletOnly: false,
}

let container
let root

const render = (props = {}) => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(<PayOSQrCheckoutPanel order={baseOrder} {...props} />)
  })
  return container
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  apiMocks.useGetBillingOrderQuery.mockReturnValue({
    data: null,
    isError: false,
  })
})

afterEach(() => {
  if (root) {
    act(() => root.unmount())
  }
  container?.remove()
  document.body.innerHTML = ""
  vi.useRealTimers()
  vi.clearAllMocks()
})

describe("Ticket 23D: PayOSQrCheckoutPanel", () => {
  it("renders the PayOS payload only as an SVG QR code, never as visible text", () => {
    const rendered = render()

    const svg = rendered.querySelector('[data-testid="payos-qr-svg"]')
    expect(svg).toBeTruthy()
    expect(svg.tagName.toLowerCase()).toBe("svg")
    expect(rendered.querySelector("img")).toBeNull()
    expect(rendered.textContent).not.toContain("0002010102")
    expect(rendered.textContent).not.toContain(RAW_TLV)
    expect(rendered.textContent.toLowerCase()).not.toContain("vietqr")
  })

  it("shows a live countdown derived from expiresAtUtc and reaches 00:00", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"))
    const order = {
      ...baseOrder,
      expiresAtUtc: "2026-01-01T00:15:00.000Z",
    }

    const rendered = render({ order })
    const countdown = rendered.querySelector('[data-testid="payos-countdown"]')
    expect(countdown.textContent).toBe("15:00")

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(countdown.textContent).toBe("14:59")

    act(() => {
      vi.advanceTimersByTime(15 * 60 * 1000)
    })
    expect(countdown.textContent).toBe("00:00")
    expect(rendered.textContent).toContain("expired")
  })

  it("renders an uppercase ASCII memo of at most 25 characters with a copy button", () => {
    const rendered = render({
      order: { ...baseOrder, orderCode: "abc-123/xyz-9876543210" },
    })
    const memo = rendered.querySelector('[data-testid="payos-memo"]')
    expect(memo.textContent.startsWith("CATSPEAK ")).toBe(true)
    expect(memo.textContent).toMatch(/^[A-Z0-9 ]+$/)
    expect(memo.textContent.length).toBeLessThanOrEqual(25)

    const copyButtons = [...rendered.querySelectorAll("button")]
      .filter((button) => (button.getAttribute("aria-label") || "").toLowerCase().includes("copy"))
    expect(copyButtons.length).toBeGreaterThanOrEqual(2)
    for (const button of copyButtons) {
      expect(button.className).toContain("min-h-[44px]")
    }
  })

  it("allowlists the external PayOS checkout URL and blocks hostile schemes", () => {
    const blocked = render({
      order: { ...baseOrder, checkoutUrl: "javascript:alert(1)" },
    })
    expect(blocked.querySelector('a[href^="javascript:"]')).toBeNull()

    act(() => root.unmount())
    blocked.remove()

    const evil = render({
      order: { ...baseOrder, checkoutUrl: "https://evil.com/phish" },
    })
    expect(evil.querySelector('a[href*="evil.com"]')).toBeNull()

    act(() => root.unmount())
    evil.remove()

    const safe = render()
    const link = safe.querySelector('a[href^="https://pay.payos.vn"]')
    expect(link).toBeTruthy()
    expect(link.getAttribute("target")).toBe("_blank")
    expect(link.getAttribute("rel")).toContain("noopener")
  })

  it("wraps the checkout steps in a 3-step mobile accordion", () => {
    const rendered = render()
    const headers = [...rendered.querySelectorAll('button[aria-controls^="payos-step-"]')]

    expect(headers).toHaveLength(3)
    for (const header of headers) {
      expect(header.className).toContain("min-h-[44px]")
    }
    expect(headers[0].getAttribute("aria-expanded")).toBe("true")
    expect(headers[1].getAttribute("aria-expanded")).toBe("false")

    act(() => {
      headers[1].dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(headers[0].getAttribute("aria-expanded")).toBe("false")
    expect(headers[1].getAttribute("aria-expanded")).toBe("true")
  })

  it("polls the order and fires onPaid when PayOS settles it", () => {
    apiMocks.useGetBillingOrderQuery.mockReturnValue({
      data: { status: "Paid", fulfillmentStatus: "Fulfilled" },
      isError: false,
    })
    const onPaid = vi.fn()

    const rendered = render({ onPaid })

    expect(apiMocks.useGetBillingOrderQuery).toHaveBeenCalledWith(
      "123456789",
      expect.objectContaining({ pollingInterval: 5000 }),
    )
    expect(onPaid).toHaveBeenCalledWith(
      expect.objectContaining({ orderCode: "123456789", status: "Paid" }),
    )
    expect(rendered.textContent).toContain("Payment confirmed")
  })

  it("formats short transfer memos deterministically", () => {
    expect(buildTransferMemo("123456789")).toBe("CATSPEAK 123456789")
    expect(buildTransferMemo("abcdefghijklmnopqrstuvwxyz")).toBe(
      "CATSPEAK ABCDEFGHIJKLMNOP",
    )
    expect(buildTransferMemo("")).toBe("")
    expect(formatCountdown(900000)).toBe("15:00")
    expect(formatCountdown(0)).toBe("00:00")
  })
})
