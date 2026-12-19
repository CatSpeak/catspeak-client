// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: {} }),
}))

vi.mock("react-redux", () => ({
  useSelector: () => ({ id: 1 }),
  useDispatch: () => vi.fn(),
}))

vi.mock("@/shared/hooks/useSubmitLock", () => ({
  useSubmitLock: () => ({ runLocked: (fn) => fn() }),
}))

vi.mock("../api/pointApi", () => ({
  useGetPointsOverviewQuery: () => ({
    data: {
      balance: 0,
      expiringSoon: 140,
      expiringSoonDate: "31/12/2026",
      totalEarned: 500,
      totalRedeemed: 500,
      recentActivities: [],
    },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useGetPointsHistoryQuery: () => ({
    data: [],
    isLoading: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useGetVoucherTemplatesQuery: () => ({
    data: [
      {
        templateId: 1,
        name: "Premium voucher",
        discountType: "FixedAmount",
        discountValue: 50000,
        pointsRequired: 500,
        stock: 3,
        isRedeemable: false,
        notRedeemableReason: "Bạn cần thêm 500 điểm",
      },
    ],
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useGetVoucherInventoryQuery: () => ({
    data: [],
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useRedeemVoucherMutation: () => [vi.fn(), { isLoading: false }],
}))

import { usePointsAndOffers } from "./usePointsAndOffers"

const Probe = () => {
  const { userPoints, redeemablePreviewVouchers } = usePointsAndOffers()
  return (
    <div>
      <span data-probe="expiring-points">{userPoints.expiringPoints}</span>
      <span data-probe="expiring-before">{userPoints.expiringBefore}</span>
      <span data-probe="preview-count">{redeemablePreviewVouchers.length}</span>
      <span data-probe="preview-title">
        {redeemablePreviewVouchers[0]?.title || ""}
      </span>
    </div>
  )
}

const readProbe = (name) =>
  document.querySelector(`[data-probe="${name}"]`)?.textContent

describe("usePointsAndOffers expiring points and preview vouchers", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    document.body.innerHTML = ""
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("exposes expiringPoints and expiringBefore from the overview payload", () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/points-and-offers"]}>
          <Probe />
        </MemoryRouter>,
      )
    })

    expect(readProbe("expiring-points")).toBe("140")
    expect(readProbe("expiring-before")).toBe("31/12/2026")
  })

  it("previews redeemable vouchers even when the learner lacks points", () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/points-and-offers"]}>
          <Probe />
        </MemoryRouter>,
      )
    })

    expect(readProbe("preview-count")).toBe("1")
    expect(readProbe("preview-title")).toBe("Premium voucher")
  })
})
