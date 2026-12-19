// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import UpcomingClassesSection from "./UpcomingClassesSection"
import enCourses from "@/shared/i18n/locales/en/courses"

const mocks = vi.hoisted(() => ({
  sessions: [],
  classes: [],
}))

vi.mock("react-router-dom", () => ({
  useNavigate: () => vi.fn(),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "en", t: { courses: enCourses, common: {} } }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    formatDateMonth: () => "14/09/2026",
    formatScheduleTime: () => "19:00",
    formatDateTime: () => "14/09/2026 19:00",
  }),
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetTeacherScheduleSessionsLeftQuery: () => ({
    data: { data: mocks.sessions },
    isLoading: false,
  }),
  useGetAllClassesQuery: () => ({
    data: { data: mocks.classes },
    isLoading: false,
  }),
  useGetClassDetailQuery: () => ({
    data: { data: { id: 9, language: "ENGLISH", levels: ["A2"] } },
  }),
}))

describe("UpcomingClassesSection (M3B Future Pill + Duplicate Key + Shadow + Badges)", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  it("renders multiple sessions for the same class id without duplicate-key console errors, no shadow-xs, M3A badges, and UPCOMING pill", () => {
    const futureA = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString()
    const futureB = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString()

    mocks.classes = [
      { id: 9, name: "Class Nine", language: "ENGLISH", levels: ["A2"], status: "TEACHING" },
    ]
    mocks.sessions = [
      {
        id: 101,
        sessionNumber: 1,
        startTime: futureA,
        endTime: futureA,
        status: "TEACHING",
        class: { id: 9, name: "Class Nine", language: "ENGLISH", levels: ["A2"], status: "TEACHING" },
      },
      {
        id: 102,
        sessionNumber: 2,
        startTime: futureB,
        endTime: futureB,
        status: "TEACHING",
        class: { id: 9, name: "Class Nine", language: "ENGLISH", levels: ["A2"], status: "TEACHING" },
      },
    ]

    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    act(() => {
      root.render(<UpcomingClassesSection />)
    })

    const keyErrors = errorSpy.mock.calls.filter((call) =>
      String(call[0] || "").toLowerCase().includes("same key"),
    )
    errorSpy.mockRestore()

    expect(keyErrors).toEqual([])
    expect(container.innerHTML).not.toContain("shadow-xs")
    expect(container.textContent).toContain(enCourses.upcomingStatus)
    expect(container.textContent).not.toContain(enCourses.liveStatus)
    expect(container.innerHTML).toContain("bg-amber-100 text-amber-900")
  })
})
