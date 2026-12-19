import React from "react"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  formatCurrencyVND,
  getClassEnrollmentIssue,
  getClassEnrollmentIssueMessage,
} from "../../utils/courseUtils"
import PublicClassEnrollButton from "./PublicClassEnrollButton"
import Label from "@/shared/components/ui/Label"

const PublicClassEnrollmentRow = ({
  classData,
  isEnrolled,
  enrolledInCourse,
  isEnrolling,
  isUpcoming,
  onEnroll,
}) => {
  const { t } = useLanguage()
  const c = t.courses || {}
  const tuition = classData?.tuitionFee ?? classData?.price
  const tuitionLabel = tuition == null
    ? c.workspaceUi?.tba || "TBA"
    : Number(tuition) === 0
      ? c.student?.priceFree || "Miễn phí"
      : formatCurrencyVND(tuition)

  const enrollmentIssue = isEnrolled ? null : getClassEnrollmentIssue({ classData })
  const startedNotice = enrollmentIssue === "started"
    ? getClassEnrollmentIssueMessage("started", c.studentCourseDetail || {})
    : ""

  return (
    <div className="flex flex-col gap-4">
      <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {!isEnrolled && (
          <div className="flex min-w-0 items-center justify-between gap-x-4 sm:flex-col sm:items-start">
            <Label as="span">{c.tuition || "Học phí"}</Label>
            <span className="text-base font-semibold">{tuitionLabel}</span>
          </div>
        )}
        {onEnroll && (
          <div className="sm:ml-auto sm:shrink-0">
            <PublicClassEnrollButton
              isEnrolled={isEnrolled}
              enrolledInCourse={enrolledInCourse}
              isEnrolling={isEnrolling}
              isUpcoming={isUpcoming}
              enrollmentIssue={enrollmentIssue}
              onEnroll={onEnroll}
              fullWidth
            />
          </div>
        )}
      </div>
      {startedNotice && (
        <p role="status" className="text-sm text-amber-800 dark:text-amber-300">
          {startedNotice}
        </p>
      )}
    </div>
  )
}

export default PublicClassEnrollmentRow
