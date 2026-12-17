// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import TeacherPitCertificatesPanel from "../components/TeacherPitCertificatesPanel"
import viLocale from "../i18n/vi"

const mocks = vi.hoisted(() => ({
  calls: [],
  result: {
    data: [],
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  },
  download: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock("@/shared/context/LanguageContext", async () => {
  const vi = (await import("@/features/billing/i18n/vi")).default
  return { useLanguage: () => ({ t: vi }) }
})

vi.mock("react-hot-toast", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}))

vi.mock("../api/payoutsApi", () => ({
  useGetInstructorPitCertificatesQuery: (...args) => {
    mocks.calls.push(args)
    return mocks.result
  },
  downloadInstructorPitCertificateXml: (...args) => mocks.download(...args),
}))

const ct = viLocale.billing.payouts.certificates

const signedCert = {
  id: 501,
  payoutItemId: 11,
  formSymbol: "03/TNCN",
  seriesSymbol: "CT/2026T",
  sequentialNumber: 1,
  taxPeriodMonth: "2026-11",
  taxPeriodQuarter: "2026-Q4",
  taxYear: 2026,
  grossIncomeVnd: 2500000,
  withheldPitVnd: 250000,
  netPaidVnd: 2250000,
  status: "Signed",
  signerFullName: "Nguyen Van Ky",
  signedAtUtc: "2026-12-01T03:04:05Z",
  issuedAtUtc: "2026-11-30T03:00:00Z",
  replacementOfCertId: null,
  replacedByCertificateId: null,
}

const replacedCert = {
  id: 500,
  payoutItemId: 10,
  formSymbol: "03/TNCN",
  seriesSymbol: "CT/2026T",
  sequentialNumber: 2,
  taxPeriodMonth: "2026-10",
  taxPeriodQuarter: "2026-Q4",
  taxYear: 2026,
  grossIncomeVnd: 1200000,
  withheldPitVnd: 120000,
  netPaidVnd: 1080000,
  status: "Replaced",
  signerFullName: null,
  signedAtUtc: null,
  issuedAtUtc: "2026-10-31T03:00:00Z",
  replacementOfCertId: 499,
  replacedByCertificateId: 501,
}

let container
let root

const render = () => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(<TeacherPitCertificatesPanel />)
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

const selectYear = async (select, value) => {
  await act(async () => {
    const descriptor = Object.getOwnPropertyDescriptor(
      HTMLSelectElement.prototype,
      "value",
    )
    if (descriptor?.set) {
      descriptor.set.call(select, value)
    } else {
      select.value = value
    }
    select.dispatchEvent(new Event("change", { bubbles: true }))
  })
}

describe("TeacherPitCertificatesPanel", () => {
  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.calls = []
    mocks.result = {
      data: [],
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn(),
    }
    mocks.download.mockReset()
    mocks.download.mockResolvedValue(undefined)
    mocks.toastSuccess.mockReset()
    mocks.toastError.mockReset()
  })

  afterEach(() => {
    act(() => root?.unmount())
    container?.remove()
    root = null
    container = null
    document.body.innerHTML = ""
  })

  it("renders certificate code, amounts, signed metadata and status badges", () => {
    mocks.result.data = [signedCert, replacedCert]
    const rendered = render()

    const text = rendered.textContent
    expect(text).toContain(ct.title)
    expect(text).toContain("03/TNCN · CT/2026T · 0000001")
    expect(text).toContain("03/TNCN · CT/2026T · 0000002")
    expect(text).toContain("2026-11 · 2026-Q4")
    expect(text).toContain("2.500.000")
    expect(text).toContain("250.000")
    expect(text).toContain("2.250.000")
    expect(text).toContain(ct.columns.certificate)

    const signedBadges = rendered.querySelectorAll(
      '[data-testid="pit-certificate-status-Signed"]',
    )
    expect(signedBadges.length).toBeGreaterThan(0)
    expect(signedBadges[0].textContent).toContain(ct.statuses.Signed)
    const replacedBadges = rendered.querySelectorAll(
      '[data-testid="pit-certificate-status-Replaced"]',
    )
    expect(replacedBadges.length).toBeGreaterThan(0)
    expect(replacedBadges[0].textContent).toContain(ct.statuses.Replaced)
    expect(text).toContain(`${ct.signedBy}: Nguyen Van Ky`)
    expect(rendered.querySelector('[data-testid="pit-certificate-replaces"]').textContent).toContain(
      `${ct.replacesCert} #499`,
    )
    expect(
      rendered.querySelector('[data-testid="pit-certificate-replaced-by"]').textContent,
    ).toContain(`${ct.replacedByCert} #501`)
  })

  it("refetches by tax year when the year filter changes", async () => {
    const rendered = render()
    expect(mocks.calls[0]).toEqual([undefined])

    const select = rendered.querySelector('[data-testid="pit-certificates-year-filter"]')
    expect(select.options.length).toBe(5)
    await selectYear(select, "2026")

    expect(mocks.calls.at(-1)).toEqual([{ taxYear: 2026 }])
    expect(rendered.querySelector('[data-testid="pit-certificates-empty"]')).toBeTruthy()
  })

  it("downloads certificate XML and toasts success or failure", async () => {
    mocks.result.data = [signedCert]
    const rendered = render()

    const downloadBtn = rendered.querySelector(
      '[data-testid="pit-certificate-download-501"]',
    )
    expect(downloadBtn).toBeTruthy()
    expect(downloadBtn.textContent).toContain(ct.downloadXml)
    await click(downloadBtn)

    expect(mocks.download).toHaveBeenCalledWith(501, signedCert)
    expect(mocks.toastSuccess).toHaveBeenCalledWith(ct.downloadSuccess)

    mocks.download.mockRejectedValueOnce(new Error("download failed"))
    await click(rendered.querySelector('[data-testid="pit-certificate-download-501"]'))
    expect(mocks.toastError).toHaveBeenCalledWith(ct.downloadError)
  })

  it("shows the error state and retries the query", async () => {
    mocks.result.isError = true
    const rendered = render()

    const alert = rendered.querySelector('[data-testid="pit-certificates-error"]')
    expect(alert).toBeTruthy()
    expect(alert.textContent).toContain(ct.loadError)
    const retryBtn = [...rendered.querySelectorAll("button")].find((button) =>
      button.textContent.includes(ct.retry),
    )
    await click(retryBtn)
    expect(mocks.result.refetch).toHaveBeenCalled()
  })

  it("uses the dedicated refresh label on the header refresh button", async () => {
    const rendered = render()
    const refreshBtn = [...rendered.querySelectorAll("button")].find((button) =>
      button.textContent.includes(ct.refresh),
    )
    expect(refreshBtn).toBeTruthy()
    expect(refreshBtn.textContent).not.toContain(ct.retry)
    await click(refreshBtn)
    expect(mocks.result.refetch).toHaveBeenCalled()
  })

  it("renders the Pending status badge", () => {
    mocks.result.data = [
      {
        ...signedCert,
        id: 502,
        status: "Pending",
        signedAtUtc: null,
      },
    ]
    const rendered = render()
    const badge = rendered.querySelector(
      '[data-testid="pit-certificate-status-Pending"]',
    )
    expect(badge).toBeTruthy()
    expect(badge.textContent).toContain(ct.statuses.Pending)
    expect(badge.className).toContain("amber")
  })
})
