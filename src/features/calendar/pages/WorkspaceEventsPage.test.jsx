// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter, useLocation } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const day = 24 * 60 * 60 * 1000
const now = Date.now()

const state = vi.hoisted(() => ({
  isTeacher: false,
  owned: [],
  drafts: [],
  teacherRegistered: [],
  studentRegistered: [],
  saved: [],
  isLoading: false,
  error: null,
  savedError: null,
  refetchOwned: vi.fn(),
  refetchSaved: vi.fn(),
  cancelRegistration: vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
  cancelOccurrence: vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
  deleteEvent: vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
  saveBookmark: vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
  deleteBookmark: vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
  navigate: vi.fn(),
  detailProps: null,
  registrationsProps: null,
  fetchTarget: null,
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => state.navigate,
}))
vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { calendar: {}, courses: {} }, language: "vi" }),
}))
vi.mock("@/shared/context/AuthModalContext", () => ({
  useAuthModal: () => ({ openAuthModal: vi.fn() }),
}))
vi.mock("@/features/courses/components/RoleSwitcher", () => ({
  useRoleOverride: () => ({ isTeacher: state.isTeacher }),
}))
vi.mock("@/features/auth", () => ({
  useAuth: () => ({ user: { accountId: 7, id: 7 }, isAuthenticated: true }),
}))
vi.mock("@/features/auth/hooks/useAuth", () => ({
  useAuth: () => ({ user: { accountId: 7, id: 7 }, isAuthenticated: true }),
}))
vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    userTimeZone: "Asia/Ho_Chi_Minh",
    locale: "vi-VN",
    formatDateTime: (v) => (v ? `DT:${String(v)}` : ""),
    formatDateMonth: () => "Thg 6",
    formatTime: () => "10:00",
  }),
}))
vi.mock("react-hot-toast", () => ({
  toast: { success: vi.fn(), error: vi.fn(), loading: vi.fn() },
}))
vi.mock("@/store/api/eventsApi", () => ({
  useGetMyEventsQuery: () => ({
    data: state.error ? null : { occurrences: state.owned }, isLoading: state.isLoading, error: state.error, refetch: state.refetchOwned,
  }),
  useGetEventDraftsQuery: () => ({
    data: state.error ? null : state.drafts, isLoading: state.isLoading, error: state.error, refetch: vi.fn(),
  }),
  useGetRegisteredEventsQuery: () => ({
    data: state.error ? null : { occurrences: state.teacherRegistered }, isLoading: state.isLoading, error: state.error, refetch: vi.fn(),
  }),
  useGetStudentRegisteredEventsQuery: () => ({
    data: state.error ? null : { occurrences: state.studentRegistered }, isLoading: state.isLoading, error: state.error, refetch: state.refetchOwned,
  }),
  useGetMySavedEventsQuery: () => ({
    data: state.error || state.savedError ? null : { events: state.saved, totalCount: state.saved.length },
    isLoading: state.isLoading,
    error: state.savedError ?? state.error,
    refetch: state.refetchSaved,
  }),
  useDeleteEventMutation: () => [state.deleteEvent, { isLoading: false }],
  useCancelEventOccurrenceMutation: () => [state.cancelOccurrence, { isLoading: false }],
  useCancelRegistrationMutation: () => [state.cancelRegistration, { isLoading: false }],
  useSaveEventBookmarkMutation: () => [state.saveBookmark, { isLoading: false }],
  useDeleteEventBookmarkMutation: () => [state.deleteBookmark, { isLoading: false }],
  useCreateSharedLinkMutation: () => [vi.fn(), { isLoading: false }],
}))
vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, title, children, footer }) =>
    open ? <div role="dialog">{title ? <h2>{title}</h2> : null}<div>{children}</div>{footer || null}</div> : null,
}))
vi.mock("@/features/calendar/components/EventDetailModal/index", () => ({
  default: (props) => {
    state.detailProps = props
    return <div data-testid="event-detail-modal">{props.event?.eventId}</div>
  },
}))
vi.mock("@/features/calendar/components/workspace-events/EventFetcher", () => ({
  default: ({ eventId, onReady }) => {
    state.fetchTarget = eventId
    return <button type="button" data-testid="complete-fetch" onClick={() => onReady({ id: eventId, title: "Fetched Event" })}>ok</button>
  },
}))
vi.mock("@/features/calendar/components/workspace-events/RegistrationsModal", () => ({
  default: (props) => {
    state.registrationsProps = props
    return props.occurrenceId ? <div data-testid="registrations-modal">{props.eventTitle}</div> : null
  },
}))
vi.mock("@/features/calendar/components/workspace-events/ShareEventModal", () => ({
  default: ({ open, item }) => (open ? <div data-testid="share-modal">{item?.title}</div> : null),
}))

