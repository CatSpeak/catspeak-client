import { describe, expect, it } from "vitest"
import {
  EMPTY_LIST_FILTER,
  LIST_FORMAT_OPTIONS,
  LIST_STATUS_OPTIONS,
  LIST_TYPE_OPTIONS,
  buildUnifiedList,
  compareUnifiedEvents,
  countActiveListFilters,
  deduplicateUnifiedEvents,
  filterUnifiedEvents,
  formatTicketPrice,
  getRowAccentType,
  isEventLive,
  isEventPast,
  normalizeDraftItem,
  normalizeOwnedItem,
  normalizeRegisteredItem,
  normalizeSavedItem,
  normalizeSubOccurrence,
  parseListFilter,
  readEventsList,
  resolveEventStatus,
  serializeListFilter,
} from "../../utils/unifiedEventsList"

const NOW = new Date("2026-06-15T12:00:00Z").getTime()
const HOUR = 3600 * 1000
const iso = (offsetMs) => new Date(NOW + offsetMs).toISOString()

describe("readEventsList and filter serialization", () => {
  it("reads events, occurrences, items, direct arrays, or empty fallback", () => {
    expect(readEventsList({ events: [{ id: 1 }] })).toEqual([{ id: 1 }])
    expect(readEventsList({ occurrences: [{ id: 2 }] })).toEqual([{ id: 2 }])
    expect(readEventsList({ items: [{ id: 3 }] })).toEqual([{ id: 3 }])
    expect(readEventsList([{ id: 4 }])).toEqual([{ id: 4 }])
    expect(readEventsList(null)).toEqual([])
    expect(readEventsList({})).toEqual([])
  })

  it("exports expected allow-listed option constants", () => {
    expect(LIST_TYPE_OPTIONS).toEqual(["owned", "registered", "waitlisted", "saved", "draft"])
    expect(LIST_STATUS_OPTIONS).toEqual(["upcoming", "past", "cancelled"])
    expect(LIST_FORMAT_OPTIONS).toEqual(["online", "offline"])
    expect(EMPTY_LIST_FILTER).toEqual({ types: [], statuses: [], formats: [] })
  })

  it("parses, deduplicates, serializes, and counts active list filters", () => {
    const parsed = parseListFilter(
      "type:owned,saved,owned,bogus,;status:upcoming,unknown;format:online,;evil:ignored",
    )
    expect(parsed).toEqual({
      types: ["owned", "saved"],
      statuses: ["upcoming"],
      formats: ["online"],
    })
    expect(countActiveListFilters(parsed)).toBe(4)
    expect(serializeListFilter(parsed)).toBe("type:owned,saved;status:upcoming;format:online")
    expect(serializeListFilter({ types: ["saved", "owned"], statuses: [], formats: [] })).toBe(
      "type:owned,saved",
    )
    expect(serializeListFilter(EMPTY_LIST_FILTER)).toBe("")
    expect(parseListFilter("")).toEqual(EMPTY_LIST_FILTER)
    expect(countActiveListFilters(null)).toBe(0)
  })
})

