// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  search: "?orderCode=12345",
  navigate: vi.fn(),
  isAuthenticated: true,
  result: { data: null, isLoading: true, isError: false },
  history: { data: [], isLoading: false },
  desktopRelease: { data: null, isLoading: false },
  desktopReleaseOptions: undefined,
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
  useSelector: (selector) =>
    selector({
      auth: {
        isAuthenticated: mocks.isAuthenticated,
        token: mocks.isAuthenticated ? "token-1" : null,
      },
    }),
}))

vi.mock("@/store/api/plansApi", () => ({
  plansApi: { util: { invalidateTags: vi.fn() } },
}))

vi.mock("@/store/api/authApi", () => ({
  useGetDesktopLatestReleaseQuery: (_arg, options) => {
    mocks.desktopReleaseOptions = options
    return mocks.desktopRelease
  },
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
          reopenDesktop: "REOPEN_DESKTOP",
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
    vi.unstubAllEnvs()
    mocks.search = "?orderCode=12345"
    mocks.isAuthenticated = true
    mocks.result = { data: null, isLoading: true, isError: false }
    mocks.history = { data: [], isLoading: false }
    mocks.desktopRelease = { data: null, isLoading: false }
    mocks.desktopReleaseOptions = undefined
    mocks.historyOptions = undefined
    mocks.resultOptions = undefined
    mocks.cancelPayment.mockReset()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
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

  it("keeps mobile ?client=app redirect untouched and skips desktop release lookup", async () => {
    const originalLocation = window.location
    const hrefSetter = vi.fn()
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...originalLocation,
        get href() {
          return originalLocation.href
        },
        set href(v) {
          hrefSetter(v)
        },
      },
    })

    mocks.search = "?client=app&orderCode=12345"
    mocks.result = {
      data: { orderCode: 12345, status: "Paid" },
      isLoading: false,
      isError: false,
    }

    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)
    try {
      await act(async () => {
        root.render(<PaymentResultPage />)
      })
      expect(mocks.desktopReleaseOptions).toEqual({ skip: true })
      expect(hrefSetter).toHaveBeenCalledWith(
        "catspeak://payment-result?status=paid&orderCode=12345",
      )
      expect(container.textContent).not.toContain("REOPEN_DESKTOP")
    } finally {
      await act(async () => root.unmount())
      container.remove()
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      })
    }
  })

  it("redirects ?client=desktop to resolved protocolScheme with returnTo and shows manual reopen button", async () => {
    const originalLocation = window.location
    const hrefSetter = vi.fn()
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...originalLocation,
        get href() {
          return originalLocation.href
        },
        set href(v) {
          hrefSetter(v)
        },
      },
    })

    mocks.search =
      "?client=desktop&orderCode=12345&returnTo=%2Fworkspace%2Flearning%2Fclass%2F42"
    mocks.desktopRelease = {
      data: { protocolScheme: "catspeak-staging" },
      isLoading: false,
    }
    mocks.result = {
      data: { orderCode: 12345, status: "Paid" },
      isLoading: false,
      isError: false,
    }

    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)
    try {
      await act(async () => {
        root.render(<PaymentResultPage />)
      })
      expect(mocks.desktopReleaseOptions).toEqual({ skip: false })
      expect(hrefSetter).toHaveBeenCalledWith(
        "catspeak-staging://payment-result?status=paid&orderCode=12345&returnTo=%2Fworkspace%2Flearning%2Fclass%2F42",
      )
      expect(container.textContent).toContain("REOPEN_DESKTOP")
    } finally {
      await act(async () => root.unmount())
      container.remove()
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      })
    }
  })

  it("fails closed on ?client=desktop when protocolScheme cannot be resolved", async () => {
    vi.stubEnv("VITE_DESKTOP_PROTOCOL", "")
    const originalLocation = window.location
    const hrefSetter = vi.fn()
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...originalLocation,
        get href() {
          return originalLocation.href
        },
        set href(v) {
          hrefSetter(v)
        },
      },
    })

    mocks.search = "?client=desktop&orderCode=12345"
    mocks.desktopRelease = { data: null, isLoading: false }
    mocks.result = {
      data: { orderCode: 12345, status: "Paid" },
      isLoading: false,
      isError: false,
    }

    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)
    try {
      await act(async () => {
        root.render(<PaymentResultPage />)
      })
      expect(hrefSetter).not.toHaveBeenCalled()
      expect(container.textContent).not.toContain("REOPEN_DESKTOP")
    } finally {
      await act(async () => root.unmount())
      container.remove()
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      })
    }
  })

  it("handles unauthenticated ?client=desktop cancel=true without calling auth endpoints and fires cancelled deep link", async () => {
    const originalLocation = window.location
    const hrefSetter = vi.fn()
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...originalLocation,
        get href() {
          return originalLocation.href
        },
        set href(v) {
          hrefSetter(v)
        },
      },
    })

    mocks.isAuthenticated = false
    mocks.search = "?client=desktop&orderCode=123456&cancel=true"
    mocks.desktopRelease = {
      data: { protocolScheme: "catspeak-staging" },
      isLoading: false,
    }

    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)
    try {
      await act(async () => {
        root.render(<PaymentResultPage />)
      })
      expect(mocks.historyOptions).toEqual({ skip: true })
      expect(mocks.resultOptions).toEqual({
        orderCode: 123456,
        options: { skip: true },
      })
      expect(container.textContent).toContain("CANCELLED_TITLE")
      expect(container.textContent).toContain("REOPEN_DESKTOP")
      expect(hrefSetter).toHaveBeenCalledWith(
        "catspeak-staging://payment-result?status=cancelled&orderCode=123456",
      )
    } finally {
      await act(async () => root.unmount())
      container.remove()
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      })
    }
  })

  it("hands unauthenticated ?client=desktop return back as pending (never trusting URL as paid) so Desktop verifies server-side", async () => {
    const originalLocation = window.location
    const hrefSetter = vi.fn()
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...originalLocation,
        get href() {
          return originalLocation.href
        },
        set href(v) {
          hrefSetter(v)
        },
      },
    })

    mocks.isAuthenticated = false
    mocks.search =
      "?client=desktop&orderCode=123456&status=PAID&returnTo=%2Fworkspace%2Flearning%2Fclass%2F42"
    mocks.desktopRelease = {
      data: { protocolScheme: "catspeak-staging" },
      isLoading: false,
    }

    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)
    try {
      await act(async () => {
        root.render(<PaymentResultPage />)
      })
      expect(mocks.resultOptions).toEqual({
        orderCode: 123456,
        options: { skip: true },
      })
      expect(container.textContent).toContain("PENDING_TITLE")
      expect(container.textContent).not.toContain("SUCCESS_TITLE")
      expect(container.textContent).toContain("REOPEN_DESKTOP")
      expect(hrefSetter).toHaveBeenCalledWith(
        "catspeak-staging://payment-result?status=pending&orderCode=123456&returnTo=%2Fworkspace%2Flearning%2Fclass%2F42",
      )
    } finally {
      await act(async () => root.unmount())
      container.remove()
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      })
    }
  })
})
