// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import TeacherB2BInvoicesPanel, {
  isSafeHttpsInvoiceLookupUrl,
} from "./TeacherB2BInvoicesPanel"

const mocks = vi.hoisted(() => ({
  invoices: [],
  profileOverview: null,
  submitInvoice: null,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      billing: {
        payouts: {
          b2b: {
            title: "B2B e-invoices",
            subtitle: "Submit the e-invoice for each payout period.",
            refresh: "Refresh",
            loadError: "Could not load your B2B e-invoices",
            retry: "Try again",
            empty: "No B2B e-invoices submitted yet.",
            columns: {
              period: "Period",
              series: "Series",
              grossAmount: "Gross amount",
            },
            reviewNote: "Reviewer note",
            openLookup: "Open the tax authority lookup",
            formTitle: "Submit a B2B e-invoice",
            businessOnlyNotice:
              "B2B e-invoices are available for verified businesses.",
            invalidPeriod: "The payout period is invalid.",
            invoiceNumberRequired: "Enter the invoice number.",
            invalidGrossAmount: "Enter a gross amount greater than 0.",
            lookupUrlInvalid: "The lookup URL must be a public https:// link.",
            pdfRequired: "Attach the invoice PDF.",
            submit: "Submit invoice",
            submitting: "Submitting...",
            submitSuccess: "The B2B e-invoice was submitted.",
            submitError: "Could not submit the B2B e-invoice.",
            fields: {
              payoutPeriodYear: "Payout year",
              payoutPeriodMonth: "Payout month",
              invoiceNumber: "Invoice number",
              invoiceSeries: "Invoice series",
              grossAmountVnd: "Gross amount (VND)",
              invoiceLookupUrl: "Lookup URL (https)",
              pdf: "Invoice PDF",
              xml: "Invoice XML (optional)",
            },
            statuses: {
              Submitted: "Submitted",
              NeedsInfo: "Needs more information",
              ReadyForAdminVerify: "Ready for admin verification",
              Verified: "Verified",
              Rejected: "Rejected",
            },
          },
        },
      },
    },
  }),
}))

vi.mock("../api/payoutsApi", () => ({
  useGetInstructorTaxProfileQuery: () => ({
    data: mocks.profileOverview,
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: () => {},
  }),
  useGetInstructorB2BInvoicesQuery: () => ({
    data: mocks.invoices,
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: () => {},
  }),
  useSubmitInstructorB2BInvoiceMutation: () => [
    mocks.submitInvoice,
    { isLoading: false },
  ],
}))

const SAFE_LOOKUP = "https://tracuuhoadon.gdt.gov.vn/search"

let container
let root

const render = () => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(<TeacherB2BInvoicesPanel />)
  })
  return container
}

const setInputValue = (input, value) => {
  const descriptor = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )
  descriptor.set.call(input, value)
  input.dispatchEvent(new Event("input", { bubbles: true }))
}

const setFileInput = (input, file) => {
  Object.defineProperty(input, "files", {
    value: [file],
    configurable: true,
  })
  input.dispatchEvent(new Event("change", { bubbles: true }))
}

describe("isSafeHttpsInvoiceLookupUrl (Ticket #30)", () => {
  it("rejects every ambiguous or non-https lookup URL", () => {
    const rejected = [
      "javascript:alert(1)",
      "//evil.com",
      "\\evil",
      "http://invoice.vn",
      "https://127.0.0.1./a",
      "https://evil.local",
      "https://evil.internal/",
      "https://a.localhost/inv",
      "https://user:pass@invoice.vn/",
      "https://invoice.vn:8443/",
      "data:text/html,<script>",
      "",
      null,
      undefined,
      "https://",
    ]

    for (const candidate of rejected) {
      expect(
        isSafeHttpsInvoiceLookupUrl(candidate),
        `expected ${String(candidate)} to be rejected`,
      ).toBe(false)
    }
  })

  it("allows the public tax-authority lookup link", () => {
    expect(isSafeHttpsInvoiceLookupUrl(SAFE_LOOKUP)).toBe(true)
  })
})

