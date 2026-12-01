// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      courses: {
        reviewsAboutTeacher: "Nhận xét về {{name}} ({{count}})",
        basedOnReviews: "Dựa trên {{count}} nhận xét",
        teacherReviewTags: {
          patient: "Kiên nhẫn",
          enthusiastic: "Nhiệt tình",
        },
        anonymousBadge: "Ẩn danh",
      },
    },
  }),
}))

vi.mock("@/store/api/exploreTeachersApi", () => {
  const response = {
    rating: 4.5,
    reviewCount: 2,
    starDistribution: { 5: 1, 4: 1, 3: 0, 2: 0, 1: 0 },
    data: [
      {
        reviewId: 1,
        studentName: "N.M.A.",
        studentAvatar: null,
        rating: 5,
        createdAt: "2026-03-01T00:00:00Z",
        classId: 10,
        className: "IELTS Academic",
        comment: null,
        highlightTags: ["PATIENT"],
        isAnonymous: true,
      },
      {
        reviewId: 2,
        studentName: "Trần Bình",
        studentAvatar: "https://avatar.example.com/2.jpg",
        rating: 4,
        createdAt: "2026-02-01T00:00:00Z",
        classId: 10,
        className: "IELTS Academic",
        comment: "Giảng viên rất nhiệt tình",
        highlightTags: ["ENTHUSIASTIC"],
        isAnonymous: false,
      },
    ],
  }
  return {
    useGetExploreTeacherReviewsQuery: () => ({
      data: response,
      isLoading: false,
      isFetching: false,
    }),
  }
})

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

import TeacherReviewsModal from "./TeacherReviewsModal"

describe("TeacherReviewsModal highlight tags & anonymous reviews", () => {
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

  it("renders tag chips, masked names and skips empty comments", () => {
    act(() => {
      root.render(
        <MemoryRouter>
          <TeacherReviewsModal
            isOpen
            onClose={vi.fn()}
            slugOrId="teacher-1"
            teacherName="Olivia Rhye"
          />
        </MemoryRouter>,
      )
    })

    const text = document.body.textContent
    expect(text).toContain("Kiên nhẫn")
    expect(text).toContain("Nhiệt tình")
    expect(text).toContain("N.M.A.")
    expect(text).toContain("Ẩn danh")
    expect(text).toContain("Giảng viên rất nhiệt tình")

    const emptyCommentParagraphs = Array.from(
      document.querySelectorAll("p"),
    ).filter((paragraph) => paragraph.textContent === '""')
    expect(emptyCommentParagraphs).toHaveLength(0)
  })
})
