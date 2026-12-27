// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const googleState = vi.hoisted(() => ({ enabled: true }))
const themeState = vi.hoisted(() => ({ isDark: false }))
const googleLoginMock = vi.hoisted(() => vi.fn())
const navigateMock = vi.hoisted(() => vi.fn())
const onSuccessMock = vi.hoisted(() => vi.fn())
const onErrorMock = vi.hoisted(() => vi.fn())

vi.mock("@/features/auth/utils/googleAuth", () => ({
  get isGoogleAuthEnabled() {
    return googleState.enabled
  },
  GOOGLE_CLIENT_ID: "test-client-id",
}))

vi.mock("@react-oauth/google", () => ({
  GoogleLogin: ({ onSuccess, onError, theme, shape, containerProps }) => (
    <div
      data-testid="google-login"
      data-theme={theme}
      data-shape={shape}
      data-color-scheme={containerProps?.style?.colorScheme}
    >
      <button
        type="button"
        data-testid="google-credential"
        onClick={() => onSuccess?.({ credential: "cred-1" })}
      >
        credential
      </button>
      <button
        type="button"
        data-testid="google-library-error"
        onClick={() => onError?.(new Error("popup closed"))}
      >
        library-error
      </button>
    </div>
  ),
}))

vi.mock("@/store/api/authApi", () => ({
  useGoogleLoginMutation: () => [googleLoginMock, { isLoading: false }],
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => navigateMock,
}))

vi.mock("@/shared/context/AuthModalContext", () => ({
  useAuthModal: () => ({ redirectAfterLogin: null }),
}))

vi.mock("@/shared/context/ThemeContext", () => ({
  useTheme: () => ({ isDark: themeState.isDark }),
}))

vi.mock("@/shared/context/LanguageContext.jsx", () => ({
  useLanguage: () => ({
    language: "vi",
    t: {
      auth: {
        googleDivider: "Hoặc",
        googleLoginFailed: "Đăng nhập bằng Google thất bại.",
        googleContinueInBrowser: "Tiếp tục với Google trên trình duyệt",
        googleBrowserHint: "Mở trình duyệt mặc định",
        googleBrowserUnavailable: "Vui lòng cập nhật CatSpeak Desktop.",
        errorCodes: {
          AUTH_GOOGLE_TOKEN_INVALID: "Token Google không hợp lệ.",
          AUTH_GOOGLE_ACCOUNT_LOCKED: "Tài khoản Google đã bị khóa.",
        },
      },
    },
  }),
}))

import GoogleSignInButton from "./GoogleSignInButton"

const render = (props = {}) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(
      <GoogleSignInButton onSuccess={onSuccessMock} onError={onErrorMock} {...props} />,
    )
  })
  return container
}

const click = async (testId) => {
  const button = document.querySelector(`[data-testid="${testId}"]`)
  await act(async () => {
    button.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    await Promise.resolve()
  })
}

describe("TASK-185 GoogleSignInButton", () => {
  beforeEach(() => {
    googleState.enabled = true
    themeState.isDark = false
    googleLoginMock.mockReset()
    navigateMock.mockReset()
    onSuccessMock.mockReset()
    onErrorMock.mockReset()
  })

  afterEach(() => {
    document.body.innerHTML = ""
    delete window.catspeakDesktop
  })

  it("renders nothing when Google auth is not configured", () => {
    googleState.enabled = false
    const container = render()

    expect(container.querySelector('[data-testid="google-login"]')).toBeNull()
    expect(container.textContent).toBe("")
  })

  it("sends the credential to the google-login mutation and calls onSuccess", async () => {
    googleLoginMock.mockReturnValue({
      unwrap: () => Promise.resolve({ token: "token" }),
    })
    render()

    await click("google-credential")

    expect(googleLoginMock).toHaveBeenCalledWith({
      idToken: "cred-1",
      deviceInfo: expect.any(String),
    })
    expect(onSuccessMock).toHaveBeenCalledTimes(1)
    expect(onErrorMock).not.toHaveBeenCalled()
  })

  it("maps AUTH_GOOGLE_TOKEN_INVALID to a localized message", async () => {
    googleLoginMock.mockReturnValue({
      unwrap: () =>
        Promise.reject({
          status: 401,
          data: { errorCode: "AUTH_GOOGLE_TOKEN_INVALID" },
        }),
    })
    render()

    await click("google-credential")

    expect(document.body.textContent).toContain("Token Google không hợp lệ.")
    expect(onErrorMock).toHaveBeenCalledWith("Token Google không hợp lệ.")
    expect(onSuccessMock).not.toHaveBeenCalled()
  })

  it("maps AUTH_GOOGLE_ACCOUNT_LOCKED to a localized message", async () => {
    googleLoginMock.mockReturnValue({
      unwrap: () =>
        Promise.reject({
          status: 403,
          data: { errorCode: "AUTH_GOOGLE_ACCOUNT_LOCKED" },
        }),
    })
    render()

    await click("google-credential")

    expect(document.body.textContent).toContain("Tài khoản Google đã bị khóa.")
  })

  it("shows a fallback error when the Google library reports a failure", async () => {
    render()

    await click("google-library-error")

    expect(document.body.textContent).toContain(
      "Đăng nhập bằng Google thất bại.",
    )
  })

  it("uses pill shape and color-scheme light in both light and dark modes", () => {
    const lightContainer = render()
    const lightButton = lightContainer.querySelector('[data-testid="google-login"]')
    expect(lightButton?.getAttribute("data-theme")).toBe("outline")
    expect(lightButton?.getAttribute("data-shape")).toBe("pill")
    expect(lightButton?.getAttribute("data-color-scheme")).toBe("light")

    themeState.isDark = true
    const darkContainer = render()
    const darkButton = darkContainer.querySelector('[data-testid="google-login"]')
    expect(darkButton?.getAttribute("data-theme")).toBe("filled_black")
    expect(darkButton?.getAttribute("data-shape")).toBe("pill")
    expect(darkButton?.getAttribute("data-color-scheme")).toBe("light")
  })

  it("renders external-browser Google button in Catspeak Desktop and calls auth.openExternalLogin", async () => {
    const openExternalLogin = vi.fn().mockResolvedValue({ ok: true })
    window.catspeakDesktop = {
      isDesktop: true,
      auth: { openExternalLogin },
    }
    const container = render()

    expect(container.querySelector('[data-testid="google-login"]')).toBeNull()
    const btn = container.querySelector('[data-testid="desktop-google-browser-btn"]')
    expect(btn).toBeTruthy()

    await click("desktop-google-browser-btn")
    expect(openExternalLogin).toHaveBeenCalledWith({ lang: "vi" })
  })

  it("shows update hint on legacy desktop without auth.openExternalLogin", async () => {
    window.catspeakDesktop = { isDesktop: true }
    render()

    await click("desktop-google-browser-btn")
    expect(document.body.textContent).toContain("Vui lòng cập nhật CatSpeak Desktop.")
    expect(onErrorMock).toHaveBeenCalledWith("Vui lòng cập nhật CatSpeak Desktop.")
  })
})
