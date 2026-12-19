// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import enCalendar from "@/shared/i18n/locales/en/pages/calendar"
import enWorkshops from "@/shared/i18n/locales/en/components/workshops"

const mocks = vi.hoisted(() => ({
  language: "en",
  isAuthenticated: true,
  isTeacher: false,
  discoverArgs: null,
  discoverOptions: null,
  discoverFetching: false,
  discoverData: { events: [], total: 0, hasMore: false, topicFacets: {} },
  topicsData: { items: [] },
  triggerDiscover: vi.fn(),
  createEvent: vi.fn(),
  updateEvent: vi.fn(),
  saveEventBookmark: vi.fn(),
  deleteEventBookmark: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  navigate: vi.fn(),
  openAuthModal: vi.fn(),
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => mocks.navigate,
}))
vi.mock("react-redux", () => ({
  useDispatch: () => vi.fn(),
  useSelector: () => mocks.isAuthenticated,
}))
vi.mock("@/features/auth/hooks/useAuth", () => ({
  useAuth: () => ({
    user: mocks.isAuthenticated ? { accountId: 7, id: 7 } : null,
    isAuthenticated: mocks.isAuthenticated,
  }),
}))
vi.mock("@/store/slices/authSlice", async (importOriginal) => ({
  ...(await importOriginal()),
  selectIsAuthenticated: () => mocks.isAuthenticated,
}))
vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: mocks.language,
    t: { calendar: enCalendar, workshops: enWorkshops, validation: { calendar: {} } },
  }),
}))
vi.mock("@/shared/context/AuthModalContext", () => ({
  useAuthModal: () => ({ openAuthModal: mocks.openAuthModal }),
}))
vi.mock("@/features/courses/components/RoleSwitcher", () => ({
  useRoleOverride: () => ({ isTeacher: mocks.isTeacher }),
}))
vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ userTimeZone: "UTC", formatDateTime: (v) => String(v || ""), formatDate: (v) => String(v || "") }),
}))
vi.mock("react-hot-toast", () => ({
  toast: { error: mocks.toastError, success: mocks.toastSuccess },
}))
vi.mock("@/store/api/eventsApi", () => ({
  useGetEventTopicsQuery: () => ({ data: mocks.topicsData }),
  useDiscoverEventsQuery: (args, options) => {
    mocks.discoverArgs = args
    mocks.discoverOptions = options
    return { data: mocks.discoverData, currentData: mocks.discoverData, isLoading: false, isFetching: mocks.discoverFetching, isError: false, refetch: vi.fn() }
  },
  useLazyDiscoverEventsQuery: () => [mocks.triggerDiscover],
  useCreateEventMutation: () => [mocks.createEvent, { isLoading: false }],
  useUpdateEventMutation: () => [mocks.updateEvent, { isLoading: false }],
  useUpdateEventSeriesMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateEventOccurrenceMutation: () => [vi.fn(), { isLoading: false }],
  useSaveEventBookmarkMutation: () => [mocks.saveEventBookmark, { isLoading: false }],
  useDeleteEventBookmarkMutation: () => [mocks.deleteEventBookmark, { isLoading: false }],
}))
vi.mock("@/features/workshops/components/modals/ChinaWorkshopModal", () => ({ default: ({ open }) => (open ? <div data-testid="modal-china" /> : null) }))
vi.mock("@/features/workshops/components/modals/CommunityMeetingModal", () => ({ default: ({ open }) => (open ? <div data-testid="modal-communityMeeting" /> : null) }))
vi.mock("@/features/workshops/components/modals/EnglishWorkshopModal", () => ({ default: ({ open }) => (open ? <div data-testid="modal-english" /> : null) }))
vi.mock("@/features/workshops/components/modals/HskWorkshopModal", () => ({ default: ({ open }) => (open ? <div data-testid="modal-hsk" /> : null) }))
vi.mock("@/features/workshops/components/modals/ScholarshipWorkshopModal", () => ({ default: ({ open }) => (open ? <div data-testid="modal-scholarship" /> : null) }))
vi.mock("@/shared/components/ui/InDevelopmentModal", () => ({ default: ({ open }) => (open ? <div data-testid="modal-development" /> : null) }))
vi.mock("../components/EventDetailModal/index", () => ({
  default: ({ event, onClose }) => (
    <div data-testid="event-detail-modal" data-event-id={event?.eventId ?? ""} data-occurrence-id={event?.occurrenceId ?? ""}>
      <button type="button" data-testid="close-detail-modal" onClick={onClose}>Close</button>
    </div>
  ),
}))
vi.mock("../components/CreateEventPermissionModal", () => ({
  default: ({ open, onClose }) =>
    open ? <div data-testid="permission-modal"><button type="button" onClick={onClose}>Close</button></div> : null,
}))

import CalendarPage from "./CalendarPage"
import DiscoverySpotlight from "../components/DiscoverySpotlight"
import { groupEventsByWeek, isSafeHttpUrl } from "../utils/discoveryUtils"
import { mapFormToPayload } from "../utils/mapFormToPayload"
import { useEventForm } from "../hooks/useEventForm"

const DEFAULT_TOPICS = [{ id: 1, slug: "exam-prep" }, { id: 2, slug: "career" }]

