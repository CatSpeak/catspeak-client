// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { Provider } from "react-redux"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { store } from "@/store"
import VoucherCard from "./VoucherCard"

const t = {
  billing: {
    checkoutClass: {
      sponsorInstructorBadge: "INSTRUCTOR",
      maxDiscountLabel: "Max discount",
      expiry: "Expiry",
      neverExpires: "Never expires",
      applied: "Applied",
      use: "Use",
      sponsorInstructor: "Instructor",
      ineligible: "Not eligible",
      categoryExpired: "Expired",
      categoryExhausted: "Exhausted",
    },
  },
}

const baseVoucher = {
  id: 1,
  code: "CAT50",
  description: "50% off tuition",
  sponsorType: "CatSpeak",
  discountType: "Percentage",
  discountValue: 50,
  isNeverExpired: true,
  validTo: "2030-01-01T00:00:00Z",
}

const classOf = (el) => el?.getAttribute("class") || ""

describe("VoucherCard accessible contrast", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
    document.body.innerHTML = ""
  })

  const renderCard = async (props = {}) => {
    await act(async () => {
      root.render(
        <Provider store={store}>
          <VoucherCard
            voucher={baseVoucher}
            category="valid"
            isSelected={false}
            canUse
            onToggleVoucher={vi.fn()}
            orderAmount={100000}
            t={t}
            {...props}
          />
        </Provider>,
      )
    })
  }

  const remount = async (props = {}) => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    await renderCard(props)
  }

  it("renders a valid voucher with WCAG emerald tokens and no legacy hex colours", async () => {
    await renderCard()

    const card = container.firstElementChild
    expect(classOf(card)).toContain("bg-emerald-50")
    expect(classOf(card)).toContain("border-emerald-200")

    const icon = container.querySelector("svg")
    expect(classOf(icon)).toContain("text-emerald-700")
    expect(classOf(icon)).toContain("dark:text-emerald-300")

    expect(card.innerHTML).not.toMatch(/#00A854|#E8F8F0|#16A34A/i)
  })

  it("renders an ineligible voucher with readable amber tokens", async () => {
    await renderCard({ category: "ineligible", canUse: false })

    const card = container.firstElementChild
    expect(classOf(card)).toContain("bg-amber-50")
    expect(classOf(card)).toContain("border-amber-200")

    const reason = Array.from(container.querySelectorAll("span")).find((el) =>
      el.textContent.includes("Not eligible"),
    )
    expect(reason).toBeTruthy()
    expect(classOf(reason)).toContain("text-amber-800")
    expect(classOf(reason)).toContain("dark:text-amber-300")
    expect(card.innerHTML).not.toMatch(/#F59F00|#FFF8E6|#FDE3A7/i)
  })

  it("renders an expired voucher with red tokens and no dimming opacity", async () => {
    await renderCard({ category: "expired", canUse: false })

    const card = container.firstElementChild
    expect(classOf(card)).toContain("bg-red-50")
    expect(classOf(card)).toContain("border-red-200")
    expect(classOf(card)).not.toContain("opacity-80")

    const icon = container.querySelector("svg")
    expect(classOf(icon)).toContain("text-red-700")
    expect(classOf(icon)).toContain("dark:text-red-300")
  })

  it("renders sponsor badges with accessible on-badge contrast", async () => {
    await renderCard()

    const catBadge = Array.from(container.querySelectorAll("span")).find(
      (el) => el.textContent.trim() === "CATSPEAK",
    )
    expect(catBadge).toBeTruthy()
    expect(classOf(catBadge)).toContain("bg-amber-400")
    expect(classOf(catBadge)).toContain("text-amber-950")

    await remount({ voucher: { ...baseVoucher, sponsorType: "Instructor" } })

    const instructorBadge = Array.from(container.querySelectorAll("span")).find(
      (el) => el.textContent.trim() === "INSTRUCTOR",
    )
    expect(instructorBadge).toBeTruthy()
    expect(classOf(instructorBadge)).toContain("bg-blue-200")
    expect(classOf(instructorBadge)).toContain("text-blue-900")
  })
})