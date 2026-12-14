import React from "react"
import Skeleton from "@/shared/components/ui/indicators/Skeleton"
import { useLanguage } from "@/shared/context/LanguageContext"

const StudentCourseDetailSkeleton = ({ isWorkspace = false }) => {
  const { t } = useLanguage()
  const loadingLabel = t.courses?.studentCourseDetail?.refreshing || "Loading course details"

  return (
    <div className={`bg-primaryBg dark:bg-[#0F0F0F] ${isWorkspace ? "" : "pb-24"}`}>
      <span role="status" className="sr-only">{loadingLabel}</span>
      <div aria-hidden="true">
        <div className="bg-gradient-to-t from-primaryBg to-gray-100 dark:from-[#0F0F0F] dark:to-[#1A1A1A]">
          <div className="mx-auto flex min-h-[176px] max-w-5xl flex-col justify-between gap-4 p-4 sm:min-h-[216px] lg:min-h-[232px]">
            <div className="flex justify-between">
              <Skeleton className="size-10 !rounded-full" />
              <Skeleton className="size-10 !rounded-full" />
            </div>
            <Skeleton className="h-9 w-full max-w-sm" />
          </div>
        </div>

        <div className="mx-auto flex max-w-5xl flex-col gap-8 p-4">
          <div className="flex flex-col gap-4">
            <div className="grid gap-2">
              <Skeleton className="h-4 w-full max-w-2xl" />
              <Skeleton className="h-4 w-3/4 max-w-lg" />
            </div>
            <div className="grid gap-1">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-5 w-32" />
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Skeleton className="size-10 !rounded-full" />
                <div className="grid gap-1">
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-4 w-20" />
                </div>
              </div>
              <div className="flex gap-2">
                <Skeleton className="h-10 w-20 !rounded-full" />
                <Skeleton className="h-10 w-24 !rounded-full" />
              </div>
            </div>
            <Skeleton className="h-4 w-3/4 max-w-lg" />
            <div className="grid gap-1">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-5 w-24" />
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex gap-2">
              <Skeleton className="h-12 w-28" />
              <Skeleton className="h-12 w-24" />
              <Skeleton className="h-12 w-20" />
            </div>
            <div className="flex flex-col gap-2">
              {[0, 1].map((card) => (
                <div key={card} className="rounded-xl border border-border bg-white dark:border-darkBorder dark:bg-[#1A1A1A]">
                  <div className="flex flex-col gap-4 p-4">
                    <Skeleton className="h-5 w-3/4 max-w-72" />
                    <div className="grid gap-1">
                      <Skeleton className="h-5 w-full max-w-64" />
                      <Skeleton className="h-5 w-36" />
                      <Skeleton className="h-5 w-24" />
                      <Skeleton className="h-5 w-32" />
                      <Skeleton className="h-5 w-28" />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 dark:border-darkBorder">
                    <div className="grid gap-1">
                      <Skeleton className="h-3 w-12" />
                      <Skeleton className="h-5 w-24" />
                    </div>
                    <div className="flex items-center gap-2">
                      <Skeleton className="size-10 !rounded-full" />
                      <Skeleton className="h-10 w-24 !rounded-full" />
                      <Skeleton className="size-6" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default StudentCourseDetailSkeleton