const mountRoute = (element, entry = "/en/cat-speak/calendar") => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/:lang/cat-speak/calendar" element={element} />
          <Route path="/cat-speak/calendar" element={element} />
        </Routes>
      </MemoryRouter>,
    )
  })
  return { container, root }
}

const cleanupMount = (mounted) => {
  if (!mounted) return
  act(() => mounted.root.unmount())
  mounted.container.remove()
}

const findBtn = (rootEl, text) =>
  Array.from(rootEl.querySelectorAll("button")).find((b) => b.textContent.includes(text))

const setNativeValue = (element, value) => {
  const proto =
    element.tagName === "SELECT"
      ? window.HTMLSelectElement.prototype
      : window.HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set
  if (setter) setter.call(element, value)
  else element.value = value
}
const findEventCard = (rootEl, title) =>
  Array.from(rootEl.querySelectorAll("article")).find((el) => el.textContent.includes(title))

describe("DiscoverySpotlight adaptive rendering", () => {
  let mounted
  afterEach(() => { cleanupMount(mounted); mounted = null; vi.restoreAllMocks() })

  it.each([["zh", 3], ["en", 2], ["vi", 1], ["ja", 1]])(
    "renders %i static spotlight cards for %s with no auto-rotation timers or arrows",
    (lang, expectedCount) => {
      mocks.language = lang
      const intervalSpy = vi.spyOn(globalThis, "setInterval")
      const timeoutSpy = vi.spyOn(globalThis, "setTimeout")
      mounted = mountRoute(<DiscoverySpotlight />, `/${lang}/cat-speak/calendar`)

      const buttons = mounted.container.querySelectorAll("button")
      expect(buttons).toHaveLength(expectedCount)
      expect(intervalSpy).not.toHaveBeenCalled()
      expect(timeoutSpy).not.toHaveBeenCalled()
      expect(Array.from(buttons).some((b) => /prev|next|arrow|carousel/i.test(b.getAttribute("aria-label") || ""))).toBe(false)
    },
  )

  it("opens the corresponding workshop modal when clicking a spotlight card", () => {
    mocks.language = "en"
    mounted = mountRoute(<DiscoverySpotlight />, "/en/cat-speak/calendar")
    const buttons = mounted.container.querySelectorAll("button")
    act(() => buttons[0].click())
    expect(mounted.container.querySelector('[data-testid="modal-communityMeeting"]')).not.toBeNull()
    act(() => buttons[1].click())
    expect(mounted.container.querySelector('[data-testid="modal-english"]')).not.toBeNull()
  })

  it("renders sr-only heading and omits unsafe slide images", () => {
    mocks.language = "vi"
    mounted = mountRoute(
      <DiscoverySpotlight slides={[{ id: "bad", title: "Bad", image: "javascript:alert(1)" }]} />,
      "/vi/cat-speak/calendar",
    )
    expect(mounted.container.querySelector("h2.sr-only")?.textContent).toBe(enCalendar.discovery.spotlightHeading)
    mounted.container.querySelectorAll("img").forEach((img) => {
      expect(img.getAttribute("src")).not.toContain("javascript:")
    })
  })
})

describe("discoveryUtils: groupEventsByWeek & isSafeHttpUrl", () => {
  it("buckets events by Monday-Sunday local week boundaries and omits empty buckets", () => {
    const now = new Date(2026, 11, 16, 12, 0, 0, 0) // Wed Dec 16, 2026
    const items = [
      { id: 1, startTime: new Date(2026, 11, 14, 0, 0, 0, 0).toISOString() },
      { id: 2, startTime: new Date(2026, 11, 20, 23, 59, 59, 999).toISOString() },
      { id: 3, startTime: new Date(2026, 11, 21, 0, 0, 0, 0).toISOString() },
      { id: 4, startTime: new Date(2026, 11, 27, 23, 59, 59, 999).toISOString() },
      { id: 5, startTime: new Date(2026, 11, 28, 0, 0, 0, 0).toISOString() },
    ]
    const groups = groupEventsByWeek(items, now)
    expect(groups.map((g) => g.key)).toEqual(["thisWeek", "nextWeek", "later"])
    expect(groups[0].items.map((e) => e.id)).toEqual([1, 2])
    expect(groups[1].items.map((e) => e.id)).toEqual([3, 4])
    expect(groups[2].items.map((e) => e.id)).toEqual([5])
    expect(groupEventsByWeek([items[0], items[4]], now).map((g) => g.key)).toEqual(["thisWeek", "later"])
    expect(groupEventsByWeek([], now)).toEqual([])
  })

  it("handles Sunday reference dates on the same Monday-Sunday week", () => {
    const sunday = new Date(2026, 11, 20, 22, 0, 0, 0)
    const groups = groupEventsByWeek([
      { id: "sun", startTime: new Date(2026, 11, 20, 23, 30, 0, 0).toISOString() },
      { id: "mon", startTime: new Date(2026, 11, 21, 0, 30, 0, 0).toISOString() },
    ], sunday)
    expect(groups).toEqual([
      { key: "thisWeek", items: [expect.objectContaining({ id: "sun" })] },
      { key: "nextWeek", items: [expect.objectContaining({ id: "mon" })] },
    ])
  })

  it.each([
    "javascript:alert(1)", "data:text/html,<script>alert(1)</script>", "//evil.example/img.png",
    "\\\\evil\\share\\a.png", "https://evil.example\\path.png", "https://example.com/\nfoo.png",
    "https://example.com/\x00foo.png", "https://example.com/\x7ffoo.png", "",
  ])("rejects unsafe URL %j", (url) => { expect(isSafeHttpUrl(url)).toBe(false) })

  it("accepts valid http:// and https:// URLs", () => {
    expect(isSafeHttpUrl("https://cdn.example.com/a.png")).toBe(true)
    expect(isSafeHttpUrl("http://localhost:5000/thumb.jpg")).toBe(true)
  })
})

