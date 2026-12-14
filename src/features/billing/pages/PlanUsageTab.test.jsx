// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("framer-motion", () => {
  const MOTION_KEYS = new Set([
    "initial",
    "animate",
    "exit",
    "transition",
    "whileHover",
    "whileTap",
    "layout",
    "variants",
  ])
  const createMotionComponent = (tag) =>
    React.forwardRef(({ children, ...props }, ref) => {
      const domProps = Object.fromEntries(
        Object.entries(props).filter(([key]) => !MOTION_KEYS.has(key)),
      )
      return React.createElement(tag, { ref, ...domProps }, children)
    })
  return {
    AnimatePresence: ({ children }) => <>{children}</>,
    useReducedMotion: () => true,
    motion: new Proxy(
      {},
      {
        get: (_, key) =>
          createMotionComponent(typeof key === "string" ? key : "div"),
      },
    ),
  }
})

const plansMocks = vi.hoisted(() => ({
  usage: null,
  catalog: null,
  overview: null,
  autoDebitState: { isLoading: false, isError: false },
  cancelState: { isLoading: false, isError: false },
  resumeState: { isLoading: false, isError: false },
  previewState: { isLoading: false, isError: false },
  upgradeState: { isLoading: false, isError: false },
  setWalletAutoDebit: vi.fn(),
  cancelSubscription: vi.fn(),
  resumeSubscription: vi.fn(),
  upgradeSubscription: vi.fn(),
}))

const navMocks = vi.hoisted(() => ({ navigate: vi.fn() }))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => navMocks.navigate,
}))

vi.mock("@/shared/context/LanguageContext", async () => {
  const billingEn = (await import("@/features/billing/i18n/en")).default
  const planUsageEn = (
    await import("@/shared/i18n/locales/en/pages/planUsage")
  ).default
  return {
    useLanguage: () => ({
      t: { ...billingEn, planUsage: planUsageEn },
      language: "en",
    }),
  }
})

vi.mock("@/store/api/plansApi", () => ({
  useGetMyUsageQuery: () => ({
    data: plansMocks.usage,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useGetBillingSubscriptionCatalogQuery: () => ({ data: plansMocks.catalog }),
  useGetBillingSubscriptionOverviewQuery: () => ({ data: plansMocks.overview }),
  useSetWalletAutoDebitMutation: () => [
    plansMocks.setWalletAutoDebit,
    plansMocks.autoDebitState,
  ],
  useCancelSubscriptionAtPeriodEndMutation: () => [
    plansMocks.cancelSubscription,
    plansMocks.cancelState,
  ],
  useResumeSubscriptionMutation: () => [
    plansMocks.resumeSubscription,
    plansMocks.resumeState,
  ],
  usePreviewSubscriptionUpgradeQuery: () => ({
    data: plansMocks.preview,
    ...plansMocks.previewState,
  }),
  useUpgradeSubscriptionMutation: () => [
    plansMocks.upgradeSubscription,
    plansMocks.upgradeState,
  ],
}))

import PlanUsageTab from "./PlanUsageTab"
import SubscriptionUpgradeProrationModal from "../components/SubscriptionUpgradeProrationModal"
import { formatCurrency } from "../utils/checkoutUtils"
import en from "@/features/billing/i18n/en"

const subsT = en.billing.subscriptions

const buildLive = (overrides = {}) => ({
  subscriptionId: 101,
  subscriptionPlanId: 11,
  planName: "Pro Monthly",
  planFamily: "PlatformCore",
  status: "Active",
  renewalMode: "WalletAutoDebit",
  lockedCurrency: "VND",
  lockedPriceMinor: 199000,
  billingAnchorDay: 5,
  currentPeriodEndUtc: "2027-01-05T00:00:00Z",
  cancelAtPeriodEnd: false,
  graceEndsAtUtc: null,
  ...overrides,
})

const healthyOverview = () => ({
  allowPauseInV1: false,
  hasPlatformCorePro: true,
  hasAiTutor: true,
  mergedEntitlements: {
    MAX_ACTIVE_ROOMS: "3",
    MAX_SPEAKING_SESSIONS_PER_DAY: "30",
    MAX_RECORDING_STORAGE_MB: "500",
  },
  wallet: { paidBalanceVnd: 500000, promoBalanceVnd: 0, isFrozen: false },
  families: [
    {
      planFamily: "PlatformCore",
      live: buildLive(),
      scheduled: null,
    },
    {
      planFamily: "AiTutor",
      live: buildLive({
        subscriptionId: 202,
        subscriptionPlanId: 21,
        planName: "AI Speaking Add-on",
        planFamily: "AiTutor",
        lockedPriceMinor: 99000,
      }),
      scheduled: null,
    },
  ],
})

const catalog = {
  families: [
    {
      planFamily: "PlatformCore",
      plans: [
        {
          planId: 11,
          priceVnd: 199000,
          displayName: "Pro Monthly",
          planCode: "PRO_MONTHLY",
          billingCycle: "Monthly",
        },
        {
          planId: 12,
          priceVnd: 399000,
          displayName: "Pro Annual",
          planCode: "PRO_ANNUAL",
          billingCycle: "Yearly",
        },
      ],
    },
    {
      planFamily: "AiTutor",
      plans: [
        {
          planId: 21,
          priceVnd: 99000,
          displayName: "AI Speaking Add-on",
          planCode: "AI_SPEAKING",
          billingCycle: "Monthly",
        },
      ],
    },
  ],
}

const usageData = {
  planName: "Pro",
  isPro: true,
  subscriptionEndDate: "2027-01-05T00:00:00Z",
  features: [
    {
      featureCode: "MAX_AI_MESSAGES",
      featureName: "AI messages",
      limitValue: "100",
      usedValue: "12",
      remainingValue: "88",
      isExceeded: false,
      unit: "messages",
    },
    {
      featureCode: "MAX_ACTIVE_ROOMS",
      featureName: "Rooms",
      limitValue: "3",
      usedValue: "1",
      remainingValue: "2",
      isExceeded: false,
      unit: "rooms",
    },
  ],
}

let container
let root

const mount = (element) => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(element)
  })
  return container
}

