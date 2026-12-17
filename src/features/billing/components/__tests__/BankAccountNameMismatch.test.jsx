// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import BankAccountCard from "@/features/bank-accounts/components/BankAccountCard"
import BankAccountDrawer from "@/features/user/components/instructor/approved/BankAccountDrawer"
import enBankAccounts from "@/features/bank-accounts/i18n/en"
import viBankAccounts from "@/features/bank-accounts/i18n/vi"
import jaBankAccounts from "@/features/bank-accounts/i18n/ja"
import zhBankAccounts from "@/features/bank-accounts/i18n/zh"

const langState = vi.hoisted(() => ({
  t: null,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: langState.t }),
}))

vi.mock("@/features/user/components/instructor/ProfileDrawer", () => ({
  default: ({ open, children }) =>
    open ? <div data-testid="profile-drawer">{children}</div> : null,
}))

vi.mock("@/features/bank-accounts/api/instructorBankAccountsApi", () => ({
  useGetBanksQuery: () => ({ data: [], isLoading: false, isFetching: false }),
  useRequestBankAccountOtpMutation: () => [vi.fn(), { isLoading: false }],
  useConfirmBankAccountChangeMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/features/user/components/instructor/approved/contact/useResendCountdown", () => ({
  default: () => ({
    secondsLeft: 0,
    isCoolingDown: false,
    start: vi.fn(),
    reset: vi.fn(),
  }),
  RESEND_COOLDOWN_SECONDS: 60,
  formatCountdown: () => "00:00",
}))

describe("Minor: NameMismatchReview badge in BankAccountCard and BankAccountDrawer", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    langState.t = { ...viBankAccounts, profile: { instructor: {} } }
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  it.each([
    { label: "vi", dict: viBankAccounts, expected: "Đang rà soát lệch tên" },
    { label: "en", dict: enBankAccounts, expected: "Name mismatch review" },
    { label: "ja", dict: jaBankAccounts, expected: "名義不一致審査中" },
    { label: "zh", dict: zhBankAccounts, expected: "户名不一致审核中" },
  ])("renders localized amber NameMismatchReview badge on BankAccountCard ($label)", ({ dict, expected }) => {
    langState.t = { ...dict, profile: { instructor: {} } }
    act(() => {
      root.render(
        <BankAccountCard
          account={{
            id: 9,
            bankShortName: "TCB",
            accountNumberMasked: "••••8888",
            verificationStatus: "NameMismatchReview",
          }}
        />,
      )
    })

    expect(container.textContent).toContain(expected)
    expect(container.textContent).not.toContain(dict.bankAccounts.unverified)
    const badgeSpan = [...container.querySelectorAll("span.rounded-full")].find((el) =>
      el.textContent.includes(expected),
    )
    expect(badgeSpan).toBeTruthy()
    expect(badgeSpan.className).toContain("bg-amber-50")
    expect(badgeSpan.className).not.toContain("bg-cath-" + "red-50")
  })

  it("renders amber NameMismatchReview warning badge inside BankAccountDrawer", () => {
    const enDict = { ...enBankAccounts, profile: { instructor: {} } }
    act(() => {
      root.render(
        <BankAccountDrawer
          open
          onClose={vi.fn()}
          t={enDict}
          currentBank={{
            bankBin: "970407",
            bankShortName: "TCB",
            accountNumberMasked: "••••8888",
            accountHolderName: "NGUYEN VAN A",
            verificationStatus: "NameMismatchReview",
          }}
        />,
      )
    })

    const badge = container.querySelector('[data-testid="bank-drawer-name-mismatch-badge"]')
    expect(badge).toBeTruthy()
    expect(badge.textContent).toContain("Name mismatch review")
    expect(badge.className).toContain("bg-amber-50")
    expect(badge.className).not.toContain("bg-cath-" + "red-50")
  })
})
