import { describe, expect, it } from "vitest"
import {
  NOTIFICATION_TYPES,
  resolveNotification,
} from "./notificationTypeConfig"

describe("teacher_review_received notification config", () => {
  const t = {
    courses: {
      notifications: {
        teacher_review_received: {
          title: "Bạn có đánh giá giảng viên mới",
          body: '{reviewerName} đã đánh giá {rating} sao cho bạn ở lớp "{className}".',
        },
      },
    },
  }

  it("is registered with a star icon", () => {
    expect(NOTIFICATION_TYPES.teacher_review_received).toBeTruthy()
    expect(NOTIFICATION_TYPES.teacher_review_received.icon).toBeTruthy()
    expect(NOTIFICATION_TYPES.teacher_review_received.color).toContain(
      "text-amber-500",
    )
  })

  it("resolves title, body and teacher profile URL", () => {
    const result = resolveNotification(
      {
        type: "teacher_review_received",
        metadata: {
          reviewerName: "N.M.A.",
          rating: 5,
          className: "IELTS Academic",
          teacherSlug: "olivia-rhye",
        },
      },
      t,
    )

    expect(result.resolvedTitle).toBe("Bạn có đánh giá giảng viên mới")
    expect(result.resolvedBody).toBe(
      'N.M.A. đã đánh giá 5 sao cho bạn ở lớp "IELTS Academic".',
    )
    expect(result.resolvedUrl).toBe("/workspace/explore/teachers/olivia-rhye")
  })

  it("falls back to the profile when the teacher slug is missing", () => {
    const result = resolveNotification(
      {
        type: "teacher_review_received",
        metadata: { reviewerName: "Một học viên", className: "Lớp A" },
      },
      { courses: {} },
    )

    expect(result.resolvedBody).toContain("5 sao")
    expect(result.resolvedUrl).toBe("/workspace/profile")
  })
})
