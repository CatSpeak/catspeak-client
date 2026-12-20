import { getAllowedEventTypes } from '../data/calendarConstants'

const dedupeStrings = (values) => {
  const seen = new Set()
  const result = []
  for (const raw of values) {
    const token = String(raw).trim()
    if (!token || seen.has(token)) continue
    seen.add(token)
    result.push(token)
  }
  return result
}

/**
 * Parse serialized calendar URL filter string into normalized filter state.
 * Format: `types:teaching-schedule,student-schedule,...;classes:12,34`
 * Empty input or missing `types:` segment defaults to all allowed event types ON.
 * Unknown segments (e.g. List View's `type:`, `status:`, `format:`) are safely ignored.
 *
 * @param {string} raw
 * @param {boolean} isTeacher
 * @returns {{ eventTypes: string[], classIds: string[] }}
 */
export function parseCalendarFilter(raw, isTeacher) {
  const allowedTypes = getAllowedEventTypes(Boolean(isTeacher))
  const allowedSet = new Set(allowedTypes)

  if (typeof raw !== 'string' || !raw.trim() || raw.length > 2048) {
    return { eventTypes: [...allowedTypes], classIds: [] }
  }

  let hasTypesSegment = false
  let parsedTypes = []
  let parsedClassIds = []

  for (const segment of raw.split(';')) {
    const colonIndex = segment.indexOf(':')
    if (colonIndex <= 0) continue

    const key = segment.slice(0, colonIndex).trim()
    const valueStr = segment.slice(colonIndex + 1)

    if (key === 'types') {
      hasTypesSegment = true
      const tokens = dedupeStrings(valueStr.split(','))
      parsedTypes =
        tokens.length === 1 && tokens[0] === 'none'
          ? []
          : tokens.filter((token) => allowedSet.has(token))
    } else if (key === 'classes') {
      parsedClassIds = dedupeStrings(valueStr.split(','))
    }
  }

  return {
    eventTypes: hasTypesSegment ? parsedTypes : [...allowedTypes],
    classIds: isTeacher ? parsedClassIds : [],
  }
}

/**
 * Check whether the active filter state matches the default (all allowed types ON, no classes).
 *
 * @param {{ eventTypes?: string[], classIds?: string[] } | null | undefined} activeFilters
 * @param {boolean} isTeacher
 * @returns {boolean}
 */
export function isDefaultCalendarFilter(activeFilters, isTeacher) {
  const allowedTypes = getAllowedEventTypes(Boolean(isTeacher))
  if (!activeFilters) return true

  const selectedSet = new Set(
    Array.isArray(activeFilters.eventTypes) ? activeFilters.eventTypes : allowedTypes
  )
  const allAllowedSelected = allowedTypes.every((key) => selectedSet.has(key))
  const classIds =
    isTeacher && Array.isArray(activeFilters.classIds)
      ? dedupeStrings(activeFilters.classIds)
      : []

  return allAllowedSelected && classIds.length === 0
}

/**
 * Serialize active calendar filters into compact URL query string value.
 * Returns `""` when filters match default.
 *
 * @param {{ eventTypes?: string[], classIds?: string[] } | null | undefined} activeFilters
 * @param {boolean} isTeacher
 * @returns {string}
 */
export function serializeCalendarFilter(activeFilters, isTeacher) {
  if (isDefaultCalendarFilter(activeFilters, isTeacher)) return ''

  const allowedTypes = getAllowedEventTypes(Boolean(isTeacher))
  const selectedSet = new Set(
    Array.isArray(activeFilters?.eventTypes)
      ? activeFilters.eventTypes.filter((key) => allowedTypes.includes(key))
      : allowedTypes
  )
  const selectedOrdered = allowedTypes.filter((key) => selectedSet.has(key))

  const parts = []
  if (selectedOrdered.length !== allowedTypes.length) {
    parts.push(
      selectedOrdered.length === 0
        ? 'types:none'
        : `types:${selectedOrdered.join(',')}`
    )
  }

  if (isTeacher && Array.isArray(activeFilters?.classIds)) {
    const cleanClasses = dedupeStrings(activeFilters.classIds)
    if (cleanClasses.length > 0) {
      parts.push(`classes:${cleanClasses.join(',')}`)
    }
  }

  return parts.join(';')
}

/**
 * Count active filter adjustments (unchecked event type categories + selected classes).
 *
 * @param {{ eventTypes?: string[], classIds?: string[] } | null | undefined} activeFilters
 * @param {boolean} isTeacher
 * @returns {number}
 */
export function countActiveCalendarFilters(activeFilters, isTeacher) {
  if (!activeFilters) return 0

  const allowedTypes = getAllowedEventTypes(Boolean(isTeacher))
  const selectedSet = new Set(
    Array.isArray(activeFilters.eventTypes) ? activeFilters.eventTypes : allowedTypes
  )
  const uncheckedCount = allowedTypes.filter((key) => !selectedSet.has(key)).length
  const classCount =
    isTeacher && Array.isArray(activeFilters.classIds)
      ? dedupeStrings(activeFilters.classIds).length
      : 0

  return uncheckedCount + classCount
}
