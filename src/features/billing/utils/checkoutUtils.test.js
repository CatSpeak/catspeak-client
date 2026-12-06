// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest"
import {
  calculateVoucherDiscountsSequential,
  formatCurrency,
  isVoucherCombinableWithSelection,
  resolveFormattingLocale,
  translateIneligibleReason,
} from "./checkoutUtils"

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

describe("checkoutUtils locale-aware formatting", () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.lang = ""
  })

  it("maps each interface language to its Intl locale", () => {
    expect(resolveFormattingLocale("vi")).toBe("vi-VN")
    expect(resolveFormattingLocale("en")).toBe("en-US")
    expect(resolveFormattingLocale("ja")).toBe("ja-JP")
    expect(resolveFormattingLocale("zh")).toBe("zh-CN")
  })

  it("formats VND with the locale group separator", () => {
    expect(formatCurrency(1000, "vi")).toContain("1.000")
    expect(formatCurrency(1000, "en")).toContain("1,000")
    expect(formatCurrency(1000, "ja")).toContain("1,000")
    expect(formatCurrency(1000, "zh")).toContain("1,000")
  })

  it("falls back to the persisted interface language", () => {
    localStorage.setItem("interfaceLanguage", "ja")

    expect(resolveFormattingLocale()).toBe("ja-JP")
    expect(formatCurrency(2500000)).toContain("2,500,000")
  })

  it("falls back to the document language and then to vi-VN", () => {
    document.documentElement.lang = "zh"
    expect(resolveFormattingLocale()).toBe("zh-CN")

    document.documentElement.lang = ""
    expect(resolveFormattingLocale()).toBe("vi-VN")
  })

  it("localizes voucher ineligible reasons with the provided language", () => {
    const tc = { reasonMinOrder: "Order must reach {{minAmount}} (currently {{currentAmount}})" }
    const message = translateIneligibleReason(
      { ineligibleReasonCode: "VOUCHER_MIN_ORDER_AMOUNT", minOrderAmount: 500000 },
      tc,
      { orderAmount: 250000, category: "min_order", language: "en" },
    )

    expect(message).toContain("500,000")
    expect(message).toContain("250,000")
  })

  it("maps lookup error codes and raw reason strings to localized copy", () => {
    const tc = {
      reasonNotCombinable: "No combining",
      reasonNotStartedYet: "Not started",
      reasonPointAlreadyUsed: "Point code used",
      reasonInternalCourseOnly: "Internal only",
      reasonSpecificInstructorOnly: "Specific instructor",
      reasonNotApplicableForClass: "Wrong class",
      reasonPointRedemptionRequired: "Redeem first",
    }

    expect(translateIneligibleReason("VOUCHER_NOT_COMBINABLE", tc)).toBe(
      "No combining",
    )
    expect(translateIneligibleReason("VOUCHER_NOT_STARTED_YET", tc)).toBe(
      "Not started",
    )
    expect(translateIneligibleReason("POINT_VOUCHER_ALREADY_USED", tc)).toBe(
      "Point code used",
    )
    expect(translateIneligibleReason("INTERNAL_COURSE_ONLY", tc)).toBe(
      "Internal only",
    )
    expect(translateIneligibleReason("SPECIFIC_INSTRUCTOR_ONLY", tc)).toBe(
      "Specific instructor",
    )
    expect(translateIneligibleReason("NOT_APPLICABLE_FOR_CLASS", tc)).toBe(
      "Wrong class",
    )
    expect(
      translateIneligibleReason("POINT_VOUCHER_REDEMPTION_REQUIRED", tc),
    ).toBe("Redeem first")
  })
})

describe("isVoucherCombinableWithSelection", () => {
  const base = { id: 1 }
  const exclusive = { id: 2, isNotCombineOther: true, code: "GV-EXCLUSIVE" }

  it("allows the first voucher and already-selected vouchers", () => {
    expect(isVoucherCombinableWithSelection(base, [])).toBe(true)
    expect(isVoucherCombinableWithSelection(base, [base])).toBe(true)
  })

  it("blocks combining a non-combinable voucher with any other voucher", () => {
    expect(isVoucherCombinableWithSelection(exclusive, [base])).toBe(false)
    expect(isVoucherCombinableWithSelection(base, [exclusive])).toBe(false)
  })

  it("allows combinable vouchers to stack", () => {
    expect(
      isVoucherCombinableWithSelection({ id: 3 }, [base, { id: 4 }]),
    ).toBe(true)
  })
})
