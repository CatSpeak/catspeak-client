import dayjs from 'dayjs'
import { EVENT_TYPE_KEYS } from '../data/calendarConstants'
import { readEventsList } from './unifiedEventsList'

const BACKFILL_NULLISH_FIELDS = [
  'latitude',
  'longitude',
  'maxParticipants',
  'savedAt',
  'creatorId',
  'creatorIsTeacher',
]

const BACKFILL_TRUTHY_FIELDS = [
  'thumbnailUrl',
  'creatorName',
  'creatorAvatarUrl',
  'description',
  'cityName',
  'countryName',
  'meetingUrl',
  'languageCommunity',
]

const isItemWaitlisted = (item) =>
  String(item?.registrationStatus || item?.status || '').toUpperCase() === 'WAITLISTED' ||
  item?.isWaitlisted === true

const resolveLocation = (primaryLoc, fallbackLoc, isOnline, t) =>
  primaryLoc ||
  fallbackLoc ||
  (isOnline
    ? t?.calendar?.online || 'Trực tuyến'
    : t?.calendar?.notAssigned || 'Chưa xác định')

const buildNormalizedEvent = (ev, sub, resolvedEventType, t) => {
  const src = sub || ev
  const isSub = Boolean(sub)
  const eventId = ev.eventId ?? ev.recurringEventId ?? ev.id ?? null
  const occurrenceId = isSub
    ? sub.id ?? sub.occurrenceId ?? null
    : resolvedEventType === EVENT_TYPE_KEYS.SAVED_EVENT
      ? ev.occurrenceId ?? null
      : ev.occurrenceId ?? ev.id ?? null

  const idSuffix = isSub
    ? occurrenceId ?? `${eventId ?? 'ev'}-${src.startTime ?? ''}`
    : occurrenceId ?? eventId ?? ev.id ?? src.startTime ?? ''

  const isOnline = Boolean(src.isOnline ?? ev.isOnline ?? false)
  const description = src.description ?? ev.description ?? ''
  const isRecurringGroupParent =
    Boolean(ev.isRecurringGroup) && !isSub && ev.occurrenceId == null
  const isRecurring = Boolean(
    isSub ||
      src.isRecurring ||
      ev.isRecurring ||
      ev.recurringEventId != null ||
      src.recurringEventId != null ||
      (Boolean(ev.isRecurringGroup) && !isRecurringGroupParent)
  )

  return {
    id: `${resolvedEventType}-${idSuffix}`,
    eventId,
    occurrenceId,
    title: src.title || ev.title || '',
    subtitle: src.subtitle ?? description,
    description,
    startTime: src.startTime ?? ev.startTime ?? null,
    endTime: src.endTime ?? ev.endTime ?? null,
    location: resolveLocation(src.location, isSub ? ev.location : '', isOnline, t),
    cityName: src.cityName ?? ev.cityName ?? null,
    countryName: src.countryName ?? ev.countryName ?? null,
    latitude: src.latitude ?? ev.latitude ?? null,
    longitude: src.longitude ?? ev.longitude ?? null,
    thumbnailUrl: src.thumbnailUrl ?? ev.thumbnailUrl ?? null,
    isOnline,
    meetingUrl: src.meetingUrl ?? ev.meetingUrl ?? null,
    ticketPrice: src.ticketPrice ?? ev.ticketPrice ?? '',
    languageCommunity: src.languageCommunity ?? ev.languageCommunity ?? null,
    registeredCount: Number(src.registeredCount ?? ev.registeredCount ?? 0),
    maxParticipants: src.maxParticipants ?? ev.maxParticipants ?? null,
    isCancelled: Boolean(src.isCancelled ?? ev.isCancelled ?? false),
    cancellationReason: src.cancellationReason ?? ev.cancellationReason ?? null,
    isEnded: Boolean(src.isEnded ?? ev.isEnded ?? false),
    isDraft: Boolean(ev.isDraft ?? false),
    savedAt: src.savedAt ?? ev.savedAt ?? null,
    registrationStatus: src.registrationStatus ?? ev.registrationStatus ?? null,
    waitlistPosition: src.waitlistPosition ?? ev.waitlistPosition ?? null,
    isSaved: Boolean(
      src.isSaved ?? ev.isSaved ?? resolvedEventType === EVENT_TYPE_KEYS.SAVED_EVENT
    ),
    isRecurringGroup: isRecurringGroupParent,
    isRecurring,
    recurringEventId:
      ev.recurringEventId ?? (ev.isRecurringGroup ? eventId : null),
    subOccurrences: Array.isArray(ev.subOccurrences) ? ev.subOccurrences : [],
    creatorId: src.creatorId ?? ev.creatorId ?? null,
    creatorName: src.creatorName ?? ev.creatorName ?? null,
    creatorAvatarUrl: src.creatorAvatarUrl ?? ev.creatorAvatarUrl ?? null,
    creatorIsTeacher: src.creatorIsTeacher ?? ev.creatorIsTeacher ?? null,
    eventType: resolvedEventType,
  }
}

