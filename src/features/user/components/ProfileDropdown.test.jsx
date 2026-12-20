// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mediaState = vi.hoisted(() => ({ isMobile: false }))
const mediaQuery = vi.hoisted(() => vi.fn())
const setIsDesktopExpanded = vi.hoisted(() => vi.fn())
const roleState = vi.hoisted(() => ({
  isTeacherProfile: true,
  isTeacher: false,
  isStudent: true,
  hasTeacherAccount: undefined,
  isRoleLoading: false,
}))
const themeState = vi.hoisted(() => ({ theme: "light" }))
const navMocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  location: { pathname: "/setting/instructor", search: "", hash: "" },
  switchRole: vi.fn(async () => true),
}))

vi.mock("@/shared/hooks/useMediaQuery", () => ({
  useMediaQuery: (query) => {
    mediaQuery(query)
    return mediaState.isMobile
  },
}))

vi.mock("@/shared/hooks/useScrollLock", () => ({
  default: vi.fn(),
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => navMocks.navigate,
  useLocation: () => navMocks.location,
}))

vi.mock("react-redux", () => ({
  useSelector: () => ({ isInCall: false }),
}))

const t = {
  nav: {
    settings: "Cài đặt",
    systemConfig: "Thiết lập hệ thống",
    accountInfo: "Thông tin tài khoản",
    instructor: "Hồ sơ giáo viên",
    billing: "Lịch sử thanh toán",
    themeTitle: "Giao diện",
    themeLight: "Sáng",
    themeDark: "Tối",
    themeSystem: "Hệ thống",
    becomeInstructor: "Đăng ký giảng viên",
    roleLoading: "Đang tải vai trò...",
  },
  header: {
    profile: "Hồ sơ",
    logout: "Đăng xuất",
    language: "Ngôn ngữ",
    switchRole: "Vai trò",
    studentRole: "Học viên",
    teacherRole: "Giảng viên",
    tourGuide: "Hướng dẫn",
  },
  common: { close: "Đóng", back: "Quay lại" },
  profile: { personalInfo: { nickname: "Biệt danh" } },
}

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t,
    language: "vi",
    setLanguage: vi.fn(),
  }),
}))

vi.mock("@/shared/context/ThemeContext", () => ({
  useTheme: () => ({ theme: themeState.theme, setTheme: vi.fn() }),
}))

vi.mock("@/shared/context/SidebarContext", () => ({
  useSidebar: () => ({ setIsDesktopExpanded }),
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ user: { username: "tester" }, isAuthenticated: true }),
  useGetProfileQuery: () => ({ data: null, isLoading: false }),
  useLogoutMutation: () => [vi.fn()],
}))

vi.mock("@/store/api/userApi", () => ({
  useGetUserProfileQuery: () => ({ data: null }),
}))

vi.mock("@/features/courses/components/RoleSwitcher", () => ({
  useRoleOverride: () => ({
    ...roleState,
    switchRole: navMocks.switchRole,
    isSwitching: false,
  }),
}))

vi.mock("@/features/tour-guide", () => ({
  useTourGuide: () => ({ resetTour: vi.fn() }),
}))

import ProfileDropdown from "./ProfileDropdown"

const render = () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(<ProfileDropdown />)
  })
  return container
}

const clickAvatar = (container) => {
  act(() => {
    container
      .querySelector("button")
      .dispatchEvent(new MouseEvent("click", { bubbles: true }))
  })
}

describe("ISS-33: ProfileDropdown md breakpoint (768px)", () => {
  beforeEach(() => {
    mediaState.isMobile = false
    mediaQuery.mockClear()
    setIsDesktopExpanded.mockClear()
  })

  afterEach(() => {
    document.body.innerHTML = ""
  })

  it("uses the (max-width: 767px) media query", () => {
    render()

    expect(mediaQuery).toHaveBeenCalledWith("(max-width: 767px)")
  })

  it("opens the full-screen mobile sheet at 426-767px", () => {
    mediaState.isMobile = true
    const container = render()

    clickAvatar(container)

    expect(document.body.innerHTML).toContain("flex md:hidden")
    expect(document.body.innerHTML).not.toContain("w-[300px]")
    expect(document.body.textContent).toContain("Cài đặt")
  })

  it("opens the 300px desktop popover at 768px+ without a mobile header", () => {
    mediaState.isMobile = false
    const container = render()

    clickAvatar(container)

    expect(document.body.innerHTML).toContain("w-[300px]")
    expect(document.body.innerHTML).not.toContain("flex md:hidden")
  })

  it("keeps the back header available in desktop submenus", () => {
    mediaState.isMobile = false
    const container = render()
    clickAvatar(container)

    const themeTrigger = [...document.querySelectorAll("button")].find(
      (button) => button.getAttribute("title") === "Giao diện",
    )
    act(() => {
      themeTrigger.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const hasBackHeader = [...document.querySelectorAll("div")].some((div) =>
      typeof div.className === "string"
        ? div.className.includes("hidden md:block")
        : false,
    )
    expect(hasBackHeader).toBe(true)
    expect(document.body.textContent).toContain("Giao diện")
  })

  it("closes from an outside click without collapsing the sidebar", () => {
    mediaState.isMobile = false
    const container = render()
    clickAvatar(container)
    expect(container.querySelector("button").getAttribute("aria-expanded")).toBe(
      "true",
    )

    act(() => {
      document.body.dispatchEvent(
        new MouseEvent("mousedown", { bubbles: true }),
      )
    })

    expect(container.querySelector("button").getAttribute("aria-expanded")).toBe(
      "false",
    )
    expect(setIsDesktopExpanded).not.toHaveBeenCalled()
  })

  it("swallows the dismissing click on the sidebar dock so it cannot toggle the sidebar", () => {
    roleState.isTeacherProfile = true
    roleState.isTeacher = false
    roleState.isStudent = true
    mediaState.isMobile = false
    const dock = document.createElement("aside")
    dock.setAttribute("data-tour", "main-sidebar")
    const dockRail = document.createElement("div")
    const dockLink = document.createElement("a")
    dockLink.href = "#rooms"
    const dockClick = vi.fn(() => setIsDesktopExpanded((expanded) => !expanded))
    dockLink.addEventListener("click", dockClick)
    dockRail.appendChild(dockLink)
    dock.appendChild(dockRail)
    document.body.appendChild(dock)

    const container = render()
    clickAvatar(container)
    expect(container.querySelector("button").getAttribute("aria-expanded")).toBe(
      "true",
    )

    act(() => {
      dockLink.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }))
      const clickEvent = new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
      })
      dockLink.dispatchEvent(clickEvent)
      expect(clickEvent.defaultPrevented).toBe(false)
    })

    expect(container.querySelector("button").getAttribute("aria-expanded")).toBe(
      "false",
    )
    expect(dockClick).not.toHaveBeenCalled()
    expect(setIsDesktopExpanded).not.toHaveBeenCalled()
  })
})

