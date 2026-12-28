// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import EditClassSessionModal from "./calendar/EditClassSessionModal"
import CancelClassSessionModal from "./calendar/CancelClassSessionModal"
import ClassSessionDetailModal from "./calendar/ClassSessionDetailModal"
import { localSessionToUtcPayload } from "./calendar/sessionModalUtils"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const state = vi.hoisted(() => ({
  updateSession: vi.fn(),
  cancelSession: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}))

vi.mock("react-hot-toast", () => ({
  toast: { success: state.toastSuccess, error: state.toastError },
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, onClose, title, children, footer }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        <h2>{title}</h2>
        {children}
        {footer}
        <button type="button" onClick={onClose}>
          close
        </button>
      </div>
    ) : null,
}))

vi.mock("@/store/api/coursesApi", () => ({
  useUpdateClassSessionMutation: () => [state.updateSession, { isLoading: false }],
  useCancelClassSessionMutation: () => [state.cancelSession, { isLoading: false }],
}))

const futureSession = {
  id: 5,
  className: "Lớp Giao Tiếp",
  date: "2030-01-01",
  startTime: "18:00",
  endTime: "19:30",
}

describe("Custom calendar session modals", () => {
  let container
  let root

  beforeEach(() => {
    state.updateSession = vi.fn(() => ({
      unwrap: () => Promise.resolve({ ok: true }),
    }))
    state.cancelSession = vi.fn(() => ({
      unwrap: () => Promise.resolve({ ok: true }),
    }))
    state.toastSuccess = vi.fn()
    state.toastError = vi.fn()
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  const render = async (ui) => {
    await act(async () => {
      root.render(ui)
    })
  }

  const clickByText = async (text) => {
    const button = Array.from(container.querySelectorAll("button")).find(
      (node) => node.textContent.trim() === text,
    )
    expect(button).toBeTruthy()
    await act(async () => {
      button.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    return button
  }

  it("defaults the edit scope to OnlyThis and submits it", async () => {
    const onClose = vi.fn()
    await render(
      <EditClassSessionModal
        open
        onClose={onClose}
        classId={1}
        session={futureSession}
      />,
    )

    const radios = Array.from(
      container.querySelectorAll('input[name="class-session-scope"]'),
    )
    expect(radios).toHaveLength(3)
    const checked = radios.filter((radio) => radio.checked)
    expect(checked).toHaveLength(1)
    expect(checked[0].value).toBe("OnlyThis")
    expect(container.textContent).toContain("Chỉ buổi này")
    expect(container.textContent).toContain("Buổi này và các buổi tiếp theo")
    expect(container.textContent).toContain("Toàn bộ các buổi chưa diễn ra")

    await clickByText("Lưu thay đổi")

    expect(state.updateSession).toHaveBeenCalledWith({
      classId: 1,
      sessionId: 5,
      ...localSessionToUtcPayload("2030-01-01", "18:00", "19:30"),
      scope: "OnlyThis",
    })
    expect(onClose).toHaveBeenCalled()
  })

  it("converts submitted timestamps using a non-VN session timeZone", async () => {
    const onClose = vi.fn()
    await render(
      <EditClassSessionModal
        open
        onClose={onClose}
        classId={1}
        session={{
          ...futureSession,
          date: "2030-01-01",
          startTime: "09:00",
          endTime: "10:30",
          timeZone: "America/New_York",
        }}
      />,
    )

    await clickByText("Lưu thay đổi")

    expect(state.updateSession).toHaveBeenCalledWith({
      classId: 1,
      sessionId: 5,
      newDate: "2030-01-01",
      newStartTime: "14:00",
      newEndTime: "15:30",
      scope: "OnlyThis",
    })
    expect(onClose).toHaveBeenCalled()
  })

  it("renders structured 409 conflict details without throwing away the modal", async () => {
    state.updateSession = vi.fn(() => ({
      unwrap: () =>
        Promise.reject({
          status: 409,
          data: {
            message: "Khung giờ bị trùng",
            conflicts: [
              {
                className: "Lớp Business",
                startTime: "18:00",
                endTime: "19:00",
              },
            ],
          },
        }),
    }))
    const onClose = vi.fn()
    await render(
      <EditClassSessionModal
        open
        onClose={onClose}
        classId={1}
        session={futureSession}
      />,
    )

    await clickByText("Lưu thay đổi")

    const alert = container.querySelector(
      '[data-testid="session-conflict-alert"]',
    )
    expect(alert).toBeTruthy()
    expect(alert.textContent).toContain("Lịch học bị trùng")
    expect(alert.textContent).toContain("Khung giờ bị trùng")
    expect(alert.textContent).toContain("Lớp Business")
    expect(onClose).not.toHaveBeenCalled()
  })

  it("rejects an end time that is not after the start time", async () => {
    await render(
      <EditClassSessionModal
        open
        onClose={vi.fn()}
        classId={1}
        session={{ ...futureSession, endTime: "18:00" }}
      />,
    )

    await clickByText("Lưu thay đổi")

    expect(state.updateSession).not.toHaveBeenCalled()
    expect(container.textContent).toContain(
      "Giờ kết thúc phải sau giờ bắt đầu.",
    )
  })

  it("explains that cancelling keeps the series, attendance and materials", async () => {
    const onClose = vi.fn()
    await render(
      <CancelClassSessionModal
        open
        onClose={onClose}
        classId={1}
        session={futureSession}
      />,
    )

    expect(container.textContent).toContain(
      "Chỉ buổi học này sẽ bị hủy. Chuỗi buổi học lặp lại, điểm danh và tài liệu của lớp vẫn được giữ nguyên.",
    )

    await clickByText("Hủy buổi")

    expect(state.cancelSession).toHaveBeenCalledWith({
      classId: 1,
      sessionId: 5,
      reason: "",
    })
    expect(onClose).toHaveBeenCalled()
  })

  it("opens the editor from the session detail actions", async () => {
    await render(
      <ClassSessionDetailModal
        open
        onClose={vi.fn()}
        classId={1}
        session={futureSession}
      />,
    )

    expect(container.textContent).toContain("Lớp Giao Tiếp")
    await clickByText("Hủy buổi")

    expect(container.textContent).toContain("Hủy buổi học")
    expect(
      container.textContent,
    ).toContain("Chuỗi buổi học lặp lại, điểm danh và tài liệu của lớp vẫn được giữ nguyên.")
  })

  it("is view-only for a cancelled session", async () => {
    await render(
      <ClassSessionDetailModal
        open
        onClose={vi.fn()}
        classId={1}
        session={{ ...futureSession, isCancelled: true }}
      />,
    )

    expect(container.textContent).toContain("Đã hủy")
    expect(
      Array.from(container.querySelectorAll("button")).some(
        (node) => node.textContent.trim() === "Chỉnh sửa",
      ),
    ).toBe(false)
  })

  it("uses AllUpcoming as the third edit scope value", async () => {
    await render(
      <EditClassSessionModal
        open
        onClose={vi.fn()}
        classId={1}
        session={futureSession}
      />,
    )

    const allFutureRadio = container.querySelector(
      'input[name="class-session-scope"][value="AllUpcoming"]',
    )
    expect(allFutureRadio).toBeTruthy()
  })

  it("shows missing session id message instead of past message when id is absent", async () => {
    await render(
      <ClassSessionDetailModal
        open
        onClose={vi.fn()}
        classId={1}
        session={{ ...futureSession, id: null }}
      />,
    )

    expect(container.textContent).toContain(
      "Không tìm thấy mã buổi học để chỉnh sửa.",
    )
    expect(container.textContent).not.toContain(
      "Buổi học đã diễn ra nên chỉ có thể xem.",
    )
  })
})