describe("CalendarPage Event Discovery", () => {
  let mounted
  beforeEach(() => {
    mocks.language = "en"
    mocks.isAuthenticated = true
    mocks.isTeacher = false
    mocks.discoverArgs = null
    mocks.discoverOptions = null
    mocks.discoverFetching = false
    mocks.topicsData = { items: DEFAULT_TOPICS }
    mocks.discoverData = {
      events: [
        { eventId: 101, occurrenceId: 201, title: "HSK Prep Night", startTime: "2026-12-18T10:00:00Z", thumbnailUrl: "https://cdn.example.com/hsk.jpg", primaryTopic: { slug: "exam-prep" }, isOnline: true },
        { eventId: 102, occurrenceId: 202, title: "Career Coffee", startTime: "2026-12-19T10:00:00Z", thumbnailUrl: null, primaryTopic: { slug: "career" }, isOnline: false, location: "District 1, HCMC" },
      ],
      cities: [
        { cityId: 2, cityName: "Ho Chi Minh City" },
        { cityId: 3, cityName: "Hanoi" },
      ],
      total: 2,
      hasMore: false,
      topicFacets: { all: 11, "exam-prep": { count: 7 }, career: { count: 4 } },
    }
    mocks.triggerDiscover.mockReset()
    mocks.navigate.mockReset()
    mocks.openAuthModal.mockReset()
    mocks.saveEventBookmark.mockReset()
    mocks.deleteEventBookmark.mockReset()
    mocks.saveEventBookmark.mockImplementation(() => ({
      unwrap: () => Promise.resolve({}),
    }))
    mocks.deleteEventBookmark.mockImplementation(() => ({
      unwrap: () => Promise.resolve({}),
    }))
    mocks.toastError.mockReset()
    mocks.toastSuccess.mockReset()
    sessionStorage.clear()
    document.body.style.overflow = ""
  })
  afterEach(() => { cleanupMount(mounted); mounted = null })

  it("gates My Events and Create Event for Guest, Non-Teacher, and Teacher", () => {
    mocks.isAuthenticated = false
    mounted = mountRoute(<CalendarPage />)
    act(() => mounted.container.querySelector('button[aria-label="My Events"]').click())
    expect(mocks.openAuthModal).toHaveBeenCalledWith("login", "/workspace/events")
    act(() => mounted.container.querySelector('button[aria-label="Create Event"]').click())
    expect(mocks.openAuthModal).toHaveBeenCalledWith("login")

    cleanupMount(mounted)
    mocks.isAuthenticated = true
    mocks.isTeacher = false
    mounted = mountRoute(<CalendarPage />)
    act(() => mounted.container.querySelector('button[aria-label="My Events"]').click())
    expect(mocks.navigate).toHaveBeenCalledWith("/workspace/events")
    act(() => mounted.container.querySelector('button[aria-label="Create Event"]').click())
    expect(mounted.container.querySelector('[data-testid="permission-modal"]')).not.toBeNull()

    cleanupMount(mounted)
    mocks.isTeacher = true
    mounted = mountRoute(<CalendarPage />)
    act(() => mounted.container.querySelector('button[aria-label="Create Event"]').click())
    expect(mocks.navigate).toHaveBeenCalledWith("/en/cat-speak/calendar/create", {
      state: { from: "/en/cat-speak/calendar", fromCommunityCalendar: true },
    })
  })

  it("syncs topic chips and left-rail checkboxes while displaying disjunctive tabular-nums facet counts", () => {
    mounted = mountRoute(<CalendarPage />)
    const chipGroup = mounted.container.querySelector('[role="group"][aria-label="Topics"]')
    const aside = mounted.container.querySelector("aside")
    const examChip = findBtn(chipGroup, "Exam Prep")
    const examCheckbox = aside.querySelectorAll('input[type="checkbox"]')[0]
    const careerCheckbox = aside.querySelectorAll('input[type="checkbox"]')[1]

    expect(examChip.querySelector(".tabular-nums").textContent).toBe("7")
    expect(aside.querySelectorAll(".tabular-nums")[1].textContent).toBe("7")
    expect(aside.querySelectorAll(".tabular-nums")[2].textContent).toBe("4")
    expect(examCheckbox.checked).toBe(false)

    act(() => examChip.click())
    expect(examChip.getAttribute("aria-pressed")).toBe("true")
    expect(examCheckbox.checked).toBe(true)
    expect(mocks.discoverArgs.topicSlugs).toEqual(["exam-prep"])
    expect(aside.querySelectorAll(".tabular-nums")[2].textContent).toBe("4")

    act(() => careerCheckbox.click())
    expect(findBtn(chipGroup, "Career").getAttribute("aria-pressed")).toBe("true")
    expect(mocks.discoverArgs.topicSlugs).toEqual(["exam-prep", "career"])
  })

  it("renders valid ThumbnailUrl and switches to clean fallback tile when missing or image error fires", () => {
    mounted = mountRoute(<CalendarPage />)
    const imgs = mounted.container.querySelectorAll('img[alt="HSK Prep Night"]')
    expect(imgs).toHaveLength(1)
    expect(imgs[0].getAttribute("src")).toBe("https://cdn.example.com/hsk.jpg")
    expect(mounted.container.querySelector('img[alt="Career Coffee"]')).toBeNull()
    expect(findBtn(mounted.container, "Career Coffee").textContent).toContain("C")

    act(() => { imgs[0].dispatchEvent(new Event("error")) })
    expect(mounted.container.querySelector('img[alt="HSK Prep Night"]')).toBeNull()
    expect(findBtn(mounted.container, "HSK Prep Night").textContent).toContain("H")
  })

  it("triggers Load more for next page and appends deduplicated items", async () => {
    mocks.discoverData = { ...mocks.discoverData, total: 3, hasMore: true }
    mocks.triggerDiscover.mockReturnValue({
      unwrap: () => Promise.resolve({
        events: [
          { ...mocks.discoverData.events[1] },
          { eventId: 103, occurrenceId: 203, title: "Study Abroad Q&A", startTime: "2026-12-20T10:00:00Z", primaryTopic: { slug: "exam-prep" } },
        ],
        total: 3,
        hasMore: false,
      }),
    })

    mounted = mountRoute(<CalendarPage />)
    await act(async () => { findBtn(mounted.container, "Load more").click() })

    expect(mocks.triggerDiscover).toHaveBeenCalledWith({
      community: "en", topicSlugs: [], page: 2, pageSize: 24, sort: "soonest",
    })
    expect(mounted.container.textContent).toContain("Study Abroad Q&A")
    expect(mounted.container.textContent.match(/Career Coffee/g) || []).toHaveLength(1)
    expect(findBtn(mounted.container, "Load more")).toBeUndefined()
  })

  it("opens unified EventDetailModal on card click and from ?occurrenceId= URL param", () => {
    mounted = mountRoute(<CalendarPage />)
    act(() => findBtn(mounted.container, "HSK Prep Night").click())
    const modal = mounted.container.querySelector('[data-testid="event-detail-modal"]')
    expect(modal?.dataset.eventId).toBe("101")
    expect(modal?.dataset.occurrenceId).toBe("201")

    cleanupMount(mounted)
    mounted = mountRoute(<CalendarPage />, "/en/cat-speak/calendar?occurrenceId=999")
    expect(mounted.container.querySelector('[data-testid="event-detail-modal"]')?.dataset.occurrenceId).toBe("999")
    act(() => mounted.container.querySelector('[data-testid="close-detail-modal"]').click())
    expect(mounted.container.querySelector('[data-testid="event-detail-modal"]')).toBeNull()
  })

  it("opens mobile Filters slide-over drawer containing DiscoveryFilterPanel and closes cleanly", () => {
    mounted = mountRoute(<CalendarPage />)
    act(() => findBtn(mounted.container, "Filters").click())
    const dialog = mounted.container.querySelector('[role="dialog"]')
    expect(dialog).not.toBeNull()
    expect(dialog.querySelectorAll('input[type="checkbox"]')).toHaveLength(2)

    act(() => dialog.querySelector('button[aria-label="Close filters"]').click())
    expect(mounted.container.querySelector('[role="dialog"]')).toBeNull()
  })

  it("shows skeleton when currentData is undefined during refetch and ignores stale load-more responses", async () => {
    mocks.discoverData = undefined
    mocks.discoverFetching = true
    mounted = mountRoute(<CalendarPage />)
    expect(mounted.container.querySelector('[role="status"][aria-busy="true"]')).not.toBeNull()

    cleanupMount(mounted)
    mocks.discoverFetching = false
    mocks.discoverData = {
      events: [{ eventId: 101, occurrenceId: 201, title: "Initial", startTime: "2026-12-18T10:00:00Z", primaryTopic: { slug: "exam-prep" } }],
      total: 5,
      hasMore: true,
      topicFacets: { all: 5, "exam-prep": { count: 5 }, career: { count: 0 } },
    }
    let resolveStale
    mocks.triggerDiscover.mockReturnValue({
      unwrap: () => new Promise((resolve) => { resolveStale = resolve }),
    })
    mounted = mountRoute(<CalendarPage />)
    act(() => { findBtn(mounted.container, "Load more").click() })
    act(() => { findBtn(mounted.container.querySelector('[role="group"][aria-label="Topics"]'), "Exam Prep").click() })
    await act(async () => {
      resolveStale({ events: [{ eventId: 999, occurrenceId: 999, title: "Stale Event", startTime: "2026-12-19T10:00:00Z" }], total: 5, hasMore: false })
    })
    expect(mounted.container.textContent).not.toContain("Stale Event")
  })

  it("wires keyword search, format pills, location, price radios, and sort into the discovery query", () => {
    mounted = mountRoute(<CalendarPage />)
    const { container } = mounted
    expect(mocks.discoverArgs).toMatchObject({ community: "en", sort: "soonest", page: 1, pageSize: 24 })

    const searchInput = container.querySelector('input[type="search"]')
    act(() => {
      setNativeValue(searchInput, "HSK")
      searchInput.dispatchEvent(new Event("input", { bubbles: true }))
    })
    const form = container.querySelector("form")
    act(() => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })))
    expect(mocks.discoverArgs.q).toBe("HSK")

    const formatGroup = container.querySelector('[role="group"][aria-label="Format"]')
    const clickFormat = (label) =>
      Array.from(formatGroup.querySelectorAll("button"))
        .find((b) => b.textContent.trim() === label)
        .click()
    act(() => clickFormat("Online"))
    expect(mocks.discoverArgs.format).toBe("online")
    act(() => clickFormat("In person"))
    expect(mocks.discoverArgs.format).toBe("in_person")
    act(() => clickFormat("All formats"))
    expect(mocks.discoverArgs.format).toBeUndefined()

    const citySelect = container.querySelector('select[aria-label="In-person location"]')
    act(() => {
      setNativeValue(citySelect, "2")
      citySelect.dispatchEvent(new Event("change", { bubbles: true }))
    })
    expect(mocks.discoverArgs.cityId).toBe(2)
    expect(mocks.discoverArgs.format).toBeUndefined()
    expect(mocks.discoverArgs.q).toBe("HSK")

    const aside = container.querySelector("aside")
    act(() => aside.querySelector('input[type="radio"][value="free"]').click())
    expect(mocks.discoverArgs.price).toBe("free")
    act(() => aside.querySelector('input[type="radio"][value="paid"]').click())
    expect(mocks.discoverArgs.price).toBe("paid")
    act(() => aside.querySelector('input[type="radio"][value="all"]').click())
    expect(mocks.discoverArgs.price).toBeUndefined()

    const changeSort = (value) => {
      const sortSelect = container.querySelector('select[aria-label="Sort by"]')
      act(() => {
        setNativeValue(sortSelect, value)
        sortSelect.dispatchEvent(new Event("change", { bubbles: true }))
      })
    }
    changeSort("newest")
    expect(mocks.discoverArgs.sort).toBe("newest")
    changeSort("soonest")
    expect(mocks.discoverArgs.sort).toBe("soonest")
  })

  it("renders active filter chips with per-chip removal and Clear all while preserving ?occurrenceId=", () => {
    mounted = mountRoute(
      <CalendarPage />,
      "/en/cat-speak/calendar?q=HSK&format=online&cityId=2&topic=exam-prep&price=free&sort=newest&occurrenceId=99",
    )
    const { container } = mounted
    const modalOccurrence = () =>
      container.querySelector('[data-testid="event-detail-modal"]')?.dataset.occurrenceId
    const chipsRegion = () => container.querySelector('[role="region"][aria-label="Active filters"]')

    expect(modalOccurrence()).toBe("99")
    expect(chipsRegion()).not.toBeNull()
    for (const label of ["HSK", "Online", "Ho Chi Minh City", "Exam Prep", "Free"]) {
      expect(chipsRegion().textContent).toContain(label)
    }

    act(() => chipsRegion().querySelector('button[aria-label="Remove filter: Exam Prep"]').click())
    expect(mocks.discoverArgs.topicSlugs).toBeUndefined()
    expect(mocks.discoverArgs.q).toBe("HSK")
    expect(chipsRegion().querySelector('button[aria-label="Remove filter: Exam Prep"]')).toBeNull()
    expect(modalOccurrence()).toBe("99")

    act(() => chipsRegion().querySelector('button[aria-label="Remove filter: Online"]').click())
    expect(mocks.discoverArgs.format).toBeUndefined()
    expect(mocks.discoverArgs.q).toBe("HSK")
    expect(modalOccurrence()).toBe("99")

    const clearBtn = Array.from(chipsRegion().querySelectorAll("button")).find(
      (b) => b.textContent.trim() === enCalendar.discovery.clearAll,
    )
    act(() => clearBtn.click())
    expect(chipsRegion()).toBeNull()
    expect(mocks.discoverArgs).toMatchObject({ q: undefined, format: undefined, cityId: undefined, topicSlugs: undefined, price: undefined, sort: "soonest" })
    expect(modalOccurrence()).toBe("99")
  })

  it("hydrates controls from URL params and keeps deep-link params isolated from filter edits and close", () => {
    mounted = mountRoute(
      <CalendarPage />,
      "/en/cat-speak/calendar?q=HSK&format=in_person&cityId=2&topic=exam-prep&price=free&sort=newest&show=all&occurrenceId=99",
    )
    const { container } = mounted
    const formatGroup = container.querySelector('[role="group"][aria-label="Format"]')
    const formatBtn = (label) =>
      Array.from(formatGroup.querySelectorAll("button")).find((b) => b.textContent.trim() === label)
    const modalOccurrence = () =>
      container.querySelector('[data-testid="event-detail-modal"]')?.dataset.occurrenceId
    const hydrated = { q: "HSK", format: "in_person", cityId: 2, topicSlugs: ["exam-prep"], price: "free", sort: "newest" }

    expect(container.querySelector('input[type="search"]').value).toBe("HSK")
    expect(formatBtn("In person").getAttribute("aria-pressed")).toBe("true")
    expect(container.querySelector('select[aria-label="In-person location"]').value).toBe("2")
    const aside = container.querySelector("aside")
    expect(aside.querySelectorAll('input[type="checkbox"]')[0].checked).toBe(true)
    expect(aside.querySelector('input[type="radio"][value="free"]').checked).toBe(true)
    expect(container.querySelector('select[aria-label="Sort by"]').value).toBe("newest")
    expect(mocks.discoverOptions?.skip).toBeFalsy()
    expect(mocks.discoverArgs).toMatchObject({ community: "en", ...hydrated, page: 1, pageSize: 24 })
    expect(mocks.discoverArgs.show).toBeUndefined()
    expect(modalOccurrence()).toBe("99")

    act(() => formatBtn("Online").click())
    expect(mocks.discoverArgs).toMatchObject({ ...hydrated, format: "online" })
    expect(modalOccurrence()).toBe("99")

    act(() => container.querySelector('[data-testid="close-detail-modal"]').click())
    expect(container.querySelector('[data-testid="event-detail-modal"]')).toBeNull()
    expect(mocks.discoverArgs).toMatchObject({ ...hydrated, format: "online" })

    const clearBtn = Array.from(
      container.querySelector('[role="region"][aria-label="Active filters"]').querySelectorAll("button"),
    ).find((b) => b.textContent.trim() === enCalendar.discovery.clearAll)
    act(() => clearBtn.click())
    expect(mocks.discoverArgs).toMatchObject({ q: undefined, format: undefined, cityId: undefined, topicSlugs: undefined, price: undefined, sort: "soonest" })
  })

  it("optimistically toggles bookmarks for authenticated users and reverts with an error toast on rejection", async () => {
    let resolveSave
    mocks.saveEventBookmark.mockImplementationOnce(() => ({
      unwrap: () => new Promise((resolve) => { resolveSave = resolve }),
    }))
    mounted = mountRoute(<CalendarPage />)
    const { container } = mounted
    const hskCard = () => findEventCard(container, "HSK Prep Night")
    const labelBtn = (label) => hskCard().querySelector(`button[aria-label="${label}"]`)

    const saveBtn = labelBtn("Save event")
    expect(saveBtn).not.toBeNull()
    expect(saveBtn.getAttribute("aria-pressed")).toBe("false")

    await act(async () => { saveBtn.click() })
    expect(mocks.saveEventBookmark).toHaveBeenCalledWith(101)
    const pendingBtn = labelBtn("Remove from saved")
    expect(pendingBtn).not.toBeNull()
    expect(pendingBtn.getAttribute("aria-pressed")).toBe("true")
    expect(pendingBtn.disabled).toBe(true)

    await act(async () => { resolveSave({}) })
    expect(labelBtn("Remove from saved").disabled).toBe(false)
    expect(mocks.toastSuccess).toHaveBeenCalledWith(enCalendar.discovery.bookmarkSaved)

    await act(async () => { labelBtn("Remove from saved").click() })
    expect(mocks.deleteEventBookmark).toHaveBeenCalledWith(101)
    expect(labelBtn("Save event")).not.toBeNull()
    expect(mocks.toastSuccess).toHaveBeenCalledWith(enCalendar.discovery.bookmarkRemoved)

    mocks.saveEventBookmark.mockImplementationOnce(() => ({
      unwrap: () => Promise.reject(new Error("bookmark failed")),
    }))
    await act(async () => { labelBtn("Save event").click() })
    expect(mocks.saveEventBookmark).toHaveBeenCalledTimes(2)
    expect(mocks.toastError).toHaveBeenCalledWith(enCalendar.discovery.bookmarkError)
    const revertedBtn = labelBtn("Save event")
    expect(revertedBtn).not.toBeNull()
    expect(revertedBtn.getAttribute("aria-pressed")).toBe("false")
    expect(revertedBtn.disabled).toBe(false)
  })

  it("defers guest bookmarks into sessionStorage and replays them once authenticated", async () => {
    mocks.isAuthenticated = false
    mounted = mountRoute(<CalendarPage />)
    let card = findEventCard(mounted.container, "HSK Prep Night")
    await act(async () => { card.querySelector('button[aria-label="Save event"]').click() })
    expect(mocks.saveEventBookmark).not.toHaveBeenCalled()
    expect(mocks.openAuthModal).toHaveBeenCalledWith("login", "/en/cat-speak/calendar")
    const stored = JSON.parse(sessionStorage.getItem("catspeak_pending_bookmark"))
    expect(stored.eventId).toBe(101)
    expect(typeof stored.createdAt).toBe("number")

    cleanupMount(mounted)
    mounted = null
    mocks.isAuthenticated = true
    mounted = mountRoute(<CalendarPage />)
    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(sessionStorage.getItem("catspeak_pending_bookmark")).toBeNull()
    expect(mocks.saveEventBookmark).toHaveBeenCalledTimes(1)
    expect(mocks.saveEventBookmark).toHaveBeenCalledWith(101)
    expect(mocks.toastSuccess).toHaveBeenCalledWith(enCalendar.discovery.bookmarkSaved)
    card = findEventCard(mounted.container, "HSK Prep Night")
    expect(card.querySelector('button[aria-label="Remove from saved"]')).not.toBeNull()
  })

  it("gates Show: Saved for guests with a sign-in prompt and skips the discovery query", () => {
    mocks.isAuthenticated = false
    mounted = mountRoute(<CalendarPage />, "/en/cat-speak/calendar?show=saved")
    expect(mocks.discoverOptions?.skip).toBe(true)
    expect(mocks.discoverArgs.show).toBe("saved")
    expect(mounted.container.textContent).toContain(enCalendar.discovery.savedSignInTitle)
    expect(mounted.container.textContent).toContain(enCalendar.discovery.savedSignInSubtitle)
    expect(mounted.container.textContent).not.toContain("HSK Prep Night")

    const signInBtn = findBtn(mounted.container, enCalendar.discovery.signInButton)
    expect(signInBtn).not.toBeUndefined()
    act(() => signInBtn.click())
    expect(mocks.openAuthModal).toHaveBeenCalledWith("login", "/en/cat-speak/calendar?show=saved")

    cleanupMount(mounted)
    mounted = null
    mocks.openAuthModal.mockReset()
    mounted = mountRoute(<CalendarPage />)
    const showGroup = mounted.container
      .querySelector("aside")
      .querySelector('[role="group"][aria-label="Show"]')
    const savedBtn = Array.from(showGroup.querySelectorAll("button")).find(
      (b) => b.textContent.trim() === enCalendar.discovery.show.saved,
    )
    act(() => savedBtn.click())
    expect(mocks.discoverArgs.show).toBe("saved")
    expect(mocks.discoverOptions?.skip).toBe(true)
    expect(mocks.openAuthModal.mock.calls[0]?.[0]).toBe("login")
    expect(mounted.container.textContent).toContain(enCalendar.discovery.savedSignInTitle)
  })

  it("shows saved upcoming and ended events at the tail for authenticated users with working unsave", async () => {
    mocks.isAuthenticated = true
    mocks.discoverData = {
      events: [
        { eventId: 301, occurrenceId: 401, title: "Upcoming Saved", startTime: "2026-12-25T10:00:00Z", isSaved: true, isOnline: true },
        { eventId: 302, occurrenceId: 402, title: "Ended Saved", startTime: "2026-12-10T10:00:00Z", isSaved: true, isEnded: true, isOnline: false, location: "Hanoi" },
      ],
      total: 2,
      hasMore: false,
      topicFacets: { all: 2 },
    }
    mounted = mountRoute(<CalendarPage />, "/en/cat-speak/calendar?show=saved")
    const { container } = mounted
    expect(mocks.discoverOptions?.skip).toBeFalsy()
    expect(mocks.discoverArgs.show).toBe("saved")
    expect(container.textContent).not.toContain(enCalendar.discovery.savedSignInTitle)
    expect(container.textContent).toContain("Upcoming Saved")
    const endedSection = container.querySelector('section[aria-label="Ended"]')
    expect(endedSection).not.toBeNull()
    expect(endedSection.textContent).toContain("Ended Saved")
    expect(endedSection.textContent).toContain(enCalendar.discovery.endedBadge)
    expect(endedSection.textContent).not.toContain("Upcoming Saved")

    const upcomingCard = findEventCard(container, "Upcoming Saved")
    const unsaveBtn = upcomingCard.querySelector('button[aria-label="Remove from saved"]')
    expect(unsaveBtn).not.toBeNull()
    expect(unsaveBtn.getAttribute("aria-pressed")).toBe("true")
    await act(async () => { unsaveBtn.click() })
    expect(mocks.deleteEventBookmark).toHaveBeenCalledWith(301)
    expect(
      findEventCard(container, "Upcoming Saved").querySelector('button[aria-label="Save event"]'),
    ).not.toBeNull()

    cleanupMount(mounted)
    mounted = null
    mocks.discoverData = { events: [], total: 0, hasMore: false, topicFacets: {} }
    mounted = mountRoute(<CalendarPage />, "/en/cat-speak/calendar?show=saved")
    expect(mounted.container.textContent).toContain(enCalendar.discovery.emptySavedTitle)
    expect(mounted.container.textContent).toContain(enCalendar.discovery.emptySavedSubtitle)
  })

  it("opens the mobile filter drawer with Show/Price controls and locks then restores body scroll", () => {
    mounted = mountRoute(<CalendarPage />)
    const { container } = mounted
    expect(document.body.style.overflow).toBe("")
    act(() => findBtn(container, "Filters").click())
    const dialog = container.querySelector('[role="dialog"]')
    expect(dialog).not.toBeNull()
    expect(document.body.style.overflow).toBe("hidden")

    const showGroup = dialog.querySelector('[role="group"][aria-label="Show"]')
    expect(showGroup).not.toBeNull()
    expect(Array.from(showGroup.querySelectorAll("button")).map((b) => b.textContent.trim())).toEqual([
      enCalendar.discovery.show.all,
      enCalendar.discovery.show.saved,
      enCalendar.discovery.show.registered,
    ])
    const priceFieldset = dialog.querySelector("fieldset")
    expect(priceFieldset).not.toBeNull()
    expect(priceFieldset.textContent).toContain(enCalendar.discovery.priceHeading)
    expect(priceFieldset.textContent).toContain(enCalendar.discovery.price.free)
    expect(priceFieldset.textContent).toContain(enCalendar.discovery.price.paid)

    const freeRadio = dialog.querySelector('input[type="radio"][value="free"]')
    expect(freeRadio).not.toBeNull()
    act(() => freeRadio.click())
    expect(mocks.discoverArgs.price).toBe("free")
    expect(dialog.querySelector('input[type="radio"][value="free"]').checked).toBe(true)

    act(() => dialog.querySelector('button[aria-label="Close filters"]').click())
    expect(container.querySelector('[role="dialog"]')).toBeNull()
    expect(document.body.style.overflow).toBe("")
  })
})

