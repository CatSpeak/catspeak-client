import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import dayjs from "dayjs"
import CalendarTab from "./CalendarTab"
import CalendarDayListPanel from "./CalendarDayListPanel"
import CalendarDetailPanel from "./CalendarDetailPanel"
import CalendarSidePanelContainer from "./CalendarSidePanelContainer"
import FullscreenVenueMapModal from "./FullscreenVenueMapModal"
import Modal from "@/shared/components/ui/Modal"
import { LoadingSpinner } from "@/shared/components/ui/indicators"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useRoleOverride } from "@/features/courses/components/RoleSwitcher"
import { useTimezone } from "@/shared/hooks/useTimezone"
import useCalendarEvents from "@/features/calendar/hooks/useCalendarEvents"
import useCalendarPanelActions from "@/features/calendar/hooks/useCalendarPanelActions"
import { EVENT_TYPE_KEYS } from "@/features/calendar/data/calendarConstants"
import { buildDayListDateLabel, filterEventsForDate } from "@/features/calendar/utils/calendarDetailUtils"
import { parseCalendarFilter, serializeCalendarFilter } from "@/features/calendar/utils/calendarFilterUtils"
import ClassSessionDetailModal from "@/features/courses/components/calendar/ClassSessionDetailModal"
import EventDetailModal from "../EventDetailModal/index"
import CancelRegistrationModal from "../workspace-events/CancelRegistrationModal"
import EventFetcher from "../workspace-events/EventFetcher"
import RegistrationsModal from "../workspace-events/RegistrationsModal"
import ShareEventModal from "../workspace-events/ShareEventModal"

const INITIAL_PANEL_STATE = {
  mode: null,
  selectedDateStr: null,
  selectedEvent: null,
  fromDayList: false,
}

const FOCUS_RING = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"
const readIsDark = () => typeof document !== "undefined" && Boolean(document.documentElement?.classList?.contains("dark"))

const useDocumentDarkMode = () => {
  const [isDark, setIsDark] = useState(readIsDark)
  useEffect(() => {
    if (typeof document === "undefined" || typeof MutationObserver === "undefined") return undefined
    const root = document.documentElement
    const sync = () => setIsDark(root.classList.contains("dark"))
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(root, { attributes: true, attributeFilter: ["class"] })
    return () => observer.disconnect()
  }, [])
  return isDark
}

const resolveDayjs = (value) => {
  if (!value) return dayjs()
  const parsed = dayjs(value)
  return parsed.isValid() ? parsed : dayjs()
}

const findEventMatch = (pool, selected) => {
  if (!selected || !Array.isArray(pool)) return null
  return (
    pool.find((ev) => {
      if (!ev) return false
      if (selected.id != null && ev.id === selected.id) return true
      if (selected.eventId != null && ev.eventId === selected.eventId) {
        return (ev.occurrenceId ?? null) === (selected.occurrenceId ?? null)
      }
      return false
    }) || null
  )
}

const ConfirmActionDialog = ({
  open, onClose, onConfirm, busy, title, message, itemTitle, cancelLabel, confirmLabel, busyLabel,
}) => (
  <Modal
    open={open}
    onClose={onClose}
    title={title}
    className="w-[90vw] max-w-sm"
    bodyClassName="px-6 py-2 text-sm text-zinc-600 dark:text-zinc-300"
    footer={
      <div className="flex justify-end gap-3 pt-4 pb-2">
        <button type="button" onClick={onClose} disabled={busy} className={`min-h-[44px] rounded-lg px-4 text-sm font-semibold text-zinc-600 transition-colors hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800 ${FOCUS_RING}`}>
          {cancelLabel}
        </button>
        <button type="button" onClick={onConfirm} disabled={busy} className={`flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--cath-primary)] px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60 ${FOCUS_RING}`}>
          {busy && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />}
          <span>{busy ? busyLabel : confirmLabel}</span>
        </button>
      </div>
    }
  >
    {message}{" "}
    {itemTitle ? <strong className="text-zinc-900 dark:text-zinc-50">&ldquo;{itemTitle}&rdquo;</strong> : null}
  </Modal>
)

