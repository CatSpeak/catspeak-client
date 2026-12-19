// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { translations } from "@/shared/i18n"
import AuthModalContext from "@/shared/context/AuthModalContext"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: translations.vi }),
}))

import WorkspaceGuestPrompt from "./WorkspaceGuestPrompt"

describe("[BUG-10] WorkspaceGuestPrompt", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    document.body.innerHTML = ""
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const renderPrompt = (feature, openAuthModal) => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/learning?tab=active"]}>
          <AuthModalContext.Provider
            value={{ openAuthModal, closeAuthModal: vi.fn(), redirectAfterLogin: null }}
          >
            <WorkspaceGuestPrompt feature={feature} />
          </AuthModalContext.Provider>
        </MemoryRouter>,
      )
    })
  }

  it("renders the feature-specific copy in the active locale", () => {
    renderPrompt("learning", vi.fn())

    expect(container.textContent).toContain(
      translations.vi.workspaceGuest.learning.title,
    )
    expect(container.textContent).toContain(
      translations.vi.workspaceGuest.learning.description,
    )
  })

  it("opens login and register with the current workspace path", () => {
    const openAuthModal = vi.fn()
    renderPrompt("learning", openAuthModal)

    const loginButton = [...container.querySelectorAll("button")].find(
      (button) => button.textContent.includes(translations.vi.workspaceGuest.login),
    )
    const registerButton = [...container.querySelectorAll("button")].find(
      (button) => button.textContent.includes(translations.vi.workspaceGuest.register),
    )

    act(() => {
      loginButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    act(() => {
      registerButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(openAuthModal).toHaveBeenNthCalledWith(
      1,
      "login",
      "/workspace/learning?tab=active",
    )
    expect(openAuthModal).toHaveBeenNthCalledWith(
      2,
      "register",
      "/workspace/learning?tab=active",
    )
  })
})
