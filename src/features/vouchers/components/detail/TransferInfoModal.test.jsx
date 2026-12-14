// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import TransferInfoModal from "./TransferInfoModal"
import { generateNapasQrPayload, isValidNapasQrPayload } from "@/shared/utils/napasQrPayload"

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
  default: ({ open, children }) =>
    open ? <div data-testid="modal">{children}</div> : null,
}))

describe("TransferInfoModal - offline NAPAS 247 QR", () => {
  let container
  let root

  const mount = () => {
    act(() => {
      root.render(
        <TransferInfoModal
          open
          voucher={{ id: 1, code: "VC100" }}
          onClose={vi.fn()}
        />,
      )
    })
  }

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

  it("renders a locally generated QR SVG instead of a remote QR image", () => {
    mount()

    const qr = container.querySelector('[data-testid="napas-qr-svg"]')
    expect(qr).toBeTruthy()
    expect(container.querySelector('[data-testid="napas-qr-fallback"]')).toBeNull()
    expect(container.querySelector("img")).toBeNull()
    expect(container.innerHTML.toLowerCase()).not.toContain("vietqr")

    // The QR geometry must change whenever the encoded payload changes. The first
    // <path> is the static background, so the whole SVG markup is compared.
    const fingerprint = (element) => element?.innerHTML || ""
    const firstPath = fingerprint(qr)
    expect(firstPath).toBeTruthy()

    const expected = generateNapasQrPayload({
      bankBin: "970416",
      accountNumber: "30218037",
      amountVnd: 100000,
      purpose: "VC100",
    })
    expect(isValidNapasQrPayload(expected)).toBe(true)
    expect(expected).toContain("970416")
    expect(expected).toContain("30218037")
    expect(expected).toContain("5406100000")

    mocks.depositInfo = { ...mocks.depositInfo, amount: 200000 }
    mount()
    const secondPath = fingerprint(
      container.querySelector('[data-testid="napas-qr-svg"]'),
    )

    expect(secondPath).toBeTruthy()
    expect(secondPath).not.toBe(firstPath)

    mocks.depositInfo = {
      ...mocks.depositInfo,
      amount: 100000,
      bankAccountNumber: "99887766",
    }
    mount()
    const thirdPath = fingerprint(
      container.querySelector('[data-testid="napas-qr-svg"]'),
    )

    expect(thirdPath).toBeTruthy()
    expect(thirdPath).not.toBe(firstPath)
  })

  it("neutralizes XSS in the transfer purpose before encoding the QR", () => {
    mocks.depositInfo = {
      ...mocks.depositInfo,
      transactionContent: "<script>alert(1)</script>",
    }
    mount()

    const expected = generateNapasQrPayload({
      bankBin: "970416",
      accountNumber: "30218037",
      amountVnd: 100000,
      purpose: "<script>alert(1)</script>",
    })
    expect(expected).toContain("SCRIPTALERT1SCRIPT")
    expect(expected).not.toContain("<")
    expect(expected).not.toContain(">")

    expect(container.querySelector("script")).toBeNull()
    expect(container.innerHTML).not.toContain("<script>")
  })

  it("ignores a hostile backend payload and regenerates the QR deterministically", () => {
    mocks.depositInfo = {
      ...mocks.depositInfo,
      napasQrPayload: "https://example.com/qr.png",
    }
    mount()

    expect(container.querySelector('[data-testid="napas-qr-svg"]')).toBeTruthy()
    expect(container.querySelector("img")).toBeNull()
    expect(container.innerHTML).not.toContain("https://example.com")
  })

  it("accepts a valid backend payload as-is", () => {
    const payload = generateNapasQrPayload({
      bankBin: "970416",
      accountNumber: "30218037",
      amountVnd: 100000,
      purpose: "VC100",
    })
    mocks.depositInfo = { ...mocks.depositInfo, napasQrPayload: payload }
    mount()

    expect(isValidNapasQrPayload(payload)).toBe(true)
    expect(container.querySelector('[data-testid="napas-qr-svg"]')).toBeTruthy()
  })

  it("shows an accessible fallback when the account data cannot produce a payload", () => {
    mocks.depositInfo = {
      ...mocks.depositInfo,
      bankName: "Unknown Bank",
      bankAccountNumber: "12",
    }
    mount()

    expect(container.querySelector('[data-testid="napas-qr-svg"]')).toBeNull()
    expect(container.querySelector("img")).toBeNull()
    const fallback = container.querySelector('[data-testid="napas-qr-fallback"]')
    expect(fallback).toBeTruthy()
    expect(fallback.getAttribute("aria-label")).toBeTruthy()
  })

  it("falls back cleanly when the deposit amount is missing or zero", () => {
    for (const amount of [undefined, 0, -100, 0.5]) {
      mocks.depositInfo = {
        amount,
        bankName: "ACB",
        bankAccountNumber: "30218037",
        bankAccountName: "CATSPEAK",
        transactionContent: "VC100",
      }
      mount()

      expect(container.querySelector('[data-testid="napas-qr-svg"]')).toBeNull()
      expect(container.querySelector("img")).toBeNull()
      expect(
        container.querySelector('[data-testid="napas-qr-fallback"]'),
      ).toBeTruthy()
    }
  })
})
