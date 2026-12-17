// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import PayoutsTab from "./PayoutsTab"

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  isTeacher: true,
  overviewCalls: [],
  itemsCalls: [],
  statementCalls: [],
  statementResult: {
    data: null,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  },
  overviewResult: {
    data: null,
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  },
  itemsResult: {
    data: { items: [], page: 1, pageSize: 10, totalCount: 0 },
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  },
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => mocks.navigate,
}))

vi.mock("@/features/courses/components/RoleSwitcher", () => ({
  default: () => ({ isTeacher: mocks.isTeacher }),
  useRoleOverride: () => ({ isTeacher: mocks.isTeacher }),
}))

vi.mock("@/shared/context/LanguageContext", async () => {
  const billingVi = (await import("@/features/billing/i18n/vi")).default
  return {
    useLanguage: () => ({
      t: {
        billing: {
          ...billingVi.billing,
          payouts: {
            ...billingVi.billing.payouts,
            subTabs: {
              payouts: "Payouts",
              tax: "Tax profile",
              b2b: "B2B invoices",
            },
            subTabsLabel: "Payout sections",
            statuses: { Succeeded: "Succeeded" },
            tax: { title: "Tax profile & 08/CK-TNCN" },
            b2b: { title: "B2B e-invoices" },
          },
        },
      },
    }),
  }
})

vi.mock("../api/payoutsApi", () => ({
  useGetInstructorPayoutOverviewQuery: (...args) => {
    mocks.overviewCalls.push(args)
    return mocks.overviewResult
  },
  useGetInstructorPayoutItemsQuery: (...args) => {
    mocks.itemsCalls.push(args)
    return mocks.itemsResult
  },
  useGetInstructorPayoutStatementQuery: (...args) => {
    mocks.statementCalls.push(args)
    return mocks.statementResult
  },
  useCreateOnDemandPayoutMutation: () => [vi.fn(), { isLoading: false }],
  useCancelOnDemandPayoutMutation: () => [vi.fn(), { isLoading: false }],
  useGetInstructorTaxProfileQuery: () => ({
    data: null,
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: () => {},
  }),
  useSubmitInstructorTaxProfileMutation: () => [() => {}, { isLoading: false }],
  useUploadTaxCommitmentDocumentMutation: () => [() => {}, { isLoading: false }],
  useLazyGetInstructorTaxPreviewQuery: () => [() => {}, { isFetching: false }],
  useGetInstructorB2BInvoicesQuery: () => ({
    data: [],
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: () => {},
  }),
  useSubmitInstructorB2BInvoiceMutation: () => [() => {}, { isLoading: false }],
  useGetInstructorPitCertificatesQuery: () => ({
    data: [],
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: () => {},
  }),
  downloadInstructorPitCertificateXml: vi.fn(),
}))

const payoutItem = {
  id: 77,
  sourceType: "TaxableEarnings",
  grossAmountVnd: 1000000,
  withheldPitAmountVnd: 100000,
  netAmountVnd: 900000,
  bankShortName: "VCB",
  accountNumberLast4: "1234",
  auditSeverity: "Clean",
  status: "Succeeded",
  createdAtUtc: "2026-11-01T01:00:00Z",
  canSelfCancel: false,
  auditChecklist: { checks: [] },
}

let activeRoot
let activeContainer

const render = () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  activeRoot = root
  activeContainer = container
  act(() => {
    root.render(<PayoutsTab />)
  })
  return container
}

const clickByText = (container, text) => {
  const button = [...container.querySelectorAll("button")].find((item) =>
    item.textContent.includes(text),
  )
  expect(button).toBeTruthy()
  act(() => {
    button.dispatchEvent(new MouseEvent("click", { bubbles: true }))
  })
}

