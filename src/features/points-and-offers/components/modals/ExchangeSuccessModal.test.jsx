// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import ExchangeSuccessModal from "./ExchangeSuccessModal"
import { translations } from "@/shared/i18n"

const mockState = {
  language: "vi",
  t: translations.vi,
}

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: mockState.language, t: mockState.t }),
}))

// Modal uses a portal + scroll lock, which does not render through SSR.
vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, children }) => (open ? children : null),
}))

describe("ExchangeSuccessModal Voucher Prefix Deduplication (M3B)", () => {
  it.each([
    ["vi", "Voucher đổi điểm giảm 50K"],
    ["en", "Voucher 50K Off"],
    ["ja", "バウチャー 50K割引"],
    ["zh", "优惠券 减50K"],
    ["zh", "代金券 减50K"],
  ])("never produces duplicated voucher prefix in %s (%s)", (lang, title) => {
    mockState.language = lang
    mockState.t = translations[lang]

    const html = renderToStaticMarkup(
      <ExchangeSuccessModal
        isOpen
        onClose={vi.fn()}
        onViewVault={vi.fn()}
        onCopyCode={vi.fn()}
        voucher={{
          code: "CAT50K",
          title,
          name: title,
          discountValue: 50000,
        }}
      />,
    )

    expect(html).toContain(translations[lang].pointsAndOffers.modals.success.title)
    expect(html).not.toContain("Voucher Voucher")
    expect(html).not.toContain("バウチャー「バウチャー")
    expect(html).not.toContain("バウチャー バウチャー")
    expect(html).not.toContain("优惠券 优惠券")
    expect(html).not.toContain("优惠券 代金券")
    expect(html).not.toContain("代金券 代金券")
    expect(html).toContain(title)
  })

  it.each([
    ["vi", "Giảm 50K", "Voucher Giảm 50K"],
    ["en", "50K Off", "Voucher 50K Off"],
    ["ja", "50K割引", "バウチャー「50K割引」"],
    ["zh", "满500减50", "优惠券 满500减50"],
  ])("keeps localized template prefix for non-prefixed title in %s", (lang, title, expectedText) => {
    mockState.language = lang
    mockState.t = translations[lang]

    const html = renderToStaticMarkup(
      <ExchangeSuccessModal
        isOpen
        onClose={vi.fn()}
        onViewVault={vi.fn()}
        onCopyCode={vi.fn()}
        voucher={{
          code: "CAT50K",
          title,
          name: title,
          discountValue: 50000,
        }}
      />,
    )

    expect(html).toContain(translations[lang].pointsAndOffers.modals.success.title)
    expect(html).toContain(expectedText)
  })
})
