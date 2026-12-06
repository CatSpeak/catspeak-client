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

const authState = vi.hoisted(() => ({ isAuthenticated: true }))

const apiFlags = vi.hoisted(() => ({
  overviewError: false,
  templatesError: false,
  inventoryError: false,
  overviewRefetch: vi.fn(),
  templatesRefetch: vi.fn(),
  inventoryRefetch: vi.fn(),
}))

const queryOptions = vi.hoisted(() => ({
  overview: null,
  history: null,
  templates: null,
  inventory: null,
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => authState,
}))

vi.mock("../api/pointApi", () => ({
  useGetPointsOverviewQuery: (_arg, options) => {
    queryOptions.overview = options
    return {
      data: {
        balance: 100,
        expiringSoon: 0,
        totalEarned: 100,
        totalRedeemed: 0,
        recentActivities: [],
      },
      isLoading: false,
      isFetching: false,
      isError: apiFlags.overviewError,
      refetch: apiFlags.overviewRefetch,
    }
  },
  useGetPointsHistoryQuery: (_arg, options) => {
    queryOptions.history = options
    return {
      data: [],
      isLoading: false,
      isFetching: false,
      refetch: vi.fn(),
    }
  },
  useGetVoucherTemplatesQuery: (_arg, options) => {
    queryOptions.templates = options
    return {
      data: [],
      isLoading: false,
      isFetching: false,
      isError: apiFlags.templatesError,
      refetch: apiFlags.templatesRefetch,
    }
  },
  useGetVoucherInventoryQuery: (_arg, options) => {
    queryOptions.inventory = options
    return {
      data: [],
      isLoading: false,
      isFetching: false,
      isError: apiFlags.inventoryError,
      refetch: apiFlags.inventoryRefetch,
    }
  },
  useRedeemVoucherMutation: () => [vi.fn(), { isLoading: false }],
}))

import { MODAL_STEPS, TAB_KEYS, usePointsAndOffers } from "./usePointsAndOffers"

const VOUCHER = {
  id: 7,
  code: "SAVE50",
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
    handleUseVoucher,
    isErrorOverview,
    isErrorTemplates,
    isErrorInventory,
  } = usePointsAndOffers()
  const { pathname, search } = useLocation()

  return (
    <div>
      <span data-probe="tab">{activeTab}</span>
      <span data-probe="step">{modalStep ?? "none"}</span>
      <span data-probe="search">{search}</span>
      <span data-probe="path">{pathname}</span>
      <span data-probe="err-overview">{String(isErrorOverview)}</span>
      <span data-probe="err-templates">{String(isErrorTemplates)}</span>
      <span data-probe="err-inventory">{String(isErrorInventory)}</span>
      <button type="button" onClick={() => handleOpenExchangeModal(VOUCHER)}>
        open
      </button>
      <button type="button" onClick={handleGoToVault}>
        go-to-vault
      </button>
      <button type="button" onClick={() => handleUseVoucher(VOUCHER)}>
        use-voucher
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
    authState.isAuthenticated = true
    apiFlags.overviewError = false
    apiFlags.templatesError = false
    apiFlags.inventoryError = false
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

describe("usePointsAndOffers error surfacing and voucher use", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    authState.isAuthenticated = true
    apiFlags.overviewError = false
    apiFlags.templatesError = false
    apiFlags.inventoryError = false
    document.body.innerHTML = ""
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const renderProbe = () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/points-and-offers?tab=vault"]}>
          <Probe />
        </MemoryRouter>,
      )
    })
  }

  it("exposes query errors instead of masking them as zero balances", () => {
    apiFlags.overviewError = true
    apiFlags.templatesError = true
    apiFlags.inventoryError = true
    renderProbe()
    expect(readProbe("err-overview")).toBe("true")
    expect(readProbe("err-templates")).toBe("true")
    expect(readProbe("err-inventory")).toBe("true")
  })

  it("[BUG-10] skips private point queries for guests but loads voucher templates", () => {
    authState.isAuthenticated = false
    renderProbe()

    expect(queryOptions.overview?.skip).toBe(true)
    expect(queryOptions.history?.skip).toBe(true)
    expect(queryOptions.inventory?.skip).toBe(true)
    expect(queryOptions.templates?.skip).toBeFalsy()
  })

  it("copies the voucher code and navigates to explore-courses on use", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    })
    renderProbe()
    await act(async () => {
      findButton("use-voucher").click()
    })
    expect(writeText).toHaveBeenCalledWith("SAVE50")
    expect(readProbe("path")).toBe("/workspace/explore-courses")
  })
})