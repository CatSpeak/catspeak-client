import React from "react"
import { Users, RefreshCw } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import EmptyState from "@/shared/components/ui/indicators/EmptyState"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import Pagination from "@/shared/components/ui/navigation/Pagination"
import ExploreResultsSkeleton from "./ExploreResultsSkeleton"
import TeacherCard from "./TeacherCard"

export default function ExploreTeacherResults({
  teachers,
  page,
  totalPages,
  isLoading,
  isFetching,
  error,
  hasActiveFilters,
  onRetry,
  onClearFilters,
  onChangePage,
}) {
  const { t, language } = useLanguage()
  const c = t.courses || {}
  const sc = c.student || {}

  if (isLoading) return <ExploreResultsSkeleton isTeachers />

  if (error && teachers.length === 0) {
    return (
      <div
        role="alert"
        className="flex min-h-[300px] flex-col items-center justify-center gap-3 rounded-3xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/20 p-6 text-center"
      >
        <h3 className="text-lg font-extrabold text-red-800 dark:text-red-300">
          {sc.loadErrorTitle || "Unable to load data"}
        </h3>
        <p className="max-w-sm text-sm font-semibold text-red-700 dark:text-red-400">
          {sc.loadErrorDescription ||
            "Check your connection and try again."}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => onRetry()}
            disabled={isFetching}
            className="mt-1 flex h-9 items-center gap-1.5 rounded-full border border-red-200 dark:border-red-900/50 bg-white dark:bg-[#1A1A1A] px-5 text-xs font-extrabold text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/40 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw size={13} aria-hidden="true" />
            <span>
              {isFetching
                ? sc.retrying || "Retrying..."
                : sc.retry || "Retry"}
            </span>
          </button>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="mt-1 h-9 rounded-full bg-[#b20a1c] hover:bg-[#960817] px-5 text-xs font-extrabold text-white transition-all cursor-pointer active:scale-95"
            >
              {sc.clearFilters || "Xóa bộ lọc"}
            </button>
          )}
        </div>
      </div>
    )
  }

  if (teachers.length === 0) {
    return (
      <div role="status">
        <EmptyState
          icon={Users}
          title={sc.noTeachersFound || "Không tìm thấy giảng viên"}
          description={hasActiveFilters
            ? sc.noTeachersFoundDesc || "Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc."
            : undefined}
          action={hasActiveFilters && (
            <PillButton variant="secondary" className="mt-3" onClick={onClearFilters}>
              {sc.clearFilters || "Clear filters"}
            </PillButton>
          )}
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {teachers.map((teacher) => (
          <TeacherCard
            key={teacher.id || teacher.slug}
            teacher={teacher}
            language={language}
            t={sc}
            trustScoreT={t.profile?.trustScore}
            detailsNotUpdated={c.detailsNotUpdated}
          />
        ))}
      </div>

      <Pagination
        page={page}
        totalPages={totalPages}
        onChangePage={onChangePage}
        showPageInfo={false}
      />
    </div>
  )
}
