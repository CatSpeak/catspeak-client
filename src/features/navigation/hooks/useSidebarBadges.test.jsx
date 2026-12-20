// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({
  options: {},
  eventArgs: {},
  vocab: { data: undefined, isError: false },
  recordings: { data: undefined, isError: false },
  points: { data: undefined, isError: false },
  rooms: { data: undefined, isError: false },
  studentSchedule: { data: undefined, isError: false },
  teacherSchedule: { data: undefined, isError: false },
  studentEvents: { data: undefined, isError: false },
  teacherEvents: { data: undefined, isError: false },
  usage: { data: undefined, isError: false },
  profile: { data: undefined, isError: false },
}))

vi.mock("@/store/api/interactiveScriptApi", () => ({
  useGetVocabulariesQuery: (_arg, options) => {
    state.options.vocab = options
    return state.vocab
  },
}))

vi.mock("@/store/api/recordingsApi", () => ({
  useGetMyRecordingsQuery: (_arg, options) => {
    state.options.recordings = options
    return state.recordings
  },
}))

vi.mock("@/features/points-and-offers/api/pointApi", () => ({
  useGetPointsOverviewQuery: (_arg, options) => {
    state.options.points = options
    return state.points
  },
}))

vi.mock("@/store/api/roomsApi", () => ({
  useGetMyRoomsQuery: (_arg, options) => {
    state.options.rooms = options
    return state.rooms
  },
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetStudentScheduleSessionsQuery: (_arg, options) => {
    state.options.studentSchedule = options
    return state.studentSchedule
  },
  useGetScheduleSessionsQuery: (_arg, options) => {
    state.options.teacherSchedule = options
    return state.teacherSchedule
  },
}))

vi.mock("@/store/api/eventsApi", () => ({
  useGetStudentRegisteredEventsQuery: (arg, options) => {
    state.options.studentEvents = options
    state.eventArgs.studentEvents = arg
    return state.studentEvents
  },
  useGetRegisteredEventsQuery: (arg, options) => {
    state.options.teacherEvents = options
    state.eventArgs.teacherEvents = arg
    return state.teacherEvents
  },
}))

vi.mock("@/store/api/plansApi", () => ({
  useGetMyUsageQuery: (_arg, options) => {
    state.options.usage = options
    return state.usage
  },
}))

vi.mock("@/store/api/userApi", () => ({
  useGetUserProfileQuery: (_arg, options) => {
    state.options.profile = options
    return state.profile
  },
}))

import { useSidebarBadges } from "./useSidebarBadges"

const ALL_OPTION_KEYS = [
  "vocab",
  "recordings",
  "points",
  "rooms",
  "studentSchedule",
  "teacherSchedule",
  "studentEvents",
  "teacherEvents",
  "usage",
  "profile",
]

const Probe = (props) => {
  const badges = useSidebarBadges(props)
  return (
    <div>
      {Object.entries(badges).map(([key, value]) => (
        <span key={key} data-probe={key}>
          {value === null ? "null" : String(value)}
        </span>
      ))}
    </div>
  )
}

const read = (name) =>
  document.querySelector(`[data-probe="${name}"]`)?.textContent

let container
let root

const render = (props) => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(<Probe {...props} />)
  })
}

beforeEach(() => {
  state.options = {}
  state.eventArgs = {}
  Object.assign(state, {
    vocab: { data: undefined, isError: false },
    recordings: { data: undefined, isError: false },
    points: { data: undefined, isError: false },
    rooms: { data: undefined, isError: false },
    studentSchedule: { data: undefined, isError: false },
    teacherSchedule: { data: undefined, isError: false },
    studentEvents: { data: undefined, isError: false },
    teacherEvents: { data: undefined, isError: false },
    usage: { data: undefined, isError: false },
    profile: { data: undefined, isError: false },
  })
})

afterEach(() => {
  act(() => root?.unmount())
  document.body.innerHTML = ""
})

describe("useSidebarBadges guest safety", () => {
  it("skips every private query for guests", () => {
    render({ isAuthenticated: false, isTeacher: false })

    for (const key of ALL_OPTION_KEYS) {
      expect(state.options[key], key).toEqual({ skip: true })
    }
    expect(read("vocabCount")).toBe("null")
    expect(read("recordingsCount")).toBe("null")
    expect(read("pointsBalance")).toBe("null")
    expect(read("hasActiveRoom")).toBe("false")
    expect(read("hasUpcomingCalendar")).toBe("false")
    expect(read("isOnline")).toBe("false")
  })

  it("does not request teacher-only queries for Students", () => {
    render({ isAuthenticated: true, isTeacher: false })

    expect(state.options.vocab).toEqual({ skip: false })
    expect(state.options.teacherSchedule).toEqual({ skip: true })
    expect(state.options.teacherEvents).toEqual({ skip: true })
  })
})

