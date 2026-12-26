// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import enCalendar from "@/shared/i18n/locales/en/pages/calendar"
import viCalendar from "@/shared/i18n/locales/vi/pages/calendar"
import enWorkshops from "@/shared/i18n/locales/en/components/workshops"

const mocks = vi.hoisted(() => ({
  language: "en",
  calendarLocale: null,
  isAuthenticated: true,
  isTeacher: false,
  discoverArgs: null,
  discoverOptions: null,
  discoverFetching: false,
  discoverIsError: false,
  discoverError: null,
  discoverData: { events: [], total: 0, hasMore: false, topicFacets: {} },
  countsArgs: null,
  countsOptions: null,
  countsData: { counts: [] },
  topicsData: { items: [] },
  triggerDiscover: vi.fn(),
  createEvent: vi.fn(),
  updateEvent: vi.fn(),
  updateEventOccurrence: vi.fn(),
  saveEventBookmark: vi.fn(),
  deleteEventBookmark: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  navigate: vi.fn(),
  setSearchParamsCalls: [],
  openAuthModal: vi.fn(),
  mapFlyTo: vi.fn(),
  mapSetView: vi.fn(),
  mapFitBounds: vi.fn(),
  mapZoom: 6,
  mapContainsPin: true,
}))

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    useNavigate: () => mocks.navigate,
    useSearchParams: (...args) => {
      const [params, setParams] = actual.useSearchParams(...args)
      const wrappedSetParams = (next, opts) => {
        mocks.setSearchParamsCalls.push([next, opts])
        return setParams(next, opts)
      }
      return [params, wrappedSetParams]
    },
  }
})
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
    t: { calendar: mocks.calendarLocale || enCalendar, workshops: enWorkshops, validation: { calendar: {} } },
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
  useGetEventCountsQuery: (args, options) => {
    mocks.countsArgs = args
    mocks.countsOptions = options
    return { data: mocks.countsData, isFetching: false }
  },
  useDiscoverEventsQuery: (args, options) => {
    mocks.discoverArgs = args
    mocks.discoverOptions = options
    return {
      data: mocks.discoverData,
      currentData: mocks.discoverData,
      isLoading: false,
      isFetching: mocks.discoverFetching,
      isError: mocks.discoverIsError,
      error: mocks.discoverError,
      refetch: vi.fn(),
    }
  },
  useLazyDiscoverEventsQuery: () => [mocks.triggerDiscover],
  useCreateEventMutation: () => [mocks.createEvent, { isLoading: false }],
  useUpdateEventMutation: () => [mocks.updateEvent, { isLoading: false }],
  useUpdateEventSeriesMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateEventOccurrenceMutation: () => [mocks.updateEventOccurrence, { isLoading: false }],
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
vi.mock("../components/EventDetailModal/SharePopover", () => ({
  default: () => null,
}))
vi.mock("react-leaflet", () => ({
  MapContainer: ({ children }) => <div data-testid="discovery-leaflet-map">{children}</div>,
  TileLayer: () => <div data-testid="discovery-tile-layer" />,
  Marker: ({ eventHandlers }) => (
    <button type="button" data-testid="discovery-map-marker" onClick={() => eventHandlers?.click?.()} />
  ),
  CircleMarker: () => <div data-testid="discovery-user-marker" />,
  useMap: () => ({
    flyTo: mocks.mapFlyTo,
    setView: mocks.mapSetView,
    fitBounds: mocks.mapFitBounds,
    invalidateSize: vi.fn(),
    getContainer: () => null,
    getZoom: () => mocks.mapZoom,
    getBounds: () => ({ contains: () => mocks.mapContainsPin }),
    zoomIn: vi.fn(),
    zoomOut: vi.fn(),
  }),
}))
vi.mock("leaflet/dist/leaflet.css", () => ({}))
vi.mock("leaflet", () => ({
  default: {
    divIcon: vi.fn((opts) => opts),
    Icon: { Default: { prototype: {}, mergeOptions: vi.fn() } },
  },
}))
vi.mock("@/shared/utils/geocode", () => ({
  geocodeAddress: vi.fn(async () => null),
}))

import CalendarPage from "./CalendarPage"
import DiscoverySpotlight from "../components/DiscoverySpotlight"
import EventDetailHeader from "../components/EventDetailModal/EventDetailHeader"
import { formatMonthYearLabel, formatShortDateLabel } from "../utils/discoveryDateUtils"
import { groupEventsByWeek, isSafeHttpUrl } from "../utils/discoveryUtils"
import { mapFormToPayload } from "../utils/mapFormToPayload"
import { useEventForm } from "../hooks/useEventForm"

const DEFAULT_TOPICS = [{ id: 1, slug: "exam-prep" }, { id: 2, slug: "career" }]

const WorkspaceRedirectProbe = () => {
  const loc = useLocation()
  return <div data-testid="workspace-redirect">{`${loc.pathname}${loc.search}`}</div>
}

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
          <Route path="/workspace/events" element={<WorkspaceRedirectProbe />} />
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

const openDesktopAdvancedFilters = (rootEl) => {
  const toggleBtn = rootEl.querySelector('[data-testid="desktop-advanced-filters-toggle"]')
  expect(toggleBtn).not.toBeNull()
  if (toggleBtn.getAttribute("aria-expanded") !== "true") {
    act(() => {
      toggleBtn.click()
    })
  }
  return rootEl.querySelector('[data-testid="discovery-advanced-panel"]')
}

const selectCustomOption = (rootEl, ariaLabel, optionText) => {
  const trigger = rootEl.querySelector(`[role="combobox"][aria-label="${ariaLabel}"]`)
  expect(trigger).not.toBeNull()
  act(() => {
    trigger.click()
  })
  const listbox = rootEl.querySelector(`[role="listbox"][aria-label="${ariaLabel}"]`)
  expect(listbox).not.toBeNull()
  const optionBtn = Array.from(listbox.querySelectorAll('[role="option"]')).find(
    (b) => b.textContent.trim() === optionText,
  )
  expect(optionBtn).not.toBeUndefined()
  act(() => {
    optionBtn.click()
  })
}

