import React, { useEffect, useRef, useState } from "react"
import dayjs from "dayjs"
import {
  Bookmark,
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Filter,
} from "lucide-react"
import CalendarMonthView from "./CalendarMonthView"
import CalendarWeekView from "./CalendarWeekView"
import EventFilter from "./EventFilter"
import DatePicker from "@/shared/components/ui/inputs/DatePicker"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useRoleOverride } from "@/features/courses/components/RoleSwitcher"
import {
  DEFAULT_FILTERS,
  EVENT_TYPE_KEYS,
  getEventTypeOptions,
} from "@/features/calendar/data/calendarConstants"
import { formatCalendarMonthTitle } from "@/features/calendar/utils/calendarLocaleFormat"
import useFilterModal from "@/features/calendar/hooks/useFilterModal"

const WAITLISTED_KEY = EVENT_TYPE_KEYS?.WAITLISTED_EVENT || "waitlisted-event"
const SAVED_KEY = EVENT_TYPE_KEYS?.SAVED_EVENT || "saved-event"

const renderLegendSwatch = (item) => {
  if (item.key === WAITLISTED_KEY) {
    return (
      <span
        aria-hidden="true"
        className="w-3 h-3 rounded-sm border-[1.5px] border-dashed border-[#D97706] bg-[#FFFBEB] dark:bg-amber-950/40 shrink-0"
      />
    )
  }
  if (item.key === SAVED_KEY || item.icon === "bookmark") {
    return (
      <span className="inline-flex items-center gap-1 shrink-0" aria-hidden="true">
        <span className="w-3 h-3 rounded-sm border-[1.5px] border-dashed border-[#2563EB] bg-[#EFF6FF] dark:bg-blue-950/40" />
        <Bookmark className="w-3 h-3 text-[#2563EB] dark:text-blue-400 fill-current" />
      </span>
    )
  }
  return (
    <span
      aria-hidden="true"
      className="w-2.5 h-2.5 rounded-full shrink-0"
      style={{ backgroundColor: item.color }}
    />
  )
}