describe("normalizers", () => {
  it("normalizes sub-occurrences with parent fallbacks", () => {
    const sub = normalizeSubOccurrence(
      { occurrenceId: 99, title: "Part 1", startTime: iso(HOUR), registeredCount: "4" },
      { isOnline: true, location: "Zoom", ticketPrice: 50000 },
    )
    expect(sub).toMatchObject({
      id: 99,
      occurrenceId: 99,
      title: "Part 1",
      isOnline: true,
      location: "Zoom",
      ticketPrice: 50000,
      registeredCount: 4,
      maxParticipants: null,
      isCancelled: false,
      isEnded: false,
    })
  })

  it("normalizes owned, draft, registered, waitlisted, and saved items", () => {
    const owned = normalizeOwnedItem({
      id: 10,
      recurringEventId: 100,
      title: "Owned Series",
      isRecurringGroup: true,
      creatorIsTeacher: undefined,
      subOccurrences: [{ id: 101, startTime: iso(HOUR) }],
    })
    expect(owned.source).toBe("owned")
    expect(owned.eventId).toBe(100)
    expect(owned.occurrenceId).toBeNull()
    expect(owned.creatorIsTeacher).toBe(true)
    expect(owned.subOccurrences).toHaveLength(1)

    const draft = normalizeDraftItem({ id: 11, title: "Draft", updatedAt: iso(-HOUR) })
    expect(draft).toMatchObject({
      source: "owned",
      isDraft: true,
      eventId: 11,
      occurrenceId: null,
      isCancelled: false,
      creatorIsTeacher: true,
      subOccurrences: [],
    })

    const waitlisted = normalizeRegisteredItem({
      id: 12,
      eventId: 200,
      registrationStatus: "WAITLISTED",
      waitlistPosition: 3,
    })
    expect(waitlisted).toMatchObject({
      source: "waitlisted",
      registrationStatus: "WAITLISTED",
      waitlistPosition: 3,
      occurrenceId: 12,
      isDraft: false,
    })

    const saved = normalizeSavedItem({
      eventId: 300,
      occurrenceId: 301,
      isEnded: 1,
      savedAt: iso(-2 * HOUR),
    })
    expect(saved).toMatchObject({
      source: "saved",
      id: 301,
      eventId: 300,
      occurrenceId: 301,
      isSaved: true,
      isEnded: true,
    })
  })
})

describe("deduplicateUnifiedEvents", () => {
  it("enforces owned published > draft > registered > saved priority and merges metadata", () => {
    const publishedOwned = normalizeOwnedItem({
      id: 1,
      eventId: 50,
      title: "Published Owned",
      registeredCount: 0,
    })
    const draftOwned = normalizeDraftItem({ id: 50, title: "Draft Duplicate" })
    const registered = normalizeRegisteredItem({
      id: 50,
      eventId: 50,
      title: "Reg",
      registeredCount: 10,
      maxParticipants: 20,
      creatorName: "Alice",
      ticketPrice: 120000,
    })
    const saved = normalizeSavedItem({
      eventId: 50,
      occurrenceId: 55,
      savedAt: iso(-HOUR),
      thumbnailUrl: "https://cdn.example.com/thumb.png",
      cityName: "Hanoi",
      countryName: "Vietnam",
      description: "Desc",
      creatorAvatarUrl: "https://cdn.example.com/avatar.png",
    })

    const result = deduplicateUnifiedEvents({
      owned: [draftOwned, publishedOwned],
      drafts: [draftOwned],
      registered: [registered],
      saved: [saved],
    })

    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({
      title: "Published Owned",
      isDraft: false,
      isSaved: true,
      savedAt: iso(-HOUR),
      registeredCount: 0,
      maxParticipants: 20,
      creatorName: "Alice",
      creatorAvatarUrl: "https://cdn.example.com/avatar.png",
      ticketPrice: 120000,
      thumbnailUrl: "https://cdn.example.com/thumb.png",
      cityName: "Hanoi",
      countryName: "Vietnam",
      description: "Desc",
    })
  })

  it("fills null/undefined registeredCount from incoming and falls back dedupe key when eventId is null", () => {
    const kept = { source: "owned", eventId: 99, registeredCount: null, maxParticipants: null }
    const incoming = { source: "saved", eventId: 99, registeredCount: 7, maxParticipants: 15, isSaved: true }
    const a = { source: "saved", id: 1, title: "A", isSaved: true }
    const b = { source: "registered", id: 1, title: "B", isSaved: false }

    const deduped = deduplicateUnifiedEvents({ owned: [kept], registered: [b], saved: [incoming, a] })
    expect(deduped).toHaveLength(3)
    expect(deduped[0]).toMatchObject({ registeredCount: 7, maxParticipants: 15, isSaved: true })
  })
})

