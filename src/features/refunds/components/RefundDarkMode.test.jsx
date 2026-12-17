// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true
import RefundEligibleModal from "./RefundEligibleModal"
import RefundIneligibleModal from "./RefundIneligibleModal"
import RefundSuccessModal from "./RefundSuccessModal"
import RequestRefundModalV2 from "@/features/billing/components/RequestRefundModalV2"
import viBilling from "@/features/billing/i18n/vi"

vi.mock("framer-motion", () => {
  const MotionElement = ({ children, ...rest }) => <div {...rest}>{children}</div>
  return {
    AnimatePresence: ({ children }) => <>{children}</>,
    motion: new Proxy({}, { get: () => MotionElement }),
  }
})

const mocks = vi.hoisted(() => ({
  previewTrigger: vi.fn(),
  previewState: {
    data: undefined,
    isLoading: true,
    isError: false,
    error: undefined,
  },
  banks: { data: [], isLoading: false },
}))

vi.mock("@/features/billing/api/billingRefundsApi", async () => {
  const actual = await vi.importActual("@/features/billing/api/billingRefundsApi")
  return {
    ...actual,
    usePreviewBillingRefundMutation: () => [
      mocks.previewTrigger,
      mocks.previewState,
    ],
    useCreateBillingRefundMutation: () => [
      vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
      { isLoading: false },
    ],
  }
})

vi.mock("@/features/bank-accounts/api/instructorBankAccountsApi", () => ({
  useGetBanksQuery: () => mocks.banks,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: viBilling, language: "vi" }),
}))

const ORDER = {
  paymentOrderId: 1,
  orderCode: "ORD-1",
  provider: "PayOS",
  gatewayDueVnd: 500000,
}

const PREVIEW_ELIGIBLE = {
  paymentOrderId: 1,
  refundPercentBps: 10000,
  requestedTotalVnd: 500000,
  gatewayRefundVnd: 500000,
  paidWalletRefundVnd: 0,
  promoWalletRefundVnd: 0,
  seats: [
    {
      enrollmentId: 10,
      learnerAccountId: 20,
      grossLineVnd: 500000,
      alreadyRefundedOrActive: false,
    },
  ],
  checklist: {
    allPassed: true,
    autoApproveEligible: false,
    checks: [{ checkCode: "REFUND_POLICY_OK", passed: true, isWarning: false }],
  },
}

const hasClass = (needle) =>
  [...document.body.querySelectorAll("*")].some(
    (node) =>
      typeof node.className === "string" && node.className.includes(needle),
  )

const findByText = (selector, text) =>
  [...document.body.querySelectorAll(selector)].find((node) =>
    node.textContent.includes(text),
  )

