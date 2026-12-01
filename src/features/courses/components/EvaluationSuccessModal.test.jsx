// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { profile: { review: {} } } }),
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

import EvaluationSuccessModal from "./EvaluationSuccessModal"

describe("EvaluationSuccessModal", () => {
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
        <EvaluationSuccessModal
          open
          onClose={vi.fn()}
          evaluatedType="class"
          hasClassReview
          hasTeacherReview={false}
          {...props}
        />,
      )
    })
  }

  it("image2: offers the teacher review with the corrected label", () => {
    renderModal({ evaluatedType: "class", hasTeacherReview: false })

    expect(document.body.textContent).toContain("Đánh giá thành công!")
    expect(document.body.textContent).toContain("Bạn đã nhận được 50 Points")
    expect(document.body.textContent).toContain("Đánh giá giảng viên")
    expect(document.body.textContent).not.toContain("Đánh giá khóa học")
  })

  it("image3: offers the course review when only the teacher was rated", () => {
    renderModal({ evaluatedType: "teacher", hasClassReview: false })

    expect(document.body.textContent).toContain("Đánh giá khóa học")
    expect(document.body.textContent).toContain("Bạn đã nhận được 50 Points")
  })

  it("image4: shows the total 100 points when both reviews are done", () => {
    renderModal({
      evaluatedType: "teacher",
      hasClassReview: true,
      hasTeacherReview: true,
      totalClassEvaluationPoints: 100,
    })

    expect(document.body.textContent).toContain(
      "+50 Points (Tổng đã nhận 100 Points)",
    )
    expect(document.body.textContent).not.toContain("Đánh giá khóa học")
    expect(document.body.textContent).not.toContain("Đánh giá giảng viên")
  })
})
