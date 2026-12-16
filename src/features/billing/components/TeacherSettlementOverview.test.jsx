// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import TeacherSettlementOverview from "./TeacherSettlementOverview"

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  createOnDemand: vi.fn(),
  cancelOnDemand: vi.fn(),
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => mocks.navigate,
}))

vi.mock("@/shared/context/LanguageContext", async () => {
  const vi = (await import("@/features/billing/i18n/vi")).default
  return { useLanguage: () => ({ t: vi }) }
})

vi.mock("../api/payoutsApi", () => ({
  useCreateOnDemandPayoutMutation: () => [
    mocks.createOnDemand,
    { isLoading: false },
  ],
  useCancelOnDemandPayoutMutation: () => [
    mocks.cancelOnDemand,
    { isLoading: false },
  ],
}))

const makeOverview = (overrides = {}) => ({
  heldBalanceVnd: 300000,
  availableBalanceVnd: 250000,
  lockedForPayoutVnd: 50000,
  clawbackReceivableVnd: 0,
  teacherDepositRefundableVnd: 45000,
  teacherDepositLockedForPayoutVnd: 5000,
  allowOnDemandPayout: true,
  minBatchPayoutVnd: 200000,
  minDepositRefundVnd: 10000,
  scheduleFrequency: "Monthly",
  cutoffTimeLocal: "09:00",
  nextScheduledCutoffUtc: "2026-12-31T02:00:00Z",
  nextOnDemandEligibleAtUtc: null,
  hasActiveOnDemandTaxable: false,
  hasActiveOnDemandDeposit: false,
  readiness: {},
  activeHolds: [],
  recentPayoutItems: [],
  ...overrides,
})

const holdItem = {
  id: 77,
  sourceType: "TeacherDepositRefund",
  grossAmountVnd: 45000,
  withheldPitAmountVnd: 0,
  netAmountVnd: 45000,
  bankShortName: "VCB",
  accountNumberLast4: "1234",
  auditSeverity: "Clean",
  status: "PendingApproval",
  createdAtUtc: "2026-12-01T01:00:00Z",
  canSelfCancel: true,
  failureReason: null,
  auditChecklist: { checks: [] },
}

let container
let root

const renderOverview = (props = {}) => {
  container = document.createElement("div")
  root = createRoot(container)
  act(() => {
    root.render(
      <TeacherSettlementOverview overview={makeOverview()} {...props} />,
    )
  })
  return container
}

const click = async (element) => {
  await act(async () => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    await Promise.resolve()
    await Promise.resolve()
  })
}

