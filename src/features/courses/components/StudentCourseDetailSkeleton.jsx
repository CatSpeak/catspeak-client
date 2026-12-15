import React from "react"
import Skeleton from "@/shared/components/ui/indicators/Skeleton"
import { useLanguage } from "@/shared/context/LanguageContext"

const cardClass = "rounded-xl border border-border bg-white dark:border-darkBorder dark:bg-[#1A1A1A]"

const StudentCourseDetailSkeleton = ({ isWorkspace = false, isClass = false }) => {
  const { t } = useLanguage()
  const loadingLabel = isClass
    ? t.courses?.publicClass?.loading || "Đang tải thông tin lớp học..."
    : t.courses?.studentCourseDetail?.refreshing || "Loading course details"

  return (
    <div className={`min-h-screen bg-primaryBg pb-12 dark:bg-[#0F0F0F] ${isWorkspace ? "-mx-4 -mt-4 sm:-mx-6 sm:-mt-6" : ""}`}>
      <span role="status" className="sr-only">{loadingLabel}</span>
      <div aria-hidden="true">
        {/* Hero */}
        <div className="bg-gradient-to-t from-primaryBg to-gray-100 dark:from-[#0F0F0F] dark:to-[#1A1A1A]">
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4">
            <div className="flex justify-between">
              <Skeleton className="size-10 !rounded-full" />
              <Skeleton className="size-10 !rounded-full" />
            </div>
            <Skeleton className="h-9 w-3/4 max-w-sm" />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-full max-w-2xl" />
              <Skeleton className="h-4 w-3/4 max-w-lg" />
            </div>
            <div className="flex flex-col gap-1">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
        </div>

        <div className="mx-auto flex max-w-5xl flex-col gap-8 p-4">
          {isClass && (
            <div className={`flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between ${cardClass}`}>
              <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-start">
                <Skeleton className="h-3 w-12" />
                <Skeleton className="h-5 w-24" />
              </div>
              <Skeleton className="h-11 w-full !rounded-full sm:w-36" />
            </div>
          )}
          {/* Instructor */}
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Skeleton className="size-10 shrink-0 !rounded-full" />
                <div className="flex flex-col gap-1">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
              <Skeleton className="h-10 w-24 !rounded-full" />
            </div>
            <Skeleton className="h-4 w-3/4 max-w-lg" />
          </div>

          {isClass ? (
            <div className="flex flex-col gap-4">
              {/* Schedule summary */}
              <div>
                <Skeleton className="mb-1 h-3 w-14" />
                <div className={`flex flex-col gap-1 p-4 ${cardClass}`}>
                  <Skeleton className="h-4 w-4/5 max-w-xs" />
                  <Skeleton className="h-3 w-40" />
                </div>
              </div>
              {/* Upcoming sessions */}
              <div>
                <Skeleton className="mb-1 h-3 w-24" />
                <div className="flex flex-col gap-1">
                  {[0, 1].map((row) => (
                    <div key={row} className="flex min-h-14 flex-col justify-center gap-1 rounded bg-white px-4 first:rounded-t-xl last:rounded-b-xl dark:bg-[#1A1A1A]">
                      <Skeleton className="h-4 w-28" />
                      <Skeleton className="h-3 w-20" />
                    </div>
                  ))}
                </div>
              </div>
              {/* Calendar header, six weeks, and legend */}
              <div>
                <Skeleton className="mb-1 h-3 w-20" />
                <div className={`flex flex-col gap-4 p-4 ${cardClass}`}>
                  <div className="flex items-center justify-between gap-2">
                    <Skeleton className="size-10 !rounded-full" />
                    <Skeleton className="h-5 w-28" />
                    <Skeleton className="size-10 !rounded-full" />
                  </div>
                  <div className="grid animate-pulse grid-cols-7 place-items-center">
                    {Array.from({ length: 42 }, (_, day) => (
                      <div key={day} className="flex h-12 items-center">
                        <Skeleton className={`!animate-none !rounded-full ${day % 5 === 0 ? "size-8" : "size-3"}`} />
                      </div>
                    ))}
                  </div>
                  <Skeleton className="h-3 w-3/4 max-w-xs" />
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {/* Class tabs and cards */}
              <div className="flex gap-2">
                {[0, 1, 2].map((tab) => (
                  <Skeleton key={tab} className="h-11 min-w-0 flex-1 !rounded-full sm:max-w-32" />
                ))}
              </div>
              {Array.from({ length: 5 }, (_, card) => (
                <div key={card} className={`flex flex-col gap-4 p-4 ${cardClass}`}>
                  <Skeleton className="h-5 w-3/4 max-w-64" />
                  <Skeleton className="h-4 w-1/2 max-w-40" />
                  <div className="flex items-center justify-between gap-4">
                    <Skeleton className="h-5 w-20" />
                    <Skeleton className="h-10 w-28 !rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default StudentCourseDetailSkeleton
