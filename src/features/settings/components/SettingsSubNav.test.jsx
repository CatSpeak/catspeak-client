// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import SettingsSubNav from "./SettingsSubNav"
import DesktopNavItem from "@/features/navigation/components/DesktopNav/DesktopNavItem"

const mockAuthState = vi.hoisted(() => ({ isAuthenticated: true }))

vi.mock("@/features/auth", () => ({
  useAuth: () => mockAuthState,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      nav: {
        settings: "Settings",
        accountInfo: "Account",
        instructor: "Instructor",
        systemConfig: "System",
      },
    },
  }),
}))

let container
let root

const mount = async (element) => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => {
    root.render(element)
  })
  return container
}

const mountSubNav = (pathname) =>
  mount(
    <MemoryRouter initialEntries={[pathname]}>
      <SettingsSubNav />
    </MemoryRouter>,
  )

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  mockAuthState.isAuthenticated = true
})

afterEach(async () => {
  await act(async () => {
    root?.unmount()
  })
  container?.remove()
  document.body.innerHTML = ""
  root = null
  container = null
})

describe("SettingsSubNav", () => {
  it("renders all three links for an authenticated user and marks the active route", async () => {
    const mounted = await mountSubNav("/setting/account")

    const nav = mounted.querySelector("nav")
    expect(nav).toBeTruthy()
    expect(nav.getAttribute("aria-label")).toBe("Settings")

    const links = Array.from(mounted.querySelectorAll("a"))
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/setting/account",
      "/setting/instructor",
      "/setting/system",
    ])

    const active = mounted.querySelector('a[href="/setting/account"]')
    expect(active.getAttribute("aria-current")).toBe("page")
    expect(active.className).toContain("bg-[#990011]/10")
    expect(active.className).toContain("text-[#990011]")

    const inactive = mounted.querySelector('a[href="/setting/instructor"]')
    expect(inactive.getAttribute("aria-current")).toBeNull()
    expect(inactive.className).not.toContain("bg-[#990011]/10")
  })

  it("aligns width with max-w-4xl on /setting/account and max-w-5xl on /setting/instructor", async () => {
    const accountMounted = await mountSubNav("/setting/account")
    const accountNav = accountMounted.querySelector("nav")
    expect(accountNav.className).toContain("max-w-4xl")
    expect(accountNav.className).not.toContain("max-w-5xl")

    await act(async () => {
      root?.unmount()
    })
    container?.remove()
    root = null
    container = null

    const instructorMounted = await mountSubNav("/setting/instructor")
    const instructorNav = instructorMounted.querySelector("nav")
    expect(instructorNav.className).toContain("max-w-5xl")
    expect(instructorNav.className).not.toContain("max-w-4xl")
  })

  it("shows only the public system settings link for guests", async () => {
    mockAuthState.isAuthenticated = false

    const mounted = await mountSubNav("/setting/system")

    const hrefs = Array.from(mounted.querySelectorAll("a")).map((link) =>
      link.getAttribute("href"),
    )
    expect(hrefs).toEqual(["/setting/system"])
    expect(mounted.innerHTML).not.toContain("/setting/account")
    expect(mounted.innerHTML).not.toContain("/setting/instructor")

    const active = mounted.querySelector('a[href="/setting/system"]')
    expect(active.getAttribute("aria-current")).toBe("page")
  })
})

describe("DesktopNavItem", () => {
  it("renders an anchor with matching aria-label and title", async () => {
    const mounted = await mount(
      <MemoryRouter>
        <DesktopNavItem to="/courses" label="Courses" />
      </MemoryRouter>,
    )

    const link = mounted.querySelector("a")
    expect(link).toBeTruthy()
    expect(link.getAttribute("href")).toBe("/courses")
    expect(link.getAttribute("aria-label")).toBe("Courses")
    expect(link.getAttribute("title")).toBe("Courses")
  })
})