describe("ISS-58: refund surfaces are readable in dark mode", () => {
  let container
  let root

  const mount = (ui) => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => {
      root.render(ui)
    })
  }

  beforeEach(() => {
    mocks.previewTrigger = vi.fn(() => ({
      unwrap: () => Promise.resolve(mocks.previewState.data),
    }))
    mocks.previewState = {
      data: undefined,
      isLoading: true,
      isError: false,
      error: undefined,
    }
    mocks.banks = { data: [], isLoading: false }
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
    document.body.innerHTML = ""
  })

  it("styles the eligible modal icon, reason and max-amount label for dark mode", () => {
    mount(
      <RefundEligibleModal
        isOpen
        onClose={vi.fn()}
        onContinue={vi.fn()}
        orderCode="123"
        eligibility={{
          reason: "Đủ điều kiện",
          maxRefundAmount: 100000,
          paymentType: "Bank",
        }}
      />,
    )

    expect(hasClass("dark:bg-emerald-950/40")).toBe(true)
    expect(hasClass("dark:text-emerald-400")).toBe(true)
    expect(hasClass("dark:border-emerald-800/60")).toBe(true)

    const reason = findByText("p", "Đủ điều kiện")
    expect(reason.className).toContain("dark:text-neutral-300")

    const amountLabel = findByText("p", "Số tiền hoàn tối đa")
    expect(amountLabel.className).toContain("dark:text-neutral-400")
  })

  it("styles the ineligible modal icon and copy for dark mode", () => {
    mount(
      <RefundIneligibleModal
        isOpen
        onClose={vi.fn()}
        reason="Giao dịch đã quá hạn"
      />,
    )

    expect(hasClass("dark:bg-rose-950/40")).toBe(true)
    expect(hasClass("dark:text-rose-400")).toBe(true)

    const heading = findByText("h3", "Không đủ điều kiện hoàn tiền")
    expect(heading.className).toContain("dark:text-white")

    const copy = findByText("p", "Giao dịch đã quá hạn")
    expect(copy.className).toContain("dark:text-neutral-300")
  })

  it("styles the success modal for dark mode", () => {
    mount(<RefundSuccessModal isOpen onClose={vi.fn()} />)

    expect(hasClass("dark:bg-emerald-950/40")).toBe(true)
    expect(hasClass("dark:text-emerald-400")).toBe(true)

    const heading = findByText("h3", "Gửi yêu cầu hoàn tiền thành công!")
    expect(heading.className).toContain("dark:text-white")

    const copy = findByText("p", "Vui lòng chờ Admin phê duyệt")
    expect(copy.className).toContain("dark:text-neutral-300")
  })

  it("styles the request modal V2 step 1 loader for dark mode", () => {
    mount(<RequestRefundModalV2 isOpen onClose={vi.fn()} order={ORDER} />)

    expect(hasClass("dark:bg-[#1A1A1A]")).toBe(true)
    expect(hasClass("dark:text-red-400")).toBe(true)

    const loading = document.body.querySelector('[data-testid="refund-modal"] > div')
    expect(loading?.textContent).toContain("Đang tính toán điều kiện hoàn tiền...")
    expect(loading.className).toContain("dark:text-neutral-400")
  })

  it("styles the request modal V2 step 1 error box for dark mode", () => {
    mocks.previewTrigger = vi.fn(() => ({
      unwrap: () => Promise.reject(new Error("preview failed")),
    }))
    mocks.previewState = {
      data: undefined,
      isLoading: false,
      isError: true,
      error: { data: { errorCode: "UNKNOWN" } },
    }

    mount(<RequestRefundModalV2 isOpen onClose={vi.fn()} order={ORDER} />)

    expect(hasClass("dark:bg-rose-950/40")).toBe(true)
    expect(hasClass("dark:border-rose-800")).toBe(true)

    const error = findByText("p", "Không thể tải điều kiện hoàn tiền")
    expect(error.className).toContain("dark:text-rose-200")
  })

  it("styles the request modal V2 bank form and catalog for dark mode", async () => {
    mocks.previewState = {
      data: PREVIEW_ELIGIBLE,
      isLoading: false,
      isError: false,
      error: undefined,
    }
    mocks.banks = {
      data: [{ bin: "970436", name: "Vietcombank", shortName: "VCB" }],
      isLoading: false,
    }

    mount(<RequestRefundModalV2 isOpen onClose={vi.fn()} order={ORDER} />)
    await act(async () => {
      await Promise.resolve()
    })

    const nextButton = document.body.querySelector('[data-testid="refund-next"]')
    act(() => {
      nextButton.click()
    })

    const bankDestButton = document.body.querySelector(
      '[data-testid="refund-destination-PayOsBankTransfer"]',
    )
    act(() => {
      bankDestButton.click()
    })

    expect(hasClass("dark:border-[#3F3F3F]")).toBe(true)
    expect(hasClass("dark:border-neutral-700")).toBe(true)

    const backButton = document.body.querySelector('[data-testid="refund-back"]')
    expect(backButton.className).toContain("dark:border-neutral-600")
    expect(backButton.className).toContain("dark:text-neutral-200")
    expect(backButton.className).toContain("dark:hover:bg-neutral-800")

    const labelSpans = [...document.body.querySelectorAll("label > span.text-sm")]
    expect(labelSpans.length).toBeGreaterThanOrEqual(4)
    for (const label of labelSpans) {
      expect(label.className).toContain("dark:text-neutral-200")
    }

    const textarea = document.body.querySelector('[data-testid="refund-reason"]')
    expect(textarea.className).toContain("dark:bg-neutral-900")
    expect(textarea.className).toContain("dark:border-neutral-600")
    expect(textarea.className).toContain("dark:text-white")

    const bankButton = document.body.querySelector('[data-testid="refund-bank-970436"]')
    expect(bankButton.className).toContain("dark:hover:bg-neutral-800")

    const shortName = findByText("span", "VCB")
    expect(shortName.className).toContain("dark:text-white")
  })

  it("renders internal bank logos and never a raw external logo URL", async () => {
    mocks.previewState = {
      data: PREVIEW_ELIGIBLE,
      isLoading: false,
      isError: false,
      error: undefined,
    }
    mocks.banks = {
      data: [
        {
          bin: "970436",
          shortName: "VCB",
          fullName: "Vietcombank",
          logoKey: "banks/vcb.svg",
          logo: "https://evil.example/vcb.png",
        },
      ],
      isLoading: false,
    }

    mount(<RequestRefundModalV2 isOpen onClose={vi.fn()} order={ORDER} />)
    await act(async () => {
      await Promise.resolve()
    })

    act(() => {
      document.body.querySelector('[data-testid="refund-next"]').click()
    })
    act(() => {
      document.body
        .querySelector('[data-testid="refund-destination-PayOsBankTransfer"]')
        .click()
    })

    const logo = document.body.querySelector("img")
    expect(logo).toBeTruthy()
    expect(logo.getAttribute("src")).toBe("/images/banks/vcb.svg")
    expect(document.body.innerHTML).not.toContain("evil.example")

    const option = document.body.querySelector('[data-testid="refund-bank-970436"]')
    act(() => {
      option.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const selectedLogo = document.body.querySelector("img")
    expect(selectedLogo.getAttribute("src")).toBe("/images/banks/vcb.svg")
    expect(document.body.innerHTML).not.toContain("evil.example")
  })
})
