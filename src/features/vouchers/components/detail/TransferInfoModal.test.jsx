// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { Provider } from "react-redux"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import TransferInfoModal from "./TransferInfoModal"
import { VOUCHER_DEPOSIT_INVALIDATION_TAGS } from "../../constants/voucherConstants"

const mocks = vi.hoisted(() => ({
  createBillingCheckout: vi.fn(),
  dispatch: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock("react-hot-toast", () => ({
  toast: {
    success: mocks.toastSuccess,
    error: mocks.toastError,
  },
}))

vi.mock("@/shared/context/LanguageContext", async () => {
  const billingVi = (await import("@/features/billing/i18n/vi")).default
  return {
    useLanguage: () => ({
      t: {
        ...billingVi,
        vouchers: {
          deposit: {
            depositAmount: "Số tiền cọc",
            code: "Mã voucher:",
            depositCta: "Thanh toán tiền cọc",
            submitting: "Đang xử lý",
            submitSuccess:
              "Thanh toán tiền cọc thành công! Admin sẽ duyệt kích hoạt voucher trong 24h.",
            submitError:
              "Có lỗi xảy ra khi tạo đơn đặt cọc. Vui lòng thử lại.",
          },
          modals: {
            transferInfoTitle: "Thông tin thanh toán đặt cọc",
          },
        },
      },
      language: "vi",
    }),
  }
})

vi.mock("@/store/api/paymentsApi", () => ({
  useCreateBillingCheckoutMutation: () => [
    mocks.createBillingCheckout,
    { isLoading: false },
  ],
}))

vi.mock("@/store/api/baseApi", async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    baseApi: {
      ...actual.baseApi,
      util: {
        ...actual.baseApi.util,
        invalidateTags: (tags) => ({ type: "api/invalidateTags", payload: tags }),
      },
    },
  }
})

vi.mock("@/features/billing/components/PayOSQrCheckoutPanel", () => ({
  default: ({ order, onPaid, onExpired }) => (
    <div data-testid="payos-qr-checkout-panel">
      <span data-testid="payos-order-code">{order?.orderCode}</span>
      <button type="button" data-testid="mock-paid" onClick={onPaid}>
        Mark paid
      </button>
      <button type="button" data-testid="mock-expired" onClick={onExpired}>
        Expire
      </button>
    </div>
  ),
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, title, children }) =>
    open ? (
      <div data-testid="modal">
        <h2>{title}</h2>
        {children}
      </div>
    ) : null,
}))

const mockStore = {
  getState: () => ({}),
  subscribe: () => () => {},
  dispatch: mocks.dispatch,
}

describe("TransferInfoModal - unified VoucherDeposit PayOS checkout", () => {
  let container
  let root

  const mount = (props = {}) => {
    act(() => {
      root.render(
        <Provider store={mockStore}>
          <TransferInfoModal
            open
            voucher={{ id: 1, code: "VC100", depositRequired: 100000 }}
            onClose={vi.fn()}
            {...props}
          />
        </Provider>,
      )
    })
  }

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.createBillingCheckout.mockReset()
    mocks.dispatch.mockReset()
    mocks.toastSuccess.mockReset()
    mocks.toastError.mockReset()
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  it("renders deposit amount and voucher code without retired offline ACB/VietQR instructions", () => {
    mount()

    expect(container.textContent).toContain("VC100")
    expect(container.textContent).toContain("100.000")
    expect(container.textContent).toContain("Thanh toán tiền cọc")
    expect(container.innerHTML.toLowerCase()).not.toContain("vietqr")
    expect(container.innerHTML).not.toContain("30218037")
    expect(container.innerHTML).not.toContain("ACB")
    expect(container.querySelector('[data-testid="payos-qr-checkout-panel"]')).toBeNull()
  })

  it("creates a VoucherDeposit order via v1/billing/checkout and renders PayOSQrCheckoutPanel", async () => {
    mocks.createBillingCheckout.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          orderCode: "CSDEP20261214",
          status: "Pending",
          qrPayload: "0002010102PAYLOAD",
          gatewayDueVnd: 100000,
        }),
    })
    mount()

    const cta = container.querySelector("button")
    await act(async () => {
      cta.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
    })

    expect(mocks.createBillingCheckout).toHaveBeenCalledWith({
      idempotencyKey: expect.any(String),
      productType: "VoucherDeposit",
      voucherId: 1,
      useWallet: false,
    })
    expect(
      container.querySelector('[data-testid="payos-qr-checkout-panel"]'),
    ).toBeTruthy()
    expect(container.querySelector('[data-testid="payos-order-code"]').textContent).toBe(
      "CSDEP20261214",
    )
  })

  it("invalidates voucher caches, shows success toast, and closes when PayOS panel settles", async () => {
    const onClose = vi.fn()
    mocks.createBillingCheckout.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          orderCode: "CSDEP20261214",
          status: "Pending",
          qrPayload: "0002010102PAYLOAD",
        }),
    })
    mount({ onClose })

    await act(async () => {
      container.querySelector("button").dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
    })

    await act(async () => {
      container
        .querySelector('[data-testid="mock-paid"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(mocks.dispatch).toHaveBeenCalledWith({
      type: "api/invalidateTags",
      payload: VOUCHER_DEPOSIT_INVALIDATION_TAGS,
    })
    expect(mocks.toastSuccess).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it("settles immediately when the backend returns a Paid or wallet-only order", async () => {
    const onClose = vi.fn()
    mocks.createBillingCheckout.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          orderCode: "CSDEP_PAID",
          status: "Paid",
          isWalletOnly: true,
        }),
    })
    mount({ onClose })

    await act(async () => {
      container.querySelector("button").dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
    })

    expect(container.querySelector('[data-testid="payos-qr-checkout-panel"]')).toBeNull()
    expect(mocks.dispatch).toHaveBeenCalledWith({
      type: "api/invalidateTags",
      payload: VOUCHER_DEPOSIT_INVALIDATION_TAGS,
    })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it("shows an error toast without calling checkout when voucher.id is missing", async () => {
    mount({ voucher: { code: "NO_ID" } })

    await act(async () => {
      container.querySelector("button").dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
    })

    expect(mocks.createBillingCheckout).not.toHaveBeenCalled()
    expect(mocks.toastError).toHaveBeenCalled()
  })

  it("shows an error toast and keeps the CTA visible if checkout creation fails", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    mocks.createBillingCheckout.mockReturnValue({
      unwrap: () => Promise.reject({ data: { message: "Deposit checkout failed" } }),
    })
    mount()

    await act(async () => {
      container.querySelector("button").dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
    })

    expect(mocks.toastError).toHaveBeenCalledWith("Deposit checkout failed")
    expect(container.querySelector('[data-testid="payos-qr-checkout-panel"]')).toBeNull()
    expect(container.querySelector("button")).toBeTruthy()
    consoleSpy.mockRestore()
  })
})
