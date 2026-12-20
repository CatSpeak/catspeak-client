import React, { useMemo, useState } from "react"
import dayjs from "dayjs"
import DailyEventPanel from "./DailyEventPanel"
import CalendarTab from "./CalendarTab"
import { LoadingSpinner } from "@/shared/components/ui/indicators"
import { useRoleOverride } from "@/features/courses/components/RoleSwitcher"
import { useTimezone } from "@/shared/hooks/useTimezone"
import useCalendarEvents from "@/features/calendar/hooks/useCalendarEvents"
import {
  parseCalendarFilter,
  serializeCalendarFilter,
} from "@/features/calendar/utils/calendarFilterUtils"

const resolveDayjs = (value) => {
  if (!value) return dayjs()
  const parsed = dayjs(value)
  return parsed.isValid() ? parsed : dayjs()
}

/**
 * Calendar body shared by the events hub calendar view.
 */
const MyCalendarView = ({
  viewType = "week",
  date,
  filterRaw = "",
  onChangeView,
  onChangeDate,
  onChangeFilter,
  onSelectDay,
  onSelectEvent,
}) => {
  const { isTeacher } = useRoleOverride()
  const { getZoneDateStr } = useTimezone()
  const isTeacherRole = Boolean(isTeacher)

  const currentDate = useMemo(() => resolveDayjs(date), [date])
  const currentDateKey = currentDate.format("YYYY-MM-DD")
  const [trackedDateKey, setTrackedDateKey] = useState(currentDateKey)
  const [selectedDate, setSelectedDate] = useState(() => currentDate.date())
  const [selectedDateStr, setSelectedDateStr] = useState(currentDateKey)

  const hasExternalFilter = typeof onChangeFilter === "function"
  const [localFilters, setLocalFilters] = useState(() =>
    parseCalendarFilter(filterRaw, isTeacherRole),
  )

  const activeFilters = useMemo(
    () =>
      hasExternalFilter
        ? parseCalendarFilter(filterRaw, isTeacherRole)
        : localFilters,
    [hasExternalFilter, filterRaw, isTeacherRole, localFilters],
  )

  if (currentDateKey !== trackedDateKey) {
    setTrackedDateKey(currentDateKey)
    setSelectedDate(currentDate.date())
    setSelectedDateStr(currentDateKey)
  }

  const { filteredEvents, eventsForSelectedDate, classesOptions, isLoading } =
    useCalendarEvents({
      currentDate,
      selectedDate,
      selectedDateStr,
      activeFilters,
    })

  const changeDate = (nextDate) => {
    if (typeof onChangeDate === "function") {
      onChangeDate(nextDate.format("YYYY-MM-DD"))
    }
  }

  const handleApplyFilter = (nextFilters) => {
    if (typeof onChangeFilter === "function") {
      onChangeFilter(serializeCalendarFilter(nextFilters, isTeacherRole))
    } else {
      setLocalFilters(nextFilters)
    }
  }

  const handleJumpToday = () => {
    const zoneTodayStr = getZoneDateStr(new Date())
    const parsedToday = zoneTodayStr ? dayjs(zoneTodayStr) : null
    const today = parsedToday && parsedToday.isValid() ? parsedToday : dayjs()
    setSelectedDate(today.date())
    setSelectedDateStr(today.format("YYYY-MM-DD"))
    changeDate(today)
  }

  const handleSelectDate = (day) => {
    const clampedDay = Math.min(
      Math.max(Number(day) || 1, 1),
      currentDate.daysInMonth(),
    )
    setSelectedDate(clampedDay)
    setSelectedDateStr(currentDate.date(clampedDay).format("YYYY-MM-DD"))
  }

  const handleSelectDay = (dateStr) => {
    const parsed = dayjs(dateStr)
    if (parsed.isValid()) {
      setSelectedDateStr(dateStr)
      if (
        parsed.month() === currentDate.month() &&
        parsed.year() === currentDate.year()
      ) {
        setSelectedDate(parsed.date())
      }
    }
    onSelectDay?.(dateStr)
  }

  const handleNext = () => {
    if (viewType === "week") {
      const nextWeek = currentDate
        .date(Math.min(selectedDate, currentDate.daysInMonth()))
        .add(1, "week")
      setSelectedDate(nextWeek.date())
      setSelectedDateStr(nextWeek.format("YYYY-MM-DD"))
      changeDate(nextWeek)
    } else {
      const nextMonth = currentDate.add(1, "month")
      setSelectedDateStr(nextMonth.format("YYYY-MM-DD"))
      changeDate(nextMonth)
    }
  }

  const handlePrev = () => {
    if (viewType === "week") {
      const prevWeek = currentDate
        .date(Math.min(selectedDate, currentDate.daysInMonth()))
        .subtract(1, "week")
      setSelectedDate(prevWeek.date())
      setSelectedDateStr(prevWeek.format("YYYY-MM-DD"))
      changeDate(prevWeek)
    } else {
      const prevMonth = currentDate.subtract(1, "month")
      setSelectedDateStr(prevMonth.format("YYYY-MM-DD"))
      changeDate(prevMonth)
    }
  }

  const handleMonthChange = (newDate) => {
    const targetDate = dayjs(newDate)
    if (!targetDate.isValid()) return
    setSelectedDate(targetDate.date())
    setSelectedDateStr(targetDate.format("YYYY-MM-DD"))
    changeDate(targetDate)
  }

  const handleChangeView = (nextView) => {
    if (typeof onChangeView === "function") {
      onChangeView(nextView === "month" ? "month" : "week")
    }
  }

  if (isLoading) {
    return (
      <LoadingSpinner className="flex justify-center items-center min-h-[400px]" />
    )
  }

  const parsedSelectedDay = dayjs(selectedDateStr)
  const panelDateLabel = parsedSelectedDay.isValid()
    ? parsedSelectedDay.format("DD/MM")
    : currentDate
        .date(Math.min(selectedDate, currentDate.daysInMonth()))
        .format("DD/MM")

  return (
    <div
      className={`flex flex-col lg:flex-row items-stretch gap-4 ${
        viewType === "week" ? "h-auto xl:h-[calc(100vh-220px)]" : "h-auto"
      }`}
    >
      <div
        className={`flex-1 w-full flex flex-col ${
          viewType === "week" ? "min-h-0" : ""
        }`}
      >
        <CalendarTab
          currentDate={currentDate}
          selectedDate={selectedDate}
          selectedDateStr={selectedDateStr}
          viewType={viewType}
          events={filteredEvents}
          onChangeView={handleChangeView}
          onPrev={handlePrev}
          onNext={handleNext}
          onJumpToday={handleJumpToday}
          onChangeMonth={handleMonthChange}
          onSelectDate={handleSelectDate}
          onSelectDay={handleSelectDay}
          onSelectEvent={onSelectEvent}
          activeFilters={activeFilters}
          onApplyFilter={handleApplyFilter}
          classesOptions={classesOptions}
        />
      </div>
      {viewType === "month" && (
        <div className="w-full lg:w-[340px] flex flex-col shrink-0">
          <div className="w-full h-[500px] lg:flex-1 lg:h-auto lg:min-h-[420px] flex flex-col">
            <DailyEventPanel
              date={panelDateLabel}
              events={eventsForSelectedDate}
              activeFilters={activeFilters}
              onApplyFilter={handleApplyFilter}
              classesOptions={classesOptions}
            />
          </div>
        </div>
      )}
    </div>
  )
}

export default MyCalendarView
