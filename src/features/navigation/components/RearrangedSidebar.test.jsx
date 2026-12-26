// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const authState = vi.hoisted(() => ({
  isAuthenticated: true,
  user: { accountId: 42, fullName: "Nguyễn An", accountType: "Teacher" },
}))

const roleState = vi.hoisted(() => ({
  isTeacher: false,
  isStudent: true,
  activeRole: "Student",
}))

const badgeState = vi.hoisted(() => ({
  vocabCount: 3,
  recordingsCount: 0,
  pointsBalance: 1240,
  hasActiveRoom: true,
  hasUpcomingCalendar: true,
  isPro: true,
  isOnline: true,
}))

const sidebarState = vi.hoisted(() => ({
  isDesktopExpanded: true,
  setIsDesktopExpanded: vi.fn(),
  lastSublinks: {},
  setLastSublink: vi.fn(),
}))

const NAV_T = vi.hoisted(() => ({
  workspace: "Nhà của bạn",
  groups: {
    spaceAndMeetings: "KHÔNG GIAN & HỌP NHÓM",
    learningAndProgress: "HỌC TẬP & TIẾN TRÌNH",
    personalAndUtilities: "CÁ NHÂN & TIỆN ÍCH",
    onlineClassroom: "LỚP HỌC TRỰC TUYẾN",
  },
  myRooms: "Phòng của tôi",
  recordings: "Bản ghi hình",
  workspaceReels: "Reels cá nhân",
  myLearning: "Góc học tập",
  vocabularyNotebook: "Sổ từ vựng",
  vocabularyGalaxy: "Ngân hà từ vựng",
  myCalendar: "Lịch của tôi",
  myEvents: "Sự kiện của tôi",
  dashboard: "Bảng điều khiển",
  pointsAndOffers: "Điểm thưởng & Ưu đãi",
  myCourses: "Khóa học của tôi",
  teachingTasks: "Công việc giảng dạy",
  selfStudy: "Góc tự học",
  classSchedule: "Lịch học",
  manageMaterials: "Quản lý tài liệu",
  vouchers: "Quản lý voucher",
  analytics: "Thống kê",
  teachingRooms: "Phòng học của tôi",
  sessionRecordings: "Bản ghi buổi học",
  teacherReels: "Reels của tôi",
  pointsUnit: "xu",
}))

vi.mock("framer-motion", () => ({
  motion: new Proxy(
    {},
    {
      get: () =>
        ({ children }) => <div>{children}</div>,
    },
  ),
  AnimatePresence: ({ children }) => <>{children}</>,
  LayoutGroup: ({ children }) => <>{children}</>,
  useReducedMotion: () => true,
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => authState,
}))

vi.mock("@/features/courses/components/RoleSwitcher", () => ({
  useRoleOverride: () => roleState,
}))

vi.mock("@/shared/context/SidebarContext", () => ({
  useSidebar: () => sidebarState,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { nav: NAV_T } }),
}))

vi.mock("../hooks/useSidebarBadges", () => ({
  useSidebarBadges: () => badgeState,
}))

vi.mock("./SidebarAccountCard", () => ({
  default: () => <div data-testid="account-card-marker" />,
}))

import DesktopSidebar from "./DesktopNav/DesktopSidebar"
import MobileNavItems from "./MobileNav/MobileNavItems"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

let container
let root

const render = (element, path = "/workspace/dashboard") => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(<MemoryRouter initialEntries={[path]}>{element}</MemoryRouter>)
  })
}

const asStudent = () => {
  roleState.isTeacher = false
  roleState.isStudent = true
  roleState.activeRole = "Student"
  authState.isAuthenticated = true
  authState.user = { accountId: 42, fullName: "Học viên", accountType: "Student" }
}

const asTeacher = () => {
  roleState.isTeacher = true
  roleState.isStudent = false
  roleState.activeRole = "Teacher"
  authState.isAuthenticated = true
  authState.user = { accountId: 42, fullName: "Giáo viên", accountType: "Teacher" }
}

const groupKeys = (testId) =>
  [...document.querySelectorAll(`[data-testid="${testId}"]`)].map((node) =>
    node.getAttribute("data-group-key"),
  )

const findLink = (text) =>
  [...document.querySelectorAll("a")].find((link) =>
    link.textContent.includes(text),
  )

beforeEach(() => {
  asStudent()
})

afterEach(() => {
  act(() => root?.unmount())
  document.body.innerHTML = ""
})

