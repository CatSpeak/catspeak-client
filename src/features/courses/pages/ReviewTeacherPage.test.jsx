// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useParams: () => ({ id: "10" }),
  useNavigate: () => vi.fn(),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { profile: { review: {} } } }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatDate: (value) => value }),
}))

vi.mock("framer-motion", async () => {
  const React = await import("react")
  return {
    AnimatePresence: ({ children }) => children,
    motion: new Proxy(
      {},
      {
        get: () =>
          React.forwardRef(
            (
              {
                children,
                initial,
                animate,
                exit,
                transition,
                variants,
                ...rest
              },
              ref,
            ) => React.createElement("div", { ref, ...rest }, children),
          ),
      },
    ),
  }
})

const mocks = vi.hoisted(() => ({
  context: null,
  myReviews: null,
  createTeacherReview: vi.fn(),
}))

vi.mock("@/store/api/reviewApi", () => ({
  useCreateTeacherReviewMutation: () => [
    mocks.createTeacherReview,
    { isLoading: false },
  ],
  useGetReviewContextQuery: () => ({
    data: mocks.context,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useGetMyReviewsQuery: () => ({ data: mocks.myReviews, isLoading: false }),
}))

import ReviewTeacherPage from "./ReviewTeacherPage"

describe("ReviewTeacherPage", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    document.body.innerHTML = ""
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("shows the submitted review when the teacher was already evaluated", () => {
    mocks.context = {
      canReviewTeacher: false,
      alreadyReviewedTeacher: true,
      hasClassReview: true,
      teacherAvailable: true,
      teacher: { name: "Olivia Rhye" },
    }
    mocks.myReviews = {
      teacherReview: {
        id: 1,
        teacherName: "Olivia Rhye",
        rating: 5,
        highlightTags: ["PATIENT"],
        comment: "Rất kiên nhẫn",
        isAnonymous: true,
        publicDisplayName: "N.M.A.",
        createdAt: "2026-03-01T00:00:00Z",
      },
    }

    act(() => {
      root.render(<ReviewTeacherPage />)
    })

    const text = document.body.textContent
    expect(text).toContain("Bạn đã đánh giá giảng viên của khóa học này.")
    expect(text).toContain("Rất kiên nhẫn")
    expect(text).toContain("Kiên nhẫn")
    expect(text).toContain("Ẩn danh (hiển thị công khai: N.M.A.)")
  })

  it("shows the eligibility message when the student cannot review", () => {
    mocks.context = {
      canReviewTeacher: false,
      alreadyReviewedTeacher: false,
      hasClassReview: false,
      teacherAvailable: true,
    }
    mocks.myReviews = null

    act(() => {
      root.render(<ReviewTeacherPage />)
    })

    expect(document.body.textContent).toContain(
      "Bạn chưa đủ điều kiện để đánh giá giảng viên của khóa học này.",
    )
  })

  it("keeps the success popup mounted when the context refetches after submit", async () => {
    mocks.createTeacherReview.mockReset()
    mocks.createTeacherReview.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          teacherReviewId: 5,
          rating: 5,
          rewardPoints: 50,
          totalClassEvaluationPoints: 100,
          hasClassReview: true,
          hasTeacherReview: true,
        }),
    })
    mocks.context = {
      canReviewTeacher: true,
      alreadyReviewedTeacher: false,
      hasClassReview: true,
      hasTeacherReview: false,
      teacherAvailable: true,
      teacher: { name: "Olivia Rhye" },
    }
    mocks.myReviews = null

    act(() => {
      root.render(<ReviewTeacherPage />)
    })

    act(() => document.querySelector('button[aria-label="5 star"]').click())
    await act(async () => {
      Array.from(document.querySelectorAll("button"))
        .find((button) => button.textContent?.includes("Gửi đánh giá"))
        .click()
    })

    expect(document.body.textContent).toContain("Đánh giá thành công!")

    // Simulate the RTK Query refetch that lands right after the mutation.
    mocks.context = {
      canReviewTeacher: false,
      alreadyReviewedTeacher: true,
      hasClassReview: true,
      hasTeacherReview: true,
      teacherAvailable: true,
      teacher: { name: "Olivia Rhye" },
    }

    act(() => {
      root.render(<ReviewTeacherPage />)
    })

    expect(document.body.textContent).toContain("Đánh giá thành công!")
    expect(document.body.textContent).not.toContain(
      "Bạn đã đánh giá giảng viên của khóa học này.",
    )
  })
})
