// @vitest-environment happy-dom
import { useEffect, useRef } from "react"
import { useLocation, useSearchParams } from "react-router-dom"
import { afterEach, describe, expect, it } from "vitest"
import {
  useCreateBillingCheckoutMutation,
  useGetPaymentHistoryQuery,
} from "@/store/api/paymentsApi"
import {
  createBillingTestStore,
  createFetchStub,
  renderBillingRoute,
  waitFor,
} from "./billingTestUtils"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const stubs = []

afterEach(() => {
  while (stubs.length > 0) {
    stubs.pop().restore()
  }
  document.body.innerHTML = ""
})

function BillingProbe() {
  const { data, isLoading, isError } = useGetPaymentHistoryQuery()
  const location = useLocation()
  const [searchParams] = useSearchParams()

  return (
    <div>
      <span data-testid="path">{location.pathname}</span>
      <span data-testid="order-code">{searchParams.get("orderCode") || ""}</span>
      <span data-testid="state">
        {isLoading ? "loading" : isError ? "error" : "ready"}
      </span>
      <span data-testid="count">{data?.items?.length ?? 0}</span>
    </div>
  )
}

function read(container, testId) {
  return container.querySelector(`[data-testid="${testId}"]`)?.textContent
}

function CheckoutProbe() {
  const [createBillingCheckout] = useCreateBillingCheckoutMutation()
  const firedRef = useRef(false)

  useEffect(() => {
    if (firedRef.current) return
    firedRef.current = true
    createBillingCheckout({
      idempotencyKey: "smoke-key",
      productType: "Subscription",
      targetReferenceId: 2,
      returnUrl: "https://catspeak.com.vn/billing/result",
      cancelUrl: "https://catspeak.com.vn/billing/result",
    })
  }, [createBillingCheckout])

  return <span data-testid="checkout-probe">probe</span>
}

describe("billingTestUtils network-stubbed Redux + Router smoke", () => {
  it("renders a billing route with Redux, RTK Query and React Router", async () => {
    const stub = createFetchStub(({ url }) => {
      if (url.includes("/v1/Payments/history")) {
        return {
          status: 200,
          body: { items: [{ paymentId: 1 }, { paymentId: 2 }] },
        }
      }
      return null
    })
    stubs.push(stub)

    const view = renderBillingRoute({
      ui: <BillingProbe />,
      route: "/billing/result?orderCode=PAY-123",
    })

    await waitFor(() =>
      expect(read(view.container, "state")).toBe("ready"),
    )

    expect(read(view.container, "path")).toBe("/billing/result")
    expect(read(view.container, "order-code")).toBe("PAY-123")
    expect(read(view.container, "count")).toBe("2")
    expect(stub.calls).toHaveLength(1)
    expect(stub.calls[0].url).toContain("/v1/Payments/history")

    view.unmount()
  })

  it("surfaces a stubbed 500 response as an RTK Query error state", async () => {
    const stub = createFetchStub(({ url }) => {
      // baseApi probes /health after a 5xx; answer it so the error assertion
      // is not delayed by the health-check retry backoff.
      if (url.includes("/health")) {
        return { status: 200, body: { status: "Healthy" } }
      }
      return { status: 500, body: { message: "Server error" } }
    })
    stubs.push(stub)

    const store = createBillingTestStore()
    const view = renderBillingRoute({
      ui: <BillingProbe />,
      route: "/billing/result",
      store,
    })

    await waitFor(() => expect(read(view.container, "state")).toBe("error"))
    expect(
      stub.calls.some((call) => call.url.includes("/v1/Payments/history")),
    ).toBe(true)

    const queryEntry = Object.values(store.getState().api.queries).find(
      (entry) => entry?.endpointName === "getPaymentHistory",
    )
    expect(queryEntry).toBeTruthy()
    expect(queryEntry.status).toBe("rejected")
    expect(queryEntry.error?.status).toBe(500)

    view.unmount()
  })

  it("renders an explicit routes tree through the helper", async () => {
    const stub = createFetchStub(() => ({
      status: 200,
      body: { items: [] },
    }))
    stubs.push(stub)

    const view = renderBillingRoute({
      route: "/billing/result",
      routes: [
        { path: "/billing/result", element: <BillingProbe /> },
        {
          path: "*",
          element: <span data-testid="path">fallback</span>,
        },
      ],
    })

    await waitFor(() => expect(read(view.container, "state")).toBe("ready"))
    expect(read(view.container, "path")).toBe("/billing/result")

    view.unmount()
  })

  it("captures POST mutation bodies sent through RTK Query", async () => {
    const stub = createFetchStub(({ url }) => {
      if (url.includes("/v1/billing/checkout")) {
        return {
          status: 200,
          body: { checkoutUrl: "https://pay.payos.vn/web/checkout" },
        }
      }
      return null
    })
    stubs.push(stub)

    const view = renderBillingRoute({
      ui: <CheckoutProbe />,
      route: "/billing/result",
    })

    await waitFor(() => expect(stub.calls).toHaveLength(1))
    expect(stub.calls[0].method).toBe("POST")
    expect(stub.calls[0].url).toContain("/v1/billing/checkout")

    const body = JSON.parse(stub.calls[0].body)
    expect(body).toMatchObject({
      productType: "Subscription",
      targetReferenceId: 2,
      returnUrl: "https://catspeak.com.vn/billing/result",
    })

    view.unmount()
  })
})
