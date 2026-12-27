// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  dispatch: vi.fn(),
  refetch: vi.fn(),
  queryState: { data: null, isFetching: false },
  lastQueryArgs: null,
}))

vi.mock("react-redux", () => ({
  useDispatch: () => harness.dispatch,
}))

vi.mock("@/store/api/paymentsApi", () => ({
  useGetPaymentResultQuery: (orderCode, options) => {
    harness.lastQueryArgs = { orderCode, options }
    return {
      ...harness.queryState,
      refetch: harness.refetch,
    }
  },
}))

vi.mock("@/store/api/baseApi", () => ({
  baseApi: {
    util: { invalidateTags: (tags) => ({ type: "baseApi/invalidate", tags }) },
  },
}))

vi.mock("@/store/api/plansApi", () => ({
  plansApi: {
    util: { invalidateTags: (tags) => ({ type: "plansApi/invalidate", tags }) },
  },
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, title, description, children }) =>
    open ? (
      <div role="dialog" aria-modal="true">
        {title && <h2>{title}</h2>}
        {description && <p>{description}</p>}
        {children}
      </div>
    ) : null,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      common: { closeDialog: "Close" },
      billing: {
        desktopPayment: {
          title: "Complete payment in browser",
          subtitle: "We opened PayOS",
          orderCodeLabel: "Order #{{orderCode}}",
          waitingStatus: "Waiting for payment",
          checkStatusNow: "Check status now",
          reopenPaymentPage: "Reopen payment page",
          completedTitle: "Payment confirmed!",
          cancelledTitle: "Payment cancelled",
          timeoutHint: "Timed out",
          close: "Close",
        },
      },
    },
  }),
}))

import DesktopPaymentWaitingModal from "./DesktopPaymentWaitingModal"
import {
  buildDesktopPaymentDeepLink,
  buildDesktopPaymentReturnUrls,
  extractOrderCode,
  launchPayOsCheckout,
} from "../utils/desktopPayment"

let mounted = null

const renderModal = async (props = {}) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(
      <DesktopPaymentWaitingModal
        open={true}
        checkoutUrl="https://pay.payos.vn/web/abc"
        orderCode={987654}
        onClose={vi.fn()}
        onPaid={vi.fn()}
        onCancelled={vi.fn()}
        {...props}
      />,
    )
  })
  await act(async () => {})
  return { container, root }
}

beforeEach(() => {
  vi.unstubAllEnvs()
  harness.dispatch.mockReset()
  harness.refetch.mockReset()
  harness.queryState = { data: null, isFetching: false }
  harness.lastQueryArgs = null
})

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
  document.body.innerHTML = ""
  delete window.catspeakDesktop
  vi.unstubAllEnvs()
})

