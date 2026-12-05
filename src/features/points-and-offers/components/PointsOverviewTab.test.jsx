// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { translations } from "@/shared/i18n"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: translations.vi }),
}))

import PointsOverviewTab from "./PointsOverviewTab"

const baseProps = {
  userPoints: { availablePoints: 0, totalAccumulated: 0, totalRedeemed: 0 },
  earningMethods: [],
  pointHistory: [],
  redeemableVouchers: [],
  onNavigateTab: vi.fn(),
  onRedeemVoucher: vi.fn(),
}

describe("PointsOverviewTab error state", () => {
  it("shows an explicit error and retry instead of zero balances", () => {
    const html = renderToStaticMarkup(
      <PointsOverviewTab {...baseProps} isError onRetry={vi.fn()} />,
    )
    expect(html).toContain("Không thể tải dữ liệu điểm thưởng")
    expect(html).toContain(translations.vi.pointsAndOffers.modals.error.retryBtn)
    expect(html).not.toContain("Tổng điểm đã tích lũy")
  })

  it("does not render the error state while loading", () => {
    const html = renderToStaticMarkup(
      <PointsOverviewTab {...baseProps} isLoading isError onRetry={vi.fn()} />,
    )
    expect(html).toContain("animate-pulse")
    expect(html).not.toContain("Không thể tải dữ liệu điểm thưởng")
  })
})