import { useEffect, useMemo, useState } from "react"
import { useGetVocabulariesQuery } from "@/store/api/interactiveScriptApi"
import { useGetMyRecordingsQuery } from "@/store/api/recordingsApi"
import { useGetPointsOverviewQuery } from "@/features/points-and-offers/api/pointApi"
import { useGetMyRoomsQuery } from "@/store/api/roomsApi"
import {
  useGetScheduleSessionsQuery,
  useGetStudentScheduleSessionsQuery,
} from "@/store/api/coursesApi"
import {
  useGetRegisteredEventsQuery,
  useGetStudentRegisteredEventsQuery,
} from "@/store/api/eventsApi"
import { useGetMyUsageQuery } from "@/store/api/plansApi"
import { useGetUserProfileQuery } from "@/store/api/userApi"

const UPCOMING_WINDOW_MS = 72 * 60 * 60 * 1000

const CANCELLED_STATES = new Set(["cancelled", "canceled"])

const isCancelled = (entry) => {
  if (!entry) return false
  if (entry.isCancelled === true || entry.isCanceled === true) return true
  return [entry.status, entry.sessionStatus, entry.eventStatus].some(
    (value) =>
      typeof value === "string" && CANCELLED_STATES.has(value.toLowerCase()),
  )
}

const startTimestamp = (value) => {
  if (!value) return null
  const timestamp = new Date(value).getTime()
  return Number.isFinite(timestamp) ? timestamp : null
}

const isStartingWithinWindow = (value, now) => {
  const timestamp = startTimestamp(value)
  if (timestamp === null) return false
  return timestamp >= now && timestamp - now <= UPCOMING_WINDOW_MS
}

const asList = (payload) => {
  if (Array.isArray(payload)) return payload
  if (!payload || typeof payload !== "object") return []
  return (
    [payload.data, payload.items, payload.occurrences, payload.events].find(
      (candidate) => Array.isArray(candidate),
    ) || []
  )
}

const hasUpcomingEntry = (payload, now) =>
  asList(payload).some((entry) => {
    if (!entry || isCancelled(entry)) return false
    const subOccurrences = Array.isArray(entry.subOccurrences)
      ? entry.subOccurrences
      : []
    if (subOccurrences.length > 0) {
      return subOccurrences.some(
        (sub) => !isCancelled(sub) && isStartingWithinWindow(sub?.startTime, now),
      )
    }
    return isStartingWithinWindow(entry.startTime, now)
  })

const asRooms = (payload) => {
  if (Array.isArray(payload?.data?.items)) return payload.data.items
  if (Array.isArray(payload?.data)) return payload.data
  if (Array.isArray(payload?.items)) return payload.items
  return []
}

const isActiveRoom = (room) => {
  if (!room) return false
  if (room.isActive === true) return true
  if (room.status === 1 || room.status === "Active") return true
  if (
    typeof room.status === "string" &&
    room.status.toLowerCase() === "active"
  ) {
    return true
  }
  return Number(room.participantCount) > 0
}

const isUsableResult = (query) =>
  Boolean(query && !query.isError && query.data !== undefined)

const buildCalendarPayloads = (queries) =>
  queries.filter(isUsableResult).map((query) => query.data)

/**
 * BA-TASK-04: live Sidebar badge/indicator values.
 *
 * Every private RTK Query call is skipped for guests so the sidebar never
 * triggers an unauthorized request. A failing query only removes its own
 * badge/indicator (EF-5.1) and never blocks the rest of the sidebar.
 */
