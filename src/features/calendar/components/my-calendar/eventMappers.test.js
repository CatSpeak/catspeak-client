import { describe, expect, it } from 'vitest'
import { EVENT_TYPE_COLORS, EVENT_TYPE_KEYS, getEventTypeOptions } from '../../data/calendarConstants'
import { buildAllEvents, processEventsList } from '../../utils/eventMappers'

describe('eventMappers', () => {
  it('supports all 7 event categories and option metadata', () => {
    expect(Object.values(EVENT_TYPE_KEYS)).toHaveLength(7)
    expect(Object.keys(EVENT_TYPE_COLORS)).toHaveLength(7)

    const teacherOpts = getEventTypeOptions({}, true)
    const studentOpts = getEventTypeOptions({}, false)
    expect(teacherOpts.map((o) => o.key)).toEqual([
      'teaching-schedule',
      'student-schedule',
      'my-event',
      'registered-event',
      'waitlisted-event',
      'saved-event',
      'other',
    ])
    expect(studentOpts.map((o) => o.key)).toEqual([
      'student-schedule',
      'registered-event',
      'waitlisted-event',
      'saved-event',
      'other',
    ])
    expect(teacherOpts.find((o) => o.key === 'waitlisted-event')).toMatchObject({
      dashed: true,
      icon: null,
      color: '#D97706',
    })
    expect(teacherOpts.find((o) => o.key === 'saved-event')).toMatchObject({
      dashed: true,
      icon: 'bookmark',
      color: '#2563EB',
    })

    const otherList = processEventsList(
      [{ id: 99, title: 'Custom event', startTime: '2026-05-01T09:00:00Z', endTime: '2026-05-01T10:00:00Z' }],
      EVENT_TYPE_KEYS.OTHER,
      new Set(),
      {}
    )
    expect(otherList[0].eventType).toBe('other')
  })

  it('normalizes { events, totalCount } saved events shape and subOccurrences with occurrenceId', () => {
    const savedEvents = {
      totalCount: 2,
      events: [
        {
          eventId: 50,
          title: 'Saved Recurring Club',
          description: 'Weekly practice',
          isOnline: false,
          location: 'District 1',
          cityName: 'Ho Chi Minh City',
          countryName: 'Vietnam',
          latitude: 10.77,
          longitude: 106.7,
          thumbnailUrl: 'https://cdn.example.com/thumb.jpg',
          ticketPrice: 0,
          languageCommunity: 'en',
          creatorId: 7,
          creatorName: 'Coach Lan',
          creatorAvatarUrl: 'https://cdn.example.com/avatar.jpg',
          creatorIsTeacher: true,
          savedAt: '2026-04-20T08:00:00Z',
          isRecurringGroup: true,
          subOccurrences: [
            {
              occurrenceId: 501,
              startTime: '2026-05-02T14:00:00Z',
              endTime: '2026-05-02T15:30:00Z',
              registeredCount: 8,
              maxParticipants: 20,
              isCancelled: false,
              isEnded: false,
            },
            {
              occurrenceId: 502,
              startTime: '2026-05-09T14:00:00Z',
              endTime: '2026-05-09T15:30:00Z',
              registeredCount: 5,
              maxParticipants: 20,
            },
          ],
        },
      ],
    }

    const result = buildAllEvents({ savedEvents }, {})
    expect(result).toHaveLength(2)
    expect(result[0]).toMatchObject({
      id: 'saved-event-501',
      eventId: 50,
      occurrenceId: 501,
      title: 'Saved Recurring Club',
      description: 'Weekly practice',
      cityName: 'Ho Chi Minh City',
      countryName: 'Vietnam',
      latitude: 10.77,
      longitude: 106.7,
      thumbnailUrl: 'https://cdn.example.com/thumb.jpg',
      ticketPrice: 0,
      languageCommunity: 'en',
      registeredCount: 8,
      maxParticipants: 20,
      savedAt: '2026-04-20T08:00:00Z',
      isSaved: true,
      isRecurringGroup: false,
      isRecurring: true,
      recurringEventId: 50,
      creatorId: 7,
      creatorName: 'Coach Lan',
      creatorAvatarUrl: 'https://cdn.example.com/avatar.jpg',
      creatorIsTeacher: true,
      eventType: 'saved-event',
    })
    expect(result[1]).toMatchObject({
      id: 'saved-event-502',
      eventId: 50,
      occurrenceId: 502,
      eventType: 'saved-event',
    })
  })

  it('detects waitlisted-event across registeredEvents and studentRegisteredEvents and preserves waitlistPosition', () => {
    const registeredEvents = {
      occurrences: [
        {
          id: 201,
          eventId: 20,
          title: 'IELTS Speaking Lab',
          startTime: '2026-05-03T10:00:00Z',
          endTime: '2026-05-03T11:00:00Z',
          registrationStatus: 'WAITLISTED',
          waitlistPosition: 3,
          isOnline: true,
          meetingUrl: 'https://meet.example.com/ielts',
        },
      ],
    }
    const studentRegisteredEvents = {
      occurrences: [
        {
          id: 202,
          eventId: 21,
          title: 'Japanese Cafe',
          startTime: '2026-05-04T10:00:00Z',
          endTime: '2026-05-04T11:00:00Z',
          isWaitlisted: true,
          waitlistPosition: 1,
        },
        {
          id: 203,
          eventId: 22,
          title: 'Confirmed Workshop',
          startTime: '2026-05-05T10:00:00Z',
          endTime: '2026-05-05T11:00:00Z',
          registrationStatus: 'CONFIRMED',
        },
      ],
    }

    const result = buildAllEvents({ registeredEvents, studentRegisteredEvents }, {})
    expect(result).toHaveLength(3)
    expect(result[0]).toMatchObject({
      eventId: 20,
      occurrenceId: 201,
      eventType: 'waitlisted-event',
      registrationStatus: 'WAITLISTED',
      waitlistPosition: 3,
      meetingUrl: 'https://meet.example.com/ielts',
    })
    expect(result[1]).toMatchObject({
      eventId: 21,
      occurrenceId: 202,
      eventType: 'waitlisted-event',
      waitlistPosition: 1,
    })
    expect(result[2]).toMatchObject({
      eventId: 22,
      occurrenceId: 203,
      eventType: 'registered-event',
      waitlistPosition: null,
    })
  })

  it('deduplicates by priority (my-event > registered/waitlisted > saved), preserves isSaved, and backfills metadata', () => {
    const myEvents = {
      occurrences: [
        {
          id: 101,
          eventId: 10,
          title: 'Owned & Registered & Saved',
          startTime: '2026-05-06T09:00:00Z',
          endTime: '2026-05-06T10:00:00Z',
          isOnline: false,
        },
      ],
    }
    const registeredEvents = {
      occurrences: [
        {
          id: 101,
          eventId: 10,
          title: 'Owned & Registered & Saved',
          startTime: '2026-05-06T09:00:00Z',
          endTime: '2026-05-06T10:00:00Z',
          registrationStatus: 'CONFIRMED',
          registeredCount: 12,
        },
        {
          id: 301,
          eventId: 30,
          title: 'Registered & Saved',
          startTime: '2026-05-07T09:00:00Z',
          endTime: '2026-05-07T10:00:00Z',
          registrationStatus: 'WAITLISTED',
          waitlistPosition: 2,
        },
      ],
    }
    const savedEvents = {
      events: [
        {
          eventId: 10,
          occurrenceId: 101,
          title: 'Owned & Registered & Saved',
          startTime: '2026-05-06T09:00:00Z',
          endTime: '2026-05-06T10:00:00Z',
          thumbnailUrl: 'https://cdn.example.com/10.jpg',
          latitude: 21.02,
          longitude: 105.85,
          maxParticipants: 30,
          creatorName: 'Minh',
          creatorIsTeacher: true,
          description: 'Full description',
          ticketPrice: 50000,
          cityName: 'Hanoi',
          countryName: 'Vietnam',
          meetingUrl: 'https://meet.example.com/10',
          savedAt: '2026-04-21T10:00:00Z',
        },
        // Event-level saved fallback (occurrenceId: null) for eventId 30
        {
          id: 30,
          eventId: 30,
          occurrenceId: null,
          title: 'Registered & Saved',
          startTime: '2026-05-07T09:00:00Z',
          endTime: '2026-05-07T10:00:00Z',
          thumbnailUrl: 'https://cdn.example.com/30.jpg',
          creatorName: 'Lan',
          savedAt: '2026-04-22T10:00:00Z',
        },
      ],
    }

    const result = buildAllEvents({ myEvents, registeredEvents, savedEvents }, {})
    expect(result).toHaveLength(2)

    const ownedWinner = result.find((e) => e.eventId === 10)
    expect(ownedWinner).toMatchObject({
      eventType: 'my-event',
      isSaved: true,
      registeredCount: 12,
      thumbnailUrl: 'https://cdn.example.com/10.jpg',
      latitude: 21.02,
      longitude: 105.85,
      maxParticipants: 30,
      creatorName: 'Minh',
      creatorIsTeacher: true,
      description: 'Full description',
      ticketPrice: 50000,
      cityName: 'Hanoi',
      countryName: 'Vietnam',
      meetingUrl: 'https://meet.example.com/10',
      savedAt: '2026-04-21T10:00:00Z',
    })

    const waitlistedWinner = result.find((e) => e.eventId === 30)
    expect(waitlistedWinner).toMatchObject({
      eventType: 'waitlisted-event',
      waitlistPosition: 2,
      isSaved: true,
      thumbnailUrl: 'https://cdn.example.com/30.jpg',
      creatorName: 'Lan',
      savedAt: '2026-04-22T10:00:00Z',
    })
  })

  it('keeps separate recurring occurrences of the same eventId and keeps class sessions untouched', () => {
    const teacherScheduleSessions = {
      data: [
        {
          id: 1,
          sessionNumber: 1,
          totalSessions: 10,
          startTime: '2026-05-01T08:00:00Z',
          endTime: '2026-05-01T09:30:00Z',
          location: 'Room A',
          isOnline: false,
          description: 'Opening session',
          class: { id: 55, name: 'English B2', language: 'en', status: 'ACTIVE' },
        },
      ],
    }
    const studentScheduleSessions = {
      data: [
        {
          id: 2,
          sessionNumber: 3,
          totalSessions: 12,
          startTime: '2026-05-01T18:00:00Z',
          endTime: '2026-05-01T19:30:00Z',
          isOnline: true,
          class: { id: 88, name: 'Japanese N3', language: 'ja', status: 'ACTIVE' },
        },
      ],
    }
    const myEvents = {
      occurrences: [
        {
          id: 40,
          eventId: 40,
          title: 'Series Event',
          isRecurringGroup: true,
          subOccurrences: [
            { id: 401, startTime: '2026-05-02T10:00:00Z', endTime: '2026-05-02T11:00:00Z' },
            { id: 402, startTime: '2026-05-09T10:00:00Z', endTime: '2026-05-09T11:00:00Z' },
          ],
        },
      ],
    }
    const savedEvents = {
      events: [
        {
          eventId: 40,
          occurrenceId: 401,
          startTime: '2026-05-02T10:00:00Z',
          endTime: '2026-05-02T11:00:00Z',
        },
      ],
    }

    const result = buildAllEvents(
      { teacherScheduleSessions, studentScheduleSessions, myEvents, savedEvents },
      {}
    )

    expect(result).toHaveLength(4)
    expect(result[0]).toMatchObject({
      eventType: 'teaching-schedule',
      classId: 55,
      classLanguage: 'en',
      status: 'ACTIVE',
      location: 'Room A',
      description: 'Opening session',
    })
    expect(result[1]).toMatchObject({
      eventType: 'student-schedule',
      classId: 88,
      isOnline: true,
    })

    const seriesOccurrences = result.filter((e) => e.eventId === 40)
    expect(seriesOccurrences).toHaveLength(2)
    expect(seriesOccurrences.map((e) => e.occurrenceId)).toEqual([401, 402])
    expect(seriesOccurrences.every((e) => e.isSaved === true)).toBe(true)
  })
})