const getCustomSelectText = (rootEl, ariaLabel) =>
  rootEl.querySelector(`[role="combobox"][aria-label="${ariaLabel}"]`)?.textContent?.trim()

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

  it("places ongoing events with startTime < startOfThisWeek into thisWeek instead of later", () => {
    const now = new Date(2026, 11, 16, 12, 0, 0, 0) // Wed Dec 16, 2026 (Monday = Dec 14)
    const groups = groupEventsByWeek([
      { id: "started-last-week", startTime: new Date(2026, 11, 10, 9, 0, 0, 0).toISOString(), isEnded: false },
    ], now)
    expect(groups).toEqual([
      { key: "thisWeek", items: [expect.objectContaining({ id: "started-last-week" })] },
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
    mocks.calendarLocale = null
    mocks.isAuthenticated = true
    mocks.isTeacher = false
    mocks.discoverArgs = null
    mocks.discoverOptions = null
    mocks.discoverFetching = false
    mocks.discoverIsError = false
    mocks.discoverError = null
    mocks.countsArgs = null
    mocks.countsOptions = null
    mocks.countsData = { counts: [] }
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
    mocks.setSearchParamsCalls = []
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
    mocks.updateEventOccurrence.mockReset()
    mocks.mapFlyTo.mockReset()
    mocks.mapSetView.mockReset()
    mocks.mapFitBounds.mockReset()
    mocks.mapZoom = 6
    mocks.mapContainsPin = true
    sessionStorage.clear()
    document.body.style.overflow = ""
  })
  afterEach(() => { cleanupMount(mounted); mounted = null })

  it("renders a single h1 heading and gates My Events and Create Event for Guest, Non-Teacher, and Teacher", () => {
    mocks.isAuthenticated = false
    mounted = mountRoute(<CalendarPage />)
    expect(mounted.container.querySelectorAll("h1")).toHaveLength(1)
    expect(mounted.container.querySelector("h1")?.textContent).toBe(enCalendar.discovery.title)
    expect(
      Array.from(mounted.container.querySelectorAll("h2")).some(
        (h) => h.textContent === enCalendar.discovery.title,
      ),
    ).toBe(false)
    act(() => mounted.container.querySelector('button[aria-label="My Events"]').click())
    expect(mocks.openAuthModal).toHaveBeenCalledWith("login", "/workspace/events")
    expect(mounted.container.querySelector('button[aria-label="Create Event"]')).toBeNull()

    cleanupMount(mounted)
    mocks.isAuthenticated = true
    mocks.isTeacher = false
    mounted = mountRoute(<CalendarPage />)
    act(() => mounted.container.querySelector('button[aria-label="My Events"]').click())
    expect(mocks.navigate).toHaveBeenCalledWith("/workspace/events")
    expect(mounted.container.querySelector('button[aria-label="Create Event"]')).toBeNull()

    cleanupMount(mounted)
    mocks.isTeacher = true
    mounted = mountRoute(<CalendarPage />)
    act(() => mounted.container.querySelector('button[aria-label="Create Event"]').click())
    expect(mocks.navigate).toHaveBeenCalledWith("/en/cat-speak/calendar/create", {
      state: { from: "/en/cat-speak/calendar", fromCommunityCalendar: true },
    })
  })

  it("renders topic chips with disjunctive tabular-nums facet counts without duplicate left-rail checkboxes", () => {
    mounted = mountRoute(<CalendarPage />)
    const chipGroup = mounted.container.querySelector('[role="group"][aria-label="Topics"]')
    const aside = mounted.container.querySelector("aside")
    const allChip = findBtn(chipGroup, "All topics")
    const examChip = findBtn(chipGroup, "Exam Prep")
    const careerChip = findBtn(chipGroup, "Career")

    expect(aside.querySelectorAll('input[type="checkbox"]')).toHaveLength(0)
    expect(aside.querySelector('[role="group"][aria-label="Show"]')).toBeNull()
    expect(
      aside.querySelector('a[data-testid="discovery-my-events-link"]')?.getAttribute("href"),
    ).toBe("/workspace/events")

    expect(allChip.querySelector(".tabular-nums").textContent).toBe("11")
    expect(examChip.querySelector(".tabular-nums").textContent).toBe("7")
    expect(careerChip.querySelector(".tabular-nums").textContent).toBe("4")
    expect(examChip.getAttribute("aria-pressed")).toBe("false")

    act(() => examChip.click())
    expect(examChip.getAttribute("aria-pressed")).toBe("true")
    expect(mocks.discoverArgs.topicSlugs).toEqual(["exam-prep"])
    expect(careerChip.querySelector(".tabular-nums").textContent).toBe("4")

    act(() => careerChip.click())
    expect(careerChip.getAttribute("aria-pressed")).toBe("true")
    expect(mocks.discoverArgs.topicSlugs).toEqual(["exam-prep", "career"])

    act(() => allChip.click())
    expect(mocks.discoverArgs.topicSlugs).toBeUndefined()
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

  it("opens mobile Filters slide-over drawer containing unified filters + DiscoveryFilterPanel and closes cleanly", () => {
    mounted = mountRoute(<CalendarPage />)
    act(() => mounted.container.querySelector('[data-testid="mobile-filters-trigger"]').click())
    const dialog = mounted.container.querySelector('[role="dialog"]')
    expect(dialog).not.toBeNull()
    expect(dialog.querySelectorAll("select")).toHaveLength(0)
    expect(dialog.querySelectorAll('input[type="checkbox"]')).toHaveLength(0)
    expect(dialog.querySelector('[role="group"][aria-label="Format"]')).not.toBeNull()
    expect(dialog.querySelector('[role="group"][aria-label="Price"]')).not.toBeNull()
    expect(dialog.querySelector('[role="combobox"][aria-label="Date"]')).not.toBeNull()
    expect(dialog.querySelector('[role="combobox"][aria-label="In-person location"]')).not.toBeNull()
    expect(dialog.querySelector('section[aria-label="Browse by date"]')).not.toBeNull()
    expect(
      dialog.querySelector('a[data-testid="discovery-my-events-link"]')?.getAttribute("href"),
    ).toBe("/workspace/events")

    act(() => findBtn(dialog, "View results").click())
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

  it("uses progressive disclosure with zero native selects and wires keyword search, advanced filters, and Sort DiscoverySelect", () => {
    mounted = mountRoute(<CalendarPage />)
    const { container } = mounted
    expect(mocks.discoverArgs).toMatchObject({ community: "en", sort: "soonest", page: 1, pageSize: 24 })
    expect(container.querySelectorAll("select")).toHaveLength(0)
    expect(container.querySelector('[data-testid="discovery-advanced-panel"]')).toBeNull()

    const desktopToggle = container.querySelector('[data-testid="desktop-advanced-filters-toggle"]')
    expect(desktopToggle.getAttribute("aria-expanded")).toBe("false")
    expect(container.querySelector('[role="group"][aria-label="Topics"]')).not.toBeNull()

    const searchInput = container.querySelector('input[type="search"]')
    act(() => {
      setNativeValue(searchInput, "HSK")
      searchInput.dispatchEvent(new Event("input", { bubbles: true }))
    })
    const form = container.querySelector("form")
    act(() => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })))
    expect(mocks.discoverArgs.q).toBe("HSK")

    const panel = openDesktopAdvancedFilters(container)
    expect(panel).not.toBeNull()
    expect(desktopToggle.getAttribute("aria-expanded")).toBe("true")
    expect(panel.querySelectorAll("select")).toHaveLength(0)

    const formatGroup = panel.querySelector('[role="group"][aria-label="Format"]')
    const clickFormat = (label) =>
      Array.from(formatGroup.querySelectorAll("button"))
        .find((b) => b.textContent.trim() === label)
        .click()
    act(() => clickFormat("Online"))
    expect(mocks.discoverArgs.format).toBe("online")
    expect(panel.querySelector('[role="combobox"][aria-label="In-person location"]')).toBeNull()

    act(() => clickFormat("In person"))
    expect(mocks.discoverArgs.format).toBe("in_person")
    expect(panel.querySelector('[role="combobox"][aria-label="In-person location"]')).not.toBeNull()

    act(() => clickFormat("All formats"))
    expect(mocks.discoverArgs.format).toBeUndefined()

    selectCustomOption(panel, "In-person location", "Ho Chi Minh City")
    expect(mocks.discoverArgs.cityId).toBe(2)
    expect(mocks.discoverArgs.format).toBeUndefined()
    expect(mocks.discoverArgs.q).toBe("HSK")

    act(() => clickFormat("Online"))
    expect(mocks.discoverArgs.cityId).toBeUndefined()
    expect(panel.querySelector('[role="combobox"][aria-label="In-person location"]')).toBeNull()
    act(() => clickFormat("All formats"))

    const aside = container.querySelector("aside")
    expect(aside.querySelector('input[type="radio"]')).toBeNull()

    const priceGroup = panel.querySelector('[role="group"][aria-label="Price"]')
    const clickPrice = (label) =>
      Array.from(priceGroup.querySelectorAll("button"))
        .find((b) => b.textContent.trim() === label)
        .click()
    act(() => clickPrice("Free"))
    expect(mocks.discoverArgs.price).toBe("free")
    act(() => clickPrice("Paid"))
    expect(mocks.discoverArgs.price).toBe("paid")
    act(() => clickPrice("Any price"))
    expect(mocks.discoverArgs.price).toBeUndefined()

    // Collapse panel and verify active filter chips remain visible when collapsed
    act(() => clickPrice("Free"))
    act(() => findBtn(panel, "Collapse").click())
    expect(container.querySelector('[data-testid="discovery-advanced-panel"]')).toBeNull()
    expect(desktopToggle.textContent).toContain("1")
    expect(container.querySelector('[role="region"][aria-label="Active filters"]').textContent).toContain("Free")

    // Feed header uses DiscoverySelect for Sort (no Price select in header)
    expect(container.querySelector('select[aria-label="Price"]')).toBeNull()
    const sortTrigger = container.querySelector('[role="combobox"][aria-label="Sort by"]')
    expect(sortTrigger).not.toBeNull()
    selectCustomOption(container, "Sort by", "Newest")
    expect(mocks.discoverArgs.sort).toBe("newest")
    selectCustomOption(container, "Sort by", "Soonest first")
    expect(mocks.discoverArgs.sort).toBe("soonest")

    // DiscoverySelect closes on Escape and outside mousedown
    act(() => {
      sortTrigger.click()
    })
    expect(container.querySelector('[role="listbox"][aria-label="Sort by"]')).not.toBeNull()
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
    })
    expect(container.querySelector('[role="listbox"][aria-label="Sort by"]')).toBeNull()

    act(() => {
      sortTrigger.click()
    })
    expect(container.querySelector('[role="listbox"][aria-label="Sort by"]')).not.toBeNull()
    act(() => {
      document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }))
    })
    expect(container.querySelector('[role="listbox"][aria-label="Sort by"]')).toBeNull()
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
    const modalOccurrence = () =>
      container.querySelector('[data-testid="event-detail-modal"]')?.dataset.occurrenceId
    const hydrated = { q: "HSK", format: "in_person", cityId: 2, topicSlugs: ["exam-prep"], price: "free", sort: "newest" }

    expect(container.querySelector('input[type="search"]').value).toBe("HSK")
    const chipGroup = container.querySelector('[role="group"][aria-label="Topics"]')
    expect(findBtn(chipGroup, "Exam Prep").getAttribute("aria-pressed")).toBe("true")
    expect(getCustomSelectText(container, "Sort by")).toBe("Newest")

    const panel = openDesktopAdvancedFilters(container)
    const formatGroup = panel.querySelector('[role="group"][aria-label="Format"]')
    const formatBtn = (label) =>
      Array.from(formatGroup.querySelectorAll("button")).find((b) => b.textContent.trim() === label)
    const priceGroup = panel.querySelector('[role="group"][aria-label="Price"]')
    const priceBtn = (label) =>
      Array.from(priceGroup.querySelectorAll("button")).find((b) => b.textContent.trim() === label)

    expect(formatBtn("In person").getAttribute("aria-pressed")).toBe("true")
    expect(priceBtn("Free").getAttribute("aria-pressed")).toBe("true")
    expect(getCustomSelectText(panel, "In-person location")).toBe("Ho Chi Minh City")
    expect(mocks.discoverOptions?.skip).toBeFalsy()
    expect(mocks.discoverArgs).toMatchObject({ community: "en", ...hydrated, page: 1, pageSize: 24 })
    expect(mocks.discoverArgs.show).toBeUndefined()
    expect(modalOccurrence()).toBe("99")

    act(() => formatBtn("Online").click())
    expect(mocks.discoverArgs).toMatchObject({ ...hydrated, format: "online", cityId: undefined })
    expect(modalOccurrence()).toBe("99")

    act(() => container.querySelector('[data-testid="close-detail-modal"]').click())
    expect(container.querySelector('[data-testid="event-detail-modal"]')).toBeNull()
    expect(mocks.discoverArgs).toMatchObject({ ...hydrated, format: "online", cityId: undefined })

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

  it("shows legacy-show-guest-banner for guest ?show=saved on Discovery without skipping discovery", () => {
    mocks.isAuthenticated = false
    mounted = mountRoute(<CalendarPage />, "/en/cat-speak/calendar?show=saved")
    expect(mocks.discoverOptions?.skip).toBeFalsy()
    expect(mocks.discoverArgs.show).toBeUndefined()
    expect(mounted.container.textContent).toContain("HSK Prep Night")

    const banner = mounted.container.querySelector('[data-testid="legacy-show-guest-banner"]')
    expect(banner).not.toBeNull()
    expect(banner.textContent).toContain(enCalendar.discovery.savedSignInTitle)
    expect(banner.textContent).toContain(enCalendar.discovery.legacyShowSavedBanner)
    expect(banner.querySelector('a[href="/workspace/events?filter=type:saved"]')).not.toBeNull()

    const signInBtn = findBtn(banner, enCalendar.discovery.signInButton)
    expect(signInBtn).not.toBeUndefined()
    act(() => signInBtn.click())
    expect(mocks.openAuthModal).toHaveBeenCalledWith("login", "/workspace/events?filter=type:saved")

    const dismissBtn = banner.querySelector(`button[aria-label="${enCalendar.discovery.legacyShowViewAll}"]`)
    expect(dismissBtn).not.toBeNull()
    act(() => dismissBtn.click())
    expect(mounted.container.querySelector('[data-testid="legacy-show-guest-banner"]')).toBeNull()
  })

  it("redirects authenticated ?show=saved to /workspace/events?filter=type:saved and skips discovery query", () => {
    mocks.isAuthenticated = true
    mounted = mountRoute(<CalendarPage />, "/en/cat-speak/calendar?show=saved")
    expect(mocks.discoverOptions?.skip).toBe(true)
    expect(mounted.container.querySelector('[data-testid="workspace-redirect"]')?.textContent).toBe(
      "/workspace/events?filter=type:saved",
    )
  })

  it("opens the mobile filter drawer with Format/Price/Date/Location controls, mini-calendar and My Events link without Show controls and locks then restores body scroll", () => {
    mounted = mountRoute(<CalendarPage />)
    const { container } = mounted
    expect(document.body.style.overflow).toBe("")
    act(() => container.querySelector('[data-testid="mobile-filters-trigger"]').click())
    const dialog = container.querySelector('[role="dialog"]')
    expect(dialog).not.toBeNull()
    expect(document.body.style.overflow).toBe("hidden")

    expect(dialog.querySelector('[role="group"][aria-label="Show"]')).toBeNull()
    expect(dialog.querySelector("fieldset")).toBeNull()
    expect(dialog.querySelector('[role="group"][aria-label="Format"]')).not.toBeNull()
    expect(dialog.querySelector('[role="group"][aria-label="Price"]')).not.toBeNull()
    expect(dialog.querySelector('[role="combobox"][aria-label="Date"]')).not.toBeNull()
    expect(dialog.querySelector('[role="combobox"][aria-label="In-person location"]')).not.toBeNull()
    expect(dialog.querySelector('section[aria-label="Browse by date"]')).not.toBeNull()
    expect(
      dialog.querySelector('a[data-testid="discovery-my-events-link"]')?.getAttribute("href"),
    ).toBe("/workspace/events")

    act(() => dialog.querySelector('button[aria-label="Close filters"]').click())
    expect(container.querySelector('[role="dialog"]')).toBeNull()
    expect(document.body.style.overflow).toBe("")
  })

  describe("Date Browse, Day View & Show: Registered", () => {
    beforeEach(() => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date("2026-12-16T12:00:00Z"))
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it("disables past dates in the mini-calendar and enables today and upcoming dates", () => {
      mounted = mountRoute(<CalendarPage />)
      const aside = mounted.container.querySelector("aside")
      const pastBtn = aside.querySelector('button[data-date="2026-12-15"]')
      const todayBtn = aside.querySelector('button[data-date="2026-12-16"]')
      const futureBtn = aside.querySelector('button[data-date="2026-12-22"]')

      expect(pastBtn?.disabled).toBe(true)
      expect(todayBtn?.disabled).toBe(false)
      expect(todayBtn?.getAttribute("aria-current")).toBe("date")
      expect(futureBtn?.disabled).toBe(false)
    })

    it("syncs mini-calendar click to ?date=YYYY-MM-DD, DATE dropdown, Frame A2 week strip, and omits date from daily-counts", () => {
      mocks.countsData = {
        counts: [
          { date: "2026-12-22", totalEvents: 2 },
          { date: "2026-12-24", totalEvents: 1 },
        ],
      }
      mounted = mountRoute(<CalendarPage />)
      const { container } = mounted
      const aside = container.querySelector("aside")

      act(() => aside.querySelector('button[data-date="2026-12-22"]').click())

      expect(mocks.discoverArgs.date).toBe("2026-12-22")
      expect(mocks.discoverArgs.dateFrom).toBeUndefined()
      expect(mocks.discoverArgs.dateTo).toBeUndefined()
      expect(mocks.countsArgs).not.toHaveProperty("date")

      const panel = openDesktopAdvancedFilters(container)
      const dateCombo = panel.querySelector('[role="combobox"][aria-label="Date"]')
      expect(dateCombo.textContent.trim()).toBe(enCalendar.discovery.datePresets.any)
      act(() => {
        dateCombo.click()
      })
      const dateListbox = panel.querySelector('[role="listbox"][aria-label="Date"]')
      expect(Array.from(dateListbox.querySelectorAll('[role="option"]')).map((o) => o.textContent.trim())).toEqual([
        enCalendar.discovery.datePresets.any,
        enCalendar.discovery.datePresets.today,
        enCalendar.discovery.datePresets.tomorrow,
        enCalendar.discovery.datePresets.thisWeekend,
        enCalendar.discovery.datePresets.thisWeek,
        enCalendar.discovery.datePresets.nextWeek,
      ])

      expect(container.textContent).toContain(enCalendar.discovery.browsingByDate)
      expect(container.textContent).toContain("Tuesday, December 22")
      expect(findBtn(container, enCalendar.discovery.allDates)).not.toBeUndefined()
      expect(container.querySelector('#discovery-week-thisWeek')).toBeNull()
      expect(container.querySelectorAll('[role="region"][aria-label="Active filters"]')).toHaveLength(1)
    })

    it("sends resolved dateFrom/dateTo to discoverEvents when selecting a DATE preset", () => {
      mounted = mountRoute(<CalendarPage />)
      const panel = openDesktopAdvancedFilters(mounted.container)

      selectCustomOption(panel, "Date", enCalendar.discovery.datePresets.today)
      expect(mocks.discoverArgs.date).toBeUndefined()
      expect(mocks.discoverArgs.dateFrom).toBe("2026-12-16")
      expect(mocks.discoverArgs.dateTo).toBe("2026-12-16")

      selectCustomOption(panel, "Date", enCalendar.discovery.datePresets.thisWeekend)
      expect(mocks.discoverArgs.date).toBeUndefined()
      expect(mocks.discoverArgs.dateFrom).toBe("2026-12-19")
      expect(mocks.discoverArgs.dateTo).toBe("2026-12-20")
      expect(
        mounted.container.querySelector('[role="region"][aria-label="Active filters"]').textContent,
      ).toContain(enCalendar.discovery.datePresets.thisWeekend)
    })

    it("renders Frame A3 empty day with closest upcoming prev/next jumps and resets on See all dates", () => {
      mocks.discoverData = { events: [], total: 0, hasMore: false, topicFacets: {} }
      mocks.countsData = {
        counts: [
          { date: "2026-12-10", totalEvents: 5 },
          { date: "2026-12-18", totalEvents: 2 },
          { date: "2026-12-26", totalEvents: 3 },
        ],
      }
      mounted = mountRoute(<CalendarPage />, "/en/cat-speak/calendar?date=2026-12-22")
      const { container } = mounted

      expect(container.textContent).toContain("No events on Tuesday, December 22")
      const emptySection = Array.from(container.querySelectorAll("section")).find(
        (s) => s.querySelector(":scope > h3")?.textContent?.includes("No events on Tuesday, December 22"),
      )
      expect(emptySection).not.toBeUndefined()
      expect(emptySection.querySelector('button[data-date="2026-12-10"]')).toBeNull()
      const prevJump = emptySection.querySelector('button[data-date="2026-12-18"]')
      const nextJump = emptySection.querySelector('button[data-date="2026-12-26"]')
      expect(prevJump?.textContent).toContain("[2]")
      expect(nextJump?.textContent).toContain("[3]")

      act(() => nextJump.click())
      expect(mocks.discoverArgs.date).toBe("2026-12-26")

      act(() => findBtn(container, enCalendar.discovery.seeAllDates).click())
      expect(mocks.discoverArgs.date).toBeUndefined()
      expect(findBtn(container, enCalendar.discovery.allDates)).toBeUndefined()
    })

    it("renders CONFIRMED/WAITLISTED badges and mini-calendar markers for authenticated users and redirects ?show=registered", () => {
      mocks.isAuthenticated = true
      mocks.countsData = {
        counts: [
          { date: "2026-12-18", totalEvents: 1, registeredEvents: 1, waitlistedEvents: 0 },
          { date: "2026-12-20", totalEvents: 1, registeredEvents: 0, waitlistedEvents: 1 },
        ],
      }
      mocks.discoverData = {
        events: [
          {
            eventId: 401,
            occurrenceId: 501,
            title: "Confirmed Meetup",
            startTime: "2026-12-18T10:00:00Z",
            registrationStatus: "CONFIRMED",
            isRegistered: true,
            isOnline: true,
          },
          {
            eventId: 402,
            occurrenceId: 502,
            title: "Waitlisted Meetup",
            startTime: "2026-12-20T10:00:00Z",
            registrationStatus: "WAITLISTED",
            waitlistPosition: 2,
            isOnline: true,
          },
        ],
        total: 2,
        hasMore: false,
        topicFacets: { all: 2 },
      }

      mounted = mountRoute(<CalendarPage />)
      const { container } = mounted
      const aside = container.querySelector("aside")
      expect(aside.querySelector('[role="group"][aria-label="Show"]')).toBeNull()
      expect(
        aside.querySelector('a[data-testid="discovery-my-events-link"]')?.getAttribute("href"),
      ).toBe("/workspace/events")

      const confirmedCard = findEventCard(container, "Confirmed Meetup")
      expect(confirmedCard.textContent).toContain("Registered")
      expect(confirmedCard.querySelector("svg.w-3.h-3")).not.toBeNull()

      const waitlistedCard = findEventCard(container, "Waitlisted Meetup")
      expect(waitlistedCard.textContent).toContain("Waitlisted (#2)")

      expect(
        aside.querySelector('button[data-date="2026-12-18"] [data-marker="registered"]'),
      ).not.toBeNull()
      expect(
        aside.querySelector('button[data-date="2026-12-20"] [data-marker="waitlisted"]'),
      ).not.toBeNull()

      cleanupMount(mounted)
      mounted = mountRoute(<CalendarPage />, "/en/cat-speak/calendar?show=registered")
      expect(mocks.discoverOptions?.skip).toBe(true)
      expect(mounted.container.querySelector('[data-testid="workspace-redirect"]')?.textContent).toBe(
        "/workspace/events?filter=type:registered",
      )
    })

    it("shows legacy-show-guest-banner for guest ?show=registered on Discovery without skipping discovery", () => {
      mocks.isAuthenticated = false
      mounted = mountRoute(<CalendarPage />, "/en/cat-speak/calendar?show=registered")

      expect(mocks.discoverOptions?.skip).toBeFalsy()
      expect(mocks.countsOptions?.skip).toBeFalsy()
      expect(mounted.container.textContent).toContain("HSK Prep Night")

      const banner = mounted.container.querySelector('[data-testid="legacy-show-guest-banner"]')
      expect(banner).not.toBeNull()
      expect(banner.textContent).toContain(enCalendar.discovery.registeredSignInTitle)
      expect(banner.textContent).toContain(enCalendar.discovery.legacyShowRegisteredBanner)
      expect(banner.querySelector('a[href="/workspace/events?filter=type:registered"]')).not.toBeNull()

      const signInBtn = findBtn(banner, enCalendar.discovery.signInButton)
      act(() => signInBtn.click())
      expect(mocks.openAuthModal).toHaveBeenCalledWith(
        "login",
        "/workspace/events?filter=type:registered",
      )

      const dismissBtn = banner.querySelector(`button[aria-label="${enCalendar.discovery.legacyShowViewAll}"]`)
      expect(dismissBtn).not.toBeNull()
      act(() => dismissBtn.click())
      expect(mounted.container.querySelector('[data-testid="legacy-show-guest-banner"]')).toBeNull()
    })

    it("redirects authenticated ?show=registered to /workspace/events?filter=type:registered even when discovery has a 401 error", () => {
      mocks.isAuthenticated = true
      mocks.discoverIsError = true
      mocks.discoverError = { status: 401 }

      mounted = mountRoute(<CalendarPage />, "/en/cat-speak/calendar?show=registered")

      expect(mocks.discoverOptions?.skip).toBe(true)
      expect(mounted.container.querySelector('[data-testid="workspace-redirect"]')?.textContent).toBe(
        "/workspace/events?filter=type:registered",
      )
      expect(mounted.container.textContent).not.toContain(enCalendar.discovery.errorTitle)
    })

    it("localizes mini-calendar dates by UI language while keeping community-specific Exam Prep subtitle", () => {
      mocks.language = "vi"
      mounted = mountRoute(<CalendarPage />, "/en/cat-speak/calendar?date=2026-12-25")

      const aside = mounted.container.querySelector("aside")
      const miniCalText = aside.querySelector('section[aria-label="Browse by date"]').textContent
      expect(miniCalText).toContain(formatMonthYearLabel(2026, 11, "vi"))
      expect(miniCalText).toContain(formatShortDateLabel("2026-12-25", "vi"))
      expect(miniCalText).not.toContain("Dec 2026")

      const panel = openDesktopAdvancedFilters(mounted.container)
      expect(getCustomSelectText(panel, "Date")).toBe(enCalendar.discovery.datePresets.any)
      act(() => {
        panel.querySelector('[role="combobox"][aria-label="Date"]').click()
      })
      const dateListbox = panel.querySelector('[role="listbox"][aria-label="Date"]')
      expect(Array.from(dateListbox.querySelectorAll('[role="option"]')).map((o) => o.textContent.trim())).toEqual([
        enCalendar.discovery.datePresets.any,
        enCalendar.discovery.datePresets.today,
        enCalendar.discovery.datePresets.tomorrow,
        enCalendar.discovery.datePresets.thisWeekend,
        enCalendar.discovery.datePresets.thisWeek,
        enCalendar.discovery.datePresets.nextWeek,
      ])

      const chipGroup = mounted.container.querySelector('[role="group"][aria-label="Topics"]')
      expect(findBtn(chipGroup, "Exam Prep").textContent).toContain("IELTS / TOEFL")
    })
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
    expect(onlineWithCoords).not.toHaveProperty("clearCoordinates")

    const clearedCoords = mapFormToPayload({ ...base, latitude: null, longitude: null, hadInitialCoords: true })
    expect(clearedCoords).not.toHaveProperty("latitude")
    expect(clearedCoords).not.toHaveProperty("longitude")
    expect(clearedCoords.clearCoordinates).toBe(true)

    const switchedToOnline = mapFormToPayload({ ...base, isOnline: true, latitude: 10.7769, longitude: 106.7009, hadInitialCoords: true })
    expect(switchedToOnline).not.toHaveProperty("latitude")
    expect(switchedToOnline).not.toHaveProperty("longitude")
    expect(switchedToOnline.clearCoordinates).toBe(true)

    const updatedCoords = mapFormToPayload({ ...base, latitude: 21.0285, longitude: 105.8542, hadInitialCoords: true })
    expect(updatedCoords.latitude).toBe(21.0285)
    expect(updatedCoords.longitude).toBe(105.8542)
    expect(updatedCoords).not.toHaveProperty("clearCoordinates")
  })

  it("useEventForm sends overriddenLatitude/overriddenLongitude or clearCoordinates for occurrence edits without event-level lat/lng", async () => {
    const onSuccess = vi.fn()
    mocks.updateEventOccurrence.mockImplementation(() => ({ unwrap: () => Promise.resolve({}) }))
    let latestForm
    const InterceptHarness = ({ editEvent }) => {
      const form = useEventForm(onSuccess, editEvent, (payload, performSave) => performSave(payload, "occurrence"))
      React.useEffect(() => {
        latestForm = form
      })
      return null
    }
    const futureStart = new Date(Date.now() + 3_600_000)
    const futureEnd = new Date(Date.now() + 7_200_000)
    const baseEdit = {
      id: 901,
      eventId: 50,
      occurrenceId: 901,
      isRecurring: true,
      title: "Recurring Offline",
      isOnline: false,
      location: "District 1, HCMC",
      countryId: 1,
      cityId: 2,
      maxParticipants: 20,
      latitude: 10.7769,
      longitude: 106.7009,
      startTime: futureStart.toISOString(),
      endTime: futureEnd.toISOString(),
    }

    mounted = mountRoute(<InterceptHarness editEvent={baseEdit} />)
    act(() => {
      latestForm.setLatitude(21.0285)
      latestForm.setLongitude(105.8542)
    })
    await act(async () => { await latestForm.handleSubmit() })

    expect(mocks.updateEventOccurrence).toHaveBeenCalledTimes(1)
    const updateArg = mocks.updateEventOccurrence.mock.calls[0][0]
    expect(updateArg.overriddenLatitude).toBe(21.0285)
    expect(updateArg.overriddenLongitude).toBe(105.8542)
    expect(updateArg).not.toHaveProperty("latitude")
    expect(updateArg).not.toHaveProperty("longitude")
    expect(updateArg).not.toHaveProperty("clearCoordinates")

    cleanupMount(mounted)
    mocks.updateEventOccurrence.mockClear()
    mounted = mountRoute(<InterceptHarness editEvent={baseEdit} />)
    act(() => {
      latestForm.setLatitude(null)
      latestForm.setLongitude(null)
    })
    await act(async () => { await latestForm.handleSubmit() })

    expect(mocks.updateEventOccurrence).toHaveBeenCalledTimes(1)
    const clearArg = mocks.updateEventOccurrence.mock.calls[0][0]
    expect(clearArg.eventId).toBe(50)
    expect(clearArg.occurrenceId).toBe(901)
    expect(clearArg.clearCoordinates).toBe(true)
    expect(clearArg).not.toHaveProperty("latitude")
    expect(clearArg).not.toHaveProperty("longitude")
    expect(clearArg).not.toHaveProperty("overriddenLatitude")
    expect(clearArg).not.toHaveProperty("overriddenLongitude")
  })
})

