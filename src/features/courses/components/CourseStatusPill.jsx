import React from "react"
import { getStatusToneClasses, resolveStatusTone } from "../utils/courseUtils"
import { useLanguage } from "@/shared/context/LanguageContext"
import Badge from "@/shared/components/ui/indicators/Badge"

const solidBadgeVariants = {
  success: "emerald-solid",
  info: "blue-solid",
  warning: "amber-solid",
  danger: "rose-solid",
  neutral: "gray-solid",
}

const getCourseStatusLabel = (status, labels = {}) => {
  if (!status) return labels.default || ""
  return labels[status] || labels.default || ""
}

/**
 * Status pill. The palette is resolved from the single status -> tone map in
 * courseUtils so every screen renders the same status the same way.
 */
const CourseStatusPill = ({ status, label, labels, variant, className = "" }) => {
  const { t } = useLanguage()
  const c = t.courses || {}
  const upperStatus = String(status || "").toUpperCase()
  const localizedLabels = {
    LIVE: c.liveStatus || "Live",
    TEACHING: c.teachingStatus || "Teaching",
    OPEN: c.openEnrollmentStatus || "Open Enrollment",
    OPEN_ENROLLMENT: c.openEnrollmentStatus || "Open Enrollment",
    OPEN_FOR_ENROLLMENT: c.openEnrollmentStatus || "Open Enrollment",
    UPCOMING: c.upcomingStatus || "Upcoming",
    SCHEDULED: c.scheduledStatus || c.upcomingStatus || "Scheduled",
    NOT_STARTED: c.notStartedStatus || "Not Started",
    ARCHIVED: c.archivedStatus || c.archive || "Archived",
    FINISHED: c.finishedStatus || "Đã kết thúc",
    COMPLETED: c.completedStatus || c.student?.completed || "Đã kết thúc",
    CLOSED:
      c.enrollmentClosed ||
      c.studentCourseDetail?.enrollmentClosed ||
      "Đã đóng đăng ký",
    default: c.statusUnknown || "Status",
    ...labels,
  }

  const statusLabel = label || getCourseStatusLabel(upperStatus, localizedLabels)
  if (variant === "solid") {
    return (
      <Badge variant={solidBadgeVariants[resolveStatusTone(upperStatus)]} className={className}>
        {upperStatus === "LIVE" && (
          <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
        )}
        {statusLabel}
      </Badge>
    )
  }

  const { bgClass, textClass } = getStatusToneClasses(upperStatus)
  return (
    <span className={`h-6 inline-flex items-center justify-center whitespace-nowrap shrink-0 w-fit text-xs font-semibold px-2.5 rounded-full leading-none ${bgClass} ${textClass} ${className}`}>
      {statusLabel}
    </span>
  )
}

export default CourseStatusPill
