import React, { useMemo, useState } from "react"
import dayjs from "dayjs"
import DailyEventPanel from "./DailyEventPanel"
import CalendarTab from "./CalendarTab"
import { LoadingSpinner } from "@/shared/components/ui/indicators"
import { DEFAULT_FILTERS } from "@/features/calendar/data/calendarConstants"
import useCalendarEvents from "@/features/calendar/hooks/useCalendarEvents"

const resolveDayjs = (value) => {
  if (!value) return dayjs()
  const parsed = dayjs(value)
  return parsed.isValid() ? parsed : dayjs()
}

/**
 * Calendar body shared by the events hub calendar view. Unlike MyCalendarPage
 * this component intentionally renders no tabs (and no Teacher-only
 * "Lịch giảng dạy" tab) because the hub already owns view switching.
 */
const MyCalendarView = ({
  viewType = "week",
  date,
  onChangeView,
  onChangeDate,
}) => {
  const currentDate = useMemo(() => resolveDayjs(date), [date])
  const currentDateKey = currentDate.format("YYYY-MM-DD")
  const [trackedDateKey, setTrackedDateKey] = useState(currentDateKey)
  const [selectedDate, setSelectedDate] = useState(() => currentDate.date())
  const [activeFilters, setActiveFilters] = useState(DEFAULT_FILTERS)

  if (currentDateKey !== trackedDateKey) {
    setTrackedDateKey(currentDateKey)
    setSelectedDate(currentDate.date())
  }

  const { filteredEvents, eventsForSelectedDate, classesOptions, isLoading } =
    useCalendarEvents({ currentDate, selectedDate, activeFilters })

  const changeDate = (nextDate) => {
    if (typeof onChangeDate === "function") {
      onChangeDate(nextDate.format("YYYY-MM-DD"))
    }
  }

  const handleNext = () => {
    if (viewType === "week") {
      const nextWeek = currentDate
        .date(Math.min(selectedDate, currentDate.daysInMonth()))
        .add(1, "week")
      setSelectedDate(nextWeek.date())
      changeDate(nextWeek)
    } else {
      changeDate(currentDate.add(1, "month"))
    }
  }

  const handlePrev = () => {
    if (viewType === "week") {
      const prevWeek = currentDate
        .date(Math.min(selectedDate, currentDate.daysInMonth()))
        .subtract(1, "week")
      setSelectedDate(prevWeek.date())
      changeDate(prevWeek)
    } else {
      changeDate(currentDate.subtract(1, "month"))
    }
  }

  const handleMonthChange = (newDate) => {
    const targetDate = dayjs(newDate)
    if (!targetDate.isValid()) return
    setSelectedDate(targetDate.date())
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

  return (
    <div className="flex flex-col lg:flex-row items-stretch gap-4 h-auto xl:h-[calc(100vh-260px)]">
      <div className="flex-1 w-full min-h-0 flex flex-col">
        <CalendarTab
          currentDate={currentDate}
          selectedDate={selectedDate}
          viewType={viewType}
          events={filteredEvents}
          onChangeView={handleChangeView}
          onPrev={handlePrev}
          onNext={handleNext}
          onChangeMonth={handleMonthChange}
          onSelectDate={setSelectedDate}
          activeFilters={activeFilters}
          onApplyFilter={setActiveFilters}
          classesOptions={classesOptions}
        />
      </div>
      {viewType === "month" && (
        <div className="w-full lg:w-[340px] flex flex-col relative shrink-0">
          <div className="w-full h-[500px] lg:h-auto lg:absolute lg:inset-0">
            <DailyEventPanel
              date={currentDate.date(selectedDate).format("DD/MM")}
              events={eventsForSelectedDate}
              activeFilters={activeFilters}
              onApplyFilter={setActiveFilters}
              classesOptions={classesOptions}
            />
          </div>
        </div>
      )}
    </div>
  )
}

export default MyCalendarView
