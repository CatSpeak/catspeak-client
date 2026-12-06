import React, { useEffect, useState } from "react"
import { BookOpen, Clock, Medal, Users, Share2, Check, ArrowRight } from "lucide-react"
import {
  getCourseGradientAndIcon,
  formatCurrencyVND,
  getSafeMediaUrl,
  defaultCourseThumbnail,
  getEnrolledClassCount,
  isClosingSoon,
  resolveEnrollmentState,
  getEnrollmentStateClasses,
} from "../../utils/courseUtils"
import { getLocalizedLanguageName } from "../../data/courseFormOptions"
import { useLanguage } from "@/shared/context/LanguageContext"
import { formatCountUnit } from "@/shared/utils/pluralize"

const StudentCourseCard = ({
  course,
  viewMode = "grid",
  onViewDetails,
  onShare,
  t: propsT,
  index,
}) => {
  const { t: contextT, language } = useLanguage()
  const t = propsT || contextT
  const c = t?.courses || {}
  const sc = c?.student || {}
  const { gradient, icon: Icon } = getCourseGradientAndIcon(index)
  const thumbnailUrl = getSafeMediaUrl(course.thumbnailUrl)

  // Teacher Info
  const teacher = course.teacher || {}
  const teacherName =
    teacher.name ||
    teacher.fullName ||
    course.instructorName ||
    sc.defaultInstructor ||
    "Giảng viên CatSpeak"
  const teacherAvatar = getSafeMediaUrl(
    teacher.avatarImageUrl || teacher.avatar || teacher.avatarUrl,
  )
  const [thumbSrc, setThumbSrc] = useState(thumbnailUrl || defaultCourseThumbnail)
  const [thumbError, setThumbError] = useState(false)
  const [avatarError, setAvatarError] = useState(false)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setThumbSrc(thumbnailUrl || defaultCourseThumbnail)
    setThumbError(false)
  }, [thumbnailUrl])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAvatarError(false)
  }, [teacherAvatar])

  // Pricing Logic
  const minPrice = course.priceMin ?? course.priceRange?.min ?? course.price
  const maxPrice = course.priceMax ?? course.priceRange?.max ?? course.price
  const hasMinPrice =
    minPrice != null && Number.isFinite(Number(minPrice)) && Number(minPrice) >= 0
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
  const studentCount = isCourseWithoutOpenClasses
    ? null
    : getEnrolledClassCount(course)
  const minEnrollmentEnd = course.minEnrollmentEnd || course.enrollmentEnd

  const [linkCopied, setLinkCopied] = useState(false)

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

  const slotsTemplate =
    Number(remainingSlots) === 1 && language === "en"
      ? (sc.slotRemaining || c.slotRemaining || "{{count}} slot remaining")
      : (sc.slotsRemaining || c.slotsRemaining)

  const slotsText =
    hasNoClasses
      ? noClassesLabel
      : isCourseWithoutOpenClasses
        ? (c.enrollmentClosed ||
          c.studentCourseDetail?.enrollmentClosed ||
          sc.enrollmentClosed ||
          "Đã đóng đăng ký")
        : remainingSlots != null
          ? (slotsTemplate
            ? slotsTemplate.replace("{{count}}", remainingSlots)
            : `Còn ${remainingSlots} chỗ`)
          : sc.slotsAvailable || c.slotsAvailable || "Còn chỗ"

  const enrollmentClasses = getEnrollmentStateClasses(
    resolveEnrollmentState({
      remainingSlots,
      isCourseItem: true,
      hasOpenClasses: !isCourseWithoutOpenClasses,
    }),
  )

  const handleCardKeyDown = (event) => {
    if (event.target !== event.currentTarget) return
    if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
      event.preventDefault()
      onViewDetails?.()
    }
  }

  // --- List View Mode ---
  if (viewMode === "list") {
    return (
      <div
        onClick={onViewDetails}
        role="button"
        tabIndex={0}
        onKeyDown={handleCardKeyDown}
        className="bg-white dark:bg-[#1A1A1A] rounded-3xl border border-border dark:border-[#3F3F3F] hover:border-[#b20a1c]/30 dark:hover:border-[#FF6B6B]/40 p-3.5 sm:p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 sm:gap-6 hover:shadow-lg transition-all duration-300 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b20a1c] focus-visible:ring-offset-2 dark:focus-visible:ring-[#FF6B6B] dark:focus-visible:ring-offset-[#1A1A1A]"
      >
        <div className="flex items-center gap-4 sm:gap-5 flex-1 min-w-0">
          {/* Thumbnail */}
          <div className="h-20 w-32 shrink-0 rounded-2xl overflow-hidden bg-slate-100 dark:bg-[#2A2A2A] flex items-center justify-center relative shadow-sm border border-border dark:border-[#3F3F3F]">
            {thumbnailUrl && !thumbError ? (
              <img
                src={thumbnailUrl}
                alt={course.name || course.title || ""}
                onError={() => setThumbError(true)}
                className="w-full h-full object-cover"
                loading="lazy"
                decoding="async"
              />
            ) : (
              <div
                className={`w-full h-full bg-gradient-to-br ${gradient} flex items-center justify-center`}
              >
                <Icon size={28} className="stroke-[1.5] text-white" />
              </div>
            )}
            {onShare && (
              <button
                type="button"
                onClick={async (event) => {
                  event.stopPropagation()
                  try {
                    await onShare(course)
                    setLinkCopied(true)
                    setTimeout(() => setLinkCopied(false), 2000)
                  } catch (e) {
                    console.error("Share failed", e)
                  }
                }}
                className="absolute top-1.5 right-1.5 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition-all duration-200 hover:bg-black/60 active:scale-90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white lg:h-8 lg:w-8 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100"
                title={sc.shareCourse || c.courseDetail?.shareCourse || "Share"}
                aria-label={sc.shareCourse || c.courseDetail?.shareCourse || "Share"}
              >
                {linkCopied ? <Check size={10} /> : <Share2 size={10} />}
              </button>
            )}
          </div>

          <div className="flex-1 min-w-0 flex flex-col gap-1.5">
            {/* Row 1: Badges (Course badge & Language badge) */}
            <div className="flex items-center gap-2">
              <span className="bg-[#FFF0F2] dark:bg-rose-950/40 text-[#b20a1c] dark:text-[#FF6B6B] text-[11px] font-extrabold px-2.5 py-0.5 rounded-xl border border-rose-200/60 dark:border-rose-900/50 shrink-0">
                {sc.courseBadge || c.courseBadge || "Khóa học"}
              </span>
              {languageLabel && (
                <span className="bg-[#b20a1c] dark:bg-[#990011] text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow-sm shrink-0">
                  {languageLabel}
                </span>
              )}
              {hasNoClasses && (
                <span className="bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/50 text-[10px] font-bold px-2.5 py-0.5 rounded-full shrink-0">
                  {noClassesLabel}
                </span>
              )}
            </div>

            {/* Row 2: Title */}
            <h3 className="font-black text-base text-slate-950 dark:text-white truncate group-hover:text-[#b20a1c] dark:group-hover:text-[#FF6B6B] transition-colors">
              {course.name || course.title}
            </h3>

            {/* Row 3: Teacher info (No "Giảng viên" text) */}
            <div className="flex items-center gap-2 min-w-0">
              {teacherAvatar && !avatarError ? (
                <img
                  src={teacherAvatar}
                  alt={teacherName}
                  onError={() => setAvatarError(true)}
                  className="w-5 h-5 rounded-full object-cover ring-1 ring-slate-200 dark:ring-[#3F3F3F] shrink-0"
                />
              ) : (
                <div className="w-5 h-5 rounded-full bg-slate-200 dark:bg-[#2E2E2E] text-slate-700 dark:text-gray-300 flex items-center justify-center font-bold text-[10px] shrink-0">
                  {teacherName.charAt(0).toUpperCase()}
                </div>
              )}
              <span className="text-xs font-semibold text-slate-700 dark:text-gray-300 truncate" title={teacherName}>
                {teacherName}
              </span>
            </div>

            {/* Row 4: Metrics (No yellow parent) */}
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-800 dark:text-gray-300">
              {scheduleText && (
                <div className="flex items-center gap-1.5">
                  <Clock size={13} className="text-amber-500 dark:text-amber-400 shrink-0" />
                  <span>{scheduleText}</span>
                </div>
              )}
              {levelsText && (
                <div className="flex items-center gap-1.5">
                  <Medal size={13} className="text-amber-500 dark:text-amber-400 shrink-0" />
                  <span>{levelsText}</span>
                </div>
              )}
              {studentCount != null && (
                <div className="flex items-center gap-1.5">
                  <Users size={13} className="text-amber-500 dark:text-amber-400 shrink-0" />
                  <span>{studentCount} {formatCountUnit(studentCount, sc.studentUnitSingular || "student", sc.studentsUnit || c.studentsUnit || "học viên", language)}</span>
                </div>
              )}
              {(openClassCount != null || classCount != null) && !hasNoClasses && (
                <div className="flex items-center gap-1.5">
                  <BookOpen size={13} className="text-amber-500 dark:text-amber-400 shrink-0" />
                  <span>
                    {openClassCount != null
                      ? `${openClassCount} ${formatCountUnit(openClassCount, sc.classOpenSingular || "open class", sc.classesOpen || "lớp mở", language)}`
                      : `${classCount} ${formatCountUnit(classCount, sc.classUnitSingular || "class", sc.classesUnit || "lớp", language)}`}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Stats, Slots & Action Button */}
        <div className="flex items-center gap-6 justify-between md:justify-end w-full md:w-auto border-t md:border-t-0 pt-3 md:pt-0 border-slate-200 dark:border-[#333333] shrink-0">
          <div className="flex flex-col items-center justify-center text-center">
            <span className="text-[10px] font-bold text-slate-500 dark:text-gray-400 leading-none mb-1">
              {sc.tuition || "Học phí"}
            </span>
            <span className="mb-1 text-base font-black leading-tight text-[#b20a1c] line-clamp-2 break-words dark:text-[#FF6B6B]">
              {priceText}
            </span>
            {closingSoon ? (
              <span className="text-amber-700 dark:text-amber-300 font-bold text-xs shrink-0">
                {sc.closingSoon || c.closingSoon || "Sắp đóng tuyển sinh"}
              </span>
            ) : (
              <span className={`font-bold text-xs shrink-0 ${enrollmentClasses}`}>
                {slotsText}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onViewDetails?.()
            }}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#b20a1c] hover:bg-[#960817] text-white text-xs font-bold transition-all shrink-0 cursor-pointer shadow-sm active:scale-95"
          >
            <span>{sc.details || "Xem chi tiết"}</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
    )
  }

  // --- Grid View Mode ---
  return (
    <div
      onClick={onViewDetails}
      role="button"
      tabIndex={0}
      onKeyDown={handleCardKeyDown}
      className="relative h-full bg-white dark:bg-[#1A1A1A] rounded-3xl border border-border dark:border-[#3F3F3F] hover:border-[#b20a1c]/30 dark:hover:border-[#FF6B6B]/40 shadow-sm hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 cursor-pointer flex flex-col justify-between group overflow-visible focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b20a1c] focus-visible:ring-offset-2 dark:focus-visible:ring-[#FF6B6B] dark:focus-visible:ring-offset-[#1A1A1A]"
    >
      {/* Thumbnail Area (-25% height: h-36 instead of h-48) */}
      <div className="relative h-36 w-full bg-slate-100 dark:bg-[#2A2A2A] flex items-center justify-center shrink-0 rounded-t-3xl overflow-visible border-b border-slate-100 dark:border-[#333333]">
        {!thumbError ? (
          <img
            src={thumbSrc}
            alt={course.name || course.title || ""}
            onError={() => {
              if (thumbSrc !== defaultCourseThumbnail) {
                setThumbSrc(defaultCourseThumbnail)
              } else {
                setThumbError(true)
              }
            }}
            className="w-full h-full object-cover rounded-t-3xl"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className={`w-full h-full rounded-t-3xl bg-gradient-to-br ${gradient} flex items-center justify-center`}>
            <Icon size={32} className="stroke-[1.5] text-white" />
          </div>
        )}

        {/* Language Badge centered at bottom edge of thumbnail */}
        {languageLabel && (
          <span className="absolute -bottom-3.5 left-5 z-10 bg-[#b20a1c] dark:bg-[#990011] text-white text-xs font-bold px-3.5 py-1 rounded-full shadow-md">
            {languageLabel}
          </span>
        )}

        {onShare && (
          <button
            type="button"
            onClick={async (event) => {
              event.stopPropagation()
              try {
                await onShare(course)
                setLinkCopied(true)
                setTimeout(() => setLinkCopied(false), 2000)
              } catch (e) {
                console.error("Share failed", e)
              }
            }}
            className="absolute top-3 right-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition-all duration-200 hover:bg-black/60 active:scale-90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white lg:h-9 lg:w-9 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100"
            title={sc.shareCourse || c.courseDetail?.shareCourse || "Share"}
            aria-label={sc.shareCourse || c.courseDetail?.shareCourse || "Share"}
          >
            {linkCopied ? <Check size={14} /> : <Share2 size={14} />}
          </button>
        )}
      </div>

      {/* Content Details */}
      <div className="p-3.5 pt-5 flex flex-col flex-1 justify-between gap-3">
        <div className="flex flex-col gap-2.5">
          {/* Hàng 1: Avatar & Teacher Name (Left) + Soft Red Badge (Right) */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {teacherAvatar && !avatarError ? (
                <img
                  src={teacherAvatar}
                  alt={teacherName}
                  onError={() => setAvatarError(true)}
                  className="w-7 h-7 rounded-full object-cover ring-1 ring-slate-200 dark:ring-[#3F3F3F] shrink-0 shadow-sm"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-[#2E2E2E] text-slate-700 dark:text-gray-300 flex items-center justify-center font-bold text-xs shrink-0">
                  {teacherName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] font-bold text-slate-400 dark:text-gray-400 leading-none">
                  {sc.instructor || c.instructorLabel || "Giảng viên"}
                </span>
                <span className="text-xs font-bold text-slate-800 dark:text-white truncate leading-tight mt-0.5" title={teacherName}>
                  {teacherName}
                </span>
              </div>
            </div>

            <span className="bg-[#FFF0F2] dark:bg-rose-950/40 text-[#b20a1c] dark:text-[#FF6B6B] text-[11px] font-extrabold px-2.5 py-1 rounded-xl border border-rose-200/60 dark:border-rose-900/50 shrink-0">
              {sc.courseBadge || c.courseBadge || "Khóa học"}
            </span>
          </div>

          {/* Hàng 2: Tên khóa học (multiline wrap) */}
          <h3
            className="font-black text-base text-slate-950 dark:text-white leading-snug line-clamp-2 group-hover:text-[#b20a1c] dark:group-hover:text-[#FF6B6B] transition-colors break-words"
            title={course.name || course.title}
          >
            {course.name || course.title}
          </h3>

          {hasNoClasses && (
            <span className="inline-flex w-fit items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
              {noClassesLabel}
            </span>
          )}

          {/* Hàng 3: Ô vàng nhạt, bo góc, không viền, 4 dòng theo thứ tự */}
          <div className="bg-amber-50/90 dark:bg-amber-950/25 rounded-2xl p-2.5 flex flex-col gap-1.5">
            {/* 1. <Clock /> {schedule} (Only duration, no minEnrollmentEnd) */}
            {scheduleText && (
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-amber-100 min-w-0">
                <Clock size={14} className="text-amber-500 dark:text-amber-400 shrink-0" />
                <span className="truncate">{scheduleText}</span>
              </div>
            )}

            {/* 2. <Medal /> {levels} */}
            {levelsText && (
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-amber-100 min-w-0">
                <Medal size={14} className="text-amber-500 dark:text-amber-400 shrink-0" />
                <span className="truncate">{levelsText}</span>
              </div>
            )}

            {/* 3. <Users /> {studentCount} học viên */}
            {studentCount != null && (
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-amber-100 min-w-0">
                <Users size={14} className="text-amber-500 dark:text-amber-400 shrink-0" />
                <span className="truncate">
                  {studentCount} {formatCountUnit(studentCount, sc.studentUnitSingular || "student", sc.studentsUnit || c.studentsUnit || "học viên", language)}
                </span>
              </div>
            )}

            {/* 4. <BookOpen /> {openClassCount} lớp mở */}
            {(openClassCount != null || classCount != null) && !hasNoClasses && (
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-amber-100 min-w-0">
                <BookOpen size={14} className="text-amber-500 dark:text-amber-400 shrink-0" />
                <span className="truncate">
                  {openClassCount != null
                    ? `${openClassCount} ${formatCountUnit(openClassCount, sc.classOpenSingular || "open class", sc.classesOpen || "lớp mở", language)}`
                    : `${classCount} ${formatCountUnit(classCount, sc.classUnitSingular || "class", sc.classesUnit || "lớp", language)}`}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Footer: Học phí (Left) + Còn {remainingSlots} chỗ / Sắp đóng tuyển sinh (Right) */}
        <div className="mt-auto pt-2.5 border-t border-slate-200 dark:border-[#333333] flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col">
            <span className="text-slate-500 dark:text-gray-400 text-[10px] leading-none mb-1 font-bold">
              {sc.tuition || "Học phí"}
            </span>
            <span className="text-[#b20a1c] dark:text-[#FF6B6B] font-black text-sm sm:text-base leading-tight line-clamp-2 break-words">
              {priceText}
            </span>
          </div>

          {closingSoon ? (
            <span className="text-amber-700 dark:text-amber-300 font-bold text-xs shrink-0">
              {sc.closingSoon || c.closingSoon || "Sắp đóng tuyển sinh"}
            </span>
          ) : (
            <span className={`font-bold text-xs shrink-0 ${enrollmentClasses}`}>
              {slotsText}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

export default StudentCourseCard
