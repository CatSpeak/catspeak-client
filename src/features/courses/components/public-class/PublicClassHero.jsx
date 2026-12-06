import React, { useState } from "react"
import { useNavigate } from "react-router-dom"
import { ShieldCheck, Share2, Check, ArrowLeft, BadgeCheck } from "lucide-react"
import {
  getSafeMediaUrl,
  defaultCourseThumbnail,
} from "../../utils/courseUtils"
import { useLanguage } from "@/shared/context/LanguageContext"
import { copyShareLink } from "@/shared/utils/shareUtils"
import { getLocalizedLanguageName } from "../../data/courseFormOptions"
import { getTeacherSlugOrId } from "../../utils/teacherUtils"

const PublicClassHero = ({
  classData,
  isEnrolled,
  enrolledInCourse,
  isEnrolling,
  isUpcoming,
  enrollmentIssue,
  onEnroll,
  onBack,
}) => {
  const navigate = useNavigate()
  const { t } = useLanguage()
  const c = t.courses || {}
  const pc = c.publicClass || {}
  const [linkCopied, setLinkCopied] = useState(false)

  const teacher = classData?.teacher || {}
  const teacherName =
    teacher.fullName ||
    teacher.name ||
    teacher.title ||
    c.defaultInstructor ||
    "CatSpeak Instructor"
  const teacherSlugOrId = getTeacherSlugOrId(teacher)
  const teacherAvatar = getSafeMediaUrl(
    teacher.avatar || teacher.avatarImageUrl,
  )
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null)
  const avatarError = Boolean(teacherAvatar) && failedAvatarUrl === teacherAvatar
  const bgThumbnailUrl =
    getSafeMediaUrl(classData?.thumbnailUrl) || defaultCourseThumbnail
  const [bgSrc, setBgSrc] = useState(bgThumbnailUrl)

  React.useEffect(() => {
    setBgSrc(bgThumbnailUrl)
  }, [bgThumbnailUrl])

  return (
    <section className="relative bg-slate-950 text-white overflow-hidden min-h-[360px] sm:min-h-[420px] lg:min-h-[460px] flex flex-col justify-between pt-4 pb-12 sm:pb-14 border-b border-slate-800 dark:border-[#3F3F3F]">
      {/* Full-Vibrancy Thumbnail Background Image */}
      <img
        src={bgSrc}
        alt=""
        aria-hidden="true"
        onError={() => {
          if (bgSrc !== defaultCourseThumbnail) setBgSrc(defaultCourseThumbnail)
        }}
        className="absolute inset-0 h-full w-full object-cover opacity-85 transition-all duration-700"
        loading="lazy"
        decoding="async"
      />

      {/* Lightweight Scrim Overlays */}
      <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/60 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/50 to-transparent" />

      {/* Top Bar with Return Back Button */}
      {onBack && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full pt-2 pb-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900/80 hover:bg-slate-800 dark:bg-black/60 dark:hover:bg-black/80 text-slate-200 hover:text-white border border-slate-700/80 dark:border-slate-600 backdrop-blur-md text-xs sm:text-sm font-semibold transition-all duration-200 group cursor-pointer shadow-md hover:shadow-lg"
          >
            <ArrowLeft
              size={16}
              className="transition-transform duration-200 text-slate-300"
            />
            <span>{pc.back || t.back || t.common?.back || "Quay lại"}</span>
          </button>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full pt-3 sm:pt-4">
        <div className="max-w-4xl flex flex-col gap-4">
          {/* Top Tags */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="bg-green-600 text-white px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-sm text-[11px]">
              {pc.onlineBadge || "Lớp Học Trực Tuyến"}
            </span>
            {isUpcoming && (
              <span className="bg-indigo-600 text-white px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-sm text-[11px]">
                {pc.upcomingLabel || c.upcomingStatus || "Sắp diễn ra"}
              </span>
            )}
            {classData?.language && (
              <span className="bg-slate-900/90 text-white border border-slate-700/80 backdrop-blur-md px-2.5 py-0.5 rounded-full font-medium text-[11px] uppercase">
                {getLocalizedLanguageName(classData.language, t) ||
                  classData.language}
              </span>
            )}
          </div>

          {/* Title */}
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white leading-tight tracking-tight drop-shadow-md">
            {classData?.title ||
              classData?.name ||
              pc.defaultTitle ||
              "Chi Tiết Lớp Học CatSpeak"}
          </h1>

          {/* Instructor Badge */}
          <div
            className="group cursor-pointer inline-flex items-center gap-3 pt-1 w-fit transition-all duration-200"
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
            {teacherAvatar && !avatarError ? (
              <img
                src={teacherAvatar}
                alt={teacherName}
                onError={() => setFailedAvatarUrl(teacherAvatar)}
                className="w-10 h-10 rounded-full object-cover shadow-md transition-transform duration-200 group-hover:scale-105"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-[#b20a1c] text-white flex items-center justify-center font-bold text-base ring-2 ring-rose-400/40 transition-transform duration-200 group-hover:scale-105">
                {teacherName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex flex-col">
              <div className="flex items-center gap-1 text-xs text-slate-300 group-hover:text-cath-red-700 dark:group-hover:text-[#FF6B6B] font-medium transition-colors">
                {c.instructorLabel || pc.instructorLabel || "Giảng viên"}
                <BadgeCheck size={13} className="text-rose-400 group-hover:text-cath-red-700 dark:group-hover:text-[#FF6B6B] transition-colors inline" />
              </div>
              <span className="text-white font-bold text-sm sm:text-base group-hover:text-cath-red-700 dark:group-hover:text-[#FF6B6B] transition-colors">
                {teacherName}
              </span>
            </div>
          </div>

          {/* Primary Action Buttons Bar */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-2 sm:pt-3">
            {isEnrolled ? (
              <button
                type="button"
                onClick={onEnroll}
                className="h-10 sm:h-11 px-5 sm:px-6 rounded-full bg-[#b20a1c] hover:bg-[#960817] dark:bg-[#b20a1c] dark:hover:bg-[#c9182b] text-white font-bold shadow-lg shadow-[#b20a1c]/40 transition-all transform hover:-translate-y-0.5 inline-flex items-center justify-center gap-2 text-sm cursor-pointer"
              >
                {c.enterClass || pc.enterClass || "Vào Lớp Học"}
              </button>
            ) : enrolledInCourse ? (
              <button
                type="button"
                disabled
                className="h-10 sm:h-11 px-5 sm:px-6 rounded-full bg-slate-800 text-slate-400 font-bold inline-flex items-center justify-center gap-2 text-sm cursor-not-allowed"
              >
                {pc.alreadyEnrolledInCourse || "Đã đăng ký khóa này"}
              </button>
            ) : isUpcoming ? (
              <button
                type="button"
                disabled
                className="h-10 sm:h-11 px-5 sm:px-6 rounded-full bg-[#b20a1c] text-white font-bold inline-flex items-center justify-center gap-2 text-sm cursor-not-allowed opacity-90 shadow-md"
              >
                {pc.upcomingLabel || c.upcomingStatus || "Sắp diễn ra"}
              </button>
            ) : enrollmentIssue === "full" ? (
              <button
                type="button"
                disabled
                className="h-10 sm:h-11 px-5 sm:px-6 rounded-full bg-slate-800 text-slate-400 font-bold inline-flex items-center justify-center gap-2 text-sm cursor-not-allowed"
              >
                {pc.classFull || "Đã đủ học viên"}
              </button>
            ) : enrollmentIssue === "closed" ? (
              <button
                type="button"
                disabled
                className="h-10 sm:h-11 px-5 sm:px-6 rounded-full bg-slate-800 text-slate-400 font-bold inline-flex items-center justify-center gap-2 text-sm cursor-not-allowed"
              >
                {pc.enrollmentClosed || "Đã đóng đăng ký"}
              </button>
            ) : enrollmentIssue === "started" ? (
              <button
                type="button"
                disabled
                className="h-10 sm:h-11 px-5 sm:px-6 rounded-full bg-slate-800 text-slate-400 font-bold inline-flex items-center justify-center gap-2 text-sm cursor-not-allowed"
              >
                {pc.enrollmentClosed || c.studentCourseDetail?.enrollmentClosed || "Đã đóng đăng ký"}
              </button>
            ) : (
              <button
                type="button"
                onClick={onEnroll}
                disabled={isEnrolling}
                className="h-10 sm:h-11 px-5 sm:px-6 rounded-full bg-[#b20a1c] hover:bg-[#960817] dark:bg-[#b20a1c] dark:hover:bg-[#c9182b] disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold shadow-lg shadow-[#b20a1c]/40 transition-all transform hover:-translate-y-0.5 inline-flex items-center justify-center gap-2 text-sm cursor-pointer"
              >
                {isEnrolling
                  ? pc.processing || "Đang xử lý..."
                  : c.enrollNow || pc.enrollNow || "Đăng ký tham gia"}
              </button>
            )}

            <button
              type="button"
              onClick={async () => {
                const shareUrl = `${window.location.origin}/explore-courses/class/${classData?.id || classData?._id}`
                await copyShareLink({
                  url: shareUrl,
                  successMessage: c.classDetail?.linkCopied || "Link copied!",
                  errorMessage:
                    c.classDetail?.linkCopyFailed || "Failed to copy link",
                })
                setLinkCopied(true)
                setTimeout(() => setLinkCopied(false), 2000)
              }}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full shrink-0 bg-slate-900/80 hover:bg-slate-800 dark:bg-black/60 dark:hover:bg-black/80 text-slate-200 border border-slate-700/80 dark:border-slate-600 inline-flex items-center justify-center transition-colors backdrop-blur-md cursor-pointer shadow-md"
              title={pc.shareClass || "Chia sẻ lớp học"}
            >
              {linkCopied ? <Check size={18} /> : <Share2 size={18} />}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

export default PublicClassHero
