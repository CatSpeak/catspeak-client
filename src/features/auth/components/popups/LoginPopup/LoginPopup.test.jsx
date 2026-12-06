// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { describe, expect, it, vi } from "vitest"
import LoginPopup from "./index"

vi.mock("react-router-dom", () => ({
  useNavigate: () => vi.fn(),
}))

const authText = new Proxy(
  {},
  { get: (_target, key) => String(key) },
)

vi.mock("@/shared/context/LanguageContext.jsx", () => ({
  useLanguage: () => ({ t: { auth: authText } }),
}))

vi.mock("@/store/api/authApi", () => ({
  useLoginMutation: () => [vi.fn(), { isLoading: false }],
  useResendEmailOtpMutation: () => [vi.fn(), { isLoading: false }],
  useGoogleLoginMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/shared/context/AuthModalContext", () => ({
  useAuthModal: () => ({ redirectAfterLogin: vi.fn() }),
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ children, footer }) => (
    <div>
      {children}
      {footer}
    </div>
  ),
}))

vi.mock("@/shared/components/ui/buttons/PillButton", () => ({
  default: ({ children, ...props }) => <button {...props}>{children}</button>,
}))

vi.mock("@/shared/components/ui/inputs/TextInput", () => ({
  default: ({ label, error, ...props }) => (
    <label>
      {label}
      <input {...props} />
      {error ? <span>{error}</span> : null}
    </label>
  ),
}))

vi.mock("@/shared/components/ui/inputs/Checkbox", () => ({
  default: (props) => <input type="checkbox" {...props} />,
}))

vi.mock("@/shared/hooks/useSubmitLock", () => ({
  useSubmitLock: () => ({ runLocked: (fn) => fn() }),
}))

const mount = (element) => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => root.render(element))
  return { container, root }
}

describe("LoginPopup validation", () => {
  it("disables native browser validation so React errors render", () => {
    const { container, root } = mount(
      <LoginPopup open onClose={vi.fn()} onSwitchMode={vi.fn()} />,
    )

    const form = container.querySelector("#login-form")
    expect(form).not.toBeNull()
    expect(form.noValidate).toBe(true)

    act(() => {
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      )
    })

    expect(container.textContent).toContain("validationEmailRequired")

    act(() => root.unmount())
    container.remove()
  })
})