const mapSessionList = (sessions, eventType, fallbackTitle, prefix, t, seenIds) => {
  const events = []
  if (!sessions?.data || !Array.isArray(sessions.data)) return events

  sessions.data.forEach((session, index) => {
    const startDateTime =
      session.rawStartTime || session.startTime || dayjs().toISOString()
    const endDateTime =
      session.rawEndTime || session.endTime || dayjs().toISOString()

    const newId = `${prefix}-${session.id || session.class?.id || `idx-${index}`}-${session.sessionNumber}`
    if (!seenIds.has(newId)) {
      seenIds.add(newId)
      const description = session.description ?? session.class?.description ?? ''
      events.push({
        id: newId,
        classId: session.class?.id,
        classLanguage: session.class?.language,
        title: session.class?.name || fallbackTitle,
        subtitle: session.sessionNumber
          ? `${t?.calendar?.session || 'Buổi'} ${session.sessionNumber}/${session.totalSessions || '?'}`
          : '',
        description,
        startTime: startDateTime,
        endTime: endDateTime,
        location: session.location || (t?.calendar?.online || 'Trực tuyến'),
        thumbnailUrl: session.thumbnailUrl || null,
        isOnline: session.isOnline || false,
        status: session.class?.status,
        eventType,
      })
    }
  })

  return events
}

/**
 * Map teacher schedule sessions from API to normalized calendar events.
 */
export const mapTeacherSessions = (sessions, t, seenIds = new Set()) =>
  mapSessionList(
    sessions,
    EVENT_TYPE_KEYS.TEACHING_SCHEDULE,
    t?.calendar?.teachingSchedule || 'Lịch dạy',
    'teaching',
    t,
    seenIds
  )

/**
 * Map student schedule sessions from API to normalized calendar events.
 */
export const mapStudentSessions = (sessions, t, seenIds = new Set()) =>
  mapSessionList(
    sessions,
    EVENT_TYPE_KEYS.STUDENT_SCHEDULE,
    t?.calendar?.studentSchedule || 'Lịch học',
    'student',
    t,
    seenIds
  )

/**
 * Process a generic list of events/occurrences (my-events, registered-events, waitlisted-events, saved-events).
 */
export const processEventsList = (list, eventType, seenIds = new Set(), t = {}) => {
  const events = []
  if (!list || !Array.isArray(list)) return events

  list.forEach((ev) => {
    if (!ev) return

    if (
      ev.isRecurringGroup &&
      Array.isArray(ev.subOccurrences) &&
      ev.subOccurrences.length > 0
    ) {
      ev.subOccurrences.forEach((sub) => {
        if (!sub) return
        const resolvedType =
          eventType === EVENT_TYPE_KEYS.REGISTERED_EVENT &&
          (isItemWaitlisted(sub) || isItemWaitlisted(ev))
            ? EVENT_TYPE_KEYS.WAITLISTED_EVENT
            : eventType

        const normalized = buildNormalizedEvent(ev, sub, resolvedType, t)
        if (!seenIds.has(normalized.id)) {
          seenIds.add(normalized.id)
          events.push(normalized)
        }
      })
    } else {
      const resolvedType =
        eventType === EVENT_TYPE_KEYS.REGISTERED_EVENT && isItemWaitlisted(ev)
          ? EVENT_TYPE_KEYS.WAITLISTED_EVENT
          : eventType

      const normalized = buildNormalizedEvent(ev, null, resolvedType, t)
      if (!seenIds.has(normalized.id)) {
        seenIds.add(normalized.id)
        events.push(normalized)
      }
    }
  })

  return events
}

const getCanonicalOccurrenceKey = (ev) => {
  if (ev.eventId == null) return null
  return `event:${String(ev.eventId)}::${String(ev.occurrenceId ?? ev.startTime ?? ev.id)}`
}

const mergeBackfillMetadata = (kept, incoming) => {
  if (incoming.isSaved || incoming.eventType === EVENT_TYPE_KEYS.SAVED_EVENT) {
    kept.isSaved = true
  }
  for (const field of BACKFILL_NULLISH_FIELDS) {
    if (kept[field] == null && incoming[field] != null) {
      kept[field] = incoming[field]
    }
  }
  for (const field of BACKFILL_TRUTHY_FIELDS) {
    if (!kept[field] && incoming[field]) {
      kept[field] = incoming[field]
    }
  }
  if (!kept.subtitle && incoming.description) {
    kept.subtitle = incoming.description
  }
  if (
    (kept.registeredCount == null || kept.registeredCount === 0) &&
    incoming.registeredCount > 0
  ) {
    kept.registeredCount = incoming.registeredCount
  }
  if (
    (kept.ticketPrice == null || kept.ticketPrice === '') &&
    incoming.ticketPrice != null &&
    incoming.ticketPrice !== ''
  ) {
    kept.ticketPrice = incoming.ticketPrice
  }
}

