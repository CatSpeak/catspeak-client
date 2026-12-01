import React, { useState } from "react"
import { Link } from "react-router-dom"
import { ChevronDown, ChevronUp, Loader2, Plus } from "lucide-react"
import { useGetExploreTeacherCoursesQuery } from "@/store/api/exploreTeachersApi"
import TeacherCourseCard from "./TeacherCourseCard"

const PAGE_SIZE = 6

const SectionHeader = ({ title, action }) => (
  <div className="flex flex-wrap items-center justify-between gap-2">
    <div className="flex items-center gap-2.5">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#990011] dark:bg-[#FF6B6B]" />
      <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
        {title}
      </h2>
    </div>
    {action}
  </div>
)

const CourseSection = ({
  title,
  courses,
  mode,
  isOwnProfile,
  t,
  action,
  emptyText,
  showAll,
  onToggle,
}) => {
  const visible = showAll ? courses : courses.slice(0, PAGE_SIZE)

  return (
    <section className="flex flex-col gap-4">
      <SectionHeader title={title} action={action} />

      {courses.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-500 dark:border-[#3F3F3F] dark:bg-[#1A1A1A] dark:text-gray-400">
          {emptyText}
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((course) => (
              <TeacherCourseCard
                key={course.courseId}
                course={course}
                mode={mode}
                isOwnProfile={isOwnProfile}
                t={t}
              />
            ))}
          </div>

          {courses.length > PAGE_SIZE && (
            <button
              type="button"
              onClick={onToggle}
              className="inline-flex w-fit items-center gap-1 text-xs font-bold text-[#990011] hover:underline dark:text-[#FF6B6B]"
            >
              {showAll
                ? t?.profile?.teacherProfile?.collapse || "Thu gọn"
                : t?.profile?.teacherProfile?.readMore || "Xem thêm"}
              {showAll ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          )}
        </>
      )}
    </section>
  )
}

const TeacherCoursesTab = ({ slugOrId, isOwnProfile, t }) => {
  const [showAllOpen, setShowAllOpen] = useState(false)
  const [showAllCompleted, setShowAllCompleted] = useState(false)

  const { data: response, isLoading, isError, refetch } =
    useGetExploreTeacherCoursesQuery(slugOrId, {
      skip: !slugOrId,
      refetchOnMountOrArgChange: true,
    })

  const openCourses = response?.openCourses || []
  const completedCourses = response?.completedCourses || []

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm font-semibold text-slate-400 dark:text-gray-500">
        <Loader2 size={18} className="animate-spin" />
        {t?.profile?.teacherProfile?.loading || "Đang tải..."}
      </div>
    )
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-12 text-center dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
        <p className="text-sm font-medium text-slate-500 dark:text-gray-400">
          {t?.profile?.teacherProfile?.loadError ||
            "Không thể tải danh sách khóa học."}
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="rounded-xl border border-[#990011] px-4 py-2 text-xs font-bold text-[#990011] dark:border-[#FF6B6B] dark:text-[#FF6B6B]"
        >
          {t?.profile?.teacherProfile?.retry || "Thử lại"}
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8">
      <CourseSection
        title={t?.profile?.teacherProfile?.openCourses || "Khóa học đang mở"}
        courses={openCourses}
        mode="open"
        isOwnProfile={isOwnProfile}
        t={t}
        emptyText={
          t?.profile?.teacherProfile?.noOpenCourses ||
          "Chưa có khóa học nào đang mở."
        }
        showAll={showAllOpen}
        onToggle={() => setShowAllOpen((prev) => !prev)}
        action={
          isOwnProfile ? (
            <Link
              to="/workspace/courses/create"
              className="inline-flex items-center gap-1 rounded-xl bg-[#990011] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#80000e] dark:bg-[#FF6B6B] dark:text-[#1A1A1A]"
            >
              <Plus size={13} />
              {t?.profile?.teacherProfile?.addCourse || "Mở thêm khóa học"}
            </Link>
          ) : null
        }
      />

      <CourseSection
        title={
          t?.profile?.teacherProfile?.completedCourses ||
          "Khóa học đã hoàn thành"
        }
        courses={completedCourses}
        mode="completed"
        isOwnProfile={isOwnProfile}
        t={t}
        emptyText={
          t?.profile?.teacherProfile?.noCompletedCourses ||
          "Chưa có khóa học nào hoàn thành."
        }
        showAll={showAllCompleted}
        onToggle={() => setShowAllCompleted((prev) => !prev)}
      />
    </div>
  )
}

export default TeacherCoursesTab
