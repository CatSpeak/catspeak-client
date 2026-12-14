// @vitest-environment happy-dom
import React, { act } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { renderBillingRoute } from "../test/billingTestUtils"
import PriorityActionTriageStrip from "./PriorityActionTriageStrip"
import enBilling from "../i18n/en"

vi.mock("@/shared/context/LanguageContext", async () => {
  const en = (await import("../i18n/en")).default
  return { useLanguage: () => ({ t: en, language: "en" }) }
})

const subsT = enBilling.billing.subscriptions
const refundsT = enBilling.billing.refunds

const overview = {
  wallet: { paidBalanceVnd: 0, promoBalanceVnd: 0, isFrozen: false },
  families: [
    {
      planFamily: "PlatformCore",
      live: {
        subscriptionId: 101,
        planFamily: "PlatformCore",
        status: "PastDue",
        renewalMode: "WalletAutoDebit",
        lockedCurrency: "VND",
        lockedPriceMinor: 199000,
        graceEndsAtUtc: "2027-01-05T00:00:00Z",
      },
    },
  ],
}

const awaitingRefund = {
  refundId: 501,
  refundCode: "RF-501",
  status: "AwaitingDestinationChoice",
}

const correctionRefund = {
  refundId: 503,
  refundCode: "RF-503",
  status: "NeedsBankCorrection",
}

let views = []

const render = (props) => {
  const view = renderBillingRoute({
    ui: <PriorityActionTriageStrip {...props} />,
  })
  views.push(view)
  return view
}

const click = async (element) => {
  await act(async () => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }))
  })
}

const byTestId = (id) => document.querySelector(`[data-testid="${id}"]`)

afterEach(() => {
  views.forEach((view) => view.unmount())
  views = []
  document.body.innerHTML = ""
})

describe("PriorityActionTriageStrip refund alerts (Ticket #27D part 2)", () => {
  it("renders an AwaitingDestinationChoice card with 1-click Paid Credit", async () => {
    const onSelectInstantPaidCredit = vi.fn()
    const onOpenRefundDetail = vi.fn()
    render({
      refundAlerts: [awaitingRefund],
      onSelectInstantPaidCredit,
      onOpenRefundDetail,
    })

    expect(byTestId("refund-triage-501")).toBeTruthy()
    expect(document.body.textContent).toContain(
      refundsT.triage.awaitingChoiceTitle,
    )

    const instant = byTestId("refund-triage-instant-501")
    expect(instant.className).toContain("min-h-[44px]")
    await click(instant)
    expect(onSelectInstantPaidCredit).toHaveBeenCalledWith(501)

    await click(byTestId("refund-triage-open-501"))
    expect(onOpenRefundDetail).toHaveBeenCalledWith(501)
  })

  it("renders a NeedsBankCorrection card without the instant-credit shortcut", () => {
    render({
      refundAlerts: [correctionRefund],
      onSelectInstantPaidCredit: vi.fn(),
      onOpenRefundDetail: vi.fn(),
    })

    expect(document.body.textContent).toContain(
      refundsT.triage.needsCorrectionTitle,
    )
    expect(byTestId("refund-triage-instant-503")).toBeFalsy()
    const open = byTestId("refund-triage-open-503")
    expect(open.className).toContain("min-h-[44px]")
    expect(open.textContent).toContain(refundsT.triage.btnBankDetails)
  })

  it("keeps the PastDue subscription alert alongside refund alerts", () => {
    render({ overview, refundAlerts: [awaitingRefund, correctionRefund] })

    expect(document.body.textContent).toContain(
      subsT.triage.pastDueTitle.replace("{{family}}", subsT.family.platformCore),
    )
    expect(document.body.textContent).toContain(
      refundsT.triage.awaitingChoiceTitle,
    )
    expect(document.body.textContent).toContain(
      refundsT.triage.needsCorrectionTitle,
    )
  })

  it("stays backward compatible when only the overview is provided", () => {
    render({ overview })

    expect(byTestId("refund-triage-501")).toBeFalsy()
    expect(document.body.textContent).toContain(
      subsT.triage.pastDueTitle.replace("{{family}}", subsT.family.platformCore),
    )
  })

  it("renders nothing when neither alerts nor overview items exist", () => {
    const view = render({ overview: { families: [], wallet: {} } })
    expect(view.container.textContent).toBe("")
  })
})
