import React, { useMemo } from "react"
import { useNavigate } from "react-router-dom"
import { Clock, Calendar, Users } from "lucide-react"
import CountdownTicker from "../CountdownTicker"
import CourseStatusPill from "../CourseStatusPill"
import CourseLanguagePill from "../CourseLanguagePill"
import OverlapAvatar from "@/shared/components/ui/OverlapAvatar"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { getEnrolledClassCount, getSafeMediaUrl, resolveSessionPillStatus } from "../../utils/courseUtils"
import { getClassLanguageCode } from "@/shared/utils/navigation"
import {
  isDesktopWorkspaceWindow,
  openDesktopClassroom,
} from "@/features/video-call/utils/desktopBridge"

const UpcomingSessionSection = ({
  classData = {},
  onJoinRoom: propOnJoinRoom,
  onManageSession,
  cd: propCd,
  upcomingSessionLabel: propUpcomingSessionLabel,
  className = "",
}) => {
  const { t } = useLanguage()
  const { formatDateMonth, formatScheduleTime } = useTimezone()
  const navigate = useNavigate()

  const c = t.courses || {}
  const cd = propCd || c.classDetail || {}
  const ui = c.workspaceUi || {}
  const upcomingSessionLabel =
    propUpcomingSessionLabel ||
    c.courseDetail?.upcomingSession ||
    "Upcoming Session"

  const rawNs = classData?.nextSession
  const nsIsoStart = rawNs?.rawStartTime || rawNs?.startTime || ""
  const nsIsoEnd = rawNs?.rawEndTime || rawNs?.endTime || ""
  const schedObj = Array.isArray(classData?.schedule)
    ? classData.schedule[0]
    : classData?.schedule || {}

  const hasNextSession = Boolean(
    rawNs && (rawNs.date || rawNs.startTime || rawNs.rawStartTime),
  )
  const nextSession = hasNextSession ? rawNs : null

  const sessionStartTime = hasNextSession
    ? (nsIsoStart || schedObj?.startTime)
    : (schedObj?.startTime || nsIsoStart)
  const sessionEndTime = hasNextSession
    ? (nsIsoEnd || schedObj?.endTime)
    : (schedObj?.endTime || nsIsoEnd)
  const sessionDate =
    rawNs?.date ||
    (typeof nsIsoStart === "string" && nsIsoStart.includes("T")
      ? nsIsoStart.split("T")[0]
      : classData?.startDate)
  const rawStartForStatus =
    nextSession?.rawStartTime ||
    (typeof nsIsoStart === "string" && nsIsoStart.includes("T")
      ? nsIsoStart
      : null) ||
    (sessionDate && sessionStartTime
      ? `${sessionDate}T${sessionStartTime}`
      : sessionDate || null)
  const rawEndForStatus =
    nextSession?.rawEndTime ||
    (typeof nsIsoEnd === "string" && nsIsoEnd.includes("T")
      ? nsIsoEnd
      : null) ||
    (sessionDate && sessionEndTime
      ? `${sessionDate}T${sessionEndTime}`
      : null)
  const sessionPillStatus = nextSession
    ? resolveSessionPillStatus({
        classStatus: classData?.status,
        startTime: rawStartForStatus,
        endTime: rawEndForStatus,
      })
    : ""

  const studentCount = getEnrolledClassCount(classData)

  const students = useMemo(() => {
    const list = Array.isArray(classData?.students)
      ? classData.students
      : Array.isArray(classData?.members)
        ? classData.members
        : Array.isArray(classData?.enrollments)
          ? classData.enrollments
          : []
    return list.map((s) => ({
      id: s?.id ?? s?.accountId ?? s?.userId,
      name: (
        s?.name ??
        s?.fullName ??
        s?.studentName ??
        s?.username ??
        s?.displayName ??
        s?.email ??
        ""
      ).toString().trim(),
      avatarUrl:
        getSafeMediaUrl(s.avatarUrl ?? s.avatar ?? s.avatarImageUrl) ||
        (s.avatarUrl ?? s.avatar ?? s.avatarImageUrl),
    }))
  }, [classData])

  const canPopOut = isDesktopWorkspaceWindow()

  const handleJoinRoom = () => {
    if (propOnJoinRoom) {
      propOnJoinRoom()
      return
    }
    const langCode = getClassLanguageCode(classData?.language) || "en"
    void openDesktopClassroom({
      roomId: `class-${classData?.id}`,
      langCode,
      navigate,
    })
  }

  return (
    <div
      className={`bg-white dark:bg-[#1A1A1A] rounded-3xl border border-border dark:border-[#3F3F3F] p-6 shadow-sm flex flex-col gap-5 ${className}`}
    >
      <h3 className="text-lg font-bold text-gray-950 dark:text-white tracking-tight">
        {upcomingSessionLabel}
      </h3>

      {nextSession ? (
        <>
          <CountdownTicker
            targetDate={
              nextSession?.rawStartTime ||
              (nextSession?.date && nextSession?.startTime
                ? `${nextSession.date}T${nextSession.startTime}`
                : null)
            }
          />

          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {classData?.language && (
                <CourseLanguagePill language={classData.language} />
              )}
              {classData?.levels?.[0] && (
                <span className="h-6 inline-flex items-center justify-center whitespace-nowrap shrink-0 bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300 font-bold text-xs px-2.5 rounded-full leading-none">
                  {classData.levels[0]}
                </span>
              )}
              {(classData?.status || sessionPillStatus) && (
                <CourseStatusPill
                  status={sessionPillStatus || classData.status}
                  className="ml-auto"
                />
              )}
            </div>

            <h4 className="font-bold text-base text-gray-950 dark:text-white leading-snug line-clamp-2">
              {classData?.title || ui.untitledClass || "Untitled class"}
            </h4>

            {onManageSession ? (
              <button
                type="button"
                onClick={onManageSession}
                className="self-start text-xs font-bold text-[#990011] dark:text-[#FF6B6B] hover:underline"
              >
                {t.courses?.classSession?.manageSession || "Quản lý buổi học"}
              </button>
            ) : null}

            <div className="flex flex-col gap-2 border-b border-gray-55 dark:border-[#333333] pb-4 text-xs font-semibold text-gray-500 dark:text-gray-400">
              <div className="flex items-center gap-2">
                <Clock size={14} className="text-gray-400 dark:text-gray-500" />
                <span>
                  {sessionStartTime
                    ? sessionEndTime
                      ? `${formatScheduleTime(sessionStartTime)}–${formatScheduleTime(sessionEndTime)}`
                      : formatScheduleTime(sessionStartTime)
                    : ui.tba || "TBA"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar size={14} className="text-gray-400 dark:text-gray-500" />
                <span>{formatDateMonth(sessionDate, ui.tba)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-1.5 min-w-0">
                {students.length > 0 ? (
                  <OverlapAvatar users={students} maxShow={3} size={24} />
                ) : (
                  <div className="flex items-center gap-1.5">
                    <Users size={16} className="text-gray-400 dark:text-gray-500" />
                    <span className="text-[11px] font-bold text-gray-400 dark:text-gray-400 font-sans">
                      {studentCount ?? "—"}
                    </span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleJoinRoom}
                title={canPopOut ? cd.popOutClassroomTooltip : undefined}
                className="h-8 px-4 bg-[#b20a1c] hover:bg-[#990011] text-white text-xs font-bold rounded-full flex items-center justify-center gap-1.5 transition-all shadow-sm active:scale-95 whitespace-nowrap cursor-pointer"
              >
                <span>{cd.joinRoom || "Join room"}</span>
                <span>→</span>
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="rounded-2xl bg-gray-50 dark:bg-[#242424] p-5 flex flex-col items-center gap-3 text-center">
          <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">
            {cd.noUpcomingSession || "No upcoming sessions"}
          </p>
          <button
            type="button"
            onClick={handleJoinRoom}
            title={canPopOut ? cd.popOutClassroomTooltip : undefined}
            className="h-8 px-4 bg-[#b20a1c] hover:bg-[#990011] text-white text-xs font-bold rounded-full flex items-center justify-center gap-1.5 transition-all shadow-sm active:scale-95 whitespace-nowrap cursor-pointer"
          >
            <span>{cd.joinRoom || "Join room"}</span>
            <span>→</span>
          </button>
        </div>
      )}
    </div>
  )
}

export default UpcomingSessionSection
