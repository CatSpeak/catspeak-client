// @vitest-environment happy-dom
import React, { act } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  search: "?orderCode=12345",
  navigate: vi.fn(),
  result: { data: null, isLoading: true, isError: false },
  billingOrder: { data: undefined, isLoading: false, isError: false, refetch: vi.fn() },
  resultOptions: undefined,
  billingOrderOptions: undefined,
}))

const langState = vi.hoisted(() => ({ language: "en" }))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useLocation: () => ({ search: mocks.search }),
  useNavigate: () => mocks.navigate,
}))

vi.mock("react-redux", () => ({
  useDispatch: () => () => {},
}))

vi.mock("@/store/api/plansApi", () => ({
  plansApi: { util: { invalidateTags: vi.fn() } },
}))

vi.mock("@/store/api/paymentsApi", () => ({
  useGetPaymentResultQuery: (orderCode, options) => {
    mocks.resultOptions = { orderCode, options }
    return mocks.result
  },
  useGetBillingOrderQuery: (orderCode, options) => {
    mocks.billingOrderOptions = { orderCode, options }
    return mocks.billingOrder
  },
}))

vi.mock("@/shared/context/LanguageContext", async () => {
  const en = (await import("@/features/billing/i18n/en")).default
  const vi = (await import("@/features/billing/i18n/vi")).default
  return {
    // Minor R2: assert against the real locale modules so a missing
    // `billing.result` key can never be hidden behind an inline stub.
    useLanguage: () => ({
      t: langState.language === "vi" ? vi : en,
      language: langState.language,
    }),
  }
})

import PaymentResultPage from "./PaymentResultPage"
import en from "@/features/billing/i18n/en"
import viLocale from "@/features/billing/i18n/vi"

const render = () => renderToStaticMarkup(<PaymentResultPage />)

const enResult = en.billing.result
const viResult = viLocale.billing.result

