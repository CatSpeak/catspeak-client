import React, { useState } from "react"
import { Link } from "react-router-dom"
import { CalendarDays, Eye, Pencil, Users } from "lucide-react"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"
import {
  formatTeacherNumber,
  formatTeacherPrice,
  getSlotStatusColor,
} from "../../utils/teacherUtils"
import { getCourseLocale } from "../../utils/courseUtils"
import { useLanguage } from "@/shared/context/LanguageContext"

const SafeEnrollingAvatar = ({ src, alt, initial }) => {
  const safeSrc = getSafeMediaUrl(src)
  const [failedSrc, setFailedSrc] = useState(null)
  const imgError = Boolean(safeSrc) && failedSrc === safeSrc

  if (safeSrc && !imgError) {
    return (
      <img
        src={safeSrc}
        alt={alt}
        onError={() => setFailedSrc(safeSrc)}
        className="h-full w-full object-cover"
      />
    )
  }

  return (
    <span className="flex h-full w-full items-center justify-center text-[9px] font-bold text-slate-500 dark:text-gray-300">
      {initial}
    </span>
  )
}

const formatStartDate = (value) => {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })
}

const formatDate = (value) => {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

const TeacherEnrollingClassCard = ({ classItem, isOwnProfile, t }) => {
  const { language } = useLanguage()
  const slotColor = getSlotStatusColor(classItem?.remainingSlots ?? 0)
  const avatars = Array.isArray(classItem?.studentAvatars)
    ? classItem.studentAvatars.slice(0, 3)
    : []
  const enrolled = Number(classItem?.enrolledCount || 0)
  const capacity = Number(classItem?.capacity || 0)
  const extraStudents = Math.max(0, enrolled - avatars.length)
  const isFull = Number(classItem?.remainingSlots || 0) === 0
  const freeLabel =
    t?.courses?.student?.priceFree ||
    t?.courses?.studentCourseDetail?.priceFree ||
    "Miễn phí"

  return (
    <div className="border-b border-slate-100 py-4 last:border-b-0 dark:border-[#2E2E2E]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        {/* Start date tile */}
        <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-[#990011]/5 text-[#990011] dark:bg-[#FF6B6B]/10 dark:text-[#FF6B6B]">
          <CalendarDays size={16} />
          <span className="mt-1 text-xs font-black">
            {formatStartDate(classItem?.startDate)}
          </span>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
              {classItem?.className || "Lớp học"}
            </h3>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-[#2A2A2A] dark:text-gray-400">
              {formatTeacherPrice(classItem?.price, freeLabel, {
                locale: getCourseLocale(language),
              })}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(classItem?.schedule || []).map((slot, index) => (
              <span
                key={`${slot.dayOfWeek}-${slot.startTime}-${index}`}
                className="rounded-md border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:border-[#3F3F3F] dark:text-gray-300"
              >
                {t?.profile?.teacherProfile?.weekdays?.[
                  String(slot.dayOfWeek || "").toLowerCase()
                ] || slot.dayOfWeek}{" "}
                {slot.startTime}
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-500 dark:text-gray-400">
            <span
              className={`rounded-full border px-2 py-0.5 font-bold ${slotColor.bgColor} ${slotColor.textColor} ${slotColor.borderColor}`}
            >
              {t?.profile?.teacherProfile?.remainingSlots
                ?.replace("{{remaining}}", classItem?.remainingSlots ?? 0)
                ?.replace("{{capacity}}", capacity) ||
                `Còn ${classItem?.remainingSlots ?? 0}/${capacity} chỗ`}
            </span>

            <span className="inline-flex items-center gap-1">
              <Users size={12} />
              {t?.profile?.teacherProfile?.roomSize || "Sĩ số phòng"}: {enrolled}/{capacity}
            </span>

            {Array.isArray(classItem?.levels) && classItem.levels.length > 0 && (
              <span>
                {t?.profile?.teacherProfile?.level || "Trình độ"}:{" "}
                {classItem.levels.join(", ")}
              </span>
            )}

            <span>
              {t?.profile?.teacherProfile?.enrollmentDeadline || "Hạn tuyển sinh"}:
              {" "}
              {formatDate(classItem?.enrollmentEnd)}
            </span>

            <span>
              {t?.profile?.teacherProfile?.format || "Hình thức"}:
              {" "}
              {t?.profile?.teacherProfile?.onlineFormat || "Trực tuyến trên CatSpeak"}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center">
              {avatars.map((student, index) => (
                <div
                  key={student.accountId}
                  className={`h-7 w-7 overflow-hidden rounded-full border-2 border-white bg-slate-200 dark:border-[#1A1A1A] dark:bg-[#2A2A2A] ${
                    index > 0 ? "-ml-2" : ""
                  }`}
                  title={student.displayName}
                >
                  <SafeEnrollingAvatar
                    src={student.avatarUrl}
                    alt={student.displayName}
                    initial={(student.displayName || "H").slice(0, 1)}
                  />
                </div>
              ))}
              {extraStudents > 0 && (
                <span className="-ml-2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#990011] text-[9px] font-black text-white dark:border-[#1A1A1A] dark:bg-[#B20514]">
                  +{formatTeacherNumber(extraStudents)}
                </span>
              )}
            </div>

            {isOwnProfile ? (
              <div className="flex items-center gap-2">
                <Link
                  to={`/explore-courses/class/${classItem?.classId}`}
                  aria-label={t?.profile?.teacherProfile?.view || "Xem"}
                  className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:text-[#990011] dark:border-[#3F3F3F] dark:text-gray-300 dark:hover:text-[#FF6B6B]"
                >
                  <Eye size={15} />
                </Link>
                <Link
                  to={`/workspace/classes/edit-class/${classItem?.classId}`}
                  aria-label={t?.profile?.teacherProfile?.edit || "Sửa"}
                  className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:text-[#990011] dark:border-[#3F3F3F] dark:text-gray-300 dark:hover:text-[#FF6B6B]"
                >
                  <Pencil size={15} />
                </Link>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to={`/explore-courses/class/${classItem?.classId}`}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-[#3F3F3F] dark:text-gray-300 dark:hover:bg-[#222222]"
                >
                  {t?.profile?.teacherProfile?.viewDetail || "Xem chi tiết"}
                </Link>
                {isFull ? (
                  <span className="cursor-not-allowed rounded-xl bg-slate-200 px-3 py-1.5 text-xs font-bold text-slate-500 dark:bg-[#2A2A2A] dark:text-gray-400">
                    {t?.profile?.teacherProfile?.classFull || "Đã đầy chỗ"}
                  </span>
                ) : (
                  <Link
                    to={`/explore-courses/class/${classItem?.classId}/checkout`}
                    className="rounded-xl bg-[#990011] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#80000e] dark:bg-[#B20514]"
                  >
                    {t?.profile?.teacherProfile?.enrollNow || "Đăng ký ngay"}
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default TeacherEnrollingClassCard
