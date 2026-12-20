export const LIST_TYPE_OPTIONS = ["owned", "registered", "waitlisted", "saved", "draft"]
export const LIST_STATUS_OPTIONS = ["upcoming", "past", "cancelled"]
export const LIST_FORMAT_OPTIONS = ["online", "offline"]
export const EMPTY_LIST_FILTER = { types: [], statuses: [], formats: [] }

const ALLOWED_BY_FACET = {
  type: { key: "types", options: LIST_TYPE_OPTIONS },
  status: { key: "statuses", options: LIST_STATUS_OPTIONS },
  format: { key: "formats", options: LIST_FORMAT_OPTIONS },
}

const DISPLAY_FALLBACK_STRINGS = [
  "creatorName",
  "creatorAvatarUrl",
  "thumbnailUrl",
  "cityName",
  "countryName",
  "description",
]

export function readEventsList(data) {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.events)) return data.events
  if (Array.isArray(data?.occurrences)) return data.occurrences
  if (Array.isArray(data?.items)) return data.items
  return []
}

function dedupeAllowed(values, allowedOptions) {
  if (!Array.isArray(values)) return []
  const allowed = new Set(allowedOptions)
  const seen = new Set()
  const result = []
  for (const raw of values) {
    const token = typeof raw === "string" ? raw.trim() : ""
    if (!token || !allowed.has(token) || seen.has(token)) continue
    seen.add(token)
    result.push(token)
  }
  return result
}

export function parseListFilter(raw) {
  const result = { types: [], statuses: [], formats: [] }
  if (typeof raw !== "string" || !raw.trim()) return result

  for (const segment of raw.split(";")) {
    const colonIndex = segment.indexOf(":")
    if (colonIndex <= 0) continue
    const facetConfig = ALLOWED_BY_FACET[segment.slice(0, colonIndex).trim()]
    if (!facetConfig) continue
    const tokens = segment.slice(colonIndex + 1).split(",")
    result[facetConfig.key] = dedupeAllowed([...result[facetConfig.key], ...tokens], facetConfig.options)
  }

  return result
}

export function serializeListFilter(filterState) {
  if (!filterState) return ""
  const parts = []
  const facets = [
    ["type", filterState.types, LIST_TYPE_OPTIONS],
    ["status", filterState.statuses, LIST_STATUS_OPTIONS],
    ["format", filterState.formats, LIST_FORMAT_OPTIONS],
  ]

  for (const [label, values, allowedOptions] of facets) {
    const clean = dedupeAllowed(values, allowedOptions)
    const ordered = allowedOptions.filter((option) => clean.includes(option))
    if (ordered.length > 0) parts.push(`${label}:${ordered.join(",")}`)
  }

  return parts.join(";")
}

export function countActiveListFilters(filterState) {
  if (!filterState) return 0
  const len = (arr) => (Array.isArray(arr) ? arr.length : 0)
  return len(filterState.types) + len(filterState.statuses) + len(filterState.formats)
}

export function normalizeSubOccurrence(sub, parent) {
  const s = sub || {}
  return {
    id: s.id ?? s.occurrenceId,
    occurrenceId: s.occurrenceId ?? s.id,
    title: s.title ?? parent?.title ?? "",
    startTime: s.startTime ?? null,
    endTime: s.endTime ?? null,
    isOnline: s.isOnline ?? parent?.isOnline ?? false,
    location: s.location ?? parent?.location ?? "",
    ticketPrice: s.ticketPrice ?? parent?.ticketPrice ?? 0,
    registeredCount: Number(s.registeredCount ?? 0),
    maxParticipants: s.maxParticipants ?? null,
    isCancelled: Boolean(s.isCancelled),
    cancellationReason: s.cancellationReason ?? null,
    isEnded: Boolean(s.isEnded),
    latitude: s.latitude ?? null,
    longitude: s.longitude ?? null,
  }
}

function normalizeSubOccurrences(raw) {
  if (!Array.isArray(raw?.subOccurrences)) return []
  return raw.subOccurrences.filter(Boolean).map((sub) => normalizeSubOccurrence(sub, raw))
}

