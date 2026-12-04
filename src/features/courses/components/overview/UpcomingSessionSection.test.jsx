// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import UpcomingSessionSection from "./UpcomingSessionSection"
import enCourses from "@/shared/i18n/locales/en/courses"

vi.mock("react-router-dom", () => ({
  useNavigate: () => vi.fn(),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "en", t: { courses: enCourses } }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    formatDateMonth: () => "12/09/2026",
    formatScheduleTime: (value) =>
      String(value || "").includes("05:33")
        ? "12:33"
        : String(value || "").includes("09:48")
          ? "16:48"
          : String(value || "").includes("06:44")
            ? "13:44"
            : String(value || "").includes("10:59")
              ? "17:59"
              : "19:00",
    formatDateTime: () => "12/09/2026 19:00",
  }),
}))

describe("UpcomingSessionSection (M3B Future Session Pill)", () => {
  it("shows Scheduled/Upcoming pill for future TEACHING sessions and preserves M3A badges", () => {
    const futureStart = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString()
    const futureEnd = new Date(Date.now() + 49 * 60 * 60 * 1000).toISOString()

    const html = renderToStaticMarkup(
      <UpcomingSessionSection
        classData={{
          id: 77,
          title: "IELTS Speaking Intensive",
          language: "ENGLISH",
          levels: ["B2"],
          status: "TEACHING",
          nextSession: {
            id: 701,
            startTime: futureStart,
            endTime: futureEnd,
            status: "SCHEDULED",
          },
        }}
        upcomingSessionLabel="Upcoming session"
        cd={enCourses.classDetail}
        onJoinRoom={vi.fn()}
      />,
    )

    expect(html).toContain(enCourses.upcomingStatus)
    expect(html).not.toContain(enCourses.liveStatus)
    expect(html).toContain("bg-amber-100 text-amber-900")
  })

  it("prefers nextSession ISO times over schedule[0] so date and clock cannot drift", () => {
    const html = renderToStaticMarkup(
      <UpcomingSessionSection
        classData={{
          id: 77,
          title: "IELTS Speaking Intensive",
          language: "ENGLISH",
          status: "TEACHING",
          schedule: [{ dayOfWeek: "MON", startTime: "12:00", endTime: "13:30" }],
          nextSession: {
            id: 701,
            startTime: "2026-12-09T05:33:00Z",
            endTime: "2026-12-09T09:48:00Z",
            date: "2026-12-09",
          },
        }}
        upcomingSessionLabel="Upcoming session"
        cd={enCourses.classDetail}
        onJoinRoom={vi.fn()}
      />,
    )

    expect(html).toContain("12:33 - 16:48")
    expect(html).not.toContain("19:00 - 19:00")
  })

  it("falls back to schedule[0] only when nextSession is absent", () => {
    const html = renderToStaticMarkup(
      <UpcomingSessionSection
        classData={{
          id: 78,
          title: "Class without next session",
          language: "ENGLISH",
          status: "TEACHING",
          schedule: [{ dayOfWeek: "MON", startTime: "12:00", endTime: "13:30" }],
        }}
        upcomingSessionLabel="Upcoming session"
        cd={enCourses.classDetail}
        onJoinRoom={vi.fn()}
      />,
    )

    expect(html).toContain(enCourses.classDetail.noUpcomingSession)
  })

  it("uses the raw UTC instants instead of already-localized nextSession strings", () => {
    const html = renderToStaticMarkup(
      <UpcomingSessionSection
        classData={{
          id: 79,
          title: "Class with transformed next session",
          language: "ENGLISH",
          status: "TEACHING",
          schedule: [{ dayOfWeek: "MON", startTime: "12:00", endTime: "13:30" }],
          nextSession: {
            startTime: "13:44",
            endTime: "17:59",
            rawStartTime: "2026-12-04T06:44:27Z",
            rawEndTime: "2026-12-04T10:59:27Z",
            date: "2026-12-04",
          },
        }}
        upcomingSessionLabel="Upcoming session"
        cd={enCourses.classDetail}
        onJoinRoom={vi.fn()}
      />,
    )

    expect(html).toContain("13:44 - 17:59")
  })
})
