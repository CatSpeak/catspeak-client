// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter, useLocation } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({
  isTeacher: false,
  userId: 7,
  lastManagerProps: null,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { calendar: {}, nav: {} }, language: "vi" }),
}))

vi.mock("@/features/courses/components/RoleSwitcher", () => ({
  useRoleOverride: () => ({ isTeacher: state.isTeacher }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    userTimeZone: "Asia/Ho_Chi_Minh",
    getZoneDateStr: (d) => {
      const date = d instanceof Date ? d : new Date(d)
      return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10)
    },
  }),
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => ({
    user: state.userId ? { accountId: state.userId, id: state.userId } : null,
    isAuthenticated: Boolean(state.userId),
  }),
}))

vi.mock("../components/workspace-events/UnifiedEventsManager", () => ({
  default: (props) => {
    state.lastManagerProps = props
    return (
      <div
        data-testid="unified-events-manager"
        data-user-id={String(props.userId ?? "")}
        data-is-teacher={String(props.isTeacher)}
        data-filter-raw={props.filterRaw}
        data-query-raw={props.queryRaw}
      >
        <button
          type="button"
          data-testid="mock-set-filter"
          onClick={() => props.onFilterChange?.("type:saved")}
        >
          set filter
        </button>
        <button
          type="button"
          data-testid="mock-set-query"
          onClick={() => props.onQueryChange?.("tea")}
        >
          set query
        </button>
      </div>
    )
  },
}))

vi.mock("@/features/calendar/hooks/useCalendarEvents", () => ({
  default: () => ({
    filteredEvents: [],
    eventsForSelectedDate: [],
    classesOptions: [],
    isLoading: false,
  }),
}))

vi.mock("@/features/calendar/hooks/useCalendarPanelActions", () => ({
  default: () => ({
    bookmarkController: {
      getIsSaved: () => false,
      isBookmarkPending: () => false,
      toggleBookmark: () => {},
    },
    panelActions: {},
    editFetchTarget: null,
    clearEditFetch: () => {},
    handleEditFetchLoaded: () => {},
    handleEditFetchError: () => {},
    detailModalEvent: null,
    closeDetailModal: () => {},
    registrationsTarget: null,
    closeRegistrationsModal: () => {},
    shareTarget: null,
    closeShareModal: () => {},
    cancelRegTarget: null,
    closeCancelRegModal: () => {},
    handleCancelRegSuccess: () => {},
    confirmDialogProps: null,
  }),
}))

vi.mock("@/features/calendar/components/my-calendar/CalendarTab", () => ({
  default: (props) => (
    <div data-testid="calendar-tab" data-view-type={props.viewType}>
      calendar view
    </div>
  ),
}))

import WorkspaceEventsPage from "./WorkspaceEventsPage"

const LocationProbe = () => {
  const location = useLocation()
  return <div data-testid="location-search">{location.search}</div>
}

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

const getHubTab = (label) => {
  const tablist = container.querySelector(
    '[role="tablist"][aria-label="Chuyển chế độ xem sự kiện"]',
  )
  expect(tablist).toBeTruthy()
  return [...tablist.querySelectorAll('[role="tab"]')].find((tab) =>
    tab.textContent.includes(label),
  )
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  state.isTeacher = false
  state.userId = 7
  state.lastManagerProps = null

  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  document.body.innerHTML = ""
})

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
    expect(listTab.className).not.toMatch(/#362078|#4F46E5|#5B4AE6|#7C3AED|purple/i)
    expect(calendarTab.className).not.toContain("bg-[var(--cath-primary)]")
  })

  it("switches to calendar view via URL state without legacy Teacher tabs", () => {
    state.isTeacher = true
    renderPage("/workspace/events?foo=bar")

    act(() => getHubTab("Lịch").click())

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

  it("switches back to list view and removes the view param", () => {
    renderPage("/workspace/events?view=calendar&foo=bar")
    expect(container.querySelector('[data-testid="calendar-tab"]')).toBeTruthy()

    act(() => getHubTab("Danh sách sự kiện").click())

    expect(
      container.querySelector('[data-testid="location-search"]').textContent,
    ).toBe("?foo=bar")
    expect(container.querySelector('[data-testid="calendar-tab"]')).toBeNull()
    expect(
      container.querySelector('[data-testid="unified-events-manager"]'),
    ).toBeTruthy()
  })

  it("hides create-event CTA for Students and shows it for Teachers", () => {
    renderPage()
    expect(container.querySelector('[data-testid="hub-create-event-cta"]')).toBeNull()

    state.isTeacher = true
    renderPage()
    const cta = container.querySelector('[data-testid="hub-create-event-cta"]')
    expect(cta).toBeTruthy()
    expect(cta.getAttribute("href")).toBe("/workspace/events/create")
    expect(cta.textContent).toContain("Tạo sự kiện")
    expect(cta.className).toContain("bg-[var(--cath-primary)]")
  })

  it("passes filter and q URL state directly to UnifiedEventsManager without an outer white card", () => {
    state.isTeacher = true
    renderPage("/workspace/events?filter=type:owned&q=coffee")

    const manager = container.querySelector(
      '[data-testid="unified-events-manager"]',
    )
    expect(manager).toBeTruthy()
    expect(manager.getAttribute("data-user-id")).toBe("7")
    expect(manager.getAttribute("data-is-teacher")).toBe("true")
    expect(manager.getAttribute("data-filter-raw")).toBe("type:owned")
    expect(manager.getAttribute("data-query-raw")).toBe("coffee")
    expect(manager.parentElement.className).not.toContain("bg-white")

    act(() =>
      container.querySelector('[data-testid="mock-set-filter"]').click(),
    )
    expect(
      container.querySelector('[data-testid="location-search"]').textContent,
    ).toBe("?filter=type%3Asaved&q=coffee")

    act(() =>
      container.querySelector('[data-testid="mock-set-query"]').click(),
    )
    expect(
      container.querySelector('[data-testid="location-search"]').textContent,
    ).toBe("?filter=type%3Asaved&q=tea")
  })
})
