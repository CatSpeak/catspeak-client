// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { formatInTimeZone } from "@/shared/utils/dateUtils"
import { translations } from "@/shared/i18n"
import SchedulePage from "./SchedulePage"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  sessions: [],
  classes: [],
  timeZone: "Asia/Ho_Chi_Minh",
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => vi.fn(),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "en", t: translations.en }),
}))

// Simulate Asia/Ho_Chi_Minh (+07:00) timezone behavior matching useTimezone.js:
// - ISO strings with 'T' convert from UTC -> +7h once.
// - Pre-localized HH:mm + YYYY-MM-DD strings would get double-shifted if passed!
vi.mock("@/shared/hooks/useTimezone", () => {
  const shiftUtcPlus7 = (iso) => {
    const d = new Date(iso)
    const shifted = new Date(d.getTime() + 7 * 60 * 60 * 1000)
    return {
      dateStr: shifted.toISOString().slice(0, 10),
      timeStr: shifted.toISOString().slice(11, 16),
    }
  }
  return {
    useTimezone: () => ({
      userTimeZone: mocks.timeZone,
      locale: "vi-VN",
      formatDate: (v) =>
        mocks.timeZone === "America/New_York"
          ? formatInTimeZone(
            v,
            "America/New_York",
            { year: "numeric", month: "2-digit", day: "2-digit" },
            "vi-VN",
          )
          : String(v || ""),
      formatDateMonth: () =>
        mocks.timeZone === "America/New_York" ? "11/08" : "10/08",
      formatScheduleTime: (timeStr, dateStr) => {
        if (typeof timeStr === "string" && timeStr.includes("T")) {
          return shiftUtcPlus7(timeStr).timeStr
        }
        if (dateStr && timeStr) {
          return shiftUtcPlus7(`${dateStr}T${timeStr}:00Z`).timeStr
        }
        return String(timeStr || "")
      },
      getZoneDateStr: (isoOrDate, timeStr) => {
        if (typeof isoOrDate === "string" && isoOrDate.includes("T")) {
          return shiftUtcPlus7(isoOrDate).dateStr
        }
        if (isoOrDate && timeStr) {
          return shiftUtcPlus7(`${isoOrDate}T${timeStr}:00Z`).dateStr
        }
        return String(isoOrDate || "")
      },
    }),
  }
})

vi.mock("@/store/api/coursesApi", () => ({
  useGetAllClassesQuery: () => ({
    currentData: { data: mocks.classes },
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: vi.fn(),
  }),
  useGetScheduleSessionsQuery: () => ({
    currentData: { data: mocks.sessions },
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: vi.fn(),
  }),
  useUpdateClassSessionMutation: () => [vi.fn(), { isLoading: false }],
  useCancelClassSessionMutation: () => [vi.fn(), { isLoading: false }],
}))

let root = null
const mount = () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(<SchedulePage />)
  })
  return container
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date("2026-08-10T01:00:00Z")) // 2026-08-10 08:00 local
  mocks.timeZone = "Asia/Ho_Chi_Minh"
  mocks.classes = [{ id: 1, name: "Lớp Giao Tiếp", status: "TEACHING", studentCount: 5 }]
  mocks.sessions = [
    {
      rawStartTime: "2026-08-10T02:00:00Z",
      rawEndTime: "2026-08-10T04:00:00Z",
      startTime: "09:00",
      endTime: "11:00",
      date: "2026-08-10",
      sessionNumber: 1,
      totalSessions: 10,
      class: { id: 1, name: "Lớp Giao Tiếp", status: "TEACHING" },
    },
    {
      rawStartTime: "2026-08-10T11:00:00Z",
      rawEndTime: "2026-08-10T13:00:00Z",
      startTime: "18:00",
      endTime: "20:00",
      date: "2026-08-10",
      sessionNumber: 2,
      totalSessions: 10,
      class: { id: 1, name: "Lớp Giao Tiếp", status: "TEACHING" },
    },
  ]
})

