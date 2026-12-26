import React, { useState, useRef, useEffect } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { IconButton } from '@/shared/components/ui/buttons'
import EventBlock from './EventBlock'
import EventCardDetail from './EventCardDetail'
import EventFilter from './EventFilter'
import { useTimezone } from '@/shared/hooks/useTimezone'
import dayjs from 'dayjs'
import { HOURS, DAY_NAME_MAP } from '@/features/calendar/data/calendarConstants'
import { parseEventsForDay, layoutEventClusters } from '@/features/calendar/utils/eventLayoutUtils'
import useFilterModal from '@/features/calendar/hooks/useFilterModal'

const formatGmtLabel = (timeZone) => {
  try {
    const offset = dayjs().tz(timeZone).utcOffset() / 60
    const sign = offset >= 0 ? '+' : ''
    return `GMT ${sign}${Number.isInteger(offset) ? offset : offset.toFixed(1)}`
  } catch {
    return timeZone
  }
}

const CalendarDayView = ({ date = '20/01', targetDate, events = [], activeFilters = null, onApplyFilter, onShareEvent, hideHeader = false }) => {
  const { formatScheduleDays, parseIsoToZoneDate, getZoneDateStr, formatTime, userTimeZone } = useTimezone()
  const tzLabel = formatGmtLabel(userTimeZone)
  const scrollRef = useRef(null)
  const { filterOpen, filterOpenCount, openFilter, closeFilter, handleApplyFilter } = useFilterModal(onApplyFilter)
  const [selectedEvent, setSelectedEvent] = useState(null)
  const [prevDate, setPrevDate] = useState(date)

  if (date !== prevDate) {
    setPrevDate(date)
    setSelectedEvent(null)
  }

  const dDate = targetDate || dayjs()
  const dayLabel = formatScheduleDays([DAY_NAME_MAP[dDate.day()]])
  const formattedDate = dDate.format('D/M')
  const dateStr = dDate.format('YYYY-MM-DD')

  const todayStr = getZoneDateStr(new Date())
  const isToday = dateStr === todayStr
  const currentTime = formatTime(new Date())
  const [zoneHour, zoneMinute] = currentTime.split(':').map(Number)
  const currentHour = Number.isFinite(zoneHour) ? zoneHour : 0
  const currentMin = Number.isFinite(zoneMinute) ? zoneMinute : 0

  useEffect(() => {
    if (hideHeader || selectedEvent) return
    const node = scrollRef.current
    if (!node) return
    const targetMinutes = isToday ? currentHour * 60 + currentMin : 7 * 60
    node.scrollTop = Math.max(0, targetMinutes - 60)
  }, [selectedEvent, dateStr, isToday, currentHour, currentMin])

  if (selectedEvent) {
    return (
      <div className="flex flex-col min-h-0 w-full border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] rounded-xl h-full flex-1">
        <EventCardDetail event={selectedEvent} onBack={() => setSelectedEvent(null)} onShareEvent={onShareEvent} />
      </div>
    )
  }

  // Use shared utils for event parsing and layout
  const parsedEvents = parseEventsForDay(events, dateStr, parseIsoToZoneDate)
  layoutEventClusters(parsedEvents)

  return (
    <div className={`flex flex-col min-h-0 w-full ${hideHeader ? '' : 'border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] rounded-xl'} h-full flex-1`}>
      {/* Panel Header */}
      {!hideHeader && (
        <div className="flex items-center justify-between px-6 pt-6 pb-2 border-b border-border dark:border-[#3F3F3F]">
          <div className="flex items-center gap-4">
            <div className="text-xs font-medium text-gray-400 dark:text-neutral-500 w-16 shrink-0 truncate" title={userTimeZone}>{tzLabel}</div>
            <div className="flex flex-col">
              <span className="text-sm font-semibold text-gray-500 dark:text-neutral-400">{dayLabel}</span>
              <span className={`text-2xl font-bold ${isToday ? 'text-[#990011] dark:text-red-400' : 'text-[#1A1A1A] dark:text-white'}`}>
                {formattedDate}
              </span>
            </div>
          </div>
          <IconButton
            variant="outline"
            className='!w-10 !h-10 shrink-0'
            innerClassName="!w-8 !h-8"
            onClick={openFilter}
            title="Bộ lọc"
          >
            <SlidersHorizontal />
          </IconButton>
        </div>
      )}

      {/* Time Grid Scrollable */}
      <div ref={scrollRef} className={`flex-1 ${hideHeader ? '' : 'overflow-y-auto '}relative scrollbar-app`}>
        {hideHeader && (
          <div className="px-4 pt-2 text-[11px] font-medium text-gray-400 dark:text-neutral-500" title={userTimeZone}>
            {tzLabel}
          </div>
        )}
        <div className="flex relative pt-4 pb-4">
          {/* Y-Axis */}
          <div className="w-16 flex flex-col shrink-0 items-center">
            {HOURS.map((hour) => (
              <div key={hour} className="h-[60px] text-xs text-gray-400 dark:text-neutral-500 font-medium relative -top-2">
                {hour}:00
              </div>
            ))}
          </div>

          {/* Horizontal Lines and Events */}
          <div className="flex-1 relative pr-4">
            {HOURS.map((_, i) => (
              <div key={i} className="h-[60px] border-t border-[#F5F5F5] dark:border-[#2E2E2E] w-full" />
            ))}

            <div className="absolute inset-0 flex pointer-events-none z-10">
              <div className="flex-1 relative pointer-events-auto">
                {parsedEvents.map(pEv => (
                  <EventBlock
                    key={pEv.originalId}
                    event={pEv.event}
                    top={pEv.topMinutes}
                    height={pEv.durationMinutes}
                    width={pEv.width}
                    left={pEv.left}
                    onClick={() => setSelectedEvent(pEv.event)}
                  />
                ))}
              </div>
            </div>

            {/* Current Time Line */}
            {isToday && (
              <div
                className="absolute left-0 right-4 border-t border-red-500 flex items-center z-[5] pointer-events-none"
                style={{ top: `${(currentHour * 60) + currentMin}px` }}
              >
                <span className="absolute text-xs font-bold text-red-500 dark:text-red-400 bg-white dark:bg-[#1A1A1A] pr-1 -left-12">
                  {currentTime}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      <EventFilter
        key={filterOpenCount}
        open={filterOpen}
        onClose={closeFilter}
        onApply={handleApplyFilter}
        activeFilters={activeFilters}
      />
    </div>
  )
}

export default CalendarDayView