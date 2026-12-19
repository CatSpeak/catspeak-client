// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ isAuthenticated: false }),
}))

vi.mock("@/store/api/exploreTeachersApi", () => ({
  useGetExploreTeacherReviewsQuery: () => ({
    data: {
      data: [
        {
          reviewId: 1,
          studentName: "Nguyễn An",
          rating: 5,
          comment: "Rất tốt",
          className: "IELTS",
          createdAt: "2026-03-01T00:00:00Z",
        },
      ],
      tagCounts: {},
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useToggleTeacherReviewLikeMutation: () => [vi.fn(), { isLoading: false }],
}))

import TeacherReviewsPanel from "./TeacherReviewsPanel"

const t = {
  profile: {
    teacherProfile: {
      reviewsTitle: "Đánh giá",
      basedOnReviews: "Dựa trên {{count}} đánh giá",
      viewAllReviews: "Xem tất cả đánh giá",
      allTags: "Tất cả",
      noReviews: "Chưa có đánh giá nào phù hợp.",
    },
  },
  courses: { teacherReviewTags: {} },
}

const renderPanel = (reviewCount) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <TeacherReviewsPanel
        teacher={{
          reviewCount,
          rating: reviewCount > 0 ? 4.5 : 0,
          featuredReviews: [],
          starDistribution: {},
          tagCounts: {},
        }}
        slugOrId="teacher-1"
        t={t}
        onViewAll={vi.fn()}
      />
    </MemoryRouter>,
  )

describe("TeacherReviewsPanel", () => {
  it("hides the view-all CTA when the teacher has no reviews", () => {
    expect(renderPanel(0)).not.toContain("Xem tất cả đánh giá")
  })

  it("keeps the view-all CTA when reviews exist", () => {
    expect(renderPanel(3)).toContain("Xem tất cả đánh giá")
  })
})
