import React, { useState, useMemo } from "react"
import dayjs from "dayjs"
import { AnimatePresence, motion as Motion } from "framer-motion"
import { ChevronLeft, ChevronRight } from "lucide-react"
import Label from "@/shared/components/ui/Label"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { useTabAnimation } from "@/shared/hooks/useTabAnimation"
import { M3_MOTION } from "@/shared/constants/motion"
import { getDisplayLocale, getShiftedDayOfWeek } from "@/shared/utils/dateUtils"
import ExploreResultsTransition from "../ExploreResultsTransition"

const DAY_INDEX_MAP = {
  SUN: 0,
  MON: 1,
  TUE: 2,
  WED: 3,
  THU: 4,
  FRI: 5,
  SAT: 6,
}

const scheduleLabelClass = "mb-1 px-1 !text-[#707070] dark:!text-[#BBBBBB]"

const PublicClassScheduleCard = ({ classData }) => {
  const { t, language } = useLanguage()
  const {
    userTimeZone,
    formatScheduleDays,
    formatScheduleTime,
    formatDate,
    getZoneDateStr,
  } = useTimezone()
  const c = t.courses || {}
  const pc = c.publicClass || {}

  // 1. Identify start date and end date
  const rawStartDate =
    classData?.startDate || classData?.start_date || classData?.admissionStart
  const rawEndDate =
    classData?.endDate || classData?.end_date || classData?.admissionEnd

  // Schedule days list & session times (supporting both array and object formats)
  const rawSchedule = classData?.schedule
  const rawDays = useMemo(() => {
    if (Array.isArray(rawSchedule)) {
      return rawSchedule.map((s) => s?.dayOfWeek).filter(Boolean)
    }
    return Array.isArray(rawSchedule?.days) ? rawSchedule.days : []
  }, [rawSchedule])

  const firstSchedule =
    Array.isArray(rawSchedule) && rawSchedule.length > 0
      ? rawSchedule[0]
      : rawSchedule
  const startTime = firstSchedule?.startTime
  const endTime = firstSchedule?.endTime

  // Modified Sessions list
  const modifiedSessions = useMemo(() => {
    if (!Array.isArray(classData?.modifiedSessions)) return []
    return classData.modifiedSessions
  }, [classData?.modifiedSessions])

  // Map modified sessions by localized date string (YYYY-MM-DD)
  const modifiedSessionsByDate = useMemo(() => {
    const map = new Map()
    modifiedSessions.forEach((session) => {
      if (!session?.date) return
      const dateKey = getZoneDateStr(session.date, session.startTime)
      if (dateKey) {
        map.set(dateKey, session)
      }
    })
    return map
  }, [modifiedSessions, getZoneDateStr])

  const scheduleEntries = Array.isArray(rawSchedule)
    ? rawSchedule.filter(Boolean)
    : rawDays.map((dayOfWeek) => ({ dayOfWeek, startTime, endTime }))
  const scheduleByDay = new Map()
  for (const entry of scheduleEntries) {
    const day = getShiftedDayOfWeek(
      entry.dayOfWeek,
      entry.startTime,
      userTimeZone,
    )
    const index = DAY_INDEX_MAP[String(day || "").toUpperCase()]
    if (index === undefined) continue
    const entries = scheduleByDay.get(index) || []
    entries.push(entry)
    scheduleByDay.set(index, entries)
  }

  // 2. Estimate End Date if not directly provided in classData
  const effectiveEndDate = (() => {
    if (rawEndDate) return rawEndDate
    const total = Number(
      classData?.totalSessions || classData?.sessionsCount || 0,
    )
    if (!rawStartDate || !total || total < 1 || scheduleByDay.size === 0)
      return null

    const start = dayjs(rawStartDate)
    if (!start.isValid()) return null

    let current = start
    let sessionCount = 0
    // Walk forward up to 365 days to find the final session date
    for (let i = 0; i < 365; i++) {
      if (scheduleByDay.has(current.day())) {
        sessionCount += scheduleByDay.get(current.day()).length
        if (sessionCount >= total) {
          return current.toISOString()
        }
      }
      current = current.add(1, "day")
    }
    return null
  })()

  // 3. Compute earliest date and latest date
  const earliestDate = useMemo(() => {
    let earliest = null

    if (rawStartDate && dayjs(rawStartDate).isValid()) {
      earliest = dayjs(rawStartDate)
    }

    modifiedSessions.forEach((s) => {
      if (!s?.date) return
      const d = dayjs(s.date)
      if (d.isValid()) {
        if (!earliest || d.isBefore(earliest, "day")) {
          earliest = d
        }
      }
    })

    return earliest
  }, [rawStartDate, modifiedSessions])

  const latestDate = useMemo(() => {
    let latest = null

    const endTarget = rawEndDate || effectiveEndDate
    if (endTarget && dayjs(endTarget).isValid()) {
      latest = dayjs(endTarget)
    } else if (rawStartDate && dayjs(rawStartDate).isValid()) {
      latest = dayjs(rawStartDate)
    }

    modifiedSessions.forEach((s) => {
      if (!s?.date) return
      const d = dayjs(s.date)
      if (d.isValid()) {
        if (!latest || d.isAfter(latest, "day")) {
          latest = d
        }
      }
    })

    return latest
  }, [rawEndDate, effectiveEndDate, rawStartDate, modifiedSessions])

  // Formatted date range strings
  const formattedStartDate = useMemo(() => {
    if (!earliestDate) return null
    return earliestDate.isValid()
      ? formatDate(earliestDate.toISOString())
      : null
  }, [earliestDate, formatDate])

  const formattedEndDate = useMemo(() => {
    if (!latestDate) return null
    return latestDate.isValid() ? formatDate(latestDate.toISOString()) : null
  }, [latestDate, formatDate])

  const dateRangeText = useMemo(() => {
    if (
      formattedStartDate &&
      formattedEndDate &&
      earliestDate &&
      latestDate &&
      !earliestDate.isSame(latestDate, "day")
    ) {
      return `${formattedStartDate} – ${formattedEndDate}`
    }
    if (formattedStartDate) {
      return `${c.student?.startsOn || pc.startsOn || "Khai giảng:"} ${formattedStartDate}`
    }
    return null
  }, [
    formattedStartDate,
    formattedEndDate,
    earliestDate,
    latestDate,
    c.student?.startsOn,
    pc.startsOn,
  ])

  const startDayjs =
    rawStartDate && dayjs(rawStartDate).isValid()
      ? dayjs(rawStartDate).startOf("day")
      : null
  const endDayjs =
    effectiveEndDate && dayjs(effectiveEndDate).isValid()
      ? dayjs(effectiveEndDate).endOf("day")
      : null
  const getScheduledEntries = (date) => {
    if (startDayjs && date.isBefore(startDayjs, "day")) return []
    if (endDayjs && date.isAfter(endDayjs, "day")) return []
    return scheduleByDay.get(date.day()) || []
  }

  const today = dayjs(getZoneDateStr(new Date()) || undefined).startOf("day")
  const todayKey = today.format("YYYY-MM-DD")
  const sessionTimes = (entry, date) =>
    [
      formatScheduleTime(entry.startTime, date),
      formatScheduleTime(entry.endTime, date),
    ]
      .filter(Boolean)
      .join("–")
  const upcoming = new Map()
  if (startDayjs) {
    const firstDate = startDayjs.isAfter(today, "day") ? startDayjs : today
    for (let offset = 0; offset < 42 && upcoming.size < 5; offset++) {
      const date = firstDate.add(offset, "day")
      if (endDayjs && date.isAfter(endDayjs, "day")) break
      const entries = getScheduledEntries(date)
      if (!entries.length) continue
      const times = entries
        .map((entry) => {
          const dayIndex =
            DAY_INDEX_MAP[String(entry.dayOfWeek || "").toUpperCase()]
          const sourceDay = [
            date,
            date.subtract(1, "day"),
            date.add(1, "day"),
          ].find((candidate) => candidate.day() === dayIndex)
          return sessionTimes(entry, sourceDay?.format("YYYY-MM-DD"))
        })
        .filter(Boolean)
      upcoming.set(date.format("YYYY-MM-DD"), { times })
    }
  }
  for (const [date, session] of modifiedSessionsByDate) {
    if (date < todayKey || !dayjs(date).isValid()) continue
    const time = sessionTimes(session, session.date)
    upcoming.set(date, { times: time ? [time] : [], modified: true })
  }
  const upcomingSessions = [...upcoming.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(0, 5)
  const hasDatedSessions =
    Boolean(startDayjs && scheduleByDay.size > 0) ||
    modifiedSessionsByDate.size > 0
  const [selectedMonth, setCurrentMonth] = useState(null)
  const [isMonthAnimating, setIsMonthAnimating] = useState(false)
  const { shouldReduceMotion } = useTabAnimation()
  if (shouldReduceMotion && isMonthAnimating) setIsMonthAnimating(false)
  const currentMonth =
    selectedMonth || dayjs(upcomingSessions[0]?.[0] || earliestDate || today)
  const monthIndex = currentMonth.year() * 12 + currentMonth.month()
  const displayDate = new Intl.DateTimeFormat(getDisplayLocale(language), {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  })
  const startDay = (currentMonth.startOf("month").day() + 6) % 7
  const daysInMonth = currentMonth.daysInMonth()
  const prevMonthDays = currentMonth.subtract(1, "month").daysInMonth()

  const calendarDates = (() => {
    const arr = []
    // Leading previous month days
    for (let i = 0; i < startDay; i++) {
      arr.push({
        day: prevMonthDays - startDay + 1 + i,
        isCurrentMonth: false,
        date: currentMonth
          .subtract(1, "month")
          .date(prevMonthDays - startDay + 1 + i),
      })
    }
    // Days of current month
    for (let d = 1; d <= daysInMonth; d++) {
      const dateObj = currentMonth.date(d)
      const dateKey = dateObj.format("YYYY-MM-DD")
      const isClassDay = getScheduledEntries(dateObj).length > 0
      const modifiedSession = modifiedSessionsByDate.get(dateKey)
      const isModifiedSession = Boolean(modifiedSession)

      arr.push({
        day: d,
        isCurrentMonth: true,
        date: dateObj,
        dateKey,
        isClassDay,
        isModifiedSession,
        modifiedSession,
      })
    }
    // Fill six weeks so the grid stays the same height across months.
    const trailingCount = 42 - arr.length
    for (let i = 1; i <= trailingCount; i++) {
      arr.push({
        day: i,
        isCurrentMonth: false,
        date: currentMonth.add(1, "month").date(i),
      })
    }
    return arr
  })()

  // Keep month, year, and literal text in stable positions for character transitions.
  const month = { text: currentMonth.format("M"), slots: 2, animateWidth: true }
  const year = { text: currentMonth.format("YYYY"), slots: 4 }
  let monthLabelParts = [{ text: "Tháng " }, month, { text: ", " }, year]
  if (language === "en") {
    monthLabelParts = [
      { text: currentMonth.locale("en").format("MMMM"), slots: 9 },
      { text: " " },
      year,
    ]
  } else if (language === "zh" || language === "ja") {
    monthLabelParts = [year, { text: "年 " }, month, { text: "月" }]
  }
  const localizedMonth = monthLabelParts.map(({ text }) => text).join("")

  // Weekday labels in short localized format (T2, T3... CN)
  const DAY_LABELS = useMemo(() => {
    if (language === "vi") {
      return ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]
    }
    if (language === "zh") {
      return ["一", "二", "三", "四", "五", "六", "日"]
    }
    if (language === "ja") {
      return ["月", "火", "水", "木", "金", "土", "日"]
    }
    return ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]
  }, [language])

  // Schedule text summary
  const defaultScheduleText = pc.flexibleSchedule || "Lịch linh hoạt"
  const scheduleDaysText =
    [
      ...new Set(
        scheduleEntries
          .map(({ dayOfWeek, startTime: entryStart }) =>
            dayOfWeek
              ? formatScheduleDays([dayOfWeek], "", ", ", entryStart)
              : "",
          )
          .filter(Boolean),
      ),
    ].join(", ") || defaultScheduleText

  const scheduleDaysWithModifiedText =
    modifiedSessions.length > 0
      ? (pc.scheduleWithModified || "{{schedule}} ({{count}} buổi học đổi lịch)")
          .replace("{{schedule}}", scheduleDaysText)
          .replace("{{count}}", modifiedSessions.length)
      : scheduleDaysText

  const hasCommonTime = scheduleEntries.every(
    (entry) => entry.startTime === startTime && entry.endTime === endTime,
  )
  const timeFormatted = hasCommonTime
    ? sessionTimes({ startTime, endTime })
    : ""

  const changeMonth = (offset) => {
    if (!offset || (isMonthAnimating && !shouldReduceMotion)) return
    if (!shouldReduceMotion) setIsMonthAnimating(true)
    setCurrentMonth((month) => (month || currentMonth).add(offset, "month"))
  }

  return (
    <section className="flex flex-col gap-4 text-base">
      <div className="flex flex-col">
        <Label as="h2" className={scheduleLabelClass}>
          {pc.scheduleTitle || "Lịch học"}
        </Label>
        <div className="rounded-xl border border-border bg-white p-4 dark:border-darkBorder dark:bg-[#1A1A1A]">
          <p className="text-base">
            {[scheduleDaysWithModifiedText, timeFormatted, userTimeZone]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {dateRangeText && (
            <p className="text-sm text-secondary dark:text-[#AAAAAA]">
              {dateRangeText}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col">
        <Label as="h3" className={scheduleLabelClass}>
          {pc.upcomingSessions || "Buổi học sắp tới"}
        </Label>
        {upcomingSessions.length ? (
          <ul className="flex flex-col gap-1 text-base text-gray-900 dark:text-white">
            {upcomingSessions.map(([date, { times, modified }]) => (
              <li
                key={date}
                className="flex min-h-14 flex-col justify-center rounded bg-white px-4 py-3.5 first:rounded-t-xl last:rounded-b-xl dark:bg-[#1A1A1A]"
              >
                <time dateTime={date} className="font-medium">
                  {displayDate.format(new Date(`${date}T00:00:00Z`))}
                </time>
                {(times.length > 0 || modified) && (
                  <div className="flex flex-wrap gap-x-3 text-sm">
                    {times.length > 0 && (
                      <span className="text-secondary dark:text-[#AAAAAA]">
                        {times.join(", ")}
                      </span>
                    )}
                    {modified && (
                      <span className="font-medium text-amber-800 dark:text-amber-300">
                        {pc.modifiedSession || "Buổi học đổi lịch"}
                      </span>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex min-h-14 items-center justify-center rounded-xl bg-white p-4 text-center text-sm italic text-secondary dark:bg-[#1A1A1A] dark:text-[#AAAAAA]">
            {pc.noUpcomingSessions || "Chưa có buổi học sắp tới"}
          </p>
        )}
      </div>

      {/* Full calendar */}
      {hasDatedSessions && (
        <div className="flex flex-col">
          <Label as="h3" className={scheduleLabelClass}>
            {pc.fullCalendar || "Lịch đầy đủ"}
          </Label>
          <div className="flex flex-col rounded-xl border border-border bg-white text-base dark:border-darkBorder dark:bg-[#1A1A1A]">
            {/* Calendar header and month navigation */}
            <div className="flex items-center justify-between gap-1 px-1 min-h-16">
              <IconButton
                variant="ghost"
                onClick={() => changeMonth(-1)}
                aria-disabled={isMonthAnimating && !shouldReduceMotion}
                aria-label={c.previousMonth || "Previous month"}
              >
                <ChevronLeft aria-hidden="true" />
              </IconButton>
              <div className="min-w-[96px] text-center font-bold text-slate-800 dark:text-gray-200">
                <span aria-live="polite" className="sr-only">
                  {localizedMonth}
                </span>
                <div
                  aria-hidden="true"
                  className="flex flex-wrap justify-center whitespace-pre"
                >
                  {shouldReduceMotion
                    ? localizedMonth
                    : monthLabelParts.map(
                        ({ text, slots, animateWidth }, partIndex) => (
                          <span key={partIndex} className="inline-flex">
                            {slots
                              ? Array.from(
                                  { length: slots },
                                  (_, charIndex) => (
                                    <Motion.span
                                      key={charIndex}
                                      initial={false}
                                      animate={
                                        animateWidth
                                          ? {
                                              width: text[charIndex]
                                                ? "1ch"
                                                : "0ch",
                                            }
                                          : undefined
                                      }
                                      transition={
                                        M3_MOTION.standard.spatial.fast
                                      }
                                      className="grid overflow-hidden tabular-nums"
                                    >
                                      <AnimatePresence initial={false}>
                                        {text[charIndex] && (
                                          <Motion.span
                                            key={text[charIndex]}
                                            initial={{ y: "100%" }}
                                            animate={{ y: "0%" }}
                                            exit={{ y: "-100%" }}
                                            transition={
                                              M3_MOTION.standard.spatial.fast
                                            }
                                            className="col-start-1 row-start-1"
                                          >
                                            {text[charIndex]}
                                          </Motion.span>
                                        )}
                                      </AnimatePresence>
                                    </Motion.span>
                                  ),
                                )
                              : text}
                          </span>
                        ),
                      )}
                </div>
              </div>
              <IconButton
                variant="ghost"
                onClick={() => changeMonth(1)}
                aria-disabled={isMonthAnimating && !shouldReduceMotion}
                aria-label={c.nextMonth || "Next month"}
              >
                <ChevronRight aria-hidden="true" />
              </IconButton>
            </div>

            {/* Calendar grid and changes for the selected month */}
            <ExploreResultsTransition
              category={monthIndex}
              onTransitionComplete={() => setIsMonthAnimating(false)}
            >
              <div className="flex flex-col gap-4 px-4">
                <div className="-mx-4 grid grid-cols-7 text-center sm:mx-0">
                  {DAY_LABELS.map((label, idx) => (
                    <div
                      key={idx}
                      className="flex min-h-12 items-center justify-center font-semibold tracking-tight text-secondary dark:text-[#AAAAAA]"
                    >
                      {label}
                    </div>
                  ))}
                  {calendarDates.map((item, idx) => {
                    if (!item.isCurrentMonth) {
                      return (
                        <div
                          key={`empty-${idx}`}
                          className="flex min-h-12 select-none items-center justify-center text-secondary"
                        >
                          {item.day}
                        </div>
                      )
                    }

                    const isToday = item.dateKey === todayKey

                    const hasSession = item.isClassDay || item.isModifiedSession
                    const isPastSession = hasSession && item.dateKey < todayKey
                    const badgeClass = isToday
                      ? `bg-cath-red-700 text-white ${item.isModifiedSession ? "ring-2 ring-inset ring-amber-300" : ""}`
                      : item.isModifiedSession
                        ? `border border-amber-700 text-amber-800 dark:border-amber-300 dark:text-amber-300 ${isPastSession ? "border-dashed" : ""}`
                        : isPastSession
                          ? "border border-dashed border-secondary text-secondary"
                          : hasSession
                            ? "border border-slate-900 text-slate-950 dark:border-white dark:text-white"
                            : "bg-transparent text-slate-950 dark:text-white"
                    let titleText = ""

                    if (item.isModifiedSession) {
                      const mSession = item.modifiedSession
                      const mTime =
                        mSession?.startTime && mSession?.endTime
                          ? `${formatScheduleTime(mSession.startTime, mSession.date)}–${formatScheduleTime(mSession.endTime, mSession.date)}`
                          : mSession?.startTime
                            ? formatScheduleTime(
                                mSession.startTime,
                                mSession.date,
                              )
                            : ""
                      titleText = `${pc.modifiedSession || "Buổi học đổi lịch"}${mTime ? `: ${mTime}` : ""}`
                    } else if (item.isClassDay) {
                      titleText = pc.classDayLegend || "Ngày có buổi học"
                    }
                    if (isToday) {
                      titleText = [pc.todayLegend || "Hôm nay", titleText]
                        .filter(Boolean)
                        .join(", ")
                    }
                    if (isPastSession) {
                      const pastLabel =
                        pc.pastClassDayLegend || "Ngày học đã qua"
                      titleText = item.isModifiedSession
                        ? `${pastLabel}, ${titleText}`
                        : pastLabel
                    }

                    return (
                      <div
                        key={`day-${idx}`}
                        className="flex min-h-12 min-w-0 items-center justify-center"
                      >
                        <div
                          className={`relative flex size-10 max-w-full select-none items-center justify-center rounded-full font-semibold ${badgeClass}`}
                          title={titleText}
                        >
                          {item.day}
                          {isToday &&
                            item.isClassDay &&
                            !item.isModifiedSession && (
                              <span
                                aria-hidden="true"
                                className="absolute bottom-1 size-1 rounded-full bg-current"
                              />
                            )}
                          {titleText && (
                            <span className="sr-only"> {titleText}</span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>

              </div>
            </ExploreResultsTransition>

            {/* Calendar legend */}
            <div className="flex flex-wrap items-center gap-4 p-4 text-sm text-secondary">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full border border-slate-900 dark:border-white"
                />
                <span>{pc.upcomingClassDayLegend || "Ngày học sắp tới"}</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full border border-dashed border-secondary"
                />
                <span>{pc.pastClassDayLegend || "Ngày học đã qua"}</span>
              </div>
              {modifiedSessions.length > 0 && (
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-full border border-amber-700 dark:border-amber-300"
                  />
                  <span>{pc.modifiedSessionLegend || "Buổi học đổi lịch"}</span>
                </div>
              )}
              <button
                type="button"
                onClick={() =>
                  changeMonth(
                    today
                      .startOf("month")
                      .diff(currentMonth.startOf("month"), "month"),
                  )
                }
                aria-disabled={isMonthAnimating && !shouldReduceMotion}
                className="group/today relative flex cursor-pointer items-center gap-2 rounded focus-visible:outline focus-visible:outline-2 before:absolute before:inset-x-0 before:top-1/2 before:h-12 before:-translate-y-1/2 before:content-['']"
              >
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full bg-cath-red-700"
                />
                <span className="group-hover/today:text-black group-active/today:text-black dark:group-hover/today:text-white dark:group-active/today:text-white">
                  {pc.todayLegend || "Hôm nay"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

export default PublicClassScheduleCard
