// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest"

import jaProfile from "@/features/profile/i18n/ja"
import enProfile from "@/features/profile/i18n/en"

vi.mock("@/store/api/reviewApi", () => ({
  useGetReviewContextQuery: () => ({ data: null, isLoading: false, isError: false }),
  useCreateReviewMutation: () => [vi.fn(), { isLoading: false }],
  useGetMyReviewsQuery: () => ({ data: null }),
}))

vi.mock("@/shared/components/ui/Modal", () => ({ default: () => null }))
vi.mock("@/shared/components/ui/Avatar", () => ({ default: () => null }))
vi.mock("@/shared/components/ui/indicators", () => ({ LoadingSpinner: () => null }))
vi.mock("../components/EvaluationSuccessModal", () => ({ default: () => null }))
vi.mock("../components/TeacherEvaluationModal", () => ({ default: () => null }))
vi.mock("../utils/courseUtils", () => ({ getSafeMediaUrl: () => "" }))
vi.mock("../data/courseFormOptions", () => ({
  getLocalizedLanguageName: () => "English",
}))

import {
  resolveRatingLabel,
  resolveReviewErrorMessage,
} from "./ReviewClassPage"

describe("ReviewClassPage rating labels", () => {
  it("uses the localized rating label instead of the hardcoded Vietnamese copy", () => {
    const jaReview = jaProfile.profile.review
    const enReview = enProfile.profile.review

    expect(resolveRatingLabel(jaReview, 5)).toBe(jaReview.ratingLabel["5"])
    expect(resolveRatingLabel(jaReview, 4)).toBe(jaReview.ratingLabel["4"])
    expect(resolveRatingLabel(enReview, 5)).toBe(enReview.ratingLabel["5"])
    expect(resolveRatingLabel(jaReview, 5)).not.toBe("Rất hài lòng")
  })

  it("returns an empty label when the score is unknown", () => {
    expect(resolveRatingLabel({}, 3)).toBe("")
  })
})

describe("ReviewClassPage error-code handling", () => {
  const errors = {
    REVIEW_ALREADY_EXISTS: "already",
    REVIEW_NOT_ELIGIBLE: "not-eligible",
    INVALID_REVIEW_SCORE: "invalid-score",
    REVIEW_COMMENT_TOO_LONG: "too-long",
  }

  it("maps each backend review errorCode", () => {
    expect(resolveReviewErrorMessage({ data: { errorCode: "REVIEW_ALREADY_EXISTS" } }, errors, "fallback")).toBe("already")
    expect(resolveReviewErrorMessage({ data: { errorCode: "REVIEW_NOT_ELIGIBLE" } }, errors, "fallback")).toBe("not-eligible")
    expect(resolveReviewErrorMessage({ data: { errorCode: "INVALID_REVIEW_SCORE" } }, errors, "fallback")).toBe("invalid-score")
    expect(resolveReviewErrorMessage({ data: { errorCode: "REVIEW_COMMENT_TOO_LONG" } }, errors, "fallback")).toBe("too-long")
  })

  it("falls back when the code is unknown or missing", () => {
    expect(resolveReviewErrorMessage({ data: { errorCode: "SOMETHING_ELSE" } }, errors, "fallback")).toBe("fallback")
    expect(resolveReviewErrorMessage(new Error("network"), errors, "fallback")).toBe("fallback")
  })
})