/** Side-panel body + fullscreen map modal, mounted only when the side panel is open. */
const CalendarPanelHost = ({
  panelState, dayListEvents, activeDetailEvent, actions, isDark, language, timeZone, t,
  onClose, onBack, onSelectFromDayList,
}) => {
  const expandButtonRef = useRef(null)
  const [fullscreenMap, setFullscreenMap] = useState({ open: false, event: null, coords: null })
  const handleExpandMap = useCallback((ev, coords) => setFullscreenMap({ open: true, event: ev, coords }), [])
  const handleCloseMap = useCallback(() => setFullscreenMap({ open: false, event: null, coords: null }), [])

  return (
    <>
      {panelState.mode === "day" && (
        <CalendarDayListPanel
          dateStr={panelState.selectedDateStr}
          events={dayListEvents}
          locale={language}
          onClose={onClose}
          onSelectEvent={onSelectFromDayList}
          t={actions.cal}
        />
      )}

      {panelState.mode === "detail" && activeDetailEvent && (
        <CalendarDetailPanel
          key={activeDetailEvent.id ?? activeDetailEvent.occurrenceId ?? activeDetailEvent.eventId ?? "detail"}
          event={activeDetailEvent}
          isDark={isDark}
          locale={language}
          timeZone={timeZone}
          showBack={panelState.fromDayList}
          onBack={onBack}
          onClose={onClose}
          onExpandMap={handleExpandMap}
          expandButtonRef={expandButtonRef}
          bookmarkController={actions.bookmarkController}
          actions={actions.panelActions}
          t={actions.cal}
        />
      )}

      <FullscreenVenueMapModal
        open={fullscreenMap.open}
        event={fullscreenMap.event}
        coords={fullscreenMap.coords}
        isDark={isDark}
        onClose={handleCloseMap}
        returnFocusRef={expandButtonRef}
        t={t}
      />
    </>
  )
}