describe("TeacherB2BInvoicesPanel (Ticket #30)", () => {
  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.invoices = []
    mocks.profileOverview = {
      currentProfile: {
        taxpayerType: "HouseholdBusiness",
        verificationStatus: "Verified",
      },
    }
    mocks.submitInvoice = vi.fn(() => ({
      unwrap: () => Promise.resolve({}),
    }))
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
    document.body.innerHTML = ""
  })

  it("only renders an https lookup link for a validated invoice URL", () => {
    mocks.invoices = [
      {
        invoiceId: 1,
        invoiceNumber: "HD-0001",
        payoutPeriodYear: 2026,
        payoutPeriodMonth: 3,
        grossAmountVnd: 1000000,
        invoiceLookupUrl: "javascript:alert(1)",
        status: "Submitted",
      },
      {
        invoiceId: 2,
        invoiceNumber: "HD-0002",
        payoutPeriodYear: 2026,
        payoutPeriodMonth: 3,
        grossAmountVnd: 1000000,
        invoiceLookupUrl: "//evil.com",
        status: "Submitted",
      },
      {
        invoiceId: 3,
        invoiceNumber: "HD-0003",
        payoutPeriodYear: 2026,
        payoutPeriodMonth: 3,
        grossAmountVnd: 1000000,
        invoiceLookupUrl: "https://evil.local",
        status: "Submitted",
      },
      {
        invoiceId: 4,
        invoiceNumber: "HD-0004",
        payoutPeriodYear: 2026,
        payoutPeriodMonth: 3,
        grossAmountVnd: 1000000,
        invoiceLookupUrl: SAFE_LOOKUP,
        status: "Verified",
      },
    ]

    const rendered = render()

    const links = [...rendered.querySelectorAll("a")]
    expect(links).toHaveLength(1)
    expect(links[0].getAttribute("href")).toBe(SAFE_LOOKUP)
    expect(links[0].getAttribute("target")).toBe("_blank")
    expect(links[0].getAttribute("rel")).toBe("noopener noreferrer")

    expect(rendered.textContent).toContain("HD-0001")
    expect(rendered.textContent).toContain("HD-0004")
    expect(rendered.textContent).toContain("Verified")
  })

  it("submits the B2B e-invoice as FormData with the expected fields", async () => {
    const rendered = render()

    const invoiceNumber = rendered.querySelector("#b2b-invoiceNumber")
    const invoiceSeries = rendered.querySelector("#b2b-invoiceSeries")
    const grossAmount = rendered.querySelector("#b2b-grossAmountVnd")
    const lookupUrl = rendered.querySelector("#b2b-invoiceLookupUrl")
    const pdfInput = rendered.querySelector("#b2b-pdf")

    expect(invoiceNumber).toBeTruthy()
    expect(pdfInput).toBeTruthy()

    const pdfFile = new File(["%PDF-1.4"], "invoice.pdf", {
      type: "application/pdf",
    })

    act(() => {
      setInputValue(invoiceNumber, "HD-0009")
      setInputValue(invoiceSeries, "C26TAA")
      setInputValue(grossAmount, "1500000")
      setInputValue(lookupUrl, SAFE_LOOKUP)
      setFileInput(pdfInput, pdfFile)
    })

    const form = invoiceNumber.closest("form")
    await act(async () => {
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      )
    })

    expect(mocks.submitInvoice).toHaveBeenCalledTimes(1)
    const body = mocks.submitInvoice.mock.calls[0][0]
    expect(body instanceof FormData).toBe(true)
    expect(body.get("payoutPeriodMonth")).toBe("1")
    expect(body.get("invoiceNumber")).toBe("HD-0009")
    expect(body.get("invoiceSeries")).toBe("C26TAA")
    expect(body.get("grossAmountVnd")).toBe("1500000")
    expect(body.get("invoiceLookupUrl")).toBe(SAFE_LOOKUP)
    expect(body.get("pdf")).toBe(pdfFile)
    expect(body.get("xml")).toBeNull()
    expect(rendered.textContent).toContain("The B2B e-invoice was submitted.")
  })
})