import WorkspaceEventsPage from "./WorkspaceEventsPage"

const LocationProbe = () => <div data-testid="location-search">{useLocation().search}</div>
let container
let root

const renderPage = (path = "/workspace/events") => {
  act(() => {
    root.render(
      <MemoryRouter initialEntries={[path]}>
        <WorkspaceEventsPage />
        <LocationProbe />
      </MemoryRouter>,
    )
  })
}
const getDesktopRows = () => [...container.querySelectorAll("table tbody tr")]
const clickButton = (predicate, rootNode = container) => {
  const btn = [...rootNode.querySelectorAll("button")].find(predicate)
  expect(btn, "matching button").toBeTruthy()
  act(() => btn.click())
  return btn
}
const setInputValue = (el, val) => {
  act(() => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(el, val)
    el.dispatchEvent(new Event("input", { bubbles: true }))
  })
}
const clickMenuItem = async (title, label) => {
  const trigger = container.querySelector(`button[aria-label="Thao tác cho ${title}"]`)
  expect(trigger).toBeTruthy()
  act(() => trigger.click())
  const item = [...document.body.querySelectorAll('[role="menu"] [role="menuitem"]')].find((el) => el.textContent.includes(label))
  expect(item, `menuitem ${label}`).toBeTruthy()
  await act(async () => {
    item.click()
    await Promise.resolve()
  })
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  state.isTeacher = false
  state.owned = []
  state.drafts = []
  state.teacherRegistered = []
  state.studentRegistered = []
  state.saved = []
  state.isLoading = false
  state.error = null
  state.savedError = null
  state.detailProps = null
  state.registrationsProps = null
  state.fetchTarget = null
  vi.clearAllMocks()
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  document.body.innerHTML = ""
})

