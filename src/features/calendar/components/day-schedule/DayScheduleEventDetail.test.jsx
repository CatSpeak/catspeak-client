// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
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

describe("DayScheduleEventDetail thumbnail sanitization & onError fallback", () => {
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

  it("blocks unsafe thumbnailUrl, falls back to No Image on error, and resets when URL changes", () => {
    act(() => {
      root.render(
        <DayScheduleEventDetail
          selectedEvent={{
            id: 1,
            title: "Unsafe Thumb Event",
            thumbnailUrl: "javascript:alert(1)",
          }}
          onClose={vi.fn()}
        />,
      )
    })
    expect(container.querySelector("img")).toBeNull()
    expect(container.textContent).toContain("No Image")

    act(() => {
      root.render(
        <DayScheduleEventDetail
          selectedEvent={{
            id: 1,
            title: "Broken Thumb Event",
            thumbnailUrl: "https://cdn.example.com/ev1.png",
          }}
          onClose={vi.fn()}
        />,
      )
    })
    const img1 = container.querySelector("img")
    expect(img1?.getAttribute("src")).toBe("https://cdn.example.com/ev1.png")

    act(() => {
      img1.dispatchEvent(new Event("error"))
    })
    expect(container.querySelector("img")).toBeNull()
    expect(container.textContent).toContain("No Image")

    act(() => {
      root.render(
        <DayScheduleEventDetail
          selectedEvent={{
            id: 2,
            title: "Recovered Thumb Event",
            thumbnailUrl: "https://cdn.example.com/ev2.png",
          }}
          onClose={vi.fn()}
        />,
      )
    })
    expect(container.querySelector("img")?.getAttribute("src")).toBe(
      "https://cdn.example.com/ev2.png",
    )
  })
})
