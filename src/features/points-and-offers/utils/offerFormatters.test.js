import { describe, expect, it } from "vitest"
import { vi as viLocale } from "../i18n/vi"
import { en } from "../i18n/en"
import { zh } from "../i18n/zh"
import { ja } from "../i18n/ja"
import {
  getNumberLocale,
  formatCurrencyAmount,
  formatDiscountSymbol,
  formatCompactFixedAmount,
  formatDiscountBadge,
  getLocalizedIneligibleReason,
  getLocalizedTargetAudience,
  getLocalizedBenefitSummary,
  getLocalizedConditions,
  getLocalizedUsageInstructions,
} from "./offerFormatters"

const VI_LEAK_TOKENS = [
  "Khả dụng",
  "Hết lượt",
  "Hạn đổi",
  "điểm",
  "Giảm ",
  "Đối tượng áp dụng",
  "Điều kiện",
  "Học viên",
  "Áp dụng cho",
]

const localePoints = {
  en: en.pointsAndOffers,
  zh: zh.pointsAndOffers,
  ja: ja.pointsAndOffers,
}

const percentageVoucher = {
  id: 1,
  discountType: "Percentage",
  discountValue: 10,
  maxDiscountAmount: 100000,
  minOrderAmount: 200000,
  minLearners: 5,
  isOnlyNewUser: true,
  isNotCombineOther: true,
  sponsorType: "CatSpeak",
  scopeType: "All",
  notRedeemableReasonCode: "INSUFFICIENT_POINTS",
  limitPerUser: 3,
  missingPoints: 200,
  // Poisoned legacy Vietnamese payload strings that must be ignored per locale.
  notRedeemableReason: "Cần thêm 200 điểm",
  targetAudienceLabel: "Học viên mới",
  benefitSummary: "Giảm 10%",
  usageInstructions: ["Dùng điểm để đổi"],
}

const fixedVoucher = {
  id: 2,
  discountType: "FixedAmount",
  discountValue: 500000,
  sponsorType: "Instructor",
  scopeType: "SpecificClasses",
}

describe("offerFormatters localization", () => {
  it.each(["en", "zh", "ja"])(
    "localizes all ineligible reason codes for %s without Vietnamese leaks",
    (language) => {
      const pt = localePoints[language]
      const expectedByCode = {
        EXPIRED: pt.detail.reasons.expired,
        PAUSED: pt.detail.reasons.paused,
        OUT_OF_STOCK: pt.detail.reasons.outOfStock,
        LIMIT_REACHED: pt.detail.reasons.limitReached.replace("{{limit}}", "3"),
        NOT_ELIGIBLE_AUDIENCE: pt.detail.reasons.notEligibleAudience,
        INSUFFICIENT_POINTS: pt.detail.reasons.insufficientPoints.replace(
          "{{points}}",
          "200",
        ),
      }

      for (const [code, expected] of Object.entries(expectedByCode)) {
        const reason = getLocalizedIneligibleReason(
          { ...percentageVoucher, notRedeemableReasonCode: code },
          200,
          pt,
        )
        expect(typeof reason).toBe("string")
        expect(reason.trim().length).toBeGreaterThan(0)
        expect(reason).toBe(expected)
        expect(reason).not.toBe(percentageVoucher.notRedeemableReason)
        for (const token of VI_LEAK_TOKENS) {
          expect(reason).not.toContain(token)
        }
      }
    },
  )

  it.each(["en", "zh", "ja"])(
    "localizes offer fields, conditions, instructions and badges for %s without Vietnamese leaks",
    (language) => {
      const pt = localePoints[language]
      const outputs = [
        getLocalizedTargetAudience(percentageVoucher, pt),
        getLocalizedBenefitSummary(percentageVoucher, pt, language),
        getLocalizedBenefitSummary(fixedVoucher, pt, language),
        getLocalizedConditions(percentageVoucher, pt, language),
        getLocalizedConditions(fixedVoucher, pt, language),
        ...getLocalizedUsageInstructions(percentageVoucher, pt),
        ...getLocalizedUsageInstructions(fixedVoucher, pt),
        formatDiscountBadge(
          "Percentage",
          percentageVoucher.discountValue,
          pt.cards,
          language,
          pt.detail,
        ),
        formatDiscountBadge(
          "FixedAmount",
          fixedVoucher.discountValue,
          pt.cards,
          language,
          pt.detail,
        ),
        formatDiscountSymbol("Percentage", language),
        formatDiscountSymbol("FixedAmount", language),
      ]

      expect(outputs.length).toBeGreaterThan(0)
      for (const output of outputs) {
        expect(typeof output).toBe("string")
        expect(output.trim().length).toBeGreaterThan(0)
        for (const token of VI_LEAK_TOKENS) {
          expect(output).not.toContain(token)
        }
      }
    },
  )

  it("maps languages to number locales", () => {
    expect(getNumberLocale("vi")).toBe("vi-VN")
    expect(getNumberLocale("en")).toBe("en-US")
    expect(getNumberLocale("zh")).toBe("zh-CN")
    expect(getNumberLocale("ja")).toBe("ja-JP")
  })

  it("returns Vietnamese formatting for the vi locale", () => {
    const viPt = viLocale.pointsAndOffers

    expect(
      formatDiscountBadge("Percentage", 10, viPt.cards, "vi", viPt.detail),
    ).toBe("Giảm 10%")

    const fixedBadge = formatDiscountBadge(
      "FixedAmount",
      500000,
      viPt.cards,
      "vi",
      viPt.detail,
    )
    expect(fixedBadge).toContain("500k")
    expect(formatCompactFixedAmount(500000, "vi")).toBe("500k")

    expect(formatDiscountSymbol("FixedAmount", "vi")).toBe("đ")
    expect(formatDiscountSymbol("Percentage", "vi")).toBe("%")

    expect(getLocalizedTargetAudience(percentageVoucher, viPt)).toContain(
      "Học viên mới",
    )
    expect(getLocalizedBenefitSummary(percentageVoucher, viPt, "vi")).toBe(
      "Giảm 10% học phí (tối đa 100.000 đ)",
    )
    expect(formatCurrencyAmount(500000, "vi", viPt.detail)).toBe("500.000 đ")
  })

  it.each([
    ["vi", "2.200"],
    ["en", "2,200"],
    ["zh", "2,200"],
    ["ja", "2,200"],
  ])(
    "formats missingPoints for INSUFFICIENT_POINTS in %s locale (%s)",
    (language, expectedFormatted) => {
      const pt =
        language === "vi" ? viLocale.pointsAndOffers : localePoints[language]
      const item = {
        notRedeemableReasonCode: "INSUFFICIENT_POINTS",
        missingPoints: 2200,
      }

      const withCode = getLocalizedIneligibleReason(item, 2200, pt, language)
      expect(withCode).toContain(expectedFormatted)
      expect(withCode).not.toContain("2200")

      const withoutCode = getLocalizedIneligibleReason(
        { ...item, notRedeemableReasonCode: "" },
        2200,
        pt,
        language,
      )
      expect(withoutCode).toContain(expectedFormatted)
      expect(withoutCode).not.toContain("2200")
    },
  )
})
