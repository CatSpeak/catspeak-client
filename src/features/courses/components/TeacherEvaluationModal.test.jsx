// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  createTeacherReview: vi.fn(),
  navigate: vi.fn(),
}))

vi.mock("@/store/api/reviewApi", () => ({
  useCreateTeacherReviewMutation: () => [
    mocks.createTeacherReview,
    { isLoading: false },
  ],
}))

vi.mock("@/features/video-call/hooks/useNavigateRef", () => ({
  getNavigate: () => mocks.navigate,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { profile: { review: {} } } }),
}))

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

import TeacherEvaluationModal from "./TeacherEvaluationModal"

const setNativeValue = (element, value) => {
  const prototype =
    element instanceof window.HTMLTextAreaElement
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(prototype, "value").set
  setter.call(element, value)
  element.dispatchEvent(new Event("input", { bubbles: true }))
}

const findButton = (text) =>
  Array.from(document.querySelectorAll("button")).find((button) =>
    button.textContent?.includes(text),
  )

describe("TeacherEvaluationModal", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.createTeacherReview.mockReset()
    mocks.navigate.mockReset()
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
        <TeacherEvaluationModal
          open
          onClose={vi.fn()}
          classId={7}
          teacherName="Olivia Rhye"
          {...props}
        />,
      )
    })
  }

  it("requires a star rating before submitting", () => {
    renderModal()

    expect(document.body.textContent).toContain("Đánh giá giảng viên Olivia Rhye")

    act(() => findButton("Gửi đánh giá").click())

    expect(document.body.textContent).toContain("Vui lòng chọn số sao đánh giá")
    expect(mocks.createTeacherReview).not.toHaveBeenCalled()
  })

  it("submits the selected rating, tags, comment and anonymous flag", async () => {
    mocks.createTeacherReview.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          teacherReviewId: 11,
          rating: 4,
          rewardPoints: 50,
          totalClassEvaluationPoints: 50,
          hasClassReview: false,
          hasTeacherReview: true,
        }),
    })
    renderModal()

    act(() => document.querySelector('button[aria-label="4 star"]').click())
    act(() => findButton("Nhiệt tình").click())
    act(() => findButton("Kiên nhẫn").click())

    const textarea = document.querySelector("textarea")
    act(() => setNativeValue(textarea, "Giảng viên rất tận tâm"))
    act(() => document.querySelector('input[type="checkbox"]').click())

    expect(document.body.textContent).toContain("22/500")

    await act(async () => {
      findButton("Gửi đánh giá").click()
    })

    expect(mocks.createTeacherReview).toHaveBeenCalledWith({
      classId: 7,
      body: {
        rating: 4,
        highlightTags: ["ENTHUSIASTIC", "PATIENT"],
        comment: "Giảng viên rất tận tâm",
        isAnonymous: true,
      },
    })
    expect(document.body.textContent).toContain("Đánh giá thành công!")
    expect(document.body.textContent).toContain("Đánh giá khóa học")
  })

  it("renders and submits without a Router provider", async () => {
    mocks.createTeacherReview.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          teacherReviewId: 9,
          rating: 5,
          rewardPoints: 50,
          totalClassEvaluationPoints: 100,
          hasClassReview: true,
          hasTeacherReview: true,
        }),
    })

    // No <Router> anywhere in this tree: navigating must go through the
    // module-level navigate ref instead of useNavigate().
    renderModal()

    expect(document.body.textContent).toContain("Đánh giá giảng viên Olivia Rhye")

    act(() => document.querySelector('button[aria-label="5 star"]').click())
    await act(async () => {
      findButton("Gửi đánh giá").click()
    })

    expect(document.body.textContent).toContain("Đánh giá thành công!")

    act(() => findButton("Về trang cá nhân").click())

    expect(mocks.navigate).toHaveBeenCalledWith(
      "/workspace/profile?tab=completedClass",
    )
  })

  it("closes the success popup and hands off to the course review", async () => {
    mocks.createTeacherReview.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          teacherReviewId: 11,
          rating: 5,
          rewardPoints: 50,
          totalClassEvaluationPoints: 50,
          hasClassReview: false,
          hasTeacherReview: true,
        }),
    })

    const onClose = vi.fn()
    const onEvaluateCourse = vi.fn()

    const Harness = () => {
      const [isOpen, setIsOpen] = React.useState(true)
      return (
        <TeacherEvaluationModal
          open={isOpen}
          onClose={() => {
            onClose()
            setIsOpen(false)
          }}
          classId={7}
          teacherName="Olivia Rhye"
          onEvaluateCourse={() => {
            onEvaluateCourse()
            setIsOpen(false)
          }}
        />
      )
    }

    act(() => root.render(<Harness />))
    act(() => document.querySelector('button[aria-label="5 star"]').click())

    await act(async () => {
      findButton("Gửi đánh giá").click()
    })

    expect(document.body.textContent).toContain("Đánh giá thành công!")

    act(() => findButton("Đánh giá khóa học").click())

    expect(onEvaluateCourse).toHaveBeenCalledTimes(1)
    // onClose must not run first, otherwise deep-link pages would navigate to
    // the profile tab before reaching the class review page.
    expect(onClose).not.toHaveBeenCalled()
    expect(mocks.navigate).not.toHaveBeenCalled()
    expect(document.body.textContent).not.toContain("Đánh giá thành công!")
    expect(document.body.textContent).not.toContain(
      "Chia sẻ trải nghiệm của bạn",
    )
  })

  it("navigates to the class review when no handler is provided", async () => {
    mocks.createTeacherReview.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          teacherReviewId: 12,
          rating: 5,
          rewardPoints: 50,
          totalClassEvaluationPoints: 50,
          hasClassReview: false,
          hasTeacherReview: true,
        }),
    })

    renderModal()
    act(() => document.querySelector('button[aria-label="5 star"]').click())

    await act(async () => {
      findButton("Gửi đánh giá").click()
    })

    act(() => findButton("Đánh giá khóa học").click())

    expect(mocks.navigate).toHaveBeenCalledWith(
      "/workspace/learning/class/7/review",
    )
  })

  it("enforces the 500 character limit and shows the counter", () => {
    renderModal()

    const textarea = document.querySelector("textarea")
    expect(textarea.maxLength).toBe(500)

    act(() => setNativeValue(textarea, "a".repeat(120)))

    expect(document.body.textContent).toContain("120/500")
  })

  it("closes immediately when the form is pristine", () => {
    const onClose = vi.fn()
    renderModal({ onClose })

    act(() => findButton("Hủy").click())

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(document.body.textContent).not.toContain("Hủy đánh giá?")
  })

  it("asks for confirmation when cancelling a dirty form", () => {
    const onClose = vi.fn()
    renderModal({ onClose })

    act(() => document.querySelector('button[aria-label="5 star"]').click())
    act(() => findButton("Hủy").click())

    expect(onClose).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain("Hủy đánh giá?")
  })

  it("keeps the form contents when the API rejects the submission", async () => {
    mocks.createTeacherReview.mockReturnValue({
      unwrap: () =>
        Promise.reject({
          status: 409,
          data: { errorCode: "TEACHER_REVIEW_ALREADY_EXISTS" },
        }),
    })
    renderModal()

    act(() => document.querySelector('button[aria-label="5 star"]').click())
    const textarea = document.querySelector("textarea")
    act(() => setNativeValue(textarea, "Nội dung cần giữ lại"))

    await act(async () => {
      findButton("Gửi đánh giá").click()
    })

    expect(document.body.textContent).toContain(
      "Bạn đã đánh giá giảng viên của khóa học này.",
    )
    expect(document.querySelector("textarea").value).toBe(
      "Nội dung cần giữ lại",
    )
  })
})
