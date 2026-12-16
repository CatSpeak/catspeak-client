// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import TeacherReadinessStrip from "./TeacherReadinessStrip"

const mocks = vi.hoisted(() => ({ navigate: vi.fn() }))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => mocks.navigate,
}))

vi.mock("@/shared/context/LanguageContext", async () => {
  const vi = (await import("@/features/billing/i18n/vi")).default
  return { useLanguage: () => ({ t: vi }) }
})

const makeOverview = (readiness = {}, extra = {}) => ({
  clawbackReceivableVnd: 0,
  readiness: {
    hasVerifiedBankAccount: true,
    hasVerifiedTaxProfile: true,
    requiresB2BInvoice: false,
    hasClawbackDebt: false,
    hasAccountFreezeOrManualHold: false,
    blockingReasons: [],
    warningReasons: [],
    ...readiness,
  },
  ...extra,
})

let container
let root

const renderStrip = (props) => {
  container = document.createElement("div")
  root = createRoot(container)
  act(() => {
    root.render(<TeacherReadinessStrip {...props} />)
  })
  return container
}

describe("TeacherReadinessStrip: 3-Gate Teacher Readiness", () => {
  beforeEach(() => mocks.navigate.mockClear())

  afterEach(() => {
    act(() => root?.unmount())
    container?.remove()
    root = null
    container = null
  })

  it("renders the three gates and routes each click cleanly", () => {
    const onSelectSubTab = vi.fn()
    const onFocusHolds = vi.fn()
    const rendered = renderStrip({
      overview: makeOverview(),
      onSelectSubTab,
      onFocusHolds,
    })

    expect(rendered.textContent).toContain("Cổng ngân hàng")
    expect(rendered.textContent).toContain("Cổng thuế")
    expect(rendered.textContent).toContain("Cổng thu hồi & tạm giữ")
    expect(rendered.textContent).toContain("Đã xác minh")

    act(() => {
      rendered
        .querySelector('[data-testid="readiness-gate-bank"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(mocks.navigate).toHaveBeenCalledWith("/setting/instructor")

    act(() => {
      rendered
        .querySelector('[data-testid="readiness-gate-tax"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(onSelectSubTab).toHaveBeenCalledWith("tax")

    act(() => {
      rendered
        .querySelector('[data-testid="readiness-gate-holds"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(onFocusHolds).toHaveBeenCalled()
  })

  it("routes the Tax Gate to B2B when a verified tax profile requires B2B invoices", () => {
    const onSelectSubTab = vi.fn()
    const rendered = renderStrip({
      overview: makeOverview({
        requiresB2BInvoice: true,
        taxpayerType: "CorporateEntity",
      }),
      onSelectSubTab,
    })
    const taxGate = rendered.querySelector('[data-testid="readiness-gate-tax"]')
    expect(taxGate.textContent).toContain("Chờ hóa đơn B2B")
    act(() => {
      taxGate.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(onSelectSubTab).toHaveBeenCalledWith("b2b")
  })

  it("derives Bank, Tax and Clawback/Hold states from readiness", () => {
    const rendered = renderStrip({
      overview: makeOverview(
        {
          hasVerifiedBankAccount: false,
          isBankInNameMismatchReview: true,
          blockingReasons: ["NAME_MISMATCH_REVIEW_OPEN"],
          hasVerifiedTaxProfile: false,
          taxVerificationStatus: "Rejected",
          hasClawbackDebt: true,
          clawbackDebtVnd: 55000,
        },
        { clawbackReceivableVnd: 55000 },
      ),
    })

    const bank = rendered.querySelector('[data-testid="readiness-gate-bank"]')
    expect(bank.textContent).toContain("Đang rà soát lệch tên")
    expect(bank.className).toContain("bg-rose-50")
    expect(bank.className).toContain("dark:bg-red-950/20")
    expect(bank.className).not.toContain("cath-red-50")
    expect(bank.className).toContain("min-h-[44px]")

    const tax = rendered.querySelector('[data-testid="readiness-gate-tax"]')
    expect(tax.textContent).toContain("Bị chặn cứng")

    const holds = rendered.querySelector('[data-testid="readiness-gate-holds"]')
    expect(holds.textContent).toContain("Có Clawback Receivable")
  })

  it("shows ManualHold and TaxPending states when no clawback debt exists", () => {
    const rendered = renderStrip({
      overview: makeOverview({
        hasVerifiedBankAccount: false,
        blockingReasons: ["BANK_CATALOG_UNSUPPORTED"],
        hasVerifiedTaxProfile: false,
        hasAccountFreezeOrManualHold: true,
      }),
    })
    expect(
      rendered.querySelector('[data-testid="readiness-gate-bank"]').textContent,
    ).toContain("Cần cập nhật")
    expect(
      rendered.querySelector('[data-testid="readiness-gate-tax"]').textContent,
    ).toContain("Chờ hồ sơ thuế")
    expect(
      rendered.querySelector('[data-testid="readiness-gate-holds"]')
        .textContent,
    ).toContain("Đang tạm giữ thủ công")
  })
})
