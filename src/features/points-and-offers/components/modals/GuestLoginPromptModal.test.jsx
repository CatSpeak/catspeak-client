// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, children }) =>
    open ? <div role="dialog">{children}</div> : null,
}))

import GuestLoginPromptModal from "./GuestLoginPromptModal"

describe("GuestLoginPromptModal", () => {
  let container
  let root

  const renderModal = (props = {}) => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => {
      root.render(
        <GuestLoginPromptModal
          isOpen
          voucher={{ title: "Voucher giảm 50K" }}
          onClose={vi.fn()}
          onLogin={vi.fn()}
          onRegister={vi.fn()}
          {...props}
        />,
      )
    })
  }

  const findButtonByText = (text) =>
    [...document.querySelectorAll("button")].find(
      (button) => button.textContent.trim() === text,
    )

  beforeEach(() => {
    document.body.innerHTML = ""
  })

  afterEach(() => {
    act(() => root?.unmount())
    container?.remove()
    document.body.innerHTML = ""
  })

  it("renders the title, description, voucher chip, and three actions", () => {
    renderModal()

    expect(document.body.textContent).toContain("Đăng nhập để đổi voucher")
    expect(document.body.textContent).toContain(
      "Sau khi đăng nhập, bạn sẽ quay lại voucher này.",
    )
    expect(document.body.textContent).toContain("Voucher giảm 50K")
    expect(findButtonByText("Đăng nhập")).toBeTruthy()
    expect(findButtonByText("Đăng ký")).toBeTruthy()
    expect(findButtonByText("Để sau")).toBeTruthy()
  })

  it("invokes onLogin, onRegister, and onClose from their buttons", () => {
    const onLogin = vi.fn()
    const onRegister = vi.fn()
    const onClose = vi.fn()
    renderModal({ onLogin, onRegister, onClose })

    act(() => {
      findButtonByText("Đăng nhập").click()
    })
    expect(onLogin).toHaveBeenCalledTimes(1)
    expect(onRegister).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()

    act(() => {
      findButtonByText("Đăng ký").click()
    })
    expect(onRegister).toHaveBeenCalledTimes(1)

    act(() => {
      findButtonByText("Để sau").click()
    })
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