describe("WorkspaceEventsPage — Unified List View", () => {
  it("renders unified table without old tabs/KPIs, shows VND/free, progress bar, null max, and bottom legend", () => {
    state.isTeacher = true
    state.owned = [{
      id: 101, eventId: 10, title: "Owned Paid Event", startTime: new Date(now + day).toISOString(),
      endTime: new Date(now + day + 3600000).toISOString(), ticketPrice: 150000, registeredCount: 8, maxParticipants: 20, location: "Hanoi",
    }]
    state.saved = [{
      eventId: 20, occurrenceId: 201, title: "Saved Free Unlimited", startTime: new Date(now + 2 * day).toISOString(),
      ticketPrice: 0, registeredCount: 0, maxParticipants: null, isOnline: true, location: "https://meet.example.com/room",
    }]

    renderPage()

    expect(container.querySelector("table")).toBeTruthy()
    expect(container.textContent).not.toContain("Sự kiện tôi tạo")
    expect(container.textContent).not.toContain("Total Events")
    expect(container.textContent).toContain("150.000 VNĐ")
    expect(container.textContent).toContain("Miễn phí")
    expect(container.textContent).toContain("8/20")
    expect(container.textContent).toContain("0 · Không giới hạn")
    const progress = container.querySelector('[role="progressbar"]')
    expect(progress.getAttribute("aria-valuenow")).toBe("8")
    expect(progress.getAttribute("aria-valuemax")).toBe("20")
    expect(container.querySelector('[data-testid="hub-scope-subtitle"]')?.textContent).toBe(
      "Hiển thị các sự kiện bạn tạo, đã đăng ký hoặc đã lưu",
    )
    expect(container.querySelector('[data-testid="hub-create-event-cta"]')?.getAttribute("href")).toBe(
      "/workspace/events/create",
    )
    expect(container.textContent).toContain("Sự kiện của tôi")
    expect(container.textContent).toContain("Sự kiện đã đăng ký")
    expect(container.textContent).toContain("Danh sách chờ")
    expect(container.textContent).toContain("Đã lưu (chưa đăng ký)")
  })

  it("omits Sự kiện của tôi from Student List View legend while including it for Teacher", () => {
    state.isTeacher = false
    state.studentRegistered = [{
      id: 301, eventId: 30, title: "Student Reg Event", startTime: new Date(now + day).toISOString(),
      registrationStatus: "CONFIRMED",
    }]

    renderPage()
    const getLegendText = () =>
      container.querySelector("table")?.parentElement?.parentElement?.lastElementChild?.textContent || ""
    expect(getLegendText()).not.toContain("Sự kiện của tôi")
    expect(getLegendText()).toContain("Sự kiện đã đăng ký")
    expect(getLegendText()).toContain("Danh sách chờ")
    expect(getLegendText()).toContain("Đã lưu (chưa đăng ký)")

    state.isTeacher = true
    state.teacherRegistered = [{
      id: 302, eventId: 31, title: "Teacher Reg Event", startTime: new Date(now + day).toISOString(),
      registrationStatus: "CONFIRMED",
    }]
    renderPage()
    expect(getLegendText()).toContain("Sự kiện của tôi")
    expect(getLegendText()).toContain("Sự kiện đã đăng ký")
    expect(getLegendText()).toContain("Danh sách chờ")
    expect(getLegendText()).toContain("Đã lưu (chưa đăng ký)")
  })

  it("enforces dedupe priority, sort order, and status priority including ended saved events", () => {
    state.isTeacher = true
    state.owned = [
      { id: 1, eventId: 50, title: "Owned Collided", startTime: new Date(now + 2 * day).toISOString() },
      { id: 2, eventId: 51, title: "Past Owned", startTime: new Date(now - 3 * day).toISOString(), endTime: new Date(now - 2 * day).toISOString() },
    ]
    state.drafts = [
      { id: 50, eventId: 50, title: "Draft Duplicate", updatedAt: new Date(now - day).toISOString() },
      { id: 52, eventId: 52, title: "Fresh Draft", updatedAt: new Date(now - 1000).toISOString() },
    ]
    state.teacherRegistered = [{
      id: 53, eventId: 53, title: "Waitlisted Upcoming", startTime: new Date(now + day).toISOString(),
      registrationStatus: "WAITLISTED", waitlistPosition: 2,
    }]
    state.saved = [
      { eventId: 50, occurrenceId: 1, title: "Saved Duplicate" },
      { eventId: 54, occurrenceId: 54, title: "Ended Saved", startTime: new Date(now - 5 * day).toISOString(), isEnded: true },
    ]

    renderPage()

    const rows = getDesktopRows()
    expect(rows).toHaveLength(5)
    expect(rows.map((r) => r.querySelector("button").textContent)).toEqual([
      "Waitlisted Upcoming", "Owned Collided", "Fresh Draft", "Past Owned", "Ended Saved",
    ])
    expect(rows[0].textContent).toContain("Danh sách chờ #2")
    expect(rows[1].querySelector('button[aria-label="Bỏ lưu sự kiện"]')).toBeTruthy()
    expect(rows[2].textContent).toContain("Nháp")
    expect(rows[4].textContent).toContain("Sự kiện đã qua")
  })

  it("hydrates and syncs All filter matrix and search query with URL params", () => {
    state.isTeacher = true
    state.owned = [{ id: 1, eventId: 1, title: "Owned Tea", startTime: new Date(now + day).toISOString(), isOnline: false }]
    state.saved = [
      { eventId: 2, occurrenceId: 2, title: "Saved Tea", startTime: new Date(now + 2 * day).toISOString(), isOnline: true },
      { eventId: 3, occurrenceId: 3, title: "Saved Coffee", startTime: new Date(now + 3 * day).toISOString(), isOnline: false },
    ]

    renderPage("/workspace/events?filter=type:saved&q=Tea")
    expect(getDesktopRows()).toHaveLength(1)
    expect(container.textContent).toContain("Saved Tea")

    clickButton((b) => b.getAttribute("aria-label") === "Bộ lọc sự kiện")
    const dialog = container.querySelector('[role="dialog"]')
    clickButton((b) => b.textContent.trim() === "Xóa bộ lọc", dialog)
    expect(container.querySelector('[data-testid="location-search"]').textContent).toBe("?q=Tea")
    expect(getDesktopRows()).toHaveLength(2)

    clickButton((b) => b.textContent.includes("Trực tuyến"), dialog)
    expect(container.querySelector('[data-testid="location-search"]').textContent).toBe("?q=Tea&filter=format%3Aonline")
    clickButton((b) => b.getAttribute("aria-label") === "Đóng bộ lọc", dialog)

    setInputValue(container.querySelector('input[type="search"]'), "Nonexistent")
    expect(container.textContent).toContain("Không có sự kiện nào phù hợp với bộ lọc.")
    clickButton((b) => b.textContent.trim() === "Xóa bộ lọc")
    expect(container.querySelector('[data-testid="location-search"]').textContent).toBe("")
    expect(getDesktopRows()).toHaveLength(3)
  })

  it("expands recurring rows and wires all row menu actions, safe URLs, and EventDetailModal handoff", async () => {
    state.isTeacher = true
    state.owned = [
      {
        id: 11, eventId: 11, title: "Owned Series", startTime: new Date(now + day).toISOString(), isRecurringGroup: true,
        subOccurrences: [{ id: 111, occurrenceId: 111, startTime: new Date(now + day).toISOString() }, { id: 112, occurrenceId: 112, startTime: new Date(now + 2 * day).toISOString() }],
      },
      { id: 12, eventId: 12, title: "Unsafe Online", startTime: new Date(now + 3 * day).toISOString(), isOnline: true, location: "javascript:alert(1)" },
    ]
    state.teacherRegistered = [
      { id: 13, eventId: 13, occurrenceId: 131, title: "Safe Registered", startTime: new Date(now + 4 * day).toISOString(), isOnline: true, location: "https://meet.example.com/safe", registrationStatus: "CONFIRMED" },
      { id: 14, eventId: 14, title: "Series Reg", startTime: new Date(now + 5 * day).toISOString(), registrationStatus: "CONFIRMED", isRecurringGroup: true, subOccurrences: [{ id: 141, startTime: new Date(now + 5 * day).toISOString() }] },
    ]
    state.drafts = [{ id: 15, eventId: 15, title: "Draft One" }]

    renderPage()

    expect(container.querySelectorAll('a[href^="javascript:"]')).toHaveLength(0)
    const safeLink = container.querySelector('a[href="https://meet.example.com/safe"]')
    expect(safeLink).toBeTruthy()
    expect(safeLink.getAttribute("rel")).toBe("noopener noreferrer")

    const expandBtn = container.querySelector('button[aria-label="Mở rộng chuỗi Owned Series"]')
    expect(expandBtn.getAttribute("aria-expanded")).toBe("false")
    act(() => expandBtn.click())
    expect(expandBtn.getAttribute("aria-expanded")).toBe("true")
    clickButton((b) => b.textContent.includes("Hủy buổi"))
    await act(async () => {
      clickButton((b) => b.textContent.trim() === "Hủy buổi", document.querySelector('[role="dialog"]'))
      await Promise.resolve()
    })
    expect(state.cancelOccurrence).toHaveBeenCalledWith({ eventId: 11, occurrenceId: 111 })

    clickButton((b) => b.textContent.trim() === "Owned Series")
    expect(state.detailProps?.event).toMatchObject({ eventId: 11, occurrenceId: undefined, isRecurringGroup: true })
    expect(typeof state.detailProps?.bookmarkController?.getIsSaved).toBe("function")

    await clickMenuItem("Safe Registered", "Chia sẻ")
    expect(container.querySelector('[data-testid="share-modal"]').textContent).toBe("Safe Registered")

    await clickMenuItem("Owned Series", "Xem danh sách đăng ký")
    expect(state.registrationsProps).toMatchObject({ occurrenceId: 111, eventTitle: "Owned Series" })

    await clickMenuItem("Owned Series", "Chỉnh sửa")
    expect(state.fetchTarget).toBe(11)
    act(() => container.querySelector('[data-testid="complete-fetch"]').click())
    expect(state.navigate).toHaveBeenCalledWith("/workspace/events/create", {
      state: { editEvent: { id: 11, title: "Fetched Event" }, from: "/workspace/events" },
    })

    await clickMenuItem("Draft One", "Xóa bản nháp")
    await act(async () => {
      clickButton((b) => b.textContent.trim() === "Xóa", document.querySelector('[role="dialog"]'))
      await Promise.resolve()
    })
    expect(state.deleteEvent).toHaveBeenCalledWith(15)

    await clickMenuItem("Series Reg", "Hủy đăng ký")
    await act(async () => {
      const dialog = document.querySelector('[role="dialog"]')
      expect(dialog.textContent).toContain("Hủy toàn bộ chuỗi?")
      const buttons = [...dialog.querySelectorAll("button")]
      buttons[buttons.length - 1].click()
      await Promise.resolve()
    })
    expect(state.cancelRegistration).toHaveBeenCalledWith({ eventId: 14, cancellationReason: "" })

    await clickMenuItem("Safe Registered", "Lưu sự kiện")
    expect(state.saveBookmark).toHaveBeenCalledWith(13)
  })

  it("paginates 10 items per page and clamps page when filter shrinks list", () => {
    state.studentRegistered = Array.from({ length: 12 }, (_, idx) => ({
      id: idx + 1, eventId: idx + 1, title: `Event ${idx + 1}`, startTime: new Date(now + (idx + 1) * day).toISOString(), registrationStatus: "CONFIRMED",
    }))

    renderPage()
    expect(getDesktopRows()).toHaveLength(10)
    clickButton((b) => b.getAttribute("aria-label") === "Page 2")
    expect(getDesktopRows()).toHaveLength(2)

    setInputValue(container.querySelector('input[type="search"]'), "Event 12")
    expect(getDesktopRows()).toHaveLength(1)
  })

  it("enforces Student visibility without Create Event or Become-a-Teacher CTA, Error retry, and Light/Dark Empty state", () => {
    renderPage()
    expect(container.querySelector('[data-testid="hub-create-event-cta"]')).toBeNull()
    expect(container.querySelector('[data-testid="hub-scope-subtitle"]')?.textContent).toBe(
      "Hiển thị các sự kiện bạn tạo, đã đăng ký hoặc đã lưu",
    )
    expect(container.textContent).not.toContain("Trở thành giảng viên")
    expect(container.textContent).not.toContain("Tạo sự kiện")
    expect(container.textContent).toContain("Chưa có sự kiện nào")
    expect(container.innerHTML).toContain("dark:bg-[#1A1A1A]")
    expect(container.querySelector('a[href="/cat-speak/calendar"]')).toBeTruthy()

    clickButton((b) => b.getAttribute("aria-label") === "Bộ lọc sự kiện")
    expect(container.querySelector('[role="dialog"]').textContent).not.toContain("Bản nháp")

    state.error = { data: { message: "Network fail" } }
    renderPage()
    expect(container.textContent).toContain("Network fail")
    const errorAlert = container.querySelector('[role="alert"]')
    expect(errorAlert).toBeTruthy()
    expect(errorAlert.className).toContain("dark:bg-red-950/40")
    expect(errorAlert.className).toContain("dark:text-red-200")
    expect(errorAlert.className).toContain("dark:border-red-900/60")
    clickButton((b) => b.textContent.trim() === "Thử lại")
    expect(state.refetchOwned).toHaveBeenCalledTimes(1)
  })

  it("keeps available events visible alongside a dark-safe Retry banner on partial-source error", () => {
    state.studentRegistered = [{
      id: 91,
      eventId: 91,
      title: "Available Registered Event",
      startTime: new Date(now + day).toISOString(),
      registrationStatus: "CONFIRMED",
    }]
    state.savedError = { status: 404, data: { message: "Bookmarks not found" } }

    renderPage()

    expect(container.querySelector('input[type="search"]')).toBeTruthy()
    expect(getDesktopRows()).toHaveLength(1)
    expect(container.textContent).toContain("Available Registered Event")

    const warningBanner = container.querySelector('[role="alert"]')
    expect(warningBanner).toBeTruthy()
    expect(warningBanner.textContent).toContain("Không thể tải sự kiện.")
    expect(warningBanner.className).toContain("dark:bg-red-950/40")
    expect(warningBanner.className).toContain("dark:text-red-200")
    expect(warningBanner.className).toContain("dark:border-red-900/60")

    const retryBtn = clickButton((b) => b.textContent.trim() === "Thử lại", warningBanner)
    expect(retryBtn.className).toContain("min-h-[40px]")
    expect(state.refetchSaved).toHaveBeenCalledTimes(1)
  })
})
