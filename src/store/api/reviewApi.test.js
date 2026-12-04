import { describe, expect, it } from "vitest"
import { normalizePendingReviewResponse } from "./reviewApi"

describe("BUG-11 reviewApi.getPendingReview transformResponse", () => {
  it("normalizes 204 empty response and invalid payloads to null", () => {
    expect(normalizePendingReviewResponse("")).toBeNull()
    expect(normalizePendingReviewResponse(null)).toBeNull()
    expect(normalizePendingReviewResponse(undefined)).toBeNull()
    expect(normalizePendingReviewResponse([])).toBeNull()
    expect(normalizePendingReviewResponse({})).toBeNull()
  })

  it("preserves flat PendingReviewDto and unwraps wrapped data objects", () => {
    const dto = { classId: 42, courseName: "IELTS", hasClassReview: false, hasTeacherReview: false }
    expect(normalizePendingReviewResponse(dto)).toEqual(dto)
    expect(normalizePendingReviewResponse({ data: dto })).toEqual(dto)
    expect(normalizePendingReviewResponse({ data: null })).toBeNull()
  })
})
