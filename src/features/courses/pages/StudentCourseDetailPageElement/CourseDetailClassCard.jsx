import React, { useState } from "react"
import {
  AnimatePresence,
  motion as Motion,
  useReducedMotion,
} from "framer-motion"
import {
  Users,
  GraduationCap,
  Calendar,
  Clock,
  ChevronDown,
  Star,
  Share2,
  Check,
  Video,
} from "lucide-react"
import RenderHTML from "@/shared/components/ui/RenderHTML"
import Label from "@/shared/components/ui/Label"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { copyShareLink } from "@/shared/utils/shareUtils"
import { accordionVariants } from "@/shared/constants/motion"
import ScheduleSeparator from "../../components/ScheduleSeparator"
import useDelayedEnrollmentLoading from "../../hooks/useDelayedEnrollmentLoading"
import { exploreBackState } from "../../utils/exploreBackNavigation"
import {
  formatEnrolledCount,
  getClassEnrollmentIssue,
  getClassEnrollmentIssueMessage,
  getEnrolledClassCount,
} from "../../utils/courseUtils"

const regionInteraction =
  "has-[>button:hover]:bg-[#F2F2F2] dark:has-[>button:hover]:bg-[#272727] has-[>button:active]:bg-[#E6E6E6] dark:has-[>button:active]:bg-[#3D3D3D]"
const regionButton =
  "absolute inset-0 w-full cursor-pointer rounded-[inherit] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cath-red-700 dark:focus-visible:ring-[#FF6B6B]"

