// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { createRoot } from "react-dom/client"
import { act } from "react"
import { Provider } from "react-redux"
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { CommissionNotice } from "./CreateClassPage"
import { useClassOpeningFeeCheckout } from "../hooks/useClassOpeningFeeCheckout"
import {
  CLASS_OPENING_FEE_INVALIDATION_TAGS,
  buildClassOpeningFeeCheckoutBody,
} from "@/features/billing/utils/payosCheckout"
import PayOSQrCheckoutPanel from "@/features/billing/components/PayOSQrCheckoutPanel"
import {
  createBillingTestStore,
  createFetchStub,
  waitFor,
} from "@/features/billing/test/billingTestUtils"

const RAW_TLV =
  "00020101021238570010A000000727012700069704160113302180375802VN5913CATSPEAK CLASS6007HANOI6304ABCD"

const ORDER_CODE = "424242"

const classPayload = () => ({
  courseId: 12,
  title: "Paid opening fee class",
  language: "English",
  levels: ["A1"],
  description: "Class with a paid opening fee",
  totalSessions: 8,
  enrollmentStart: "2026-02-01T00:00:00.000Z",
  enrollmentEnd: "2026-02-10T00:00:00.000Z",
  startDate: "2026-02-15T00:00:00.000Z",
  retentionDays: 10,
  schedule: [{ dayOfWeek: "MON", startTime: "18:00", endTime: "19:30" }],
  slots: 9,
  tuitionFee: 200000,
  timezone: "Asia/Ho_Chi_Minh",
  requireMinimumAttendance: true,
  minimumAttendanceRate: 80,
  lateAttendancePolicy: "CountLate",
})

const pendingOrder = () => ({
  orderCode: ORDER_CODE,
  productType: "ClassOpeningFee",
  status: "Pending",
  fulfillmentStatus: "Pending",
  qrPayload: RAW_TLV,
  checkoutUrl: "https://pay.payos.vn/web/opening-fee",
  expiresAtUtc: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
  totalDueVnd: 500000,
  promoWalletVnd: 0,
  paidWalletVnd: 0,
  gatewayDueVnd: 500000,
  isWalletOnly: false,
})

const CheckoutHarness = ({ payload }) => {
  const {
    classOpeningFeeOrder,
    startClassOpeningFeeCheckout,
    settleClassOpeningFee,
    clearClassOpeningFeeOrder,
  } = useClassOpeningFeeCheckout()

  return (
    <div>
      <button
        type="button"
        data-testid="start-opening-fee-checkout"
        onClick={() => {
          startClassOpeningFeeCheckout(payload)
            .then((order) => {
              if (String(order?.status || "").toLowerCase() === "paid") {
                settleClassOpeningFee("/workspace/classes/all-classes")
                return
              }
              if (order?.isWalletOnly) {
                settleClassOpeningFee()
              }
            })
            .catch(() => {})
        }}
      >
        start
      </button>
      <PayOSQrCheckoutPanel
        order={classOpeningFeeOrder}
        onPaid={settleClassOpeningFee}
        onExpired={clearClassOpeningFeeOrder}
      />
    </div>
  )
}

const AllClassesRouteProbe = () => {
  const { pathname } = useLocation()
  return <div data-testid="all-classes">{pathname}</div>
}

function renderBillingHarness(payload = classPayload()) {
  const store = createBillingTestStore()
  const dispatchSpy = vi.spyOn(store, "dispatch")
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)

  act(() => {
    root.render(
      <Provider store={store}>
        <MemoryRouter initialEntries={["/workspace/classes/create-class"]}>
          <Routes>
            <Route
              path="/workspace/classes/create-class"
              element={<CheckoutHarness payload={payload} />}
            />
            <Route
              path="/workspace/classes/all-classes"
              element={<AllClassesRouteProbe />}
            />
          </Routes>
        </MemoryRouter>
      </Provider>,
    )
  })

  return { store, dispatchSpy, container, root }
}

describe("CreateClassPage commission policy notice", () => {
  it("opens the localized policy page in a safe new tab", () => {
    const html = renderToStaticMarkup(
      <CommissionNotice
        language="ja"
        message="Phí hoa hồng hệ thống 8% (80.000 VND) sẽ được khấu trừ."
        linkLabel="詳細条件を見る"
      />,
    )

    expect(html).toContain('href="/ja/commission-policy"')
    expect(html).toContain('target="_blank"')
    expect(html).toContain('rel="noopener noreferrer"')
    expect(html).toContain("詳細条件を見る")
    expect(html).toContain("Phí hoa hồng hệ thống 8%")
  })
})

