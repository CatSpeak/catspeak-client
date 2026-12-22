import React, { useContext, useState } from "react"
import { useParams, useLocation, Link } from "react-router-dom"
import { useDispatch } from "react-redux"
import {
  ChevronRight,
  ArrowLeft,
  ShieldCheck,
  Star,
  Trophy,
  BookOpen,
  MessageSquare,
  UserPlus,
  Check,
  Award,
  GraduationCap,
  MapPin,
  Quote,
} from "lucide-react"
import toast from "react-hot-toast"
import { useAuth } from "@/features/auth"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import AuthModalContext from "@/shared/context/AuthModalContext"
import { useGetExploreTeacherCompetencyQuery } from "@/store/api/exploreTeachersApi"
import {
  useGetConnectionStatusQuery,
  useFollowUserMutation,
  useUnfollowUserMutation,
} from "@/store/api/social/friendshipApi"
import { openWidget } from "@/store/slices/messageWidgetSlice"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import TeacherReviewsModal from "../components/TeacherReviewsModal"
import { getTeacherTagLabel } from "../constants/teacherEvaluation"
import {
  getTeacherInitials,
  getTeacherHeadline,
  formatRating,
  formatTeacherNumber,
} from "../utils/teacherUtils"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"

/**
 * Trang Hồ sơ Năng lực Chuyên sâu của Giảng viên (EX-GV-03, Ticket 09)
 */