describe("EventDetailHeader bookmark toggle", () => {
  let mounted
  afterEach(() => { cleanupMount(mounted); mounted = null })

  it("renders bookmark button for published events and fires onToggleBookmark with current saved state", () => {
    const onToggle = vi.fn()
    const ev = { eventId: 101, occurrenceId: 201, title: "Header Event", visibilityScope: "PUBLIC" }
    mounted = mountRoute(
      <EventDetailHeader ev={ev} isSaved={false} isBookmarkPending={false} onToggleBookmark={onToggle} />,
    )
    const saveBtn = mounted.container.querySelector(`button[aria-label="${enCalendar.discovery.saveEvent}"]`)
    expect(saveBtn).not.toBeNull()
    expect(saveBtn.getAttribute("aria-pressed")).toBe("false")
    act(() => { saveBtn.click() })
    expect(onToggle).toHaveBeenCalledWith(ev, false)

    cleanupMount(mounted)
    mounted = mountRoute(
      <EventDetailHeader ev={ev} isSaved={true} isBookmarkPending={true} onToggleBookmark={onToggle} />,
    )
    const savedBtn = mounted.container.querySelector(`button[aria-label="${enCalendar.discovery.unsaveEvent}"]`)
    expect(savedBtn).not.toBeNull()
    expect(savedBtn.getAttribute("aria-pressed")).toBe("true")
    expect(savedBtn.disabled).toBe(true)
  })
})

