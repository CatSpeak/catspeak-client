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
import RequestRefundModalV2 from "./RequestRefundModalV2"
import { formatCurrency } from "../utils/checkoutUtils"
import viBilling from "../i18n/vi"

// happy-dom cannot cancel framer-motion animations on unmount, so the modal
// shell is rendered as plain elements in this suite.
vi.mock("framer-motion", () => {
  const MotionElement = ({ children, ...rest }) => <div {...rest}>{children}</div>
  return {
    AnimatePresence: ({ children }) => <>{children}</>,
    motion: new Proxy({}, { get: () => MotionElement }),
  }
})

const ORDER = {
  paymentOrderId: 9001,
  orderCode: "ORD-9001",
  provider: "PayOS",
  productType: "ClassEnrollment",
  totalDueVnd: 1200000,
  gatewayDueVnd: 1200000,
  paidWalletVnd: 0,
  promoWalletVnd: 0,
}

const json = (body, status = 200) => ({ status, body })

const parseBody = (body) => {
  if (typeof body === "string" && body.length > 0) return JSON.parse(body)
  return body && typeof body === "object" ? body : {}
}

// RTK may hand `fetch` a `Request` instance, so capture headers from either form.
const captureRequestHeaders = (match) => {
  const captured = []
  const underlying = globalThis.fetch
  globalThis.fetch = (input, init) => {
    const url = typeof input === "string" ? input : input?.url || ""
    if (match(url)) {
      const headers =
        typeof Request !== "undefined" && input instanceof Request
          ? input.headers
          : init?.headers
      if (headers) captured.push(new Headers(headers))
    }
    return underlying(input, init)
  }
  return captured
}

const seat = (enrollmentId, learnerAccountId) => ({
  enrollmentId,
  learnerAccountId,
  grossLineVnd: 600000,
  commissionVnd: 0,
  teacherNetVnd: 0,
  alreadyRefundedOrActive: false,
  attendanceRateBps: 0,
})

const checklist = ({ allPassed = true, autoApproveEligible = false, checks }) => ({
  checks: checks || [
    { checkCode: "REFUND_POLICY_OK", passed: true, isWarning: false, detail: "OK" },
  ],
  allPassed,
  hasWarnings: false,
  autoApproveEligible,
  requiresMakerChecker: false,
})

const basePreview = {
  paymentOrderId: 9001,
  targetScope: "ClassEnrollment",
  refundPercentBps: 10000,
  orderGrossVnd: 1200000,
  orderPaidTotalVnd: 1200000,
  requestedTotalVnd: 1200000,
  gatewayRefundVnd: 800000,
  paidWalletRefundVnd: 300000,
  promoWalletRefundVnd: 100000,
  destinationType: "WalletPaidCredit",
  presentmentCurrency: "VND",
  presentmentRefundAmountMinor: 120000000,
  seats: [seat(1, 11), seat(2, 12)],
  checklist: checklist({}),
  message: "",
}

const setValue = async (element, value) => {
  const prototype =
    element.tagName === "TEXTAREA"
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(prototype, "value").set
  await act(async () => {
    setter.call(element, value)
    element.dispatchEvent(new Event("input", { bubbles: true }))
  })
}

const click = async (element) => {
  await act(async () => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }))
  })
}

const byTestId = (id) => document.querySelector(`[data-testid="${id}"]`)

const renderModal = ({ onClose = vi.fn(), onSubmitted = vi.fn() } = {}) => {
  const store = createBillingTestStore()
  const view = renderBillingRoute({
    ui: (
      <RequestRefundModalV2
        isOpen
        order={ORDER}
        onClose={onClose}
        onSubmitted={onSubmitted}
      />
    ),
    store,
  })
  return { ...view, onClose, onSubmitted }
}

let stubs = []
let views = []

const useStub = (handler) => {
  const stub = createFetchStub(handler)
  stubs.push(stub)
  return stub
}

