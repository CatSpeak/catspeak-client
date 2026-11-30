import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import DayScheduleEventDetail from "./DayScheduleEventDetail"

vi.mock("react-router-dom", () => ({
  useNavigate: () => vi.fn(),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "vi",
    t: {
      calendar: {
        event: "Sự kiện",
        postedBy: "Được tạo bởi",
        ticketPrice: "Giá cả",
        free: "Miễn phí",
      },
    },
  }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ userTimeZone: "UTC" }),
}))

vi.mock("@/shared/hooks/useScrollLock", () => ({
  default: () => {},
}))

vi.mock("@/shared/hooks/useMediaQuery", () => ({
  default: () => true,
}))

vi.mock("@/features/auth/hooks/useAuth", () => ({
  useAuth: () => ({ user: null }),
}))

vi.mock("../EventDetailModal/EventDetailFooter", () => ({
  default: () => null,
}))

vi.mock("../EventDetailModal/SharePopover", () => ({
  default: () => null,
}))

describe("DayScheduleEventDetail desktop z-index", () => {
  it("drops below the header on desktop and localizes the event time", () => {
    const html = renderToStaticMarkup(
      <DayScheduleEventDetail
        selectedEvent={{
          title: "Sự kiện",
          isOnline: true,
          startTime: "2026-11-19T09:30:00Z",
          endTime: "2026-11-19T11:00:00Z",
          timezone: "UTC",
          languageCommunity: "vi",
        }}
        fullEvent={null}
        onClose={() => {}}
        onActionComplete={() => {}}
        cal={{ event: "Sự kiện" }}
      />,
    )

    expect(html).toContain("z-50 lg:z-auto")
    expect(html).toContain("19/11/2026, 09:30")
    expect(html).toContain("19/11/2026, 11:00")
  })
})
