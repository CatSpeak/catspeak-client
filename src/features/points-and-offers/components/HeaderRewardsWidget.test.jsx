// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const state = vi.hoisted(() => ({
  isAuthenticated: false,
  overview: { data: undefined },
  templates: {
    data: [],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  },
}))

const navigate = vi.hoisted(() => vi.fn())
const openAuthModal = vi.hoisted(() => vi.fn())
const clearPendingVoucherIntent = vi.hoisted(() => vi.fn())
const refetchTemplates = vi.hoisted(() => vi.fn())
const mockOverviewQuery = vi.hoisted(() => vi.fn())
const mockTemplatesQuery = vi.hoisted(() => vi.fn())

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {}, language: "vi" }),
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ isAuthenticated: state.isAuthenticated }),
}))

vi.mock("@/shared/context/AuthModalContext", () => ({
  useAuthModal: () => ({ openAuthModal }),
}))

vi.mock("react-router-dom", () => ({
  useNavigate: () => navigate,
}))

vi.mock("../api/pointApi", () => ({
  useGetPointsOverviewQuery: (...args) => mockOverviewQuery(...args),
  useGetVoucherTemplatesQuery: (...args) => mockTemplatesQuery(...args),
}))

vi.mock("../utils/pendingVoucherIntent", () => ({
  clearPendingVoucherIntent,
}))

vi.mock("@/shared/components/ui/Popover", async () => {
  const ReactModule = await import("react")
  function MockPopover({ trigger, content, onOpenChange, isOpen, openOnHover }) {
    const [internalOpen, setInternalOpen] = ReactModule.useState(false)
    const open = isOpen === undefined ? internalOpen : isOpen
    const setOpen = (next) => {
      setInternalOpen(next)
      onOpenChange?.(next)
    }
    return ReactModule.createElement(
      "div",
      { "data-testid": "popover-root" },
      ReactModule.createElement(
        "div",
        {
          "data-testid": "popover-trigger",
          onMouseOver: () => {
            if (openOnHover && !open) setOpen(true)
          },
          onClick: () => setOpen(!open),
        },
        trigger,
      ),
      open
        ? ReactModule.createElement(
            "div",
            { "data-testid": "popover-content" },
            content,
          )
        : null,
    )
  }
  return { default: MockPopover }
})

import HeaderRewardsWidget from "./HeaderRewardsWidget"

const offers = [
  { templateId: 1, name: "Offer 100", pointsRequired: 100, stock: 5, status: "Available" },
  { templateId: 2, name: "Offer 200", pointsRequired: 200, stock: 5, status: "Available" },
  { templateId: 3, name: "Offer 300", pointsRequired: 300, stock: 5, status: "Available" },
  { templateId: 4, name: "Offer 400", pointsRequired: 400, stock: 5, status: "Available" },
  { templateId: 5, name: "Expired Offer", pointsRequired: 10, stock: 5, status: "Expired" },
  { templateId: 6, name: "Paused Offer", pointsRequired: 20, stock: 5, status: "Paused" },
  { templateId: 7, name: "Out Of Stock Offer", pointsRequired: 30, stock: 0, status: "Available" },
]