describe("desktopPayment helpers", () => {
  it("extracts orderCode and builds desktop returnUrls distinct from mobile client=app", () => {
    expect(extractOrderCode({ data: { orderCode: "555123" } })).toBe(555123)
    expect(extractOrderCode({ paymentOrderCode: 42 })).toBe(42)
    expect(extractOrderCode({ orderCode: "bad" })).toBeNull()

    const urls = buildDesktopPaymentReturnUrls({
      origin: "https://staging.catspeak.com.vn",
      returnTo: "/workspace/learning/class/42",
    })
    expect(urls.returnUrl).toBe(
      "https://staging.catspeak.com.vn/billing/result?client=desktop&returnTo=%2Fworkspace%2Flearning%2Fclass%2F42",
    )
    expect(urls.cancelUrl).toBe(
      "https://staging.catspeak.com.vn/billing/result?client=desktop&returnTo=%2Fworkspace%2Flearning%2Fclass%2F42&cancel=true",
    )
  })

  it("builds payment-result deep link and fails closed when scheme cannot resolve", () => {
    vi.stubEnv("VITE_DESKTOP_PROTOCOL", "")
    expect(
      buildDesktopPaymentDeepLink({
        release: { protocolScheme: "catspeak-staging" },
        status: "paid",
        orderCode: 12345,
        returnTo: "/workspace/learning/class/7",
      }),
    ).toBe(
      "catspeak-staging://payment-result?status=paid&orderCode=12345&returnTo=%2Fworkspace%2Flearning%2Fclass%2F7",
    )

    expect(
      buildDesktopPaymentDeepLink({
        release: null,
        status: "paid",
        orderCode: 12345,
      }),
    ).toBeNull()
  })

  it("opens PayOS externally via shell.openExternal on Desktop without mutating window.location", async () => {
    const openExternal = vi.fn().mockResolvedValue({ ok: true })
    const onDesktopPending = vi.fn()
    const assignSpy = vi.fn()
    const originalLocation = window.location
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, assign: assignSpy },
    })

    try {
      const res = await launchPayOsCheckout({
        checkoutUrl: "https://pay.payos.vn/web/xyz",
        orderCode: 777,
        isAppClient: false,
        onDesktopPending,
        bridge: { isDesktop: true, shell: { openExternal } },
      })

      expect(res.mode).toBe("desktop")
      expect(openExternal).toHaveBeenCalledWith("https://pay.payos.vn/web/xyz")
      expect(assignSpy).not.toHaveBeenCalled()
      expect(onDesktopPending).toHaveBeenCalledWith({
        checkoutUrl: "https://pay.payos.vn/web/xyz",
        orderCode: 777,
      })

      // Mobile ?client=app stays on web redirect path even if bridge mocked
      await launchPayOsCheckout({
        checkoutUrl: "https://pay.payos.vn/web/mobile",
        isAppClient: true,
        bridge: { isDesktop: true, shell: { openExternal } },
      })
      expect(assignSpy).toHaveBeenCalledWith("https://pay.payos.vn/web/mobile")
    } finally {
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      })
    }
  })
})

describe("DesktopPaymentWaitingModal", () => {
  it("polls every 3s, refetches on window focus, and settles immediately on payment.onResult paid IPC", async () => {
    let ipcListener = null
    const offResult = vi.fn()
    window.catspeakDesktop = {
      isDesktop: true,
      payment: {
        onResult: (cb) => {
          ipcListener = cb
          return () => offResult(cb)
        },
        offResult,
      },
    }

    const onPaid = vi.fn()
    mounted = await renderModal({ onPaid })

    expect(harness.lastQueryArgs).toEqual({
      orderCode: 987654,
      options: { skip: false, pollingInterval: 3000 },
    })
    expect(document.body.textContent).toContain("Order #987654")

    // Window focus triggers immediate backup refetch
    await act(async () => {
      window.dispatchEvent(new Event("focus"))
    })
    expect(harness.refetch).toHaveBeenCalledTimes(1)

    // Deep link IPC paid event immediately invalidates caches & calls onPaid
    await act(async () => {
      ipcListener({
        status: "paid",
        orderCode: "987654",
        returnTo: "/billing",
      })
    })

    expect(onPaid).toHaveBeenCalledWith({
      orderCode: "987654",
      status: "paid",
      returnTo: "/billing",
    })
    expect(harness.dispatch).toHaveBeenCalledWith({
      type: "baseApi/invalidate",
      tags: ["PaymentHistory"],
    })
    expect(harness.dispatch).toHaveBeenCalledWith({
      type: "plansApi/invalidate",
      tags: ["PlanUsage", "Plans"],
    })
    expect(document.body.textContent).toContain("Payment confirmed!")
  })

  it("handles cancelled status from polling and stops polling", async () => {
    const onCancelled = vi.fn()
    harness.queryState = { data: { status: "Cancelled" }, isFetching: false }
    mounted = await renderModal({ onCancelled })

    expect(onCancelled).toHaveBeenCalledWith({
      orderCode: 987654,
      status: "cancelled",
    })
    expect(document.body.textContent).toContain("Payment cancelled")
  })
})
