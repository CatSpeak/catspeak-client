import React from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { ChevronRight } from "lucide-react"

import { useGetAllCoursesQuery } from "@/store/api/coursesApi"
import { useLanguage } from "@/shared/context/LanguageContext"
import { LoadingSpinner } from "@/shared/components/ui/indicators"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import CourseTable from "../components/CourseTable"
import CourseTablePageHeader from "../components/CourseTablePageHeader"
import { Breadcrumb, Pagination, Tabs } from "@/shared/components/ui/navigation"
import { useDeleteCourse } from "../hooks/useDeleteCourse"
import { usePaginatedSearch } from "../hooks/usePaginatedSearch"
import {
  mapCourseTableRow,
  normalizeCourseStatusKey,
  toApiStatusFilter,
} from "../utils/courseTransforms"
import { useTimezone } from "@/shared/hooks/useTimezone"

const AllCoursesPage = () => {
  const { t } = useLanguage()
  const { formatDate } = useTimezone()
  const c = t.courses || {}
  const ac = c.allCourses || {}
  const navigate = useNavigate()

  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get("tab") || "all"
  const normalizedTabKey = normalizeCourseStatusKey(rawTab)
  const activeTab = normalizedTabKey === "open_for_enrollment" ? "open" : normalizedTabKey
  const {
    currentPage,
    debouncedSearchQuery,
    searchQuery,
    setCurrentPage,
    setSearchQuery,
  } = usePaginatedSearch()
  const {
    currentData: data,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useGetAllCoursesQuery({
    search: debouncedSearchQuery,
    status: toApiStatusFilter(activeTab, { emptyForAll: true }),
    page: currentPage,
    pageSize: 5,
  })

  const courses = (Array.isArray(data?.data) ? data.data : (Array.isArray(data) ? data : []))
    .map((course, index) => mapCourseTableRow(
      course,
      index,
      {
        classCount: c.classCount,
        studentsCount: c.studentsCount,
        noClasses: c.noClasses || "Chưa có lớp",
        free: c.free || "Miễn phí",
        tba: c.workspaceUi?.tba,
      },
      formatDate,
    ))
  const deleteHelper = useDeleteCourse(t, () => {
    if (courses.length === 1 && currentPage > 1) {
      setCurrentPage((page) => Math.max(1, page - 1))
    }
  })
  const pagination = data?.pagination || { page: 1, pageSize: 5, totalItems: 0, totalPages: 1 }
  const isInitialLoading = (
    isLoading
    || (isFetching && data === undefined)
  )
  const tabs = [
    { value: "all", label: ac.tabAll || "All" },
    { value: "teaching", label: ac.tabTeaching || "Teaching" },
    { value: "open", label: ac.tabOpen || "Open Enrollment" },
    { value: "upcoming", label: ac.tabUpcoming || c.upcomingStatus || "Upcoming" },
    { value: "not_started", label: ac.tabNotStarted || "Coming Soon" },
    { value: "archived", label: ac.tabArchived || "Archived" },
  ]

  const handleTabChange = (tab) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set("tab", tab)
      return next
    })
    setCurrentPage(1)
  }

  const handleSearchChange = (value) => {
    setSearchQuery(value)
  }

  return (
    <div className="flex flex-col gap-6 text-[#2e2e2e] dark:text-gray-100">
      {isFetching && !isInitialLoading && (
        <span role="status" className="sr-only">
          {ac.refreshing || "Refreshing courses"}
        </span>
      )}
      <Breadcrumb
        items={[
          { label: c.title || "My Courses", onClick: () => navigate("/workspace/courses") },
          { label: ac.title || "All Courses" },
        ]}
      />

      <CourseTablePageHeader
        title={ac.title || "All Courses"}
        searchValue={searchQuery}
        onSearchChange={handleSearchChange}
        searchPlaceholder={ac.searchPlaceholder || "Search..."}
        createLabel={c.createCourse?.title || "Create Course"}
        onCreate={() => navigate("/workspace/courses/create")}
      />

      <div className="relative w-full -mb-2">
        <div className="w-full overflow-x-auto scrollbar-hidden">
          <Tabs
            tabs={tabs}
            activeTab={activeTab}
            onChange={handleTabChange}
            fullWidth={false}
            className="min-w-max whitespace-nowrap border-b border-border dark:border-[#3F3F3F]"
          />
        </div>
        <span className="sr-only">{ac.tabScrollHint || "Cuộn ngang để xem thêm"}</span>
        {/* Mobile-only scroll hint: the tabs row can overflow at 390px. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 flex w-14 items-center justify-end bg-gradient-to-l from-white via-white/80 to-transparent pr-1 dark:from-[#0F0F0F] dark:via-[#0F0F0F]/80 md:hidden"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full border border-border bg-white text-[#990011] shadow-sm dark:border-[#3F3F3F] dark:bg-[#222222] dark:text-[#FF6B6B]">
            <ChevronRight size={16} />
          </span>
        </div>
      </div>

      {error && data !== undefined && (
        <div role="alert" className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs font-semibold text-amber-800 dark:text-amber-300">
          {ac.refreshFailed || "The latest course data could not be loaded. The displayed list may be out of date."}
        </div>
      )}

      {isInitialLoading ? (
        <LoadingSpinner className="flex justify-center items-center py-12" />
      ) : error && data === undefined ? (
        <div role="alert" className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 p-4 rounded-xl text-sm font-semibold flex flex-col items-start gap-3">
          <span>{ac.loadFailed || "Courses could not be loaded. Please try again."}</span>
          <button type="button" onClick={refetch} className="rounded-xl bg-[#990011] hover:bg-[#b20a1c] dark:bg-[#B20514] dark:hover:bg-[#990011] px-4 py-2 text-xs font-bold text-white transition-colors">
            {ac.retry || "Try again"}
          </button>
        </div>
      ) : courses.length > 0 ? (
        <div className="flex flex-col gap-2">
          <CourseTable
            courses={courses}
            t={t}
            onDelete={(id) => deleteHelper.setTargetId(id)}
          />

          <Pagination
            page={currentPage}
            totalPages={pagination.totalPages}
            onChangePage={setCurrentPage}
          />
        </div>
      ) : (
        <div className="text-center py-12 text-sm text-gray-400 dark:text-gray-400 font-semibold bg-gray-50/50 dark:bg-[#1A1A1A] rounded-2xl border border-dashed border-border dark:border-[#3F3F3F]">
          {ac.noResults || "No courses found."}
        </div>
      )}

      <ConfirmationModal
        open={deleteHelper.isOpen}
        onClose={deleteHelper.handleCancel}
        onConfirm={deleteHelper.handleConfirm}
        isPending={deleteHelper.isDeleting}
        title={c.courseDetail?.deleteCourse || "Delete Course"}
        message={c.courseDetail?.confirmDeleteCourse || "Are you sure you want to delete this course? All associated classes will also be affected."}
        confirmText={c.courseDetail?.deleteCourse || "Delete"}
        cancelText={c.createClass?.cancel || "Cancel"}
      />
    </div>
  )
}

export default AllCoursesPage