function pickSharedFields(raw) {
  return {
    title: raw.title ?? "",
    color: raw.color ?? null,
    startTime: raw.startTime ?? null,
    endTime: raw.endTime ?? null,
    isOnline: Boolean(raw.isOnline),
    location: raw.location ?? "",
    cityName: raw.cityName ?? null,
    countryName: raw.countryName ?? null,
    latitude: raw.latitude ?? null,
    longitude: raw.longitude ?? null,
    thumbnailUrl: raw.thumbnailUrl ?? null,
    description: raw.description ?? null,
    ticketPrice: raw.ticketPrice ?? null,
    languageCommunity: raw.languageCommunity ?? null,
    recurringEventId: raw.recurringEventId ?? null,
    creatorId: raw.creatorId ?? null,
    creatorName: raw.creatorName ?? null,
    creatorAvatarUrl: raw.creatorAvatarUrl ?? null,
    visibilityScope: raw.visibilityScope ?? null,
  }
}

export function normalizeOwnedItem(raw = {}) {
  const isRecurringGroup = Boolean(raw.isRecurringGroup)
  return {
    ...pickSharedFields(raw),
    source: "owned",
    eventId: raw.eventId ?? raw.recurringEventId ?? raw.id,
    id: raw.id ?? raw.eventId,
    occurrenceId: isRecurringGroup ? null : (raw.occurrenceId ?? raw.id ?? null),
    isDraft: Boolean(raw.isDraft),
    updatedAt: raw.updatedAt ?? raw.createdAt ?? null,
    createdAt: raw.createdAt ?? null,
    isCancelled: Boolean(raw.isCancelled),
    cancellationReason: raw.cancellationReason ?? null,
    isEnded: Boolean(raw.isEnded),
    registeredCount: Number(raw.registeredCount ?? 0),
    maxParticipants: raw.maxParticipants ?? null,
    creatorIsTeacher: raw.creatorIsTeacher !== false,
    isSaved: false,
    isRecurringGroup,
    subOccurrences: normalizeSubOccurrences(raw),
  }
}

export function normalizeDraftItem(raw = {}) {
  return {
    ...pickSharedFields(raw),
    source: "owned",
    isDraft: true,
    eventId: raw.eventId ?? raw.id,
    id: raw.id ?? raw.eventId,
    occurrenceId: null,
    updatedAt: raw.updatedAt ?? raw.createdAt ?? null,
    createdAt: raw.createdAt ?? null,
    isCancelled: false,
    cancellationReason: null,
    isEnded: false,
    registeredCount: Number(raw.registeredCount ?? 0),
    maxParticipants: raw.maxParticipants ?? null,
    creatorIsTeacher: true,
    isSaved: false,
    isRecurringGroup: false,
    subOccurrences: [],
  }
}

export function normalizeRegisteredItem(raw = {}) {
  const isRecurringGroup = Boolean(raw.isRecurringGroup)
  const registrationStatus = raw.registrationStatus || "CONFIRMED"
  return {
    ...pickSharedFields(raw),
    source: registrationStatus === "WAITLISTED" ? "waitlisted" : "registered",
    registrationStatus,
    waitlistPosition: raw.waitlistPosition ?? null,
    registeredAt: raw.registeredAt ?? null,
    eventId: raw.eventId ?? raw.recurringEventId ?? raw.id,
    id: raw.id ?? raw.eventId,
    occurrenceId: isRecurringGroup ? null : (raw.occurrenceId ?? raw.id ?? null),
    isDraft: false,
    isCancelled: Boolean(raw.isCancelled),
    cancellationReason: raw.cancellationReason ?? null,
    isEnded: Boolean(raw.isEnded),
    registeredCount: Number(raw.registeredCount ?? 0),
    maxParticipants: raw.maxParticipants ?? null,
    creatorIsTeacher: Boolean(raw.creatorIsTeacher),
    isSaved: false,
    isRecurringGroup,
    subOccurrences: normalizeSubOccurrences(raw),
  }
}

export function normalizeSavedItem(raw = {}) {
  const isRecurringGroup = Boolean(raw.isRecurringGroup)
  return {
    ...pickSharedFields(raw),
    source: "saved",
    eventId: raw.eventId ?? raw.recurringEventId ?? raw.id,
    id: raw.occurrenceId ?? raw.eventId ?? raw.id,
    occurrenceId: isRecurringGroup ? null : (raw.occurrenceId ?? null),
    isDraft: false,
    isCancelled: Boolean(raw.isCancelled),
    cancellationReason: raw.cancellationReason ?? null,
    isEnded: Boolean(raw.isEnded),
    savedAt: raw.savedAt ?? null,
    registeredCount: Number(raw.registeredCount ?? 0),
    maxParticipants: raw.maxParticipants ?? null,
    creatorIsTeacher: Boolean(raw.creatorIsTeacher),
    isSaved: true,
    isRecurringGroup,
    subOccurrences: normalizeSubOccurrences(raw),
  }
}

