// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import PayoutStatementDrawer from "./PayoutStatementDrawer"
import viLocale from "../i18n/vi"

const mocks = vi.hoisted(() => ({
  queryCalls: [],
  queryResult: {
    data: null,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  },
  certificateCalls: [],
  certificatesResult: {
    data: [],
    isLoading: false,
    isError: false,
  },
  downloadCertificate: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  onClose: vi.fn(),
  writeText: vi.fn(),
}))

vi.mock("@/shared/context/LanguageContext", async () => {
  const vi = (await import("@/features/billing/i18n/vi")).default
  return { useLanguage: () => ({ t: vi }) }
})

vi.mock("react-hot-toast", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}))

vi.mock("../api/payoutsApi", () => ({
  useGetInstructorPayoutStatementQuery: (...args) => {
    mocks.queryCalls.push(args)
    return mocks.queryResult
  },
  useGetInstructorPitCertificatesQuery: (...args) => {
    mocks.certificateCalls.push(args)
    return mocks.certificatesResult
  },
  downloadInstructorPitCertificateXml: (...args) =>
    mocks.downloadCertificate(...args),
}))

const viT = viLocale.billing.payouts.statement
const viTaxReasons = viLocale.billing.payouts.tax.reasons
const viCertificates = viLocale.billing.payouts.certificates

const taxStatement = {
  payoutItemId: 11,
  payoutBatchId: 3,
  batchCode: "PB-2026-11",
  sourceType: "TaxableEarnings",
  status: "Succeeded",
  grossAmountVnd: 2500000,
  withheldPitAmountVnd: 250000,
  netAmountVnd: 2250000,
  withholdingExemptionReason: null,
  taxPeriodMonth: "2026-11",
  taxPeriodQuarter: "2026-Q4",
  bankBin: "970436",
  bankShortName: "VCB",
  accountNumberLast4: "1234",
  accountHolderNameNormalized: "NGUYEN VAN A",
  payOsReference: "FT-2026-000111",
  pitCertificateNumber: "03/TNCN - CT/2026T - 0000042",
  pitCertificateStatus: "Issued",
  paymentTimestampUtc: "2026-11-30T03:00:00Z",
  createdAtUtc: "2026-11-29T03:00:00Z",
  accountNumber: "0123456789",
}

const depositStatement = {
  ...taxStatement,
  payoutItemId: 12,
  sourceType: "TeacherDepositRefund",
  grossAmountVnd: 500000,
  withheldPitAmountVnd: 0,
  netAmountVnd: 500000,
  withholdingExemptionReason: "NonTaxableDepositReturn",
  pitCertificateNumber: null,
  pitCertificateStatus: null,
}

let container
let root

const renderDrawer = (props = {}) => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(
      <PayoutStatementDrawer
        payoutItemId={11}
        isTeacher
        onClose={mocks.onClose}
        {...props}
      />,
    )
  })
  return container
}

const click = async (element) => {
  await act(async () => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()
  })
}

