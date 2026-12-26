// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import dayjs from "dayjs"
import { toast } from "react-hot-toast"
import {
  isPastSession,
  localSessionToUtcPayload,
} from "@/features/courses/components/calendar/sessionModalUtils"

const state = vi.hoisted(() => ({
  isTeacher: true,
  isLoading: false,
  userTimeZone: "Asia/Ho_Chi_Minh",
  eventByIdError: null,
  teacherScheduleSessions: { data: [] },
  studentScheduleSessions: { data: [] },
  myEvents: { occurrences: [] },
  registeredEvents: { occurrences: [] },
  studentRegisteredEvents: { occurrences: [] },
  savedEvents: { events: [] },
  saveBookmark: vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
  deleteBookmark: vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
  deleteEvent: vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
  cancelOccurrence: vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
  cancelRegistration: vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
  updateClassSession: vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
  cancelClassSession: vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
  createSharedLink: vi.fn(() => ({ unwrap: () => Promise.resolve({ shareLink: "https://catspeak.vn/s/abc" }) })),
  navigate: vi.fn(),
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => state.navigate,
}))

vi.mock("react-hot-toast", () => ({
  toast: { success: vi.fn(), error: vi.fn(), loading: vi.fn() },
}))

vi.mock("@/shared/context/AuthModalContext", () => ({
  useAuthModal: () => ({ openAuthModal: vi.fn() }),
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
      userTimeZone: state.userTimeZone,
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
  useUpdateClassSessionMutation: () => [state.updateClassSession, { isLoading: false }],
  useCancelClassSessionMutation: () => [state.cancelClassSession, { isLoading: false }],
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
  useSaveEventBookmarkMutation: () => [state.saveBookmark, { isLoading: false }],
  useDeleteEventBookmarkMutation: () => [state.deleteBookmark, { isLoading: false }],
  useDeleteEventMutation: () => [state.deleteEvent, { isLoading: false }],
  useCancelEventOccurrenceMutation: () => [state.cancelOccurrence, { isLoading: false }],
  useCancelRegistrationMutation: () => [state.cancelRegistration, { isLoading: false }],
  useRegisterForEventMutation: () => [vi.fn(), { isLoading: false }],
  useCreateSharedLinkMutation: () => [state.createSharedLink, { isLoading: false }],
  useGetEventByIdQuery: (id, opts) => ({
    data: !opts?.skip && id && !state.eventByIdError ? { id, title: `Fetched #${id}` } : null,
    isLoading: false,
    isFetching: false,
    error: !opts?.skip && id ? state.eventByIdError : null,
  }),
  useGetEventOccurrenceByIdQuery: () => ({ data: null, isLoading: false, isFetching: false }),
  useGetSharedEventQuery: () => ({ data: null, isLoading: false, isFetching: false }),
  useGetOccurrenceRegistrationsQuery: () => ({ data: { registers: [{ accountId: 9, fullName: "Tester", username: "tester" }] }, isLoading: false }),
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
  vi.clearAllMocks()
  state.isTeacher = true
  state.isLoading = false
  state.userTimeZone = "Asia/Ho_Chi_Minh"
  state.eventByIdError = null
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

  it("opens Month Day-List drill-down, navigates back, resets on viewType switch, and closes on Escape", () => {
    state.myEvents = {
      occurrences: [
        {
          id: 901,
          eventId: 90,
          title: "Panel Drilldown Event",
          startTime: "2026-05-06T08:00:00Z",
          endTime: "2026-05-06T09:30:00Z",
          creatorName: "Minh",
          creatorIsTeacher: true,
        },
      ],
    }

    renderView({ viewType: "month" })
    expect(container.textContent).not.toContain("Lịch trình sự kiện ngày")

    const monthGrid = container.querySelector(".grid.grid-cols-7.auto-rows-fr")
    const may6DayBtn = monthGrid.querySelector('button[aria-label="Chọn ngày 2026-05-06"]')
    act(() => may6DayBtn.click())

    const aside = container.querySelector("aside")
    expect(aside).toBeTruthy()
    expect(aside.textContent).toContain("Panel Drilldown Event")

    const openDetailBtn = aside.querySelector('button[aria-label*="Panel Drilldown Event"]')
    act(() => openDetailBtn.click())

    expect(aside.querySelector('button[aria-label="Quay lại"]')).toBeTruthy()
    expect(aside.textContent).toContain("Minh")
    expect(aside.textContent).toContain("Giáo viên")

    act(() => {
      aside.querySelector('button[aria-label="Quay lại"]').click()
    })
    expect(aside.querySelector('button[aria-label="Quay lại"]')).toBeNull()
    expect(aside.textContent).toContain("Panel Drilldown Event")

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
    })
    expect(container.querySelector("aside")).toBeNull()

    act(() => may6DayBtn.click())
    expect(container.querySelector("aside")).toBeTruthy()

    renderView({ viewType: "week" })
    expect(container.querySelector("aside")).toBeNull()
  })

  it("wires contextual delete, cancel registration, share, and view-full actions from Detail Panel", async () => {
    state.myEvents = {
      occurrences: [
        {
          id: 801,
          eventId: 80,
          title: "Owned Deletable Event",
          startTime: "2026-05-06T08:00:00Z",
          endTime: "2026-05-06T09:00:00Z",
        },
      ],
    }

    renderView({ viewType: "week" })
    const ownedBlock = container.querySelector('button[aria-label*="Owned Deletable Event"]')
    act(() => ownedBlock.click())

    const aside = container.querySelector("aside")
    expect(aside).toBeTruthy()
    expect(aside.querySelector('button[aria-label="Quay lại"]')).toBeNull()

    const deleteBtn = [...aside.querySelectorAll("button")].find(
      (b) => b.textContent.trim() === "Xóa sự kiện",
    )
    expect(deleteBtn).toBeTruthy()
    act(() => deleteBtn.click())

    const confirmDialog = container.querySelector('[role="dialog"]')
    expect(confirmDialog.textContent).toContain("Xóa sự kiện này?")
    const confirmBtn = [...confirmDialog.querySelectorAll("button")].find(
      (b) => b.textContent.trim() === "Xóa",
    )
    await act(async () => {
      confirmBtn.click()
      await Promise.resolve()
    })

    expect(state.deleteEvent).toHaveBeenCalledWith(80)
    expect(container.querySelector("aside")).toBeNull()
  })

  it("wires Edit->EventFetcher, RegistrationsModal, ShareEventModal, EventDetailModal, and CancelRegistrationModal", async () => {
    state.myEvents = {
      occurrences: [
        {
          id: 810,
          eventId: 81,
          title: "Owned Full Action Event",
          startTime: "2026-05-06T08:00:00Z",
          endTime: "2026-05-06T09:00:00Z",
        },
      ],
    }
    state.registeredEvents = {
      occurrences: [
        {
          id: 820,
          eventId: 82,
          title: "Registered Cancelable Event",
          startTime: "2026-05-07T08:00:00Z",
          endTime: "2026-05-07T09:00:00Z",
          registrationStatus: "CONFIRMED",
        },
      ],
    }

    renderView({ viewType: "week" })
    act(() => container.querySelector('button[aria-label*="Owned Full Action Event"]').click())

    const clickAsideBtn = (label) => {
      const liveAside = container.querySelector("aside")
      expect(liveAside).toBeTruthy()
      const btn = [...liveAside.querySelectorAll("button")].find(
        (b) => b.textContent.trim() === label || b.getAttribute("aria-label") === label,
      )
      expect(btn, label).toBeTruthy()
      act(() => btn.click())
    }

    clickAsideBtn("Chỉnh sửa")
    expect(state.navigate).toHaveBeenCalledWith("/workspace/events/create", {
      state: { editEvent: { id: 81, title: "Fetched #81" }, from: "/" },
    })

    clickAsideBtn("Xem danh sách đăng ký")
    expect(container.textContent).toContain("Tester")
    clickAsideBtn("Chia sẻ")
    expect(container.querySelector('input[value*="occurrenceId=810"]')).toBeTruthy()
    clickAsideBtn("Xem đầy đủ")
    expect(container.textContent).toContain("Fetched #81")

    act(() => container.querySelector('button[aria-label*="Registered Cancelable Event"]').click())
    clickAsideBtn("Hủy đăng ký")
    const cancelDialog = [...container.querySelectorAll('[role="dialog"]')].find((d) =>
      d.textContent.includes("Hủy đăng ký sự kiện?"),
    )
    expect(cancelDialog).toBeTruthy()
    const confirmCancelBtn = [...cancelDialog.querySelectorAll("button")].find(
      (b) => b.textContent.trim() === "Hủy đăng ký",
    )
    await act(async () => {
      confirmCancelBtn.click()
      await Promise.resolve()
    })
    expect(state.cancelRegistration).toHaveBeenCalledWith({
      eventId: 82,
      occurrenceId: 820,
      cancellationReason: "",
    })
    expect(container.querySelector("aside")).toBeNull()
  })

  it("cancels flattened recurring single occurrence (not series) for delete and registration cancel", async () => {
    state.myEvents = {
      occurrences: [
        { id: 101, eventId: 10, recurringEventId: 10, isRecurringGroup: false, occurrenceId: 101, title: "Owned Series Occ", startTime: "2026-05-06T08:00:00Z", endTime: "2026-05-06T09:00:00Z" },
      ],
    }
    state.registeredEvents = {
      occurrences: [
        { id: 202, eventId: 20, recurringEventId: 20, isRecurringGroup: false, occurrenceId: 202, title: "Reg Series Occ", startTime: "2026-05-07T08:00:00Z", endTime: "2026-05-07T09:00:00Z", registrationStatus: "CONFIRMED" },
      ],
    }

    renderView({ viewType: "week" })
    act(() => container.querySelector('button[aria-label*="Owned Series Occ"]').click())
    const aside1 = container.querySelector("aside")
    const cancelOccBtn = [...aside1.querySelectorAll("button")].find((b) => b.textContent.trim() === "Hủy buổi")
    expect(cancelOccBtn).toBeTruthy()
    act(() => cancelOccBtn.click())

    const confirmDialog = container.querySelector('[role="dialog"]')
    const confirmOccBtn = [...confirmDialog.querySelectorAll("button")].find((b) => b.textContent.trim() === "Hủy buổi")
    await act(async () => {
      confirmOccBtn.click()
      await Promise.resolve()
    })
    expect(state.cancelOccurrence).toHaveBeenCalledWith({ eventId: 10, occurrenceId: 101 })
    expect(state.deleteEvent).not.toHaveBeenCalled()

    act(() => container.querySelector('button[aria-label*="Reg Series Occ"]').click())
    const aside2 = container.querySelector("aside")
    const cancelRegBtn = [...aside2.querySelectorAll("button")].find((b) => b.textContent.trim() === "Hủy đăng ký")
    act(() => cancelRegBtn.click())

    const cancelDialog = [...container.querySelectorAll('[role="dialog"]')].find((d) => d.textContent.includes("Hủy đăng ký sự kiện?"))
    expect(cancelDialog).toBeTruthy()
    const confirmRegBtn = [...cancelDialog.querySelectorAll("button")].find((b) => b.textContent.trim() === "Hủy đăng ký")
    await act(async () => {
      confirmRegBtn.click()
      await Promise.resolve()
    })
    expect(state.cancelRegistration).toHaveBeenCalledWith({
      eventId: 20,
      occurrenceId: 202,
      cancellationReason: "",
    })
  })

  it("shows error toast on EventFetcher failure and closes stale detail panel when event disappears", () => {
    state.myEvents = {
      occurrences: [
        { id: 910, eventId: 91, title: "Vanishing Event", startTime: "2026-05-06T08:00:00Z", endTime: "2026-05-06T09:00:00Z" },
      ],
    }
    state.eventByIdError = { data: { message: "Load failed" } }

    renderView({ viewType: "week" })
    act(() => container.querySelector('button[aria-label*="Vanishing Event"]').click())
    expect(container.querySelector("aside")).toBeTruthy()

    const editBtn = [...container.querySelectorAll("aside button")].find((b) => b.textContent.trim() === "Chỉnh sửa")
    act(() => editBtn.click())
    expect(toast.error).toHaveBeenCalledWith("Load failed")

    state.myEvents = { occurrences: [] }
    renderView({ viewType: "week" })
    expect(container.querySelector("aside")).toBeNull()
  })

  it("preserves optimistic bookmark state across side panel close/reopen and returns to day-list if stale detail came from day-list", async () => {
    state.savedEvents = {
      events: [
        { eventId: 95, occurrenceId: 950, title: "Bookmark Persist Event", startTime: "2026-05-06T08:00:00Z", endTime: "2026-05-06T09:00:00Z" },
      ],
    }

    renderView({ viewType: "month" })
    const monthGrid = container.querySelector(".grid.grid-cols-7.auto-rows-fr")
    act(() => monthGrid.querySelector('button[aria-label="Chọn ngày 2026-05-06"]').click())
    act(() => container.querySelector('aside button[aria-label*="Bookmark Persist Event"]').click())

    const toggleBtn = container.querySelector('aside button[aria-label="Bỏ lưu sự kiện"]')
    expect(toggleBtn).toBeTruthy()
    await act(async () => {
      toggleBtn.click()
      await Promise.resolve()
    })
    expect(state.deleteBookmark).toHaveBeenCalledWith(95)

    act(() => container.querySelector('aside button[aria-label="Đóng chi tiết"]').click())
    expect(container.querySelector("aside")).toBeNull()

    act(() => monthGrid.querySelector('button[aria-label="Chọn ngày 2026-05-06"]').click())
    act(() => container.querySelector('aside button[aria-label*="Bookmark Persist Event"]').click())
    expect(container.querySelector('aside button[aria-label="Lưu sự kiện"]')).toBeTruthy()

    state.savedEvents = { events: [] }
    renderView({ viewType: "month" })
    expect(container.querySelector("aside")).toBeTruthy()
    expect(container.querySelector('aside button[aria-label="Quay lại"]')).toBeNull()
  })

  it("renders 'Xem lớp học' for both teaching and student schedules, and opens ClassSessionDetailModal strictly for teaching schedules with raw ISO converted in userTimeZone", () => {
    state.userTimeZone = "Asia/Tokyo"
    state.teacherScheduleSessions = {
      data: [
        {
          id: 501,
          sessionNumber: 3,
          totalSessions: 12,
          rawStartTime: "2030-05-06T08:00:00Z",
          rawEndTime: "2030-05-06T09:30:00Z",
          startTime: "08:00",
          endTime: "09:30",
          date: "2030-05-06",
          class: { id: 10, name: "Teaching Future Class", language: "en" },
        },
      ],
    }
    state.studentScheduleSessions = {
      data: [
        {
          id: 601,
          sessionNumber: 4,
          totalSessions: 12,
          rawStartTime: "2030-05-06T10:00:00Z",
          rawEndTime: "2030-05-06T11:30:00Z",
          startTime: "10:00",
          endTime: "11:30",
          date: "2030-05-06",
          class: { id: 20, name: "Student Future Class", language: "ja" },
        },
      ],
    }

    renderView({ date: "2030-05-06", viewType: "week" })

    // Student schedule: shows "Xem lớp học" (/workspace/learning/class/20), NEVER "Quản lý buổi học"
    act(() => container.querySelector('button[aria-label*="Student Future Class"]').click())
    const studentAside = container.querySelector("aside")
    expect(studentAside).toBeTruthy()
    expect(studentAside.querySelector('a[href="/workspace/learning/class/20"]')).toBeTruthy()
    expect(
      [...studentAside.querySelectorAll("button")].find(
        (b) => b.textContent.trim() === "Quản lý buổi học",
      ),
    ).toBeUndefined()
    expect(container.querySelector('[data-testid="class-session-detail"]')).toBeNull()

    // Teaching schedule: shows "Xem lớp học" (/workspace/courses/class/10) + opens ClassSessionDetailModal in Asia/Tokyo (UTC+9 -> 17:00 - 18:30)
    act(() => container.querySelector('button[aria-label*="Teaching Future Class"]').click())
    const teacherAside = container.querySelector("aside")
    expect(teacherAside.querySelector('a[href="/workspace/courses/class/10"]')).toBeTruthy()
    const manageBtn = [...teacherAside.querySelectorAll("button")].find(
      (b) => b.textContent.trim() === "Quản lý buổi học",
    )
    expect(manageBtn).toBeTruthy()
    expect(manageBtn.disabled).toBe(false)

    act(() => manageBtn.click())
    const modal = container.querySelector('[data-testid="class-session-detail"]')
    expect(modal).toBeTruthy()
    expect(modal.textContent).toContain("Teaching Future Class")
    expect(modal.textContent).toContain("2030-05-06")
    expect(modal.textContent).toContain("17:00 - 18:30")

    // Edit & Cancel actions are unlocked for future session
    const dialog = modal.closest('[role="dialog"]')
    expect(
      [...dialog.querySelectorAll("button")].find((b) => b.textContent.trim() === "Chỉnh sửa"),
    ).toBeTruthy()
    expect(
      [...dialog.querySelectorAll("button")].find((b) => b.textContent.trim() === "Hủy buổi"),
    ).toBeTruthy()
  })

  it("locks 'Quản lý buổi học' when teaching session has already started or is in the past (start <= now)", () => {
    const startedAt = new Date(Date.now() - 10 * 60 * 1000).toISOString()
    const endsAt = new Date(Date.now() + 50 * 60 * 1000).toISOString()
    const todayStr = startedAt.slice(0, 10)

    state.teacherScheduleSessions = {
      data: [
        {
          id: 701,
          sessionNumber: 1,
          totalSessions: 8,
          rawStartTime: startedAt,
          rawEndTime: endsAt,
          startTime: startedAt,
          endTime: endsAt,
          class: { id: 30, name: "In Progress Class", language: "en" },
        },
      ],
    }

    renderView({ date: todayStr, viewType: "week" })
    act(() => container.querySelector('button[aria-label*="In Progress Class"]').click())

    const aside = container.querySelector("aside")
    const manageBtn = [...aside.querySelectorAll("button")].find(
      (b) => b.textContent.trim() === "Quản lý buổi học",
    )
    expect(manageBtn).toBeTruthy()
    expect(manageBtn.disabled).toBe(true)
    expect(container.querySelector('[data-testid="class-session-detail"]')).toBeNull()

    // Timezone-aware UTC conversion & start <= now boundary check
    expect(
      localSessionToUtcPayload("2030-05-06", "17:00", "18:30", "Asia/Tokyo"),
    ).toEqual({
      newDate: "2030-05-06",
      newStartTime: "08:00",
      newEndTime: "09:30",
    })
    expect(
      localSessionToUtcPayload("2030-05-06", "01:00", "02:30", "Asia/Ho_Chi_Minh"),
    ).toEqual({
      newDate: "2030-05-05",
      newStartTime: "18:00",
      newEndTime: "19:30",
    })

    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(Date.parse("2030-05-06T08:00:00Z"))
    try {
      expect(
        isPastSession({ rawStartTime: "2030-05-06T08:00:00Z" }, "Asia/Tokyo"),
      ).toBe(true)
      expect(
        isPastSession({ rawStartTime: "2030-05-06T08:00:01Z" }, "Asia/Tokyo"),
      ).toBe(false)
    } finally {
      nowSpy.mockRestore()
    }
  })
})