/**
 * Build all normalized calendar events from multiple API sources.
 * Deduplicates overlapping events using ownership priority:
 * my-event (3) > registered-event / waitlisted-event (2) > saved-event (1).
 * Class sessions (teaching-schedule, student-schedule) are always kept separately.
 */
export const buildAllEvents = (
  {
    teacherScheduleSessions,
    studentScheduleSessions,
    myEvents,
    registeredEvents,
    studentRegisteredEvents,
    savedEvents,
  } = {},
  t = {}
) => {
  const sessionSeenIds = new Set()
  const sessionEvents = [
    ...mapTeacherSessions(teacherScheduleSessions, t, sessionSeenIds),
    ...mapStudentSessions(studentScheduleSessions, t, sessionSeenIds),
  ]

  const myProcessed = processEventsList(
    readEventsList(myEvents),
    EVENT_TYPE_KEYS.MY_EVENT,
    new Set(),
    t
  )
  const regProcessed = processEventsList(
    readEventsList(registeredEvents),
    EVENT_TYPE_KEYS.REGISTERED_EVENT,
    new Set(),
    t
  )
  const studentRegProcessed = processEventsList(
    readEventsList(studentRegisteredEvents),
    EVENT_TYPE_KEYS.REGISTERED_EVENT,
    new Set(),
    t
  )
  const savedProcessed = processEventsList(
    readEventsList(savedEvents),
    EVENT_TYPE_KEYS.SAVED_EVENT,
    new Set(),
    t
  )

  const savedEventIds = new Set(
    savedProcessed
      .filter((ev) => ev.eventId != null)
      .map((ev) => String(ev.eventId))
  )

  const keptEvents = []
  const occurrenceMap = new Map()
  const byEventIdMap = new Map()
  const seenEventIdsWithHigherPriority = new Set()
  const fallbackIdSet = new Set()

  const addKeptEvent = (ev, isHigherPriority) => {
    keptEvents.push(ev)
    const canonicalKey = getCanonicalOccurrenceKey(ev)
    if (canonicalKey) {
      occurrenceMap.set(canonicalKey, ev)
      const eventIdKey = String(ev.eventId)
      if (!byEventIdMap.has(eventIdKey)) {
        byEventIdMap.set(eventIdKey, [])
      }
      byEventIdMap.get(eventIdKey).push(ev)
      if (isHigherPriority) {
        seenEventIdsWithHigherPriority.add(eventIdKey)
      }
    } else {
      fallbackIdSet.add(ev.id)
    }
  }

  const prioritizedBatches = [
    { items: myProcessed, isHigherPriority: true, isSavedBatch: false },
    { items: regProcessed, isHigherPriority: true, isSavedBatch: false },
    { items: studentRegProcessed, isHigherPriority: true, isSavedBatch: false },
    { items: savedProcessed, isHigherPriority: false, isSavedBatch: true },
  ]

  for (const { items, isHigherPriority, isSavedBatch } of prioritizedBatches) {
    for (const ev of items) {
      const canonicalKey = getCanonicalOccurrenceKey(ev)
      if (!canonicalKey) {
        if (!fallbackIdSet.has(ev.id)) {
          addKeptEvent({ ...ev }, isHigherPriority)
        }
        continue
      }

      const existing = occurrenceMap.get(canonicalKey)
      if (existing) {
        mergeBackfillMetadata(existing, ev)
        continue
      }

      const eventIdKey = String(ev.eventId)
      const sameEventKept = byEventIdMap.get(eventIdKey) || []

      // Match when one record lacks occurrenceId but shares eventId and startTime
      const startTimeMatch = ev.startTime
        ? sameEventKept.find(
            (kept) =>
              kept.startTime === ev.startTime &&
              (kept.occurrenceId == null || ev.occurrenceId == null)
          )
        : null
      if (startTimeMatch) {
        mergeBackfillMetadata(startTimeMatch, ev)
        continue
      }

      // Saved parent-level fallback (occurrenceId == null) must never duplicate owned/registered occurrences
      if (
        isSavedBatch &&
        ev.occurrenceId == null &&
        seenEventIdsWithHigherPriority.has(eventIdKey)
      ) {
        sameEventKept.forEach((kept) => mergeBackfillMetadata(kept, ev))
        continue
      }

      addKeptEvent({ ...ev }, isHigherPriority)
    }
  }

  // Ensure any higher-priority event whose eventId appears in savedEvents carries isSaved = true
  for (const ev of keptEvents) {
    if (ev.eventId != null && savedEventIds.has(String(ev.eventId))) {
      ev.isSaved = true
    }
  }

  return [...sessionEvents, ...keptEvents]
}
