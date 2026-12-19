// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({ navigate: vi.fn() }))

vi.mock("@/store/api/reviewApi", () => ({
  useGetMyReviewsQuery: () => ({ data: null, isLoading: false, isError: false, refetch: vi.fn() }),
  useCreateTeacherReviewMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => mocks.navigate,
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

import CompletedClassEvaluationModal from "./CompletedClassEvaluationModal"

const baseClass = {
  id: 10,
  name: "IELTS Academic",
  courseName: "IELTS Academic",
  teacher: { name: "Trần Minh Anh" },
  completedAtUtc: "2026-04-20T00:00:00Z",
}

const buttonsWithText = (text) =>
  Array.from(document.querySelectorAll("button")).filter((button) =>
    button.textContent?.includes(text),
  )

describe("CompletedClassEvaluationModal", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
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

  const renderModal = (classItem = {}) => {
    act(() => {
      root.render(
        <CompletedClassEvaluationModal
          open
          onClose={vi.fn()}
          classItem={{ ...baseClass, ...classItem }}
          onOpenShare={vi.fn()}
        />,
      )
    })
  }

  it("image6: shows the 0/2 reward banner and both review actions", () => {
    renderModal({ hasClassReview: false, hasTeacherReview: false })

    expect(document.body.textContent).toContain(
      "Đánh giá khóa học và giảng viên để nhận ngay 100 điểm thưởng CatSpeak!",
    )
    expect(document.body.textContent).toContain("Trần Minh Anh")
    expect(buttonsWithText("Đánh giá khóa học").length).toBe(1)
    expect(buttonsWithText("Đánh giá giảng viên").length).toBe(1)
    expect(buttonsWithText("Để sau").length).toBe(1)
  })

  it("image7: shows +50 banner and only the course remains to review", () => {
    renderModal({ hasClassReview: false, hasTeacherReview: true, teacherReviewScore: 5 })

    expect(document.body.textContent).toContain(
      "+50 điểm đã nhận! Hoàn tất đánh giá còn lại để nhận thêm +50 điểm nữa nhé!",
    )
    expect(buttonsWithText("Đánh giá khóa học").length).toBe(1)
    expect(buttonsWithText("Xem đánh giá").length).toBe(1)
    expect(document.body.textContent).toContain("5/5 ★")
  })

  it("image8: shows the teacher action with the corrected label", () => {
    renderModal({ hasClassReview: true, hasTeacherReview: false, classReviewScore: 4 })

    expect(document.body.textContent).toContain(
      "+50 điểm đã nhận! Hoàn tất đánh giá còn lại để nhận thêm +50 điểm nữa nhé!",
    )
    expect(buttonsWithText("Đánh giá giảng viên").length).toBe(1)
    expect(buttonsWithText("Đánh giá khóa học").length).toBe(0)
    expect(buttonsWithText("Xem đánh giá").length).toBe(1)
    expect(document.body.textContent).toContain("4/5 ★")
  })

  it("image9: shows the full +100 banner and both read-only actions", () => {
    renderModal({
      hasClassReview: true,
      hasTeacherReview: true,
      classReviewScore: 5,
      teacherReviewScore: 5,
    })

    expect(document.body.textContent).toContain(
      "+100 điểm thưởng đã nhận trọn vẹn vào ví CatSpeak!",
    )
    expect(buttonsWithText("Xem đánh giá").length).toBe(2)
    expect(buttonsWithText("Về trang cá nhân").length).toBe(1)
    expect(buttonsWithText("Chia sẻ ngay").length).toBe(1)
  })
})