const CourseDetailClassCard = ({
  cls = {},
  isExpanded = false,
  toggleClassExpand,
  onToggleExpand,
  getClassButton,
  classButton: propClassButton,
  enrollingClassId,
  handleClassRegister,
  formatDate = (d) => d,
  formatScheduleTime = (t) => t,
  formatScheduleDays = (d) => d,
  formatCurrencyVND = (v) => v,
  navigate,
  rawCourse = {},
  c = {},
  sc = {},
  scd = {},
  ui = {},
  onShare,
}) => {
  const [linkCopied, setLinkCopied] = useState(false)
  const shouldReduceMotion = useReducedMotion()
  const isEnrollmentPending = enrollingClassId != null && enrollingClassId === cls.id
  const showEnrollmentLoading = useDelayedEnrollmentLoading(isEnrollmentPending)
  const isWorkspace =
    typeof window !== "undefined" &&
    window.location.pathname.startsWith("/workspace")

  const isClassEnrolled = Boolean(cls.isEnrolled)
  const classButton =
    propClassButton ||
    (getClassButton
      ? getClassButton(cls)
      : { disabled: false, key: "open", label: "" })
  const startDateText = cls.startDate ? formatDate(cls.startDate) : ""
  const description =
    typeof cls.description === "string" ? cls.description.trim() : ""

  const enrolledSeats = getEnrolledClassCount(cls)
  const totalSlots = Number(cls.capacity ?? cls.slots ?? cls.maxStudents)
  const hasCapacity = Number.isInteger(totalSlots) && totalSlots > 0
  const remainingSlots = Number(cls.remainingSlots)
  const enrollmentIssue = isClassEnrolled
    ? null
    : getClassEnrollmentIssue({ classData: cls })
  const isStartedBlocked = enrollmentIssue === "started"
  const startedNotice = isStartedBlocked
    ? getClassEnrollmentIssueMessage("started", scd)
    : ""

  const tuitionLabel =
    cls.tuitionFee == null
      ? ui.tba || "TBA"
      : Number(cls.tuitionFee) === 0
        ? scd.priceFree || sc.priceFree || "Miễn phí"
        : formatCurrencyVND(cls.tuitionFee)

  const levelsText =
    Array.isArray(cls.levels) && cls.levels.length > 0
      ? cls.levels.join(", ")
      : cls.level ||
        rawCourse?.level ||
        `${scd.levelLabel || c.student?.levelLabel || "Trình độ"} · ${ui.tba || "Chưa xác định"}`

  const enrollmentPeriodText =
    cls.enrollmentStart && cls.enrollmentEnd
      ? `${formatDate(cls.enrollmentStart)} - ${formatDate(cls.enrollmentEnd)}`
      : cls.enrollmentStart
        ? `${formatDate(cls.enrollmentStart)}`
        : cls.enrollmentEnd
          ? `${formatDate(cls.enrollmentEnd)}`
          : ui.tba || "TBA"

  const slotsTemplate =
    (remainingSlots === 1 && (c.slotRemaining || sc.slotRemaining)) ||
    c.slotsRemaining ||
    sc.slotsRemaining ||
    "Còn {{count}} chỗ"
  const seatsText =
    formatEnrolledCount(enrolledSeats, {
      courses: c,
      capacity: hasCapacity ? totalSlots : undefined,
    }) ||
    (!enrollmentIssue && Number.isFinite(remainingSlots) && remainingSlots > 0
      ? slotsTemplate.replace("{{count}}", String(remainingSlots))
      : null) ||
    (hasCapacity
      ? (c.maxSeats || "Tối đa {{count}} chỗ").replace(
          "{{count}}",
          String(totalSlots),
        )
      : scd.seatsUnknown || "Chưa rõ số chỗ")

  const scheduleByTime = new Map()
  for (const { dayOfWeek, startTime, endTime } of cls.rawSchedule || []) {
    if (!startTime || !endTime) continue
    const day = dayOfWeek
      ? formatScheduleDays([dayOfWeek], "", ", ", startTime)
      : ""
    const time = `${formatScheduleTime(startTime)}–${formatScheduleTime(endTime)}`
    if (!scheduleByTime.has(time)) scheduleByTime.set(time, new Set())
    if (day) scheduleByTime.get(time).add(day)
  }
  const scheduleGroups = [...scheduleByTime]
  const rawReviewCount = cls.reviewCount ?? cls.totalReviews
  const reviewCount =
    rawReviewCount == null || rawReviewCount === ""
      ? NaN
      : Number(rawReviewCount)
  const rating =
    cls.rating == null || cls.rating === "" ? NaN : Number(cls.rating)
  const reviewText =
    !Number.isInteger(reviewCount) || reviewCount < 0
      ? scd.reviewsUnavailable || "Chưa có thông tin đánh giá"
      : reviewCount === 0
        ? scd.noClassReviews || "Chưa có đánh giá"
        : `${reviewCount >= 5 && Number.isFinite(rating) ? `${rating.toFixed(1)} · ` : ""}${reviewCount} ${scd.reviewsUnit || "đánh giá"}`
  const shareLabel =
    c.classDetail?.shareClass || c.student?.shareClass || "Share"

  const handleShareClick = async (event) => {
    event.stopPropagation()
    try {
      if (onShare) {
        await onShare(cls)
      } else {
        const shareUrl = `${window.location.origin}/explore-courses/class/${cls.id || cls._id}`
        await copyShareLink({
          url: shareUrl,
          successMessage: c.classDetail?.linkCopied || "Link copied!",
          errorMessage: c.classDetail?.linkCopyFailed || "Failed to copy link",
        })
      }
      setLinkCopied(true)
      setTimeout(() => setLinkCopied(false), 2000)
    } catch (e) {
      console.error("Share failed", e)
    }
  }

  const handleExpandToggle = () => {
    if (onToggleExpand) {
      onToggleExpand(cls.id)
    } else if (toggleClassExpand) {
      toggleClassExpand(cls.id)
    }
  }

  return (
    <div className="rounded-xl border border-border bg-white shadow-sm dark:border-darkBorder dark:bg-[#1A1A1A]">
      {/* ─── Accordion Item Header ─── */}
      <div className="flex flex-col">
        <div
          className={`relative flex min-w-0 flex-col gap-4 rounded-t-xl p-4 ${regionInteraction}`}
        >
          <button
            type="button"
            aria-label={cls.title || cls.name}
            onClick={() => {
              const classId = encodeURIComponent(String(cls.id))
              const classPath = isClassEnrolled
                ? `/workspace/learning/class/${classId}`
                : `${isWorkspace ? "/workspace" : ""}/explore-courses/class/${classId}`
              navigate(classPath, isClassEnrolled ? undefined : { state: exploreBackState })
            }}
            className={regionButton}
          />
          <div className="flex flex-col">
            <h3 className="font-bold text-base text-gray-950 dark:text-white leading-snug">
              {cls.title || cls.name}
            </h3>
            {isClassEnrolled && (
              <p className="text-sm text-green-700 dark:text-green-300">
                {scd.enrolledBadge || "Đã đăng ký"}
              </p>
            )}
            {startedNotice && (
              <p
                role="status"
                className="text-sm text-amber-600 dark:text-amber-400"
              >
                {startedNotice}
              </p>
            )}
          </div>

          <div className="flex flex-col text-sm text-secondary dark:text-[#AAAAAA]">
            <div className="flex min-w-0 items-start gap-2">
              <Clock size={18} aria-hidden="true" className="shrink-0" />
              <span>
                {scheduleGroups.length
                  ? scheduleGroups.map(([time, days], index) => (
                      <React.Fragment key={time}>
                        {index > 0 && "; "}
                        {days.size > 0 && (
                          <>
                            {[...days].join(", ")}
                            <ScheduleSeparator />
                          </>
                        )}
                        {time}
                      </React.Fragment>
                    ))
                  : scd.classScheduleTba || "Chưa có lịch học"}
              </span>
            </div>
            <div className="flex items-start gap-2">
              <Calendar size={18} aria-hidden="true" className="shrink-0" />
              <span>
                {startDateText
                  ? `${scd.startDateBadge || "Bắt đầu"} ${startDateText}`
                  : scd.classStartDateTba || "Chưa có ngày bắt đầu"}
              </span>
            </div>
            <div className="flex items-start gap-2">
              <GraduationCap
                size={18}
                aria-hidden="true"
                className="shrink-0"
              />
              <span>{levelsText}</span>
            </div>

            <div className="flex items-start gap-2">
              <Users size={18} aria-hidden="true" className="shrink-0" />
              <span>{seatsText}</span>
            </div>

            <div className="flex items-start gap-2">
              <Star size={18} aria-hidden="true" className="shrink-0" />
              <span>{reviewText}</span>
            </div>
          </div>
        </div>

        {/* Tuition and class actions */}
        <div
          className={`relative flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border px-4 py-3 dark:border-darkBorder ${isExpanded ? "" : "rounded-b-xl"} ${regionInteraction}`}
        >
          <button
            type="button"
            aria-label={scd.aboutClass || c.student?.aboutClass || "Về lớp học"}
            aria-expanded={isExpanded}
            aria-controls={isExpanded ? `class-details-${cls.id}` : undefined}
            onClick={handleExpandToggle}
            className={regionButton}
          />
          <div className="flex min-w-0 flex-col">
            <span className="text-xs text-secondary dark:text-[#AAAAAA]">
              {c.tuition || "Học phí"}
            </span>
            <span className="text-base font-bold text-gray-950 dark:text-white">
              {tuitionLabel}
            </span>
          </div>

          <div className="pointer-events-none relative ml-auto flex items-center gap-2 [&>button]:pointer-events-auto">
            <IconButton
              variant="secondary"
              onClick={handleShareClick}
              aria-label={shareLabel}
              title={shareLabel}
              className="focus-visible:ring-2 focus-visible:ring-cath-red-700 dark:focus-visible:ring-[#FF6B6B]"
            >
              {linkCopied ? (
                <Check aria-hidden="true" />
              ) : (
                <Share2 aria-hidden="true" />
              )}
            </IconButton>
            {isClassEnrolled ? (
              <PillButton
                onClick={(e) => {
                  e.stopPropagation()
                  if (navigate) {
                    navigate(
                      `/workspace/learning/class/${encodeURIComponent(String(cls.id))}`,
                    )
                  }
                }}
              >
                {scd.goToWorkspace || "Vào học"}
              </PillButton>
            ) : (
              <PillButton
                disabled={classButton.disabled || isEnrollmentPending || isStartedBlocked}
                loading={showEnrollmentLoading}
                loadingText={(scd.processing || sc.processing || "Đang xử lý").replace(/(?:\.{3}|…)\s*$/, "")}
                onClick={(e) => {
                  e.stopPropagation()
                  if (handleClassRegister) {
                    handleClassRegister(cls)
                  }
                }}
              >
                {isStartedBlocked
                  ? scd.enrollmentClosed || c.student?.enrollmentClosed || "Đã đóng đăng ký"
                  : classButton.label}
              </PillButton>
            )}
            <ChevronDown
              aria-hidden="true"
              className={`shrink-0 text-secondary dark:text-[#AAAAAA] ${isExpanded ? "rotate-180" : ""}`}
            />
          </div>
        </div>
      </div>

      {/* ─── Accordion Item Expanded Content ─── */}
      <AnimatePresence initial={false}>
        {isExpanded && (
          <Motion.div
            key="class-details"
            id={`class-details-${cls.id}`}
            className="overflow-hidden"
            variants={shouldReduceMotion ? undefined : accordionVariants}
            initial={shouldReduceMotion ? false : "initial"}
            animate="animate"
            exit={shouldReduceMotion ? undefined : "exit"}
          >
            <div className="flex flex-col gap-4 border-t border-border p-4 dark:border-darkBorder">
              <dl className="flex flex-col gap-1 text-sm text-secondary dark:text-[#AAAAAA]">
                {(cls.enrollmentStart || cls.enrollmentEnd) && (
                  <div className="flex min-w-0 flex-wrap items-start gap-1">
                    <dt className="flex items-start gap-2">
                      <Calendar
                        size={18}
                        aria-hidden="true"
                        className="shrink-0"
                      />
                      {scd.enrollmentPeriod ||
                        c.student?.enrollmentPeriod ||
                        "Thời gian đăng ký"}
                    </dt>
                    <dd className="min-w-0 break-words">
                      {enrollmentPeriodText}
                    </dd>
                  </div>
                )}
                <div className="min-w-0">
                  <dt className="sr-only">
                    {scd.learningMethod ||
                      c.student?.virtualClassroom ||
                      "Hình thức học"}
                  </dt>
                  <dd className="flex min-w-0 items-start gap-2">
                    <Video size={18} aria-hidden="true" className="shrink-0" />
                    <span className="min-w-0 break-words">
                      {cls.roomName ||
                        scd.classOnlineFormat ||
                        "Học trực tuyến"}
                    </span>
                  </dd>
                </div>
              </dl>

              {description && (
                <div className="flex flex-col">
                  <Label as="span">
                    {scd.aboutClass || c.student?.aboutClass || "Về lớp học"}
                  </Label>
                  <RenderHTML
                    html={description}
                    className="text-gray-950 dark:text-white"
                  />
                </div>
              )}
            </div>
          </Motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default CourseDetailClassCard
