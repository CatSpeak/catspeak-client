// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import dayjs from "dayjs"

const state = vi.hoisted(() => ({
  isTeacher: true,
  isLoading: false,
  teacherScheduleSessions: { data: [] },
  studentScheduleSessions: { data: [] },
  myEvents: { occurrences: [] },
  registeredEvents: { occurrences: [] },
  studentRegisteredEvents: { occurrences: [] },
  savedEvents: { events: [] },
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { calendar: {}, courses: {} }, language: "vi" }),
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

vi.mock("@/shared/hooks/useTimezone", () => {
  const dayNames = {
    MON: "T2",
    TUE: "T3",
    WED: "T4",
    THU: "T5",
    FRI: "T6",
    SAT: "T7",
    SUN: "CN",
  }
  const parseUtcAsLocal = (val) => {
    if (!val) return new Date(NaN)
    if (val instanceof Date) return val
    const m = String(val).match(
      /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/,
    )
    if (m) {
      return new Date(
        Number(m[1]),
        Number(m[2]) - 1,
        Number(m[3]),
        Number(m[4] || 0),
        Number(m[5] || 0),
      )
    }
    return new Date(val)
  }
  return {
    useTimezone: () => ({
      userTimeZone: "Asia/Ho_Chi_Minh",
      formatScheduleDays: (days) => dayNames[days?.[0]] || "T2",
      parseIsoToZoneDate: parseUtcAsLocal,
      getZoneDateStr: (val) => {
        if (!val) return ""
        if (val instanceof Date) return dayjs(val).format("YYYY-MM-DD")
        return String(val).slice(0, 10)
      },
      formatTime: (val) => {
        if (!val) return ""
        if (val instanceof Date) return dayjs(val).format("HH:mm")
        return String(val).slice(11, 16)
      },
    }),
  }
})

vi.mock("@/store/api/coursesApi", () => ({
  useGetScheduleSessionsQuery: (_args, opts) => ({
    data: opts?.skip ? undefined : state.teacherScheduleSessions,
    isLoading: state.isLoading,
  }),
  useGetStudentScheduleSessionsQuery: () => ({
    data: state.studentScheduleSessions,
    isLoading: state.isLoading,
  }),
}))

vi.mock("@/store/api/eventsApi", () => ({
  useGetMyEventsQuery: (_args, opts) => ({
    data: opts?.skip ? undefined : state.myEvents,
    isLoading: state.isLoading,
  }),
  useGetRegisteredEventsQuery: (_args, opts) => ({
    data: opts?.skip ? undefined : state.registeredEvents,
    isLoading: state.isLoading,
  }),
  useGetStudentRegisteredEventsQuery: () => ({
    data: state.studentRegisteredEvents,
    isLoading: state.isLoading,
  }),
  useGetMySavedEventsQuery: () => ({
    data: state.savedEvents,
    isLoading: state.isLoading,
  }),
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, title, children, footer }) =>
    open ? (
      <div role="dialog" aria-modal="true">
        {title ? <h2>{title}</h2> : null}
        <div>{children}</div>
        {footer || null}
      </div>
    ) : null,
}))

vi.mock("@/shared/components/ui/Dropdown", () => ({
  default: ({ placeholder }) => (
    <div data-testid="mock-class-dropdown">{placeholder}</div>
  ),
}))

import MyCalendarView from "./MyCalendarView"

let container
let root

const renderView = (props = {}) => {
  act(() => {
    root.render(
      <MemoryRouter>
        <MyCalendarView date="2026-05-06" {...props} />
      </MemoryRouter>,
    )
  })
}

