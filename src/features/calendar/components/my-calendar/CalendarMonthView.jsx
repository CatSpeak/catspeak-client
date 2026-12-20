import React, { useMemo } from "react"
import { Bookmark } from "lucide-react"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  EVENT_TYPE_KEYS,
  WEEK_DAY_KEYS,
} from "@/features/calendar/data/calendarConstants"

const MAX_VISIBLE_PILLS = 3

const TEACHING_KEY = EVENT_TYPE_KEYS?.TEACHING_SCHEDULE || "teaching-schedule"
const STUDENT_KEY = EVENT_TYPE_KEYS?.STUDENT_SCHEDULE || "student-schedule"
const MY_EVENT_KEY = EVENT_TYPE_KEYS?.MY_EVENT || "my-event"
const REGISTERED_KEY = EVENT_TYPE_KEYS?.REGISTERED_EVENT || "registered-event"
const WAITLISTED_KEY = EVENT_TYPE_KEYS?.WAITLISTED_EVENT || "waitlisted-event"
const SAVED_KEY = EVENT_TYPE_KEYS?.SAVED_EVENT || "saved-event"
const OTHER_KEY = EVENT_TYPE_KEYS?.OTHER || "other"

const PILL_STYLES = {
  [TEACHING_KEY]: {
    pill: "bg-[#EEFCF5] dark:bg-emerald-950/40 text-[#027E47] dark:text-emerald-300 border-l-[3px] border-l-[#027E47]",
    dot: "bg-[#027E47]",
  },
  [STUDENT_KEY]: {
    pill: "bg-[#EFF6FF] dark:bg-blue-950/40 text-[#0E6EEC] dark:text-blue-300 border-l-[3px] border-l-[#0E6EEC]",
    dot: "bg-[#0E6EEC]",
  },
  [MY_EVENT_KEY]: {
    pill: "bg-[#FFEEF0] dark:bg-rose-950/40 text-[var(--cath-red-accessible)] border-l-[3px] border-l-[#E7001A]",
    dot: "bg-[#E7001A]",
  },
  [REGISTERED_KEY]: {
    pill: "bg-[#FFFBEA] dark:bg-amber-950/35 text-[#92400E] dark:text-amber-200 border-l-[3px] border-l-[#EBC52F]",
    dot: "bg-[#EBC52F]",
  },
  [WAITLISTED_KEY]: {
    pill: "bg-[#FFFBEB] dark:bg-amber-950/30 text-[#B45309] dark:text-amber-300 border border-dashed border-[#D97706] dark:border-amber-400",
    dot: "border-[1.5px] border-dashed border-[#D97706] bg-[#FFFBEB]",
  },
  [SAVED_KEY]: {
    pill: "bg-[#EFF6FF] dark:bg-blue-950/30 text-[#1D4ED8] dark:text-blue-300 border border-dashed border-[#2563EB] dark:border-blue-400",
    dot: "border-[1.5px] border-dashed border-[#2563EB] bg-[#EFF6FF]",
  },
  [OTHER_KEY]: {
    pill: "bg-[#F3F4F6] dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-200 border-l-[3px] border-l-[#6B7280]",
    dot: "bg-[#6B7280]",
  },
}

const EN_SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]

const formatOutsideFirstDay = (day, month, language) => {
  if (day !== 1) return String(day)
  if (language === "en") return `${EN_SHORT_MONTHS[month - 1] || month} 1`
  if (language === "zh" || language === "ja") return `${month}月1日`
  return `1 Th${month}`
}

const formatWaitlistBadge = (t, pos) => {
  if (pos == null) return t?.calendar?.calWaitlistLabel || "Chờ"
  const template = t?.calendar?.calWaitlistShort || "Chờ #{pos}"
  return template.replace(/\{\{?pos\}?\}/g, String(pos))
}

