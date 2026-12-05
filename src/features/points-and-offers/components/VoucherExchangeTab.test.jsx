// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { translations } from "@/shared/i18n"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: translations.vi }),
}))

import VoucherExchangeTab from "./VoucherExchangeTab"

describe("VoucherExchangeTab error state", () => {
  it("shows an error and retry instead of the empty 'no voucher' state", () => {
    const html = renderToStaticMarkup(
      <VoucherExchangeTab vouchers={[]} isError onRetry={vi.fn()} />,
    )
    expect(html).toContain("Không thể tải danh sách voucher")
    expect(html).toContain(translations.vi.pointsAndOffers.modals.error.retryBtn)
    expect(html).not.toContain(
      translations.vi.pointsAndOffers.exchange.empty.title,
    )
  })
})