// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter, useLocation } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const day = 24 * 60 * 60 * 1000
const now = Date.now()

const state = vi.hoisted(() => ({
  isTeacher: false,
  created: [],
  drafts: [],
  teacherRegistered: [],
  studentRegistered: [],
  cancelRegistration: vi.fn(() => ({
    unwrap: () => Promise.resolve({}),
  })),
  deleteEvent: vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { calendar: {} }, language: "vi" }),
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
    formatDateTime: (value) => (value ? `DT:${String(value)}` : ""),
    formatDateMonth: () => "Aug",
    formatTime: (value) => String(value ?? ""),
  }),
}))

vi.mock("react-hot-toast", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    loading: vi.fn(),
  },
}))

vi.mock("@/store/api/eventsApi", () => ({
  useGetMyEventsQuery: () => ({
    data: { occurrences: state.created },
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useGetEventDraftsQuery: () => ({
    data: state.drafts,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useGetRegisteredEventsQuery: () => ({
    data: { occurrences: state.teacherRegistered },
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useGetStudentRegisteredEventsQuery: () => ({
    data: { occurrences: state.studentRegistered },
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useDeleteEventMutation: () => [state.deleteEvent, { isLoading: false }],
  useCancelRegistrationMutation: () => [
    state.cancelRegistration,
    { isLoading: false },
  ],
  useCreateSharedLinkMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, title, children, footer }) =>
    open ? (
      <div role="dialog">
        {title ? <h2>{title}</h2> : null}
        <div>{children}</div>
        {footer ? <div>{footer}</div> : null}
      </div>
    ) : null,
}))

vi.mock(
  "@/features/calendar/components/EventDetailModal/index",
  () => ({ default: () => null }),
)
vi.mock(
  "@/features/calendar/components/workspace-events/EventFetcher",
  () => ({ default: () => null }),
)
vi.mock(
  "@/features/calendar/components/workspace-events/RegistrationsModal",
  () => ({ default: () => null }),
)

vi.mock("@/features/calendar/hooks/useCalendarEvents", () => ({
  default: () => ({
    filteredEvents: [],
    eventsForSelectedDate: [],
    classesOptions: [],
    isLoading: false,
  }),
}))

vi.mock("@/features/calendar/components/my-calendar/CalendarTab", () => ({
  default: (props) => (
    <div data-testid="calendar-tab" data-view-type={props.viewType}>
      calendar view
    </div>
  ),
}))

vi.mock(
  "@/features/calendar/components/my-calendar/DailyEventPanel",
  () => ({ default: () => <div data-testid="daily-event-panel" /> }),
)

import WorkspaceEventsPage from "./WorkspaceEventsPage"

const LocationProbe = () => {
  const location = useLocation()
  return <div data-testid="location-search">{location.search}</div>
}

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

const clickByText = (text, rootNode = document) => {
  const button = [...rootNode.querySelectorAll("button")].find((node) =>
    node.textContent.includes(text),
  )
  expect(button, `button containing ${text}`).toBeTruthy()
  act(() => button.click())
  return button
}

const openCancelModal = () => {
  clickByText("Hủy đăng ký")
  const dialog = document.querySelector('[role="dialog"]')
  expect(dialog).toBeTruthy()
  return dialog
}

const submitCancelModal = async (dialog, reason = "") => {
  if (reason) {
    const textarea = dialog.querySelector("textarea")
    const setValue = Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      "value",
    ).set
    act(() => {
      setValue.call(textarea, reason)
      textarea.dispatchEvent(new Event("input", { bubbles: true }))
    })
  }

  const buttons = [...dialog.querySelectorAll("button")]
  const confirm = buttons[buttons.length - 1]
  await act(async () => {
    confirm.click()
    await Promise.resolve()
  })
}

let container
let root

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  state.isTeacher = false
  state.created = []
  state.drafts = []
  state.teacherRegistered = []
  state.studentRegistered = []
  state.cancelRegistration.mockClear()
  state.deleteEvent.mockClear()

  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  document.body.innerHTML = ""
})

const getHubTab = (label) => {
  const tablist = container.querySelector(
    '[role="tablist"][aria-label="Chuyển chế độ xem sự kiện"]',
  )
  expect(tablist).toBeTruthy()
  return [...tablist.querySelectorAll('[role="tab"]')].find((tab) =>
    tab.textContent.includes(label),
  )
}

describe("Events hub shell", () => {
  it("renders the breadcrumb and defaults to the active list pill", () => {
    renderPage()

    expect(container.textContent).toContain("Nhà của bạn")
    expect(container.textContent).toContain("Sự kiện của tôi")

    const listTab = getHubTab("Danh sách sự kiện")
    const calendarTab = getHubTab("Lịch")
    expect(listTab).toBeTruthy()
    expect(calendarTab).toBeTruthy()
    expect(listTab.getAttribute("aria-selected")).toBe("true")
    expect(calendarTab.getAttribute("aria-selected")).toBe("false")
    expect(listTab.className).toContain("bg-[var(--cath-primary)]")
    expect(listTab.className).toContain("text-white")
    expect(listTab.className).not.toMatch(/#4F46E5|#5B4AE6|#7C3AED|purple/i)
    expect(calendarTab.className).not.toContain("bg-[var(--cath-primary)]")
  })

  it("switches to the calendar view via URL state without a Teacher teaching-schedule tab", () => {
    state.isTeacher = true
    renderPage("/workspace/events?foo=bar")

    const calendarTab = getHubTab("Lịch")
    act(() => calendarTab.click())

    expect(
      container.querySelector('[data-testid="location-search"]').textContent,
    ).toBe("?foo=bar&view=calendar")
    const calendarView = container.querySelector('[data-testid="calendar-tab"]')
    expect(calendarView).toBeTruthy()
    expect(calendarView.getAttribute("data-view-type")).toBe("week")
    expect(getHubTab("Lịch").getAttribute("aria-selected")).toBe("true")
    expect(container.textContent).not.toContain("Lịch giảng dạy")
    expect(container.querySelector('[data-testid="teaching-tab"]')).toBeNull()
    expect(container.textContent).not.toContain("Sự kiện tôi tạo")
  })

  it("switches back to the list view and removes the view param", () => {
    renderPage("/workspace/events?view=calendar&foo=bar")
    expect(container.querySelector('[data-testid="calendar-tab"]')).toBeTruthy()

    const listTab = getHubTab("Danh sách sự kiện")
    act(() => listTab.click())

    expect(
      container.querySelector('[data-testid="location-search"]').textContent,
    ).toBe("?foo=bar")
    expect(container.querySelector('[data-testid="calendar-tab"]')).toBeNull()
  })

  it("hides the create-event CTA for Students", () => {
    renderPage()
    const cta = container.querySelector('[data-testid="hub-create-event-cta"]')
    expect(cta).toBeNull()
  })

  it("shows the create-event CTA for Teachers", () => {
    state.isTeacher = true
    renderPage()

    const cta = container.querySelector('[data-testid="hub-create-event-cta"]')
    expect(cta).toBeTruthy()
    expect(cta.getAttribute("href")).toBe("/workspace/events/create")
    expect(cta.textContent).toContain("Tạo sự kiện")
    expect(cta.className).toContain("bg-[var(--cath-primary)]")
  })
})

describe("My Events — Student role", () => {
  it("shows only the Registered view with explore and become-teacher actions", () => {
    state.studentRegistered = [
      {
        id: 11,
        eventId: 1,
        title: "Student upcoming",
        startTime: new Date(now + day).toISOString(),
        endTime: new Date(now + day + 3600000).toISOString(),
        isOnline: false,
        location: "Hanoi",
        registrationStatus: "CONFIRMED",
      },
    ]

    renderPage()

    const html = container.innerHTML
    expect(html).not.toContain("Sự kiện tôi tạo")
    expect(html).toContain("Student upcoming")
    expect(html).toContain("Khám phá sự kiện")

    clickByText("Trở thành giảng viên để tổ chức sự kiện")
    expect(container.textContent).toContain("Tạo sự kiện dành cho Giảng viên")
  })
})

describe("My Events — Teacher role", () => {
  beforeEach(() => {
    state.isTeacher = true
    state.created = [
      {
        id: 21,
        eventId: 2,
        title: "Teacher created event",
        startTime: new Date(now + 2 * day).toISOString(),
        endTime: new Date(now + 2 * day + 3600000).toISOString(),
        isOnline: false,
        location: "HCM",
      },
    ]
    state.drafts = [
      {
        id: 31,
        eventId: 31,
        title: "Teacher draft",
        updatedAt: new Date(now - day).toISOString(),
        isDraft: true,
      },
    ]
    state.teacherRegistered = [
      {
        id: 41,
        eventId: 4,
        title: "Teacher registered event",
        startTime: new Date(now + 3 * day).toISOString(),
        endTime: new Date(now + 3 * day + 3600000).toISOString(),
        isOnline: true,
        registrationStatus: "CONFIRMED",
      },
    ]
  })

  it("defaults to the Created tab and switches to Registered with URL sync", () => {
    renderPage()

    const createdTab = [...container.querySelectorAll('[role="tab"]')].find(
      (tab) => tab.textContent.includes("Sự kiện tôi tạo"),
    )
    expect(createdTab.getAttribute("aria-selected")).toBe("true")
    expect(container.textContent).toContain("Teacher created event")

    clickByText("Đã đăng ký")
    expect(container.textContent).toContain("Teacher registered event")
    expect(container.querySelector('[data-testid="location-search"]').textContent).toBe(
      "?tab=registered",
    )
  })

  it("hydrates the active tab from ?tab=registered", () => {
    renderPage("/workspace/events?tab=registered")

    const registeredTab = [...container.querySelectorAll('[role="tab"]')].find(
      (tab) => tab.textContent.includes("Đã đăng ký"),
    )
    expect(registeredTab.getAttribute("aria-selected")).toBe("true")
    expect(container.textContent).toContain("Teacher registered event")
    expect(container.textContent).not.toContain("Teacher created event")
  })

  it("filters to drafts via the Drafts KPI card", () => {
    renderPage()

    const draftsKpi = [...container.querySelectorAll("button[aria-pressed]")].find(
      (button) => /^Bản nháp\d+$/.test(button.textContent.trim()),
    )
    expect(draftsKpi).toBeTruthy()

    act(() => draftsKpi.click())

    expect(draftsKpi.getAttribute("aria-pressed")).toBe("true")
    expect(container.textContent).toContain("Teacher draft")
    expect(container.textContent).toContain("Tiếp tục chỉnh sửa")
    expect(container.textContent).not.toContain("Teacher created event")
  })
})

describe("My Events — registered filters, recurring, cancellation and URL safety", () => {
  beforeEach(() => {
    state.studentRegistered = [
      {
        id: 51,
        eventId: 5,
        occurrenceId: 51,
        title: "Upcoming offline event",
        startTime: new Date(now + day).toISOString(),
        endTime: new Date(now + day + 3600000).toISOString(),
        isOnline: false,
        location: "Hanoi",
        registrationStatus: "CONFIRMED",
      },
      {
        id: 52,
        eventId: 6,
        occurrenceId: 52,
        title: "Past online event",
        startTime: new Date(now - 3 * day).toISOString(),
        endTime: new Date(now - 2 * day).toISOString(),
        isOnline: true,
        location: "https://meet.example.com/room",
        registrationStatus: "WAITLISTED",
        waitlistPosition: 2,
      },
    ]
  })

  it("renders the waitlisted pill with the #N position and filters via the KPI card", () => {
    renderPage()

    expect(container.textContent).toContain("Danh sách chờ #2")

    const upcomingKpi = [...container.querySelectorAll("button[aria-pressed]")].find(
      (button) => /^Upcoming\d+$/.test(button.textContent.trim()),
    )
    act(() => upcomingKpi.click())

    expect(upcomingKpi.getAttribute("aria-pressed")).toBe("true")
    expect(container.textContent).toContain("Upcoming offline event")
    expect(container.textContent).not.toContain("Past online event")
  })

  it("filters registered events by the Offline format control", () => {
    renderPage()

    const formatGroup = container.querySelector('[aria-label="Hình thức"]')
    expect(formatGroup).toBeTruthy()

    const offline = [...formatGroup.querySelectorAll("button")].find((button) =>
      button.textContent.includes("Ngoại tuyến"),
    )
    act(() => offline.click())

    expect(offline.getAttribute("aria-pressed")).toBe("true")
    expect(container.textContent).toContain("Upcoming offline event")
    expect(container.textContent).not.toContain("Past online event")
  })

  it("expands recurring sub-occurrences with an aria-expanded toggle", () => {
    state.studentRegistered = [
      {
        id: 61,
        eventId: 6,
        title: "Recurring series",
        startTime: new Date(now + day).toISOString(),
        endTime: new Date(now + day + 3600000).toISOString(),
        isOnline: false,
        location: "Hanoi",
        registrationStatus: "CONFIRMED",
        isRecurringGroup: true,
        subOccurrences: [
          {
            id: 611,
            title: "Session one",
            startTime: new Date(now + day).toISOString(),
            endTime: new Date(now + day + 3600000).toISOString(),
            location: "Hanoi",
          },
          {
            id: 612,
            title: "Session two",
            startTime: new Date(now + 2 * day).toISOString(),
            endTime: new Date(now + 2 * day + 3600000).toISOString(),
            location: "Hanoi",
          },
        ],
      },
    ]

    renderPage()

    const toggle = [...container.querySelectorAll("button")].find((button) =>
      button.textContent.includes("Xem 2 buổi"),
    )
    expect(toggle).toBeTruthy()
    expect(toggle.getAttribute("aria-expanded")).toBe("false")

    act(() => toggle.click())

    expect(toggle.getAttribute("aria-expanded")).toBe("true")
    expect(container.textContent).toContain("Thu gọn")
    expect(container.querySelectorAll("ul li")).toHaveLength(2)
  })

  it("cancels a single occurrence with eventId, occurrenceId and reason", async () => {
    renderPage()

    const dialog = openCancelModal()
    await submitCancelModal(dialog, "Cannot attend")

    expect(state.cancelRegistration).toHaveBeenCalledTimes(1)
    expect(state.cancelRegistration).toHaveBeenCalledWith({
      eventId: 5,
      occurrenceId: 51,
      cancellationReason: "Cannot attend",
    })
  })

  it("cancels an entire recurring series without an occurrenceId", async () => {
    state.studentRegistered = [
      {
        id: 71,
        eventId: 7,
        title: "Series registration",
        startTime: new Date(now + day).toISOString(),
        endTime: new Date(now + day + 3600000).toISOString(),
        isOnline: false,
        location: "Hanoi",
        registrationStatus: "CONFIRMED",
        isRecurringGroup: true,
        subOccurrences: [
          {
            id: 711,
            title: "Series session",
            startTime: new Date(now + day).toISOString(),
            endTime: new Date(now + day + 3600000).toISOString(),
            location: "Hanoi",
          },
        ],
      },
    ]

    renderPage()

    const dialog = openCancelModal()
    expect(dialog.textContent).toContain("Hủy toàn bộ chuỗi?")
    await submitCancelModal(dialog)

    expect(state.cancelRegistration).toHaveBeenCalledTimes(1)
    const payload = state.cancelRegistration.mock.calls[0][0]
    expect(payload).toEqual({ eventId: 7, cancellationReason: "" })
    expect(payload).not.toHaveProperty("occurrenceId")
  })

  it("never renders a clickable meeting link for javascript: locations", () => {
    state.studentRegistered = [
      {
        id: 81,
        eventId: 8,
        title: "Unsafe online event",
        startTime: new Date(now + day).toISOString(),
        endTime: new Date(now + day + 3600000).toISOString(),
        isOnline: true,
        location: "javascript:alert(1)",
        registrationStatus: "CONFIRMED",
      },
      {
        id: 82,
        eventId: 9,
        title: "Safe online event",
        startTime: new Date(now + 2 * day).toISOString(),
        endTime: new Date(now + 2 * day + 3600000).toISOString(),
        isOnline: true,
        location: "https://meet.example.com/safe",
        registrationStatus: "CONFIRMED",
      },
    ]

    renderPage()

    const unsafeAnchors = [
      ...container.querySelectorAll('a[href^="javascript:"]'),
    ]
    expect(unsafeAnchors).toHaveLength(0)

    const safeAnchor = container.querySelector(
      'a[href="https://meet.example.com/safe"]',
    )
    expect(safeAnchor).toBeTruthy()
    expect(safeAnchor.getAttribute("rel")).toBe("noopener noreferrer")

    const joinLinks = [...container.querySelectorAll("a")].filter((anchor) =>
      anchor.textContent.includes("Tham gia trực tuyến"),
    )
    expect(joinLinks).toHaveLength(1)
  })
})