const track = (view) => {
  views.push(view)
  return view
}

afterEach(() => {
  views.forEach((view) => view.unmount())
  views = []
  stubs.forEach((stub) => stub.restore())
  stubs = []
  document.body.innerHTML = ""
})

describe("RequestRefundModalV2", () => {
  it("re-queries the server preview when group seats are toggled", async () => {
    const previewCalls = []
    useStub(({ url, body }) => {
      if (String(url).includes("/billing/refunds/preview")) {
        const payload = parseBody(body)
        previewCalls.push(payload)
        const selected = payload.enrollmentIds.length > 0
        return json({
          ...basePreview,
          requestedTotalVnd: selected ? 600000 : 1200000,
          gatewayRefundVnd: selected ? 400000 : 800000,
          paidWalletRefundVnd: selected ? 150000 : 300000,
          promoWalletRefundVnd: selected ? 50000 : 100000,
          checklist: checklist({ autoApproveEligible: selected }),
        })
      }
      return json({}, 404)
    })

    track(renderModal())

    await waitFor(() => expect(byTestId("refund-seat-1")).toBeTruthy())
    expect(byTestId("refund-next").disabled).toBe(true)
    expect(previewCalls[0].enrollmentIds).toEqual([])

    await click(byTestId("refund-seat-2"))

    await waitFor(() =>
      previewCalls.some(
        (call) =>
          call.enrollmentIds.length === 1 && call.enrollmentIds[0] === 2,
      ),
    )
    await waitFor(() =>
      expect(document.body.textContent).toContain(formatCurrency(600000, "vi")),
    )
    await waitFor(() => expect(byTestId("refund-next").disabled).toBe(false))

    await click(byTestId("refund-next"))
    await waitFor(() => expect(byTestId("refund-auto-approved")).toBeTruthy())
    expect(document.body.textContent).toContain(
      viBilling.billing.refunds.destinations.autoApprovedInstant,
    )
  })

  it("enforces PayOS double-entry bank validation before submitting", async () => {
    const createCalls = []
    useStub(({ url, method, body }) => {
      const target = String(url)
      if (target.includes("/billing/refunds/preview")) {
        return json({
          ...basePreview,
          targetScope: "ClassOpeningFee",
          seats: [],
          checklist: checklist({}),
        })
      }
      if (target.includes("/billing/banks")) {
        return json([
          { bankBin: "970416", shortName: "ACB", name: "ACB", logoKey: "" },
        ])
      }
      if (method === "POST" && /\/billing\/refunds$/.test(target)) {
        createCalls.push({ body: parseBody(body) })
        return json({ id: 501, refundCode: "RF-501", status: "PendingApproval" })
      }
      return json({}, 404)
    })

    const view = track(renderModal())
    const headerCaptures = captureRequestHeaders(
      (url) => url.includes("/billing/refunds") && !url.includes("preview"),
    )

    await waitFor(() => expect(byTestId("refund-next")).toBeTruthy())
    await waitFor(() => expect(byTestId("refund-next").disabled).toBe(false))
    await click(byTestId("refund-next"))

    await click(byTestId("refund-destination-PayOsBankTransfer"))
    await waitFor(() => expect(byTestId("refund-bank-970416")).toBeTruthy())
    await click(byTestId("refund-bank-970416"))

    await setValue(byTestId("refund-account-number"), "0123456789")
    await setValue(byTestId("refund-confirm-account-number"), "0123456788")
    await setValue(byTestId("refund-holder-name"), "nguyễn văn a")
    await setValue(byTestId("refund-reason"), "Hoàn tiền lớp học")

    await waitFor(() => expect(byTestId("refund-holder-preview")).toBeTruthy())
    expect(byTestId("refund-holder-preview").textContent).toBe("NGUYEN VAN A")

    await click(byTestId("refund-submit"))
    await waitFor(() => expect(byTestId("refund-form-error")).toBeTruthy())
    expect(byTestId("refund-form-error").textContent).toBe(
      viBilling.billing.refunds.modal.accountMismatch,
    )
    expect(createCalls).toHaveLength(0)

    await setValue(byTestId("refund-confirm-account-number"), "0123456789")
    await click(byTestId("refund-submit"))

    await waitFor(() => expect(view.onClose).toHaveBeenCalledTimes(1))
    expect(createCalls).toHaveLength(1)
    expect(createCalls[0].body.accountHolderName).toBe("NGUYEN VAN A")
    expect(createCalls[0].body.accountNumber).toBe("0123456789")
    expect(createCalls[0].body.bankBin).toBe("970416")
    expect(createCalls[0].body.destinationType).toBe("PayOsBankTransfer")
    expect(
      headerCaptures.some((headers) =>
        headers.get("x-idempotency-key"),
      ),
    ).toBe(true)
    expect(view.onSubmitted).toHaveBeenCalledTimes(1)
  })

  it("blocks progression and maps backend eligibility codes", async () => {
    let code = "REFUND_WALLET_TOPUP_NOT_REFUNDABLE"
    useStub(({ url }) => {
      if (String(url).includes("/billing/refunds/preview")) {
        return json({
          ...basePreview,
          seats: [],
          checklist: checklist({
            allPassed: false,
            checks: [
              { checkCode: code, passed: false, isWarning: false, detail: "" },
            ],
          }),
        })
      }
      return json({}, 404)
    })

    track(renderModal())

    await waitFor(() => expect(byTestId("refund-next")).toBeTruthy())
    await waitFor(() =>
      expect(document.body.textContent).toContain(
        viBilling.billing.errorCodes.REFUND_WALLET_TOPUP_NOT_REFUNDABLE,
      ),
    )
    expect(byTestId("refund-next").disabled).toBe(true)

    code = "REFUND_ATTENDANCE_RECORDED"
    track(renderModal())

    await waitFor(() =>
      expect(document.body.textContent).toContain(
        viBilling.billing.errorCodes.REFUND_ATTENDANCE_RECORDED,
      ),
    )
    const nextButtons = document.querySelectorAll('[data-testid="refund-next"]')
    expect(nextButtons.length).toBeGreaterThan(1)
    nextButtons.forEach((button) => expect(button.disabled).toBe(true))
  })

  it("renders an accessible dark-mode dialog with 44px controls", async () => {
    useStub(({ url }) => {
      if (String(url).includes("/billing/refunds/preview")) {
        return json(basePreview)
      }
      if (String(url).includes("/billing/banks")) return json([])
      return json({}, 404)
    })

    track(renderModal())
    await waitFor(() => expect(byTestId("refund-seat-1")).toBeTruthy())

    const dialog = document.querySelector('[role="dialog"]')
    expect(dialog).toBeTruthy()
    expect(dialog.getAttribute("aria-modal")).toBe("true")
    expect(dialog.className).toContain("dark:bg-[#1A1A1A]")

    const assertTouchTarget = (control) => {
      if (control.tagName === "INPUT" && control.type === "checkbox") {
        expect(control.closest("label")?.className || "").toContain("min-h-[44px]")
        return
      }
      expect(control.className).toMatch(/(min-h-\[44px\]|\bh-12\b)/)
    }

    const controls = () =>
      Array.from(dialog.querySelectorAll("button, input, textarea"))
    expect(controls().length).toBeGreaterThan(0)
    controls().forEach(assertTouchTarget)

    await click(byTestId("refund-seat-1"))
    await waitFor(() => expect(byTestId("refund-next").disabled).toBe(false))
    await click(byTestId("refund-next"))
    await waitFor(() => expect(byTestId("refund-reason")).toBeTruthy())

    controls().forEach(assertTouchTarget)
    await flushBillingUpdates()
  })
})