describe("Ticket 4 Map View, Promo Card & See on map", () => {
  let mounted
  beforeEach(() => {
    mocks.language = "en"
    mocks.calendarLocale = null
    mocks.isAuthenticated = true
    mocks.isTeacher = false
    mocks.discoverArgs = null
    mocks.discoverOptions = null
    mocks.discoverFetching = false
    mocks.discoverIsError = false
    mocks.discoverError = null
    mocks.topicsData = { items: DEFAULT_TOPICS }
    mocks.discoverData = {
      events: [
        { eventId: 101, occurrenceId: 201, title: "HSK Prep Night", startTime: "2026-12-18T10:00:00Z", primaryTopic: { slug: "exam-prep" }, isOnline: true },
        { eventId: 102, occurrenceId: 202, title: "Career Coffee", startTime: "2026-12-19T10:00:00Z", primaryTopic: { slug: "career" }, isOnline: false, location: "District 1, HCMC", latitude: 10.7769, longitude: 106.7009 },
      ],
      cities: [
        { cityId: 2, cityName: "Ho Chi Minh City" },
        { cityId: 3, cityName: "Hanoi" },
      ],
      onlineCount: 1,
      offlineCount: 1,
      excludedOnlineCount: 1,
      total: 2,
      hasMore: false,
      topicFacets: { all: 2, "exam-prep": { count: 1 }, career: { count: 1 } },
    }
    mocks.mapFlyTo.mockReset()
    mocks.mapSetView.mockReset()
    mocks.mapFitBounds.mockReset()
    mocks.mapZoom = 6
    mocks.mapContainsPin = true
    mocks.setSearchParamsCalls = []
  })
  afterEach(() => { cleanupMount(mounted); mounted = null })

  it("toggles between Grid and Map · in person views and updates view=map query", () => {
    mounted = mountRoute(<CalendarPage />)
    const { container } = mounted
    const viewGroup = container.querySelector(`[role="group"][aria-label="${enCalendar.discovery.viewModeLabel}"]`)
    const gridBtn = findBtn(viewGroup, enCalendar.discovery.gridView)
    const mapBtn = findBtn(viewGroup, enCalendar.discovery.mapInPerson)

    expect(gridBtn.getAttribute("aria-pressed")).toBe("true")
    expect(mapBtn.getAttribute("aria-pressed")).toBe("false")
    expect(container.querySelector('[data-testid="discovery-leaflet-map"]')).toBeNull()

    act(() => { mapBtn.click() })
    expect(mocks.discoverArgs.view).toBe("map")
    expect(mapBtn.getAttribute("aria-pressed")).toBe("true")
    expect(gridBtn.getAttribute("aria-pressed")).toBe("false")
    expect(container.querySelector('[data-testid="discovery-leaflet-map"]')).not.toBeNull()

    act(() => { gridBtn.click() })
    expect(mocks.discoverArgs.view).toBeUndefined()
    expect(container.querySelector('[data-testid="discovery-leaflet-map"]')).toBeNull()
  })

  it("renders inline Meet learners in person promo card with generic or city copy and hides when online or offlineCount=0", () => {
    mounted = mountRoute(<CalendarPage />)
    const { container } = mounted
    expect(container.textContent).toContain(enCalendar.discovery.mapPromoTitle)
    expect(container.textContent).toContain("1 in-person event matches your filters.")

    const panel = openDesktopAdvancedFilters(container)
    selectCustomOption(panel, "In-person location", "Ho Chi Minh City")
    expect(container.textContent).toContain("1 in-person event in Ho Chi Minh City matches your filters.")

    const formatGroup = panel.querySelector('[role="group"][aria-label="Format"]')
    const onlineBtn = Array.from(formatGroup.querySelectorAll("button")).find((b) => b.textContent.trim() === "Online")
    act(() => { onlineBtn.click() })
    expect(container.textContent).not.toContain(enCalendar.discovery.mapPromoTitle)

    cleanupMount(mounted)
    mocks.discoverData = { ...mocks.discoverData, offlineCount: 0 }
    mounted = mountRoute(<CalendarPage />)
    expect(mounted.container.textContent).not.toContain(enCalendar.discovery.mapPromoTitle)
  })

  it("opens map view with selected pin preview on See on map, zooms in from zoom 6, and opens EventDetailModal on View details", () => {
    mounted = mountRoute(<CalendarPage />)
    const { container } = mounted
    const seeOnMapBtn = findBtn(container, enCalendar.discovery.seeOnMap)
    expect(seeOnMapBtn).not.toBeUndefined()
    expect(seeOnMapBtn.className).toContain("min-h-[44px]")

    act(() => { seeOnMapBtn.click() })
    expect(mocks.discoverArgs.view).toBe("map")
    expect(mocks.mapFlyTo).toHaveBeenCalledWith(
      [10.7769, 106.7009],
      13,
      expect.objectContaining({ animate: true }),
    )
    const previewDialog = container.querySelector('[role="dialog"][aria-label="Career Coffee"]')
    expect(previewDialog).not.toBeNull()

    act(() => { findBtn(previewDialog, enCalendar.discovery.viewDetails).click() })
    const modal = container.querySelector('[data-testid="event-detail-modal"]')
    expect(modal?.dataset.eventId).toBe("102")
    expect(modal?.dataset.occurrenceId).toBe("202")
    act(() => { container.querySelector('[data-testid="close-detail-modal"]').click() })

    // Changing a filter clears selectedMapEvent cleanly
    const panel = openDesktopAdvancedFilters(container)
    selectCustomOption(panel, "In-person location", "Hanoi")
    expect(container.querySelector('[role="dialog"][aria-label="Career Coffee"]')).toBeNull()
  })

  it("shows online excluded notice pill on map view and returns to Grid view when clicked", () => {
    mounted = mountRoute(<CalendarPage />, "/en/cat-speak/calendar?view=map")
    const { container } = mounted
    const noticeBtn = findBtn(container, "1 online event isn't on the map — view list")
    expect(noticeBtn).not.toBeUndefined()

    act(() => { noticeBtn.click() })
    expect(mocks.discoverArgs.view).toBeUndefined()
    expect(container.querySelector('[data-testid="discovery-leaflet-map"]')).toBeNull()
  })

  it("renders localized headerSummary in Vietnamese without hardcoded English 'events' and applies polish classes", () => {
    mocks.language = "vi"
    mocks.calendarLocale = viCalendar
    mocks.discoverData = {
      ...mocks.discoverData,
      events: [],
      total: 0,
      onlineCount: 0,
      offlineCount: 0,
      excludedOnlineCount: 0,
    }
    mounted = mountRoute(<CalendarPage />, "/vi/cat-speak/calendar")
    const { container } = mounted

    expect(container.textContent).toContain("0 sự kiện · 0 trực tuyến, 0 trực tiếp")
    expect(container.textContent).not.toMatch(/\b0\s+events?\b/i)

    const mobileFiltersBtn = container.querySelector('[data-testid="mobile-filters-trigger"]')
    expect(mobileFiltersBtn?.textContent).toContain(viCalendar.discovery.filtersButton)
    expect(mobileFiltersBtn?.className).toContain("min-h-[42px]")
    const sortTrigger = container.querySelector(`[role="combobox"][aria-label="${viCalendar.discovery.sortLabel}"]`)
    expect(sortTrigger?.className).toContain("min-h-[40px]")
    expect(container.querySelectorAll("select")).toHaveLength(0)
  })

  it("falls back EventThumb to topic gradient monogram when a remote thumbnailUrl fails to load in map view", () => {
    mocks.discoverData = {
      ...mocks.discoverData,
      events: [
        {
          eventId: 102,
          occurrenceId: 202,
          title: "Broken Thumb Meetup",
          startTime: "2026-12-19T10:00:00Z",
          thumbnailUrl: "https://cdn.example.com/missing.jpg",
          primaryTopic: { slug: "career" },
          isOnline: false,
          location: "District 1, HCMC",
          latitude: 10.7769,
          longitude: 106.7009,
        },
      ],
      onlineCount: 0,
      offlineCount: 1,
      excludedOnlineCount: 0,
      total: 1,
    }
    mounted = mountRoute(<CalendarPage />, "/en/cat-speak/calendar?view=map")
    const { container } = mounted
    const rowBtn = findBtn(container, "Broken Thumb Meetup")
    expect(rowBtn).not.toBeUndefined()
    const brokenImg = rowBtn.querySelector('img[src="https://cdn.example.com/missing.jpg"]')
    expect(brokenImg).not.toBeNull()

    act(() => {
      brokenImg.dispatchEvent(new Event("error"))
    })
    expect(rowBtn.querySelector('img[src="https://cdn.example.com/missing.jpg"]')).toBeNull()
    const fallbackTile = rowBtn.querySelector("span.bg-gradient-to-br")
    expect(fallbackTile).not.toBeNull()
    expect(fallbackTile.textContent).toBe("B")
  })

  it("passes preventScrollReset: true on all discovery setSearchParams updates and closeDetail", () => {
    mounted = mountRoute(<CalendarPage />, "/en/cat-speak/calendar?occurrenceId=99")
    const { container } = mounted

    const searchInput = container.querySelector('input[type="search"]')
    act(() => {
      setNativeValue(searchInput, "HSK")
      searchInput.dispatchEvent(new Event("input", { bubbles: true }))
    })
    act(() => {
      container.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
    })

    const chipGroup = container.querySelector('[role="group"][aria-label="Topics"]')
    act(() => findBtn(chipGroup, "Exam Prep").click())
    act(() => findBtn(chipGroup, "All topics").click())
    const panel = openDesktopAdvancedFilters(container)
    act(() => findBtn(panel, enCalendar.discovery.format.online).click())
    act(() => findBtn(container, enCalendar.discovery.clearAll).click())
    act(() => container.querySelector('[data-testid="close-detail-modal"]').click())

    expect(mocks.setSearchParamsCalls.length).toBeGreaterThanOrEqual(6)
    mocks.setSearchParamsCalls.forEach(([, opts]) => {
      expect(opts).toEqual(expect.objectContaining({ preventScrollReset: true }))
    })
  })

  it("renders all 3 week sections with badge 0 when unfiltered community has 0 events, and single empty card when filtered", () => {
    mocks.discoverData = { events: [], total: 0, hasMore: false, topicFacets: {} }
    mounted = mountRoute(<CalendarPage />)
    const { container } = mounted

    const weekIds = ["thisWeek", "nextWeek", "later"]
    weekIds.forEach((key) => {
      const heading = container.querySelector(`#discovery-week-${key}`)
      expect(heading).not.toBeNull()
      expect(heading.textContent).toBe(enCalendar.discovery.weekGroups[key])
      const section = heading.closest("section")
      expect(section.querySelector(".tabular-nums").textContent).toBe("0")
      expect(section.textContent).toContain(enCalendar.discovery.emptyTitle)
    })
    expect(container.textContent.match(new RegExp(enCalendar.discovery.emptySubtitle, "g"))).toHaveLength(1)

    cleanupMount(mounted)
    mounted = mountRoute(<CalendarPage />, "/en/cat-speak/calendar?q=nonexistent")
    expect(mounted.container.querySelector("#discovery-week-thisWeek")).toBeNull()
    expect(mounted.container.querySelector("#discovery-week-nextWeek")).toBeNull()
    expect(mounted.container.querySelector("#discovery-week-later")).toBeNull()
    expect(mounted.container.textContent).toContain(enCalendar.discovery.emptyFilteredTitle)
  })

  it("keeps unified search bar border static without focus ring or border flash and applies neutral focus-visible rings on DiscoverySelect triggers", () => {
    mounted = mountRoute(<CalendarPage />)
    const { container } = mounted

    const searchForm = container.querySelector("form")
    const searchInput = searchForm.querySelector('input[type="search"]')
    const searchContainerClasses = searchForm.parentElement.className
    expect(searchContainerClasses).toContain("border-neutral-200")
    expect(searchContainerClasses).toContain("dark:border-neutral-800")
    expect(searchContainerClasses).not.toMatch(/focus(?:-within)?:border-/)
    expect(searchContainerClasses).not.toMatch(/focus(?:-within)?:ring/)
    expect(searchContainerClasses).not.toContain("focus-within:ring-[var(--cath-primary,#990011)]")
    expect(searchContainerClasses).not.toContain("dark:focus-within:ring-red-400")
    expect(searchInput.className).toContain("focus:outline-none")
    expect(searchInput.className).toContain("focus-visible:outline-none")
    expect(searchInput.className).toContain("focus:ring-0")

    const panel = openDesktopAdvancedFilters(container)
    const cityCombo = panel.querySelector('[role="combobox"][aria-label="In-person location"]')
    const dateCombo = panel.querySelector('[role="combobox"][aria-label="Date"]')
    const sortCombo = container.querySelector('[role="combobox"][aria-label="Sort by"]')
    ;[cityCombo, dateCombo, sortCombo].forEach((triggerEl) => {
      expect(triggerEl).not.toBeNull()
      expect(triggerEl.className).toContain("focus-visible:ring-2")
      expect(triggerEl.className).toContain("focus-visible:ring-neutral-400")
      expect(triggerEl.className).toContain("dark:focus-visible:ring-neutral-500")
      expect(triggerEl.className).not.toContain("focus-visible:ring-[var(--cath-primary,#990011)]")
    })
  })

  it("omits 'Showing X of Y events' footer when events exist with hasMore: false", () => {
    mounted = mountRoute(<CalendarPage />)
    expect(mounted.container.textContent).not.toMatch(/Showing \d+ of \d+ events/i)

    cleanupMount(mounted)
    mocks.language = "vi"
    mocks.calendarLocale = viCalendar
    mounted = mountRoute(<CalendarPage />, "/vi/cat-speak/calendar")
    expect(mounted.container.textContent).not.toMatch(/Hiển thị \d+ trên \d+ sự kiện/i)
  })
})