describe("TeacherSettlementOverview: Ticket #31 settlement surface", () => {
  beforeEach(() => {
    mocks.navigate.mockClear()
    mocks.createOnDemand.mockReset()
    mocks.cancelOnDemand.mockReset()
    mocks.createOnDemand.mockReturnValue({
      unwrap: () => Promise.resolve({}),
    })
    mocks.cancelOnDemand.mockReturnValue({
      unwrap: () => Promise.resolve({}),
    })
  })

  afterEach(() => {
    act(() => root?.unmount())
    container?.remove()
    root = null
    container = null
  })

  it("renders Held with an expandable activeHolds breakdown and release dates", async () => {
    const rendered = renderOverview({
      overview: makeOverview({
        heldBalanceVnd: 320000,
        activeHolds: [
          {
            id: 1,
            classId: 88,
            classEnrollmentId: 909,
            netAmountVnd: 160000,
            status: "Frozen",
            frozenReason: "ManualHold: compliance review",
            releaseAtUtc: "2026-12-20T03:00:00Z",
          },
          {
            id: 2,
            classId: 99,
            classEnrollmentId: 1001,
            netAmountVnd: 160000,
            status: "Held",
            frozenReason: null,
            releaseAtUtc: "2026-12-22T03:00:00Z",
          },
        ],
      }),
    })

    expect(rendered.textContent).toContain("320.000")
    expect(rendered.querySelector('[data-testid="holds-breakdown"]')).toBeNull()

    await click(rendered.querySelector('[data-testid="toggle-holds"]'))

    const breakdown = rendered.querySelector('[data-testid="holds-breakdown"]')
    expect(breakdown).toBeTruthy()
    expect(breakdown.textContent).toContain("#88")
    expect(breakdown.textContent).toContain("#909")
    expect(breakdown.textContent).toContain("160.000")
    expect(breakdown.textContent).toContain("Đang đóng băng")
    expect(breakdown.textContent).toContain("Tạm giữ thủ công")
    expect(breakdown.querySelectorAll("li")).toHaveLength(2)
  })

  it("shows the ClawbackReceivable deficit banner with exact VND debt", () => {
    const rendered = renderOverview({
      overview: makeOverview({ clawbackReceivableVnd: 55000 }),
    })
    const banner = rendered.querySelector('[data-testid="clawback-banner"]')
    expect(banner).toBeTruthy()
    expect(banner.textContent).toContain("55.000 ₫")
    expect(banner.querySelector(".tabular-nums")).toBeTruthy()
    expect(banner.textContent).toContain("bù trừ")
    expect(banner.textContent).toContain("bị chặn")
  })

  it("renders the segregated TeacherDepositRefundable card with 0% PIT and minimum", () => {
    const rendered = renderOverview()
    const card = rendered.querySelector('[data-testid="deposit-card"]')
    expect(card).toBeTruthy()
    expect(card.textContent).toContain("PIT 0%")
    expect(card.textContent).toContain("45.000 ₫")
    expect(card.textContent).toContain("10.000 ₫")
    expect(card.textContent).toContain("5.000 ₫")
    expect(card.textContent).toContain("thu nhập chịu thuế")
    expect(card.textContent).toContain("không chịu thuế")
  })

  it("opens an on-demand confirmation modal and sends only sourceType", async () => {
    const rendered = renderOverview()
    expect(rendered.textContent).toContain("09:00")
    expect(rendered.textContent).toContain("Hàng tháng")

    await click(rendered.querySelector('[data-testid="on-demand-taxable"]'))
    const modal = rendered.querySelector('[data-testid="on-demand-modal"]')
    expect(modal).toBeTruthy()
    expect(modal.textContent).toContain("không gửi số tiền nào")

    await click(rendered.querySelector('[data-testid="confirm-on-demand"]'))

    expect(mocks.createOnDemand).toHaveBeenCalledTimes(1)
    expect(mocks.createOnDemand).toHaveBeenCalledWith({
      sourceType: "TaxableEarnings",
    })
    const payload = mocks.createOnDemand.mock.calls[0][0]
    expect(Object.keys(payload)).toEqual(["sourceType"])
    expect(rendered.querySelector('[data-testid="on-demand-modal"]')).toBeNull()
    expect(rendered.textContent).toContain("Đã tạo yêu cầu chi trả")
  })

  it("shows the cooldown indicator and disables on-demand while cooling down", () => {
    const rendered = renderOverview({
      overview: makeOverview({
        nextOnDemandEligibleAtUtc: "2099-01-01T00:00:00Z",
      }),
    })
    expect(
      rendered.querySelector('[data-testid="on-demand-cooldown"]').textContent,
    ).toContain("Đang trong thời gian chờ")
    expect(
      rendered.querySelector('[data-testid="on-demand-taxable"]').disabled,
    ).toBe(true)
    expect(
      rendered.querySelector('[data-testid="on-demand-deposit"]').disabled,
    ).toBe(true)
  })

  it("renders payout items with audit, masked bank and self-cancel for canSelfCancel", async () => {
    const rendered = renderOverview({
      itemsPage: { items: [holdItem], page: 1, pageSize: 10, totalCount: 1 },
    })
    const section = rendered.querySelector('[data-testid="payout-items-section"]')
    expect(section.textContent).toContain("Hoàn tiền cọc giảng viên")
    expect(section.textContent).toContain("45.000")
    expect(section.textContent).toContain("••••1234")
    expect(section.textContent).toContain("Đạt")
    expect(section.textContent).toContain("Chờ duyệt")

    await click(section.querySelector('[data-testid="self-cancel-77"]'))
    const modal = rendered.querySelector('[data-testid="cancel-modal"]')
    expect(modal).toBeTruthy()
    expect(modal.textContent).toContain("KHÔNG bị tiêu tốn")
    expect(modal.textContent).toContain("không tiêu tốn thời gian chờ")

    await click(rendered.querySelector('[data-testid="confirm-cancel"]'))
    expect(mocks.cancelOnDemand).toHaveBeenCalledWith({
      itemId: 77,
      reason: null,
    })
    expect(rendered.querySelector('[data-testid="cancel-modal"]')).toBeNull()
    expect(rendered.textContent).toContain("Đã hủy yêu cầu chi trả")
  })

  it("invokes onViewStatement when the Statement button is clicked", async () => {
    const onViewStatement = vi.fn()
    const rendered = renderOverview({
      itemsPage: { items: [holdItem], page: 1, pageSize: 10, totalCount: 1 },
      onViewStatement,
    })
    const button = rendered.querySelector('[data-testid="view-statement-77"]')
    expect(button).toBeTruthy()
    expect(button.textContent).toContain("Sao kê")
    await click(button)
    expect(onViewStatement).toHaveBeenCalledWith(77)
  })

  it("hides self-cancel when canSelfCancel is false and shows failure reasons", () => {
    const rendered = renderOverview({
      overview: makeOverview({ allowOnDemandPayout: false }),
      itemsPage: {
        items: [
          {
            ...holdItem,
            id: 78,
            sourceType: "TaxableEarnings",
            auditSeverity: "HardBlock",
            status: "AuditBlocked",
            canSelfCancel: false,
            failureReason: "CLAWBACK_RECEIVABLE_OUTSTANDING",
            auditChecklist: {
              checks: [
                { passed: false, severity: "HardBlock", detail: "Bank mismatch" },
              ],
            },
          },
        ],
        page: 1,
        pageSize: 10,
        totalCount: 1,
      },
    })
    expect(rendered.querySelector('[data-testid="self-cancel-78"]')).toBeNull()
    expect(rendered.textContent).toContain("CLAWBACK_RECEIVABLE_OUTSTANDING")
    expect(rendered.textContent).toContain("Bank mismatch")
    expect(rendered.textContent).toContain("Chặn cứng")
    expect(rendered.textContent).toContain("Chính sách hiện hành không cho phép")
  })
})
