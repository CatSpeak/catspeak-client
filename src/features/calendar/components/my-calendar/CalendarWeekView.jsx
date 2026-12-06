import React, { useState, useMemo, useEffect, useRef } from "react"
import dayjs from "dayjs"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { IconButton } from "@/shared/components/ui/buttons"
import EventBlock from "./EventBlock"
import EventBlockDetail from "./EventBlockDetail"
import CalendarDayView from "./CalendarDayView"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  HOURS,
  WEEK_DAY_KEYS,
} from "@/features/calendar/data/calendarConstants"
import {
  parseEventsForDay,
  layoutEventClusters,
} from "@/features/calendar/utils/eventLayoutUtils"

const CalendarWeekView = ({
  currentDate,
  selectedDate,
  events,
  onPrev,
  onNext,
  onSelectDate,
}) => {
  const { formatScheduleDays, parseIsoToZoneDate, getZoneDateStr, formatTime, userTimeZone } =
    useTimezone()
  const tzLabel = (() => {
    try {
      const offset = dayjs().tz(userTimeZone).utcOffset() / 60
      const sign = offset >= 0 ? "+" : ""
      return `GMT ${sign}${Number.isInteger(offset) ? offset : offset.toFixed(1)}`
    } catch {
      return userTimeZone
    }
  })()
  const { t } = useLanguage()

  // Use formatScheduleDays to translate each day correctly according to language/timezone shifts
  const DAY_LABELS = WEEK_DAY_KEYS.map((day) => formatScheduleDays([day]))

  const daysInMonth = currentDate.daysInMonth()
  const [selectedEvent, setSelectedEvent] = useState(null)
  const [expandedDayStr, setExpandedDayStr] = useState(null)

  const getWeekDates = useMemo(() => {
    const validSelectedDate = Math.min(selectedDate, daysInMonth)
    const targetDate = currentDate.date(validSelectedDate)
    const dayOfWeek = targetDate.day()
    const diff = dayOfWeek === 0 ? 6 : dayOfWeek - 1 // Monday start
    const startOfWeek = targetDate.subtract(diff, "day")

    return Array.from({ length: 7 }, (_, i) => {
      const d = startOfWeek.add(i, "day")
      return {
        day: d.date(),
        isCurrentMonth: d.month() === currentDate.month(),
        dateStr: d.format("YYYY-MM-DD"),
        formatted: d.format("D/M"),
      }
    })
  }, [currentDate, selectedDate, daysInMonth])

  const weekDates = getWeekDates
  const todayStr = getZoneDateStr(new Date())
  const currentTime = formatTime(new Date())
  const [zoneHour, zoneMinute] = currentTime.split(":").map(Number)
  const currentHour = Number.isFinite(zoneHour) ? zoneHour : 0
  const currentMin = Number.isFinite(zoneMinute) ? zoneMinute : 0
  const scrollRef = useRef(null)

  if (expandedDayStr && !weekDates.some((d) => d.dateStr === expandedDayStr)) {
    setExpandedDayStr(null)
  }

  const isCurrentWeek = weekDates.some((d) => d.dateStr === todayStr)
  const showCurrentTime = isCurrentWeek

  useEffect(() => {
    if (expandedDayStr) return
    const node = scrollRef.current
    if (!node) return
    const targetMinutes = showCurrentTime ? currentHour * 60 + currentMin : 7 * 60
    node.scrollTop = Math.max(0, targetMinutes - 60)
  }, [expandedDayStr, showCurrentTime, currentHour, currentMin])

  return (
    <div className="w-full h-full min-h-0 overflow-x-auto scrollbar-app">
      <div className="flex flex-col min-w-[700px] h-full min-h-0">
        {/* Week Header */}
        <div className="py-4 px-1 flex border-b border-border dark:border-[#3F3F3F] pb-4 items-center relative">
          <div className="flex items-center shrink-0">
            <IconButton
              onClick={onPrev}
              variant="ghost"
              title={t.calendar?.prevWeek || "Tuần trước"}
            >
              <ChevronLeft />
            </IconButton>
            <span
              className="text-[11px] font-medium text-gray-400 dark:text-neutral-500 w-12 text-center truncate"
              title={userTimeZone}
            >
              {tzLabel}
            </span>
          </div>

          {weekDates.map((dateObj, idx) => {
            const isToday = dateObj.dateStr === todayStr
            const isExpanded = expandedDayStr === dateObj.dateStr
            const isActive = isExpanded || (!expandedDayStr && isToday)

            return (
              <div
                key={idx}
                className="flex-1 flex flex-col items-center gap-1 cursor-pointer group"
                onClick={() => {
                  if (expandedDayStr === dateObj.dateStr) {
                    setExpandedDayStr(null)
                  } else {
                    setExpandedDayStr(dateObj.dateStr)
                    if (onSelectDate) {
                      onSelectDate(dateObj.day)
                    }
                  }
                }}
              >
                <div
                  className={`min-w-[64px] h-12 px-4 flex items-center justify-center rounded-full border text-sm font-semibold tracking-wider transition-all duration-200 ${isActive ? "bg-cath-red-700 text-white border-transparent shadow-sm" : "text-black dark:text-neutral-200 border-transparent hover:bg-primaryBg dark:hover:bg-[#3D3D3D]"}`}
                >
                  <span className="hidden sm:inline">{DAY_LABELS[idx]}</span>
                  <span className="sm:hidden">
                    {t.calendar?.weekDaysShort?.[idx] || DAY_LABELS[idx]}
                  </span>
                </div>
                <div
                  className={`text-base font-medium text-gray-600 dark:text-neutral-400`}
                >
                  {dateObj.formatted}
                </div>
              </div>
            )
          })}

          <IconButton
            onClick={onNext}
            variant="ghost"
            title={t.calendar?.nextWeek || "Tuần sau"}
          >
            <ChevronRight />
          </IconButton>
        </div>

        {/* Body */}
        {expandedDayStr ? (
          <CalendarDayView
            targetDate={dayjs(expandedDayStr)}
            events={events}
            hideHeader={true}
          />
        ) : (
          <div
            ref={scrollRef}
            className="pl-4 flex-1 overflow-y-auto relative mt-4 scrollbar-app"
          >
            <div className="flex relative pt-3">
              {/* Y-Axis */}
              <div className="w-16 flex flex-col shrink-0">
                {HOURS.map((hour) => (
                  <div
                    key={hour}
                    className="h-[60px] text-xs text-gray-400 dark:text-neutral-500 font-medium relative -top-2"
                  >
                    {hour}:00
                  </div>
                ))}
              </div>

              {/* Horizontal Lines */}
              <div className="flex-1 relative">
                {HOURS.map((_, i) => (
                  <div
                    key={i}
                    className="h-[60px] border-t border-[#F5F5F5] dark:border-[#272727] w-full"
                  />
                ))}

                {/* Events Overlay */}
                <div className="absolute inset-0 flex pointer-events-none z-10">
                  {weekDates.map((dateObj, colIdx) => {
                    // Use shared utils for event parsing and layout
                    const parsedEvents = parseEventsForDay(
                      events,
                      dateObj.dateStr,
                      parseIsoToZoneDate,
                    )
                    layoutEventClusters(parsedEvents)

                    return (
                      <div
                        key={colIdx}
                        className="flex-1 relative pointer-events-auto border-r border-[#F5F5F5] dark:border-[#272727] last:border-r-0"
                      >
                        {parsedEvents.map((pEv) => (
                          <EventBlock
                            key={`${pEv.originalId}-${dateObj.dateStr}`}
                            event={pEv.event}
                            top={pEv.topMinutes}
                            height={pEv.durationMinutes}
                            width={pEv.width}
                            left={pEv.left}
                            onClick={() => setSelectedEvent(pEv.event)}
                          />
                        ))}
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Current Time Line */}
              {showCurrentTime && (
                <div
                  className="absolute left-0 right-0 border-t border-red-500 flex items-center pointer-events-none z-[5]"
                  style={{ top: `${currentHour * 60 + currentMin}px` }}
                >
                  <span className="absolute text-xs font-bold text-red-500 bg-white dark:bg-[#1A1A1A] pr-1">
                    {currentTime}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        <EventBlockDetail
          open={!!selectedEvent}
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
        />
      </div>
    </div>
  )
}

export default CalendarWeekView