describe("ISS-61: PayoutsTab teacher settlement overview & items", () => {
  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.navigate.mockClear()
    mocks.isTeacher = true
    mocks.overviewCalls = []
    mocks.itemsCalls = []
    mocks.statementCalls = []
    mocks.statementResult = {
      data: null,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }
    mocks.overviewResult = {
      data: null,
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn(),
    }
    mocks.itemsResult = {
      data: { items: [], page: 1, pageSize: 10, totalCount: 0 },
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn(),
    }
  })

  afterEach(() => {
    act(() => activeRoot?.unmount())
    activeContainer?.remove()
    activeRoot = null
    activeContainer = null
    document.body.innerHTML = ""
  })

  it("skips the payout overview and items requests for non-teachers", () => {
    mocks.isTeacher = false
    const container = render()

    expect(mocks.overviewCalls[0][1]).toEqual({ skip: true })
    expect(mocks.itemsCalls[0][1]).toEqual({ skip: true })
    expect(container.querySelector('[data-testid="payout-items-section"]')).toBeNull()
  })

  it("renders payout item rows with status and amounts, and links to revenue/bank settings", () => {
    mocks.itemsResult.data = {
      items: [payoutItem],
      page: 1,
      pageSize: 10,
      totalCount: 1,
    }
    const container = render()

    expect(container.textContent).toContain("VCB ••••1234")
    expect(container.textContent).toContain("Thành công")
    expect(container.textContent).toContain("900.000")

    clickByText(container, "Xem thống kê doanh thu")
    expect(mocks.navigate).toHaveBeenCalledWith(
      "/workspace/analytics?tab=revenue",
    )

    clickByText(container, "Quản lý tài khoản ngân hàng")
    expect(mocks.navigate).toHaveBeenCalledWith("/setting/instructor")
  })

  it("shows the empty payout items state and a bank-account navigation CTA", () => {
    const container = render()

    expect(container.textContent).toContain("Chưa có khoản chi trả nào.")
    clickByText(container, "Quản lý tài khoản ngân hàng")
    expect(mocks.navigate).toHaveBeenCalledWith("/setting/instructor")
  })

  it("shows an error state and retries the payout items query", () => {
    mocks.itemsResult = {
      ...mocks.itemsResult,
      isError: true,
    }
    const container = render()

    expect(container.textContent).toContain("Không thể tải các khoản chi trả.")
    clickByText(container, "Thử lại")
    expect(mocks.itemsResult.refetch).toHaveBeenCalled()
  })

  it("opens PayoutStatementDrawer from a payout item Statement button", async () => {
    mocks.itemsResult.data = {
      items: [
        {
          id: 77,
          sourceType: "TaxableEarnings",
          grossAmountVnd: 1000000,
          withheldPitAmountVnd: 100000,
          netAmountVnd: 900000,
          bankShortName: "VCB",
          accountNumberLast4: "1234",
          auditSeverity: "Clean",
          status: "Succeeded",
          createdAtUtc: "2026-11-01T01:00:00Z",
          canSelfCancel: false,
          auditChecklist: { checks: [] },
        },
      ],
      page: 1,
      pageSize: 10,
      totalCount: 1,
    }
    mocks.statementResult = {
      data: {
        payoutItemId: 77,
        batchCode: "PB-2026-11",
        sourceType: "TaxableEarnings",
        status: "Succeeded",
        grossAmountVnd: 1000000,
        withheldPitAmountVnd: 100000,
        netAmountVnd: 900000,
        bankShortName: "VCB",
        bankBin: "970436",
        accountNumberLast4: "1234",
        accountHolderNameNormalized: "NGUYEN VAN A",
        payOsReference: "FT-1",
        pitCertificateNumber: "03/TNCN - CT/2026T - 0000042",
        pitCertificateStatus: "Issued",
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }
    const container = render()
    const button = container.querySelector('[data-testid="view-statement-77"]')
    expect(button).toBeTruthy()
    await act(async () => {
      button.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(mocks.statementCalls.at(-1)[0]).toBe(77)
    expect(mocks.statementCalls.at(-1)[1]).toEqual({ skip: false })
    expect(document.body.querySelector('[data-testid="payout-statement-drawer"]')).toBeTruthy()
    expect(document.body.textContent).toContain("••••1234")
    expect(document.body.textContent).toContain("03/TNCN")
  })

  it("switches between the Payouts, Tax Profile and B2B E-Invoices sub-tabs", () => {
    const container = render()

    const tablist = container.querySelector('[role="tablist"]')
    expect(tablist).toBeTruthy()
    expect(tablist.getAttribute("aria-label")).toBe("Payout sections")

    const tabs = [...container.querySelectorAll('[role="tab"]')]
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      "Payouts",
      "Tax profile",
      "B2B invoices",
    ])
    expect(tabs[0].getAttribute("aria-selected")).toBe("true")
    expect(tabs[1].getAttribute("aria-selected")).toBe("false")
    expect(container.querySelector("#payouts-panel-payouts")).toBeTruthy()

    clickByText(container, "Tax profile")
    expect(container.querySelector("#payouts-panel-tax")).toBeTruthy()
    expect(container.querySelector("#payouts-panel-payouts")).toBeNull()
    expect(container.textContent).toContain("Tax profile & 08/CK-TNCN")
    expect(
      container.querySelector("#payouts-tab-tax").getAttribute("aria-selected"),
    ).toBe("true")

    clickByText(container, "B2B invoices")
    expect(container.querySelector("#payouts-panel-b2b")).toBeTruthy()
    expect(container.querySelector("#payouts-panel-tax")).toBeNull()
    expect(container.textContent).toContain("B2B e-invoices")
    expect(
      container.querySelector("#payouts-tab-b2b").getAttribute("aria-selected"),
    ).toBe("true")
  })
})
