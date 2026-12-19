import React, { useState, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import {
  Compass,
  GraduationCap,
  Users,
  Calendar,
  Clock,
  Layers,
} from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import {
  useGetUserCompletedClassesQuery,
  useShareStudentClassMutation,
} from "@/store/api/coursesApi"
import { Badge, EmptyState } from "@/shared/components/ui/indicators"
import CompletedClassSkeleton from "./CompletedClassSkeleton"
import FluentCard from "@/shared/components/ui/FluentCard"
import SearchInput from "@/shared/components/ui/inputs/SearchInput"
import Pagination from "@/shared/components/ui/navigation/Pagination"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import Avatar from "@/shared/components/ui/Avatar"
import ProgressBar from "@/shared/components/ui/ProgressBar"
import ShareCompletedClassModal from "./ShareCompletedClassModal"
import CompletedClassEvaluationModal from "./CompletedClassEvaluationModal"
import {
  defaultCourseThumbnail,
  formatCurrencyVND,
} from "@/features/courses/utils/courseUtils"

const UNKNOWN_VALUE = "—"

const formatDisplayDate = (value, formatDate) => {
  if (!value) return UNKNOWN_VALUE
  const text = String(value).trim()
  if (!/^\d{4}-\d{2}-\d{2}(?:[T\s]|$)/.test(text)) {
    return UNKNOWN_VALUE
  }
  const formatted = formatDate ? formatDate(text) : text
  return formatted || UNKNOWN_VALUE
}

const formatLanguageLabel = (lang, sc) => {
  if (!lang) return UNKNOWN_VALUE
  const str = String(lang).trim()
  const titleCased = str.charAt(0).toUpperCase() + str.slice(1).toLowerCase()
  return (
    sc?.languages?.[str] ||
    sc?.languages?.[titleCased] ||
    sc?.languages?.[str.toUpperCase()] ||
    titleCased
  )
}

const SectionHeader = ({ title, count }) => (
  <div className="flex items-center gap-2">
    <span className="h-4 w-1.5 rounded-full bg-[#990011] dark:bg-[#FF6B6B]" />
    <h2 className="text-lg font-bold text-gray-900 dark:text-white">{title}</h2>
    {count > 0 && (
      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-600 dark:bg-[#2A2A2A] dark:text-gray-300">
        {count}
      </span>
    )}
  </div>
)

const CompletedClass = ({ isOwnProfile, targetAccountId }) => {
  const { t } = useLanguage()
  const { formatDate } = useTimezone()
  const navigate = useNavigate()

  const sc = t?.courses?.student || {}
  const cc = t?.profile?.completedClass || {}
  const [searchQuery, setSearchQuery] = useState("")
  const [page, setPage] = useState(1)
  const [sharingClassId, setSharingClassId] = useState(null)
  const [selectedShareClassId, setSelectedShareClassId] = useState(null)
  const [selectedEvalClassId, setSelectedEvalClassId] = useState(null)
  const PAGE_SIZE = 6

  const {
    data: responseData,
    isLoading,
    isError,
    refetch,
  } = useGetUserCompletedClassesQuery(targetAccountId, {
    skip: !targetAccountId,
  })

  const [shareStudentClass] = useShareStudentClassMutation()

  const learningClasses = useMemo(() => {
    const raw = responseData?.completedLearningClasses
    return Array.isArray(raw) ? raw : []
  }, [responseData])

  const teachingClasses = useMemo(() => {
    const raw = responseData?.completedTeachingClasses
    return Array.isArray(raw) ? raw : []
  }, [responseData])

  // Visitors only see the classes the owner explicitly shared; the owner sees
  // the complete learning history plus their share controls.
  const visibleLearningClasses = useMemo(() => {
    if (isOwnProfile) return learningClasses
    return learningClasses.filter((cls) => cls?.isShared === true)
  }, [learningClasses, isOwnProfile])

  const activeShareClass = useMemo(() => {
    if (!selectedShareClassId) return null
    return learningClasses.find((c) => c.id === selectedShareClassId) || null
  }, [learningClasses, selectedShareClassId])

  const activeEvalClass = useMemo(() => {
    if (!selectedEvalClassId) return null
    return learningClasses.find((c) => c.id === selectedEvalClassId) || null
  }, [learningClasses, selectedEvalClassId])

  const filteredLearningClasses = useMemo(() => {
    if (!searchQuery.trim()) return visibleLearningClasses

    const query = searchQuery.toLowerCase().trim()
    return visibleLearningClasses.filter((cls) => {
      const title = (cls.title || cls.name || "").toLowerCase()
      const courseTitle = (cls.courseName || cls.courseTitle || "").toLowerCase()
      const teacherName = (
        cls.teacher?.name ||
        cls.teacher?.fullName ||
        ""
      ).toLowerCase()
      const language = (cls.language || "").toLowerCase()

      return (
        title.includes(query) ||
        courseTitle.includes(query) ||
        teacherName.includes(query) ||
        language.includes(query)
      )
    })
  }, [visibleLearningClasses, searchQuery])

  const totalPages = Math.max(
    1,
    Math.ceil(filteredLearningClasses.length / PAGE_SIZE),
  )
  const boundedPage = Math.min(page, totalPages)
  const localPageStart = (boundedPage - 1) * PAGE_SIZE
  const pagedLearningClasses = filteredLearningClasses.slice(
    localPageStart,
    localPageStart + PAGE_SIZE,
  )

  const handleToggleShare = async (e, cls) => {
    e?.stopPropagation?.()
    const classId = cls.id
    if (!classId) return

    const nextShared = !cls.isShared

    try {
      setSharingClassId(classId)
      await shareStudentClass({
        classId,
        isShared: nextShared,
      }).unwrap()
    } catch (err) {
      console.error("Failed to toggle completed class share:", err)
    } finally {
      setSharingClassId(null)
    }
  }

  const renderLearningCard = (cls) => {
    const classTitle =
      cls.title || cls.name || cc.untitledClass || "Untitled class"
    const courseTitle = cls.courseName || cls.courseTitle || null
    const languageLabel = formatLanguageLabel(cls.language, sc)
    const levelLabel =
      Array.isArray(cls.levels) && cls.levels[0]
        ? String(cls.levels[0]).trim().toUpperCase()
        : UNKNOWN_VALUE

    const completedSessions =
      cls.progress?.completedSessions ?? cls.completedSessions ?? 0
    const totalSessions = cls.progress?.totalSessions ?? cls.totalSessions ?? 0
    const progressPercent =
      totalSessions > 0
        ? Math.min(100, Math.round((completedSessions / totalSessions) * 100))
        : (cls.progress?.percentage ?? 100)

    const teacher = cls.teacher || {}
    const teacherName = teacher.name || teacher.fullName || UNKNOWN_VALUE
    const teacherAvatar =
      teacher.avatarImageUrl || teacher.avatarUrl || teacher.avatar
    const teacherId = teacher.accountId || teacher.id || cls.accountId
    const thumbnail = cls.thumbnailUrl || defaultCourseThumbnail

    const hasClassReview = Boolean(cls.hasClassReview ?? cls.isReviewed)
    const hasTeacherReview = Boolean(cls.hasTeacherReview)
    const completedEvaluationCount =
      Number(hasClassReview) + Number(hasTeacherReview)
    const evaluationLabel =
      completedEvaluationCount === 0
        ? cc.reviewNow || "Đánh giá ngay"
        : completedEvaluationCount === 1
          ? cc.reviewProgress || "Đánh giá (1/2)"
          : cc.viewReviews || "Xem đánh giá"

    return (
      <FluentCard
        key={cls.id}
        onClick={() => isOwnProfile && setSelectedEvalClassId(cls.id)}
        className={`relative flex h-full flex-col overflow-hidden !p-0 ${
          isOwnProfile ? "cursor-pointer" : ""
        }`}
      >
        <div className="relative h-36 w-full shrink-0 overflow-hidden bg-slate-100 dark:bg-[#242424]">
          {thumbnail ? (
            <img
              src={thumbnail}
              alt={classTitle}
              className="h-full w-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = "none"
              }}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-50 to-slate-100 text-gray-400 dark:from-[#242424] dark:to-[#1A1A1A] dark:text-neutral-500">
              <GraduationCap className="h-12 w-12 text-gray-300 dark:text-neutral-600" />
            </div>
          )}

          <div className="absolute inset-x-3 top-3 z-10 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <Badge color="cath-red">{languageLabel}</Badge>
              {levelLabel !== UNKNOWN_VALUE && (
                <Badge color="cath-red">{levelLabel}</Badge>
              )}
            </div>
            {isOwnProfile && (
              <Badge color="dark">
                {cls.isShared
                  ? cc.displayed || "Hiển thị"
                  : cc.hidden || "Đã ẩn"}
              </Badge>
            )}
          </div>
        </div>

        <div className="flex flex-1 flex-col justify-between gap-4 p-4">
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <Avatar
                src={teacherAvatar}
                name={teacherName}
                size={40}
                accountId={teacherId}
                clickable={false}
                className="shrink-0"
              />
              <div className="min-w-0 flex-1">
                <h3
                  className="line-clamp-2 font-bold text-gray-900 dark:text-white"
                  title={classTitle}
                >
                  {classTitle}
                </h3>
                <span
                  className="line-clamp-1 text-sm text-secondary dark:text-[#AAAAAA]"
                  title={teacherName}
                >
                  {teacherName}
                </span>
              </div>
            </div>

            <div className="space-y-1 text-sm text-secondary dark:text-[#AAAAAA]">
              <div className="truncate">
                <span>{cc.course || "Khóa học"}: </span>
                <span
                  className="font-medium text-gray-900 dark:text-white"
                  title={
                    courseTitle || cc.standaloneClass || "Lớp học độc lập"
                  }
                >
                  {courseTitle || cc.standaloneClass || "Lớp học độc lập"}
                </span>
              </div>
              <div className="truncate">
                <span>{cc.completedOn || "Ngày hoàn thành"}: </span>
                <span className="font-medium text-gray-900 dark:text-white">
                  {formatDisplayDate(cls?.completedAtUtc, formatDate)}
                </span>
              </div>
            </div>

            {totalSessions > 0 && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-medium text-gray-500 dark:text-gray-400">
                  <span>
                    {cc.progress || "Tiến độ"}: {completedSessions}/
                    {totalSessions}
                  </span>
                  <span>{progressPercent}%</span>
                </div>
                <ProgressBar progress={progressPercent} />
              </div>
            )}
          </div>

          {isOwnProfile && (
            <div className="flex items-center gap-2">
              <PillButton
                variant="secondary"
                onClick={(e) => {
                  e.stopPropagation()
                  setSelectedShareClassId(cls.id)
                }}
                className="flex-1"
                disabled={sharingClassId === cls.id}
              >
                {cc.share || "Chia sẻ"}
              </PillButton>

              <PillButton
                variant={completedEvaluationCount === 2 ? "secondary" : "primary"}
                onClick={(e) => {
                  e.stopPropagation()
                  setSelectedEvalClassId(cls.id)
                }}
                className="flex-1"
              >
                {evaluationLabel}
              </PillButton>
            </div>
          )}

          {!isOwnProfile && (
            <button
              type="button"
              onClick={() => navigate(`/workspace/profile/${teacherId}`)}
              className="flex items-center gap-1.5 text-xs font-bold text-[#990011] hover:underline dark:text-[#FF6B6B]"
            >
              <Users size={14} />
              {cc.viewTeacher || "Xem giảng viên"}
            </button>
          )}
        </div>
      </FluentCard>
    )
  }

  const renderTeachingCard = (cls) => {
    const classTitle = cls.name || cls.courseName || cc.untitledClass || "Untitled class"
    const levelLabel =
      cls.level ||
      (Array.isArray(cls.levels) ? cls.levels.filter(Boolean).join(", ") : "")
    const thumbnail = cls.thumbnailUrl || defaultCourseThumbnail
    const hasPrice = cls.price != null && Number.isFinite(Number(cls.price))

    return (
      <FluentCard
        key={cls.id}
        className="flex h-full flex-col gap-3 overflow-hidden !p-0"
      >
        <div className="relative h-28 w-full shrink-0 overflow-hidden bg-slate-100 dark:bg-[#242424]">
          {thumbnail ? (
            <img
              src={thumbnail}
              alt={classTitle}
              className="h-full w-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = "none"
              }}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 text-gray-300 dark:from-[#242424] dark:to-[#1A1A1A] dark:text-neutral-600">
              <GraduationCap className="h-10 w-10" />
            </div>
          )}
          {cls.status && (
            <span className="absolute right-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
              {cls.status}
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-2 px-4 pb-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {cls.language && (
              <Badge color="cath-red">
                {formatLanguageLabel(cls.language, sc)}
              </Badge>
            )}
            {levelLabel && <Badge color="gray">{levelLabel}</Badge>}
          </div>

          <h3
            className="line-clamp-2 font-bold text-gray-900 dark:text-white"
            title={classTitle}
          >
            {classTitle}
          </h3>
          {cls.courseName && (
            <p className="line-clamp-1 text-xs font-medium text-gray-500 dark:text-gray-400">
              {cls.courseName}
            </p>
          )}

          <div className="mt-auto grid grid-cols-2 gap-1.5 text-xs font-medium text-gray-600 dark:text-gray-300">
            <span className="flex items-center gap-1.5">
              <Calendar size={13} className="shrink-0 text-gray-400" />
              {formatDisplayDate(cls.startDate, formatDate)}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock size={13} className="shrink-0 text-gray-400" />
              {formatDisplayDate(cls.endDate, formatDate)}
            </span>
            <span className="flex items-center gap-1.5">
              <Layers size={13} className="shrink-0 text-gray-400" />
              {(cc.sessionsCount || "{{count}} buổi").replace(
                "{{count}}",
                String(cls.totalSessions ?? 0),
              )}
            </span>
            <span className="flex items-center gap-1.5">
              <Users size={13} className="shrink-0 text-gray-400" />
              {(cc.studentsCount || "{{count}} học viên").replace(
                "{{count}}",
                String(cls.enrolledCount ?? 0),
              )}
            </span>
          </div>

          {hasPrice && (
            <span className="text-sm font-black text-[#990011] dark:text-[#FF6B6B]">
              {formatCurrencyVND(cls.price)}
            </span>
          )}
        </div>
      </FluentCard>
    )
  }

  const renderLearningSection = () => {
    if (isLoading) {
      return <CompletedClassSkeleton count={3} />
    }

    if (isError) {
      return (
        <div
          role="alert"
          className="flex flex-col items-start gap-2 rounded-2xl border border-red-100 bg-red-50/50 p-4 text-sm font-medium text-red-600 dark:border-red-900/30 dark:bg-red-950/20 dark:text-red-400"
        >
          <span>
            {cc.errorLoading ||
              "Đã xảy ra lỗi khi tải danh sách lớp học đã hoàn thành."}
          </span>
          <button
            type="button"
            onClick={() => refetch?.()}
            className="rounded-full border border-red-300 px-3 py-1 text-xs font-bold dark:border-red-800"
          >
            {cc.retry || "Thử lại"}
          </button>
        </div>
      )
    }

    if (filteredLearningClasses.length === 0) {
      return (
        <FluentCard className="bg-white py-8 dark:bg-[#1A1A1A]">
          <EmptyState
            icon={Compass}
            title={
              searchQuery
                ? cc.noClassesFound || "Không tìm thấy lớp học phù hợp"
                : isOwnProfile
                  ? cc.noClassesTitle || "Chưa có lớp học đã hoàn thành"
                  : cc.visitorLearningEmptyTitle ||
                    "Chưa có lớp học nào được chia sẻ"
            }
            description={
              searchQuery
                ? cc.noClassesFoundDesc ||
                  "Thử điều chỉnh từ khoá tìm kiếm của bạn."
                : isOwnProfile
                  ? cc.noClassesDesc || "Bạn chưa hoàn thành bất kỳ lớp học nào."
                  : cc.visitorLearningEmptyDesc ||
                    "Người dùng này chưa chia sẻ lớp học đã hoàn thành nào."
            }
            action={
              searchQuery ? (
                <PillButton
                  variant="outline"
                  onClick={() => {
                    setSearchQuery("")
                    setPage(1)
                  }}
                  className="mt-2"
                >
                  {cc.clearFilters || "Xóa tìm kiếm"}
                </PillButton>
              ) : null
            }
          />
        </FluentCard>
      )
    }

    return (
      <div className="flex w-full flex-col gap-6">
        <div className="grid w-full grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 sm:gap-6">
          {pagedLearningClasses.map(renderLearningCard)}
        </div>

        {totalPages > 1 && (
          <div className="mt-2 flex w-full justify-center">
            <Pagination
              page={boundedPage}
              totalPages={totalPages}
              onChangePage={setPage}
            />
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      <div className="flex flex-col gap-8">
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SectionHeader
              title={cc.learningTitle || "Lớp đã học xong"}
              count={visibleLearningClasses.length}
            />
            {visibleLearningClasses.length > 0 && (
              <div className="w-full sm:w-64">
                <SearchInput
                  value={searchQuery}
                  onChange={(value) => {
                    setSearchQuery(value)
                    setPage(1)
                  }}
                  placeholder={
                    cc.searchPlaceholder || "Tìm lớp học đã hoàn thành..."
                  }
                />
              </div>
            )}
          </div>
          {renderLearningSection()}
        </section>

        {teachingClasses.length > 0 && (
          <section className="flex flex-col gap-4">
            <SectionHeader
              title={cc.teachingTitle || "Lớp đã dạy xong"}
              count={teachingClasses.length}
            />
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 sm:gap-6">
              {teachingClasses.map(renderTeachingCard)}
            </div>
          </section>
        )}
      </div>

      {isOwnProfile && (
        <>
          <ShareCompletedClassModal
            open={Boolean(activeShareClass)}
            onClose={() => setSelectedShareClassId(null)}
            classItem={activeShareClass}
            onToggleShare={handleToggleShare}
          />

          <CompletedClassEvaluationModal
            open={Boolean(activeEvalClass)}
            onClose={() => setSelectedEvalClassId(null)}
            classItem={activeEvalClass}
            onOpenShare={(cls) => setSelectedShareClassId(cls?.id ?? null)}
          />
        </>
      )}
    </>
  )
}

export default CompletedClass
