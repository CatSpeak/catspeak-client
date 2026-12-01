// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  pending: null,
}))

vi.mock("react-redux", () => ({
  useSelector: (selector) =>
    selector === "currentAccount"
      ? { id: 1, fullName: "Nguyễn Minh Anh" }
      : true,
}))

vi.mock("@/store/slices/authSlice", () => ({
  selectIsAuthenticated: "isAuthenticated",
  selectCurrentUser: "currentAccount",
}))

vi.mock("@/store/api/reviewApi", () => ({
  useGetPendingReviewQuery: () => ({ data: mocks.pending }),
  useCreateTeacherReviewMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/features/video-call/hooks/useNavigateRef", () => ({
  getNavigate: () => mocks.navigate,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { profile: { review: {} } } }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatDate: (value) => value }),
}))

vi.mock("react-confetti", () => ({ default: () => null }))

vi.mock("framer-motion", async () => {
  const React = await import("react")
  const motionOnlyProps = new Set([
    "initial",
    "animate",
    "exit",
    "transition",
    "variants",
  ])
  return {
    AnimatePresence: ({ children }) => children,
    motion: new Proxy(
      {},
      {
        get: () =>
          React.forwardRef(({ children, ...rest }, ref) => {
            const domProps = Object.fromEntries(
              Object.entries(rest).filter(
                ([key]) => !motionOnlyProps.has(key),
              ),
            )
            return React.createElement("div", { ref, ...domProps }, children)
          }),
      },
    ),
  }
})

import CompletionReviewPrompt from "./CompletionReviewPrompt"

const findButton = (text) =>
  Array.from(document.querySelectorAll("button")).find((button) =>
    button.textContent?.includes(text),
  )

describe("CompletionReviewPrompt", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.navigate.mockReset()
    mocks.pending = {
      classId: 2,
      courseName: "IELTS Academic",
      teacherName: "Cô Linh Phương",
      completedAtUtc: "2026-03-01T00:00:00Z",
      hasClassReview: false,
      hasTeacherReview: false,
    }
    window.localStorage.clear()
    document.body.innerHTML = ""
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    window.localStorage.clear()
  })

  // Regression: CompletionReviewPrompt is rendered by <AuthenticatedBackgroundFeatures />
  // OUTSIDE <AppRouter />, so neither it nor TeacherEvaluationModal may call
  // useNavigate(). This tree intentionally has no <Router> and no router mock.
  it("renders without a Router provider", () => {
    act(() => {
      root.render(<CompletionReviewPrompt />)
    })

    const text = document.body.textContent
    expect(text).toContain("Chúc mừng Nguyễn Minh Anh đã hoàn thành khóa học!")
    expect(text).toContain("Thông tin khóa học")
    expect(text).toContain("IELTS Academic")
    expect(text).toContain("Cô Linh Phương")
    expect(findButton("Đánh giá lớp học")).toBeTruthy()
    expect(findButton("Đánh giá giảng viên")).toBeTruthy()
    expect(document.querySelector('img[aria-hidden="true"]')).toBeTruthy()
  })

  it("opens the teacher evaluation modal without a Router provider", () => {
    act(() => {
      root.render(<CompletionReviewPrompt />)
    })

    act(() => findButton("Đánh giá giảng viên").click())

    const text = document.body.textContent
    expect(text).toContain("Đánh giá giảng viên Cô Linh Phương")
    expect(findButton("Gửi đánh giá")).toBeTruthy()
  })

  it("navigates to the class review through the navigate ref", () => {
    act(() => {
      root.render(<CompletionReviewPrompt />)
    })

    act(() => findButton("Đánh giá lớp học").click())

    expect(mocks.navigate).toHaveBeenCalledWith(
      "/workspace/learning/class/2/review",
    )
  })
})
