// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  registrationsData: null,
  drafts: [],
  editEvent: null,
}))

vi.mock("react-router-dom", () => ({
  useNavigate: () => vi.fn(),
  useLocation: () => ({
    pathname: "/workspace/events/create",
    state: mocks.editEvent ? { editEvent: mocks.editEvent } : null,
  }),
  useParams: () => ({ lang: "vi" }),
}))

vi.mock("react-redux", () => ({
  useSelector: () => true,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: { calendar: {}, courses: { student: { classStatuses: {} } } } }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    userTimeZone: "UTC",
    formatDate: (v) => String(v || ""),
    formatTime: () => "10:00",
    formatDateTime: () => "01/01/2026 10:00",
  }),
}))

vi.mock("@/features/auth/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: 1 }, isAdmin: false }),
}))

vi.mock("@/shared/context/AuthModalContext", () => ({
  useAuthModal: () => ({ openAuthModal: vi.fn() }),
}))

vi.mock("@/store/api/eventsApi", () => ({
  useCancelEventOccurrenceMutation: () => [vi.fn(), { isLoading: false }],
  useGetOccurrenceRegistrationsQuery: () => ({
    data: mocks.registrationsData,
    isLoading: false,
    isFetching: false,
  }),
  useDeleteEventMutation: () => [vi.fn(), { isLoading: false }],
  useGetEventDraftsQuery: () => ({ data: mocks.drafts }),
  useGetEventTopicsQuery: () => ({ data: { items: [] } }),
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, children }) => (open ? <div data-testid="modal">{children}</div> : null),
}))
vi.mock("@/shared/components/ui/MediaViewerModal", () => ({
  default: () => <div data-testid="media-viewer" />,
}))
vi.mock("@/shared/components/ui/Dropdown", () => ({ default: () => null }))
vi.mock("@/shared/components/ui/navigation/Breadcrumb", () => ({ default: () => null }))
vi.mock("./EventDetailModal/SharePopover", () => ({ default: () => null }))
vi.mock("./EventCardDetails", () => ({ default: () => null }))
vi.mock("./LocationLink", () => ({ default: ({ children }) => <span>{children}</span> }))
vi.mock("./Mapview", () => ({ default: () => null }))
vi.mock("./CreateEventModal/EventDateTimeSection", () => ({ default: () => null }))
vi.mock("./CreateEventModal/EventRecurrenceSection", () => ({ default: () => null }))
vi.mock("./CreateEventModal/EventDetailsSection", () => ({ default: () => null }))
vi.mock("./EventDetailModal/EditChoiceModal", () => ({ default: () => null }))
vi.mock("../hooks/useEventForm", () => ({
  useEventForm: () => ({
    title: "Draft Event",
    startTime: null,
    endTime: null,
    eventLocation: "",
    eventColor: "#990011",
    eventType: "online",
    setTitle: vi.fn(),
    setStartTime: vi.fn(),
    setEndTime: vi.fn(),
    setEventLocation: vi.fn(),
    setCountryId: vi.fn(),
    setCityId: vi.fn(),
    setThumbnailFile: vi.fn(),
    handleSubmit: vi.fn(),
  }),
}))

import EventCard from "./EventCard"
import EventCreatorRow from "./EventCreatorRow"
import EventDetailBody from "./EventDetailModal/EventDetailBody"
import ParticipantListModal from "./EventDetailModal/ParticipantListModal"
import EventBlockDetail from "./my-calendar/EventBlockDetail"
import EventCardDetail from "./my-calendar/EventCardDetail"
import RegistrationsModal from "./workspace-events/RegistrationsModal"
import WorkspaceEventCard from "./workspace-events/WorkspaceEventCard"
import CreateEventPage from "../pages/CreateEventPage"