describe("useSidebarBadges derivation and fail-silent behaviour", () => {
  it("derives counts, balance, active room and pro status", () => {
    state.vocab = { data: { items: [{ id: 1 }, { id: 2 }, { id: 3 }] }, isError: false }
    state.recordings = { data: [], isError: false }
    state.points = { data: { balance: 1240 }, isError: false }
    state.rooms = {
      data: { data: { items: [{ status: "Active" }] } },
      isError: false,
    }
    state.usage = { data: { data: { isPro: true } }, isError: false }

    render({ isAuthenticated: true, isTeacher: true })

    expect(read("vocabCount")).toBe("3")
    expect(read("recordingsCount")).toBe("0")
    expect(read("pointsBalance")).toBe("1240")
    expect(read("hasActiveRoom")).toBe("true")
    expect(read("isPro")).toBe("true")
    expect(read("isOnline")).toBe("true")
  })

  it("hides only the failing badge and keeps the rest", () => {
    state.vocab = { data: undefined, isError: true }
    state.recordings = { data: [{ recordingId: 1 }], isError: false }
    state.points = { data: { balance: 50 }, isError: false }
    state.profile = { data: { data: { tier: "pro" } }, isError: false }

    render({ isAuthenticated: true, isTeacher: false })

    expect(read("vocabCount")).toBe("null")
    expect(read("recordingsCount")).toBe("1")
    expect(read("pointsBalance")).toBe("50")
    expect(read("isPro")).toBe("true")
  })

  it("prefers usage.isPro over a stale profile tier", () => {
    state.usage = { data: { data: { isPro: false } }, isError: false }
    state.profile = { data: { data: { tier: "PRO" } }, isError: false }

    render({ isAuthenticated: true, isTeacher: false })

    expect(read("isPro")).toBe("false")
  })

  it("falls back to a top-level usage.isPro flag", () => {
    state.usage = { data: { data: {}, isPro: true }, isError: false }

    render({ isAuthenticated: true, isTeacher: false })

    expect(read("isPro")).toBe("true")
  })
})

describe("useSidebarBadges upcoming calendar indicator", () => {
  const hoursFromNow = (hours) =>
    new Date(Date.now() + hours * 60 * 60 * 1000).toISOString()

  it("lights up for a schedule session inside the 72h window", () => {
    state.studentSchedule = {
      data: { data: [{ startTime: hoursFromNow(5) }] },
      isError: false,
    }

    render({ isAuthenticated: true, isTeacher: false })

    expect(read("hasUpcomingCalendar")).toBe("true")
  })

  it("ignores cancelled entries and entries beyond 72h", () => {
    state.studentEvents = {
      data: {
        occurrences: [
          { startTime: hoursFromNow(2), status: "Cancelled" },
          { startTime: hoursFromNow(100) },
        ],
      },
      isError: false,
    }

    render({ isAuthenticated: true, isTeacher: false })

    expect(read("hasUpcomingCalendar")).toBe("false")
  })

  it("queries registered events without includeWaitlisted (CONFIRMED-only)", () => {
    render({ isAuthenticated: true, isTeacher: true })

    expect(state.eventArgs.studentEvents?.includeWaitlisted).not.toBe(true)
    expect(state.eventArgs.teacherEvents?.includeWaitlisted).not.toBe(true)
  })

  it("reads nested sub-occurrences", () => {
    state.teacherEvents = {
      data: {
        occurrences: [
          {
            isRecurringGroup: true,
            subOccurrences: [{ startTime: hoursFromNow(10) }],
          },
        ],
      },
      isError: false,
    }

    render({ isAuthenticated: true, isTeacher: true })

    expect(read("hasUpcomingCalendar")).toBe("true")
  })
})

describe("useSidebarBadges online status", () => {
  it("reacts to browser online/offline events", () => {
    render({ isAuthenticated: true, isTeacher: false })

    act(() => {
      window.dispatchEvent(new Event("offline"))
    })
    expect(read("isOnline")).toBe("false")

    act(() => {
      window.dispatchEvent(new Event("online"))
    })
    expect(read("isOnline")).toBe("true")
  })
})
