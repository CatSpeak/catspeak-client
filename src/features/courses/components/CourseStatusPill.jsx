import React from "react"
import { CLASS_STATUS_CONFIG } from "../utils/courseUtils"
import { useLanguage } from "@/shared/context/LanguageContext"

const getCourseStatusLabel = (status, labels = {}) => {
  if (!status) return labels.default || ""
  return labels[status] || labels.default || ""
}

const CourseStatusPill = ({ status, label, labels, className = "" }) => {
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
    COMPLETED: c.completedStatus || c.student?.completed || "Completed",
    default: c.statusUnknown || "Status",
    ...labels,
  }

  const statusConfigMap = {
    TEACHING: { bgClass: "bg-[#DCFCE7] dark:bg-emerald-950/85", textClass: "text-emerald-800 dark:text-emerald-400" },
    OPEN: { bgClass: "bg-[#DBEAFE] dark:bg-blue-950/85", textClass: "text-blue-700 dark:text-blue-400" },
    OPEN_ENROLLMENT: { bgClass: "bg-[#DBEAFE] dark:bg-blue-950/85", textClass: "text-blue-700 dark:text-blue-400" },
    OPEN_FOR_ENROLLMENT: { bgClass: "bg-[#DBEAFE] dark:bg-blue-950/85", textClass: "text-blue-700 dark:text-blue-400" },
    LIVE: { bgClass: "bg-[#FEE2E2] dark:bg-red-950/85", textClass: "text-red-700 dark:text-red-400" },
    ARCHIVED: { bgClass: "bg-[#F3F4F6] dark:bg-[#2A2A2A]", textClass: "text-gray-700 dark:text-gray-400" },
    FINISHED: { bgClass: "bg-[#F3F4F6] dark:bg-[#2A2A2A]", textClass: "text-gray-700 dark:text-gray-400" },
    NOT_STARTED: { bgClass: "bg-[#FEF3C7] dark:bg-amber-950/85", textClass: "text-amber-800 dark:text-amber-400" },
    UPCOMING: { bgClass: "bg-[#EEF2FF] dark:bg-indigo-950/85", textClass: "text-indigo-700 dark:text-indigo-400" },
    SCHEDULED: { bgClass: "bg-[#EEF2FF] dark:bg-indigo-950/85", textClass: "text-indigo-700 dark:text-indigo-400" },
  }

  const config = statusConfigMap[upperStatus] || CLASS_STATUS_CONFIG[upperStatus] || {
    bgClass: "bg-[#F3F4F6] dark:bg-[#2A2A2A]",
    textClass: "text-gray-700 dark:text-gray-400",
  }

  return (
    <span className={`h-6 inline-flex items-center justify-center whitespace-nowrap shrink-0 w-fit text-xs font-semibold px-2.5 rounded-full leading-none ${config.bgClass} ${config.textClass} ${className}`}>
      {label || getCourseStatusLabel(upperStatus, localizedLabels)}
    </span>
  )
}

export default CourseStatusPill
