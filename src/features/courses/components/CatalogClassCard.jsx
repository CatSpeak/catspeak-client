import React, { useEffect, useState } from "react"
import { BookOpen, Clock, Link2, Medal, Users } from "lucide-react"
import {
  defaultCourseThumbnail,
  getCourseGradientAndIcon,
  getSafeMediaUrl,
  formatCurrencyVND,
  formatEnrolledCount,
  getClassEnrollmentIssue,
  getEnrolledClassCount,
  isClosingSoon,
  resolveEnrollmentState,
} from "../utils/courseUtils"
import CourseStatusPill from "./CourseStatusPill"
import ScheduleSeparator from "./ScheduleSeparator"
import { getLocalizedLanguageName } from "../data/courseFormOptions"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"

import Avatar from "@/shared/components/ui/Avatar"
import Badge from "@/shared/components/ui/indicators/Badge"
import IconButton from "@/shared/components/ui/buttons/IconButton"

import CourseThumbnailImage from "./CourseThumbnailImage"
import CourseThumbnailPreview from "./CourseThumbnailPreview"

const CatalogClassCard = ({
  cls,
  showClassBadge = false,
  isLocked,
  onClick,
  onShare,
}) => {
  const { t, language } = useLanguage()
  const { formatDateMonth, formatScheduleTime, formatScheduleDays } =
    useTimezone()
  const c = t.courses || {}
  const sc = c.student || {}
  const ui = c.workspaceUi || {}

  // Teacher Info
  const teacher = cls.teacher || {}
  const teacherName =
    teacher.name ||
    teacher.fullName ||
    c.defaultInstructor ||
    "Giảng viên CatSpeak"
  // Pricing
  const tuitionValue = cls.price ?? cls.tuitionFee ?? cls.priceMin
  const priceText =
    tuitionValue != null && Number.isFinite(Number(tuitionValue))
      ? Number(tuitionValue) === 0
        ? sc.priceFree || "Miễn phí"
        : formatCurrencyVND(tuitionValue)
      : ui.tba || "TBA"

  // Counts & Slot Info
  const remainingSlots = cls.remainingSlots
  const isCourseItem =
    String(cls.type || "")
      .trim()
      .toLowerCase() === "course"
  const hasOpenClasses = !isCourseItem || Number(cls.openClassCount) > 0
  const studentCount = hasOpenClasses ? getEnrolledClassCount(cls) : null
  const capacity = Number(cls.capacity ?? cls.slots ?? cls.maxStudents)
  const capacityText =
    Number.isInteger(capacity) && capacity > 0
      ? (c.maxSeats || "Tối đa {{count}} chỗ").replace("{{count}}", capacity)
      : null
  const minEnrollmentEnd = cls.minEnrollmentEnd || cls.enrollmentEnd
  const scheduleDays = Array.isArray(cls.schedule)
    ? cls.schedule.map((s) => s.dayOfWeek).filter(Boolean)
    : cls.schedule?.days
  const firstSchedule =
    Array.isArray(cls.schedule) && cls.schedule.length > 0
      ? cls.schedule[0]
      : cls.schedule

  const scheduleDaysText = formatScheduleDays(
    scheduleDays,
    "",
    ", ",
    firstSchedule?.startTime,
    "long",
  )
  const scheduleTimeText =
    firstSchedule?.startTime && firstSchedule?.endTime
      ? `${formatScheduleTime(firstSchedule.startTime, cls.startDate)}–${formatScheduleTime(firstSchedule.endTime, cls.startDate)}`
      : ""

  const scheduleText =
    (scheduleDaysText && scheduleTimeText ? (
      <>
        {scheduleDaysText}
        <ScheduleSeparator />
        {scheduleTimeText}
      </>
    ) : (
      scheduleDaysText || scheduleTimeText
    )) ||
    (cls.startDate && cls.endDate
      ? `${formatDateMonth(cls.startDate, ui.tba, firstSchedule?.startTime)} - ${formatDateMonth(cls.endDate, ui.tba, firstSchedule?.startTime)}`
      : null)

  const languageLabel =
    getLocalizedLanguageName(cls.language, t) || cls.language || ""

  const levelsText = Array.isArray(cls.levels)
    ? cls.levels.filter(Boolean).join(", ")
    : cls.level || cls.levels || ""

  const sessionsText = cls.totalSessions
    ? `${cls.totalSessions} ${c.sessionsUnit || "buổi học"}`
    : null

  const closingSoon = isClosingSoon(minEnrollmentEnd)

  const normalizedStatus = String(cls.status || "")
    .trim()
    .toUpperCase()
  const enrollmentState = resolveEnrollmentState({
    remainingSlots,
    isCourseItem,
    hasOpenClasses,
    classStatus: normalizedStatus,
  })
  const hasOpenEnrollmentStatus = [
    "OPEN",
    "OPEN_ENROLLMENT",
    "OPEN_FOR_ENROLLMENT",
  ].includes(normalizedStatus)
  const enrollmentIssue = getClassEnrollmentIssue({
    classData: {
      ...cls,
      id: cls.id ?? cls._id,
      status: normalizedStatus,
      hasClassStarted:
        cls.hasClassStarted ||
        normalizedStatus === "LIVE" ||
        normalizedStatus === "TEACHING",
    },
  })
  const slotsTemplate =
    Number(remainingSlots) === 1 && language === "en"
      ? sc.slotRemaining || c.slotRemaining || "{{count}} slot remaining"
      : c.slotsRemaining || sc.slotsRemaining

  const canShowSeats =
    !enrollmentIssue &&
    (enrollmentState === "open" || enrollmentState === "low")
  const slotsText =
    canShowSeats &&
    Number.isFinite(Number(remainingSlots)) &&
    Number(remainingSlots) > 0
      ? slotsTemplate?.replace("{{count}}", remainingSlots) ||
        `Còn ${remainingSlots} chỗ`
      : null
  const seatText =
    formatEnrolledCount(studentCount, {
      courses: c,
      capacity: capacityText ? capacity : undefined,
    }) ||
    slotsText ||
    capacityText
  let enrollmentText = null
  if (
    enrollmentState === "closed" ||
    enrollmentIssue === "closed" ||
    enrollmentIssue === "started"
  ) {
    enrollmentText =
      c.enrollmentClosed ||
      c.studentCourseDetail?.enrollmentClosed ||
      sc.enrollmentClosed ||
      "Đã đóng đăng ký"
  } else if (enrollmentIssue === "upcoming") {
    enrollmentText = c.studentCourseDetail?.upcomingStatus || "Chưa mở đăng ký"
  } else if (enrollmentState === "full" || enrollmentIssue === "full") {
    enrollmentText = c.studentCourseDetail?.classFull || "Hết chỗ"
  } else if (!enrollmentIssue && closingSoon) {
    enrollmentText = c.closingSoon || sc.closingSoon || "Sắp đóng tuyển sinh"
  } else if (!enrollmentIssue && (hasOpenEnrollmentStatus || slotsText)) {
    enrollmentText = c.openEnrollmentStatus || "Đang tuyển sinh"
  }
  const enrollmentStatus = enrollmentText && (
    <span className="text-right text-xs font-medium text-secondary">
      {enrollmentText}
    </span>
  )
  const detailsNotUpdated = c.detailsNotUpdated || "Chưa cập nhật"
  const metrics = [
    { icon: Clock, text: scheduleText || c.scheduleNotSet || "Chưa có lịch" },
    { icon: Medal, text: levelsText || detailsNotUpdated },
    { icon: BookOpen, text: sessionsText || detailsNotUpdated },
    { icon: Users, text: seatText || detailsNotUpdated },
  ]

  const title = cls.name || cls.title
  const instructorLabel = c.instructorLabel || sc.instructor || "Giảng viên"
  const typeLabel = showClassBadge ? c.classBadge || "Lớp học" : null
  const tuitionLabel = c.tuition || "Học phí"
  const shareLabel = sc.copyLink || "Copy link"
  const statusBadge =
    normalizedStatus &&
    !hasOpenEnrollmentStatus &&
    normalizedStatus !== "CLOSED" ? (
      <CourseStatusPill status={normalizedStatus} variant="solid" />
    ) : null

  const { gradient, icon: Icon } = getCourseGradientAndIcon(0)
  const thumbnailUrl = getSafeMediaUrl(cls.thumbnailUrl || cls.thumbnail)
  const teacherAvatar = getSafeMediaUrl(
    teacher.avatarImageUrl || teacher.avatar || teacher.avatarUrl,
  )
  const [thumbSrc, setThumbSrc] = useState(
    thumbnailUrl || defaultCourseThumbnail,
  )
  const [thumbError, setThumbError] = useState(false)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setThumbSrc(thumbnailUrl || defaultCourseThumbnail)
    setThumbError(false)
  }, [thumbnailUrl])

  const handleCopyLink = (event) => {
    event.stopPropagation()
    onShare(cls)
  }

  const handleCardClick = (event) => {
    if (
      isLocked ||
      event.defaultPrevented ||
      event.target.closest?.("button, a")
    )
      return
    onClick?.(event)
  }
  const stateClasses = isLocked ? "opacity-60 !cursor-not-allowed" : ""

  const handleCardKeyDown = (event) => {
    if (isLocked || event.target !== event.currentTarget) return
    if (
      event.key === "Enter" ||
      event.key === " " ||
      event.key === "Spacebar"
    ) {
      event.preventDefault()
      onClick?.()
    }
  }

  return (
    <div
      onClick={handleCardClick}
      role="button"
      tabIndex={isLocked ? undefined : 0}
      aria-disabled={isLocked || undefined}
      onKeyDown={handleCardKeyDown}
      className={`relative h-full bg-white dark:bg-[#1A1A1A] rounded-xl border border-border dark:border-darkBorder shadow-sm [&:hover:not(:has([data-card-action]:hover))]:bg-[#F2F2F2] dark:[&:hover:not(:has([data-card-action]:hover))]:bg-[#272727] [&:active:not(:has([data-card-action]:active))]:bg-[#E6E6E6] dark:[&:active:not(:has([data-card-action]:active))]:bg-[#3D3D3D] cursor-pointer flex flex-col justify-between group overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b20a1c] focus-visible:ring-offset-2 dark:focus-visible:ring-[#FF6B6B] dark:focus-visible:ring-offset-[#1A1A1A] ${stateClasses}`}
    >
      {/* Instructor and card actions */}
      <div className="pl-4 py-3 pr-1 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar
            size={40}
            src={teacherAvatar}
            alt={teacherName}
            name={teacherName}
          />
          <div className="flex min-w-0 flex-col">
            <span
              className="truncate text-base font-bold text-slate-800 dark:text-white"
              title={teacherName}
            >
              {teacherName}
            </span>
            <span className="text-sm text-secondary">{instructorLabel}</span>
          </div>
        </div>

        {(typeLabel || onShare) && (
          <div className="flex shrink-0 items-center gap-1">
            {typeLabel && (
              <span className="bg-[#FFF0F2] dark:bg-rose-950/40 text-[#b20a1c] dark:text-[#FF6B6B] text-[11px] font-extrabold px-2.5 py-1 rounded-xl border border-rose-200/60 dark:border-rose-900/50">
                {typeLabel}
              </span>
            )}
            {onShare && (
              <IconButton
                variant="ghost"
                data-copy-link=""
                data-card-action=""
                onClick={handleCopyLink}
                className="focus-visible:ring-2 focus-visible:ring-cath-red-700 dark:focus-visible:ring-[#FF6B6B]"
                title={shareLabel}
                aria-label={shareLabel}
              >
                <Link2 aria-hidden="true" />
              </IconButton>
            )}
          </div>
        )}
      </div>

      <div
        className={`relative aspect-video w-full shrink-0 border-b border-border bg-slate-100 dark:border-darkBorder dark:bg-[#2A2A2A]`}
      >
        <div className="absolute inset-0 overflow-hidden">
          {!thumbError ? (
            <CourseThumbnailImage
              src={thumbSrc}
              alt={title || ""}
              contain={thumbSrc !== defaultCourseThumbnail}
              onError={() => {
                if (thumbSrc !== defaultCourseThumbnail) {
                  setThumbSrc(defaultCourseThumbnail)
                } else {
                  setThumbError(true)
                }
              }}
            />
          ) : (
            <div
              className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${gradient}`}
            >
              <Icon size={32} className="stroke-[1.5] text-white" />
            </div>
          )}
          {!isLocked && !thumbError && thumbSrc === thumbnailUrl && (
            <CourseThumbnailPreview
              src={thumbnailUrl}
              name={title}
              className="inset-0"
            />
          )}
        </div>

        {statusBadge && (
          <div className="pointer-events-none absolute left-2 top-2 z-10">
            {statusBadge}
          </div>
        )}
        {languageLabel && (
          <div className="pointer-events-none absolute bottom-0 left-5 z-10 flex translate-y-1/2">
            <Badge>{languageLabel}</Badge>
          </div>
        )}
      </div>

      {/* Content Details */}
      <div className="flex flex-col flex-1">
        <div className="flex flex-col">
          {/* Hàng 2: Tên khóa học (multiline wrap) */}
          <div className="p-4">
            <h3
              className="line-clamp-2 break-words text-base font-bold leading-6 text-slate-950 dark:text-white sm:min-h-12"
              title={title}
            >
              {title}
            </h3>
          </div>

          {/* Hàng 3: 4 dòng thông tin theo thứ tự */}
          <div className="flex flex-col px-4">
            {metrics.map(({ icon: Icon, text }) => (
              <div
                key={Icon.displayName}
                className="flex min-w-0 items-start gap-2 text-sm text-secondary"
              >
                <Icon size={18} className="shrink-0" />
                <span className="[overflow-wrap:anywhere]">{text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Footer: Học phí (Left) + Còn {remainingSlots} chỗ / Sắp đóng tuyển sinh (Right) */}
        <div className="mt-auto flex items-end justify-between gap-2 p-4">
          <div className="flex min-w-0 flex-col">
            <span className="text-xs text-secondary">{tuitionLabel}</span>
            <span className="text-[color:var(--cath-text-primary)] font-bold text-base line-clamp-2 break-words">
              {priceText}
            </span>
          </div>

          {enrollmentStatus}
        </div>
      </div>
    </div>
  )
}

export default CatalogClassCard
