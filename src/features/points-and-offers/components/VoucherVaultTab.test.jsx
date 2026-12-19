// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { translations } from "@/shared/i18n"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: translations.vi }),
}))

import VoucherVaultTab from "./VoucherVaultTab"

const baseProps = {
  vaultCounts: { unused: 1, used: 1, expired: 1 },
  activeSubTab: "used",
  onSubTabChange: vi.fn(),
  onCopyCode: vi.fn(),
  onUseNow: vi.fn(),
  onGoToExchange: vi.fn(),
}

describe("VoucherVaultTab used vouchers", () => {
  it("renders the redeemed-at date for used vouchers", () => {
    const html = renderToStaticMarkup(
      <VoucherVaultTab
        {...baseProps}
        vaultVouchers={[
          {
            id: "used-1",
            code: "CAT-USED01",
            name: "Used voucher",
            discountTag: "50k",
            discountValue: 50000,
            discountType: "FixedAmount",
            status: "used",
            expiryDate: "31/12/2026",
            usedDate: "20/11/2026 10:30",
            redeemedAt: "2026-11-20T03:30:00Z",
            badge: "Đã dùng",
          },
        ]}
      />,
    )

    expect(html).toContain("Đã dùng")
    expect(html).toContain("Thời gian sử dụng: 20/11/2026 10:30")
    expect(html).not.toContain("HSD: 31/12/2026")
  })

  it("renders the expiry date for unused and expired vouchers", () => {
    const html = renderToStaticMarkup(
      <VoucherVaultTab
        {...baseProps}
        vaultVouchers={[
          {
            id: "unused-1",
            code: "CAT-NEW01",
            name: "Unused voucher",
            discountTag: "10%",
            discountValue: 10,
            discountType: "Percentage",
            status: "unused",
            expiryDate: "01/01/2027",
            badge: "Chưa dùng",
          },
          {
            id: "expired-1",
            code: "CAT-OLD01",
            name: "Expired voucher",
            discountTag: "20k",
            discountValue: 20000,
            discountType: "FixedAmount",
            status: "expired",
            expiryDate: "01/01/2025",
            badge: "Hết hạn",
          },
        ]}
      />,
    )

    expect(html).toContain("Chưa dùng")
    expect(html).toContain("Hết hạn")
    expect(html).toContain("HSD: 01/01/2027")
    expect(html).toContain("HSD: 01/01/2025")
  })
})