function getDedupeKey(item) {
  if (item.eventId != null) return `event:${String(item.eventId)}`
  return `${item.source}:${String(item.id ?? item.occurrenceId ?? item.title)}`
}

function mergeCollisionMetadata(kept, incoming) {
  const merged = {
    ...kept,
    isSaved: Boolean(kept.isSaved || incoming.isSaved),
    savedAt: kept.savedAt ?? incoming.savedAt ?? null,
    registeredCount: kept.registeredCount ?? incoming.registeredCount ?? 0,
    maxParticipants: kept.maxParticipants ?? incoming.maxParticipants ?? null,
    ticketPrice: kept.ticketPrice ?? incoming.ticketPrice ?? null,
  }
  for (const field of DISPLAY_FALLBACK_STRINGS) {
    merged[field] = kept[field] || incoming[field] || null
  }
  return merged
}

export function deduplicateUnifiedEvents({
  owned = [],
  drafts = [],
  registered = [],
  saved = [],
} = {}) {
  const ordered = [
    ...owned.filter((item) => item && !item.isDraft),
    ...owned.filter((item) => item && item.isDraft),
    ...drafts.filter(Boolean),
    ...registered.filter(Boolean),
    ...saved.filter(Boolean),
  ]

  const map = new Map()
  for (const incoming of ordered) {
    const key = getDedupeKey(incoming)
    const kept = map.get(key)
    map.set(key, kept ? mergeCollisionMetadata(kept, incoming) : { ...incoming })
  }
  return Array.from(map.values())
}

function toMs(value) {
  if (value == null || value === "") return null
  if (typeof value === "number") return Number.isFinite(value) ? value : null
  const ms = new Date(value).getTime()
  return Number.isFinite(ms) ? ms : null
}

export function isEventLive(item, now = Date.now()) {
  if (!item || item.isDraft || item.isCancelled) return false
  if (Array.isArray(item.subOccurrences) && item.subOccurrences.length > 0) {
    return item.subOccurrences.some((s) => s && !s.isCancelled && isEventLive(s, now))
  }
  const startMs = toMs(item.startTime)
  if (startMs == null || startMs > now) return false
  const endMs = toMs(item.endTime)
  return endMs != null ? endMs > now : !item.isEnded
}

export function isEventPast(item, now = Date.now()) {
  if (!item || item.isDraft || item.isCancelled) return false

  if (Array.isArray(item.subOccurrences) && item.subOccurrences.length > 0) {
    const hasUpcomingOrLiveSub = item.subOccurrences.some((sub) => {
      if (!sub || sub.isCancelled) return false
      const ref = toMs(sub.endTime) ?? toMs(sub.startTime)
      return ref != null && ref >= now
    })
    if (hasUpcomingOrLiveSub) return false

    const hasTimestampedSub = item.subOccurrences.some(
      (sub) => sub && !sub.isCancelled && (toMs(sub.endTime) ?? toMs(sub.startTime)) != null,
    )
    if (hasTimestampedSub) return true
  }

  if (item.isEnded === true) return true
  const ref = toMs(item.endTime) ?? toMs(item.startTime)
  return ref != null && ref < now
}

export function resolveEventStatus(item, now = Date.now()) {
  if (item?.isDraft) return { key: "draft", waitlistPosition: null }
  if (item?.isCancelled) return { key: "cancelled", waitlistPosition: null }
  if (item?.source === "waitlisted" || item?.registrationStatus === "WAITLISTED") {
    return { key: "waitlisted", waitlistPosition: item?.waitlistPosition ?? null }
  }
  if (isEventLive(item, now)) return { key: "live", waitlistPosition: null }
  if (isEventPast(item, now)) return { key: "past", waitlistPosition: null }
  if (item?.source === "saved") return { key: "saved", waitlistPosition: null }
  return { key: "upcoming", waitlistPosition: null }
}

function getSortBucket(item, now) {
  const { key } = resolveEventStatus(item, now)
  if (key === "draft") return 1
  if (key === "past" || key === "cancelled") return 2
  return 0
}