/** Calendar body shared by the events hub calendar view. */
const MyCalendarView = ({
  viewType = "week", date, filterRaw = "", onChangeView, onChangeDate, onChangeFilter, onSelectDay, onSelectEvent,
}) => {
  const { t, language } = useLanguage()
  const { isTeacher } = useRoleOverride()
  const { getZoneDateStr, userTimeZone } = useTimezone()
  const isDark = useDocumentDarkMode()
  const isTeacherRole = Boolean(isTeacher)

  const currentDate = useMemo(() => resolveDayjs(date), [date])
  const currentDateKey = currentDate.format("YYYY-MM-DD")
  const [trackedDateKey, setTrackedDateKey] = useState(currentDateKey)
  const [trackedViewType, setTrackedViewType] = useState(viewType)
  const [selectedDate, setSelectedDate] = useState(() => currentDate.date())
  const [selectedDateStr, setSelectedDateStr] = useState(currentDateKey)
  const [panelState, setPanelState] = useState(INITIAL_PANEL_STATE)

  const hasExternalFilter = typeof onChangeFilter === "function"
  const [localFilters, setLocalFilters] = useState(() => parseCalendarFilter(filterRaw, isTeacherRole))
  const activeFilters = useMemo(
    () => (hasExternalFilter ? parseCalendarFilter(filterRaw, isTeacherRole) : localFilters),
    [hasExternalFilter, filterRaw, isTeacherRole, localFilters],
  )

  if (currentDateKey !== trackedDateKey) {
    setTrackedDateKey(currentDateKey)
    setSelectedDate(currentDate.date())
    setSelectedDateStr(currentDateKey)
  }
  if (viewType !== trackedViewType) {
    setTrackedViewType(viewType)
    setPanelState(INITIAL_PANEL_STATE)
  }

  const { allEvents, filteredEvents, classesOptions, isLoading } = useCalendarEvents({
    currentDate, selectedDate, selectedDateStr, activeFilters,
  })
  const resolvedAllEvents = useMemo(() => allEvents || filteredEvents || [], [allEvents, filteredEvents])
  const dayListEvents = useMemo(() => {
    if (panelState.mode !== "day" || !panelState.selectedDateStr) return []
    return filterEventsForDate(filteredEvents, panelState.selectedDateStr)
  }, [panelState.mode, panelState.selectedDateStr, filteredEvents])

  const [trackedDetailKey, setTrackedDetailKey] = useState(null)
  const [wasDetailPresent, setWasDetailPresent] = useState(false)

  const matchedDetailEvent = useMemo(() => {
    if (panelState.mode !== "detail" || !panelState.selectedEvent) return null
    return findEventMatch(resolvedAllEvents, panelState.selectedEvent)
  }, [panelState.mode, panelState.selectedEvent, resolvedAllEvents])

  const detailSelectionKey =
    panelState.mode === "detail" && panelState.selectedEvent
      ? `${panelState.selectedEvent.id ?? ""}:${panelState.selectedEvent.eventId ?? ""}:${panelState.selectedEvent.occurrenceId ?? ""}`
      : null

  if (detailSelectionKey !== trackedDetailKey) {
    setTrackedDetailKey(detailSelectionKey)
    setWasDetailPresent(Boolean(matchedDetailEvent))
  } else if (detailSelectionKey !== null && matchedDetailEvent && !wasDetailPresent) {
    setWasDetailPresent(true)
  } else if (detailSelectionKey !== null && !matchedDetailEvent && !isLoading && wasDetailPresent) {
    setWasDetailPresent(false)
    setTrackedDetailKey(null)
    setPanelState((prev) =>
      prev.fromDayList && prev.selectedDateStr
        ? { mode: "day", selectedDateStr: prev.selectedDateStr, selectedEvent: null, fromDayList: false }
        : INITIAL_PANEL_STATE,
    )
  }

  const activeDetailEvent =
    panelState.mode === "detail" && panelState.selectedEvent
      ? matchedDetailEvent || panelState.selectedEvent
      : null

  const changeDate = (nextDate) => {
    if (typeof onChangeDate === "function") onChangeDate(nextDate.format("YYYY-MM-DD"))
  }

  const handleApplyFilter = (nextFilters) => {
    if (typeof onChangeFilter === "function") onChangeFilter(serializeCalendarFilter(nextFilters, isTeacherRole))
    else setLocalFilters(nextFilters)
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
    const clampedDay = Math.min(Math.max(Number(day) || 1, 1), currentDate.daysInMonth())
    setSelectedDate(clampedDay)
    setSelectedDateStr(currentDate.date(clampedDay).format("YYYY-MM-DD"))
  }

  const handleSelectDay = (dateStr) => {
    const parsed = dayjs(dateStr)
    if (parsed.isValid()) {
      setSelectedDateStr(dateStr)
      if (parsed.month() === currentDate.month() && parsed.year() === currentDate.year()) {
        setSelectedDate(parsed.date())
      }
    }
    if (viewType === "month" && dateStr) {
      setPanelState({ mode: "day", selectedDateStr: dateStr, selectedEvent: null, fromDayList: false })
    }
    onSelectDay?.(dateStr)
  }

  const handleSelectEvent = (ev) => {
    if (ev) {
      setPanelState((prev) => ({ mode: "detail", selectedDateStr: prev.selectedDateStr, selectedEvent: ev, fromDayList: false }))
    }
    onSelectEvent?.(ev)
  }

  const handleSelectFromDayList = useCallback((ev) => {
    if (!ev) return
    setPanelState((prev) => ({ mode: "detail", selectedDateStr: prev.selectedDateStr, selectedEvent: ev, fromDayList: true }))
    onSelectEvent?.(ev)
  }, [onSelectEvent])

  const handleBackToDayList = useCallback(() => {
    setPanelState((prev) => ({
      mode: prev.selectedDateStr ? "day" : null,
      selectedDateStr: prev.selectedDateStr,
      selectedEvent: null,
      fromDayList: false,
    }))
  }, [])

  const handleClosePanel = useCallback(() => setPanelState(INITIAL_PANEL_STATE), [])
  const handleAfterMutationClose = useCallback(() => {
    setPanelState((prev) =>
      prev.fromDayList && prev.selectedDateStr
        ? { mode: "day", selectedDateStr: prev.selectedDateStr, selectedEvent: null, fromDayList: false }
        : INITIAL_PANEL_STATE,
    )
  }, [])

  const actions = useCalendarPanelActions({
    events: resolvedAllEvents,
    t,
    onAfterDelete: handleAfterMutationClose,
    onAfterCancelRegistration: handleAfterMutationClose,
  })

  const handleNext = () => {
    const target = viewType === "week"
      ? currentDate.date(Math.min(selectedDate, currentDate.daysInMonth())).add(1, "week")
      : currentDate.add(1, "month")
    if (viewType === "week") setSelectedDate(target.date())
    setSelectedDateStr(target.format("YYYY-MM-DD"))
    changeDate(target)
  }

  const handlePrev = () => {
    const target = viewType === "week"
      ? currentDate.date(Math.min(selectedDate, currentDate.daysInMonth())).subtract(1, "week")
      : currentDate.subtract(1, "month")
    if (viewType === "week") setSelectedDate(target.date())
    setSelectedDateStr(target.format("YYYY-MM-DD"))
    changeDate(target)
  }

  const handleMonthChange = (newDate) => {
    const targetDate = dayjs(newDate)
    if (!targetDate.isValid()) return
    setSelectedDate(targetDate.date())
    setSelectedDateStr(targetDate.format("YYYY-MM-DD"))
    changeDate(targetDate)
  }

  const handleChangeView = (nextView) => {
    if (typeof onChangeView === "function") onChangeView(nextView === "month" ? "month" : "week")
  }

  if (isLoading) return <LoadingSpinner className="flex justify-center items-center min-h-[400px]" />

  const cal = t?.calendar || {}
  const sidePanelAriaLabel =
    panelState.mode === "day"
      ? buildDayListDateLabel(panelState.selectedDateStr, language, cal) || cal.daySchedule || "Lịch trình sự kiện"
      : activeDetailEvent?.title || cal.eventDetail || "Chi tiết sự kiện"

  return (
    <div className="flex w-full min-w-0 flex-col gap-4 lg:flex-row lg:items-start">
      <div className={`min-w-0 flex-1 w-full flex flex-col ${viewType === "week" ? "h-auto min-h-[680px] lg:h-[calc(100vh-140px)] lg:min-h-[720px] xl:min-h-[760px]" : ""}`}>
        <CalendarTab
          currentDate={currentDate}
          selectedDate={selectedDate}
          selectedDateStr={selectedDateStr}
          viewType={viewType}
          isCompact={panelState.mode !== null}
          events={filteredEvents}
          onChangeView={handleChangeView}
          onPrev={handlePrev}
          onNext={handleNext}
          onJumpToday={handleJumpToday}
          onChangeMonth={handleMonthChange}
          onSelectDate={handleSelectDate}
          onSelectDay={handleSelectDay}
          onSelectEvent={handleSelectEvent}
          activeFilters={activeFilters}
          onApplyFilter={handleApplyFilter}
          classesOptions={classesOptions}
        />
      </div>

      <CalendarSidePanelContainer open={panelState.mode !== null} ariaLabel={sidePanelAriaLabel} onClose={handleClosePanel}>
        <CalendarPanelHost
          panelState={panelState}
          dayListEvents={dayListEvents}
          activeDetailEvent={activeDetailEvent}
          actions={actions}
          isDark={isDark}
          language={language}
          timeZone={userTimeZone}
          t={t}
          onClose={handleClosePanel}
          onBack={handleBackToDayList}
          onSelectFromDayList={handleSelectFromDayList}
        />
      </CalendarSidePanelContainer>

      {actions.editFetch && (
        <EventFetcher eventId={actions.editFetch.eventId} onReady={actions.handleFetchReady} onError={actions.handleFetchError} />
      )}
      {actions.detailTarget?.eventId && (
        <EventDetailModal event={actions.detailTarget} source="workspace" onClose={actions.closeDetailTarget} bookmarkController={actions.bookmarkController} />
      )}
      {actions.registrationsTarget?.occurrenceId && (
        <RegistrationsModal
          occurrenceId={actions.registrationsTarget.occurrenceId}
          eventTitle={actions.registrationsTarget.title}
          onClose={actions.closeRegistrationsTarget}
          cal={actions.cal}
        />
      )}
      {actions.shareTarget && (
        <ShareEventModal open={Boolean(actions.shareTarget)} item={actions.shareTarget} onClose={actions.closeShareTarget} cal={actions.cal} />
      )}
      {actions.cancelRegTarget && (
        <CancelRegistrationModal
          open={Boolean(actions.cancelRegTarget)}
          event={actions.cancelRegTarget}
          cal={actions.cal}
          onClose={actions.closeCancelRegTarget}
          onCancelled={actions.handleCancelledRegistration}
        />
      )}
      {actions.confirmDialogProps && <ConfirmActionDialog {...actions.confirmDialogProps} />}
      {actions.activeSessionItem?.eventType === EVENT_TYPE_KEYS.TEACHING_SCHEDULE && (
        <ClassSessionDetailModal
          open
          onClose={actions.closeSessionModal}
          classId={actions.activeSessionItem.classId}
          session={{
            ...actions.activeSessionItem,
            id: actions.activeSessionItem.sessionId ?? null,
            sessionId: actions.activeSessionItem.sessionId ?? null,
            className:
              actions.activeSessionItem.className ||
              actions.activeSessionItem.title ||
              "",
            rawStartTime:
              actions.activeSessionItem.rawStartTime ||
              actions.activeSessionItem.startTime,
            rawEndTime:
              actions.activeSessionItem.rawEndTime ||
              actions.activeSessionItem.endTime,
          }}
          canManage={isTeacherRole}
          timeZone={userTimeZone}
        />
      )}
    </div>
  )
}

export default MyCalendarView
