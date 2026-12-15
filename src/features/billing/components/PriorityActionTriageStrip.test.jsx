// @vitest-environment happy-dom
import React, { act } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { renderBillingRoute } from "../test/billingTestUtils"
import PriorityActionTriageStrip from "./PriorityActionTriageStrip"
import enBilling from "../i18n/en"
import viBilling from "../i18n/vi"
import jaBilling from "../i18n/ja"
import zhBilling from "../i18n/zh"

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

  it("renders a NeedsBankCorrection card with both 1-click Paid Credit and bank details", async () => {
    const onSelectInstantPaidCredit = vi.fn()
    const onOpenRefundDetail = vi.fn()
    render({
      refundAlerts: [correctionRefund],
      onSelectInstantPaidCredit,
      onOpenRefundDetail,
    })

    expect(document.body.textContent).toContain(
      refundsT.triage.needsCorrectionTitle,
    )
    const instant = byTestId("refund-triage-instant-503")
    expect(instant).toBeTruthy()
    expect(instant.className).toContain("min-h-[44px]")
    expect(instant.textContent).toContain(refundsT.triage.btnInstantPaidCredit)
    await click(instant)
    expect(onSelectInstantPaidCredit).toHaveBeenCalledWith(503)

    const open = byTestId("refund-triage-open-503")
    expect(open.className).toContain("min-h-[44px]")
    expect(open.textContent).toContain(refundsT.triage.btnBankDetails)
    await click(open)
    expect(onOpenRefundDetail).toHaveBeenCalledWith(503)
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

const collectKeys = (value, prefix = "") =>
  Object.entries(value || {}).flatMap(([key, entry]) =>
    entry && typeof entry === "object" && !Array.isArray(entry)
      ? collectKeys(entry, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  ).sort()

describe("billing.refunds 4-locale key parity (Ticket #28D)", () => {
  const locales = { en: enBilling, vi: viBilling, ja: jaBilling, zh: zhBilling }
  const enKeys = collectKeys(enBilling.billing.refunds)

  it("keeps billing.refunds keys identical across en, vi, ja and zh", () => {
    Object.entries(locales).forEach(([locale, billing]) => {
      expect(collectKeys(billing.billing.refunds), locale).toEqual(enKeys)
    })
  })

  it("includes the Ticket #28 audit actions and error codes in every locale", () => {
    const actions = [
      "Previewed",
      "TriageNote",
      "MakerApproved",
      "CheckerApproved",
      "OverrideCreated",
      "BankCorrectionConfirmed",
      "BankCorrectionReminderSent",
      "ConvertedToPaidCredit",
      "DestinationFallbackToBank",
    ]
    const errorCodes = [
      "REFUND_INSUFFICIENT_FLOAT",
      "REFUND_MAKER_CHECKER_SAME_ADMIN",
      "REFUND_OVERRIDE_EVIDENCE_REQUIRED",
      "REFUND_OVERRIDE_REASON_REQUIRED",
      "REFUND_WALLET_TOPUP_SPENT",
    ]
    const drawerKeys = [
      "correctionBanner",
      "convertToPaidCredit",
      "correctionSubmitSuccess",
      "convertedSuccess",
    ]
    Object.entries(locales).forEach(([locale, billing]) => {
      actions.forEach((key) =>
        expect(billing.billing.refunds.auditActions[key], `${locale}:${key}`).toBeTruthy(),
      )
      drawerKeys.forEach((key) =>
        expect(billing.billing.refunds.drawer[key], `${locale}:${key}`).toBeTruthy(),
      )
      errorCodes.forEach((key) =>
        expect(billing.billing.errorCodes[key], `${locale}:${key}`).toBeTruthy(),
      )
    })
  })
})
