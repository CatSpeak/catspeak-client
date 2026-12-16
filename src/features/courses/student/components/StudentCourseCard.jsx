import React, { useEffect, useState } from "react"
import { BookOpen, Clock, Link2, Medal, Users } from "lucide-react"
import {
  defaultCourseThumbnail,
  getCourseGradientAndIcon,
  getSafeMediaUrl,
  formatCurrencyVND,
  formatEnrolledCount,
  getEnrolledClassCount,
  isClosingSoon,
  resolveEnrollmentState,
} from "../../utils/courseUtils"
import { getLocalizedLanguageName } from "../../data/courseFormOptions"
import { useLanguage } from "@/shared/context/LanguageContext"
import { formatCountUnit } from "@/shared/utils/pluralize"

import Avatar from "@/shared/components/ui/Avatar"
import Badge from "@/shared/components/ui/indicators/Badge"
import IconButton from "@/shared/components/ui/buttons/IconButton"

import CourseThumbnailImage from "../../components/CourseThumbnailImage"
import CourseThumbnailPreview from "../../components/CourseThumbnailPreview"

const StudentCourseCard = ({
  course,
  showCourseBadge = true,
  onViewDetails,
  onCopyLink,
  t: propsT,
  index = 0,
}) => {
  const { t: contextT, language } = useLanguage()
  const t = propsT || contextT
  const c = t?.courses || {}
  const sc = c?.student || {}
  // Teacher Info
  const teacher = course.teacher || {}
  const teacherName =
    teacher.name ||
    teacher.fullName ||
    course.instructorName ||
    sc.defaultInstructor ||
    "Giảng viên CatSpeak"
  // Pricing Logic
  const minPrice = course.priceMin ?? course.priceRange?.min ?? course.price
  const maxPrice = course.priceMax ?? course.priceRange?.max ?? course.price
  const hasMinPrice =
    minPrice != null &&
    Number.isFinite(Number(minPrice)) &&
    Number(minPrice) >= 0
  const hasMaxPrice =
    maxPrice != null &&
    Number.isFinite(Number(maxPrice)) &&
    Number(maxPrice) >= Number(minPrice)

  let priceText = sc.toBeAnnounced || "TBA"
  if (hasMinPrice && hasMaxPrice) {
    if (Number(minPrice) === 0 && Number(maxPrice) === 0) {
      priceText = sc.priceFree || "Miễn phí"
    } else if (Number(minPrice) === Number(maxPrice)) {
      priceText = formatCurrencyVND(minPrice)
    } else {
      priceText = `${formatCurrencyVND(minPrice)} - ${formatCurrencyVND(maxPrice)}`
    }
  } else if (hasMinPrice) {
    priceText = formatCurrencyVND(minPrice)
  }

  // Counts & Stats
  const openClassCount =
    course.openClassCount != null ? Number(course.openClassCount) : null
  const classCount =
    course.classCount != null ? Number(course.classCount) : openClassCount
  const explicitClassCount =
    course.classCount ??
    course.totalClasses ??
    (Array.isArray(course.classes) ? course.classes.length : null)
  const hasNoClasses =
    (Array.isArray(course.classes) && course.classes.length === 0) ||
    (explicitClassCount != null && Number(explicitClassCount) === 0)
  const noClassesLabel =
    sc.noClassesBadge || c.noClassesBadge || "Chưa có lớp / Sắp mở"
  const remainingSlots =
    course.remainingSlots != null ? Number(course.remainingSlots) : null
  const isCourseWithoutOpenClasses =
    openClassCount === 0 && (remainingSlots === null || remainingSlots <= 0)
  const studentCount =
    hasNoClasses || isCourseWithoutOpenClasses
      ? null
      : getEnrolledClassCount(course)
  const minEnrollmentEnd = course.minEnrollmentEnd || course.enrollmentEnd

  const languageLabel =
    getLocalizedLanguageName(course.language, t) || course.language || ""

  const levelsText = Array.isArray(course.levels)
    ? course.levels.filter(Boolean).join(", ")
    : course.levels || ""

  // Do not display minEnrollmentEnd in StudentCourseCard
  const scheduleText = course.duration
    ? `${course.duration} ${c.hoursUnit || "giờ"}`
    : null

  const closingSoon = isClosingSoon(minEnrollmentEnd)

  const enrollmentState = resolveEnrollmentState({
    remainingSlots,
    isCourseItem: true,
    hasOpenClasses: !isCourseWithoutOpenClasses,
  })
  const enrollmentText = hasNoClasses
    ? noClassesLabel
    : isCourseWithoutOpenClasses
      ? c.enrollmentClosed ||
        c.studentCourseDetail?.enrollmentClosed ||
        sc.enrollmentClosed ||
        "Đã đóng đăng ký"
      : enrollmentState === "full"
        ? c.studentCourseDetail?.classFull || "Hết chỗ"
        : closingSoon
          ? sc.closingSoon || c.closingSoon || "Sắp đóng tuyển sinh"
          : (Number.isFinite(remainingSlots) && remainingSlots > 0) ||
              openClassCount > 0
            ? c.openEnrollmentStatus || "Đang tuyển sinh"
            : null
  const enrollmentStatus = enrollmentText && (
    <span className="text-right text-xs font-medium text-secondary">
      {enrollmentText}
    </span>
  )

  const studentLabel = formatEnrolledCount(studentCount, { courses: c })
  const classLabel =
    openClassCount != null
      ? `${openClassCount} ${formatCountUnit(openClassCount, sc.classOpenSingular || "open class", sc.classesOpen || "lớp mở", language)}`
      : classCount != null
        ? `${classCount} ${formatCountUnit(classCount, sc.classUnitSingular || "class", sc.classesUnit || "lớp", language)}`
        : null
  const detailsNotUpdated = c.detailsNotUpdated || "Chưa cập nhật"
  const metrics = [
    { icon: Clock, text: scheduleText || detailsNotUpdated },
    { icon: Medal, text: levelsText || detailsNotUpdated },
    {
      icon: BookOpen,
      text: hasNoClasses
        ? c.noClasses || "Chưa có lớp"
        : classLabel || detailsNotUpdated,
    },
    { icon: Users, text: studentLabel || detailsNotUpdated },
  ]

  const title = course.name || course.title
  const instructorLabel = sc.instructor || c.instructorLabel || "Giảng viên"
  const typeLabel = showCourseBadge
    ? sc.courseBadge || c.courseBadge || "Khóa học"
    : null
  const tuitionLabel = sc.tuition || "Học phí"
  const shareLabel = sc.copyLink || "Copy link"

  const { gradient, icon: Icon } = getCourseGradientAndIcon(index)
  const thumbnailUrl = getSafeMediaUrl(course.thumbnailUrl)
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
    onCopyLink(course)
  }

  const handleCardClick = (event) => {
    if (event.defaultPrevented || event.target.closest?.("button, a")) return
    onViewDetails?.(event)
  }

  const handleCardKeyDown = (event) => {
    if (event.target !== event.currentTarget) return
    if (
      event.key === "Enter" ||
      event.key === " " ||
      event.key === "Spacebar"
    ) {
      event.preventDefault()
      onViewDetails?.()
    }
  }

  return (
    <div
      onClick={handleCardClick}
      role="button"
      tabIndex={0}
      onKeyDown={handleCardKeyDown}
      className={`relative h-full bg-white dark:bg-[#1A1A1A] rounded-xl border border-border dark:border-darkBorder shadow-sm [&:hover:not(:has([data-card-action]:hover))]:bg-[#F2F2F2] dark:[&:hover:not(:has([data-card-action]:hover))]:bg-[#272727] [&:active:not(:has([data-card-action]:active))]:bg-[#E6E6E6] dark:[&:active:not(:has([data-card-action]:active))]:bg-[#3D3D3D] cursor-pointer flex flex-col justify-between group overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b20a1c] focus-visible:ring-offset-2 dark:focus-visible:ring-[#FF6B6B] dark:focus-visible:ring-offset-[#1A1A1A]`}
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

        {(typeLabel || onCopyLink) && (
          <div className="flex shrink-0 items-center gap-1">
            {typeLabel && (
              <span className="bg-[#FFF0F2] dark:bg-rose-950/40 text-[#b20a1c] dark:text-[#FF6B6B] text-[11px] font-extrabold px-2.5 py-1 rounded-xl border border-rose-200/60 dark:border-rose-900/50">
                {typeLabel}
              </span>
            )}
            {onCopyLink && (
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
          {!thumbError && thumbSrc === thumbnailUrl && (
            <CourseThumbnailPreview
              src={thumbnailUrl}
              name={title}
              className="inset-0"
            />
          )}
        </div>

        {/* Language Badge centered at bottom edge of thumbnail */}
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

export default StudentCourseCard