export const useSidebarBadges = ({ isAuthenticated, isTeacher } = {}) => {
  const authenticated = Boolean(isAuthenticated)
  const teacherQueryEnabled = authenticated && isTeacher === true
  const skip = !authenticated

  const vocabQuery = useGetVocabulariesQuery(undefined, { skip })
  const recordingsQuery = useGetMyRecordingsQuery(undefined, { skip })
  const pointsQuery = useGetPointsOverviewQuery(undefined, { skip })
  const roomsQuery = useGetMyRoomsQuery(
    { tab: "created", page: 1, pageSize: 20 },
    { skip },
  )
  const studentScheduleQuery = useGetStudentScheduleSessionsQuery(undefined, {
    skip,
  })
  const teacherScheduleQuery = useGetScheduleSessionsQuery(undefined, {
    skip: skip || !teacherQueryEnabled,
  })
  const studentEventsQuery = useGetStudentRegisteredEventsQuery(undefined, {
    skip,
  })
  const teacherEventsQuery = useGetRegisteredEventsQuery(undefined, {
    skip: skip || !teacherQueryEnabled,
  })
  const usageQuery = useGetMyUsageQuery(undefined, { skip })
  const profileQuery = useGetUserProfileQuery(undefined, { skip })

  const vocabCount = useMemo(() => {
    if (!isUsableResult(vocabQuery)) return null
    const data = vocabQuery.data
    if (typeof data?.totalCount === "number") return data.totalCount
    if (Array.isArray(data?.items)) return data.items.length
    if (Array.isArray(data)) return data.length
    return null
  }, [vocabQuery])

  const recordingsCount = useMemo(() => {
    if (!isUsableResult(recordingsQuery)) return null
    const data = recordingsQuery.data
    if (Array.isArray(data)) return data.length
    if (typeof data?.totalCount === "number") return data.totalCount
    return 0
  }, [recordingsQuery])

  const pointsBalance = useMemo(() => {
    if (!isUsableResult(pointsQuery)) return null
    const balance = pointsQuery.data?.balance
    return typeof balance === "number" ? balance : null
  }, [pointsQuery])

  const hasActiveRoom = useMemo(
    () => isUsableResult(roomsQuery) && asRooms(roomsQuery.data).some(isActiveRoom),
    [roomsQuery],
  )

  const hasUpcomingCalendar = useMemo(() => {
    // Snapshot "now" for a read-only comparison; no rendered state is derived
    // from the mutation itself, so a fresh timestamp per recalculation is safe.
    // eslint-disable-next-line react-hooks/purity
    const now = Date.now()
    const payloads = buildCalendarPayloads([
      studentScheduleQuery,
      teacherScheduleQuery,
      studentEventsQuery,
      teacherEventsQuery,
    ])

    return payloads.some((payload) => hasUpcomingEntry(payload, now))
  }, [
    studentScheduleQuery,
    teacherScheduleQuery,
    studentEventsQuery,
    teacherEventsQuery,
  ])

  const isPro = useMemo(() => {
    const rawUsage = usageQuery?.data
    const usageIsPro = rawUsage?.data?.isPro ?? rawUsage?.isPro
    const profileData = profileQuery?.data?.data ?? profileQuery?.data
    const tier =
      typeof profileData?.tier === "string"
        ? profileData.tier.toLowerCase()
        : ""

    if (usageIsPro !== undefined && usageIsPro !== null) {
      return Boolean(usageIsPro)
    }
    return tier === "pro"
  }, [usageQuery, profileQuery])

  const [isBrowserOnline, setIsBrowserOnline] = useState(() => {
    if (typeof navigator === "undefined") return true
    return navigator.onLine !== false
  })

  useEffect(() => {
    if (typeof window === "undefined") return undefined
    const handleOnline = () => setIsBrowserOnline(true)
    const handleOffline = () => setIsBrowserOnline(false)

    window.addEventListener("online", handleOnline)
    window.addEventListener("offline", handleOffline)
    return () => {
      window.removeEventListener("online", handleOnline)
      window.removeEventListener("offline", handleOffline)
    }
  }, [])

  return {
    vocabCount,
    recordingsCount,
    pointsBalance,
    hasActiveRoom,
    hasUpcomingCalendar,
    isPro,
    isOnline: authenticated && isBrowserOnline,
  }
}

export default useSidebarBadges