describe("Create/Edit Event topic & coordinate helpers", () => {
  let mounted
  afterEach(() => { cleanupMount(mounted); mounted = null })

  it("requires eventTopicId when creating a new event but allows legacy edit without eventTopicId", async () => {
    const onSuccess = vi.fn()
    const onValidationFail = vi.fn()
    mocks.createEvent.mockReturnValue({ unwrap: () => Promise.resolve({}) })
    mocks.updateEvent.mockReturnValue({ unwrap: () => Promise.resolve({}) })

    let latestForm
    const Harness = ({ editEvent }) => {
      const form = useEventForm(onSuccess, editEvent, undefined, undefined, onValidationFail)
      React.useEffect(() => {
        latestForm = form
      })
      return null
    }
    const futureStart = new Date(Date.now() + 3_600_000)
    const futureEnd = new Date(Date.now() + 7_200_000)

    mounted = mountRoute(<Harness />)
    act(() => {
      latestForm.setTitle("New Event")
      latestForm.setIsOnline(true)
      latestForm.setEventLocation("https://meet.example.com/room")
      latestForm.setMaxParticipants(25)
      latestForm.setStartTime(futureStart)
      latestForm.setEndTime(futureEnd)
    })
    await act(async () => { await latestForm.handleSubmit() })

    expect(latestForm.errors.eventTopicId).toBe(enCalendar.discovery.topicRequired)
    expect(onValidationFail).toHaveBeenCalledWith(expect.objectContaining({ eventTopicId: enCalendar.discovery.topicRequired }))
    expect(mocks.createEvent).not.toHaveBeenCalled()

    cleanupMount(mounted)
    onSuccess.mockClear()
    onValidationFail.mockClear()
    mounted = mountRoute(
      <Harness editEvent={{ id: 55, title: "Legacy Event", isOnline: true, location: "https://meet.example.com/legacy", maxParticipants: 25, startTime: futureStart.toISOString(), endTime: futureEnd.toISOString() }} />,
    )
    await act(async () => { await latestForm.handleSubmit() })
    expect(onValidationFail).not.toHaveBeenCalled()
    expect(mocks.updateEvent).toHaveBeenCalledTimes(1)
    expect(onSuccess).toHaveBeenCalledTimes(1)
  })

  it("mapFormToPayload includes eventTopicId and valid coordinate pairs while omitting half-pairs or out-of-range coords", () => {
    const base = {
      title: "Geo Event", description: "Desc", eventLocation: "HCMC", countryId: 1, cityId: 2,
      eventColor: "#990011", isOnline: false, maxParticipants: 30, visibility: "PUBLIC", languageCommunity: "vi",
      startTime: new Date("2026-12-20T09:00:00Z"), endTime: new Date("2026-12-20T11:00:00Z"),
      recurrenceOption: "NONE", selectedTimezone: "Asia/Ho_Chi_Minh", eventTopicId: "3",
    }
    const valid = mapFormToPayload({ ...base, latitude: "10.7769", longitude: 106.7009 })
    expect(valid.eventTopicId).toBe(3)
    expect(valid.latitude).toBe(10.7769)
    expect(valid.longitude).toBe(106.7009)

    const halfPair = mapFormToPayload({ ...base, latitude: 10.7769, longitude: "" })
    expect(halfPair).not.toHaveProperty("latitude")
    expect(halfPair).not.toHaveProperty("longitude")

    const outOfRangeLat = mapFormToPayload({ ...base, latitude: 91, longitude: 106.7 })
    expect(outOfRangeLat).not.toHaveProperty("latitude")
    expect(outOfRangeLat).not.toHaveProperty("longitude")

    const outOfRangeLng = mapFormToPayload({ ...base, latitude: 10.7, longitude: -181 })
    expect(outOfRangeLng).not.toHaveProperty("latitude")
    expect(outOfRangeLng).not.toHaveProperty("longitude")

    const onlineWithCoords = mapFormToPayload({ ...base, isOnline: true, latitude: 10.7769, longitude: 106.7009 })
    expect(onlineWithCoords).not.toHaveProperty("latitude")
    expect(onlineWithCoords).not.toHaveProperty("longitude")
  })
})
