import { describe, expect, it } from "vitest"
import { calculateVoucherDiscountsSequential } from "./checkoutUtils"

describe("calculateVoucherDiscountsSequential (CS-14)", () => {
  it("applies percentages to the remaining amount, not the original subtotal", () => {
    const { details, totalDiscount } = calculateVoucherDiscountsSequential(
      [
        { id: 1, discountType: "Percentage", discountValue: 50 },
        { id: 2, discountType: "Percentage", discountValue: 50 },
      ],
      1_000_000,
    )

    expect(details.map((item) => item.discountAmount)).toEqual([500_000, 250_000])
    expect(totalDiscount).toBe(750_000)
  })

  it("never discounts more than the subtotal", () => {
    const { details, totalDiscount } = calculateVoucherDiscountsSequential(
      [
        { id: 1, discountType: "FixedAmount", discountValue: 800_000 },
        { id: 2, discountType: "FixedAmount", discountValue: 800_000 },
      ],
      1_000_000,
    )

    expect(details.map((item) => item.discountAmount)).toEqual([800_000, 200_000])
    expect(totalDiscount).toBe(1_000_000)
  })

  it("caps a percentage voucher by maxDiscountAmount before overlapping", () => {
    const { details, totalDiscount } = calculateVoucherDiscountsSequential(
      [
        {
          id: 1,
          discountType: "Percentage",
          discountValue: 50,
          maxDiscountAmount: 100_000,
        },
        { id: 2, discountType: "FixedAmount", discountValue: 50_000 },
      ],
      400_000,
    )

    expect(details.map((item) => item.discountAmount)).toEqual([100_000, 50_000])
    expect(totalDiscount).toBe(150_000)
  })
})