describe("PaymentResultPage state machine", () => {
  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    langState.language = "en"
    mocks.search = "?orderCode=12345"
    mocks.result = { data: null, isLoading: true, isError: false }
    mocks.billingOrder = {
      data: undefined,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }
    mocks.resultOptions = undefined
    mocks.billingOrderOptions = undefined
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("skips the v2 billing order query on legacy routes and cancelled v2 redirects", () => {
    render()
    expect(mocks.billingOrderOptions).toEqual({
      orderCode: "12345",
      options: { skip: true },
    })

    mocks.search = "?source=v2&orderCode=CS20261214001&cancel=true"
    render()
    expect(mocks.billingOrderOptions).toEqual({
      orderCode: "CS20261214001",
      options: { skip: true },
    })
  })

  it("polls useGetBillingOrderQuery every 5s while a v2 order is Pending and stops on unmount", () => {
    vi.useFakeTimers()
    const refetch = vi.fn()
    mocks.search = "?source=v2&orderCode=CS20261214001"
    mocks.billingOrder = {
      data: { orderCode: "CS20261214001", status: "Pending" },
      isLoading: false,
      isError: false,
      refetch,
    }

    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)
    act(() => {
      root.render(<PaymentResultPage />)
    })

    expect(mocks.billingOrderOptions).toEqual({
      orderCode: "CS20261214001",
      options: { skip: false },
    })

    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(refetch).toHaveBeenCalledTimes(1)

    act(() => {
      root.unmount()
    })
    container.remove()

    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it("skips the result query when the payment was cancelled", () => {
    mocks.search = "?orderCode=12345&cancel=true"
    render()
    expect(mocks.resultOptions).toEqual({
      orderCode: 12345,
      options: { skip: true },
    })
  })

  it("queries v1/billing/orders for ?source=v2 and renders the Paid state", () => {
    mocks.search = "?source=v2&orderCode=424242"
    mocks.billingOrder = {
      data: { orderCode: 424242, status: "Paid" },
      isLoading: false,
      isError: false,
    }

    const html = render()

    expect(mocks.billingOrderOptions).toEqual({
      orderCode: "424242",
      options: { skip: false },
    })
    expect(mocks.resultOptions).toEqual({
      orderCode: 424242,
      options: { skip: true },
    })
    expect(html).toContain(enResult.successTitle)
    expect(html).toContain("#424242")
  })

  it("maps Pending and Expired v2 billing-order statuses without success", () => {
    mocks.search = "?source=v2&orderCode=424242"
    mocks.billingOrder = {
      data: { orderCode: 424242, status: "Pending" },
      isLoading: false,
      isError: false,
    }
    let html = render()
    expect(html).toContain(enResult.pendingTitle)
    expect(html).not.toContain(enResult.successTitle)

    mocks.billingOrder = {
      data: { orderCode: 424242, status: "Expired" },
      isLoading: false,
      isError: false,
    }
    html = render()
    // `billing.result.failedStatusTitle` is not localized yet, so the component
    // intentionally falls back to the Vietnamese copy.
    expect(html).toContain("Thanh toán thất bại")
    expect(html).not.toContain(enResult.pendingTitle)
    expect(html).not.toContain(enResult.successTitle)
  })

  it("treats a failed v1/billing/orders lookup as invalid, never success", () => {
    mocks.search = "?source=v2&orderCode=424242"
    mocks.billingOrder = { data: undefined, isLoading: false, isError: true }

    const html = render()

    expect(html).toContain(enResult.failedTitle)
    expect(html).not.toContain(enResult.successTitle)
  })

  it("renders the loading state while the result query is in flight", () => {
    const html = render()
    expect(html).toContain(enResult.processing)
    expect(html).not.toContain(enResult.successTitle)
    expect(html).not.toContain(enResult.pendingTitle)
  })

  it("renders success only when the server reports Paid", () => {
    mocks.result = {
      data: { orderCode: 12345, status: "Paid" },
      isLoading: false,
      isError: false,
    }
    const html = render()
    expect(html).toContain(enResult.successTitle)
    expect(html).toContain(enResult.successSubtitle)
    expect(html).toContain("#12345")
    expect(html).not.toContain(enResult.processing)
  })

  it("renders the pending state for Pending, never success", () => {
    mocks.result = {
      data: { orderCode: 12345, status: "Pending" },
      isLoading: false,
      isError: false,
    }
    const html = render()
    expect(html).toContain(enResult.pendingTitle)
    expect(html).toContain(enResult.pendingSubtitle)
    expect(html).not.toContain(enResult.successTitle)
  })

  it("renders the cancelled state for cancel=true, never success", () => {
    mocks.search = "?orderCode=12345&cancel=true"
    const html = render()
    expect(html).toContain(enResult.cancelledTitle)
    expect(html).toContain(enResult.cancelledSubtitle)
    expect(html).not.toContain(enResult.successTitle)
  })

  it("renders failed_or_invalid when orderCode is missing", () => {
    mocks.search = ""
    const html = render()
    expect(html).toContain(enResult.failedTitle)
    expect(html).toContain(enResult.missingOrderCode)
    expect(html).not.toContain(enResult.successTitle)
  })

  it("renders failed_or_invalid on a 404 result error", () => {
    mocks.result = { data: null, isLoading: false, isError: true }
    const html = render()
    expect(html).toContain(enResult.failedTitle)
    expect(html).toContain(enResult.failedSubtitle)
    expect(html).not.toContain(enResult.successTitle)
  })

  it("renders a distinct failed state for Failed status, not the generic invalid copy", () => {
    mocks.result = {
      data: { orderCode: 12345, status: "Failed" },
      isLoading: false,
      isError: false,
    }
    const html = render()
    expect(html).toContain("Thanh toán thất bại")
    expect(html).not.toContain(enResult.failedTitle)
    expect(html).not.toContain(enResult.successTitle)
  })

  it("renders a distinct refunded state for Refunded status", () => {
    mocks.result = {
      data: { orderCode: 12345, status: "Refunded" },
      isLoading: false,
      isError: false,
    }
    const html = render()
    expect(html).toContain(enResult.refundedTitle)
    expect(html).toContain(enResult.refundedSubtitle)
    expect(html).toContain("#12345")
    expect(html).not.toContain(enResult.failedTitle)
    expect(html).not.toContain(enResult.successTitle)
  })

  it("renders failed_or_invalid for an unrecognized status", () => {
    mocks.result = {
      data: { orderCode: 12345, status: "SomethingElse" },
      isLoading: false,
      isError: false,
    }
    const html = render()
    expect(html).toContain(enResult.failedTitle)
    expect(html).not.toContain(enResult.successTitle)
  })
})

describe("PaymentResultPage Ticket #25 billing orders", () => {
  beforeEach(() => {
    langState.language = "en"
    mocks.resultOptions = undefined
    mocks.billingOrderOptions = undefined
    mocks.result = { data: null, isLoading: true, isError: false }
  })

  it("resolves an alphanumeric CS order code for ?source=v2", () => {
    mocks.search = "?source=v2&orderCode=CS20261214ABC"
    mocks.billingOrder = {
      data: { orderCode: "CS20261214ABC", status: "Paid" },
      isLoading: false,
      isError: false,
    }

    const html = render()

    expect(mocks.billingOrderOptions).toEqual({
      orderCode: "CS20261214ABC",
      options: { skip: false },
    })
    expect(mocks.resultOptions).toEqual({
      orderCode: null,
      options: { skip: true },
    })
    expect(html).toContain(enResult.successTitle)
    expect(html).toContain("#CS20261214ABC")
    expect(html).not.toContain(enResult.failedTitle)
  })

  it("shows a USD presentment snapshot with FX provenance", () => {
    mocks.search = "?source=v2&orderCode=CS20261214ABC"
    mocks.billingOrder = {
      data: {
        orderCode: "CS20261214ABC",
        status: "Paid",
        presentmentCurrency: "USD",
        presentmentAmountMinor: 1234,
        totalDueVnd: 1000000,
        fxSource: "VietcombankXml",
      },
      isLoading: false,
      isError: false,
    }

    const html = render()

    expect(html).toContain('data-testid="billing-presentment-summary"')
    expect(enResult.presentmentCharged).toBe("Charged: {{amount}}")
    expect(html).toContain("Charged: $12.34")
    expect(html).toContain("≈ 1,000,000₫ (VND)")
    expect(html).toContain("FX: VietcombankXml")
    expect(html).toContain(enResult.successTitle)
  })

  it("shows a JPY presentment snapshot with zero decimals", () => {
    mocks.search = "?source=v2&orderCode=CS20261214ABC"
    mocks.billingOrder = {
      data: {
        orderCode: "CS20261214ABC",
        status: "Paid",
        presentmentCurrency: "JPY",
        presentmentAmountMinor: 9200,
        totalDueVnd: 1518000,
        fxSource: "VietcombankXml",
      },
      isLoading: false,
      isError: false,
    }

    const html = render()

    expect(html).toContain("Charged: ¥9,200")
    expect(html).toContain("≈ 1,518,000₫ (VND)")
    expect(html).not.toContain("$9,200")
  })

  it("uses the vi locale keys and vi-VN number formatting for the snapshot", () => {
    langState.language = "vi"
    mocks.search = "?source=v2&orderCode=CS20261214ABC"
    mocks.billingOrder = {
      data: {
        orderCode: "CS20261214ABC",
        status: "Paid",
        presentmentCurrency: "USD",
        presentmentAmountMinor: 1234,
        totalDueVnd: 1000000,
        fxSource: "VietcombankXml",
      },
      isLoading: false,
      isError: false,
    }

    const html = render()

    expect(viResult.presentmentCharged).toBe("Đã thanh toán: {{amount}}")
    expect(viResult.presentmentVndEquivalent).toBe("≈ {{amount}} (VND)")
    expect(viResult.fxSource).toBe("Tỷ giá: {{source}}")
    expect(html).toContain("Đã thanh toán: $12,34")
    expect(html).toContain("≈ 1.000.000₫ (VND)")
    expect(html).toContain("Tỷ giá: VietcombankXml")
    expect(html).toContain(viResult.successTitle)
    expect(html).not.toContain("Charged: $12.34")
  })
})