const CalendarMonthView = ({
  currentDate,
  selectedDate,
  selectedDateStr,
  events = [],
  onSelectDate,
  onSelectDay,
  onSelectEvent,
}) => {
  const { formatScheduleDays, getZoneDateStr, formatTime } = useTimezone()
  const { t, language } = useLanguage()

  const dayLabels = WEEK_DAY_KEYS.map((day) => formatScheduleDays([day]))
  const startOfMonth = currentDate.startOf("month")
  const startDay = (startOfMonth.day() + 6) % 7 // Monday = 0
  const daysInMonth = currentDate.daysInMonth()
  const totalCells = Math.ceil((startDay + daysInMonth) / 7) * 7
  const gridStart = startOfMonth.subtract(startDay, "day")
  const todayStr = getZoneDateStr(new Date())

  const calendarDates = useMemo(
    () =>
      Array.from({ length: totalCells }, (_, i) => {
        const d = gridStart.add(i, "day")
        return {
          day: d.date(),
          month: d.month() + 1,
          isCurrentMonth:
            d.month() === currentDate.month() &&
            d.year() === currentDate.year(),
          dateStr: d.format("YYYY-MM-DD"),
        }
      }),
    [gridStart, totalCells, currentDate],
  )

  const eventsByDateStr = useMemo(() => {
    const grouped = new Map()
    events.forEach((ev) => {
      if (!ev?.startTime) return
      const key = getZoneDateStr(ev.startTime)
      if (!key) return
      const bucket = grouped.get(key)
      if (bucket) {
        bucket.push(ev)
      } else {
        grouped.set(key, [ev])
      }
    })
    grouped.forEach((bucket) => {
      bucket.sort(
        (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
      )
    })
    return grouped
  }, [events, getZoneDateStr])

  const resolvedSelectedStr =
    selectedDateStr ||
    (selectedDate
      ? currentDate.date(Math.min(selectedDate, daysInMonth)).format("YYYY-MM-DD")
      : null)

  const handleCellSelect = (dateObj) => {
    if (dateObj.isCurrentMonth) {
      onSelectDate?.(dateObj.day)
    }
    onSelectDay?.(dateObj.dateStr)
  }

  return (
    <div className="w-full h-full flex flex-col min-h-0 overflow-y-auto scrollbar-app">
      {/* Weekday Header (MON - SUN, no hour axis) */}
      <div className="grid grid-cols-7 border-b border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#1A1A1A] sticky top-0 z-10">
        {dayLabels.map((label, idx) => (
          <div
            key={WEEK_DAY_KEYS[idx]}
            className="py-2.5 text-center text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 border-r border-zinc-100 dark:border-zinc-800 last:border-r-0"
          >
            <span className="hidden sm:inline">{label}</span>
            <span className="sm:hidden">
              {t?.calendar?.weekDaysShort?.[idx] || label}
            </span>
          </div>
        ))}
      </div>

      {/* 7-Column Month Cells */}
      <div className="grid grid-cols-7 flex-1 auto-rows-fr">
        {calendarDates.map((dateObj) => {
          const isToday = dateObj.dateStr === todayStr
          const isSelected = resolvedSelectedStr === dateObj.dateStr
          const dayEvents = eventsByDateStr.get(dateObj.dateStr) || []
          const visiblePills = dayEvents.slice(0, MAX_VISIBLE_PILLS)
          const overflowCount = dayEvents.length - MAX_VISIBLE_PILLS
          const selectDayLabel = (
            t?.calendar?.calSelectDayAria || "Chọn ngày {date}"
          ).replace(/\{\{?date\}?\}/g, dateObj.dateStr)

          return (
            <div
              key={dateObj.dateStr}
              onClick={() => handleCellSelect(dateObj)}
              className={`min-h-[84px] sm:min-h-[112px] border-r border-b border-zinc-100 dark:border-zinc-800 p-0.5 sm:p-2 cursor-pointer transition-colors flex flex-col min-w-0 ${
                !dateObj.isCurrentMonth
                  ? "bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/70 dark:hover:bg-zinc-900/60"
                  : "hover:bg-zinc-50 dark:hover:bg-zinc-900/60"
              } ${
                isSelected
                  ? "ring-1 ring-inset ring-[var(--cath-red-accessible)] bg-rose-50/30 dark:bg-rose-950/20"
                  : ""
              }`}
            >
              <div className="flex items-center justify-center sm:justify-between mb-0.5 sm:mb-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleCellSelect(dateObj)
                  }}
                  aria-label={selectDayLabel}
                  aria-pressed={isSelected}
                  className="group min-w-[44px] min-h-[44px] sm:min-w-[28px] sm:min-h-[28px] max-w-full inline-flex items-center justify-center rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"
                >
                  <span
                    className={`min-w-[28px] h-7 px-1 rounded-full inline-flex items-center justify-center text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
                      isToday
                        ? "bg-[var(--cath-primary)] text-white"
                        : !dateObj.isCurrentMonth
                          ? "text-zinc-400 dark:text-zinc-600"
                          : isSelected
                            ? "text-[var(--cath-red-accessible)]"
                            : "text-zinc-800 dark:text-zinc-200 group-hover:bg-zinc-200/60 dark:group-hover:bg-zinc-800"
                    }`}
                  >
                    {dateObj.isCurrentMonth
                      ? dateObj.day
                      : formatOutsideFirstDay(dateObj.day, dateObj.month, language)}
                  </span>
                </button>
              </div>

              {/* Desktop / Tablet Event Pills */}
              {dayEvents.length > 0 && (
                <div className="hidden sm:flex flex-col gap-1 min-w-0">
                  {visiblePills.map((ev) => {
                    const type = ev.eventType || OTHER_KEY
                    const style = PILL_STYLES[type] || PILL_STYLES[OTHER_KEY]
                    const isWaitlisted = type === WAITLISTED_KEY
                    const isSavedCat = type === SAVED_KEY
                    const showSavedIndicator = !isSavedCat && ev.isSaved === true

                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          if (onSelectEvent) {
                            onSelectEvent(ev)
                          } else {
                            handleCellSelect(dateObj)
                          }
                        }}
                        className={`w-full text-left rounded px-1.5 py-0.5 text-[11px] leading-tight flex items-center gap-1 min-w-0 hover:opacity-85 transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)] ${style.pill}`}
                      >
                        {isWaitlisted ? (
                          <span className="text-[10px] font-bold shrink-0">
                            {formatWaitlistBadge(t, ev.waitlistPosition)}
                          </span>
                        ) : isSavedCat ? (
                          <Bookmark
                            className="w-3 h-3 shrink-0 fill-current"
                            aria-hidden="true"
                          />
                        ) : (
                          ev.startTime && (
                            <span className="font-medium shrink-0 opacity-85">
                              {formatTime(ev.startTime)}
                            </span>
                          )
                        )}
                        <span className="truncate font-medium min-w-0 flex-1">
                          {ev.title || t?.calendar?.noTitle || "Không có tiêu đề"}
                        </span>
                        {showSavedIndicator && (
                          <Bookmark
                            className="w-2.5 h-2.5 shrink-0 text-[#2563EB] dark:text-blue-400 fill-current"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    )
                  })}

                  {overflowCount > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleCellSelect(dateObj)
                      }}
                      className="text-left text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 hover:text-[var(--cath-red-accessible)] px-1 py-0.5 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"
                    >
                      {(t?.calendar?.calMoreEvents || "+{count} khác").replace(
                        /\{\{?count\}?\}/g,
                        String(overflowCount),
                      )}
                    </button>
                  )}
                </div>
              )}

              {/* Mobile Compact Dots (< sm) */}
              {dayEvents.length > 0 && (
                <div className="flex sm:hidden items-center justify-center gap-1 flex-wrap mt-auto pt-1">
                  {visiblePills.map((ev) => {
                    const style =
                      PILL_STYLES[ev.eventType || OTHER_KEY] ||
                      PILL_STYLES[OTHER_KEY]
                    return (
                      <span
                        key={ev.id}
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`}
                      />
                    )
                  })}
                  {overflowCount > 0 && (
                    <span className="text-[10px] font-bold leading-none text-zinc-600 dark:text-zinc-300">
                      +{overflowCount}
                    </span>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default CalendarMonthView