describe("Calendar media URL sanitization & error fallbacks across all calendar components", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.registrationsData = null
    mocks.drafts = []
    mocks.editEvent = null
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  it("EventCreatorRow sanitizes creatorAvatarUrl before passing to Avatar", () => {
    act(() => {
      root.render(
        <EventCreatorRow
          creatorName="An"
          creatorAvatarUrl="javascript:alert(1)"
        />,
      )
    })
    expect(container.querySelector("img")).toBeNull()
    expect(container.textContent).toContain("A")
  })

  it("EventCard rejects unsafe thumbnailUrl and falls back to initial on error", () => {
    act(() => {
      root.render(
        <EventCard
          event={{ id: 1, title: "Speaking Club", thumbnailUrl: "//evil.example/x.png" }}
          onClick={vi.fn()}
        />,
      )
    })
    expect(container.querySelector("img")).toBeNull()
    expect(container.textContent).toContain("S")

    act(() => {
      root.render(
        <EventCard
          event={{ id: 1, title: "Speaking Club", thumbnailUrl: "https://cdn.example.com/c.png" }}
          onClick={vi.fn()}
        />,
      )
    })
    const img = container.querySelector("img")
    expect(img?.getAttribute("src")).toBe("https://cdn.example.com/c.png")
    act(() => {
      img.dispatchEvent(new Event("error"))
    })
    expect(container.querySelector("img")).toBeNull()
    expect(container.textContent).toContain("S")
  })

  it("EventDetailBody hides broken or unsafe thumbnail banner", () => {
    act(() => {
      root.render(
        <EventDetailBody ev={{ id: 1, title: "Body", thumbnailUrl: "javascript:alert(1)" }} />,
      )
    })
    expect(container.querySelector("img")).toBeNull()

    act(() => {
      root.render(
        <EventDetailBody ev={{ id: 1, title: "Body", thumbnailUrl: "https://cdn.example.com/b.png" }} />,
      )
    })
    const img = container.querySelector("img")
    expect(img).toBeTruthy()
    act(() => {
      img.dispatchEvent(new Event("error"))
    })
    expect(container.querySelector("img")).toBeNull()
  })

  it("ParticipantListModal & RegistrationsModal sanitize avatars and fall back per item on error", () => {
    mocks.registrationsData = {
      totalCount: 2,
      registers: [
        { accountId: 1, username: "badUser", avatarImageUrl: "javascript:alert(1)" },
        { accountId: 2, username: "goodUser", avatarImageUrl: "https://cdn.example.com/u2.png" },
      ],
    }

    act(() => {
      root.render(<ParticipantListModal open occurrenceId={5} onClose={vi.fn()} />)
    })
    const pImgs = container.querySelectorAll("img")
    expect(pImgs).toHaveLength(1)
    expect(pImgs[0].getAttribute("src")).toBe("https://cdn.example.com/u2.png")
    act(() => {
      pImgs[0].dispatchEvent(new Event("error"))
    })
    expect(container.querySelectorAll("img")).toHaveLength(0)

    act(() => {
      root.render(<RegistrationsModal occurrenceId={5} eventTitle="Test" onClose={vi.fn()} />)
    })
    const rImgs = container.querySelectorAll("img")
    expect(rImgs).toHaveLength(1)
    expect(rImgs[0].getAttribute("src")).toBe("https://cdn.example.com/u2.png")
    act(() => {
      rImgs[0].dispatchEvent(new Event("error"))
    })
    expect(container.querySelectorAll("img")).toHaveLength(0)
  })

  it("EventBlockDetail & EventCardDetail sanitize thumbnailUrl and fall back to No Image on error", () => {
    act(() => {
      root.render(
        <EventBlockDetail
          open
          onClose={vi.fn()}
          event={{ eventType: "my-event", title: "My", thumbnailUrl: "https://cdn.example.com/blk.png" }}
        />,
      )
    })
    const blkImg = container.querySelector("img")
    expect(blkImg?.getAttribute("src")).toBe("https://cdn.example.com/blk.png")
    act(() => {
      blkImg.dispatchEvent(new Event("error"))
    })
    expect(container.querySelector("img")).toBeNull()
    expect(container.textContent).toContain("No Image")

    act(() => {
      root.render(
        <EventCardDetail
          onBack={vi.fn()}
          event={{ eventType: "registered-event", title: "Reg", thumbnailUrl: "https://cdn.example.com/crd.png" }}
        />,
      )
    })
    const crdImg = container.querySelector("img")
    expect(crdImg?.getAttribute("src")).toBe("https://cdn.example.com/crd.png")
    act(() => {
      crdImg.dispatchEvent(new Event("error"))
    })
    expect(container.querySelector("img")).toBeNull()
    expect(container.textContent).toContain("No Image")
  })

  it("WorkspaceEventCard restores fallback color background and initial when thumbnail errors", () => {
    act(() => {
      root.render(
        <WorkspaceEventCard
          event={{ id: 9, title: "Workshop", color: "#990011", thumbnailUrl: "https://cdn.example.com/ws.png" }}
          onEditClick={vi.fn()}
          onDeleteClick={vi.fn()}
          onViewRegistrations={vi.fn()}
        />,
      )
    })
    const img = container.querySelector("img")
    expect(img?.getAttribute("src")).toBe("https://cdn.example.com/ws.png")
    act(() => {
      img.dispatchEvent(new Event("error"))
    })
    expect(container.querySelector("img")).toBeNull()
    expect(container.textContent).toContain("W")
  })

  it("CreateEventPage blocks data:image/svg+xml preview and falls back on broken draft/preview images", () => {
    mocks.editEvent = { id: 1, isDraft: true, thumbnailUrl: "data:image/svg+xml,<svg onload=alert(1)>" }
    mocks.drafts = [
      { id: 10, title: "Alpha", thumbnailUrl: "javascript:alert(1)" },
      { id: 11, title: "Beta", thumbnailUrl: "https://cdn.example.com/draft.png" },
    ]
    act(() => {
      root.render(<CreateEventPage />)
    })
    const imgs = Array.from(container.querySelectorAll("img"))
    expect(imgs.length).toBeGreaterThanOrEqual(1)
    expect(imgs.every((i) => i.getAttribute("src") === "https://cdn.example.com/draft.png")).toBe(true)
    expect(container.innerHTML).not.toContain("data:image/svg+xml")
    expect(container.innerHTML).not.toContain("javascript:")

    act(() => {
      imgs[0].dispatchEvent(new Event("error"))
    })
    expect(container.querySelectorAll("img")).toHaveLength(0)
  })
})
