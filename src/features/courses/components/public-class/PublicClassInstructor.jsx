import React, { useState } from "react"
import { useNavigate } from "react-router-dom"
import { BadgeCheck, Briefcase } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getSafeMediaUrl } from "../../utils/courseUtils"
import { getTeacherSlugOrId } from "../../utils/teacherUtils"
import { parseLanguages, getExperienceBadgeText } from "@/features/landing/utils/instructorUtils"

const PublicClassInstructor = ({ classData }) => {
  const navigate = useNavigate()
  const { t, language } = useLanguage()
  const c = t.courses || {}
  const pc = c.publicClass || {}

  const teacher = classData?.teacher || {}
  const teacherName =
    teacher.fullName ||
    teacher.name ||
    teacher.title ||
    c.defaultInstructor ||
    "CatSpeak Instructor"
  const teacherTitle = teacher.title || ""
  const teacherSlugOrId = getTeacherSlugOrId(teacher)
  const teacherAvatar = getSafeMediaUrl(
    teacher.avatar || teacher.avatarImageUrl || teacher.avatarUrl,
  )
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null)
  const avatarError = Boolean(teacherAvatar) && failedAvatarUrl === teacherAvatar
  const teacherBio =
    teacher.introduction ||
    teacher.description ||
    pc.defaultTeacherBio ||
    "Giảng viên giàu kinh nghiệm huấn luyện giao tiếp phản xạ ngôn ngữ chuẩn quốc tế. Hơn 8 năm kinh nghiệm giảng dạy cho các doanh nghiệp và học viên trên toàn quốc."
  const experienceBadge = getExperienceBadgeText(
    parseLanguages(
      teacher.teachLanguages ?? teacher.languagesTeach ?? teacher.languages,
    ),
    t,
    language || "vi",
  )

  return (
    <div id="instructor" className="scroll-mt-24">
      <h2 className="text-lg sm:text-xl font-bold text-slate-950 dark:text-white tracking-tight mb-3">
        {pc.instructorTitle || "Thông tin giảng viên"}
      </h2>

      <div className="border border-border dark:border-[#3F3F3F] rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col gap-4 bg-gradient-to-br from-white via-white/80 to-rose-100/30 dark:from-[#1A1A1A] dark:via-[#1A1A1A] dark:to-rose-950/20">
        {/* Avatar + Teacher Info (Clickable Block) */}
        <div
          className="group cursor-pointer flex flex-col sm:flex-row items-start sm:items-center gap-5 sm:gap-6 w-fit transition-all duration-200"
          onClick={() => {
            if (teacherSlugOrId) {
              const basePath = window.location.pathname.startsWith("/workspace")
                ? "/workspace"
                : ""
              navigate(
                `${basePath}/explore/teachers/${encodeURIComponent(String(teacherSlugOrId))}`,
              )
            }
          }}
        >
          {/* Avatar */}
          <div className="shrink-0">
            {teacherAvatar && !avatarError ? (
              <img
                src={teacherAvatar}
                alt={teacherName}
                onError={() => setFailedAvatarUrl(teacherAvatar)}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover shadow-md transition-transform duration-200 group-hover:scale-105"
              />
            ) : (
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-br from-[#b20a1c] to-rose-700 text-white font-bold text-2xl sm:text-3xl flex items-center justify-center shadow-md transition-transform duration-200 group-hover:scale-105">
                {teacherName.charAt(0).toUpperCase()}
              </div>
            )}
          </div>

          {/* Teacher Name & Title */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-[#b20a1c] dark:text-[#FF6B6B] group-hover:text-cath-red-700 dark:group-hover:text-[#FF6B6B] transition-colors tracking-wider mb-1">
              <BadgeCheck size={20} />
              {pc.verifiedTeacher || "Giảng viên được xác minh bởi Catspeak"}
            </div>
            <h3 className="font-bold text-slate-900 dark:text-white group-hover:text-cath-red-700 dark:group-hover:text-[#FF6B6B] transition-colors leading-tight">
              {teacherName}
            </h3>
            {(teacherTitle || experienceBadge) && (
              <div className="flex flex-wrap items-center gap-2">
                {teacherTitle && (
                  <p className="text-xs font-semibold text-slate-500 dark:text-gray-400 group-hover:text-cath-red-700 dark:group-hover:text-[#FF6B6B] transition-colors">
                    {teacherTitle}
                  </p>
                )}
                {experienceBadge && (
                  <span className="inline-flex w-fit items-center gap-1 bg-slate-100 dark:bg-[#2A2A2A] text-slate-600 dark:text-gray-300 border border-slate-200 dark:border-[#3F3F3F] text-xs font-semibold px-2.5 py-1 rounded-full">
                    <Briefcase size={12} />
                    {experienceBadge}
                  </span>
                )}
              </div>
            )}
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed text-justify">
              {teacherBio}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default PublicClassInstructor
