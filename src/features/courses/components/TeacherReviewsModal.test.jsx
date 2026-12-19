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

const { mockState, toggleLike, authState } = vi.hoisted(() => ({
  mockState: { pages: {} },
  toggleLike: vi.fn(),
  authState: { isAuthenticated: false },
}))

vi.mock("@/store/api/exploreTeachersApi", () => {
  return {
    useGetExploreTeacherReviewsQuery: (args) => {
      mockState.lastArgs = args
      return {
        data: mockState.pages[args?.page] ?? mockState.pages[1],
        isLoading: false,
        isFetching: false,
      }
    },
    useToggleTeacherReviewLikeMutation: () => [
      toggleLike,
      { isLoading: false },
    ],
  }
})

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ user: null, isAuthenticated: authState.isAuthenticated }),
}))

vi.mock("framer-motion", async () => {
  const React = await import("react")
  const MotionDiv = React.forwardRef(({ children, ...rest }, ref) => {
    // Strip framer-motion-only props before handing them to a plain <div>.
    /* eslint-disable no-unused-vars */
    const { initial, animate, exit, transition, variants, ...domProps } = rest
    /* eslint-enable no-unused-vars */
    return React.createElement("div", { ref, ...domProps }, children)
  })
  return {
    AnimatePresence: ({ children }) => children,
    useReducedMotion: () => true,
    motion: new Proxy(
      {},
      {
        get: () => MotionDiv,
      },
    ),
  }
})

import TeacherReviewsModal from "./TeacherReviewsModal"

const pageOneReviews = [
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
]

const pageTwoReviews = [
  {
    reviewId: 3,
    studentName: "Lê Cường",
    studentAvatar: null,
    rating: 5,
    createdAt: "2026-01-01T00:00:00Z",
    classId: 10,
    className: "IELTS Academic",
    comment: "Trang 2 review",
    highlightTags: [],
    isAnonymous: false,
  },
]

const buildPage = (page, totalPages, data) => ({
  rating: 4.5,
  reviewCount: 3,
  starDistribution: { 5: 2, 4: 1, 3: 0, 2: 0, 1: 0 },
  pagination: { page, totalPages },
  data,
})

describe("TeacherReviewsModal highlight tags & anonymous reviews", () => {
  let container
  let root
  let observers

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    document.body.innerHTML = ""
    mockState.pages = { 1: buildPage(1, 1, pageOneReviews) }
    toggleLike.mockReset()
    authState.isAuthenticated = false
    observers = []
    globalThis.IntersectionObserver = class {
      constructor(callback) {
        this.callback = callback
        observers.push(this)
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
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

  it("shows an em dash and no filled stars when there are no reviews", () => {
    mockState.pages = {
      1: {
        rating: 0,
        reviewCount: 0,
        starDistribution: {},
        pagination: { page: 1, totalPages: 1 },
        data: [],
      },
    }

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

    expect(document.body.textContent).toContain("—")
    expect(document.body.textContent).not.toContain("0.0")
    expect(document.querySelectorAll(".fill-amber-400")).toHaveLength(0)
  })

  it("applies a like to a review loaded on page 2+", async () => {
    authState.isAuthenticated = true
    mockState.pages = {
      1: buildPage(1, 2, pageOneReviews),
      2: buildPage(2, 2, pageTwoReviews),
    }
    toggleLike.mockReturnValue({
      unwrap: () =>
        Promise.resolve({ reviewId: 3, isLiked: true, likeCount: 5 }),
    })

    await act(async () => {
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

    await act(async () => {
      observers.at(-1).callback([{ isIntersecting: true }])
    })

    expect(document.body.textContent).toContain("Trang 2 review")

    const likeButton = Array.from(
      document.querySelectorAll("button[aria-pressed]"),
    ).at(-1)

    await act(async () => {
      likeButton.click()
    })

    const updated = Array.from(
      document.querySelectorAll("button[aria-pressed]"),
    ).at(-1)
    expect(updated.getAttribute("aria-pressed")).toBe("true")
    expect(updated.textContent).toContain("5")
    expect(toggleLike).toHaveBeenCalledWith({
      slugOrId: "teacher-1",
      reviewId: 3,
    })
  })

  it("restores the review list after closing and reopening the modal", async () => {
    const renderModal = (isOpen) =>
      root.render(
        <MemoryRouter>
          <TeacherReviewsModal
            isOpen={isOpen}
            onClose={vi.fn()}
            slugOrId="teacher-1"
            teacherName="Olivia Rhye"
          />
        </MemoryRouter>,
      )

    await act(async () => renderModal(true))
    expect(document.body.textContent).toContain("N.M.A.")

    await act(async () => renderModal(false))
    await act(async () => renderModal(true))

    // Reopening with the same cached page-1 response must repopulate the list,
    // not leave it stuck at the empty array from the filter reset.
    expect(document.body.textContent).toContain("N.M.A.")
    expect(document.body.textContent).toContain("Giảng viên rất nhiệt tình")
  })

  it("applies the star filter through the shared dropdown", async () => {
    await act(async () => {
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

    const trigger = document.querySelector('[aria-label="Lọc theo số sao"]')
    expect(trigger).toBeTruthy()

    await act(async () => trigger.click())

    const option = Array.from(
      document.querySelectorAll('[role="option"]'),
    ).find((element) => element.textContent.trim() === "4 sao")
    expect(option).toBeTruthy()

    await act(async () => option.click())

    expect(mockState.lastArgs?.stars).toBe(4)
  })
})