const seedAllCategoryEvents = () => {
  state.teacherScheduleSessions = {
    data: [
      {
        id: 1,
        sessionNumber: 1,
        totalSessions: 8,
        startTime: "2026-05-06T08:00:00Z",
        endTime: "2026-05-06T09:00:00Z",
        class: { id: 10, name: "Teaching Class", language: "en" },
      },
    ],
  }
  state.studentScheduleSessions = {
    data: [
      {
        id: 2,
        sessionNumber: 2,
        totalSessions: 10,
        startTime: "2026-05-06T10:00:00Z",
        endTime: "2026-05-06T11:00:00Z",
        class: { id: 20, name: "Student Class", language: "ja" },
      },
    ],
  }
  state.myEvents = {
    occurrences: [
      {
        id: 301,
        eventId: 30,
        title: "Owned Meetup",
        startTime: "2026-05-06T12:00:00Z",
        endTime: "2026-05-06T13:00:00Z",
      },
    ],
  }
  state.registeredEvents = {
    occurrences: [
      {
        id: 401,
        eventId: 40,
        title: "Registered Talk",
        startTime: "2026-05-07T09:00:00Z",
        endTime: "2026-05-07T10:00:00Z",
        registrationStatus: "CONFIRMED",
      },
      {
        id: 501,
        eventId: 50,
        title: "Waitlisted Lab",
        startTime: "2026-05-08T14:00:00Z",
        endTime: "2026-05-08T15:30:00Z",
        registrationStatus: "WAITLISTED",
        waitlistPosition: 3,
      },
    ],
  }
  state.savedEvents = {
    events: [
      {
        eventId: 60,
        occurrenceId: 601,
        title: "Saved Workshop",
        startTime: "2026-05-09T16:00:00Z",
        endTime: "2026-05-09T17:30:00Z",
      },
    ],
  }
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  state.isTeacher = true
  state.isLoading = false
  state.teacherScheduleSessions = { data: [] }
  state.studentScheduleSessions = { data: [] }
  state.myEvents = { occurrences: [] }
  state.registeredEvents = { occurrences: [] }
  state.studentRegisteredEvents = { occurrences: [] }
  state.savedEvents = { events: [] }
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  document.body.innerHTML = ""
})

