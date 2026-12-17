// @vitest-environment happy-dom
import React, { act } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import {
  createBillingTestStore,
  createFetchStub,
  flushBillingUpdates,
  renderBillingRoute,
  waitFor,
} from "../test/billingTestUtils"
import PaymentHistoryTab from "./PaymentHistoryTab"
import enBilling from "../i18n/en"

vi.mock("@/shared/context/LanguageContext", async () => {
  const en = (await import("../i18n/en")).default
  return { useLanguage: () => ({ t: en, language: "en" }) }
})

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    formatDateTime: (value) => String(value || ""),
    parseIsoToZoneDate: (value) => new Date(value),
  }),
}))

vi.mock("framer-motion", () => {
  const MotionElement = ({ children, ...rest }) => <div {...rest}>{children}</div>
  return {
    AnimatePresence: ({ children }) => <>{children}</>,
    useReducedMotion: () => true,
    motion: new Proxy({}, { get: () => MotionElement }),
  }
})

let stubs = []
let views = []

const json = (body, status = 200) => ({ status, body })

const renderTab = (handler) => {
  const stub = createFetchStub(handler)
  stubs.push(stub)
  const view = renderBillingRoute({
    ui: <PaymentHistoryTab />,
    route: "/billing?tab=payments",
    store: createBillingTestStore(),
  })
  views.push(view)
  return { ...view, stub }
}

afterEach(() => {
  views.forEach((view) => view.unmount())
  views = []
  stubs.forEach((stub) => stub.restore())
  stubs = []
  document.body.innerHTML = ""
})

