import { useCallback, useMemo } from 'react'
import { useGetScheduleSessionsQuery, useGetStudentScheduleSessionsQuery } from '@/store/api/coursesApi'
import {
  useGetMyEventsQuery,
  useGetMySavedEventsQuery,
  useGetRegisteredEventsQuery,
  useGetStudentRegisteredEventsQuery,
} from '@/store/api/eventsApi'
import { useRoleOverride } from '@/features/courses/components/RoleSwitcher'
import { useLanguage } from '@/shared/context/LanguageContext'
import { useTimezone } from '@/shared/hooks/useTimezone'
import { DEFAULT_FILTERS, EVENT_TYPE_KEYS } from '../data/calendarConstants'
import { buildAllEvents } from '../utils/eventMappers'

const buildSessionLookup = (teacherScheduleSessions, studentScheduleSessions) => {
  const map = new Map()
  const indexList = (sessions, prefix) => {
    if (!Array.isArray(sessions?.data)) return
    sessions.data.forEach((session, index) => {
      if (!session) return
      const key = `${prefix}-${session.id || session.class?.id || `idx-${index}`}-${session.sessionNumber}`
      if (!map.has(key)) {
        map.set(key, session)
      }
    })
  }
  indexList(teacherScheduleSessions, 'teaching')
  indexList(studentScheduleSessions, 'student')
  return map
}

const enrichScheduleEvents = (events, teacherScheduleSessions, studentScheduleSessions) => {
  if (!Array.isArray(events)) return []
  const sessionById = buildSessionLookup(teacherScheduleSessions, studentScheduleSessions)

  return events.map((ev) => {
    if (
      ev?.eventType !== EVENT_TYPE_KEYS.TEACHING_SCHEDULE &&
      ev?.eventType !== EVENT_TYPE_KEYS.STUDENT_SCHEDULE
    ) {
      return ev
    }
    const raw = sessionById.get(ev.id)
    const rawStartTime = raw?.rawStartTime ?? ev.rawStartTime ?? ev.startTime ?? null
    const rawEndTime = raw?.rawEndTime ?? ev.rawEndTime ?? ev.endTime ?? null
    const sessionId = raw?.sessionId ?? raw?.id ?? ev.sessionId ?? null
    const classId = ev.classId ?? raw?.class?.id ?? raw?.classId ?? null
    const className = raw?.class?.name ?? raw?.className ?? ev.className ?? ev.title ?? ''
    const status = raw?.status ?? ev.status ?? raw?.class?.status ?? null
    const isCancelled = Boolean(
      raw?.isCancelled === true ||
      ev.isCancelled === true ||
      String(status || '').toUpperCase() === 'CANCELLED'
    )

    return {
      ...ev,
      classId,
      sessionId,
      className,
      title: ev.title || className,
      rawStartTime,
      rawEndTime,
      status,
      isCancelled,
    }
  })
}

/**
 * Custom hook that fetches, normalizes, filters, and derives calendar event data.
 *
 * @param {object} params
 * @param {import('dayjs').Dayjs} params.currentDate - Current calendar date
 * @param {number} [params.selectedDate] - Selected day of month (1-31)
 * @param {string} [params.selectedDateStr] - Selected ISO date string (YYYY-MM-DD), supports boundary cells
 * @param {object} [params.activeFilters] - Active filter state { eventTypes: [], classIds: [] }
 * @returns {{ allEvents, filteredEvents, eventsForSelectedDate, eventsForDate, classesOptions, isLoading }}
 */
