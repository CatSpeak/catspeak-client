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

  it("uses distinct surfaces in both themes and checkout row corner radii", async () => {
    await renderCard()

    const card = container.firstElementChild
    expect(classOf(card)).toContain("bg-neutral-50")
    expect(classOf(card)).toContain("dark:bg-[#2B2B2B]")
    expect(classOf(card)).toContain("border-border")
    expect(classOf(card)).toContain("dark:border-darkBorder")
    expect(classOf(card)).toContain("first:rounded-t-xl")
    expect(classOf(card)).toContain("last:rounded-b-xl")
  })

  it("renders an ineligible voucher with readable amber tokens", async () => {
    await renderCard({ category: "ineligible", canUse: false })

    const reason = Array.from(container.querySelectorAll("p")).find((el) =>
      el.textContent.includes("Not eligible"),
    )
    expect(reason).toBeTruthy()
    expect(classOf(reason)).toContain("text-amber-800")
    expect(classOf(reason)).toContain("dark:text-amber-300")
  })

  it("renders an expired voucher with red tokens and no dimming opacity", async () => {
    await renderCard({ category: "expired", canUse: false })

    const card = container.firstElementChild
    expect(classOf(card)).toContain("bg-neutral-50")
    expect(classOf(card)).not.toContain("opacity-80")

    const reason = Array.from(container.querySelectorAll("p")).find((el) =>
      el.textContent.includes("Expired"),
    )
    expect(classOf(reason)).toContain("text-red-700")
    expect(classOf(reason)).toContain("dark:text-red-300")
  })

  it("renders sponsor badges with accessible on-badge contrast", async () => {
    await renderCard()

    const catBadge = Array.from(container.querySelectorAll("span")).find(
      (el) => el.textContent.trim() === "CATSPEAK",
    )
    expect(catBadge).toBeTruthy()
    expect(classOf(catBadge)).toContain("bg-gray-100")
    expect(classOf(catBadge)).toContain("text-gray-700")

    await remount({ voucher: { ...baseVoucher, sponsorType: "Instructor" } })

    const instructorBadge = Array.from(container.querySelectorAll("span")).find(
      (el) => el.textContent.trim() === "INSTRUCTOR",
    )
    expect(instructorBadge).toBeTruthy()
    expect(classOf(instructorBadge)).toContain("bg-gray-100")
    expect(classOf(instructorBadge)).toContain("text-gray-700")
  })
})
