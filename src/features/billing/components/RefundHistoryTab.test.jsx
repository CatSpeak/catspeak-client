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
import RefundHistoryTab from "./RefundHistoryTab"
import enBilling from "../i18n/en"

vi.mock("@/shared/context/LanguageContext", async () => {
  const en = (await import("../i18n/en")).default
  return { useLanguage: () => ({ t: en, language: "en" }) }
})

const refundsT = enBilling.billing.refunds

const json = (body, status = 200) => ({ status, body })
const parseBody = (body) => {
  if (typeof body === "string" && body.length > 0) return JSON.parse(body)
  return body && typeof body === "object" ? body : {}
}

const LIST = {
  items: [
    {
      refundId: 501,
      refundCode: "RF-501",
      orderCode: "ORD-9001",
      status: "AwaitingDestinationChoice",
      requestedTotalVnd: 1200000,
      createdAtUtc: "2026-12-01T10:00:00Z",
    },
    {
      refundId: 502,
      refundCode: "RF-502",
      orderCode: "ORD-9002",
      status: "Succeeded",
      requestedTotalVnd: 600000,
      createdAtUtc: "2026-12-02T10:00:00Z",
    },
    {
      refundId: 503,
      refundCode: "RF-503",
      orderCode: "ORD-9003",
      status: "NeedsBankCorrection",
      requestedTotalVnd: 300000,
      createdAtUtc: "2026-12-03T10:00:00Z",
    },
  ],
  totalCount: 3,
  page: 1,
  pageSize: 10,
}

const detailFor = (overrides = {}) => ({
  refundId: 501,
  refundCode: "RF-501",
  status: "AwaitingDestinationChoice",
  targetScope: "ClassEnrollment",
  triggerSource: "ClassCancelled",
  t0LockedAtUtc: "2026-12-01T10:00:00Z",
  t1CommittedAtUtc: null,
  t2DisbursedAtUtc: null,
  requestedTotalVnd: 1200000,
  gatewayRefundVnd: 800000,
  paidWalletRefundVnd: 300000,
  promoWalletRefundVnd: 100000,
  items: [
    {
      targetItemType: "ClassEnrollment",
      targetItemId: 9001,
      refundPercentBps: 10000,
      grossItemVnd: 1200000,
    },
  ],
  bankSnapshot: {
    bankShortName: "ACB",
    bankBin: "970416",
    maskedAccountNumber: "••••1234",
    accountHolderName: "NGUYEN VAN A",
    version: 2,
  },
  auditLogs: [
    {
      action: "RefundRequested",
      fromStatus: null,
      toStatus: "T0Pending",
      actorRole: "Student",
      createdAtUtc: "2026-12-01T10:00:00Z",
    },
  ],
  ...overrides,
})

