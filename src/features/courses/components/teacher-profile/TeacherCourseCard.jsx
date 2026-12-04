import React, { useState } from "react"
import { Link } from "react-router-dom"
import { BookOpen } from "lucide-react"
import { stripHtmlToText } from "@/shared/utils/sanitizeHtml"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"
import { formatCourseLanguage } from "../../utils/teacherUtils"

const SafeImage = ({ src, alt, className, fallback }) => {
  const safeSrc = getSafeMediaUrl(src)
  const [failedSrc, setFailedSrc] = useState(null)
  const imgError = Boolean(safeSrc) && failedSrc === safeSrc

  if (safeSrc && !imgError) {
    return (
      <img
        src={safeSrc}
        alt={alt}
        onError={() => setFailedSrc(safeSrc)}
        className={className}
      />
    )
  }

  return fallback
}

const StudentAvatarStack = ({ avatars = [], total = 0, borderClass = "" }) => {
  const shown = avatars.slice(0, 2)
  const extra = Math.max(0, total - shown.length)
  if (shown.length === 0) return null

  return (
    <div className="flex items-center">
      {shown.map((student, index) => (
        <div
          key={student.accountId}
          title={student.displayName}
          className={`h-6 w-6 overflow-hidden rounded-full border-2 bg-slate-200 dark:bg-[#2A2A2A] ${borderClass || "border-white dark:border-[#1A1A1A]"} ${
            index > 0 ? "-ml-1.5" : ""
          }`}
        >
          <SafeImage
            src={student.avatarUrl}
            alt={student.displayName}
            className="h-full w-full object-cover"
            fallback={
              <span className="flex h-full w-full items-center justify-center text-[9px] font-bold text-slate-500 dark:text-gray-300">
                {(student.displayName || "H").slice(0, 1)}
              </span>
            }
          />
        </div>
      ))}
      {extra > 0 && (
        <span
          className={`-ml-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 bg-[#990011] text-[9px] font-black text-white dark:bg-[#B20514] ${
            borderClass || "border-white dark:border-[#1A1A1A]"
          }`}
        >
          +{extra}
        </span>
      )}
    </div>
  )
}

const CourseCover = ({ course, instructorAvatarUrl }) => (
  <div className="relative h-40 w-full overflow-hidden bg-gradient-to-br from-slate-800 via-slate-700 to-zinc-900">
    <SafeImage
      src={course?.thumbnailUrl}
      alt={course?.name || ""}
      className="h-full w-full object-cover"
      fallback={
        <div className="flex h-full w-full items-center justify-center text-white/80">
          <BookOpen size={34} />
        </div>
      }
    />
    {instructorAvatarUrl !== undefined && (
      <div className="absolute bottom-2 left-2 h-9 w-9 overflow-hidden rounded-full border-2 border-white bg-slate-200 dark:border-[#1A1A1A] dark:bg-[#2A2A2A]">
        <SafeImage
          src={instructorAvatarUrl}
          alt=""
          className="h-full w-full object-cover"
          fallback={
            <span className="flex h-full w-full items-center justify-center text-xs font-bold text-slate-500 dark:text-gray-300">
              GV
            </span>
          }
        />
      </div>
    )}
  </div>
)

const TeacherCourseCard = ({
  course,
  mode = "open",
  isOwnProfile,
  t,
}) => {
  const isCompleted = mode === "completed"
  const enrollableCount = Number(course?.enrollableClassCount || 0)
  const plainDescription = stripHtmlToText(course?.description)

  const userCta = isCompleted
    ? {
        label: t?.profile?.teacherProfile?.viewDetail || "Xem chi tiết",
        to: `/explore-courses/details/${course.courseId}`,
        disabled: !course?.isPubliclyViewable,
        title: !course?.isPubliclyViewable
          ? t?.profile?.teacherProfile?.completedNotPublic ||
            "Khóa học đã kết thúc và không còn hiển thị công khai."
          : undefined,
      }
    : course?.hasEnrollableClass
      ? {
          label:
            enrollableCount >= 2
              ? t?.profile?.teacherProfile?.chooseClass || "Chọn lớp học"
              : t?.profile?.teacherProfile?.enrollNow || "Đăng kí ngay",
          to:
            enrollableCount === 1 && course?.firstEnrollableClassId
              ? `/explore-courses/class/${course.firstEnrollableClassId}/checkout`
              : `/explore-courses/details/${course.courseId}`,
          disabled: false,
        }
      : {
          label: t?.profile?.teacherProfile?.viewDetail || "Xem chi tiết",
          to: `/explore-courses/details/${course.courseId}`,
          disabled: false,
        }

  // Owner also needs a working [Xem chi tiết] on completed courses; if the
  // course detail is not publicly viewable the button is disabled.
  const ownerCta = isCompleted
    ? {
        label: t?.profile?.teacherProfile?.viewDetail || "Xem chi tiết",
        to: `/explore-courses/details/${course.courseId}`,
        disabled: !course?.isPubliclyViewable,
        title: !course?.isPubliclyViewable
          ? t?.profile?.teacherProfile?.completedNotPublic ||
            "Khóa học đã kết thúc và không còn hiển thị công khai."
          : undefined,
      }
    : course?.hasActiveOrOpenClass
      ? {
          label:
            t?.profile?.teacherProfile?.adjustSchedule || "Điều chỉnh lịch dạy",
          to: `/workspace/courses/details/${course.courseId}`,
        }
      : {
          label: t?.profile?.teacherProfile?.addClass || "Mở thêm lớp →",
          to: `/workspace/classes/create-class?courseId=${course.courseId}`,
        }

  const cta = isOwnProfile ? ownerCta : userCta

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
      <CourseCover
        course={course}
        instructorAvatarUrl={isCompleted ? course?.instructorAvatarUrl : undefined}
      />

      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-extrabold text-slate-900 dark:text-white">
          {course?.name}
        </h3>

        <div className="flex items-center justify-between gap-2">
          <StudentAvatarStack
            avatars={course?.studentAvatars || []}
            total={course?.totalUniqueStudents || 0}
          />
          <span className="text-[10px] font-semibold text-slate-400 dark:text-gray-500">
            {formatCourseLanguage(
              course?.language,
              t?.courses?.student?.languages || t?.courses?.languages,
            )}
          </span>
        </div>

        <p className="line-clamp-4 min-h-[4.5rem] text-xs leading-relaxed text-slate-500 dark:text-gray-400">
          {plainDescription}
        </p>

        {cta ? (
          cta.disabled ? (
            <button
              type="button"
              disabled
              title={cta.title}
              className="mt-auto inline-flex items-center justify-center rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-400 dark:bg-[#2A2A2A] dark:text-gray-500"
            >
              {cta.label}
            </button>
          ) : (
            <Link
              to={cta.to}
              className="mt-auto inline-flex items-center justify-center rounded-xl bg-[#990011] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#80000e] dark:bg-[#B20514]"
            >
              {cta.label}
            </Link>
          )
        ) : (
          <span className="mt-auto inline-flex items-center justify-center rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold text-slate-400 dark:bg-[#222222] dark:text-gray-500">
            {t?.profile?.teacherProfile?.completed || "Đã hoàn thành"}
          </span>
        )}
      </div>
    </article>
  )
}

export default TeacherCourseCard
