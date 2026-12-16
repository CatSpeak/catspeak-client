import React from "react"
import Skeleton from "@/shared/components/ui/indicators/Skeleton"

export default function ExploreResultsSkeleton({ isTeachers = false }) {
  return (
    <div aria-hidden="true" className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {Array.from({ length: isTeachers ? 6 : 12 }, (_, index) => (
        <div
          key={index}
          className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-white dark:border-darkBorder dark:bg-[#1A1A1A]"
        >
          {!isTeachers && (
            <div className="flex h-16 items-center gap-3 px-4">
              <Skeleton className="size-9 shrink-0 rounded-full motion-reduce:animate-none" />
              <Skeleton className="h-4 w-2/5 motion-reduce:animate-none" />
            </div>
          )}
          <Skeleton className="aspect-video w-full rounded-none motion-reduce:animate-none" />
          <div className={`flex flex-1 flex-col gap-4 p-4 ${isTeachers ? "min-h-44" : "min-h-64"}`}>
            <div className="space-y-2">
              <Skeleton className="h-5 w-3/4 motion-reduce:animate-none" />
              <Skeleton className="h-4 w-1/2 motion-reduce:animate-none" />
            </div>
            <div className="space-y-2">
              {Array.from({ length: isTeachers ? 3 : 4 }, (_, row) => (
                <Skeleton key={row} className="h-4 w-2/3 motion-reduce:animate-none" />
              ))}
            </div>
            <div className="mt-auto flex items-center justify-between gap-2">
              <Skeleton className="h-5 w-1/3 motion-reduce:animate-none" />
              {!isTeachers && <Skeleton className="h-7 w-2/5 rounded-full motion-reduce:animate-none" />}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
