// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import HeaderUserControls from "./HeaderUserControls"

const state = vi.hoisted(() => ({
  isAuthenticated: true,
  wallet: { paidBalanceVnd: 250000, promoBalanceVnd: 50000 },
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ isAuthenticated: state.isAuthenticated }),
}))

vi.mock("@/store/api/paymentsApi", () => ({
  useGetLearnerWalletQuery: () => ({ data: state.wallet }),
}))

vi.mock("@/shared/context/LanguageContext", async () => {
  const en = (await import("@/features/billing/i18n/en")).default
  return { useLanguage: () => ({ t: en, language: "en" }) }
})

vi.mock("@/features/user/components/ProfileDropdown", () => ({
  default: () => <div data-testid="profile" />,
}))
vi.mock("@/features/chat", () => ({ MessageWidget: () => null }))
vi.mock("@/features/notifications", () => ({ NotificationWidget: () => null }))

let container
let root

const render = () => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(
      <MemoryRouter>
        <HeaderUserControls />
      </MemoryRouter>,
    )
  })
  return container
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  state.isAuthenticated = true
  state.wallet = { paidBalanceVnd: 250000, promoBalanceVnd: 50000 }
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  document.body.innerHTML = ""
})

describe("Ticket 23D: Header wallet pill", () => {
  it("links an authenticated learner to /billing?tab=wallet with the combined balance", () => {
    const rendered = render()
    const pill = rendered.querySelector('[data-testid="header-wallet-pill"]')

    expect(pill).toBeTruthy()
    expect(pill.tagName.toLowerCase()).toBe("a")
    expect(pill.getAttribute("href")).toBe("/billing?tab=wallet")
    expect(pill.className).toContain("min-h-[44px]")
    expect(pill.textContent).toContain("300,000")
    expect(pill.getAttribute("aria-label")).toContain("Open credit wallet")
  })

  it("hides the pill for guests", () => {
    state.isAuthenticated = false
    const rendered = render()

    expect(rendered.querySelector('[data-testid="header-wallet-pill"]')).toBeNull()
  })
})
