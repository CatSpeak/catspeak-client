// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import TransferInfoModal from "./TransferInfoModal"

const mocks = vi.hoisted(() => ({
  depositInfo: null,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { vouchers: { deposit: {}, modals: {} } } }),
}))

vi.mock("../../api/vouchersApi", () => ({
  useGetVoucherDepositInfoQuery: () => ({
    data: { data: mocks.depositInfo },
    isLoading: false,
  }),
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, children }) => (open ? <div data-testid="modal">{children}</div> : null),
}))

describe("TransferInfoModal VietQR sanitization & fallback", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.depositInfo = {
      amount: 100000,
      bankName: "ACB",
      bankAccountNumber: "30218037",
      bankAccountName: "CATSPEAK",
      transactionContent: "VC100",
    }
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  it("rejects unsafe javascript: / data:image/svg+xml vietQrUrl and falls back to encoded VietQR URL", () => {
    for (const unsafeQr of ["javascript:alert(1)", "data:image/svg+xml,<svg onload=alert(1)>"]) {
      mocks.depositInfo = { ...mocks.depositInfo, vietQrUrl: unsafeQr }
      act(() => {
        root.render(<TransferInfoModal open voucher={{ id: 1, code: "VC100" }} onClose={vi.fn()} />)
      })
      const img = container.querySelector('img[alt="VietQR CatSpeak"]')
      expect(img).toBeTruthy()
      const src = img.getAttribute("src") || ""
      expect(src).toContain("https://img.vietqr.io/image/")
      expect(src).not.toContain("javascript:")
      expect(src).not.toContain("data:image/svg+xml")
    }
  })

  it("allows raster data:image/png QR and renders QrCode fallback (never data:image/svg+xml) on error", () => {
    const pngQr = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB"
    mocks.depositInfo = { ...mocks.depositInfo, vietQrUrl: pngQr }
    act(() => {
      root.render(<TransferInfoModal open voucher={{ id: 1, code: "VC100" }} onClose={vi.fn()} />)
    })
    const img = container.querySelector('img[alt="VietQR CatSpeak"]')
    expect(img?.getAttribute("src")).toBe(pngQr)

    mocks.depositInfo = { ...mocks.depositInfo, vietQrUrl: "https://cdn.example.com/qr.png" }
    act(() => {
      root.render(<TransferInfoModal open voucher={{ id: 1, code: "VC100" }} onClose={vi.fn()} />)
    })
    const remoteImg = container.querySelector('img[alt="VietQR CatSpeak"]')
    expect(remoteImg?.getAttribute("src")).toBe("https://cdn.example.com/qr.png")

    act(() => {
      remoteImg.dispatchEvent(new Event("error"))
    })
    expect(container.querySelector('img[alt="VietQR CatSpeak"]')).toBeNull()
    expect(container.querySelector('[role="img"][aria-label="VietQR fallback"]')).toBeTruthy()
    expect(container.innerHTML).not.toContain("data:image/svg+xml")
  })
})
