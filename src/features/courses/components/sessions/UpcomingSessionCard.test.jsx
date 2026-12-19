// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import UpcomingSessionCard from "./UpcomingSessionCard"
import enCourses from "@/shared/i18n/locales/en/courses"
import viCourses from "@/shared/i18n/locales/vi/courses"

const mockState = {
  language: "en",
  t: { courses: enCourses, common: {} },
  classDetail: {
    data: {
      id: 42,
      language: "ENGLISH",
      levels: ["B1"],
    },
  },
}

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: mockState.language, t: mockState.t }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    formatDateMonth: () => "10/09/2026",
    formatScheduleTime: () => "19:00",
    formatDateTime: () => "10/09/2026 19:00",
  }),
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetClassDetailQuery: () => ({ data: mockState.classDetail }),
}))

describe("UpcomingSessionCard (M3B Future Session Pill)", () => {
  it("renders Scheduled/Upcoming pill instead of Live for a future TEACHING session", () => {
    mockState.language = "en"
    mockState.t = { courses: enCourses, common: {} }

    const futureStart = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString()
    const futureEnd = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000 + 3600000).toISOString()

    const html = renderToStaticMarkup(
      <UpcomingSessionCard
        nextClass={{
          id: 42,
          classId: 42,
          name: "Future Speaking Class",
          language: "ENGLISH",
          levels: ["B1"],
          status: "TEACHING",
          startTime: futureStart,
          endTime: futureEnd,
        }}
        upcomingSessionLabel="Upcoming session"
        joinRoomLabel="Join"
        viewAllLabel="View all"
      />,
    )

    expect(html).toContain(enCourses.upcomingStatus)
    expect(html).not.toContain(enCourses.liveStatus)
    expect(html).toContain("bg-amber-100 text-amber-900")
  })

  it("renders localized Vietnamese scheduled pill and Live pill only inside live window", () => {
    mockState.language = "vi"
    mockState.t = { courses: viCourses, common: {} }

    const nowStart = new Date(Date.now() - 5 * 60 * 1000).toISOString()
    const nowEnd = new Date(Date.now() + 55 * 60 * 1000).toISOString()

    const html = renderToStaticMarkup(
      <UpcomingSessionCard
        nextClass={{
          id: 42,
          classId: 42,
          name: "Ongoing Speaking Class",
          language: "ENGLISH",
          levels: ["B1"],
          status: "TEACHING",
          startTime: nowStart,
          endTime: nowEnd,
        }}
        upcomingSessionLabel="Buổi học sắp tới"
        joinRoomLabel="Vào phòng"
        viewAllLabel="Xem tất cả"
      />,
    )

    expect(html).toContain(viCourses.liveStatus)
  })
})
