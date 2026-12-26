import { useCallback } from "react"
import { useSearchParams } from "react-router-dom"

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const formatLocalDate = (date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

const getTodayDate = () => formatLocalDate(new Date())

const isValidDateString = (value) => {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) return false
  const [year, month, day] = value.split("-").map(Number)
  const date = new Date(year, month - 1, day)
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  )
}

const normalizeView = (value) => (value === "calendar" ? "calendar" : "list")

const normalizeCalMode = (value) => (value === "month" ? "month" : "week")

const normalizeDate = (value) =>
  isValidDateString(value) ? value : getTodayDate()

const normalizeText = (value) =>
  value === undefined || value === null ? "" : String(value)

const applyUpdates = (searchParams, updates) => {
  for (const [key, rawValue] of Object.entries(updates)) {
    if (key === "view") {
      const nextView = normalizeView(rawValue)
      if (nextView === "list") {
        searchParams.delete("view")
        searchParams.delete("preset")
      } else {
        searchParams.set("view", nextView)
      }
      continue
    }

    if (key === "calMode") {
      const nextMode = normalizeCalMode(rawValue)
      if (nextMode === "week") searchParams.delete("calMode")
      else searchParams.set("calMode", nextMode)
      continue
    }

    if (key === "date") {
      const nextDate = normalizeDate(rawValue)
      if (nextDate === getTodayDate()) searchParams.delete("date")
      else searchParams.set("date", nextDate)
      continue
    }

    if (key === "filter") {
      const nextText = normalizeText(rawValue)
      if (!nextText) searchParams.delete(key)
      else searchParams.set(key, nextText)
      searchParams.delete("preset")
      continue
    }

    if (key === "q") {
      const nextText = normalizeText(rawValue)
      if (!nextText) searchParams.delete(key)
      else searchParams.set(key, nextText)
      continue
    }

    const nextValue = normalizeText(rawValue)
    if (!nextValue) searchParams.delete(key)
    else searchParams.set(key, nextValue)
  }
}

const useEventsHubUrlState = ({ isTeacher } = {}) => {
  const [searchParams, setSearchParams] = useSearchParams()

  const view = normalizeView(searchParams.get("view"))
  const calMode = normalizeCalMode(searchParams.get("calMode"))
  const date = normalizeDate(searchParams.get("date"))
  const explicitFilter = normalizeText(searchParams.get("filter"))
  const preset = normalizeText(searchParams.get("preset"))
  const filter =
    explicitFilter ||
    (view === "calendar" && preset === "teaching" && isTeacher === true
      ? "types:teaching-schedule"
      : "")
  const q = normalizeText(searchParams.get("q"))

  const updateParams = useCallback(
    (updates, options = {}) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous)
          const resolved =
            typeof updates === "function"
              ? updates(new URLSearchParams(previous))
              : updates
          if (resolved && typeof resolved === "object") {
            applyUpdates(next, resolved)
          }
          return next
        },
        { preventScrollReset: true, replace: Boolean(options.replace) },
      )
    },
    [setSearchParams],
  )

  const setView = useCallback(
    (nextView, options = {}) => {
      updateParams(
        { view: normalizeView(nextView) },
        { replace: false, ...options },
      )
    },
    [updateParams],
  )

  const setCalMode = useCallback(
    (nextMode, options = {}) => {
      updateParams(
        { calMode: normalizeCalMode(nextMode) },
        { replace: false, ...options },
      )
    },
    [updateParams],
  )

  const setDate = useCallback(
    (nextDate, options = {}) => {
      updateParams(
        { date: normalizeDate(nextDate) },
        { replace: false, ...options },
      )
    },
    [updateParams],
  )

  const setFilter = useCallback(
    (nextFilter, options = {}) => {
      updateParams(
        { filter: normalizeText(nextFilter) },
        { replace: false, ...options },
      )
    },
    [updateParams],
  )

  const setQuery = useCallback(
    (nextQuery, options = {}) => {
      updateParams(
        { q: normalizeText(nextQuery) },
        { replace: true, ...options },
      )
    },
    [updateParams],
  )

  return {
    view,
    calMode,
    date,
    filter,
    q,
    setView,
    setCalMode,
    setDate,
    setFilter,
    setQuery,
    updateParams,
  }
}

export { useEventsHubUrlState }
export default useEventsHubUrlState
