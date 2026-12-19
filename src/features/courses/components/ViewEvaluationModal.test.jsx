// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({ myReviews: null }))

vi.mock("@/store/api/reviewApi", () => ({
  useGetMyReviewsQuery: () => ({ data: mocks.myReviews, isLoading: false, isError: false, refetch: vi.fn() }),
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

import ViewEvaluationModal from "./ViewEvaluationModal"

describe("ViewEvaluationModal", () => {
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

  const renderModal = (props = {}) => {
    act(() => {
      root.render(
        <ViewEvaluationModal
          open
          onClose={vi.fn()}
          classId={10}
          teacherName="Olivia Rhye"
          {...props}
        />,
      )
    })
  }

  it("renders the teacher review with highlight tags and the anonymous badge", () => {
    mocks.myReviews = {
      teacherReview: {
        id: 1,
        teacherName: "Olivia Rhye",
        rating: 5,
        highlightTags: ["PATIENT", "EASY_TO_UNDERSTAND"],
        comment: null,
        isAnonymous: true,
        publicDisplayName: "N.M.A.",
        createdAt: "2026-01-02T00:00:00Z",
      },
    }
    renderModal({ mode: "teacher" })

    expect(document.body.textContent).toContain("Đánh giá giảng viên của bạn")
    expect(document.body.textContent).toContain("Kiên nhẫn")
    expect(document.body.textContent).toContain("Giảng bài dễ hiểu")
    expect(document.body.textContent).toContain(
      "Ẩn danh (hiển thị công khai: N.M.A.)",
    )
    expect(document.body.textContent).toContain("Không có nhận xét chi tiết")
  })

  it("renders the class review with the three detailed criteria", () => {
    mocks.myReviews = {
      classReview: {
        id: 2,
        contentQualityScore: 4,
        teachingQualityScore: 5,
        materialsQualityScore: 3,
        overallScore: 4,
        comment: "Khóa học rất bổ ích",
        createdAt: "2026-01-03T00:00:00Z",
      },
    }
    renderModal({ mode: "class", courseName: "IELTS Academic" })

    expect(document.body.textContent).toContain("Đánh giá khóa học của bạn")
    expect(document.body.textContent).toContain("Chất lượng nội dung")
    expect(document.body.textContent).toContain("Chất lượng giảng dạy")
    expect(document.body.textContent).toContain("Tài liệu & học liệu")
    expect(document.body.textContent).toContain("Khóa học rất bổ ích")
    expect(document.body.textContent).not.toContain("Sửa")
  })
})
