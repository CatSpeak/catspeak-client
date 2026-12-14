// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import AddBankAccountModal from "../components/AddBankAccountModal"
import BankAccountCard from "../components/BankAccountCard"
import BankLogo from "../components/BankLogo"
import {
  isValidAccountNumber,
  isValidAccountHolderName,
  maskBankAccountNumber,
  normalizeAccountHolderName,
  resolveBankLogoSrc,
  resolveLegacyBankLogoSrc,
  sanitizeAccountNumber,
} from "../utils/bankAccountUtils"

const mocks = vi.hoisted(() => ({
  requestOtp: vi.fn(),
  confirmChange: vi.fn(),
}))

vi.mock("../api/instructorBankAccountsApi", () => ({
  useGetBanksQuery: () => ({
    data: [
      {
        bin: "970416",
        shortName: "ACB",
        fullName: "Ngân hàng TMCP Á Châu",
        logoKey: "banks/acb.svg",
        isActive: true,
        isPayoutSupported: true,
        displayOrder: 40,
      },
    ],
    isLoading: false,
    isFetching: false,
  }),
  useGetInstructorBankAccountsQuery: () => ({
    data: [],
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
  useRequestBankAccountOtpMutation: () => [
    mocks.requestOtp,
    { isLoading: false },
  ],
  useConfirmBankAccountChangeMutation: () => [
    mocks.confirmChange,
    { isLoading: false },
  ],
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, children, footer }) =>
    open ? (
      <div data-testid="modal">
        {children}
        {footer}
      </div>
    ) : null,
}))

vi.mock("react-hot-toast", () => ({
  default: { success: vi.fn(), error: vi.fn() },
}))

// The countdown is UX-only; disable it so the resend path is clickable in tests.
vi.mock(
  "@/features/user/components/instructor/approved/contact/useResendCountdown",
  () => ({
    default: () => ({
      secondsLeft: 0,
      isCoolingDown: false,
      start: vi.fn(),
      reset: vi.fn(),
    }),
    RESEND_COOLDOWN_SECONDS: 60,
    formatCountdown: () => "00:00",
  }),
)

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      bankAccounts: {
        verified: "Đã xác thực",
        unverified: "Chưa xác thực",
        suspended: "Tạm khóa",
        primaryBadge: "Mặc định",
        accountNumber: "Số tài khoản",
        accountHolder: "Chủ tài khoản",
        modal: {
          title: "Thêm tài khoản ngân hàng",
          backBtn: "Quay lại",
          sendOtpBtn: "Gửi mã xác thực",
          otpConfirmBtn: "Xác nhận mã OTP",
          accountNumberLabel: "Số tài khoản ngân hàng",
          confirmAccountNumberLabel: "Xác nhận số tài khoản",
          accountHolderLabel: "Tên chủ tài khoản",
          errorAccountMismatch: "Số tài khoản xác nhận không khớp",
          errorMinLength: "Số tài khoản phải có từ 6 đến 19 ký tự chữ và số",
        },
      },
      profile: { instructor: {} },
    },
  }),
}))

const setInputValue = (input, value) => {
  const descriptor = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value",
  )
  descriptor.set.call(input, value)
  input.dispatchEvent(new Event("input", { bubbles: true }))
}

const click = (element) => {
  act(() => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }))
  })
}

const findByText = (container, text) =>
  [...container.querySelectorAll("button")].find((button) =>
    button.textContent.includes(text),
  )

let container
let root

const renderModal = () => {
  act(() => {
    root.render(<AddBankAccountModal isOpen onClose={vi.fn()} />)
  })
  return container
}

const renderCard = (account) => {
  act(() => {
    root.render(<BankAccountCard account={account} />)
  })
  return container
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  mocks.requestOtp.mockReset()
  mocks.confirmChange.mockReset()
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  document.body.innerHTML = ""
})

const openAccountStep = () => {
  const modal = renderModal()
  const bankButton = findByText(modal, "ACB")
  expect(bankButton).toBeTruthy()
  click(bankButton)
  return [...modal.querySelectorAll('input[type="text"]')]
}

