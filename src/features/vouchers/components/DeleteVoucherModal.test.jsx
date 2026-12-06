// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"
import DeleteVoucherModal from "./DeleteVoucherModal"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  deleteVoucher: vi.fn(),
  onClose: vi.fn(),
  onStale: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}))

vi.mock("react-hot-toast", () => ({
  toast: { success: mocks.success, error: mocks.error },
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      cancel: "Hủy",
      vouchers: {
        modals: {
          deleteTitle: "Xóa voucher",
          deleteDesc: 'Bạn có chắc chắn muốn xóa voucher "{{code}}"?',
          deleteConfirm: "Xóa voucher",
          deleteSuccess: "Đã xóa voucher thành công!",
          deleteError: "Có lỗi xảy ra khi xóa voucher.",
          deleteStale: "Danh sách đã được làm mới.",
        },
      },
    },
  }),
}))

vi.mock("../api/vouchersApi", () => ({
  useDeleteVoucherMutation: () => [mocks.deleteVoucher, { isLoading: false }],
}))

vi.mock("@/shared/components/ui/ConfirmationModal", () => ({
  default: ({ open, title, message, onConfirm, onClose, confirmText }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        <p>{message}</p>
        <button type="button" onClick={onClose}>
          Hủy
        </button>
        <button type="button" onClick={onConfirm}>
          {confirmText}
        </button>
      </div>
    ) : null,
}))

let container
let root

const render = () => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(
      <DeleteVoucherModal
        open
        voucher={{ id: 7, code: "GV-DELETE" }}
        onClose={mocks.onClose}
        onStale={mocks.onStale}
      />,
    )
  })
  return container
}

const confirmButton = (c) =>
  [...c.querySelectorAll("button")].find(
    (button) => button.textContent === "Xóa voucher",
  )

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  document.body.innerHTML = ""
  vi.clearAllMocks()
})

describe("BA-TASK-02: DeleteVoucherModal", () => {
  it("renders the code in the confirmation copy", () => {
    const c = render()
    expect(c.textContent).toContain('"GV-DELETE"')
  })

  it("deletes the voucher and closes on success", async () => {
    mocks.deleteVoucher.mockReturnValue({
      unwrap: () => Promise.resolve(),
    })
    const c = render()

    await act(async () => {
      confirmButton(c).dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(mocks.deleteVoucher).toHaveBeenCalledWith(7)
    expect(mocks.success).toHaveBeenCalled()
    expect(mocks.onClose).toHaveBeenCalled()
  })

  it("refreshes the list when the voucher is already gone (404)", async () => {
    mocks.deleteVoucher.mockReturnValue({
      unwrap: () => Promise.reject({ status: 404 }),
    })
    const c = render()

    await act(async () => {
      confirmButton(c).dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(mocks.onStale).toHaveBeenCalled()
    expect(mocks.error).toHaveBeenCalledWith("Danh sách đã được làm mới.")
    expect(mocks.onClose).toHaveBeenCalled()
  })
})
