import React from "react"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { useLanguage } from "@/shared/context/LanguageContext"
import useDelayedEnrollmentLoading from "../../hooks/useDelayedEnrollmentLoading"

const PublicClassEnrollButton = ({
  isEnrolled,
  enrolledInCourse,
  isUpcoming,
  enrollmentIssue,
  isEnrolling,
  onEnroll,
  fullWidth,
}) => {
  const { t } = useLanguage()
  const c = t.courses || {}
  const pc = c.publicClass || {}
  let disabledLabel
  if (enrolledInCourse) {
    disabledLabel = pc.alreadyEnrolledInCourse || "Đã đăng ký khóa này"
  } else if (isUpcoming) {
    disabledLabel = pc.upcomingLabel || c.upcomingStatus || "Sắp diễn ra"
  } else if (enrollmentIssue === "full") {
    disabledLabel = pc.classFull || "Đã đủ học viên"
  } else if (enrollmentIssue === "closed" || enrollmentIssue === "started") {
    disabledLabel = pc.enrollmentClosed || c.studentCourseDetail?.enrollmentClosed || "Đã đóng đăng ký"
  }

  const label = isEnrolled
    ? pc.enterClass || c.enterClass || "Vào lớp học"
    : disabledLabel || pc.enrollNow || c.enrollNow || "Đăng ký tham gia"
  const isPending = !isEnrolled && !disabledLabel && Boolean(isEnrolling)
  const showLoading = useDelayedEnrollmentLoading(isPending)

  return (
    <PillButton
      onClick={onEnroll}
      disabled={!isEnrolled && (Boolean(disabledLabel) || isPending)}
      loading={showLoading}
      loadingText={(pc.processing || "Đang xử lý").replace(/(?:\.{3}|…)\s*$/, "")}
      fullWidth={fullWidth}
      className="max-w-full"
      innerClassName="font-semibold whitespace-normal"
    >
      {label}
    </PillButton>
  )
}

export default PublicClassEnrollButton
