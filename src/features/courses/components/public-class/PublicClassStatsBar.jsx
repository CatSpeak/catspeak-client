import React from "react"
import { BookOpen, Clock, Globe, Medal, Users, Video } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { getLocalizedLanguageName } from "../../data/courseFormOptions"
import { formatClassEnrollment } from "../../utils/courseUtils"
import ScheduleSeparator from "../ScheduleSeparator"

const PublicClassStatsBar = ({ classData }) => {
  const { t } = useLanguage()
  const { formatScheduleDays, formatScheduleTime } = useTimezone()
  const courses = t.courses || {}
  const pc = courses.publicClass || {}

  const totalSessions = classData?.totalSessions ?? classData?.sessionsCount

  const defaultScheduleText = pc.flexibleSchedule || "Lịch linh hoạt"
  const rawSchedule = classData?.schedule
  const scheduleDays = Array.isArray(rawSchedule)
    ? rawSchedule.map((s) => s.dayOfWeek).filter(Boolean)
    : rawSchedule?.days || []
  const firstSchedule =
    Array.isArray(rawSchedule) && rawSchedule.length > 0
      ? rawSchedule[0]
      : rawSchedule

  const hasDays = Array.isArray(scheduleDays) && scheduleDays.length > 0
  const scheduleDaysText = hasDays
    ? formatScheduleDays(scheduleDays, "", ", ", firstSchedule?.startTime)
    : ""

  const modifiedSessionsCount = Array.isArray(classData?.modifiedSessions)
    ? classData.modifiedSessions.length
    : 0

  const startTime = firstSchedule?.startTime || classData?.startTime
  const endTime = firstSchedule?.endTime || classData?.endTime
  const timeFormatted =
    startTime && endTime
      ? `${formatScheduleTime(startTime)}–${formatScheduleTime(endTime)}`
      : startTime
        ? formatScheduleTime(startTime)
        : null

  const modifiedSessionsText =
    modifiedSessionsCount > 0
      ? (pc.andModifiedSessions || "({{count}} buổi học đổi lịch)").replace(
          "{{count}}",
          modifiedSessionsCount,
        )
      : null
  const scheduleTitle = (
    <>
      {scheduleDaysText || timeFormatted || defaultScheduleText}
      {scheduleDaysText && timeFormatted && (
        <>
          <ScheduleSeparator />
          {timeFormatted}
        </>
      )}
      {modifiedSessionsText && <> {modifiedSessionsText}</>}
    </>
  )

  const seatsText = formatClassEnrollment(classData, courses)

  const details = [
    {
      id: "language",
      icon: Globe,
      label: courses.languageLabel || "Ngôn ngữ",
      title: classData?.language
        ? getLocalizedLanguageName(classData.language, t) || classData.language
        : null,
    },
    {
      id: "level",
      icon: Medal,
      title: classData?.levels?.[0] || pc.allLevels || "Mọi trình độ",
      label: courses.levelLabel || "Trình độ",
    },
    {
      id: "format",
      icon: Video,
      label: pc.formatLabel || "Hình thức",
      title: pc.onlineBadge || "Lớp học trực tuyến",
    },
    {
      id: "schedule",
      icon: Clock,
      title: scheduleTitle,
      label: pc.scheduleLabel || "Lịch học",
    },
    {
      id: "sessions",
      icon: BookOpen,
      label: courses.sessionsLabel || "Số buổi học",
      title:
        totalSessions == null
          ? null
          : (pc.sessionsCount || "{{count}} buổi học").replace(
              "{{count}}",
              String(totalSessions),
            ),
    },
    {
      id: "enrollment",
      icon: Users,
      title: seatsText,
      label: pc.enrollmentLabel || "Đăng ký",
    },
  ]

  return (
    <ul className="flex min-w-0 flex-col text-sm text-secondary dark:text-[#AAAAAA]">
      {details
        .filter(({ title }) => title != null && title !== "")
        .map(({ id, icon, label, title }) => (
          <li key={id} className="flex min-w-0 items-start gap-2">
            {React.createElement(icon, { size: 18, className: "shrink-0", "aria-hidden": true })}
            <span className="whitespace-pre-line break-words [overflow-wrap:anywhere]">
              <span className="sr-only">{label}: </span>
              {title}
            </span>
          </li>
        ))}
    </ul>
  )
}

export default PublicClassStatsBar