const createHandler = ({ detail = detailFor(), posts } = {}) => ({ url, method, body }) => {
  const target = String(url)
  if (method === "GET" && /\/billing\/refunds\/\d+$/.test(target)) {
    return json(detail)
  }
  if (method === "GET" && /\/billing\/refunds(\?|$)/.test(target)) {
    return json(LIST)
  }
  if (method === "GET" && target.includes("/billing/banks")) {
    return json([{ bankBin: "970416", shortName: "ACB", name: "ACB", logoKey: "" }])
  }
  if (method === "POST" && target.includes("/destination")) {
    posts?.push({ url: target, body: parseBody(body) })
    return json({ ok: true })
  }
  if (method === "POST" && target.includes("/bank-details")) {
    posts?.push({ url: target, body: parseBody(body) })
    return json({ ok: true })
  }
  if (method === "POST" && target.includes("/convert-to-wallet")) {
    posts?.push({ url: target, body: parseBody(body) })
    return json({ ok: true })
  }
  if (method === "POST" && target.includes("/withdraw")) {
    posts?.push({ url: target, body: parseBody(body) })
    return json({ ok: true })
  }
  return json({}, 404)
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

let stubs = []
let views = []

const render = (route = "/billing?tab=refunds", handler) => {
  const stub = createFetchStub(handler)
  stubs.push(stub)
  const view = renderBillingRoute({
    ui: <RefundHistoryTab />,
    route,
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

describe("RefundHistoryTab (Ticket #27D part 2)", () => {
  it("lists v2 refunds and sends the canonical status filter to the server", async () => {
    const { stub } = render("/billing?tab=refunds", createHandler())

    await waitFor(() => expect(byTestId("refund-view-501")).toBeTruthy())
    expect(document.body.textContent).toContain("RF-501")
    expect(document.body.textContent).toContain(refundsT.statuses.AwaitingDestinationChoice)
    expect(document.body.textContent).toContain(refundsT.statuses.NeedsBankCorrection)

    const filter = byTestId("refund-status-filter")
    expect(filter.querySelectorAll("option")).toHaveLength(12)

    await act(async () => {
      filter.value = "Succeeded"
      filter.dispatchEvent(new Event("change", { bubbles: true }))
    })

    await waitFor(() =>
      expect(
        stub.calls.some(
          (call) =>
            String(call.url).includes("/billing/refunds") &&
            String(call.url).includes("status=Succeeded") &&
            String(call.url).includes("pageSize=10"),
        ),
      ).toBe(true),
    )
  })

  it("deep-links ?refundId= into the drawer with stepper, bank snapshot and audit log", async () => {
    render("/billing?tab=refunds&refundId=501", createHandler())

    await waitFor(() => expect(byTestId("refund-stepper-T0")).toBeTruthy())
    const t0 = byTestId("refund-stepper-T0")
    const t1 = byTestId("refund-stepper-T1")
    const t2 = byTestId("refund-stepper-T2")
    expect(t0.getAttribute("data-state")).toBe("complete")
    expect(t1.getAttribute("data-state")).toBe("active")
    expect(t2.getAttribute("data-state")).toBe("pending")

    expect(document.body.textContent).toContain("••••1234")
    expect(document.body.textContent).toContain("NGUYEN VAN A")
    expect(byTestId("refund-audit-log")).toBeTruthy()
    expect(document.body.textContent).toContain("RefundRequested")

    const dialog = document.querySelector('[role="dialog"]')
    expect(dialog.getAttribute("aria-modal")).toBe("true")
    expect(dialog.className).toContain("dark:bg-[#1A1A1A]")
    expect(dialog.className).toContain("lg:max-w-lg")
  })

  it("closes the drawer with Escape and keeps the refund list", async () => {
    render("/billing?tab=refunds&refundId=501", createHandler())
    await waitFor(() => expect(byTestId("refund-stepper-T0")).toBeTruthy())

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
    })

    await waitFor(() => expect(byTestId("refund-stepper-T0")).toBeFalsy())
    expect(byTestId("refund-view-501")).toBeTruthy()
  })

  it("selects WalletPaidCredit with one click from AwaitingDestinationChoice", async () => {
    const posts = []
    render("/billing?tab=refunds&refundId=501", createHandler({ posts }))
    await waitFor(() => expect(byTestId("refund-instant-paid-credit")).toBeTruthy())

    await click(byTestId("refund-instant-paid-credit"))

    await waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0].body).toMatchObject({
      destinationType: "WalletPaidCredit",
    })
    await waitFor(() =>
      expect(document.body.textContent).toContain(refundsT.drawer.destinationSuccess),
    )
  })

  it("blocks a mismatched PayOS double entry and submits a valid bank transfer", async () => {
    const posts = []
    render("/billing?tab=refunds&refundId=501", createHandler({ posts }))
    await waitFor(() => expect(byTestId("refund-toggle-bank")).toBeTruthy())

    await click(byTestId("refund-toggle-bank"))
    await waitFor(() => expect(byTestId("refund-drawer-bank-970416")).toBeTruthy())
    await click(byTestId("refund-drawer-bank-970416"))

    await setValue(byTestId("refund-drawer-account"), "0123456789")
    await setValue(byTestId("refund-drawer-confirm"), "0123456788")
    await setValue(byTestId("refund-drawer-holder"), "nguyễn văn a")

    await click(byTestId("refund-drawer-bank-submit"))
    await waitFor(() => expect(byTestId("refund-drawer-error")).toBeTruthy())
    expect(byTestId("refund-drawer-error").textContent).toBe(
      refundsT.modal.accountMismatch,
    )
    expect(posts).toHaveLength(0)

    await setValue(byTestId("refund-drawer-confirm"), "0123456789")
    await click(byTestId("refund-drawer-bank-submit"))

    await waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0].body).toMatchObject({
      destinationType: "PayOsBankTransfer",
      bankBin: "970416",
      accountNumber: "0123456789",
      confirmAccountNumber: "0123456789",
      accountHolderName: "NGUYEN VAN A",
    })
  })

  it("withdraws a pre-T1 user refund request with an optional reason", async () => {
    const posts = []
    render(
      "/billing?tab=refunds&refundId=501",
      createHandler({
        detail: detailFor({ status: "PendingApproval", triggerSource: "UserRequest" }),
        posts,
      }),
    )
    await waitFor(() => expect(byTestId("refund-withdraw")).toBeTruthy())

    await setValue(byTestId("refund-withdraw-reason"), "Changed my mind")
    await click(byTestId("refund-withdraw"))

    await waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0].body).toMatchObject({ reason: "Changed my mind" })
  })

  it("hides the withdraw section for ClassCancelled refunds", async () => {
    render(
      "/billing?tab=refunds&refundId=501",
      createHandler({
        detail: detailFor({ status: "AwaitingDestinationChoice", triggerSource: "ClassCancelled" }),
      }),
    )
    await waitFor(() => expect(byTestId("refund-stepper-T0")).toBeTruthy())
    expect(byTestId("refund-withdraw")).toBeFalsy()
  })

  it("shows the NeedsBankCorrection notice without a withdraw action", async () => {
    render(
      "/billing?tab=refunds&refundId=503",
      createHandler({ detail: detailFor({ refundId: 503, refundCode: "RF-503", status: "NeedsBankCorrection" }) }),
    )
    await waitFor(() => expect(byTestId("refund-needs-bank-correction")).toBeTruthy())
    expect(document.body.textContent).toContain(refundsT.drawer.needsBankCorrectionAccessNote)
    expect(byTestId("refund-withdraw")).toBeFalsy()
    await flushBillingUpdates()
  })

  it("resubmits bank details and converts to Paid Credit from NeedsBankCorrection", async () => {
    const posts = []
    render(
      "/billing?tab=refunds&refundId=503",
      createHandler({
        detail: detailFor({
          refundId: 503,
          refundCode: "RF-503",
          status: "NeedsBankCorrection",
        }),
        posts,
      }),
    )
    await waitFor(() => expect(byTestId("refund-needs-bank-correction")).toBeTruthy())
    await waitFor(() => expect(byTestId("refund-bank-correction-picker")).toBeTruthy())
    expect(document.body.textContent).toContain(refundsT.drawer.correctionBanner)
    expect(document.body.textContent).toContain(refundsT.drawer.needsBankCorrectionAccessNote)

    // Correction mode opens the bank form by default.
    await waitFor(() => expect(byTestId("refund-drawer-bank-970416")).toBeTruthy())
    await click(byTestId("refund-drawer-bank-970416"))
    await setValue(byTestId("refund-drawer-account"), "0123456789")
    await setValue(byTestId("refund-drawer-confirm"), "0123456789")
    await setValue(byTestId("refund-drawer-holder"), "nguyễn văn a")
    await click(byTestId("refund-drawer-bank-submit"))

    await waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0].url).toContain("/refunds/503/bank-details")
    expect(posts[0].body).toMatchObject({
      bankBin: "970416",
      accountNumber: "0123456789",
      confirmAccountNumber: "0123456789",
      accountHolderName: "NGUYEN VAN A",
    })
    await waitFor(() =>
      expect(document.body.textContent).toContain(refundsT.drawer.correctionSubmitSuccess),
    )

    const convertBtn = byTestId("refund-convert-to-paid-credit")
    expect(convertBtn).toBeTruthy()
    await click(convertBtn)
    await waitFor(() => expect(posts).toHaveLength(2))
    expect(posts[1].url).toContain("/refunds/503/convert-to-wallet")
    expect(posts[1].body).toEqual({})
    await waitFor(() =>
      expect(document.body.textContent).toContain(refundsT.drawer.convertedSuccess),
    )
    await flushBillingUpdates()
  })
})
