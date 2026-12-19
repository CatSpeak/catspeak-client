// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const authState = vi.hoisted(() => ({
  value: { user: null, isAuthenticated: true, token: "token", refreshToken: "r" },
}))
const accountQueryState = vi.hoisted(() => ({ value: {} }))
const profileQueryState = vi.hoisted(() => ({ value: {} }))

vi.mock("@/features/auth", () => ({
  useAuth: () => authState.value,
}))

vi.mock("@/store/api/authApi", () => ({
  useGetProfileQuery: () => accountQueryState.value,
  useSwitchAccountTypeMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/store/api/userApi", () => ({
  useGetUserProfileQuery: () => profileQueryState.value,
}))

vi.mock("react-hot-toast", () => ({
  default: { success: vi.fn(), error: vi.fn() },
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { header: {} } }),
}))

import { useRoleOverride } from "@/features/courses/components/RoleSwitcher"

const Probe = () => {
  const role = useRoleOverride()
  return (
    <div
      data-testid="probe"
      data-has-teacher={String(role.hasTeacherAccount)}
      data-role-loading={String(role.isRoleLoading)}
    />
  )
}

const render = () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(<Probe />)
  })
  return container.querySelector('[data-testid="probe"]')
}

const baseQuery = (overrides = {}) => ({
  data: null,
  isLoading: false,
  isFetching: false,
  isUninitialized: false,
  error: null,
  refetch: vi.fn(),
  ...overrides,
})

describe("BA-BUG-08 useRoleOverride teacher-account resolution", () => {
  beforeEach(() => {
    authState.value = {
      user: null,
      isAuthenticated: true,
      token: "token",
      refreshToken: "r",
    }
    accountQueryState.value = baseQuery()
    profileQueryState.value = baseQuery()
  })

  afterEach(() => {
    document.body.innerHTML = ""
  })

  it("recognizes a teacher account from the hydrated account type", () => {
    accountQueryState.value = baseQuery({
      data: { accountType: "Teacher" },
    })
    profileQueryState.value = baseQuery({ isLoading: true, isFetching: true })

    const probe = render()

    expect(probe.getAttribute("data-has-teacher")).toBe("true")
    expect(probe.getAttribute("data-role-loading")).toBe("false")
  })

  it("flags role loading while the profile is unresolved and no teacher account exists", () => {
    profileQueryState.value = baseQuery({
      data: { isTeacher: false },
      isLoading: true,
      isFetching: true,
    })

    const probe = render()

    expect(probe.getAttribute("data-has-teacher")).toBe("false")
    expect(probe.getAttribute("data-role-loading")).toBe("true")
  })

  it("stops role loading as soon as the profile confirms a teacher account", () => {
    profileQueryState.value = baseQuery({
      data: { isTeacher: true },
      isLoading: true,
      isFetching: true,
    })

    const probe = render()

    expect(probe.getAttribute("data-has-teacher")).toBe("true")
    expect(probe.getAttribute("data-role-loading")).toBe("false")
  })

  it("reads hasTeacherAccount from the auth user", () => {
    authState.value = {
      ...authState.value,
      user: { hasTeacherAccount: true, accountType: "Student" },
    }

    const probe = render()

    expect(probe.getAttribute("data-has-teacher")).toBe("true")
  })
})