const useCalendarEvents = ({ currentDate, selectedDate, selectedDateStr, activeFilters }) => {
  const { t } = useLanguage()
  const { getZoneDateStr } = useTimezone()
  const { isTeacher } = useRoleOverride()

  const fromDate = currentDate.startOf('month').subtract(7, 'day').format('YYYY-MM-DD')
  const toDate = currentDate.endOf('month').add(7, 'day').format('YYYY-MM-DD')

  // API Calls
  const { data: teacherScheduleSessions, isLoading: isLoadingTeacher } = useGetScheduleSessionsQuery(
    { from: fromDate, to: toDate },
    { skip: !isTeacher }
  )
  const { data: studentScheduleSessions, isLoading: isLoadingStudent } = useGetStudentScheduleSessionsQuery({
    from: fromDate,
    to: toDate,
  })
  const { data: myEvents, isLoading: isLoadingMyEvent } = useGetMyEventsQuery(undefined, {
    skip: !isTeacher,
  })
  const { data: registeredEvents, isLoading: isLoadingRegis } = useGetRegisteredEventsQuery(
    {
      startDate: fromDate,
      endDate: toDate,
      includeWaitlisted: true,
    },
    { skip: !isTeacher }
  )
  const { data: studentRegisteredEvents, isLoading: isLoadingStuRegis } = useGetStudentRegisteredEventsQuery({
    startDate: fromDate,
    endDate: toDate,
    includeWaitlisted: true,
  })
  const { data: savedEvents, isLoading: isLoadingSaved } = useGetMySavedEventsQuery(undefined)

  const isLoading =
    isLoadingTeacher ||
    isLoadingStudent ||
    isLoadingMyEvent ||
    isLoadingRegis ||
    isLoadingStuRegis ||
    isLoadingSaved

  // Normalize all API data into a flat event array
  const allEvents = useMemo(() => {
    const built = buildAllEvents(
      {
        teacherScheduleSessions,
        studentScheduleSessions,
        myEvents,
        registeredEvents,
        studentRegisteredEvents,
        savedEvents,
      },
      t
    )
    return enrichScheduleEvents(built, teacherScheduleSessions, studentScheduleSessions)
  }, [
    teacherScheduleSessions,
    studentScheduleSessions,
    myEvents,
    registeredEvents,
    studentRegisteredEvents,
    savedEvents,
    t,
  ])

  // Derive unique class options from events
  const classesOptions = useMemo(() => {
    const map = new Map()
    allEvents.forEach((ev) => {
      if (
        ev.classId &&
        ev.title &&
        (ev.eventType === 'teaching-schedule' || ev.eventType === 'student-schedule')
      ) {
        map.set(ev.classId.toString(), ev.title)
      }
    })
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }))
  }, [allEvents])

  // Apply filters
  const filteredEvents = useMemo(() => {
    const allowedEventTypes = activeFilters?.eventTypes ?? DEFAULT_FILTERS.eventTypes
    const allowedClassIds = activeFilters?.classIds ?? []

    return allEvents.filter((ev) => {
      // 1. Event type filter
      if (!allowedEventTypes.includes(ev.eventType)) {
        return false
      }
      // 2. Class filter (applies only to class sessions carrying classId)
      if (allowedClassIds.length > 0) {
        if (ev.classId && !allowedClassIds.includes(ev.classId.toString())) {
          return false
        }
      }
      return true
    })
  }, [activeFilters, allEvents])

  const eventsForDate = useCallback(
    (dateStr) => {
      if (!dateStr) return []
      return filteredEvents.filter((ev) => {
        if (!ev.startTime) return false
        return getZoneDateStr(ev.startTime) === dateStr
      })
    },
    [filteredEvents, getZoneDateStr]
  )

  // Events for the selected date
  const eventsForSelectedDate = useMemo(() => {
    const targetDateStr =
      selectedDateStr ||
      (selectedDate != null ? currentDate.date(selectedDate).format('YYYY-MM-DD') : currentDate.format('YYYY-MM-DD'))
    return eventsForDate(targetDateStr)
  }, [selectedDateStr, selectedDate, currentDate, eventsForDate])

  return {
    allEvents,
    filteredEvents,
    eventsForSelectedDate,
    eventsForDate,
    classesOptions,
    isLoading,
  }
}

export default useCalendarEvents
