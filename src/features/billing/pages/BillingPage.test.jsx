// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"
import planUsageVi from "@/shared/i18n/locales/vi/pages/planUsage"
import enBilling from "@/features/billing/i18n/en"
import BillingPage from "./BillingPage"

const mocks = vi.hoisted(() => ({
  isTeacher: true,
  tab: "payouts",
  alerts: [],
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useSearchParams: () => [
    new URLSearchParams(mocks.tab ? `tab=${mocks.tab}` : ""),
    vi.fn(),
  ],
  useNavigate: () => vi.fn(),
}))

vi.mock("@/features/courses/components/RoleSwitcher", () => ({
  default: () => ({ isTeacher: mocks.isTeacher }),
  useRoleOverride: () => ({ isTeacher: mocks.isTeacher }),
}))

vi.mock("@/shared/context/LanguageContext", async () => {
  const en = (await import("@/features/billing/i18n/en")).default
  return { useLanguage: () => ({ t: en, language: "en" }) }
})

vi.mock("@/shared/components/ui/navigation", () => ({
  Tabs: ({ tabs }) => (
    <div data-testid="tabs" data-labels={tabs.map((tab) => tab.label).join("|")}>
      {tabs.map((tab) => tab.id).join(",")}
    </div>
  ),
  TabContent: ({ activeTab, children }) => (
    <div>
      <span data-testid="active">{activeTab}</span>
      {children}
    </div>
  ),
}))

vi.mock("../components/PaymentHistoryTab", () => ({
  default: () => <div data-testid="payments" />,
}))
vi.mock("../components/RefundHistoryTab", () => ({
  default: () => <div data-testid="refunds" />,
}))
vi.mock("../components/PayoutsTab", () => ({
  default: () => <div data-testid="payouts" />,
}))
vi.mock("../components/WalletTab", () => ({
  default: () => <div data-testid="wallet" />,
}))
vi.mock("./PlanUsageTab", () => ({
  default: () => <div data-testid="usage" />,
}))

vi.mock("../api/billingRefundsApi", () => ({
  REFUND_STATUS: {
    T0Pending: "T0Pending",
    AwaitingDestinationChoice: "AwaitingDestinationChoice",
    PendingApproval: "PendingApproval",
    PendingSecondApproval: "PendingSecondApproval",
    ApprovedForDisbursement: "ApprovedForDisbursement",
    Disbursing: "Disbursing",
    NeedsBankCorrection: "NeedsBankCorrection",
    Succeeded: "Succeeded",
    Rejected: "Rejected",
    CancelledByUser: "CancelledByUser",
    Failed: "Failed",
  },
  REFUND_DESTINATION: {
    WalletPaidCredit: "WalletPaidCredit",
    OriginalGateway: "OriginalGateway",
    PayOsBankTransfer: "PayOsBankTransfer",
  },
  useGetBillingRefundsQuery: () => ({ data: { items: mocks.alerts } }),
  useSelectBillingRefundDestinationMutation: () => [vi.fn(), { isLoading: false }],
}))

const render = () => renderToStaticMarkup(<BillingPage />)

describe("Ticket 23D: BillingPage wallet tab", () => {
  beforeEach(() => {
    mocks.isTeacher = true
    mocks.tab = "payouts"
    mocks.alerts = []
  })

  it("shows the wallet tab alongside usage, payments and refunds for Teachers", () => {
    const html = render()

    expect(html).toContain("usage,wallet,payments,refunds,payouts")
    expect(html).toContain('data-testid="payouts"')
    expect(html).toContain('data-testid="active">payouts')
    expect(html).toContain("Credit wallet")
  })

  it("mounts WalletTab for /billing?tab=wallet", () => {
    mocks.tab = "wallet"
    const html = render()

    expect(html).toContain('data-testid="active">wallet')
    expect(html).toContain('data-testid="wallet"')
    expect(html).toContain("Credit wallet")
  })

  it("hides payouts and falls back to usage for Students", () => {
    mocks.isTeacher = false
    mocks.tab = "payouts"

    const html = render()

    expect(html).not.toContain("payouts")
    expect(html).toContain("usage,wallet,payments,refunds")
    expect(html).toContain('data-testid="active">usage')
    expect(html).toContain('data-testid="usage"')
  })

  it("keeps the Vietnamese planUsage fallback terminology", () => {
    expect(planUsageVi.tabUsage).toBe("Hạn Ngạch & Sử Dụng")
    expect(planUsageVi.errorTitle).toBe("Không Thể Tải Dữ Liệu Sử Dụng")
  })

  it("uses v2 refund titles and mounts the refund triage bar under the header", () => {
    mocks.tab = "refunds"
    mocks.alerts = [
      { refundId: 501, status: "AwaitingDestinationChoice" },
      { refundId: 503, status: "NeedsBankCorrection" },
    ]

    const html = render()

    expect(html).toContain('data-testid="billing-refund-triage-bar"')
    expect(html).toContain(enBilling.billing.refunds.tabTitle)
    expect(html).toContain(enBilling.billing.refunds.tabSubtitle)
    expect(html).toContain(enBilling.billing.refunds.triage.awaitingChoiceTitle)
    expect(html).toContain(enBilling.billing.refunds.triage.needsCorrectionTitle)
    expect(html).toContain('data-testid="active">refunds')
  })
})
