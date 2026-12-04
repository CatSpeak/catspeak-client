// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import UpcomingSessionsPanel from "./UpcomingSessionsPanel"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}))

vi.mock("../CourseStatusPill", () => ({
  default: ({ status }) => (
    <span data-testid="mock-status-pill" data-status={status}>
      {status}
    </span>
  ),
}))

describe("ISS-26: UpcomingSessionsPanel count pill", () => {
  it("uses dark text on the amber pill and can hold 2-3 digits", () => {
    const html = renderToStaticMarkup(
      <UpcomingSessionsPanel title="Upcoming Classes" count={12} sessions={[]} />,
    )

    expect(html).toContain("bg-[#EAB308]")
    expect(html).toContain("text-gray-950")
    expect(html).toContain("min-w-[20px]")
    expect(html).not.toContain("text-white text-[10px]")
    expect(html).toContain("text-gray-600 dark:text-gray-400")
  })

  it("renders unified language and >= 4.5:1 level badges on upcoming session cards", () => {
    const html = renderToStaticMarkup(
      <UpcomingSessionsPanel
        title="Upcoming Classes"
        count={1}
        sessions={[
          {
            id: 10,
            title: "HSK 3 Evening",
            language: "CHINESE",
            levels: ["HSK 3"],
            status: "TEACHING",
            time: "19:00",
            date: "01/09/2026",
          },
        ]}
      />,
    )

    expect(html).toContain("bg-amber-100 text-amber-900")
    expect(html).toContain("bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300")
    expect(html).toContain("whitespace-nowrap shrink-0")
  })

  it("uses sessionStatus for CourseStatusPill while keeping OPEN class status for viewClassLabel CTA", () => {
    const html = renderToStaticMarkup(
      <UpcomingSessionsPanel
        title="Upcoming Classes"
        count={1}
        viewClassLabel="View Class"
        joinRoomLabel="Join Room"
        sessions={[
          {
            id: 10,
            title: "HSK 3 Open Future",
            language: "CHINESE",
            levels: ["HSK 3"],
            status: "OPEN",
            sessionStatus: "UPCOMING",
            time: "19:00",
            date: "01/09/2026",
          },
        ]}
      />,
    )

    expect(html).toContain('data-status="UPCOMING"')
    expect(html).toContain("View Class")
    expect(html).not.toContain("Join Room")
    expect(html).toContain("bg-amber-100 text-amber-900")
  })
})