describe("[BA-BUG-12] instructor registration entry", () => {
  beforeEach(() => {
    mediaState.isMobile = false
    roleState.isTeacherProfile = false
    roleState.isTeacher = false
    roleState.isStudent = true
  })

  afterEach(() => {
    roleState.isTeacherProfile = true
    roleState.isTeacher = false
    roleState.isStudent = true
    roleState.hasTeacherAccount = undefined
    roleState.isRoleLoading = false
    themeState.theme = "light"
    document.body.innerHTML = ""
  })

  it("shows the root shortcut and Settings -> Teacher Profile for students", () => {
    const container = render()
    clickAvatar(container)

    expect(document.body.textContent).toContain("Đăng ký giảng viên")

    const settingsTrigger = [...document.querySelectorAll("button")].find(
      (button) => button.getAttribute("title") === "Cài đặt",
    )
    act(() => {
      settingsTrigger.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(document.body.textContent).toContain("Hồ sơ giáo viên")
    expect(document.body.textContent).toContain("Thông tin tài khoản")
  })

  it("keeps both Account Info and Teacher Profile for teachers", () => {
    roleState.isTeacherProfile = true
    roleState.isTeacher = true
    roleState.isStudent = false
    const container = render()
    clickAvatar(container)

    expect(document.body.textContent).not.toContain("Đăng ký giảng viên")

    const settingsTrigger = [...document.querySelectorAll("button")].find(
      (button) => button.getAttribute("title") === "Cài đặt",
    )
    act(() => {
      settingsTrigger.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(document.body.textContent).toContain("Hồ sơ giáo viên")
    expect(document.body.textContent).toContain("Thông tin tài khoản")
  })
})

describe("[BA-BUG-08] role loading guard and teacher account display", () => {
  beforeEach(() => {
    mediaState.isMobile = false
    roleState.isTeacherProfile = false
    roleState.isTeacher = false
    roleState.isStudent = true
    roleState.hasTeacherAccount = false
    roleState.isRoleLoading = false
    themeState.theme = "light"
  })

  afterEach(() => {
    document.body.innerHTML = ""
  })

  it("shows a loading row instead of the instructor CTA while the role resolves", () => {
    roleState.isRoleLoading = true
    const container = render()
    clickAvatar(container)

    expect(document.body.textContent).toContain("Đang tải vai trò...")
    expect(document.body.textContent).not.toContain("Đăng ký giảng viên")
  })

  it("shows the role entry with the active role when hasTeacherAccount is true", () => {
    roleState.hasTeacherAccount = true
    roleState.isTeacher = true
    roleState.isStudent = false
    const container = render()
    clickAvatar(container)

    expect(document.body.textContent).toContain("Vai trò")
    expect(document.body.textContent).toContain("Giảng viên")
    expect(document.body.textContent).not.toContain("Đăng ký giảng viên")
  })

  it("[TASK-194] uses the SunMoon icon for the system theme root item", () => {
    themeState.theme = "system"
    const container = render()
    clickAvatar(container)

    expect(document.body.innerHTML).toContain("lucide-sun-moon")
  })

  it("keeps the current page when switching roles instead of navigating to landing", async () => {
    navMocks.navigate.mockClear()
    navMocks.switchRole.mockClear()
    navMocks.location = { pathname: "/setting/instructor", search: "", hash: "" }
    roleState.hasTeacherAccount = true
    roleState.isTeacherProfile = true
    roleState.isTeacher = false
    roleState.isStudent = true

    const container = render()
    clickAvatar(container)

    const roleTrigger = [...document.querySelectorAll("button")].find(
      (button) => button.getAttribute("title") === "Vai trò",
    )
    act(() => {
      roleTrigger.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const teacherOption = [...document.querySelectorAll("button")].find(
      (button) => button.textContent?.includes("Giảng viên"),
    )
    expect(teacherOption).toBeTruthy()

    await act(async () => {
      teacherOption.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(navMocks.switchRole).toHaveBeenCalledWith("Teacher")
    expect(navMocks.navigate).not.toHaveBeenCalledWith("/", expect.anything())
    expect(navMocks.navigate).not.toHaveBeenCalled()
  })
})