const CalendarTab = ({
  currentDate,
  selectedDate,
  selectedDateStr,
  events = [],
  viewType = "week",
  isCompact = false,
  onChangeView,
  onPrev,
  onNext,
  onJumpToday,
  onChangeMonth,
  onSelectDate,
  onSelectDay,
  onSelectEvent,
  activeFilters = DEFAULT_FILTERS,
  onApplyFilter,
  classesOptions = [],
}) => {
  const { t, language } = useLanguage()
  const { isTeacher } = useRoleOverride()
  const [viewMenuOpen, setViewMenuOpen] = useState(false)
  const viewMenuRef = useRef(null)
  const viewButtonRef = useRef(null)
  const {
    filterOpen,
    filterOpenCount,
    openFilter,
    closeFilter,
    handleApplyFilter,
  } = useFilterModal(onApplyFilter)

  const weekLabel =
    (t?.calendar?.weekView || "Tuần").replace(/[▾▼]/g, "").trim() || "Tuần"
  const monthLabel =
    (t?.calendar?.monthView || "Tháng").replace(/[▾▼]/g, "").trim() || "Tháng"
  const viewSwitchAria =
    t?.calendar?.calViewSwitchAria || t?.calendar?.viewMode || "Chế độ xem"

  useEffect(() => {
    if (!viewMenuOpen) return undefined

    const handleMouseDown = (event) => {
      if (viewMenuRef.current && !viewMenuRef.current.contains(event.target)) {
        setViewMenuOpen(false)
      }
    }

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setViewMenuOpen(false)
        viewButtonRef.current?.focus()
      }
    }

    document.addEventListener("mousedown", handleMouseDown)
    document.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("mousedown", handleMouseDown)
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [viewMenuOpen])

  const localizedMonth = formatCalendarMonthTitle(
    currentDate,
    language,
    t?.calendar || {},
  )
  const legendItems = getEventTypeOptions(t, isTeacher)

  const activeEventTypes = Array.isArray(activeFilters?.eventTypes)
    ? activeFilters.eventTypes
    : null
  const activeAllowedCount = activeEventTypes
    ? legendItems.filter((item) => activeEventTypes.includes(item.key)).length
    : legendItems.length
  const hasActiveFilter =
    (activeEventTypes !== null && activeAllowedCount !== legendItems.length) ||
    (activeFilters?.classIds?.length || 0) > 0

  const handleJumpToday = () => {
    if (onJumpToday) {
      onJumpToday()
    } else {
      onChangeMonth?.(dayjs())
    }
  }

  return (
    <div
      className={`bg-white dark:bg-[#1A1A1A] border border-zinc-200/80 dark:border-zinc-800 rounded-2xl shadow-sm flex flex-col ${
        viewType === "week" ? "flex-1 h-full min-h-0 overflow-hidden" : "h-auto"
      }`}
    >
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 sm:gap-3 px-3 sm:px-5 py-3 border-b border-zinc-100 dark:border-zinc-800 shrink-0">
        {/* Left Cluster: Prev, Month Title + DatePicker, Next */}
        <div className="flex items-center justify-between sm:justify-start gap-1 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onPrev}
            aria-label={
              viewType === "month"
                ? t?.calendar?.prevMonth || "Tháng trước"
                : t?.calendar?.prevWeek || "Tuần trước"
            }
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[var(--cath-red-accessible)] hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="relative inline-flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-zinc-100/80 dark:hover:bg-zinc-800/80 transition-colors min-w-0">
            <h1 className="text-base sm:text-xl font-bold text-zinc-900 dark:text-zinc-50 whitespace-nowrap truncate">
              {localizedMonth}
            </h1>
            <CalendarIcon
              className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0"
              aria-hidden="true"
            />
            <div className="absolute inset-0 opacity-0 overflow-hidden cursor-pointer">
              <DatePicker
                value={currentDate.toDate()}
                onChange={(date) => {
                  if (date && onChangeMonth) {
                    onChangeMonth(date)
                  }
                }}
                className="w-full h-full"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onNext}
            aria-label={
              viewType === "month"
                ? t?.calendar?.nextMonth || "Tháng sau"
                : t?.calendar?.nextWeek || "Tuần sau"
            }
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[var(--cath-red-accessible)] hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Action Controls Cluster: Today, View Dropdown, Filter Button */}
        <div className="flex items-center justify-between sm:flex-1 gap-2 min-w-fit">
          <button
            type="button"
            onClick={handleJumpToday}
            aria-label={
              t?.calendar?.calJumpTodayAria || t?.calendar?.today || "Hôm nay"
            }
            className="min-h-[44px] px-4 rounded-full border border-zinc-200 dark:border-zinc-700 text-sm font-medium text-zinc-800 dark:text-zinc-100 hover:border-[var(--cath-red-accessible)] hover:text-[var(--cath-red-accessible)] transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"
          >
            {t?.calendar?.today || "Hôm nay"}
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <div ref={viewMenuRef} className="relative">
              <button
                ref={viewButtonRef}
                type="button"
                aria-label={viewSwitchAria}
                aria-haspopup="listbox"
                aria-expanded={viewMenuOpen}
                onClick={() => setViewMenuOpen((prev) => !prev)}
                className="inline-flex h-11 min-h-[44px] items-center justify-between gap-2 rounded-full border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 text-sm font-medium text-zinc-800 dark:text-zinc-100 hover:border-[var(--cath-red-accessible)] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"
              >
                <span>{viewType === "month" ? monthLabel : weekLabel}</span>
                <ChevronDown
                  className={`w-4 h-4 shrink-0 text-zinc-500 dark:text-zinc-400 transition-transform ${
                    viewMenuOpen ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              {viewMenuOpen && (
                <div
                  role="listbox"
                  aria-label={viewSwitchAria}
                  className="absolute right-0 top-full z-40 mt-1.5 min-w-[132px] overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-1 shadow-lg"
                >
                  {[
                    { value: "week", label: weekLabel },
                    { value: "month", label: monthLabel },
                  ].map((opt) => {
                    const isSelected = viewType === opt.value
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          onChangeView?.(opt.value)
                          setViewMenuOpen(false)
                        }}
                        className={`w-full min-h-[44px] px-3 py-2 rounded-lg text-left text-sm font-medium flex items-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)] ${
                          isSelected
                            ? "bg-rose-50 text-[var(--cath-red-accessible)] dark:bg-rose-950/40"
                            : "text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        }`}
                      >
                        {opt.label}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={openFilter}
              aria-label={
                t?.calendar?.calFilterButtonAria ||
                t?.calendar?.eventFilter ||
                "Bộ lọc sự kiện"
              }
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-[var(--cath-primary)] text-white flex items-center justify-center shadow-sm hover:opacity-90 transition-opacity relative shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--cath-red-accessible)]"
            >
              <Filter className="w-4 h-4" aria-hidden="true" />
              {hasActiveFilter && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-amber-300 ring-2 ring-[var(--cath-primary)]"
                />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Main Calendar Grid */}
      <div
        className={
          viewType === "week"
            ? "flex-1 min-h-0 overflow-hidden flex flex-col"
            : "flex flex-col"
        }
      >
        {viewType === "month" ? (
          <CalendarMonthView
            currentDate={currentDate}
            selectedDate={selectedDate}
            selectedDateStr={selectedDateStr}
            events={events}
            onSelectDate={onSelectDate}
            onSelectDay={onSelectDay}
            onSelectEvent={onSelectEvent}
          />
        ) : (
          <CalendarWeekView
            currentDate={currentDate}
            selectedDate={selectedDate}
            selectedDateStr={selectedDateStr}
            events={events}
            isCompact={isCompact}
            onSelectDate={onSelectDate}
            onSelectDay={onSelectDay}
            onSelectEvent={onSelectEvent}
            onPrev={onPrev}
            onNext={onNext}
          />
        )}
      </div>

      {/* Bottom Legend */}
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 px-4 py-3 border-t border-zinc-200/80 dark:border-zinc-800 shrink-0">
        {legendItems.map((item) => (
          <div key={item.key} className="flex items-center gap-1.5">
            {renderLegendSwatch(item)}
            <span className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300">
              {item.label}
            </span>
          </div>
        ))}
      </div>

      <EventFilter
        key={filterOpenCount}
        open={filterOpen}
        onClose={closeFilter}
        onApply={handleApplyFilter}
        activeFilters={activeFilters}
        classesOptions={classesOptions}
      />
    </div>
  )
}

export default CalendarTab