describe("bank account input contract (NAPAS 247)", () => {
  it("accepts 6-19 alphanumeric characters only", () => {
    expect(sanitizeAccountNumber("12-34 5678/ab")).toBe("12345678ab")
    expect(isValidAccountNumber("123456")).toBe(true)
    expect(isValidAccountNumber("A".repeat(19))).toBe(true)
    expect(isValidAccountNumber("12345")).toBe(false)
    expect(isValidAccountNumber("A".repeat(20))).toBe(false)
  })

  it("normalizes the account holder name to unsigned uppercase ASCII", () => {
    expect(normalizeAccountHolderName("Nguyễn Văn Đức")).toBe("NGUYEN VAN DUC")
    expect(normalizeAccountHolderName("  đỗ   thị   hạnh ")).toBe("DO THI HANH")
    expect(isValidAccountHolderName("Nguyễn Văn Đức")).toBe(true)
    expect(isValidAccountHolderName("A")).toBe(false)
  })

  it("never exposes more than the last four characters of an account number", () => {
    expect(maskBankAccountNumber("1029384756")).toBe("••••4756")
    expect(maskBankAccountNumber("••••1234")).toBe("••••1234")
    expect(maskBankAccountNumber("")).toBe("••••")
  })

  it("does not strip bank logo keys to an external QR provider path", () => {
    expect(resolveBankLogoSrc("banks/acb.svg")).toBe("/images/banks/acb.svg")
    expect(resolveBankLogoSrc("https://evil.example/acb.svg")).toBe("")
    expect(resolveBankLogoSrc("banks/../secret.svg")).toBe("")
    expect(resolveLegacyBankLogoSrc("/images/banks/vcb.png")).toBe(
      "/images/banks/vcb.png",
    )
    expect(resolveLegacyBankLogoSrc("https://evil.example/vcb.png")).toBe("")
  })
})