describe("MyCalendarView", () => {
  it("renders Week View headers, GMT label, controls, solid + dashed blocks, and emits day/event callbacks", () => {
    seedAllCategoryEvents()
    const onSelectEvent = vi.fn()
    const onSelectDay = vi.fn()
    const onPrev = vi.fn()

    renderView({
      viewType: "week",
      onSelectEvent,
      onSelectDay,
      onChangeDate: onPrev,
    })

    for (const day of ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]) {
      expect(container.textContent).toContain(day)
    }
    expect(container.textContent).toContain("GMT +")

    const viewBtn = container.querySelector(
      'button[aria-label="Chế độ xem"][aria-haspopup="listbox"]',
    )
    expect(viewBtn).toBeTruthy()
    expect(viewBtn.getAttribute("aria-expanded")).toBe("false")
    expect(viewBtn.textContent).toContain("Tuần")
    expect(container.querySelector('button[aria-label="Tuần trước"]')).toBeTruthy()
    expect(container.querySelector('button[aria-label="Tuần sau"]')).toBeTruthy()
    expect(container.querySelector('button[aria-label="Hôm nay"]')).toBeTruthy()
    expect(container.querySelector('button[aria-label="Bộ lọc sự kiện"]')).toBeTruthy()

    const teachingBlock = container.querySelector('button[aria-label*="Teaching Class"]')
    const waitlistBlock = container.querySelector('button[aria-label*="Waitlisted Lab"]')
    const savedBlock = container.querySelector('button[aria-label*="Saved Workshop"]')
    expect(teachingBlock.parentElement.className).not.toContain("border-dashed")
    expect(waitlistBlock.parentElement.className).toContain("border-dashed")
    expect(waitlistBlock.textContent).toContain("Chờ #3")
    expect(savedBlock.parentElement.className).toContain("border-dashed")
    expect(savedBlock.querySelector("svg")).toBeTruthy()
    expect(teachingBlock.querySelector("button")).toBeNull()

    act(() => waitlistBlock.click())
    expect(onSelectEvent).toHaveBeenCalledTimes(1)
    expect(onSelectEvent.mock.calls[0][0]).toMatchObject({
      eventId: 50,
      eventType: "waitlisted-event",
      waitlistPosition: 3,
    })

    const thursdayBtn = container.querySelector('button[aria-label="Chọn ngày 7/5"]')
    act(() => thursdayBtn.click())
    expect(onSelectDay).toHaveBeenCalledWith("2026-05-07")
  })

  it("renders Month View without hour axis, shows timed pills + overflow +1 khác, and routes pill vs cell clicks", () => {
    state.myEvents = {
      occurrences: [
        { id: 1, eventId: 1, title: "Alpha Talk", startTime: "2026-05-06T08:00:00Z", endTime: "2026-05-06T09:00:00Z" },
        { id: 2, eventId: 2, title: "Beta Club", startTime: "2026-05-06T10:00:00Z", endTime: "2026-05-06T11:00:00Z" },
        { id: 3, eventId: 3, title: "Gamma Lab", startTime: "2026-05-06T14:00:00Z", endTime: "2026-05-06T15:00:00Z" },
        { id: 4, eventId: 4, title: "Delta Night", startTime: "2026-05-06T18:00:00Z", endTime: "2026-05-06T19:00:00Z" },
      ],
    }
    const onSelectEvent = vi.fn()
    const onSelectDay = vi.fn()

    renderView({ viewType: "month", onSelectEvent, onSelectDay })

    const viewBtn = container.querySelector(
      'button[aria-label="Chế độ xem"][aria-haspopup="listbox"]',
    )
    expect(viewBtn).toBeTruthy()
    expect(viewBtn.getAttribute("aria-expanded")).toBe("false")
    expect(viewBtn.textContent).toContain("Tháng")
    expect(container.textContent).not.toMatch(/\b0:00\b/)
    expect(container.textContent).not.toMatch(/\b7:00\b/)
    expect(container.textContent).not.toMatch(/\b13:00\b/)

    const monthGrid = container.querySelector(".grid.grid-cols-7.auto-rows-fr")
    expect(monthGrid).toBeTruthy()
    expect(monthGrid.textContent).toContain("08:00")
    expect(monthGrid.textContent).toContain("Alpha Talk")
    expect(monthGrid.textContent).toContain("+1 khác")
    expect(monthGrid.textContent).not.toContain("Delta Night")

    const alphaPill = [...monthGrid.querySelectorAll("button")].find((b) =>
      b.textContent.includes("Alpha Talk"),
    )
    act(() => alphaPill.click())
    expect(onSelectEvent).toHaveBeenCalledTimes(1)
    expect(onSelectEvent.mock.calls[0][0]).toMatchObject({ eventId: 1 })
    expect(onSelectDay).not.toHaveBeenCalled()

    const overflowBtn = [...monthGrid.querySelectorAll("button")].find(
      (b) => b.textContent.trim() === "+1 khác",
    )
    act(() => overflowBtn.click())
    expect(onSelectDay).toHaveBeenCalledWith("2026-05-06")

    const may7DayBtn = monthGrid.querySelector('button[aria-label="Chọn ngày 2026-05-07"]')
    act(() => may7DayBtn.click())
    expect(onSelectDay).toHaveBeenCalledWith("2026-05-07")
  })

  it("shows 7 legend items for Teacher, 5 for Student, defaults Waitlisted/Saved ON, and applies/resets URL filter", () => {
    seedAllCategoryEvents()
    const onChangeFilter = vi.fn()

    renderView({ viewType: "week", filterRaw: "", onChangeFilter })

    for (const label of [
      "Lịch dạy",
      "Lịch học",
      "Sự kiện của tôi",
      "Đã đăng ký",
      "Danh sách chờ",
      "Đã lưu",
      "Khác",
    ]) {
      expect(container.textContent).toContain(label)
    }
    expect(container.querySelector('button[aria-label*="Waitlisted Lab"]')).toBeTruthy()
    expect(container.querySelector('button[aria-label*="Saved Workshop"]')).toBeTruthy()

    act(() => {
      container.querySelector('button[aria-label="Bộ lọc sự kiện"]').click()
    })
    const dialog = container.querySelector('[role="dialog"]')
    expect(dialog).toBeTruthy()

    const toggleCheckboxFor = (labelText) => {
      const labelEl = [...dialog.querySelectorAll("label")].find((l) =>
        l.textContent.includes(labelText),
      )
      const cb = labelEl.querySelector('[role="checkbox"]')
      expect(cb.getAttribute("aria-checked")).toBe("true")
      act(() => cb.click())
    }
    toggleCheckboxFor("Danh sách chờ")
    toggleCheckboxFor("Đã lưu")

    const applyBtn = [...dialog.querySelectorAll("button")].find(
      (b) => b.textContent.trim() === "Áp dụng",
    )
    act(() => applyBtn.click())
    expect(onChangeFilter).toHaveBeenCalledWith(
      "types:teaching-schedule,student-schedule,my-event,registered-event,other",
    )

    act(() => {
      container.querySelector('button[aria-label="Bộ lọc sự kiện"]').click()
    })
    const resetBtn = [...container.querySelectorAll('[role="dialog"] button')].find(
      (b) => b.textContent.trim() === "Đặt lại",
    )
    act(() => resetBtn.click())
    expect(onChangeFilter).toHaveBeenLastCalledWith("")

    state.isTeacher = false
    renderView({ viewType: "week", filterRaw: "", onChangeFilter })
    expect(container.textContent).not.toContain("Lịch dạy")
    expect(container.textContent).not.toContain("Sự kiện của tôi")
    for (const label of ["Lịch học", "Đã đăng ký", "Danh sách chờ", "Đã lưu", "Khác"]) {
      expect(container.textContent).toContain(label)
    }
  })

  it("deduplicates overlapping registered + saved occurrences into a single block", () => {
    state.isTeacher = false
    state.studentRegisteredEvents = {
      occurrences: [
        {
          id: 777,
          eventId: 77,
          title: "Dual Registered & Saved",
          startTime: "2026-05-06T09:00:00Z",
          endTime: "2026-05-06T10:30:00Z",
          registrationStatus: "CONFIRMED",
        },
      ],
    }
    state.savedEvents = {
      events: [
        {
          eventId: 77,
          occurrenceId: 777,
          title: "Dual Registered & Saved",
          startTime: "2026-05-06T09:00:00Z",
          endTime: "2026-05-06T10:30:00Z",
        },
      ],
    }

    renderView({ viewType: "week" })
    const blocks = container.querySelectorAll(
      'button[aria-label*="Dual Registered & Saved"]',
    )
    expect(blocks).toHaveLength(1)
    expect(blocks[0].querySelector("svg")).toBeTruthy()
  })

  it("syncs Today button, view select, and enforces dark mode + CatSpeak brand tokens", () => {
    const onChangeDate = vi.fn()
    const onChangeView = vi.fn()

    renderView({ viewType: "week", onChangeDate, onChangeView })

    act(() => {
      container.querySelector('button[aria-label="Hôm nay"]').click()
    })
    expect(onChangeDate).toHaveBeenCalledWith(dayjs().format("YYYY-MM-DD"))

    const viewBtn = container.querySelector(
      'button[aria-label="Chế độ xem"][aria-haspopup="listbox"]',
    )
    expect(viewBtn).toBeTruthy()
    expect(viewBtn.getAttribute("aria-expanded")).toBe("false")

    act(() => {
      viewBtn.click()
    })
    expect(viewBtn.getAttribute("aria-expanded")).toBe("true")

    const monthOption = [...container.querySelectorAll('[role="option"]')].find(
      (opt) => opt.textContent.trim() === "Tháng",
    )
    expect(monthOption).toBeTruthy()
    act(() => {
      monthOption.click()
    })
    expect(onChangeView).toHaveBeenCalledWith("month")
    expect(viewBtn.getAttribute("aria-expanded")).toBe("false")

    act(() => {
      viewBtn.click()
    })
    expect(viewBtn.getAttribute("aria-expanded")).toBe("true")
    act(() => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      )
    })
    expect(viewBtn.getAttribute("aria-expanded")).toBe("false")

    expect(container.innerHTML).not.toMatch(/#362078|#3B1E7B/i)
    expect(container.innerHTML).toContain("dark:bg-[#1A1A1A]")
    expect(container.innerHTML).toContain("var(--cath-primary)")
    expect(container.innerHTML).toContain("var(--cath-red-accessible)")
  })
})
