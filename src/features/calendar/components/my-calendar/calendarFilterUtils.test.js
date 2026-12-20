import { describe, expect, it } from 'vitest'
import { EVENT_TYPE_KEYS, getAllowedEventTypes } from '../../data/calendarConstants'
import {
  countActiveCalendarFilters,
  isDefaultCalendarFilter,
  parseCalendarFilter,
  serializeCalendarFilter,
} from '../../utils/calendarFilterUtils'

describe('calendarFilterUtils', () => {
  it('defaults empty raw values to all allowed eventTypes ON', () => {
    const teacherAllowed = getAllowedEventTypes(true)
    const studentAllowed = getAllowedEventTypes(false)

    expect(teacherAllowed).toHaveLength(7)
    expect(studentAllowed).toHaveLength(5)
    expect(studentAllowed).not.toContain(EVENT_TYPE_KEYS.TEACHING_SCHEDULE)
    expect(studentAllowed).not.toContain(EVENT_TYPE_KEYS.MY_EVENT)

    for (const raw of ['', '   ', null, undefined]) {
      expect(parseCalendarFilter(raw, true)).toEqual({
        eventTypes: teacherAllowed,
        classIds: [],
      })
      expect(parseCalendarFilter(raw, false)).toEqual({
        eventTypes: studentAllowed,
        classIds: [],
      })
    }
  })

  it('falls back to default filters when raw string exceeds 2048 characters', () => {
    const oversized = `types:none;classes:${'1,'.repeat(1100)}`
    expect(oversized.length).toBeGreaterThan(2048)

    expect(parseCalendarFilter(oversized, true)).toEqual({
      eventTypes: getAllowedEventTypes(true),
      classIds: [],
    })
    expect(parseCalendarFilter(oversized, false)).toEqual({
      eventTypes: getAllowedEventTypes(false),
      classIds: [],
    })
  })

  it('round-trips types:none when all categories are unchecked', () => {
    const emptyTypes = { eventTypes: [], classIds: [] }
    const serializedTeacher = serializeCalendarFilter(emptyTypes, true)
    const serializedStudent = serializeCalendarFilter(emptyTypes, false)

    expect(serializedTeacher).toBe('types:none')
    expect(serializedStudent).toBe('types:none')
    expect(parseCalendarFilter(serializedTeacher, true)).toEqual(emptyTypes)
    expect(parseCalendarFilter(serializedStudent, false)).toEqual(emptyTypes)
  })

  it('round-trips partial type selection and classIds for Teacher', () => {
    const state = {
      eventTypes: [EVENT_TYPE_KEYS.TEACHING_SCHEDULE, EVENT_TYPE_KEYS.SAVED_EVENT],
      classIds: ['12', '34'],
    }
    const serialized = serializeCalendarFilter(state, true)

    expect(serialized).toBe('types:teaching-schedule,saved-event;classes:12,34')
    expect(parseCalendarFilter(serialized, true)).toEqual(state)
  })

  it('keeps all allowed types ON when only classes: segment is present', () => {
    const parsed = parseCalendarFilter('classes: 12 , 34 , 12 ', true)
    expect(parsed).toEqual({
      eventTypes: getAllowedEventTypes(true),
      classIds: ['12', '34'],
    })
    expect(serializeCalendarFilter(parsed, true)).toBe('classes:12,34')
  })

  it('filters out teacher-only eventTypes and classIds when isTeacher is false', () => {
    const parsed = parseCalendarFilter(
      'types:teaching-schedule,student-schedule,my-event,waitlisted-event;classes:12,34',
      false
    )
    expect(parsed).toEqual({
      eventTypes: [EVENT_TYPE_KEYS.STUDENT_SCHEDULE, EVENT_TYPE_KEYS.WAITLISTED_EVENT],
      classIds: [],
    })

    const serialized = serializeCalendarFilter(
      {
        eventTypes: [
          EVENT_TYPE_KEYS.TEACHING_SCHEDULE,
          EVENT_TYPE_KEYS.STUDENT_SCHEDULE,
          EVENT_TYPE_KEYS.REGISTERED_EVENT,
          EVENT_TYPE_KEYS.WAITLISTED_EVENT,
          EVENT_TYPE_KEYS.SAVED_EVENT,
          EVENT_TYPE_KEYS.OTHER,
        ],
        classIds: ['12'],
      },
      false
    )
    expect(serialized).toBe('')
  })

  it('safely ignores List View filter tokens so tab switching never crashes', () => {
    const parsedTeacher = parseCalendarFilter('type:owned,saved;status:upcoming;format:online', true)
    const parsedStudent = parseCalendarFilter('type:registered;status:past', false)

    expect(parsedTeacher).toEqual({
      eventTypes: getAllowedEventTypes(true),
      classIds: [],
    })
    expect(parsedStudent).toEqual({
      eventTypes: getAllowedEventTypes(false),
      classIds: [],
    })
  })

  it('computes isDefaultCalendarFilter and countActiveCalendarFilters accurately', () => {
    const teacherDefault = { eventTypes: getAllowedEventTypes(true), classIds: [] }
    expect(isDefaultCalendarFilter(teacherDefault, true)).toBe(true)
    expect(countActiveCalendarFilters(teacherDefault, true)).toBe(0)
    expect(serializeCalendarFilter(teacherDefault, true)).toBe('')

    const teacherPartial = {
      eventTypes: [EVENT_TYPE_KEYS.TEACHING_SCHEDULE, EVENT_TYPE_KEYS.MY_EVENT],
      classIds: ['12', '34'],
    }
    expect(isDefaultCalendarFilter(teacherPartial, true)).toBe(false)
    // 7 allowed - 2 selected = 5 unchecked + 2 classes = 7
    expect(countActiveCalendarFilters(teacherPartial, true)).toBe(7)

    const studentWithClasses = {
      eventTypes: getAllowedEventTypes(false),
      classIds: ['99'],
    }
    expect(isDefaultCalendarFilter(studentWithClasses, false)).toBe(true)
    expect(countActiveCalendarFilters(studentWithClasses, false)).toBe(0)
  })
})
