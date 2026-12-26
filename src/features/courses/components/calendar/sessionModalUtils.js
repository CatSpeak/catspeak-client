// Shared helpers for the custom-calendar session modals (BA-TASK-03).

export const SESSION_SCOPE = Object.freeze({
  ONLY_THIS: "OnlyThis",
  THIS_AND_FOLLOWING: "ThisAndFollowing",
  ALL_FUTURE: "AllUpcoming",
})

const pad = (value) => String(value).padStart(2, "0")

export const toLocalDateInput = (value) => {
  if (!value) return ""
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export const toLocalTimeInput = (value) => {
  if (!value) return ""
  if (/^\d{2}:\d{2}$/.test(value)) return value
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

// Backend ClassSession stores Date/StartTime/EndTime in UTC; convert the
// teacher's local date/time inputs before sending PUT /sessions/{id}.
export const localSessionToUtcPayload = (date, startTime, endTime) => {
  const startLocal = new Date(`${date}T${startTime}:00`)
  const endLocal = new Date(`${date}T${endTime}:00`)
  if (Number.isNaN(startLocal.getTime()) || Number.isNaN(endLocal.getTime())) {
    return { newDate: date, newStartTime: startTime, newEndTime: endTime }
  }
  const toUtcDate = (d) =>
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
  const toUtcTime = (d) =>
    `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
  return {
    newDate: toUtcDate(startLocal),
    newStartTime: toUtcTime(startLocal),
    newEndTime: toUtcTime(endLocal),
  }
}

export const normalizeSession = (session) => {
  const source = session && typeof session === "object" ? session : {}
  return {
    id: source.id ?? source.sessionId ?? null,
    className:
      source.className ||
      source.class?.name ||
      source.class?.title ||
      source.name ||
      "",
    date: toLocalDateInput(
      source.date || source.rawStartTime || source.startTime,
    ),
    startTime: toLocalTimeInput(source.startTime || source.rawStartTime),
    endTime: toLocalTimeInput(source.endTime || source.rawEndTime),
    isCancelled: source.isCancelled === true || source.status === "CANCELLED",
  }
}

export const isPastSession = (session = {}) => {
  if (!session?.date) return false
  const start = new Date(`${session.date}T${session.startTime || "00:00"}:00`)
  if (Number.isNaN(start.getTime())) return false
  return start.getTime() < Date.now()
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
