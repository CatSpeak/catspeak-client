import React from "react"
import { Compass, RefreshCw } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import EmptyState from "@/shared/components/ui/indicators/EmptyState"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import Pagination from "@/shared/components/ui/navigation/Pagination"
import ExploreResultsSkeleton from "./ExploreResultsSkeleton"
import CatalogClassCard from "./CatalogClassCard"
import StudentCourseCard from "../student/components/StudentCourseCard"

export default function ExploreCatalogResults({
  items,
  page,
  totalPages,
  isLoading,
  isFetching,
  error,
  hasActiveFilters,
  onRetry,
  onClearFilters,
  onChangePage,
  onOpenCourse,
  onOpenClass,
  onCopyCourseLink,
  onShareClass,
}) {
  const { t } = useLanguage()
  const sc = t.courses?.student || {}

  const renderCatalogCard = (item, index) => {
    if (item.isClassItem) {
      return (
        <div key={`cls-${item.id ?? index}`} className="h-full w-full">
          <CatalogClassCard
            cls={item}
            isStudent
            courseTitle={item.courseTitle}
            onClick={() => onOpenClass(item)}
            onShare={onShareClass}
          />
        </div>
      )
    }
    return (
      <div key={`crs-${item.id ?? index}`} className="h-full w-full">
        <StudentCourseCard
          course={item}
          isEnrolled={false}
          showCourseBadge={false}
          onViewDetails={() => onOpenCourse(item)}
          onCopyLink={onCopyCourseLink}
          t={t}
          index={index}
        />
      </div>
    )
  }

  if (isLoading) return <ExploreResultsSkeleton />

  if (error && items.length === 0) {
    const isInvalidPriceError =
      error.status === 400 ||
      error.data?.errorCode === "INVALID_PRICE_RANGE" ||
      error.data?.message === "INVALID_PRICE_RANGE"

    return (
      <div
        role="alert"
        className="flex min-h-[300px] flex-col items-center justify-center gap-3 rounded-3xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/20 p-6 text-center"
      >
        <h3 className="text-lg font-extrabold text-red-800 dark:text-red-300">
          {isInvalidPriceError
            ? sc.invalidFilterErrorTitle || "Khoảng giá lọc không hợp lệ"
            : sc.loadErrorTitle || "Unable to load data"}
        </h3>
        <p className="max-w-sm text-sm font-semibold text-red-700 dark:text-red-400">
          {isInvalidPriceError
            ? sc.invalidFilterErrorDescription ||
              "Giá tối thiểu không được lớn hơn giá tối đa. Vui lòng điều chỉnh hoặc xóa bộ lọc."
            : sc.loadErrorDescription ||
              "Check your connection and try again."}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => onRetry?.()}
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

  if (items.length === 0) {
    return (
      <div role="status">
        <EmptyState
          icon={Compass}
          title={hasActiveFilters
            ? sc.noCoursesFound || "No items found"
            : sc.noAvailableCourses || "No offerings available"}
          description={hasActiveFilters
            ? sc.noCoursesFoundDesc || "Try changing your search or filters."
            : sc.noAvailableCoursesDesc || "There are no public offerings available right now."}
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
      <div className="grid grid-cols-1 auto-rows-fr items-stretch gap-2 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {items.map(renderCatalogCard)}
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