describe("Ticket 23D: paid ClassOpeningFee checkout", () => {
  let rendered
  let fetchStub

  const startCheckout = async () => {
    await act(async () => {
      rendered.container
        .querySelector('[data-testid="start-opening-fee-checkout"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
    })
  }

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    rendered = null
    fetchStub = null
  })

  afterEach(() => {
    if (rendered?.root) {
      act(() => rendered.root.unmount())
    }
    rendered?.container?.remove()
    document.body.innerHTML = ""
    fetchStub?.restore()
    fetchStub = null
    vi.restoreAllMocks()
  })

  it("builds a ClassOpeningFee body from the same pendingClassData normaliser", () => {
    const body = buildClassOpeningFeeCheckoutBody(classPayload())

    expect(body).toMatchObject({
      productType: "ClassOpeningFee",
      classSlotCount: 9,
      useWallet: false,
    })
    const classData = JSON.parse(body.classDataJson)
    expect(classData).toMatchObject({
      name: "Paid opening fee class",
      capacity: 9,
      totalSessions: 8,
      price: 200000,
      courseId: 12,
    })
    expect(classData.schedule).toEqual([
      { dayOfWeek: "MON", startTime: "18:00", endTime: "19:30" },
    ])
  })

  it("posts to v1/billing/checkout and renders the QR panel without leaking the EMVCo payload", async () => {
    fetchStub = createFetchStub(({ url }) => {
      if (url.includes("/v1/billing/checkout")) {
        return { status: 200, body: pendingOrder() }
      }
      if (url.includes("/v1/billing/orders/")) {
        return {
          status: 200,
          body: { status: "Pending", fulfillmentStatus: "Pending" },
        }
      }
      return { status: 404, body: { message: "Not found" } }
    })

    rendered = renderBillingHarness()
    await startCheckout()

    // `waitFor` treats any non-`false` return as ready, so the probe must
    // return a boolean — a bare null element would resolve on the first tick.
    await waitFor(() =>
      Boolean(
        rendered.container.querySelector('[data-testid="payos-qr-svg"]'),
      ),
    )

    const checkoutCall = fetchStub.calls.find((call) =>
      call.url.includes("/v1/billing/checkout"),
    )
    expect(checkoutCall).toBeTruthy()
    expect(checkoutCall.method).toBe("POST")
    const body = JSON.parse(checkoutCall.body)
    expect(body).toMatchObject({
      productType: "ClassOpeningFee",
      classSlotCount: 9,
      useWallet: false,
    })
    expect(JSON.parse(body.classDataJson)).toMatchObject({
      name: "Paid opening fee class",
      capacity: 9,
    })

    const svg = rendered.container.querySelector('[data-testid="payos-qr-svg"]')
    expect(svg.tagName.toLowerCase()).toBe("svg")
    expect(rendered.container.textContent).not.toContain(RAW_TLV)
    expect(rendered.container.textContent).not.toContain("0002010102")
  })

  it("invalidates class/course/wallet caches before navigating once the order settles", async () => {
    fetchStub = createFetchStub(({ url }) => {
      if (url.includes("/v1/billing/checkout")) {
        return { status: 200, body: pendingOrder() }
      }
      if (url.includes("/v1/billing/orders/")) {
        return {
          status: 200,
          body: {
            orderCode: ORDER_CODE,
            status: "Paid",
            fulfillmentStatus: "Fulfilled",
          },
        }
      }
      return { status: 404, body: { message: "Not found" } }
    })

    rendered = renderBillingHarness()
    await startCheckout()

    await waitFor(() =>
      Boolean(
        rendered.container.querySelector('[data-testid="all-classes"]'),
      ),
    )

    const invalidation = rendered.dispatchSpy.mock.calls
      .map(([action]) => action)
      .find((action) => String(action?.type || "").endsWith("/invalidateTags"))
    expect(invalidation).toBeTruthy()
    expect(invalidation.payload).toEqual(CLASS_OPENING_FEE_INVALIDATION_TAGS)
    expect(CLASS_OPENING_FEE_INVALIDATION_TAGS).toEqual([
      "Classes",
      "Courses",
      "Schedule",
      "Wallet",
      "BillingOrders",
      "Vouchers",
      "VoucherDetail",
      "CourseDetail",
    ])
  })

  it("settles a 0-VND opening fee through v1/billing/checkout without showing PayOS QR", async () => {
    const freePayload = { ...classPayload(), tuitionFee: 0, slots: 5 }
    fetchStub = createFetchStub(({ url }) => {
      if (url.includes("/v1/billing/checkout")) {
        return {
          status: 200,
          body: {
            orderCode: "CS_FREE_001",
            productType: "ClassOpeningFee",
            status: "Paid",
            fulfillmentStatus: "Fulfilled",
            totalDueVnd: 0,
            gatewayDueVnd: 0,
            isWalletOnly: false,
            qrPayload: null,
          },
        }
      }
      return { status: 404, body: { message: "Not found" } }
    })

    rendered = renderBillingHarness(freePayload)
    await startCheckout()

    await waitFor(() =>
      Boolean(
        rendered.container.querySelector('[data-testid="all-classes"]'),
      ),
    )
    const checkoutCall = fetchStub.calls.find((call) =>
      call.url.includes("/v1/billing/checkout"),
    )
    expect(checkoutCall).toBeTruthy()
    expect(JSON.parse(checkoutCall.body)).toMatchObject({
      productType: "ClassOpeningFee",
      classSlotCount: 5,
      useWallet: false,
    })
    expect(rendered.container.querySelector('[data-testid="payos-qr-svg"]')).toBeNull()
    expect(
      rendered.container.querySelector('[data-testid="all-classes"]')?.textContent,
    ).toBe("/workspace/classes/all-classes")
  })
})
