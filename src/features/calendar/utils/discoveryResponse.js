const EMPTY_LIST = []

export const unwrapPayload = (response) => {
  if (!response || Array.isArray(response)) return response
  if (
    response.data &&
    typeof response.data === "object" &&
    !Array.isArray(response.data) &&
    (response.data.events || response.data.items || response.data.topicFacets)
  ) {
    return response.data
  }
  if (
    response.result &&
    typeof response.result === "object" &&
    !Array.isArray(response.result)
  ) {
    return response.result
  }
  return response
}

export const extractTopics = (data) => {
  const payload = unwrapPayload(data)
  if (Array.isArray(payload)) return payload
  if (!payload || typeof payload !== "object") return EMPTY_LIST
  const list = [payload.items, payload.topics, payload.data].find(Array.isArray)
  if (list) return list
  return Object.values(payload).filter(
    (item) =>
      item &&
      typeof item === "object" &&
      (item.slug || item.topicSlug || item.topicName),
  )
}

export const extractEvents = (response) => {
  const payload = unwrapPayload(response)
  if (Array.isArray(payload)) return payload
  if (!payload || typeof payload !== "object") return EMPTY_LIST
  const list = [payload.events, payload.items, payload.data].find(Array.isArray)
  return list || EMPTY_LIST
}

export const extractTotal = (response) => {
  const payload = unwrapPayload(response)
  if (!payload || Array.isArray(payload) || typeof payload !== "object") {
    return null
  }
  const raw =
    payload.total ??
    payload.totalCount ??
    payload.totalItems ??
    payload.totalEvents
  const value = Number(raw)
  return Number.isFinite(value) && value >= 0 ? value : null
}

export const extractHasMoreFlag = (response) => {
  const payload = unwrapPayload(response)
  if (!payload || Array.isArray(payload) || typeof payload !== "object") {
    return null
  }
  if (typeof payload.hasMore === "boolean") return payload.hasMore
  if (typeof payload.hasNextPage === "boolean") return payload.hasNextPage
  return null
}

export const eventIdentity = (event) =>
  `${event?.eventId ?? event?.id ?? ""}|${event?.occurrenceId ?? ""}`

export const dedupeEvents = (list) => {
  const seen = new Set()
  return list.filter((event, index) => {
    const identity = eventIdentity(event)
    const key = identity === "|" ? `__row_${index}` : identity
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