describe("PayoutStatementDrawer", () => {
  beforeEach(() => {
    mocks.queryCalls = []
    mocks.queryResult = {
      data: null,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }
    mocks.certificateCalls = []
    mocks.certificatesResult = { data: [], isLoading: false, isError: false }
    mocks.downloadCertificate.mockReset()
    mocks.downloadCertificate.mockResolvedValue(undefined)
    Object.defineProperty(document, "execCommand", {
      value: undefined,
      configurable: true,
      writable: true,
    })
    mocks.toastSuccess.mockReset()
    mocks.toastError.mockReset()
    mocks.onClose.mockReset()
    mocks.writeText.mockReset()
    mocks.writeText.mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: mocks.writeText },
      configurable: true,
    })
  })

  afterEach(() => {
    act(() => root?.unmount())
    container?.remove()
    root = null
    container = null
    document.body.innerHTML = ""
  })

  it("renders masked bank account, 03/TNCN certificate and never the plaintext account", () => {
    mocks.queryResult.data = taxStatement
    renderDrawer()

    expect(mocks.queryCalls[0]).toEqual([11, { skip: false }])
    const dialog = document.body.querySelector('[role="dialog"]')
    expect(dialog).toBeTruthy()
    expect(dialog.getAttribute("aria-modal")).toBe("true")
    const bodyText = document.body.textContent
    expect(bodyText).toContain("••••1234")
    expect(bodyText).not.toContain("0123456789")
    expect(bodyText).toContain("PB-2026-11")
    expect(bodyText).toContain("VCB · 970436")
    expect(bodyText).toContain("2.500.000")
    expect(bodyText).toContain("250.000")
    expect(bodyText).toContain("2.250.000")
    expect(bodyText).toContain("03/TNCN - CT/2026T - 0000042")
    expect(bodyText).toContain(viT.certificateStatuses.Issued)
    expect(bodyText).toContain(viT.certificateNumber)
    expect(document.body.querySelector('[data-testid="statement-certificate"]')).toBeTruthy()
    expect(mocks.certificateCalls[0]).toEqual([undefined, { skip: false }])
  })

  it("shows 0% PIT NonTaxableDepositReturn notice for TeacherDepositRefund", () => {
    mocks.queryResult.data = depositStatement
    renderDrawer({ payoutItemId: 12 })

    const notice = document.body.querySelector('[data-testid="statement-deposit-notice"]')
    expect(notice).toBeTruthy()
    expect(notice.textContent).toContain(
      `0% PIT · ${viTaxReasons.NonTaxableDepositReturn}`,
    )
    expect(notice.textContent).toContain(viT.depositZeroPitNote)
    expect(
      document.body.querySelector('[data-testid="statement-zero-pit-badge"]').textContent,
    ).toContain("0% PIT")
    expect(document.body.querySelector('[data-testid="statement-certificate"]')).toBeNull()
  })

  it("shows actionable status hint banners for exception statuses", () => {
    mocks.queryResult.data = { ...taxStatement, status: "NameMismatchReview" }
    renderDrawer()

    const hint = document.body.querySelector('[data-testid="statement-status-hint"]')
    expect(hint).toBeTruthy()
    expect(hint.textContent).toContain(viT.statusHints.NameMismatchReview)
  })

  it.each([
    ["NeedsBankUpdate", viT.statusHints.NeedsBankUpdate],
    ["DisbursementException", viT.statusHints.DisbursementException],
  ])("shows the %s status hint banner", (status, hintText) => {
    mocks.queryResult.data = { ...taxStatement, status }
    renderDrawer()

    const hint = document.body.querySelector('[data-testid="statement-status-hint"]')
    expect(hint).toBeTruthy()
    expect(hint.textContent).toContain(hintText)
  })

  it("copies the PayOS reference and toasts success", async () => {
    mocks.queryResult.data = taxStatement
    renderDrawer()

    const copyBtn = document.body.querySelector('[data-testid="copy-payos-reference"]')
    expect(copyBtn).toBeTruthy()
    expect(copyBtn.getAttribute("aria-label")).toBe(viT.copyReference)
    await click(copyBtn)

    expect(mocks.writeText).toHaveBeenCalledWith("FT-2026-000111")
    expect(mocks.toastSuccess).toHaveBeenCalledWith(viT.copied)
  })

  it("falls back to execCommand copy when the clipboard API is unavailable", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: undefined,
      configurable: true,
    })
    const execCommand = vi.fn(() => true)
    Object.defineProperty(document, "execCommand", {
      value: execCommand,
      configurable: true,
      writable: true,
    })
    mocks.queryResult.data = taxStatement
    renderDrawer()

    await click(document.body.querySelector('[data-testid="copy-payos-reference"]'))

    expect(execCommand).toHaveBeenCalledWith("copy")
    expect(mocks.toastSuccess).toHaveBeenCalledWith(viT.copied)
    expect(mocks.toastError).not.toHaveBeenCalled()
    expect(document.querySelectorAll("textarea")).toHaveLength(0)
  })

  it("shows an error toast when both clipboard APIs fail", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: undefined,
      configurable: true,
    })
    Object.defineProperty(document, "execCommand", {
      value: vi.fn(() => false),
      configurable: true,
      writable: true,
    })
    mocks.queryResult.data = taxStatement
    renderDrawer()

    await click(document.body.querySelector('[data-testid="copy-payos-reference"]'))

    expect(mocks.toastError).toHaveBeenCalledWith(viT.copyError)
    expect(mocks.toastSuccess).not.toHaveBeenCalled()
    expect(document.querySelectorAll("textarea")).toHaveLength(0)
  })

  it("downloads the matching active certificate XML from the drawer", async () => {
    const activeCert = {
      id: 501,
      payoutItemId: 11,
      seriesSymbol: "CT/2026T",
      sequentialNumber: 42,
      status: "Signed",
    }
    mocks.queryResult.data = taxStatement
    mocks.certificatesResult.data = [
      { ...activeCert, id: 500, status: "Replaced" },
      activeCert,
    ]
    renderDrawer()

    const downloadBtn = document.body.querySelector(
      '[data-testid="statement-download-certificate"]',
    )
    expect(downloadBtn).toBeTruthy()
    expect(downloadBtn.textContent).toContain(viT.downloadXml)
    await click(downloadBtn)

    expect(mocks.downloadCertificate).toHaveBeenCalledWith(501, activeCert)
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      viCertificates.downloadSuccess,
    )
  })

  it("closes on Escape key and on the accessible close button", async () => {
    mocks.queryResult.data = taxStatement
    renderDrawer()

    const closeBtn = document.body.querySelector(`button[aria-label="${viT.close}"]`)
    expect(closeBtn).toBeTruthy()
    await click(closeBtn)
    expect(mocks.onClose).toHaveBeenCalledTimes(1)

    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
    })
    expect(mocks.onClose).toHaveBeenCalledTimes(2)
  })

  it("skips the query and renders nothing for non-teachers or empty ids", () => {
    mocks.queryResult.data = taxStatement
    renderDrawer({ isTeacher: false })

    expect(mocks.queryCalls[0]).toEqual([11, { skip: true }])
    expect(mocks.certificateCalls[0]).toEqual([undefined, { skip: true }])
    expect(document.body.querySelector('[role="dialog"]')).toBeNull()

    act(() => {
      root.render(
        <PayoutStatementDrawer payoutItemId={null} isTeacher onClose={mocks.onClose} />,
      )
    })
    expect(mocks.queryCalls[1]).toEqual([null, { skip: true }])
    expect(document.body.querySelector('[role="dialog"]')).toBeNull()
  })

  it("shows the error state and retries the query", async () => {
    mocks.queryResult.isError = true
    renderDrawer()

    const alert = document.body.querySelector('[role="alert"]')
    expect(alert).toBeTruthy()
    expect(alert.textContent).toContain(viT.error)
    const retryBtn = [...document.body.querySelectorAll("button")].find((button) =>
      button.textContent.includes(viT.retry),
    )
    await click(retryBtn)
    expect(mocks.queryResult.refetch).toHaveBeenCalled()
  })
})
