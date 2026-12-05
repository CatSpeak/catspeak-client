// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  search: "?orderCode=12345",
  navigate: vi.fn(),
  result: { data: null, isLoading: true, isError: false },
  history: { data: [], isLoading: false },
  historyOptions: undefined,
  resultOptions: undefined,
  cancelPayment: vi.fn(),
}))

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
  useGetPaymentHistoryQuery: (_arg, options) => {
    mocks.historyOptions = options
    return mocks.history
  },
  useGetPaymentResultQuery: (orderCode, options) => {
    mocks.resultOptions = { orderCode, options }
    return mocks.result
  },
  useCancelPaymentMutation: () => [mocks.cancelPayment, { isLoading: false }],
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      billing: {
        result: {
          processing: "PROCESSING",
          successTitle: "SUCCESS_TITLE",
          successSubtitle: "SUCCESS_SUB",
          pendingTitle: "PENDING_TITLE",
          pendingSubtitle: "PENDING_SUB",
          cancelledTitle: "CANCELLED_TITLE",
          cancelledSubtitle: "CANCELLED_SUB",
          failedTitle: "FAILED_TITLE",
          failedSubtitle: "FAILED_SUB",
          missingOrderCode: "MISSING_ORDER_CODE",
          returnToBilling: "RETURN_TO_BILLING",
          cancelling: "CANCELLING",
        },
        history: { columns: { orderCode: "ORDER_CODE" } },
      },
    },
  }),
}))

import PaymentResultPage from "./PaymentResultPage"

const render = () => renderToStaticMarkup(<PaymentResultPage />)

describe("PaymentResultPage state machine", () => {
  beforeEach(() => {
    mocks.search = "?orderCode=12345"
    mocks.result = { data: null, isLoading: true, isError: false }
    mocks.history = { data: [], isLoading: false }
    mocks.historyOptions = undefined
    mocks.resultOptions = undefined
    mocks.cancelPayment.mockReset()
  })

  it("skips the payment-history query unless cancelling with an order code", () => {
    render()
    expect(mocks.historyOptions).toEqual({ skip: true })
  })

  it("loads payment history only when cancelling with an order code", () => {
    mocks.search = "?orderCode=12345&cancel=true"
    render()
    expect(mocks.historyOptions).toEqual({ skip: false })
  })

  it("skips the result query when the payment was cancelled", () => {
    mocks.search = "?orderCode=12345&cancel=true"
    render()
    expect(mocks.resultOptions).toEqual({
      orderCode: 12345,
      options: { skip: true },
    })
  })

  it("renders the loading state while the result query is in flight", () => {
    const html = render()
    expect(html).toContain("PROCESSING")
    expect(html).not.toContain("SUCCESS_TITLE")
    expect(html).not.toContain("PENDING_TITLE")
  })

  it("renders success only when the server reports Paid", () => {
    mocks.result = {
      data: { orderCode: 12345, status: "Paid" },
      isLoading: false,
      isError: false,
    }
    const html = render()
    expect(html).toContain("SUCCESS_TITLE")
    expect(html).toContain("SUCCESS_SUB")
    expect(html).toContain("#12345")
    expect(html).not.toContain("PROCESSING")
  })

  it("renders the pending state for Pending, never success", () => {
    mocks.result = {
      data: { orderCode: 12345, status: "Pending" },
      isLoading: false,
      isError: false,
    }
    const html = render()
    expect(html).toContain("PENDING_TITLE")
    expect(html).toContain("PENDING_SUB")
    expect(html).not.toContain("SUCCESS_TITLE")
  })

  it("renders the cancelled state for cancel=true, never success", () => {
    mocks.search = "?orderCode=12345&cancel=true"
    const html = render()
    expect(html).toContain("CANCELLED_TITLE")
    expect(html).toContain("CANCELLED_SUB")
    expect(html).not.toContain("SUCCESS_TITLE")
  })

  it("renders failed_or_invalid when orderCode is missing", () => {
    mocks.search = ""
    const html = render()
    expect(html).toContain("FAILED_TITLE")
    expect(html).toContain("MISSING_ORDER_CODE")
    expect(html).not.toContain("SUCCESS_TITLE")
  })

  it("renders failed_or_invalid on a 404 result error", () => {
    mocks.result = { data: null, isLoading: false, isError: true }
    const html = render()
    expect(html).toContain("FAILED_TITLE")
    expect(html).toContain("FAILED_SUB")
    expect(html).not.toContain("SUCCESS_TITLE")
  })

  it("renders a distinct failed state for Failed status, not the generic invalid copy", () => {
    mocks.result = {
      data: { orderCode: 12345, status: "Failed" },
      isLoading: false,
      isError: false,
    }
    const html = render()
    expect(html).toContain("Thanh toán thất bại")
    expect(html).not.toContain("FAILED_TITLE")
    expect(html).not.toContain("SUCCESS_TITLE")
  })

  it("renders a distinct refunded state for Refunded status", () => {
    mocks.result = {
      data: { orderCode: 12345, status: "Refunded" },
      isLoading: false,
      isError: false,
    }
    const html = render()
    expect(html).toContain("Thanh toán đã được hoàn tiền")
    expect(html).toContain("#12345")
    expect(html).not.toContain("FAILED_TITLE")
    expect(html).not.toContain("SUCCESS_TITLE")
  })

  it("renders failed_or_invalid for an unrecognized status", () => {
    mocks.result = {
      data: { orderCode: 12345, status: "SomethingElse" },
      isLoading: false,
      isError: false,
    }
    const html = render()
    expect(html).toContain("FAILED_TITLE")
    expect(html).not.toContain("SUCCESS_TITLE")
  })
})