function getBucketTimestamp(item, bucket) {
  if (bucket === 1) return toMs(item.updatedAt) ?? toMs(item.createdAt) ?? toMs(item.startTime)
  if (bucket === 2) return toMs(item.startTime) ?? toMs(item.savedAt) ?? toMs(item.updatedAt)
  return toMs(item.startTime)
}

export function compareUnifiedEvents(a, b, now = Date.now()) {
  const bucketA = getSortBucket(a, now)
  const bucketB = getSortBucket(b, now)
  if (bucketA !== bucketB) return bucketA - bucketB

  const msA = getBucketTimestamp(a, bucketA)
  const msB = getBucketTimestamp(b, bucketB)
  if (msA != null || msB != null) {
    if (msA == null) return 1
    if (msB == null) return -1
    if (msA !== msB) return bucketA === 0 ? msA - msB : msB - msA
  }

  return String(a?.title || "").localeCompare(String(b?.title || ""))
}

function matchesType(item, type) {
  if (type === "owned") return item.source === "owned" && !item.isDraft
  if (type === "draft") return Boolean(item.isDraft)
  if (type === "registered") return item.source === "registered"
  if (type === "waitlisted") {
    return item.source === "waitlisted" || item.registrationStatus === "WAITLISTED"
  }
  if (type === "saved") return Boolean(item.isSaved) || item.source === "saved"
  return false
}

function matchesStatus(statusKey, statusFilter) {
  if (statusFilter === "upcoming") {
    return ["upcoming", "live", "waitlisted", "saved"].includes(statusKey)
  }
  if (statusFilter === "past") return statusKey === "past"
  if (statusFilter === "cancelled") return statusKey === "cancelled"
  return false
}

function matchesQuery(item, q) {
  if (!q) return true
  const fields = [item.title, item.location, item.cityName, item.countryName, item.creatorName]
  return fields.some((value) => typeof value === "string" && value.toLowerCase().includes(q))
}

export function filterUnifiedEvents(
  items = [],
  { filterState = EMPTY_LIST_FILTER, query = "", now = Date.now() } = {},
) {
  const types = Array.isArray(filterState?.types) ? filterState.types : []
  const statuses = Array.isArray(filterState?.statuses) ? filterState.statuses : []
  const formats = Array.isArray(filterState?.formats) ? filterState.formats : []
  const normalizedQuery = typeof query === "string" ? query.trim().toLowerCase() : ""

  return items.filter((item) => {
    if (!item) return false
    if (types.length > 0 && !types.some((t) => matchesType(item, t))) return false
    if (statuses.length > 0) {
      const { key } = resolveEventStatus(item, now)
      if (!statuses.some((s) => matchesStatus(key, s))) return false
    }
    if (formats.length > 0) {
      const matchesFormat = formats.some((fmt) =>
        fmt === "online" ? Boolean(item.isOnline) : fmt === "offline" && !item.isOnline,
      )
      if (!matchesFormat) return false
    }
    return matchesQuery(item, normalizedQuery)
  })
}

export function formatTicketPrice(price, cal = {}) {
  const freeLabel = cal?.workspacePriceFree || cal?.free || cal?.freeLabel || "Miễn phí"
  if (price == null || price === "") return freeLabel
  const numeric = Number(price)
  if (Number.isNaN(numeric) || numeric <= 0) return freeLabel
  return `${new Intl.NumberFormat("vi-VN").format(numeric)} VNĐ`
}

export function getRowAccentType(item) {
  if (item?.source === "owned") return "owned"
  if (item?.source === "waitlisted" || item?.registrationStatus === "WAITLISTED") {
    return "waitlisted"
  }
  if (item?.source === "registered") return "registered"
  return "saved"
}

export function buildUnifiedList({
  ownedData,
  draftsData,
  registeredData,
  savedData,
  filterState = EMPTY_LIST_FILTER,
  query = "",
  now = Date.now(),
} = {}) {
  const owned = readEventsList(ownedData).map(normalizeOwnedItem)
  const drafts = readEventsList(draftsData).map(normalizeDraftItem)
  const registered = readEventsList(registeredData).map(normalizeRegisteredItem)
  const saved = readEventsList(savedData).map(normalizeSavedItem)

  const deduped = deduplicateUnifiedEvents({ owned, drafts, registered, saved })
  const filtered = filterUnifiedEvents(deduped, { filterState, query, now })
  return [...filtered].sort((a, b) => compareUnifiedEvents(a, b, now))
}
