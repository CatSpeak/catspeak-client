import React, { useMemo } from "react"
import { Calendar, Clock, Users } from "lucide-react"

import CourseStatusPill from "../CourseStatusPill"
import CourseLanguagePill from "../CourseLanguagePill"
import OverlapAvatar from "@/shared/components/ui/OverlapAvatar"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { getSafeMediaUrl, resolveSessionPillStatus } from "../../utils/courseUtils"
import { useGetClassDetailQuery } from "@/store/api/coursesApi"

const UpcomingSessionCard = ({
  nextClass,
  courseData,
  upcomingSessionLabel,
  noUpcomingLabel,
  createClassToScheduleLabel,
  joinRoomLabel,
  viewAllLabel,
  onJoin,
  onViewAll,
}) => {
  const { t } = useLanguage()
  const { formatDateMonth, formatScheduleTime } = useTimezone()
  const ui = t.courses?.workspaceUi || {}

  const targetClassId = nextClass?.id
  const { data: classDetail } = useGetClassDetailQuery(targetClassId, {
    skip: !targetClassId,
  })

  const mergedClass = classDetail || nextClass

  const studentCountValue = Number(
    mergedClass?.studentCount ?? mergedClass?.enrolledStudents,
  )
  const studentCount = Number.isFinite(studentCountValue)
    ? Math.max(0, Math.floor(studentCountValue))
    : null

  const students = useMemo(() => {
    const list = Array.isArray(mergedClass?.students)
      ? mergedClass.students
      : Array.isArray(mergedClass?.members)
        ? mergedClass.members
        : Array.isArray(mergedClass?.enrollments)
          ? mergedClass.enrollments
          : []
    return list.map((s) => ({
      id: s?.id ?? s?.accountId ?? s?.userId,
      name: (
        s?.name ??
        s?.fullName ??
        s?.studentName ??
        s?.nickname ??
        s?.username ??
        s?.displayName ??
        s?.email ??
        ""
      ).toString().trim(),
      avatarUrl: getSafeMediaUrl(s.avatarUrl ?? s.avatar ?? s.avatarImageUrl),
    }))
  }, [mergedClass])

  const ns = nextClass?.nextSession
  const schedObj = Array.isArray(nextClass?.schedule)
    ? nextClass.schedule[0]
    : nextClass?.schedule
  const sessionStartTime = ns
    ? (ns.rawStartTime || ns.startTime || schedObj?.startTime || nextClass?.startTime)
    : (schedObj?.startTime || nextClass?.startTime)
  const sessionEndTime = ns
    ? (ns.rawEndTime || ns.endTime || schedObj?.endTime || nextClass?.endTime)
    : (schedObj?.endTime || nextClass?.endTime)
  const rawIsoDate =
    ns?.rawStartTime ||
    ns?.date ||
    (typeof ns?.startTime === "string" &&
    (ns.startTime.includes("T") || ns.startTime.includes("-"))
      ? ns.startTime
      : null) ||
    nextClass?.date ||
    nextClass?.startDate
  const sessionDate =
    typeof rawIsoDate === "string" ? rawIsoDate.split("T")[0] : null
  const rawStartForStatus =
    ns?.rawStartTime ||
    (typeof ns?.startTime === "string" && ns.startTime.includes("T")
      ? ns.startTime
      : null) ||
    (typeof nextClass?.startTime === "string" && nextClass.startTime.includes("T")
      ? nextClass.startTime
      : null) ||
    (sessionDate && sessionStartTime
      ? `${sessionDate}T${sessionStartTime}`
      : sessionDate)
  const rawEndForStatus =
    ns?.rawEndTime ||
    (typeof ns?.endTime === "string" && ns.endTime.includes("T")
      ? ns.endTime
      : null) ||
    (typeof nextClass?.endTime === "string" && nextClass.endTime.includes("T")
      ? nextClass.endTime
      : null) ||
    (sessionDate && sessionEndTime
      ? `${sessionDate}T${sessionEndTime}`
      : null)
  const sessionPillStatus = nextClass
    ? resolveSessionPillStatus({
        classStatus: nextClass.status,
        startTime: rawStartForStatus,
        endTime: rawEndForStatus,
      })
    : ""

  return (
    <div
      className={`bg-white dark:bg-[#1A1A1A] rounded-3xl border border-border dark:border-[#3F3F3F] shadow-sm flex flex-col justify-between overflow-hidden transition-all ${nextClass ? "hover:shadow-md hover:cursor-pointer hover:bg-gray-50/50 dark:hover:bg-[#222222]" : ""
        }`}
      onClick={nextClass ? onJoin : undefined}
    >
      <div className="p-6 flex flex-col gap-5">
        <h3 className="text-lg font-black text-gray-950 dark:text-white tracking-tight">
          {upcomingSessionLabel}
        </h3>

        {nextClass ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {(nextClass.language || courseData?.language) ? (
                <CourseLanguagePill language={nextClass.language || courseData?.language} />
              ) : (
                <span className="h-6 inline-flex items-center justify-center whitespace-nowrap shrink-0 px-2.5 rounded-full bg-gray-100 dark:bg-[#2A2A2A] text-gray-600 dark:text-gray-300 font-semibold text-xs leading-none">
                  —
                </span>
              )}
              {(nextClass.levels?.[0] || courseData?.levels?.[0]) && (
                <span className="h-6 inline-flex items-center justify-center whitespace-nowrap shrink-0 bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300 font-bold text-xs px-2.5 rounded-full leading-none">
                  {nextClass.levels?.[0] || courseData?.levels?.[0]}
                </span>
              )}
              {(nextClass.status || sessionPillStatus) && (
                <CourseStatusPill status={sessionPillStatus || nextClass.status} className="ml-auto" />
              )}
            </div>

            <h4 className="font-extrabold text-base text-gray-950 dark:text-white leading-snug line-clamp-2">
              {nextClass.title}
            </h4>

            <div className="flex flex-col gap-2 border-b border-gray-50 dark:border-[#333333] pb-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 dark:text-gray-400">
                <Clock size={14} className="text-gray-400 dark:text-gray-500" />
                <span>
                  {(() => {
                    const ns = nextClass?.nextSession
                    const schedObj = Array.isArray(nextClass?.schedule)
                      ? nextClass.schedule[0]
                      : nextClass?.schedule
                    const sessionStartTime = ns
                      ? (ns.rawStartTime || ns.startTime || schedObj?.startTime || nextClass?.startTime)
                      : (schedObj?.startTime || nextClass?.startTime)
                    const sessionEndTime = ns
                      ? (ns.rawEndTime || ns.endTime || schedObj?.endTime || nextClass?.endTime)
                      : (schedObj?.endTime || nextClass?.endTime)

                    if (!sessionStartTime) return ui.tba || "TBA"
                    const startFormatted = formatScheduleTime(sessionStartTime)
                    const endFormatted = sessionEndTime
                      ? formatScheduleTime(sessionEndTime)
                      : ""
                    return endFormatted
                      ? `${startFormatted} - ${endFormatted}`
                      : startFormatted
                  })()}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 dark:text-gray-400">
                <Calendar size={14} className="text-gray-400 dark:text-gray-500" />
                <span>
                  {(() => {
                    const ns = nextClass?.nextSession
                    const rawIsoDate =
                      ns?.rawStartTime ||
                      ns?.date ||
                      (typeof ns?.startTime === "string" &&
                        (ns.startTime.includes("T") || ns.startTime.includes("-"))
                        ? ns.startTime
                        : null) ||
                      nextClass?.date ||
                      nextClass?.startDate
                    const sessionDate =
                      typeof rawIsoDate === "string"
                        ? rawIsoDate.split("T")[0]
                        : null

                    return formatDateMonth(sessionDate, ui.tba)
                  })()}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-1.5 min-w-0">
                {students.length > 0 ? (
                  <OverlapAvatar users={students} maxShow={3} size={24} />
                ) : (
                  <div className="flex items-center gap-1.5">
                    <Users
                      size={16}
                      className="text-gray-400"
                      aria-hidden="true"
                    />
                    <span className="text-[11px] font-bold text-gray-400 font-sans">
                      {studentCount ?? "—"}
                    </span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onJoin?.(e)
                }}
                className="h-8 px-4 bg-[#b20a1c] hover:bg-[#990011] dark:bg-[#B20514] dark:hover:bg-[#990011] text-white text-xs font-black rounded-full flex items-center justify-center gap-1.5 transition-all shadow-sm active:scale-95 whitespace-nowrap cursor-pointer"
              >
                <span>{joinRoomLabel}</span>
                <span>&rarr;</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-[#FCFCFC] dark:bg-[#222222] border border-border dark:border-[#3F3F3F] rounded-2xl p-6 flex flex-col items-center justify-center gap-3 text-center min-h-[140px]">
            <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-[#1A1A1A] flex items-center justify-center text-gray-500 dark:text-gray-400">
              <Calendar size={18} />
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-extrabold text-base text-gray-700 dark:text-gray-200">
                {noUpcomingLabel}
              </span>
              <p className="text-sm text-gray-600 dark:text-gray-400 font-medium max-w-[220px] leading-relaxed">
                {createClassToScheduleLabel}
              </p>
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onViewAll?.(e)
        }}
        className="w-full py-3.5 px-6 border-t border-border dark:border-[#3F3F3F] text-xs font-bold text-gray-500 dark:text-gray-400 hover:text-[#990011] dark:hover:text-[#FF6B6B] hover:bg-gray-50 dark:hover:bg-[#222222] transition-colors text-center cursor-pointer flex items-center justify-center"
      >
        {viewAllLabel}
      </button>
    </div>
  )
}

export default UpcomingSessionCard