const TeacherCompetencyPage = () => {
  const { slugOrId } = useParams()
  const location = useLocation()
  const dispatch = useDispatch()
  const { t } = useLanguage()
  const { formatDate } = useTimezone()
  const { user: authUser, isAuthenticated } = useAuth()
  const authModalCtx = useContext(AuthModalContext)

  // ─── Query Hook: Competency Detail ───
  const {
    data: teacher,
    isLoading,
    isError,
    refetch,
  } = useGetExploreTeacherCompetencyQuery(slugOrId, {
    skip: !slugOrId,
  })

  const teacherAccountId = teacher?.accountId

  // ─── Connection / Follow Status ───
  const isOwnProfile =
    isAuthenticated &&
    (authUser?.accountId === teacherAccountId ||
      authUser?.id === teacherAccountId)

  const { data: statusResponse } = useGetConnectionStatusQuery(
    teacherAccountId,
    {
      skip: !isAuthenticated || !teacherAccountId || isOwnProfile,
      refetchOnFocus: true,
      refetchOnReconnect: true,
    }
  )
  const connectionStatus =
    statusResponse?.data !== undefined ? statusResponse.data : statusResponse
  const isFollowing = connectionStatus?.isFollowing || false

  const [followUser, { isLoading: isFollowLoading }] = useFollowUserMutation()
  const [unfollowUser, { isLoading: isUnfollowLoading }] =
    useUnfollowUserMutation()
  const isFollowActionPending = isFollowLoading || isUnfollowLoading

  // Unfollow Modal & Reviews Modal States
  const [isUnfollowModalOpen, setIsUnfollowModalOpen] = useState(false)
  const [isReviewsModalOpen, setIsReviewsModalOpen] = useState(false)
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null)

  // ─── Action Handlers ───
  const handleMessageClick = () => {
    if (!isAuthenticated) {
      authModalCtx?.openAuthModal?.("login", location.pathname)
      return
    }
    dispatch(openWidget())
  }

  const handleFollowClick = async () => {
    if (!isAuthenticated) {
      authModalCtx?.openAuthModal?.("login", location.pathname)
      return
    }
    if (isOwnProfile || !teacherAccountId || isFollowActionPending) return

    if (isFollowing) {
      setIsUnfollowModalOpen(true)
    } else {
      try {
        await followUser(teacherAccountId).unwrap()
        toast.success(t.courses?.followSuccess || "Đã theo dõi giảng viên")
      } catch {
        toast.error(
          t.courses?.errorOccurred || "Không thể thực hiện hành động này"
        )
      }
    }
  }

  const handleConfirmUnfollow = async () => {
    if (!teacherAccountId || isFollowActionPending) return
    try {
      await unfollowUser(teacherAccountId).unwrap()
      setIsUnfollowModalOpen(false)
      toast.success(t.courses?.unfollowSuccess || "Đã hủy theo dõi")
    } catch {
      toast.error(t.courses?.errorOccurred || "Không thể hủy theo dõi")
    }
  }

  // ─── Loading Skeleton ───
  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#121212] py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto flex flex-col gap-6 animate-pulse">
          <div className="h-4 w-48 bg-slate-200 dark:bg-[#2A2A2A] rounded" />
          <div className="h-44 bg-white dark:bg-[#1A1A1A] rounded-2xl border border-slate-200 dark:border-[#3F3F3F]" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 flex flex-col gap-6">
              <div className="h-48 bg-white dark:bg-[#1A1A1A] rounded-2xl border border-slate-200 dark:border-[#3F3F3F]" />
              <div className="h-56 bg-white dark:bg-[#1A1A1A] rounded-2xl border border-slate-200 dark:border-[#3F3F3F]" />
            </div>
            <div className="lg:col-span-4 h-96 bg-white dark:bg-[#1A1A1A] rounded-2xl border border-slate-200 dark:border-[#3F3F3F]" />
          </div>
        </div>
      </div>
    )
  }

  // ─── Error / Not Found ───
  if (isError || !teacher) {
    return (
      <div className="min-h-[70vh] bg-[#F8F9FA] dark:bg-[#121212] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white dark:bg-[#1A1A1A] rounded-2xl border border-slate-200 dark:border-[#3F3F3F] p-8 text-center shadow-sm">
          <div className="w-16 h-16 rounded-full bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-[#FF6B6B] flex items-center justify-center mx-auto mb-4 text-2xl font-bold">
            !
          </div>
          <h2 className="text-xl font-black text-slate-900 dark:text-white mb-2">
            {t.courses?.teacherNotFound || "Không tìm thấy giảng viên"}
          </h2>
          <p className="text-sm text-slate-500 dark:text-gray-400 mb-6">
            {t.courses?.teacherNotFoundDesc ||
              "Hồ sơ năng lực bạn đang tìm kiếm không tồn tại hoặc đã ngừng hoạt động."}
          </p>
          <div className="flex gap-3 justify-center">
            <button
              type="button"
              onClick={() => refetch()}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-[#3F3F3F] text-slate-700 dark:text-gray-300 text-xs font-bold hover:bg-slate-50 dark:hover:bg-[#222222] cursor-pointer"
            >
              Thử lại
            </button>
            <Link
              to="/explore-courses"
              className="px-5 py-2 rounded-xl bg-[#990011] hover:bg-[#80000e] dark:bg-[#B20514] dark:hover:bg-[#990011] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              {t.courses?.backToExplore || "Khám phá khóa học"}
            </Link>
          </div>
        </div>
      </div>
    )
  }

  // Teacher fields
  const fullName = teacher.fullName || "Giảng viên"
  const safeAvatarUrl = getSafeMediaUrl(teacher.avatarUrl)
  const avatarError = Boolean(safeAvatarUrl) && failedAvatarUrl === safeAvatarUrl
  const initials = getTeacherInitials(fullName)
  const headline = getTeacherHeadline(
    teacher,
    t.courses?.student?.defaultTeacherHeadline ||
      t.courses?.defaultTeacherHeadline ||
      "Giảng viên ngôn ngữ",
    t.courses?.student?.teacherLanguageHeadline || "Giảng viên {{languages}}",
    t.courses?.student?.languages,
  )
  const ratingValue = formatRating(teacher.rating)
  const numericRating = Number(teacher.rating) || 0
  const reviewCount = teacher.reviewCount || 0
  const activeClassCount = teacher.activeClassCount ?? 0
  const yearsOfExperience = Number(teacher.yearsOfExperience) || 0
  const lastUpdatedDisplay = teacher.lastUpdatedAt
    ? formatDate(teacher.lastUpdatedAt)
    : null
  const teachingMotto = teacher.teachingMotto
  const introduction = teacher.introduction
  const certificates = teacher.certificates || []
  const education = teacher.education || []
  const experience = teacher.experience || []
  const teachingMethods = teacher.teachingMethods
  const starDistribution = teacher.starDistribution || {}
  const featuredReviews = teacher.featuredReviews || []
  const totalReviewsCount = reviewCount || 1

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#121212] pb-16">
      {/* ─── Breadcrumbs & Back Bar ─── */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 select-none">
          {/* Breadcrumb Path */}
          <nav className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-gray-400 overflow-hidden">
            <Link
              to="/"
              className="hover:text-slate-900 dark:hover:text-white transition-colors shrink-0"
            >
              {t.courses?.home || "Trang chủ"}
            </Link>
            <ChevronRight size={13} className="text-slate-400 shrink-0" />
            <Link
              to="/explore-courses?type=teachers"
              className="hover:text-slate-900 dark:hover:text-white transition-colors shrink-0"
            >
              {t.courses?.student?.tabTeachers || "Giảng viên"}
            </Link>
            <ChevronRight size={13} className="text-slate-400 shrink-0" />
            <Link
              to={`/explore/teachers/${encodeURIComponent(slugOrId)}`}
              className="hover:text-slate-900 dark:hover:text-white transition-colors truncate"
            >
              {fullName}
            </Link>
            <ChevronRight size={13} className="text-slate-400 shrink-0" />
            <span className="font-bold text-[#990011] dark:text-[#FF6B6B] shrink-0">
              {t.courses?.competencyProfile || "Hồ sơ năng lực"}
            </span>
          </nav>

          {/* Back button */}
          <Link
            to={`/explore/teachers/${encodeURIComponent(slugOrId)}`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-gray-300 hover:text-[#990011] dark:hover:text-[#FF6B6B] transition-colors shrink-0"
          >
            <ArrowLeft size={14} />
            <span>
              {t.courses?.backToTeacherProfile || "Quay lại trang giảng viên"}
            </span>
          </Link>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col gap-6">
        {/* ─── Compact Teacher Identity Header Card ─── */}
        <div className="bg-white dark:bg-[#1A1A1A] rounded-2xl border border-slate-200/90 dark:border-[#3F3F3F] shadow-sm p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          {/* Avatar + Identity + Stats */}
          <div className="flex items-center gap-4 min-w-0">
            {/* Avatar 72x72 */}
            <div className="relative w-16 h-16 sm:w-18 sm:h-18 rounded-full overflow-hidden bg-slate-100 dark:bg-[#222222] border border-slate-200 dark:border-[#3F3F3F] shadow-sm shrink-0 flex items-center justify-center select-none">
              {safeAvatarUrl && !avatarError ? (
                <img
                  src={safeAvatarUrl}
                  alt={fullName}
                  onError={() => setFailedAvatarUrl(safeAvatarUrl)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#990011] to-[#66000B] text-white font-black text-xl flex items-center justify-center">
                  {initials}
                </div>
              )}
            </div>

            {/* Name + Verified Badge + Stats line */}
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white truncate">
                  {fullName}
                </h1>
                {Boolean(teacher.isVerified) && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-gray-400 select-none">
                    <ShieldCheck
                      size={13}
                      className="shrink-0 text-slate-400 dark:text-gray-500"
                      aria-hidden="true"
                    />
                    <span>
                      {t.courses?.student?.verifiedBadge ||
                        t.courses?.verifiedBadge ||
                        "Đã xác minh danh tính"}
                    </span>
                  </span>
                )}
              </div>

              {/* Headline */}
              <div className="text-xs text-slate-600 dark:text-neutral-300 truncate font-medium">
                {headline}
              </div>

              {/* Stats Bar */}
              <div className="flex items-center gap-3 text-xs font-semibold text-slate-700 dark:text-gray-300 pt-1">
                <div className="flex items-center gap-1">
                  <Star size={13} className="text-amber-400 fill-amber-400" />
                  <span>{ratingValue}</span>
                  <span className="text-slate-600 dark:text-neutral-300 font-normal">
                    ({formatTeacherNumber(reviewCount)})
                  </span>
                </div>

                {yearsOfExperience > 0 && (
                  <>
                    <span className="text-slate-200 dark:text-gray-700">│</span>

                    <div className="flex items-center gap-1 text-slate-700 dark:text-gray-300">
                      <Trophy size={13} className="text-amber-500" />
                      <span>
                        {(t.courses?.yearsExp || "{{count}} Năm KN").replace(
                          "{{count}}",
                          yearsOfExperience
                        )}
                      </span>
                    </div>
                  </>
                )}

                <span className="text-slate-200 dark:text-gray-700">│</span>

                <div className="flex items-center gap-1 text-slate-700 dark:text-gray-300">
                  <BookOpen size={13} className="text-blue-600 dark:text-blue-400" />
                  <span>
                    {(t.courses?.openClassesCount || "{{count}} lớp đang mở").replace(
                      "{{count}}",
                      activeClassCount
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          {!isOwnProfile && (
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleMessageClick}
                className="px-4 py-2 rounded-xl border border-[#990011] dark:border-[#FF6B6B] text-[#990011] dark:text-[#FF6B6B] hover:bg-[#990011]/5 dark:hover:bg-red-950/30 transition-colors font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-[0.98]"
              >
                <MessageSquare size={14} />
                <span>{t.courses?.sendMessage || "Nhắn tin"}</span>
              </button>

              <button
                type="button"
                onClick={handleFollowClick}
                disabled={isFollowActionPending}
                className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-sm transition-all active:scale-[0.98] ${isFollowing
                    ? "bg-slate-50 dark:bg-[#222222] border border-slate-300 dark:border-[#3F3F3F] text-slate-700 dark:text-gray-300 hover:bg-slate-100 dark:hover:bg-[#2A2A2A]"
                    : "bg-[#990011] hover:bg-[#80000e] dark:bg-[#B20514] dark:hover:bg-[#990011] text-white"
                  }`}
              >
                {isFollowing ? (
                  <>
                    <Check size={14} className="text-emerald-600 dark:text-emerald-400 stroke-[2.5]" />
                    <span>{t.courses?.following || "Đang theo dõi"}</span>
                  </>
                ) : (
                  <>
                    <UserPlus size={14} />
                    <span>{t.courses?.follow || "Theo dõi"}</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* ─── Main 2-Column Layout (Main Content + Sticky Reviews Sidebar) ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* ─── Left Column (8 cols): Competency Sections ─── */}
          <div className="lg:col-span-8 flex flex-col gap-6">
            {/* 1. Teaching Motto */}
            {teachingMotto && (
              <div className="p-6 rounded-2xl bg-gradient-to-r from-red-50/70 via-amber-50/40 to-slate-50 dark:from-red-950/30 dark:via-amber-950/20 dark:to-[#1A1A1A] border border-red-100/80 dark:border-red-900/40 shadow-sm relative overflow-hidden">
                <Quote
                  size={48}
                  className="absolute -bottom-2 -right-2 text-[#990011]/10 dark:text-[#FF6B6B]/10 pointer-events-none"
                />
                <div className="relative z-10 flex flex-col gap-2">
                  <span className="text-[11px] font-bold text-[#990011] dark:text-[#FF6B6B] uppercase tracking-wider">
                    {t.courses?.teachingMottoTitle || "Triết lý giảng dạy"}
                  </span>
                  <blockquote className="text-base sm:text-lg font-bold text-slate-900 dark:text-white italic leading-snug">
                    "{teachingMotto}"
                  </blockquote>
                </div>
              </div>
            )}

            {/* 2. Introduction ("Giới thiệu bản thân") */}
            {introduction && (
              <div className="bg-white dark:bg-[#1A1A1A] rounded-2xl border border-slate-200/90 dark:border-[#3F3F3F] shadow-sm p-6 sm:p-7 flex flex-col gap-4">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#990011] dark:bg-[#FF6B6B] shrink-0" />
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {t.courses?.aboutMe || "Giới thiệu bản thân"}
                  </h2>
                </div>

                <div className="text-sm text-slate-600 dark:text-gray-300 leading-relaxed space-y-3 whitespace-pre-line">
                  {introduction}
                </div>

                {lastUpdatedDisplay && (
                  <div className="pt-3 border-t border-slate-100 dark:border-[#2E2E2E] text-xs text-slate-600 dark:text-neutral-300 font-medium">
                    {(t.courses?.lastUpdated || "Cập nhật lần cuối: {{time}}").replace(
                      "{{time}}",
                      lastUpdatedDisplay
                    )}
                  </div>
                )}
              </div>
            )}

            {/* 3. Certificates & Credentials ("Chứng chỉ & Bằng cấp") */}
            {certificates.length > 0 && (
              <div className="bg-white dark:bg-[#1A1A1A] rounded-2xl border border-slate-200/90 dark:border-[#3F3F3F] shadow-sm p-6 sm:p-7 flex flex-col gap-5">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#990011] dark:bg-[#FF6B6B] shrink-0" />
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {t.courses?.certificatesCredentials ||
                      "Chứng chỉ & Bằng cấp"}
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {certificates.map((cert, index) => (
                    <div
                      key={index}
                      className="p-4 rounded-xl bg-slate-50/70 dark:bg-[#222222] border border-slate-100 dark:border-[#333333] hover:border-slate-200 dark:hover:border-slate-700 transition-all flex flex-col gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Award size={18} className="text-amber-500 shrink-0" />
                          <h3 className="font-extrabold text-slate-900 dark:text-white text-sm">
                            {cert.name}
                          </h3>
                        </div>
                        {cert.issuedYear && (
                          <span className="text-[11px] font-bold text-slate-600 dark:text-neutral-300 shrink-0">
                            {cert.issuedYear}
                          </span>
                        )}
                      </div>

                      {cert.scoreDetails && (
                        <div className="text-xs font-semibold text-slate-700 dark:text-gray-200 bg-white/80 dark:bg-[#2A2A2A] px-2.5 py-1 rounded-md border border-slate-100 dark:border-[#3F3F3F]">
                          {cert.scoreDetails}
                        </div>
                      )}

                      {cert.issuedBy && (
                        <div className="text-[11px] text-slate-500 dark:text-gray-400 font-medium">
                          Cấp bởi: {cert.issuedBy}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. Education ("Học vấn") */}
            {education.length > 0 && (
              <div className="bg-white dark:bg-[#1A1A1A] rounded-2xl border border-slate-200/90 dark:border-[#3F3F3F] shadow-sm p-6 sm:p-7 flex flex-col gap-5">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#990011] dark:bg-[#FF6B6B] shrink-0" />
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {t.courses?.educationTitle || "Học vấn"}
                  </h2>
                </div>

                <div className="flex flex-col gap-4">
                  {education.map((edu, index) => (
                    <div
                      key={index}
                      className="p-4 rounded-xl bg-slate-50/70 dark:bg-[#222222] border border-slate-100 dark:border-[#333333] flex items-start gap-3.5"
                    >
                      <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                        <GraduationCap size={20} />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <h3 className="font-extrabold text-slate-900 dark:text-white text-sm">
                            {edu.school}
                          </h3>
                          {edu.period && (
                            <span className="text-xs text-slate-600 dark:text-neutral-300 font-medium">
                              Niên khóa: {edu.period}
                            </span>
                          )}
                        </div>

                        {edu.major && (
                          <div className="text-xs font-medium text-slate-700 dark:text-gray-300 mt-0.5">
                            {edu.major}
                          </div>
                        )}

                        {edu.degreeGrade && (
                          <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 inline-block px-2 py-0.5 rounded mt-2">
                            {edu.degreeGrade}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 5. Experience Timeline ("Kinh nghiệm giảng dạy") */}
            {experience.length > 0 && (
              <div className="bg-white dark:bg-[#1A1A1A] rounded-2xl border border-slate-200/90 dark:border-[#3F3F3F] shadow-sm p-6 sm:p-7 flex flex-col gap-5">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#990011] dark:bg-[#FF6B6B] shrink-0" />
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {t.courses?.teachingExpTitle || "Kinh nghiệm giảng dạy"}
                  </h2>
                </div>

                <div className="relative pl-6 sm:pl-8 border-l-2 border-slate-100 dark:border-[#3F3F3F] space-y-6">
                  {experience.map((exp, index) => {
                    const isCurrent =
                      exp.isCurrent ||
                      (exp.period && /nay|present|hiện/i.test(exp.period))

                    return (
                      <div key={index} className="relative">
                        {/* Dot indicator on timeline */}
                        <span
                          className={`absolute -left-[31px] sm:-left-[39px] top-1.5 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-[#1A1A1A] shadow-sm ${isCurrent
                              ? "bg-emerald-500 ring-4 ring-emerald-100 dark:ring-emerald-950/50"
                              : "bg-slate-300 dark:bg-gray-600"
                            }`}
                        />

                        {/* Experience item details */}
                        <div className="flex flex-col gap-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <h3 className="font-extrabold text-slate-900 dark:text-white text-sm">
                              {exp.role} ·{" "}
                              <span className="text-slate-600 dark:text-gray-300 font-semibold">
                                {exp.organization}
                              </span>
                            </h3>

                            {/* Period Badge */}
                            {exp.period && (
                              <span
                                className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${isCurrent
                                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50"
                                    : "bg-slate-100 dark:bg-[#2A2A2A] text-slate-600 dark:text-gray-300"
                                  }`}
                              >
                                {exp.period}
                                {exp.yearsCount ? ` · ${exp.yearsCount} năm` : ""}
                              </span>
                            )}
                          </div>

                          {/* Location */}
                          {exp.location && (
                            <div className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-neutral-300">
                              <MapPin size={11} />
                              <span>{exp.location}</span>
                            </div>
                          )}

                          {/* Description */}
                          {exp.description && (
                            <p className="text-xs text-slate-600 dark:text-gray-300 leading-relaxed mt-1">
                              {exp.description}
                            </p>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* 6. Teaching Methods ("Phương pháp giảng dạy") */}
            {teachingMethods &&
              (teachingMethods.tags?.length > 0 ||
                teachingMethods.description) && (
                <div className="bg-white dark:bg-[#1A1A1A] rounded-2xl border border-slate-200/90 dark:border-[#3F3F3F] shadow-sm p-6 sm:p-7 flex flex-col gap-4">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#990011] dark:bg-[#FF6B6B] shrink-0" />
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                      {t.courses?.teachingMethodsTitle ||
                        "Phương pháp giảng dạy"}
                    </h2>
                  </div>

                  {/* Keyword tags */}
                  {Array.isArray(teachingMethods.tags) &&
                    teachingMethods.tags.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {teachingMethods.tags.map((tag, i) => (
                          <span
                            key={i}
                            className="px-3 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 text-[#990011] dark:text-[#FF6B6B] text-xs font-bold border border-red-100/80 dark:border-red-900/40"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                  {/* Method Description text */}
                  {teachingMethods.description && (
                    <div className="text-sm text-slate-600 dark:text-gray-300 leading-relaxed space-y-3 whitespace-pre-line pt-2">
                      {teachingMethods.description}
                    </div>
                  )}
                </div>
              )}
          </div>

          {/* ─── Right Column (4 cols): Sticky Reviews Sidebar ─── */}
          <div className="lg:col-span-4 sticky top-6 flex flex-col gap-6">
            <div className="bg-white dark:bg-[#1A1A1A] rounded-2xl border border-slate-200/90 dark:border-[#3F3F3F] shadow-sm p-6 flex flex-col gap-5">
              {/* Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#990011] dark:bg-[#FF6B6B]" />
                  <h3 className="font-extrabold text-slate-900 dark:text-white text-base">
                    {t.courses?.studentReviews || "Đánh giá từ học viên"}
                  </h3>
                </div>
              </div>

              {/* Big Score + Stars */}
              <div className="flex items-baseline gap-3">
                <span className="text-4xl font-black text-slate-900 dark:text-white">
                  {ratingValue}
                </span>
                <div className="flex flex-col">
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        size={14}
                        className={
                          s <= Math.round(numericRating)
                            ? "fill-amber-400 text-amber-400"
                            : "text-slate-300 dark:text-gray-600"
                        }
                      />
                    ))}
                  </div>
                  <span className="text-[11px] text-slate-600 dark:text-neutral-300 mt-0.5">
                    {t.courses?.basedOnReviews?.replace(
                      "{{count}}",
                      formatTeacherNumber(reviewCount)
                    ) || `Dựa trên ${reviewCount} nhận xét`}
                  </span>
                </div>
              </div>

              {/* 5-Star Distribution Bars */}
              <div className="flex flex-col gap-1.5 pt-1">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = starDistribution[star] || 0
                  const pct =
                    totalReviewsCount > 0
                      ? Math.round((count / totalReviewsCount) * 100)
                      : 0
                  return (
                    <div
                      key={star}
                      className="flex items-center gap-2 text-xs text-slate-600 dark:text-gray-300 font-semibold"
                    >
                      <span className="w-9 shrink-0">{star} sao</span>
                      <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-[#2A2A2A] overflow-hidden">
                        <div
                          className="h-full bg-[#FBBF24] rounded-full transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-7 text-right text-slate-400 dark:text-gray-400 font-medium shrink-0 text-[11px]">
                        {pct}%
                      </span>
                    </div>
                  )
                })}
              </div>

              {/* Featured Reviews in Sidebar (1 or 2) */}
              {featuredReviews.length > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-[#2E2E2E] flex flex-col gap-3">
                  <span className="text-[11px] font-bold text-slate-400 dark:text-gray-400 uppercase tracking-wider">
                    {t.courses?.featuredReviews || "NHẬN XÉT TIÊU BIỂU"}
                  </span>

                  {featuredReviews.slice(0, 2).map((rev) => (
                    <div
                      key={rev.reviewId}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#222222] border border-slate-100 dark:border-[#333333] flex flex-col gap-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
                        <span className="flex items-center gap-1.5">
                          {rev.studentName}
                          {rev.isAnonymous && (
                            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-medium text-slate-500 dark:bg-[#2A2A2A] dark:text-gray-400">
                              {t.courses?.anonymousBadge || "Ẩn danh"}
                            </span>
                          )}
                        </span>
                        <div className="flex items-center gap-0.5 text-amber-400">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              size={11}
                              className={
                                s <= Math.round(rev.rating)
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-slate-200 dark:text-gray-600"
                              }
                            />
                          ))}
                        </div>
                      </div>

                      {Array.isArray(rev.highlightTags) && rev.highlightTags.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {rev.highlightTags.map((code) => (
                            <span
                              key={code}
                              className="rounded-full border border-[#990011]/15 bg-[#990011]/5 px-1.5 py-0.5 text-[9px] font-medium text-[#990011] dark:border-[#FF6B6B]/25 dark:bg-[#FF6B6B]/10 dark:text-[#FF8A8A]"
                            >
                              {getTeacherTagLabel(code, t.courses?.teacherReviewTags)}
                            </span>
                          ))}
                        </div>
                      )}

                      {rev.comment ? (
                        <p className="text-slate-600 dark:text-gray-300 italic leading-relaxed text-[11px]">
                          "{rev.comment}"
                        </p>
                      ) : null}

                      {rev.className && (
                        <Link
                          to={`/explore-courses/class/${rev.classId}`}
                          className="text-[10px] font-bold text-[#990011] dark:text-[#FF6B6B] hover:underline"
                        >
                          Lớp: {rev.className}
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* View All Reviews Button -> Opens Modal */}
              <button
                type="button"
                onClick={() => setIsReviewsModalOpen(true)}
                className="w-full py-2.5 px-4 rounded-xl border border-[#990011] dark:border-[#FF6B6B] text-[#990011] dark:text-[#FF6B6B] hover:bg-[#990011]/5 dark:hover:bg-red-950/30 transition-colors text-xs font-bold text-center cursor-pointer active:scale-[0.99] mt-2"
              >
                {t.courses?.viewAllReviews || "Xem tất cả nhận xét"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ─── All Reviews Modal ─── */}
      <TeacherReviewsModal
        isOpen={isReviewsModalOpen}
        onClose={() => setIsReviewsModalOpen(false)}
        slugOrId={slugOrId}
        teacherName={fullName}
        initialRating={teacher.rating}
        initialReviewCount={teacher.reviewCount}
        initialStarDistribution={teacher.starDistribution}
      />

      {/* ─── Unfollow Confirmation Modal (BR-EX-GV-12) ─── */}
      <ConfirmationModal
        open={isUnfollowModalOpen}
        onClose={() => setIsUnfollowModalOpen(false)}
        onConfirm={handleConfirmUnfollow}
        title={t.courses?.unfollowConfirmTitle || "Bỏ theo dõi giảng viên"}
        message={
          t.courses?.unfollowConfirmMessage?.replace("{{name}}", fullName) ||
          `Bạn có chắc chắn muốn bỏ theo dõi giảng viên ${fullName}?`
        }
        cancelText={t.courses?.cancel || "Hủy"}
        confirmText={t.courses?.unfollow || "Bỏ theo dõi"}
        confirmVariant="destructive"
        isPending={isFollowActionPending}
      />
    </div>
  )
}

export default TeacherCompetencyPage
