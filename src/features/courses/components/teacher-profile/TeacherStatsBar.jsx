import React from "react"
import { BookOpen, GraduationCap, Star, Trophy, Users } from "lucide-react"
import { formatRating } from "../../utils/teacherUtils"

const TeacherStatsBar = ({ teacher, t }) => {
  const reviewCount = Number(teacher?.reviewCount || 0)
  const rating = reviewCount > 0 ? formatRating(teacher?.rating) : "—"

  const stats = [
    {
      icon: Users,
      value: teacher?.studentCount ?? 0,
      label: t?.profile?.teacherProfile?.stats?.students || "Tổng số học viên",
    },
    {
      icon: BookOpen,
      value: teacher?.totalClassCount ?? 0,
      label: t?.profile?.teacherProfile?.stats?.classes || "Tổng lớp học",
    },
    {
      icon: Trophy,
      value:
        Number(teacher?.yearsOfExperience || 0) > 0
          ? `${teacher.yearsOfExperience} ${t?.profile?.teacherProfile?.yearsUnit || "năm"}`
          : "—",
      label:
        t?.profile?.teacherProfile?.stats?.experience || "Kinh nghiệm giảng dạy",
    },
    {
      icon: Star,
      value: rating,
      label: t?.profile?.teacherProfile?.stats?.rating || "Rating trung bình",
    },
    {
      icon: GraduationCap,
      value: teacher?.openEnrollmentClassCount ?? 0,
      label:
        t?.profile?.teacherProfile?.stats?.enrolling ||
        "Lớp đang tuyển sinh",
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-x-1 gap-y-4 pt-5 sm:grid-cols-3 md:grid-cols-5">
      {stats.map((stat) => {
        const Icon = stat.icon
        return (
          <div
            key={stat.label}
            className="flex flex-col items-center justify-center px-2 text-center"
          >
            <div className="flex items-center gap-1.5 text-lg font-black text-slate-900 dark:text-white sm:text-xl">
              <Icon
                size={17}
                className="shrink-0 text-[#990011] dark:text-[#FF6B6B]"
              />
              <span>{stat.value}</span>
            </div>
            <div className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-gray-400">
              {stat.label}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default TeacherStatsBar
