// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import ClassCreationOptions from "./ClassCreationOptions"

vi.mock("@/shared/components/ui/Dropdown", () => ({
  default: ({ options = [] }) => (
    <div data-testid="dropdown">
      {options.map((option) => (
        <span key={String(option.value)}>{option.label}</span>
      ))}
    </div>
  ),
}))

vi.mock("@/shared/components/ui/InvititeDropdown", () => ({
  default: () => <div data-testid="invite-dropdown" />,
}))

vi.mock("@/features/vouchers/api/vouchersApi", () => ({
  useGetVouchersQuery: () => ({
    currentData: {
      data: [
        { id: 1, code: "GV-ACTIVE", title: "Active voucher", status: "Active" },
        {
          id: 2,
          code: "GV-APPROVAL",
          title: "Approval voucher",
          status: "PendingApproval",
        },
        {
          id: 3,
          code: "GV-DEPOSIT",
          title: "Deposit voucher",
          status: "PendingDeposit",
        },
        { id: 4, code: "GV-DRAFT", title: "Draft voucher", status: "Draft" },
      ],
    },
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      courses: {
        createClass: {
          voucher: "Voucher",
          noVoucher: "No voucher",
          selectStudents: "Select students",
          coHost: "Co-host",
          selectCoHost: "Select co-host",
          voucherStatusActive: "Đang hoạt động",
          voucherStatusPendingApproval: "Chờ duyệt",
          voucherStatusPendingDeposit: "Chờ đặt cọc",
          voucherStatusDraft: "Nháp",
          voucherDepositReminder:
            "Voucher này chưa hiển thị với học viên cho đến khi bạn hoàn tất đặt cọc và voucher được duyệt.",
        },
      },
    },
  }),
}))

const state = {
  voucherId: "",
  invitedAccountIds: [],
  coHostAccountId: "",
  coHostPermissions: [],
}

describe("ClassCreationOptions voucher picker", () => {
  it("offers every returned voucher status instead of only drafts", () => {
    const html = renderToStaticMarkup(
      <ClassCreationOptions state={state} setField={vi.fn()} />,
    )

    expect(html).toContain("GV-ACTIVE — Active voucher · Đang hoạt động")
    expect(html).toContain("GV-APPROVAL — Approval voucher · Chờ duyệt")
    expect(html).toContain("GV-DEPOSIT — Deposit voucher · Chờ đặt cọc")
    expect(html).toContain("GV-DRAFT — Draft voucher · Nháp")
  })

  it("renders the status tag and deposit reminder for a pending-deposit voucher", () => {
    const html = renderToStaticMarkup(
      <ClassCreationOptions
        state={{ ...state, voucherId: 3 }}
        setField={vi.fn()}
      />,
    )

    expect(html).toContain("Chờ đặt cọc")
    expect(html).toContain("Voucher này chưa hiển thị với học viên")
  })

  it("renders the reminder for a draft voucher", () => {
    const html = renderToStaticMarkup(
      <ClassCreationOptions
        state={{ ...state, voucherId: 4 }}
        setField={vi.fn()}
      />,
    )

    expect(html).toContain("Nháp")
    expect(html).toContain("Voucher này chưa hiển thị với học viên")
  })

  it("does not show the deposit reminder for an active voucher", () => {
    const html = renderToStaticMarkup(
      <ClassCreationOptions
        state={{ ...state, voucherId: 1 }}
        setField={vi.fn()}
      />,
    )

    expect(html).toContain("Đang hoạt động")
    expect(html).not.toContain("Voucher này chưa hiển thị với học viên")
  })
})