const countText = (node, text) => node.textContent.split(text).length - 1

const findButton = (node, label) =>
  Array.from(node.querySelectorAll("button")).find(
    (button) => button.textContent.trim() === label,
  )

describe("Ticket #26: /billing?tab=usage plan families and triage", () => {
  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    plansMocks.usage = usageData
    plansMocks.catalog = catalog
    plansMocks.overview = healthyOverview()
    plansMocks.preview = null
    plansMocks.autoDebitState = { isLoading: false, isError: false }
    plansMocks.cancelState = { isLoading: false, isError: false }
    plansMocks.resumeState = { isLoading: false, isError: false }
    plansMocks.previewState = { isLoading: false, isError: false }
    plansMocks.upgradeState = { isLoading: false, isError: false }
    plansMocks.setWalletAutoDebit.mockReset()
    plansMocks.cancelSubscription.mockReset()
    plansMocks.resumeSubscription.mockReset()
    plansMocks.upgradeSubscription.mockReset()
    navMocks.navigate.mockReset()
  })

  afterEach(() => {
    if (root) act(() => root.unmount())
    container?.remove()
    root = null
    container = null
    document.body.innerHTML = ""
    vi.clearAllMocks()
  })

  it("renders the PlatformCore PRO and AI Tutor family cards with merged additive quotas", () => {
    const rendered = mount(<PlanUsageTab />)
    const html = rendered.innerHTML

    expect(html).toContain("Platform Core (PRO)")
    expect(html).toContain("Platform Core PRO: Included")
    expect(html).toContain("AI Tutor")
    expect(html).toContain("AI Tutor: Included")
    expect(html).toContain("Pro Monthly")
    expect(html).toContain("AI Speaking Add-on")
    expect(html).toContain("Wallet auto-debit")
    expect(html).toContain("3 additive entitlements merged")
    // A healthy wallet renders no triage banner.
    expect(html).not.toContain("payment is past due")
    expect(html).not.toContain("wallet balance is too low")
  })

  it("surfaces PastDue recovery and WalletAutoDebit low-balance warnings with a wallet CTA", () => {
    const overview = healthyOverview()
    overview.wallet = { paidBalanceVnd: 40000, promoBalanceVnd: 0, isFrozen: false }
    overview.families[0].live = buildLive({
      status: "PastDue",
      graceEndsAtUtc: "2026-12-20T00:00:00Z",
    })
    plansMocks.overview = overview

    const rendered = mount(<PlanUsageTab />)

    expect(rendered.textContent).toContain(
      "Platform Core (PRO) payment is past due",
    )
    expect(rendered.textContent).toContain(
      "Grace period ends 20/12/2026",
    )
    expect(rendered.textContent).toContain(
      "AI Tutor wallet balance is too low",
    )
    expect(rendered.innerHTML).toContain("bg-amber-700 hover:bg-amber-800")

    const topUp = findButton(rendered, subsT.triage.topUpWallet)
    expect(topUp).toBeTruthy()
    act(() => {
      topUp.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(navMocks.navigate).toHaveBeenCalledWith("/billing?tab=wallet")
  })

  it("toggles wallet auto-debit and scopes an OFF failure to the failed card", () => {
    plansMocks.autoDebitState = { isLoading: false, isError: true }
    const rendered = mount(<PlanUsageTab />)
    const articles = rendered.querySelectorAll("article")
    expect(articles).toHaveLength(2)

    const switches = rendered.querySelectorAll('input[role="switch"]')
    expect(switches[0].disabled).toBe(false)

    act(() => {
      switches[0].click()
    })

    expect(plansMocks.setWalletAutoDebit).toHaveBeenCalledWith({
      subscriptionId: 101,
      enabled: false,
    })
    expect(
      countText(rendered, subsT.autoDebitUpdateError),
    ).toBe(1)
    expect(articles[0].textContent).toContain(subsT.autoDebitUpdateError)
    expect(articles[1].textContent).not.toContain(subsT.autoDebitUpdateError)
  })

  it("scopes an ON failure to the failed card instead of the sibling", () => {
    plansMocks.autoDebitState = { isLoading: false, isError: true }
    const overview = healthyOverview()
    overview.families[0].live = buildLive({ renewalMode: "ManualRenewal" })
    plansMocks.overview = overview

    const rendered = mount(<PlanUsageTab />)
    const switches = rendered.querySelectorAll('input[role="switch"]')
    const articles = rendered.querySelectorAll("article")
    expect(switches[0].checked).toBe(false)

    act(() => {
      switches[0].click()
    })

    expect(plansMocks.setWalletAutoDebit).toHaveBeenCalledWith({
      subscriptionId: 101,
      enabled: true,
    })
    expect(countText(rendered, subsT.autoDebitUpdateError)).toBe(1)
    expect(articles[0].textContent).toContain(subsT.autoDebitUpdateError)
    expect(articles[1].textContent).not.toContain(subsT.autoDebitUpdateError)
  })

  it("disables the toggle and hides the low-balance CTA for ProviderManaged renewals", () => {
    const overview = healthyOverview()
    overview.wallet = { paidBalanceVnd: 1000, promoBalanceVnd: 0, isFrozen: false }
    overview.families[1].live = buildLive({
      subscriptionId: 202,
      planFamily: "AiTutor",
      renewalMode: "ProviderManaged",
      lockedPriceMinor: 99000,
    })
    plansMocks.overview = overview

    const rendered = mount(<PlanUsageTab />)
    const switches = rendered.querySelectorAll('input[role="switch"]')
    const articles = rendered.querySelectorAll("article")

    expect(switches[1].disabled).toBe(true)
    expect(articles[1].textContent).toContain(subsT.autoDebitDisabledProvider)
    expect(articles[1].textContent).not.toContain(
      subsT.insufficientBalanceTitle,
    )
    expect(articles[0].textContent).toContain(subsT.insufficientBalanceTitle)
  })

  it("shows the downgrade badge, no-pause notice and cancel-at-period-end action", () => {
    const overview = healthyOverview()
    overview.families[0].scheduled = {
      kind: "Downgrade",
      scheduledPlanId: 12,
      scheduledPlanName: "Pro Lite",
      effectiveAtUtc: "2027-01-05T00:00:00Z",
    }
    overview.families[1].live = null
    plansMocks.overview = overview

    const rendered = mount(<PlanUsageTab />)
    const html = rendered.innerHTML
    expect(html).toContain("Scheduled downgrade to Pro Lite")
    expect(html).toContain("Effective 05/01/2027")
    expect(html).toContain(subsT.pauseNoticeTitle)
    expect(html).toContain(subsT.pauseNoticeDesc)

    const buttonLabels = Array.from(rendered.querySelectorAll("button")).map(
      (button) => button.textContent.trim(),
    )
    expect(buttonLabels).not.toContain("Pause")

    const cancel = findButton(rendered, subsT.cancelAtPeriodEnd)
    expect(cancel).toBeTruthy()
    act(() => {
      cancel.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(plansMocks.cancelSubscription).toHaveBeenCalledWith(101)
  })

  it("renders the Cancels at period end badge and resumes the subscription", () => {
    const overview = healthyOverview()
    overview.families[0].live = buildLive({ cancelAtPeriodEnd: true })
    overview.families[1].live = null
    plansMocks.overview = overview

    const rendered = mount(<PlanUsageTab />)
    const articles = rendered.querySelectorAll("article")
    expect(articles[0].textContent).toContain(subsT.cancelAtPeriodEndBadge)

    const resume = findButton(rendered, subsT.resumeSubscription)
    expect(resume).toBeTruthy()
    expect(findButton(rendered, subsT.cancelAtPeriodEnd)).toBeUndefined()

    act(() => {
      resume.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(plansMocks.resumeSubscription).toHaveBeenCalledWith(101)
  })
})

describe("Ticket #26: SubscriptionUpgradeProrationModal checkout handoff", () => {
  // Real backend `SubscriptionUpgradeExecutionView` shape: it does not embed
  // `targetPlan` or `targetPlanCode`, so the catalog plan must arrive as a prop.
  const upgradeResult = {
    requiresCheckout: true,
    targetPlanId: 12,
    upgradeFromSubscriptionId: 101,
    preview: { netDueVnd: 349000 },
  }

  const zeroDueUpgradeResult = {
    requiresCheckout: false,
    targetPlanId: 12,
    upgradeFromSubscriptionId: 101,
    preview: { netDueVnd: 0 },
  }

  const catalogTargetPlan = catalog.families[0].plans[1]

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    plansMocks.preview = {
      newPlanPriceVnd: 399000,
      prorationCreditVnd: 50000,
      netDueVnd: 349000,
      surplusToPaidVnd: 25000,
    }
    plansMocks.previewState = { isLoading: false, isError: false }
    plansMocks.upgradeState = { isLoading: false, isError: false }
    plansMocks.upgradeSubscription.mockReset()
    plansMocks.upgradeSubscription.mockReturnValue({
      unwrap: () => Promise.resolve(upgradeResult),
    })
    navMocks.navigate.mockReset()
  })

  afterEach(() => {
    if (root) act(() => root.unmount())
    container?.remove()
    root = null
    container = null
    document.body.innerHTML = ""
    vi.clearAllMocks()
  })

  const confirmUpgrade = async () => {
    const confirm = findButton(document.body, subsT.modal.confirm)
    expect(confirm).toBeTruthy()
    await act(async () => {
      confirm.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
    })
  }

  const expectCheckoutHandoff = () => {
    expect(plansMocks.upgradeSubscription).toHaveBeenCalledWith({
      subscriptionId: 101,
      targetPlanId: 12,
    })
    expect(navMocks.navigate).toHaveBeenCalledWith("/checkout", {
      state: {
        plan: {
          id: 12,
          name: "Pro Annual",
          price: 349000,
          interval: "Yearly",
        },
        subscriptionUpgrade: upgradeResult,
      },
    })
  }

  it("renders proration figures, the exclusion notice and navigates to /checkout", async () => {
    const onClose = vi.fn()
    const rendered = mount(
      <SubscriptionUpgradeProrationModal
        open
        onClose={onClose}
        subscriptionId={101}
        targetPlanId={12}
        targetPlan={catalogTargetPlan}
      />,
    )
    const modalText = rendered.textContent + document.body.textContent

    expect(modalText).toContain(subsT.modal.prorationCredit)
    expect(modalText).toContain(formatCurrency(50000, "en"))
    expect(modalText).toContain(subsT.modal.netDue)
    expect(modalText).toContain(formatCurrency(349000, "en"))
    expect(modalText).toContain(subsT.modal.surplusToPaid)
    expect(modalText).toContain(formatCurrency(25000, "en"))
    expect(modalText).toContain(subsT.modal.excludesNote)

    await confirmUpgrade()

    expect(onClose).toHaveBeenCalled()
    expectCheckoutHandoff()
  })

  it("uses the catalog plan passed down by PlanFamilyCardsGrid", async () => {
    plansMocks.usage = usageData
    plansMocks.catalog = catalog
    plansMocks.overview = healthyOverview()
    plansMocks.autoDebitState = { isLoading: false, isError: false }
    plansMocks.cancelState = { isLoading: false, isError: false }
    plansMocks.resumeState = { isLoading: false, isError: false }

    const rendered = mount(<PlanUsageTab />)
    const upgrade = findButton(rendered, subsT.upgrade)
    expect(upgrade).toBeTruthy()

    act(() => {
      upgrade.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    await confirmUpgrade()

    expectCheckoutHandoff()
  })

  it("closes without a checkout redirect when the wallet fully covers the upgrade", async () => {
    plansMocks.upgradeSubscription.mockReturnValue({
      unwrap: () => Promise.resolve(zeroDueUpgradeResult),
    })
    const onClose = vi.fn()

    mount(
      <SubscriptionUpgradeProrationModal
        open
        onClose={onClose}
        subscriptionId={101}
        targetPlanId={12}
        targetPlan={catalogTargetPlan}
      />,
    )

    await confirmUpgrade()

    expect(onClose).toHaveBeenCalled()
    expect(navMocks.navigate).not.toHaveBeenCalled()
  })
})
