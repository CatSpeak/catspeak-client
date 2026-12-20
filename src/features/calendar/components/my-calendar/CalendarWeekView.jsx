import React, { useState, useMemo, useEffect, useRef } from "react"
import dayjs from "dayjs"
import EventBlock from "./EventBlock"
import EventBlockDetail from "./EventBlockDetail"
import CalendarDayView from "./CalendarDayView"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { useLanguage } from "@/shared/context/LanguageContext"
import { HOURS, WEEK_DAY_KEYS } from "@/features/calendar/data/calendarConstants"
import {
  parseEventsForDay,
  layoutEventClusters,
} from "@/features/calendar/utils/eventLayoutUtils"

const formatGmtOffset = (userTimeZone) => {
  try {
    const offset = dayjs().tz(userTimeZone).utcOffset() / 60
    const sign = offset >= 0 ? "+" : ""
    return `GMT ${sign}${Number.isInteger(offset) ? offset : offset.toFixed(1)}`
  } catch {
    return userTimeZone
  }
}

const formatDaySelectAria = (t, dateLabel) => {
  const template = t?.calendar?.calSelectDayAria || "Chọn ngày {date}"
  return template.replace(/\{\{?date\}?\}/g, dateLabel)
}

const CalendarWeekView = ({
  currentDate,
  selectedDate,
  selectedDateStr,
  events = [],
  isCompact = false,
  onSelectDate,
  onSelectDay,
  onSelectEvent,
}) => {
  const {
    formatScheduleDays,
    parseIsoToZoneDate,
    getZoneDateStr,
    formatTime,
    userTimeZone,
  } = useTimezone()
  const { t } = useLanguage()

  const tzLabel = formatGmtOffset(userTimeZone)
  const dayLabels = WEEK_DAY_KEYS.map((day) => formatScheduleDays([day]))
  const daysInMonth = currentDate.daysInMonth()

  const [detailEvent, setDetailEvent] = useState(null)
  const [expandedDayStr, setExpandedDayStr] = useState(null)
  const scrollRef = useRef(null)

  const weekDates = useMemo(() => {
    const validSelectedDate = Math.min(selectedDate || 1, daysInMonth)
    const targetDate = currentDate.date(validSelectedDate)
    const dayOfWeek = targetDate.day()
    const diff = dayOfWeek === 0 ? 6 : dayOfWeek - 1 // Monday start
    const startOfWeek = targetDate.subtract(diff, "day")

    return Array.from({ length: 7 }, (_, i) => {
      const d = startOfWeek.add(i, "day")
      return {
        day: d.date(),
        isCurrentMonth:
          d.month() === currentDate.month() && d.year() === currentDate.year(),
        dateStr: d.format("YYYY-MM-DD"),
        formatted: d.format("D/M"),
      }
    })
  }, [currentDate, selectedDate, daysInMonth])

  const effectiveExpandedDayStr =
    !onSelectDay &&
    expandedDayStr &&
    weekDates.some((d) => d.dateStr === expandedDayStr)
      ? expandedDayStr
      : null

  const todayStr = getZoneDateStr(new Date())
  const currentTime = formatTime(new Date())
  const [zoneHour, zoneMinute] = currentTime.split(":").map(Number)
  const currentHour = Number.isFinite(zoneHour) ? zoneHour : 0
  const currentMin = Number.isFinite(zoneMinute) ? zoneMinute : 0

  const isCurrentWeek = weekDates.some((d) => d.dateStr === todayStr)
  const todayColIndex = weekDates.findIndex((d) => d.dateStr === todayStr)
  const currentMinutesRef = useRef(currentHour * 60 + currentMin)
  const currentDateKey = currentDate?.format?.("YYYY-MM-DD") || ""

  useEffect(() => {
    currentMinutesRef.current = currentHour * 60 + currentMin
  }, [currentHour, currentMin])

  useEffect(() => {
    if (effectiveExpandedDayStr) return
    const node = scrollRef.current
    if (!node) return
    const targetMinutes = isCurrentWeek ? currentMinutesRef.current : 7 * 60
    node.scrollTop = Math.max(0, targetMinutes - 60)
  }, [effectiveExpandedDayStr, isCurrentWeek, currentDateKey])

  const handleDayClick = (dateObj) => {
    if (onSelectDay) {
      onSelectDay(dateObj.dateStr)
      if (dateObj.isCurrentMonth && onSelectDate) {
        onSelectDate(dateObj.day)
      }
      return
    }
    if (effectiveExpandedDayStr === dateObj.dateStr) {
      setExpandedDayStr(null)
    } else {
      setExpandedDayStr(dateObj.dateStr)
      if (dateObj.isCurrentMonth && onSelectDate) {
        onSelectDate(dateObj.day)
      }
    }
  }

  return (
    <div className="w-full h-full min-h-0 overflow-x-auto scrollbar-app">
      <div className={`flex flex-col ${isCompact ? "min-w-[540px]" : "min-w-[640px]"} h-full min-h-0`}>
        {/* Monday-Sunday Week Header */}
        <div className="flex items-center border-b border-zinc-200/80 dark:border-zinc-800 py-2.5 bg-white dark:bg-[#1A1A1A] shrink-0">
          <div className="w-16 shrink-0 flex items-center justify-center px-1">
            <span
              className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 text-center truncate"
              title={userTimeZone}
            >
              {tzLabel}
            </span>
          </div>

          <div className="flex-1 grid grid-cols-7">
            {weekDates.map((dateObj, idx) => {
              const isToday = dateObj.dateStr === todayStr
              const isSelected = effectiveExpandedDayStr
                ? effectiveExpandedDayStr === dateObj.dateStr
                : selectedDateStr
                  ? dateObj.dateStr === selectedDateStr
                  : dateObj.isCurrentMonth && dateObj.day === selectedDate

              const shortLabel = t?.calendar?.weekDaysShort?.[idx] || dayLabels[idx]

              return (
                <button
                  key={dateObj.dateStr}
                  type="button"
                  onClick={() => handleDayClick(dateObj)}
                  aria-label={formatDaySelectAria(t, dateObj.formatted)}
                  aria-pressed={isSelected}
                  className="min-h-[44px] min-w-0 px-1 py-1 flex flex-col items-center justify-center gap-1 group rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)] transition-colors"
                >
                  <span
                    className={`text-[11px] font-semibold uppercase tracking-normal whitespace-nowrap ${
                      isToday || isSelected
                        ? "text-[var(--cath-red-accessible)]"
                        : "text-zinc-500 dark:text-zinc-400"
                    }`}
                  >
                    {isCompact ? (
                      <span>{shortLabel}</span>
                    ) : (
                      <>
                        <span className="hidden sm:inline">{dayLabels[idx]}</span>
                        <span className="sm:hidden">{shortLabel}</span>
                      </>
                    )}
                  </span>

                  <span
                    className={`w-9 h-9 rounded-full inline-flex items-center justify-center text-sm font-semibold transition-all ${
                      isToday
                        ? `bg-[var(--cath-primary)] text-white shadow-sm ${
                            isSelected
                              ? "ring-2 ring-offset-2 ring-[var(--cath-red-accessible)] dark:ring-offset-[#1A1A1A]"
                              : ""
                          }`
                        : isSelected
                          ? "ring-2 ring-[var(--cath-red-accessible)] text-[var(--cath-red-accessible)] bg-rose-50/60 dark:bg-rose-950/30"
                          : "text-zinc-800 dark:text-zinc-200 group-hover:bg-zinc-100 dark:group-hover:bg-zinc-800"
                    }`}
                  >
                    {dateObj.day}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Body */}
        {effectiveExpandedDayStr ? (
          <CalendarDayView
            targetDate={dayjs(effectiveExpandedDayStr)}
            events={events}
            hideHeader={true}
          />
        ) : (
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto relative scrollbar-app"
          >
            <div className="flex relative pt-3 pb-4">
              {/* Y-Axis Hours */}
              <div className="w-16 flex flex-col shrink-0 select-none">
                {HOURS.map((hour) => {
                  const isCurrentHour = isCurrentWeek && hour === currentHour
                  return (
                    <div
                      key={hour}
                      className={`h-[60px] pr-2 text-right text-xs relative -top-2 ${
                        isCurrentHour
                          ? "text-[var(--cath-red-accessible)] font-semibold"
                          : "text-zinc-400 dark:text-zinc-500 font-medium"
                      }`}
                    >
                      {hour}:00
                    </div>
                  )
                })}
              </div>

              {/* 7-Day Grid & Events */}
              <div className="flex-1 relative">
                {HOURS.map((hour) => (
                  <div
                    key={hour}
                    className="h-[60px] border-t border-zinc-100 dark:border-zinc-800 w-full"
                  />
                ))}

                {/* Day Columns & Events */}
                <div className="absolute inset-0 grid grid-cols-7 pointer-events-none z-10">
                  {weekDates.map((dateObj) => {
                    const parsedEvents = parseEventsForDay(
                      events,
                      dateObj.dateStr,
                      parseIsoToZoneDate,
                    )
                    layoutEventClusters(parsedEvents)

                    return (
                      <div
                        key={dateObj.dateStr}
                        className="relative pointer-events-auto border-r border-zinc-100 dark:border-zinc-800 last:border-r-0"
                      >
                        {parsedEvents.map((pEv) => (
                          <EventBlock
                            key={`${pEv.originalId}-${dateObj.dateStr}`}
                            event={pEv.event}
                            top={pEv.topMinutes}
                            height={pEv.durationMinutes}
                            width={pEv.width}
                            left={pEv.left}
                            onClick={() => {
                              if (onSelectEvent) {
                                onSelectEvent(pEv.event)
                              } else {
                                setDetailEvent(pEv.event)
                              }
                            }}
                          />
                        ))}
                      </div>
                    )
                  })}
                </div>

                {/* Current Time Indicator */}
                {isCurrentWeek && (
                  <div
                    className="absolute left-0 right-0 border-t border-[var(--cath-red-accessible)] flex items-center pointer-events-none z-20"
                    style={{ top: `${currentHour * 60 + currentMin}px` }}
                  >
                    <span className="absolute -left-14 -translate-y-1/2 px-1.5 py-0.5 rounded-full bg-[var(--cath-red-accessible)] text-white text-[10px] font-bold leading-none shadow-sm">
                      {currentTime}
                    </span>
                    {todayColIndex >= 0 && (
                      <span
                        className="absolute -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[var(--cath-red-accessible)]"
                        style={{
                          left: `calc(${(todayColIndex * 100) / 7}% - 5px)`,
                        }}
                      />
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {!onSelectEvent && (
          <EventBlockDetail
            open={!!detailEvent}
            event={detailEvent}
            onClose={() => setDetailEvent(null)}
          />
        )}
      </div>
    </div>
  )
}

export default CalendarWeekView