describe("status resolution, live/past checks, sorting, filtering, and formatting", () => {
  it("evaluates isEventLive, isEventPast (including subOccurrences), and resolveEventStatus priority", () => {
    expect(isEventLive({ startTime: iso(-HOUR), endTime: iso(HOUR) }, NOW)).toBe(true)
    expect(isEventLive({ startTime: iso(-HOUR), isEnded: true }, NOW)).toBe(false)
    expect(isEventLive({ isDraft: true, startTime: iso(-HOUR), endTime: iso(HOUR) }, NOW)).toBe(false)
    expect(
      isEventLive(
        {
          startTime: iso(-5 * HOUR),
          endTime: null,
          subOccurrences: [
            { startTime: iso(-4 * HOUR), endTime: iso(-3 * HOUR), isCancelled: false },
            { startTime: iso(2 * HOUR), endTime: iso(3 * HOUR), isCancelled: false },
          ],
        },
        NOW,
      ),
    ).toBe(false)
    expect(
      isEventLive(
        {
          startTime: iso(-5 * HOUR),
          endTime: null,
          subOccurrences: [
            { startTime: iso(-HOUR), endTime: iso(HOUR), isCancelled: true },
            { startTime: iso(2 * HOUR), endTime: iso(3 * HOUR), isCancelled: false },
          ],
        },
        NOW,
      ),
    ).toBe(false)
    expect(
      isEventLive(
        {
          startTime: iso(-5 * HOUR),
          endTime: null,
          subOccurrences: [
            { startTime: iso(-4 * HOUR), endTime: iso(-3 * HOUR), isCancelled: false },
            { startTime: iso(-HOUR), endTime: iso(HOUR), isCancelled: false },
          ],
        },
        NOW,
      ),
    ).toBe(true)

    expect(isEventPast({ isDraft: true, startTime: iso(-2 * HOUR) }, NOW)).toBe(false)
    expect(isEventPast({ isCancelled: true, startTime: iso(-2 * HOUR) }, NOW)).toBe(false)
    expect(
      isEventPast(
        {
          startTime: iso(-5 * HOUR),
          subOccurrences: [
            { startTime: iso(-4 * HOUR), endTime: iso(-3 * HOUR), isCancelled: false },
            { startTime: iso(2 * HOUR), endTime: iso(3 * HOUR), isCancelled: false },
          ],
        },
        NOW,
      ),
    ).toBe(false)
    expect(
      isEventPast(
        {
          startTime: iso(-5 * HOUR),
          subOccurrences: [
            { startTime: iso(2 * HOUR), endTime: iso(3 * HOUR), isCancelled: true },
          ],
        },
        NOW,
      ),
    ).toBe(true)

    expect(resolveEventStatus({ isDraft: true, isCancelled: true }, NOW)).toEqual({
      key: "draft",
      waitlistPosition: null,
    })
    expect(resolveEventStatus({ isCancelled: true, source: "waitlisted" }, NOW)).toEqual({
      key: "cancelled",
      waitlistPosition: null,
    })
    expect(
      resolveEventStatus({ source: "waitlisted", waitlistPosition: 4, startTime: iso(-HOUR) }, NOW),
    ).toEqual({ key: "waitlisted", waitlistPosition: 4 })
    expect(resolveEventStatus({ startTime: iso(-HOUR), endTime: iso(HOUR) }, NOW)).toEqual({
      key: "live",
      waitlistPosition: null,
    })
    expect(resolveEventStatus({ source: "saved", startTime: iso(HOUR) }, NOW)).toEqual({
      key: "saved",
      waitlistPosition: null,
    })
    expect(resolveEventStatus({ source: "registered", startTime: iso(HOUR) }, NOW)).toEqual({
      key: "upcoming",
      waitlistPosition: null,
    })
  })

  it("sorts buckets in expected order with tie-breaks", () => {
    const items = [
      normalizeOwnedItem({ id: 1, title: "Past", startTime: iso(-5 * HOUR), endTime: iso(-4 * HOUR) }),
      normalizeDraftItem({ id: 2, title: "Older Draft", updatedAt: iso(-3 * HOUR) }),
      normalizeDraftItem({ id: 3, title: "Newer Draft", updatedAt: iso(-HOUR) }),
      normalizeRegisteredItem({ id: 4, title: "Later", startTime: iso(3 * HOUR) }),
      normalizeRegisteredItem({ id: 5, title: "No Time", startTime: null }),
      normalizeRegisteredItem({ id: 6, title: "Sooner", startTime: iso(HOUR) }),
      normalizeOwnedItem({ id: 7, title: "Cancelled", isCancelled: true, startTime: iso(-2 * HOUR) }),
    ]

    const sorted = [...items].sort((a, b) => compareUnifiedEvents(a, b, NOW))
    expect(sorted.map((x) => x.title)).toEqual([
      "Sooner",
      "Later",
      "No Time",
      "Newer Draft",
      "Older Draft",
      "Cancelled",
      "Past",
    ])
  })

  it("filters across type, status, format, and query facets and builds unified list", () => {
    const built = buildUnifiedList({
      ownedData: {
        events: [
          {
            id: 1,
            title: "Morning Tea",
            startTime: iso(2 * HOUR),
            isOnline: false,
            cityName: "Saigon",
            creatorName: "Minh",
          },
        ],
      },
      draftsData: { items: [{ id: 2, title: "Draft Talk", updatedAt: iso(-HOUR) }] },
      registeredData: {
        occurrences: [
          {
            id: 3,
            eventId: 3,
            title: "Waitlist Live",
            registrationStatus: "WAITLISTED",
            waitlistPosition: 2,
            startTime: iso(HOUR),
            isOnline: true,
          },
          {
            id: 4,
            eventId: 4,
            title: "Ended Reg",
            startTime: iso(-3 * HOUR),
            endTime: iso(-2 * HOUR),
            isOnline: true,
          },
        ],
      },
      savedData: [
        {
          eventId: 1,
          occurrenceId: 1,
          savedAt: iso(-HOUR),
        },
        {
          eventId: 5,
          occurrenceId: 5,
          title: "Cancelled Saved",
          isCancelled: true,
          startTime: iso(4 * HOUR),
        },
      ],
      filterState: parseListFilter("type:owned,waitlisted;status:upcoming"),
      query: "",
      now: NOW,
    })

    expect(built.map((x) => x.title)).toEqual(["Waitlist Live", "Morning Tea"])
    expect(built[1].isSaved).toBe(true)

    const searchFiltered = filterUnifiedEvents(built, {
      filterState: { types: [], statuses: [], formats: ["offline"] },
      query: "saigon",
      now: NOW,
    })
    expect(searchFiltered.map((x) => x.title)).toEqual(["Morning Tea"])
  })

  it("formats ticket prices and computes row accent types", () => {
    expect(formatTicketPrice(null)).toBe("Miễn phí")
    expect(formatTicketPrice(0, { workspacePriceFree: "Miễn phí vé", free: "Free" })).toBe("Miễn phí vé")
    expect(formatTicketPrice(0, { free: "Free" })).toBe("Free")
    expect(formatTicketPrice("invalid")).toBe("Miễn phí")
    expect(formatTicketPrice(150000)).toBe("150.000 VNĐ")

    expect(getRowAccentType({ source: "owned" })).toBe("owned")
    expect(getRowAccentType({ source: "waitlisted" })).toBe("waitlisted")
    expect(getRowAccentType({ registrationStatus: "WAITLISTED" })).toBe("waitlisted")
    expect(getRowAccentType({ source: "registered" })).toBe("registered")
    expect(getRowAccentType({ source: "saved" })).toBe("saved")
  })
})