describe("PaymentHistoryTab (Ticket #27D v2 order merge)", () => {
  it("merges v2 billing orders when legacy PaymentNotifications is empty and opens RequestRefundModalV2", async () => {
    const previewRequests = []
    renderTab(({ url, method, body }) => {
      const target = String(url).toLowerCase()
      if (method === "GET" && target.includes("/payments/history")) {
        return json([])
      }
      if (method === "GET" && target.includes("/billing/orders")) {
        return json({
          items: [
            {
              paymentOrderId: 5003,
              orderCode: "CS-ENROLL-5003",
              productType: "ClassEnrollment",
              provider: "PayOS",
              status: "Paid",
              totalDueVnd: 900000,
              gatewayDueVnd: 600000,
              paidWalletVnd: 200000,
              promoWalletVnd: 100000,
              createdAtUtc: "2026-12-14T08:00:00Z",
              paidAtUtc: "2026-12-14T08:01:00Z",
            },
            {
              paymentOrderId: 5004,
              orderCode: "CS-SUB-5004",
              productType: "MemberSubscription",
              provider: "WalletOnly",
              status: "PartiallyRefunded",
              totalDueVnd: 99000,
              gatewayDueVnd: 0,
              paidWalletVnd: 99000,
              promoWalletVnd: 0,
              createdAtUtc: "2026-12-13T08:00:00Z",
            },
          ],
          page: 1,
          pageSize: 50,
          totalCount: 2,
        })
      }
      if (method === "POST" && target.includes("/billing/refunds/preview")) {
        previewRequests.push(typeof body === "string" ? JSON.parse(body) : body)
        return json({
          paymentOrderId: 5003,
          targetScope: "ClassEnrollment",
          refundPercentBps: 10000,
          requestedTotalVnd: 900000,
          gatewayRefundVnd: 600000,
          paidWalletRefundVnd: 200000,
          promoWalletRefundVnd: 100000,
          seats: [
            {
              enrollmentId: 701,
              learnerAccountId: 42,
              grossLineVnd: 900000,
              alreadyRefundedOrActive: false,
            },
          ],
          checklist: { checks: [], allPassed: true, autoApproveEligible: true },
        })
      }
      return json({}, 404)
    })

    await waitFor(() => {
      expect(document.body.textContent).toContain("CS-ENROLL-5003")
      expect(document.body.textContent).toContain("CS-SUB-5004")
    })

    const actionButtons = Array.from(
      document.querySelectorAll(`button[title="${enBilling.billing.history.actions.title || "Thao tác"}"]`),
    )
    expect(actionButtons.length).toBeGreaterThanOrEqual(1)

    await act(async () => {
      actionButtons[0].dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const refundMenuItem = await waitFor(() => {
      const btn = Array.from(document.querySelectorAll("button, [role='menuitem']")).find((el) =>
        el.textContent?.includes(enBilling.billing.history.actions.refund),
      )
      expect(btn).toBeTruthy()
      return btn
    })

    await act(async () => {
      refundMenuItem.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    await waitFor(() => {
      expect(document.querySelector('[data-testid="refund-modal"]')).toBeTruthy()
      expect(previewRequests.length).toBeGreaterThanOrEqual(1)
    })
    expect(previewRequests[0].paymentOrderId).toBe(5003)
    await flushBillingUpdates()
  })

  it("allows requesting a refund for PartiallyRefunded v2 orders", async () => {
    const previewRequests = []
    renderTab(({ url, method, body }) => {
      const target = String(url).toLowerCase()
      if (method === "GET" && target.includes("/payments/history")) {
        return json([])
      }
      if (method === "GET" && target.includes("/billing/orders")) {
        return json({
          items: [
            {
              paymentOrderId: 5101,
              orderCode: "CS-PARTIAL-1",
              productType: "ClassEnrollment",
              provider: "PayOS",
              status: "PartiallyRefunded",
              totalDueVnd: 500000,
              gatewayDueVnd: 500000,
              paidWalletVnd: 0,
              promoWalletVnd: 0,
              createdAtUtc: "2026-12-14T08:00:00Z",
            },
          ],
          page: 1,
          pageSize: 50,
          totalCount: 1,
        })
      }
      if (method === "POST" && target.includes("/billing/refunds/preview")) {
        previewRequests.push(typeof body === "string" ? JSON.parse(body) : body)
        return json({
          paymentOrderId: 5101,
          targetScope: "ClassEnrollment",
          refundPercentBps: 10000,
          requestedTotalVnd: 500000,
          gatewayRefundVnd: 500000,
          paidWalletRefundVnd: 0,
          promoWalletRefundVnd: 0,
          seats: [],
          checklist: { checks: [], allPassed: true, autoApproveEligible: true },
        })
      }
      return json({}, 404)
    })

    await waitFor(() =>
      expect(document.body.textContent).toContain("CS-PARTIAL-1"),
    )

    const actionButton = document.querySelector(
      `button[title="${enBilling.billing.history.actions.title || "Thao tác"}"]`,
    )
    await act(async () => {
      actionButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    const refundMenuItem = await waitFor(() => {
      const btn = Array.from(
        document.querySelectorAll("button, [role='menuitem']"),
      ).find((el) =>
        el.textContent?.includes(enBilling.billing.history.actions.refund),
      )
      expect(btn).toBeTruthy()
      return btn
    })
    await act(async () => {
      refundMenuItem.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    await waitFor(() =>
      expect(document.querySelector('[data-testid="refund-modal"]')).toBeTruthy(),
    )
    await waitFor(() => expect(previewRequests.length).toBeGreaterThanOrEqual(1))
    expect(previewRequests[0].paymentOrderId).toBe(5101)
    await flushBillingUpdates()
  })

  it("shows repay for pending v2 orders with an orderCode and retires the report action", async () => {
    renderTab(({ url, method }) => {
      const target = String(url).toLowerCase()
      if (method === "GET" && target.includes("/payments/history")) {
        return json([])
      }
      if (method === "GET" && target.includes("/billing/orders")) {
        return json({
          items: [
            {
              orderCode: "CS-PENDING-1",
              productType: "ClassOpeningFee",
              provider: "PayOS",
              status: "Pending",
              totalDueVnd: 100000,
              gatewayDueVnd: 100000,
              createdAtUtc: "2026-12-14T08:00:00Z",
            },
          ],
          page: 1,
          pageSize: 50,
          totalCount: 1,
        })
      }
      return json({}, 404)
    })

    await waitFor(() =>
      expect(document.body.textContent).toContain("CS-PENDING-1"),
    )
    expect(document.body.textContent).toContain(
      enBilling.billing.history.statuses.pending,
    )

    const actionButton = document.querySelector(
      `button[title="${enBilling.billing.history.actions.title || "Thao tác"}"]`,
    )
    await act(async () => {
      actionButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    await waitFor(() => {
      const items = Array.from(
        document.querySelectorAll("button, [role='menuitem']"),
      )
      expect(
        items.some((el) =>
          el.textContent?.includes(enBilling.billing.history.actions.repay),
        ),
      ).toBe(true)
      expect(
        items.some((el) =>
          el.textContent?.includes(enBilling.billing.history.actions.report),
        ),
      ).toBe(false)
    })
    await flushBillingUpdates()
  })

  it("maps Disputed v2 orders to the Failed badge", async () => {
    renderTab(({ url, method }) => {
      const target = String(url).toLowerCase()
      if (method === "GET" && target.includes("/payments/history")) {
        return json([])
      }
      if (method === "GET" && target.includes("/billing/orders")) {
        return json({
          items: [
            {
              paymentOrderId: 5102,
              orderCode: "CS-DISPUTED-1",
              productType: "ClassEnrollment",
              provider: "PayOS",
              status: "Disputed",
              totalDueVnd: 200000,
              gatewayDueVnd: 200000,
              createdAtUtc: "2026-12-14T08:00:00Z",
            },
          ],
          page: 1,
          pageSize: 50,
          totalCount: 1,
        })
      }
      return json({}, 404)
    })

    await waitFor(() =>
      expect(document.body.textContent).toContain("CS-DISPUTED-1"),
    )
    expect(document.body.textContent).toContain(
      enBilling.billing.history.statuses.failed,
    )
    await flushBillingUpdates()
  })

  it("isolates empty orderCode rows instead of colliding in the merge", async () => {
    renderTab(({ url, method }) => {
      const target = String(url).toLowerCase()
      if (method === "GET" && target.includes("/payments/history")) {
        return json([
          {
            paymentId: 91,
            orderCode: "",
            amount: 100000,
            status: 1,
            method: "PayOS",
            createDate: "2026-12-11T07:00:00Z",
          },
        ])
      }
      if (method === "GET" && target.includes("/billing/orders")) {
        return json({
          items: [
            {
              paymentOrderId: 5103,
              orderCode: "",
              productType: "ClassOpeningFee",
              provider: "PayOS",
              status: "Paid",
              totalDueVnd: 150000,
              gatewayDueVnd: 150000,
              createdAtUtc: "2026-12-14T07:00:00Z",
            },
            {
              paymentOrderId: 5104,
              orderCode: "   ",
              productType: "ClassOpeningFee",
              provider: "PayOS",
              status: "Paid",
              totalDueVnd: 250000,
              gatewayDueVnd: 250000,
              createdAtUtc: "2026-12-13T07:00:00Z",
            },
          ],
          page: 1,
          pageSize: 50,
          totalCount: 2,
        })
      }
      return json({}, 404)
    })

    await waitFor(() =>
      expect(document.querySelectorAll("tbody tr")).toHaveLength(3),
    )
    await flushBillingUpdates()
  })

  it("deduplicates overlapping orderCode entries keeping v2 metadata for refunds", async () => {
    renderTab(({ url, method }) => {
      const target = String(url).toLowerCase()
      if (method === "GET" && target.includes("/payments/history")) {
        return json([
          {
            paymentId: 91,
            orderCode: "CS-SHARED-1",
            amount: 500000,
            status: 1,
            method: "PayOS",
            createDate: "2026-12-14T07:00:00Z",
          },
          {
            paymentId: 92,
            orderCode: "LEGACY-ONLY-2",
            amount: 150000,
            status: 1,
            method: "PayOS",
            createDate: "2026-12-12T07:00:00Z",
          },
        ])
      }
      if (method === "GET" && target.includes("/billing/orders")) {
        return json({
          items: [
            {
              paymentOrderId: 5091,
              orderCode: "CS-SHARED-1",
              productType: "ClassOpeningFee",
              provider: "PayOS",
              status: "Paid",
              totalDueVnd: 500000,
              gatewayDueVnd: 500000,
              createdAtUtc: "2026-12-14T07:00:00Z",
            },
          ],
          page: 1,
          pageSize: 50,
          totalCount: 1,
        })
      }
      return json({}, 404)
    })

    await waitFor(() => {
      expect(document.body.textContent).toContain("CS-SHARED-1")
      expect(document.body.textContent).toContain("LEGACY-ONLY-2")
    })
    const matches = document.body.textContent.match(/CS-SHARED-1/g) || []
    // Desktop + mobile card containers may both exist in happy-dom DOM, so check DataTable rows directly:
    const tableRows = document.querySelectorAll("tbody tr")
    expect(tableRows).toHaveLength(2)
    expect(matches.length).toBeGreaterThanOrEqual(1)
  })
})
