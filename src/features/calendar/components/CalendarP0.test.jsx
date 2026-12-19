// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import {
  extractCoordsFromMapUrl,
  isGoogleMapsUrl,
  isUrl,
  normalizeUrl,
} from "@/shared/utils/locationLink"
import CommunityBadge from "./CommunityBadge"
import EventCreatorRow from "./EventCreatorRow"
import EventCard from "./EventCard"
import DayScheduleEventDetail from "./day-schedule/DayScheduleEventDetail"

const navigateMock = vi.fn()

vi.mock("react-router-dom", () => ({
  useNavigate: () => navigateMock,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      header: { languages: { en: "English" } },
      calendar: {
        openMaps: "Mở Google Maps",
        openThisLink: "Mở liên kết này",
      },
    },
  }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    formatDateTime: (value) => String(value),
    formatDate: (value) => String(value),
  }),
}))

vi.mock("@/features/auth/hooks/useAuth", () => ({
  useAuth: () => ({ user: null, isAdmin: false }),
}))

vi.mock("@/shared/hooks/useScrollLock", () => ({
  default: () => {},
}))

vi.mock("@/shared/hooks/useMediaQuery", () => ({
  default: () => false,
}))

vi.mock("./EventDetailModal/EventDetailFooter", () => ({
  default: () => <div data-testid="event-detail-footer" />,
}))

vi.mock("./EventDetailModal/SharePopover", () => ({
  default: () => <div data-testid="share-popover" />,
}))

const mount = (element) => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(element)
  })
  return { container, root }
}

const unmount = ({ container, root }) => {
  act(() => root.unmount())
  container.remove()
}

describe("Calendar P0: location URL guard", () => {
  it.each([
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "data:text/html;base64,PHNjcmlwdD4=",
    "vbscript:msgbox(1)",
  ])("rejects unsafe scheme %s", (value) => {
    expect(isUrl(value)).toBe(false)
    expect(normalizeUrl(value)).toBe("")
  })

  it("accepts http(s) and scheme-less web links", () => {
    expect(isUrl("https://example.com/a")).toBe(true)
    expect(isUrl("http://example.com/a")).toBe(true)
    expect(isUrl("www.example.com")).toBe(true)
    expect(normalizeUrl("www.example.com")).toBe("https://www.example.com/")
  })

  it("detects Google Maps links", () => {
    expect(
      isGoogleMapsUrl("https://www.google.com/maps/place/Cat+Speak"),
    ).toBe(true)
    expect(isGoogleMapsUrl("https://maps.app.goo.gl/abc123")).toBe(true)
    expect(isGoogleMapsUrl("https://example.com/maps")).toBe(false)
  })

  it("rejects plain text and non-Maps Google URLs", () => {
    expect(isUrl("xem google.com/maps")).toBe(false)
    expect(isGoogleMapsUrl("https://google.com/search?q=abc")).toBe(false)
    expect(isGoogleMapsUrl("https://goo.gl/forms/abc")).toBe(false)
    expect(
      isGoogleMapsUrl("https://www.google.com.vn/maps/place/HCM"),
    ).toBe(true)
    expect(isGoogleMapsUrl("https://docs.google.com/forms/d/abc/maps")).toBe(
      false,
    )
  })

  it("extracts valid coordinates from @ and q params", () => {
    expect(
      extractCoordsFromMapUrl(
        "https://www.google.com/maps/@10.7769,106.7009,15z",
      ),
    ).toEqual({ lat: 10.7769, lng: 106.7009 })

    expect(
      extractCoordsFromMapUrl(
        "https://www.google.com/maps/search/?api=1&q=10.1,106.2",
      ),
    ).toEqual({ lat: 10.1, lng: 106.2 })

    expect(
      extractCoordsFromMapUrl(
        "https://www.google.com/maps/@999,106.2,15z",
      ),
    ).toBeNull()

    expect(extractCoordsFromMapUrl("https://maps.app.goo.gl/abc123")).toBeNull()
  })
})

describe("Calendar P0: creator row and badge", () => {
  it("returns null without a creator name", () => {
    const html = renderToStaticMarkup(
      <EventCreatorRow creatorName="" size={18} />,
    )

    expect(html).toBe("")
  })

  it("renders the creator name with the optional label", () => {
    const html = renderToStaticMarkup(
      <EventCreatorRow
        creatorId={42}
        creatorName="Teacher Name"
        label="Posted by"
        size={28}
      />,
    )

    expect(html).toContain("Posted by")
    expect(html).toContain("Teacher Name")
    expect(html).toContain("<button")
  })

  it("navigates to the creator profile on click", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    navigateMock.mockClear()

    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)

    act(() => {
      root.render(
        <EventCreatorRow
          creatorId={42}
          creatorName="Teacher Name"
          onNavigate={() => {}}
        />,
      )
    })

    const button = container.querySelector("button")
    act(() => button.click())

    expect(navigateMock).toHaveBeenCalledWith("/workspace/profile/42")

    act(() => root.unmount())
    container.remove()
  })

  it("keeps the community badge at its natural width", () => {
    const html = renderToStaticMarkup(
      <CommunityBadge languageCommunity="en" />,
    )

    expect(html).toContain("self-start w-fit")
    expect(html).toContain("English")
  })
})

describe("Calendar P0: event card", () => {
  it("shows the creator and stops link clicks from toggling the card", () => {
    const onCardClick = vi.fn()
    const event = {
      title: "Community meetup",
      creatorName: "Teacher Name",
      isOnline: false,
      location: "https://www.google.com/maps/place/HCM",
      languageCommunity: "en",
    }

    const { container } = mount(
      <EventCard event={event} onClick={onCardClick} isSelected={false} />,
    )

    expect(container.textContent).toContain("Teacher Name")
    expect(container.textContent).toContain("Mở Google Maps")

    const link = Array.from(container.querySelectorAll("a")).find((anchor) =>
      anchor.textContent.includes("Mở Google Maps"),
    )
    expect(link).toBeDefined()

    act(() => link.click())

    expect(onCardClick).not.toHaveBeenCalled()
  })
})

describe("Calendar P0: day schedule detail", () => {
  const longDescription = "Mô tả sự kiện rất dài. ".repeat(30)

  it("wraps descriptions and toggles the see-more control", () => {
    const { container } = mount(
      <DayScheduleEventDetail
        selectedEvent={{
          title: "Sự kiện",
          description: longDescription,
          isOnline: true,
          startTime: "2026-12-12T09:00:00Z",
          endTime: "2026-12-12T12:00:00Z",
          languageCommunity: "en",
        }}
        fullEvent={null}
        onClose={() => {}}
        onActionComplete={() => {}}
        cal={{
          event: "Sự kiện",
          seeMore: "Xem thêm",
          collapse: "Thu gọn",
          ticketPrice: "Giá cả",
          free: "Miễn phí",
        }}
      />,
    )

    const description = container.querySelector(
      ".whitespace-pre-wrap.break-words",
    )
    expect(description).not.toBeNull()

    const toggle = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "Xem thêm",
    )
    expect(toggle).toBeDefined()

    act(() => toggle.click())

    expect(container.textContent).toContain("Thu gọn")
  })
})
