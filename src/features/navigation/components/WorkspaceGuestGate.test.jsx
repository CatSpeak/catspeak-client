// @vitest-environment happy-dom
import React from "react"
import { MemoryRouter } from "react-router-dom"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import { translations } from "@/shared/i18n"

const authState = vi.hoisted(() => ({
  isAuthenticated: false,
  status: "idle",
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => authState,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: translations.vi }),
}))

import WorkspaceGuestGate from "./WorkspaceGuestGate"

const PrivateProbe = () => {
  throw new Error("private children must not mount for guests")
}

describe("[BUG-10] WorkspaceGuestGate", () => {
  afterEach(() => {
    authState.isAuthenticated = false
    authState.status = "idle"
  })

  it("renders the guest prompt without mounting private children", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/workspace/profile"]}>
        <WorkspaceGuestGate feature="profile">
          <PrivateProbe />
        </WorkspaceGuestGate>
      </MemoryRouter>,
    )

    expect(html).toContain(translations.vi.workspaceGuest.profile.title)
    expect(html).toContain(translations.vi.workspaceGuest.login)
  })

  it("renders private children once the user is authenticated", () => {
    authState.isAuthenticated = true
    authState.status = "succeeded"

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WorkspaceGuestGate feature="profile">
          <div>private workspace</div>
        </WorkspaceGuestGate>
      </MemoryRouter>,
    )

    expect(html).toContain("private workspace")
    expect(html).not.toContain(translations.vi.workspaceGuest.profile.title)
  })

  it("shows a loading state while auth is resolving", () => {
    authState.isAuthenticated = false
    authState.status = "loading"

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WorkspaceGuestGate feature="profile">
          <PrivateProbe />
        </WorkspaceGuestGate>
      </MemoryRouter>,
    )

    expect(html).not.toContain(translations.vi.workspaceGuest.profile.title)
  })
})