describe("HeaderRewardsWidget", () => {
  let container
  let root

  const renderWidget = () => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => {
      root.render(<HeaderRewardsWidget />)
    })
  }

  const hoverPopover = () => {
    const wrapper = document.querySelector('[data-testid="popover-trigger"]')
    expect(wrapper).not.toBeNull()
    act(() => {
      wrapper.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }))
    })
  }

  const findButtonByText = (text) =>
    [...document.querySelectorAll("button")].find(
      (button) => button.textContent.trim() === text,
    )

  beforeEach(() => {
    state.isAuthenticated = false
    state.overview = { data: undefined }
    state.templates = {
      data: [],
      isLoading: false,
      isError: false,
      refetch: refetchTemplates,
    }
    navigate.mockClear()
    openAuthModal.mockClear()
    clearPendingVoucherIntent.mockClear()
    refetchTemplates.mockClear()
    mockOverviewQuery.mockReset()
    mockTemplatesQuery.mockReset()
    mockOverviewQuery.mockImplementation(() => state.overview)
    mockTemplatesQuery.mockImplementation(() => state.templates)
    window.innerWidth = 1024
    window.matchMedia = vi.fn().mockImplementation(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
  })

  afterEach(() => {
    act(() => root?.unmount())
    container?.remove()
    document.body.innerHTML = ""
  })

  it("guest renders the CTA, top 3 active offers, and login button wired to auth modal", () => {
    state.templates = { ...state.templates, data: offers }
    renderWidget()

    expect(document.body.textContent).toContain("Nhận quà ngay")

    hoverPopover()

    expect(document.body.textContent).toContain("Offer 100")
    expect(document.body.textContent).toContain("Offer 200")
    expect(document.body.textContent).toContain("Offer 300")
    expect(document.body.textContent).not.toContain("Offer 400")
    expect(document.body.textContent).not.toContain("Expired Offer")
    expect(document.body.textContent).not.toContain("Paused Offer")
    expect(document.body.textContent).not.toContain("Out Of Stock Offer")
    expect(document.body.textContent).toContain("Xem tất cả")
    expect(document.body.textContent).toContain("Đăng nhập để nhận quà")

    const loginButton = findButtonByText("Đăng nhập để nhận quà")
    expect(loginButton).toBeTruthy()
    act(() => {
      loginButton.click()
    })

    expect(openAuthModal).toHaveBeenCalledTimes(1)
    expect(openAuthModal).toHaveBeenCalledWith(
      "login",
      "/workspace/points-and-offers",
    )
    expect(clearPendingVoucherIntent).toHaveBeenCalledTimes(1)
    expect(navigate).not.toHaveBeenCalled()
  })

  it("authenticated user sees balance coin label and no guest login button", () => {
    state.isAuthenticated = true
    state.overview = { data: { balance: 500 } }
    state.templates = { ...state.templates, data: offers }
    renderWidget()

    expect(document.body.textContent).toContain("500 coin")
    hoverPopover()
    expect(document.body.textContent).not.toContain("Đăng nhập để nhận quà")
  })

  it("formats large balances compactly on mobile while keeping exact desktop label and aria-label", () => {
    state.isAuthenticated = true
    state.overview = { data: { balance: 12500 } }
    state.templates = { ...state.templates, data: offers }
    renderWidget()

    const triggerButton = container.querySelector("button")
    const mobileSpan = triggerButton.querySelector("span.md\\:hidden")
    const desktopSpan = triggerButton.querySelector("span.hidden.md\\:inline")
    const expectedCompact = new Intl.NumberFormat("vi-VN", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(12500)

    expect(mobileSpan).not.toBeNull()
    expect(desktopSpan).not.toBeNull()
    expect(mobileSpan.textContent).not.toBe("12.500")
    expect(mobileSpan.textContent).toBe(expectedCompact)
    expect(desktopSpan.textContent).toBe("12.500 coin")
    expect(triggerButton.getAttribute("aria-label")).toContain("12.500 coin")
  })

  it("shows the empty state when there are no active offers", () => {
    state.templates = { ...state.templates, data: [] }
    renderWidget()

    hoverPopover()
    expect(document.body.textContent).toContain(
      "Hiện chưa có ưu đãi đang áp dụng",
    )
  })

  it("shows the error state and retries via refetch only", () => {
    state.templates = {
      ...state.templates,
      data: undefined,
      isError: true,
      refetch: refetchTemplates,
    }
    renderWidget()

    hoverPopover()
    expect(document.body.textContent).toContain("Chưa tải được ưu đãi")

    const retryButton = findButtonByText("Thử lại")
    expect(retryButton).toBeTruthy()
    act(() => {
      retryButton.click()
    })

    expect(refetchTemplates).toHaveBeenCalledTimes(1)
    expect(navigate).not.toHaveBeenCalled()
    expect(openAuthModal).not.toHaveBeenCalled()
  })
})
