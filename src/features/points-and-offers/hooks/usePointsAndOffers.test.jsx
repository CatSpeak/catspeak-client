// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter, useLocation } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: {} }),
}))

vi.mock("react-redux", () => ({
  useSelector: () => ({ id: 1 }),
}))

vi.mock("@/shared/hooks/useSubmitLock", () => ({
  useSubmitLock: () => ({ runLocked: (fn) => fn() }),
}))

vi.mock("../api/pointApi", () => ({
  useGetPointsOverviewQuery: () => ({
    data: {
      balance: 100,
      expiringSoon: 0,
      totalEarned: 100,
      totalRedeemed: 0,
      recentActivities: [],
    },
    isLoading: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useGetPointsHistoryQuery: () => ({
    data: [],
    isLoading: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useGetVoucherTemplatesQuery: () => ({
    data: [],
    isLoading: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useGetVoucherInventoryQuery: () => ({
    data: [],
    isLoading: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useRedeemVoucherMutation: () => [vi.fn(), { isLoading: false }],
}))

import { MODAL_STEPS, TAB_KEYS, usePointsAndOffers } from "./usePointsAndOffers"

const VOUCHER = {
  id: 7,
  templateId: 7,
  title: "Voucher giảm 50K",
  name: "Voucher giảm 50K",
  description: "Áp dụng khi thanh toán khóa học",
  status: "available",
  stock: 5,
  pointsRequired: 10,
  isRedeemable: true,
}

const Probe = () => {
  const {
    activeTab,
    modalStep,
    handleOpenExchangeModal,
    handleGoToVault,
  } = usePointsAndOffers()
  const { search } = useLocation()

  return (
    <div>
      <span data-probe="tab">{activeTab}</span>
      <span data-probe="step">{modalStep ?? "none"}</span>
      <span data-probe="search">{search}</span>
      <button type="button" onClick={() => handleOpenExchangeModal(VOUCHER)}>
        open
      </button>
      <button type="button" onClick={handleGoToVault}>
        go-to-vault
      </button>
    </div>
  )
}

const readProbe = (name) =>
  document.querySelector(`[data-probe="${name}"]`)?.textContent

const findButton = (label) =>
  Array.from(document.querySelectorAll("button")).find(
    (button) => button.textContent === label,
  )

describe("usePointsAndOffers.handleGoToVault", () => {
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

  it("closes the success modal and leaves ?tab=vault as the final search param", async () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/points-and-offers?tab=exchange"]}>
          <Probe />
        </MemoryRouter>,
      )
    })

    expect(readProbe("tab")).toBe(TAB_KEYS.EXCHANGE)
    expect(readProbe("step")).toBe("none")

    await act(async () => {
      findButton("open").click()
    })
    expect(readProbe("step")).toBe(MODAL_STEPS.CONFIRM)

    await act(async () => {
      findButton("go-to-vault").click()
    })

    expect(readProbe("tab")).toBe(TAB_KEYS.VAULT)
    expect(readProbe("step")).toBe("none")
    expect(readProbe("search")).toContain("tab=vault")
  })
})