afterEach(() => {
  vi.useRealTimers()
  if (root) {
    act(() => root.unmount())
    root = null
  }
  document.body.innerHTML = ""
})

describe("BUG-09: SchedulePage avoids double +7h timezone conversion", () => {
  it("renders 09:00 - 11:00 and keeps 18:00 - 20:00 on 2026-08-10 without shifting to +14h or next day", () => {
    const container = mount()
    const html = container.innerHTML

    expect(html).toContain("09:00 - 11:00")
    expect(html).toContain("18:00 - 20:00")
    expect(html).not.toContain("16:00 - 18:00")
    expect(html).not.toContain("01:00 - 03:00")
  })

  it("renders pre-converted local YYYY-MM-DD dates without negative-UTC rollback under America/New_York", () => {
    vi.setSystemTime(new Date("2026-08-11T14:00:00Z")) // 10:00 EDT in America/New_York
    mocks.timeZone = "America/New_York"
    mocks.classes = [{ id: 2, name: "NYC PreConverted Class", status: "TEACHING", studentCount: 3 }]
    mocks.sessions = [
      {
        date: "2026-08-11",
        startTime: "09:00",
        endTime: "10:30",
        class: { id: 2, name: "NYC PreConverted Class", status: "TEACHING" },
      },
    ]

    const container = mount()
    const text = container.textContent

    expect(text).toContain("09:00 - 10:30")
    expect(text).toContain("11/08/2026")
    expect(text).not.toContain("10/08/2026")
  })

  it("renders UPCOMING pill for future TEACHING session, LIVE pill only inside [start-15m, end], and preserves M3A badges", () => {
    vi.setSystemTime(new Date("2026-08-10T01:00:00Z")) // 08:00 local (+07:00)
    mocks.timeZone = "Asia/Ho_Chi_Minh"
    mocks.classes = [
      { id: 10, name: "Live Session Class", status: "TEACHING", language: "ENGLISH", levels: ["B1"], studentCount: 4 },
      { id: 11, name: "Future Session Class", status: "TEACHING", language: "CHINESE", levels: ["HSK 3"], studentCount: 6 },
    ]
    mocks.sessions = [
      {
        rawStartTime: "2026-08-10T00:50:00Z", // 07:50 local (started 10m ago -> LIVE)
        rawEndTime: "2026-08-10T01:50:00Z",
        startTime: "07:50",
        endTime: "08:50",
        date: "2026-08-10",
        sessionNumber: 1,
        totalSessions: 10,
        class: { id: 10, name: "Live Session Class", status: "TEACHING", language: "ENGLISH" },
      },
      {
        rawStartTime: "2026-08-10T04:00:00Z", // 11:00 local (3h in future -> UPCOMING)
        rawEndTime: "2026-08-10T06:00:00Z",
        startTime: "11:00",
        endTime: "13:00",
        date: "2026-08-10",
        sessionNumber: 2,
        totalSessions: 10,
        class: { id: 11, name: "Future Session Class", status: "TEACHING", language: "CHINESE" },
      },
    ]

    const container = mount()
    const cards = Array.from(container.querySelectorAll("h4")).map((h) => h.closest("div"))
    const liveCard = cards.find((card) => card?.textContent?.includes("Live Session Class"))
    const futureCard = cards.find((card) => card?.textContent?.includes("Future Session Class"))

    expect(liveCard).toBeTruthy()
    expect(futureCard).toBeTruthy()
    expect(liveCard.textContent).toContain(translations.en.courses.liveStatus)
    expect(futureCard.textContent).toContain(translations.en.courses.upcomingStatus)
    expect(futureCard.textContent).not.toContain(translations.en.courses.liveStatus)
    expect(futureCard.textContent).not.toContain(translations.en.courses.teachingStatus)
    expect(futureCard.innerHTML).toContain("bg-amber-100 text-amber-900")
    expect(futureCard.textContent).toContain("HSK 3")
  })
})
