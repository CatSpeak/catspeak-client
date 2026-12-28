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
  it("renders unified Settings heading and three underline links for an authenticated user", async () => {
    const mounted = await mountSubNav("/setting/account")

    const header = mounted.querySelector("header")
    expect(header).toBeTruthy()
    const h1 = header.querySelector("h1")
    expect(h1).toBeTruthy()
    expect(h1.textContent.trim()).toBe("Settings")

    const nav = header.querySelector("nav")
    expect(nav).toBeTruthy()
    expect(nav.getAttribute("aria-label")).toBe("Settings")
    expect(nav.className).toContain("border-b")

    const links = Array.from(nav.querySelectorAll("a"))
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/setting/account",
      "/setting/instructor",
      "/setting/system",
    ])

    const active = nav.querySelector('a[href="/setting/account"]')
    expect(active.getAttribute("aria-current")).toBe("page")
    expect(active.className).toContain("border-[#990011]")
    expect(active.className).toContain("text-[#990011]")

    const inactive = nav.querySelector('a[href="/setting/instructor"]')
    expect(inactive.getAttribute("aria-current")).toBeNull()
    expect(inactive.className).not.toContain("border-[#990011]")
    expect(inactive.className).toContain("border-transparent")
  })

  it("keeps header width consistent (max-w-5xl) across all three settings tabs", async () => {
    for (const pathname of [
      "/setting/account",
      "/setting/instructor",
      "/setting/system",
    ]) {
      const mounted = await mountSubNav(pathname)
      const header = mounted.querySelector("header")
      expect(header.className, pathname).toContain("max-w-5xl")
      expect(header.className, pathname).not.toContain("max-w-4xl")

      await act(async () => {
        root?.unmount()
      })
      container?.remove()
      root = null
      container = null
    }
  })

  it("renders an anchored System heading without redundant tabs for guests", async () => {
    mockAuthState.isAuthenticated = false

    const mounted = await mountSubNav("/setting/system")

    const header = mounted.querySelector("header")
    expect(header).toBeTruthy()
    expect(header.className).toContain("border-b")
    expect(header.querySelector("h1")?.textContent.trim()).toBe("System")
    expect(mounted.querySelector("nav")).toBeNull()
    expect(mounted.querySelectorAll("a").length).toBe(0)
    expect(mounted.innerHTML).not.toContain("/setting/account")
    expect(mounted.innerHTML).not.toContain("/setting/instructor")
    expect(mounted.innerHTML).not.toContain("/setting/system")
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
