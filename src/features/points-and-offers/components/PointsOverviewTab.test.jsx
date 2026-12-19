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

describe("[BUG-10] PointsOverviewTab guest state", () => {
  it("renders the guest CTA and never the overview error", () => {
    const html = renderToStaticMarkup(
      <PointsOverviewTab
        {...baseProps}
        isAuthenticated={false}
        isError
        openAuthModal={vi.fn()}
      />,
    )

    expect(html).toContain("Đăng nhập để tích điểm")
    expect(html).toContain(translations.vi.pointsAndOffers.guest.login)
    expect(html).not.toContain("Không thể tải dữ liệu điểm thưởng")
  })
})

describe("PointsOverviewTab expiring points", () => {
  it("renders the expiring alert from userPoints.expiringPoints", () => {
    const html = renderToStaticMarkup(
      <PointsOverviewTab
        {...baseProps}
        userPoints={{
          availablePoints: 100,
          expiringPoints: 140,
          expiringBefore: "31/12/2026",
          totalAccumulated: 300,
          totalRedeemed: 200,
        }}
      />,
    )

    expect(html).toContain(
      translations.vi.pointsAndOffers.overview.stats.expiringSoon,
    )
    expect(html).toContain("140")
    expect(html).toContain("31/12/2026")
  })

  it("shows a points-needed badge for previews the learner cannot redeem yet", () => {
    const html = renderToStaticMarkup(
      <PointsOverviewTab
        {...baseProps}
        userPoints={{ availablePoints: 0, totalAccumulated: 0, totalRedeemed: 0 }}
        redeemableVouchers={[
          {
            id: "preview-1",
            title: "Premium voucher",
            pointsRequired: 500,
            stock: 3,
            isRedeemable: true,
            badge: "Giảm 50k",
            expiryDate: "Hạn 30 ngày",
          },
        ]}
      />,
    )

    expect(html).toContain("Premium voucher")
    expect(html).toContain("Cần thêm 500 điểm")
    expect(html).toContain("disabled")
  })
})