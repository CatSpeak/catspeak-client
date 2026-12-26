import dayjs from "dayjs"
import utc from "dayjs/plugin/utc"
import timezone from "dayjs/plugin/timezone"
import { DEFAULT_TIMEZONE } from "@/shared/constants/timezones"
import { ensureDate } from "@/shared/utils/dateUtils"

dayjs.extend(utc)
dayjs.extend(timezone)

// Shared helpers for the custom-calendar session modals (BA-TASK-03).

export const SESSION_SCOPE = Object.freeze({
  ONLY_THIS: "OnlyThis",
  THIS_AND_FOLLOWING: "ThisAndFollowing",
  ALL_FUTURE: "AllUpcoming",
})

const resolveTimeZone = (timeZone) => {
  const candidate =
    typeof timeZone === "string" && timeZone.trim()
      ? timeZone.trim()
      : DEFAULT_TIMEZONE
  try {
    Intl.DateTimeFormat(undefined, { timeZone: candidate })
    return candidate
  } catch {
    return DEFAULT_TIMEZONE
  }
}

const isIsoTimestamp = (value) =>
  value instanceof Date ||
  (typeof value === "string" &&
    (value.includes("T") || /\d{4}-\d{2}-\d{2}.*\d{2}:\d{2}/.test(value)))

export const toLocalDateInput = (value, timeZone) => {
  if (!value) return ""
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return value.trim()
  }
  const date = ensureDate(value)
  if (!date) return ""
  return dayjs(date).tz(resolveTimeZone(timeZone)).format("YYYY-MM-DD")
}

export const toLocalTimeInput = (value, timeZone) => {
  if (!value) return ""
  if (typeof value === "string" && /^\d{2}:\d{2}$/.test(value.trim())) {
    return value.trim()
  }
  const date = ensureDate(value)
  if (!date) return ""
  return dayjs(date).tz(resolveTimeZone(timeZone)).format("HH:mm")
}

// Backend ClassSession stores Date/StartTime/EndTime in UTC; convert the
// teacher's date/time inputs in their configured timeZone before sending PUT /sessions/{id}.
export const localSessionToUtcPayload = (date, startTime, endTime, timeZone) => {
  if (
    typeof date !== "string" ||
    typeof startTime !== "string" ||
    typeof endTime !== "string"
  ) {
    return { newDate: date, newStartTime: startTime, newEndTime: endTime }
  }
  const cleanDate = date.trim()
  const startMatch = startTime.trim().match(/^(\d{1,2}):(\d{2})$/)
  const endMatch = endTime.trim().match(/^(\d{1,2}):(\d{2})$/)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate) || !startMatch || !endMatch) {
    return { newDate: date, newStartTime: startTime, newEndTime: endTime }
  }
  const cleanStart = `${startMatch[1].padStart(2, "0")}:${startMatch[2]}`
  const cleanEnd = `${endMatch[1].padStart(2, "0")}:${endMatch[2]}`
  const tz = resolveTimeZone(timeZone)
  const startInZone = dayjs.tz(`${cleanDate}T${cleanStart}:00`, tz)
  const endInZone = dayjs.tz(`${cleanDate}T${cleanEnd}:00`, tz)

  if (
    !startInZone.isValid() ||
    !endInZone.isValid() ||
    startInZone.format("YYYY-MM-DD") !== cleanDate ||
    endInZone.format("YYYY-MM-DD") !== cleanDate
  ) {
    return { newDate: date, newStartTime: startTime, newEndTime: endTime }
  }

  const startUtc = startInZone.utc()
  const endUtc = endInZone.utc()
  return {
    newDate: startUtc.format("YYYY-MM-DD"),
    newStartTime: startUtc.format("HH:mm"),
    newEndTime: endUtc.format("HH:mm"),
  }
}

export const normalizeSession = (session, timeZone) => {
  const source = session && typeof session === "object" ? session : {}
  const tz = resolveTimeZone(timeZone || source.timeZone)
  const rawStartTime =
    source.rawStartTime ||
    (isIsoTimestamp(source.startTime) ? source.startTime : null) ||
    null
  const rawEndTime =
    source.rawEndTime ||
    (isIsoTimestamp(source.endTime) ? source.endTime : null) ||
    null
  const id = source.sessionId ?? source.id ?? null

  return {
    id,
    sessionId: id,
    classId: source.classId ?? source.class?.id ?? null,
    className:
      source.className ||
      source.class?.name ||
      source.class?.title ||
      source.title ||
      source.name ||
      "",
    date: toLocalDateInput(
      rawStartTime || source.date || source.startTime,
      tz,
    ),
    startTime: toLocalTimeInput(rawStartTime || source.startTime, tz),
    endTime: toLocalTimeInput(rawEndTime || source.endTime, tz),
    rawStartTime:
      rawStartTime instanceof Date ? rawStartTime.toISOString() : rawStartTime,
    rawEndTime:
      rawEndTime instanceof Date ? rawEndTime.toISOString() : rawEndTime,
    timeZone: tz,
    isCancelled:
      source.isCancelled === true ||
      String(source.status || "").toUpperCase() === "CANCELLED",
  }
}

export const isPastSession = (session = {}, timeZone) => {
  if (!session || typeof session !== "object") return false
  const rawStart =
    session.rawStartTime ||
    (isIsoTimestamp(session.startTime) ? session.startTime : null)
  if (rawStart) {
    const startInstant = ensureDate(rawStart)
    if (startInstant) {
      return startInstant.getTime() <= Date.now()
    }
  }
  if (!session.date) return false
  const tz = resolveTimeZone(timeZone || session.timeZone)
  const timePart =
    typeof session.startTime === "string" &&
    /^\d{1,2}:\d{2}/.test(session.startTime.trim())
      ? session.startTime.trim().slice(0, 5).padStart(5, "0")
      : "00:00"
  const startInZone = dayjs.tz(`${session.date}T${timePart}:00`, tz)
  if (!startInZone.isValid()) return false
  return startInZone.valueOf() <= Date.now()
}

// RTK Query 409 bodies vary between deployments; collect the useful details
// without ever rendering raw markup.
export const extractConflictDetails = (error) => {
  const body = error?.data?.data ?? error?.data ?? null
  if (!body || typeof body !== "object") return []
  const rawList = Array.isArray(body.conflicts)
    ? body.conflicts
    : Array.isArray(body.overlaps)
      ? body.overlaps
      : Array.isArray(body.overlappingClasses)
        ? body.overlappingClasses
        : body.conflict
          ? [body.conflict]
          : []
  return rawList
    .filter((item) => item && typeof item === "object")
    .map((item) => ({
      className:
        item.className || item.name || item.class?.name || item.classTitle || "",
      start:
        item.startTime || item.start || item.from || item.timeStart || "",
      end: item.endTime || item.end || item.to || item.timeEnd || "",
    }))
    .filter((item) => item.className || item.start || item.end)
}

export const extractConflictMessage = (error) => {
  const body = error?.data?.data ?? error?.data ?? null
  if (body && typeof body === "object") {
    return (
      body.message ||
      body.detail ||
      body.title ||
      body.error ||
      ""
    )
  }
  return typeof body === "string" ? body : ""
}