describe("BA-TASK-04 desktop workspace groups", () => {
  it("renders the Student 3-group order with the account card on top", () => {
    render(<DesktopSidebar />, "/workspace/dashboard")

    expect(groupKeys("sidebar-group-header")).toEqual([
      "spaceAndMeetings",
      "learningAndProgress",
      "personalAndUtilities",
    ])
    const card = document.querySelector('[data-testid="account-card-marker"]')
    expect(card).not.toBeNull()
    const firstHeader = document.querySelector(
      '[data-testid="sidebar-group-header"]',
    )
    expect(
      card.compareDocumentPosition(firstHeader) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it("renders the Teacher 2-group order keeping voucher and dashboard entries", () => {
    asTeacher()

    render(<DesktopSidebar />, "/workspace/dashboard")

    expect(groupKeys("sidebar-group-header")).toEqual([
      "onlineClassroom",
      "teacherPersonalAndUtilities",
    ])
    for (const label of [
      "Bảng điều khiển",
      "Công việc giảng dạy",
      "Quản lý voucher",
      "Thống kê",
      "Góc tự học",
      "Sự kiện của tôi",
    ]) {
      expect(findLink(label), label).toBeTruthy()
    }
    expect(
      findLink("Sự kiện của tôi").querySelector('[data-testid="nav-indicator"]'),
    ).not.toBeNull()
    expect(findLink("Lịch học")).toBeUndefined()
    expect(findLink("Ngân hà từ vựng")).toBeUndefined()
  })

  it("shows count pills, formatted points and indicator dots", () => {
    render(<DesktopSidebar />, "/workspace/dashboard")

    const vocabulary = findLink("Ngân hà từ vựng")
    expect(vocabulary).toBeTruthy()
    expect(
      vocabulary.querySelector('[data-testid="nav-item-badge"]'),
    ).toBeNull()

    const recordings = findLink("Bản ghi hình")
    expect(
      recordings.querySelector('[data-testid="nav-item-badge"]').textContent,
    ).toBe("0")

    expect(findLink("Điểm thưởng & Ưu đãi")).toBeUndefined()

    expect(
      findLink("Phòng của tôi").querySelector('[data-testid="nav-indicator"]'),
    ).not.toBeNull()
    expect(
      findLink("Sự kiện của tôi").querySelector('[data-testid="nav-indicator"]'),
    ).not.toBeNull()
    expect(findLink("Lịch của tôi")).toBeUndefined()
  })

  it("marks the active route and nested routes", () => {
    render(<DesktopSidebar />, "/workspace/rooms")
    expect(findLink("Phòng của tôi").getAttribute("aria-current")).toBe("page")

    act(() => root.unmount())
    document.body.innerHTML = ""

    asTeacher()
    render(<DesktopSidebar />, "/workspace/courses/99")
    expect(findLink("Khóa học của tôi").getAttribute("aria-current")).toBe(
      "page",
    )
  })
})

describe("BA-TASK-04 mobile workspace drilldown", () => {
  it("renders the Student 3-group order with the account card", () => {
    render(
      <MobileNavItems isMobileOpen setIsMobileOpen={vi.fn()} />,
      "/workspace/dashboard",
    )

    expect(groupKeys("mobile-nav-group-header")).toEqual([
      "spaceAndMeetings",
      "learningAndProgress",
      "personalAndUtilities",
    ])
    expect(
      document.querySelector('[data-testid="account-card-marker"]'),
    ).not.toBeNull()
    expect(findLink("Bản ghi hình")).toBeTruthy()
    expect(findLink("Sự kiện của tôi")).toBeTruthy()
  })

  it("renders the Teacher 2-group order", () => {
    asTeacher()

    render(
      <MobileNavItems isMobileOpen setIsMobileOpen={vi.fn()} />,
      "/workspace/dashboard",
    )

    expect(groupKeys("mobile-nav-group-header")).toEqual([
      "onlineClassroom",
      "teacherPersonalAndUtilities",
    ])
    expect(findLink("Quản lý voucher")).toBeTruthy()
    expect(findLink("Bản ghi buổi học")).toBeTruthy()
  })

  it("renders no private badges or dots for guests", () => {
    authState.isAuthenticated = false
    authState.user = null
    roleState.isTeacher = false
    roleState.isStudent = false
    roleState.activeRole = null

    render(
      <MobileNavItems isMobileOpen setIsMobileOpen={vi.fn()} />,
      "/workspace/rooms",
    )

    expect(document.querySelector('[data-testid="nav-item-badge"]')).toBeNull()
    expect(document.querySelector('[data-testid="nav-indicator"]')).toBeNull()
    expect(findLink("Bản ghi hình")).toBeTruthy()
  })
})