describe("AddBankAccountModal double-entry flow", () => {
  it("preserves spaces while typing and submits the normalized holder name", async () => {
    mocks.requestOtp.mockReturnValue({
      unwrap: () => Promise.resolve({ maskedEmail: "te***@catspeak.vn" }),
    })

    const [accountInput, confirmInput, holderInput] = openAccountStep()

    act(() => {
      setInputValue(accountInput, "123456")
      setInputValue(confirmInput, "123456")
    })

    // Type character by character, exactly like a real IME: every intermediate
    // value (including the trailing space after "Nguyen") must survive in state.
    act(() => {
      let typed = ""
      for (const character of "Nguyen Van A") {
        typed += character
        setInputValue(holderInput, typed)
      }
    })

    expect(holderInput.value).toBe("Nguyen Van A")
    expect(container.textContent).toContain("NGUYEN VAN A")

    await act(async () => {
      findByText(container, "Gửi mã xác thực").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })

    expect(mocks.requestOtp).toHaveBeenCalledWith(
      expect.objectContaining({ accountHolderName: "NGUYEN VAN A" }),
    )
  })

  it("shows the 429 lockout message inside the OTP step when a resend is rejected", async () => {
    mocks.requestOtp
      .mockReturnValueOnce({
        unwrap: () =>
          Promise.resolve({
            maskedEmail: "te***@catspeak.vn",
            bankShortName: "ACB",
            accountNumberMasked: "••••3456",
            accountHolderNameNormalized: "NGUYEN VAN A",
          }),
      })
      .mockReturnValueOnce({
        unwrap: () =>
          Promise.reject({
            status: 429,
            data: { message: "Too many invalid codes. Try again in 15 minutes." },
          }),
      })

    const [accountInput, confirmInput, holderInput] = openAccountStep()
    act(() => {
      setInputValue(accountInput, "123456")
      setInputValue(confirmInput, "123456")
      setInputValue(holderInput, "Nguyen Van A")
    })

    await act(async () => {
      findByText(container, "Gửi mã xác thực").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })

    expect(container.textContent).toContain("te***@catspeak.vn")

    const resendButton = findByText(container, "Gửi lại mã")
    expect(resendButton).toBeTruthy()
    expect(resendButton.className).toContain("min-h-[44px]")

    await act(async () => {
      resendButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(mocks.requestOtp).toHaveBeenCalledTimes(2)
    const alerts = [...container.querySelectorAll('[role="alert"]')]
    expect(
      alerts.some((node) =>
        node.textContent.includes("Too many invalid codes"),
      ),
    ).toBe(true)
    // The OTP step is still on screen, so the error must live inside it.
    expect(container.textContent).toContain("te***@catspeak.vn")
  })

  it("blocks the OTP request when the confirmed account number does not match", () => {
    const [accountInput, confirmInput, holderInput] = openAccountStep()
    expect(accountInput).toBeTruthy()
    expect(confirmInput).toBeTruthy()
    expect(holderInput).toBeTruthy()

    act(() => {
      setInputValue(accountInput, "123456")
      setInputValue(confirmInput, "654321")
      setInputValue(holderInput, "Nguyen Van A")
    })

    const sendButton = findByText(container, "Gửi mã xác thực")
    expect(sendButton).toBeTruthy()
    click(sendButton)

    expect(mocks.requestOtp).not.toHaveBeenCalled()
    expect(container.textContent).toContain(
      "Số tài khoản xác nhận không khớp",
    )
  })

  it("requests the email OTP and shows the masked email on success", async () => {
    mocks.requestOtp.mockReturnValue({
      unwrap: () => Promise.resolve({
        success: true,
        maskedEmail: "te***@catspeak.vn",
        bankBin: "970416",
        bankShortName: "ACB",
        bankFullName: "Ngân hàng TMCP Á Châu",
        accountNumberMasked: "••••3456",
        accountHolderNameNormalized: "NGUYEN VAN A",
      }),
    })

    const [accountInput, confirmInput, holderInput] = openAccountStep()
    act(() => {
      setInputValue(accountInput, "123456")
      setInputValue(confirmInput, "123456")
      setInputValue(holderInput, "Nguyễn Văn A")
    })

    await act(async () => {
      findByText(container, "Gửi mã xác thực").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })

    expect(mocks.requestOtp).toHaveBeenCalledWith({
      bankBin: "970416",
      accountNumber: "123456",
      confirmAccountNumber: "123456",
      accountHolderName: "NGUYEN VAN A",
      makePrimary: true,
    })
    expect(container.textContent).toContain("te***@catspeak.vn")
    expect(container.textContent).toContain("••••3456")
  })

  it("shows the 429 lockout message instead of a generic failure", async () => {
    mocks.requestOtp.mockReturnValue({
      unwrap: () =>
        Promise.reject({
          status: 429,
          data: { message: "Too many invalid codes. Try again in 15 minutes." },
        }),
    })

    const [accountInput, confirmInput, holderInput] = openAccountStep()
    act(() => {
      setInputValue(accountInput, "123456")
      setInputValue(confirmInput, "123456")
      setInputValue(holderInput, "Nguyen Van A")
    })

    await act(async () => {
      findByText(container, "Gửi mã xác thực").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })

    const alert = container.querySelector('[role="alert"]')
    expect(alert).toBeTruthy()
    expect(alert.textContent).toContain("Too many invalid codes")
  })
})

describe("BankLogo resolution", () => {
  const renderLogo = (props) => {
    act(() => {
      root.render(<BankLogo {...props} />)
    })
    return container
  }

  it("resolves a catalog logoKey to the same-origin asset path", () => {
    const logo = renderLogo({ logoKey: "banks/acb.svg", name: "ACB" })
    const img = logo.querySelector("img")
    expect(img).toBeTruthy()
    expect(img.getAttribute("src")).toBe("/images/banks/acb.svg")
    expect(img.getAttribute("alt")).toBe("ACB")
  })

  it("never renders an external logo URL and falls back to initials", () => {
    const logo = renderLogo({
      logo: "https://evil.example/logo.png",
      name: "Vietcombank",
    })
    expect(logo.querySelector("img")).toBeNull()
    expect(logo.innerHTML).not.toContain("evil.example")
    expect(logo.querySelector("svg")).toBeTruthy()
  })
})

describe("BankLogo resolution", () => {
  const renderLogo = (props) => {
    act(() => {
      root.render(<BankLogo {...props} />)
    })
    return container
  }

  it("renders the same-origin asset for a clean catalog logoKey", () => {
    const logo = renderLogo({ logoKey: "banks/acb.svg", name: "ACB" })
    const img = logo.querySelector("img")
    expect(img).toBeTruthy()
    expect(img.getAttribute("src")).toBe("/images/banks/acb.svg")
    expect(img.getAttribute("alt")).toBe("ACB")
  })

  it("ignores an external logo URL and falls back to the initials badge", () => {
    const logo = renderLogo({ logo: "https://evil.example/logo.png", name: "ACB" })
    expect(logo.querySelector("img")).toBeNull()
    expect(logo.innerHTML).not.toContain("evil.example")
    expect(logo.querySelector("svg")).toBeTruthy()
  })
})

describe("BankAccountCard masked display", () => {
  it("renders the masked account number and the verification badge", () => {
    const card = renderCard({
      id: 7,
      bankShortName: "ACB",
      bankFullName: "Ngân hàng TMCP Á Châu",
      accountNumberMasked: "••••3456",
      accountHolderNameNormalized: "NGUYEN VAN A",
      verificationStatus: "Verified",
      isPrimary: true,
    })

    expect(card.textContent).toContain("••••3456")
    expect(card.textContent).toContain("Đã xác thực")
    expect(card.textContent).toContain("Mặc định")
    expect(card.textContent).not.toContain("1234567890")
  })

  it("falls back to the alternate maskedAccountNumber fixture and shows unverified", () => {
    const card = renderCard({
      id: 8,
      bankShortName: "VCB",
      maskedAccountNumber: "••••9999",
      verificationStatus: "Unverified",
    })

    expect(card.textContent).toContain("••••9999")
    expect(card.textContent).toContain("Chưa xác thực")
  })
})
