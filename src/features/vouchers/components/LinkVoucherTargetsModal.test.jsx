// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"
import LinkVoucherTargetsModal from "./LinkVoucherTargetsModal"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  updateTargets: vi.fn(),
  onClose: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  courses: [{ id: 3, name: "IELTS Intensive", price: 5000000 }],
  classes: [{ id: 26, name: "IELTS 6.5", price: 3000000, courseId: 3 }],
}))

vi.mock("react-hot-toast", () => ({
  toast: { success: mocks.success, error: mocks.error },
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      cancel: "Hủy",
      vouchers: {
        form: {
          scopeAll: "Tất cả khóa học của tôi",
          scopeCourses: "Khóa học cụ thể",
          scopeClasses: "Lớp học cụ thể",
          scopeAllDesc: "Áp dụng cho mọi khóa học.",
          searchCourses: "Tìm kiếm khóa học...",
          searchClasses: "Tìm kiếm lớp học...",
          scopeNoCourses: "Bạn chưa có khóa học nào.",
          scopeNoClasses: "Bạn chưa có lớp học nào.",
        },
        modals: {
          linkTargetsTitle: "Liên kết khóa học / lớp học",
          linkTargetsDesc: "Chọn phạm vi áp dụng mới.",
          linkTargetsSave: "Lưu phạm vi",
          linkTargetsSuccess: "Đã cập nhật phạm vi áp dụng cho voucher!",
        },
      },
    },
  }),
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetAllCoursesQuery: () => ({
    data: { data: mocks.courses },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useGetAllClassesQuery: () => ({
    data: { data: mocks.classes },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}))

vi.mock("../api/vouchersApi", () => ({
  useUpdateVoucherTargetsMutation: () => [
    mocks.updateTargets,
    { isLoading: false },
  ],
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, title, children, footer }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        {children}
        {footer}
      </div>
    ) : null,
}))

vi.mock("@/shared/components/ui/buttons", () => ({
  PillButton: ({ children, onClick, loading }) => (
    <button type="button" onClick={onClick} disabled={loading}>
      {children}
    </button>
  ),
}))

let container
let root

const render = () => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(
      <LinkVoucherTargetsModal
        open
        voucher={{
          id: 5,
          scopeType: 2,
          courses: [{ id: 3, name: "IELTS Intensive" }],
          classes: [],
        }}
        onClose={mocks.onClose}
      />,
    )
  })
  return container
}

const findButton = (c, text) =>
  [...c.querySelectorAll("button")].find((button) =>
    button.textContent.includes(text),
  )

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  document.body.innerHTML = ""
  vi.clearAllMocks()
})

describe("BA-TASK-02: LinkVoucherTargetsModal", () => {
  it("offers the three scope cards", () => {
    const c = render()

    expect(c.textContent).toContain("Tất cả khóa học của tôi")
    expect(c.textContent).toContain("Khóa học cụ thể")
    expect(c.textContent).toContain("Lớp học cụ thể")
  })

  it("hydrates the current course targets as multi-select checkboxes", () => {
    const c = render()
    const checked = [...c.querySelectorAll('button[role="checkbox"]')].filter(
      (node) => node.getAttribute("aria-checked") === "true",
    )

    expect(checked.length).toBe(1)
  })

  it("saves specific classes through PUT /vouchers/{id}/targets", async () => {
    mocks.updateTargets.mockReturnValue({ unwrap: () => Promise.resolve() })
    const c = render()

    await act(async () => {
      findButton(c, "Lớp học cụ thể").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })

    await act(async () => {
      findButton(c, "IELTS 6.5").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })

    await act(async () => {
      findButton(c, "Lưu phạm vi").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })

    expect(mocks.updateTargets).toHaveBeenCalledWith({
      id: 5,
      scopeType: 3,
      courseIds: [],
      classIds: [26],
    })
    expect(mocks.success).toHaveBeenCalled()
    expect(mocks.onClose).toHaveBeenCalled()
  })
})
