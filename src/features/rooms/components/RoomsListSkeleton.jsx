import React from "react"

const RoomsListSkeleton = ({ count = 12 }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-5 gap-2 w-full">
    {Array.from({ length: count }).map((_, i) => (
      <div
        key={i}
        className="rounded-xl border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] overflow-hidden animate-pulse flex flex-col"
      >
        <div className="aspect-video w-full bg-gray-200 dark:bg-[#272727]" />
        <div className="p-4 flex flex-col gap-3 flex-1 justify-between">
          <div className="h-5 bg-gray-200 dark:bg-[#272727] rounded w-3/4" />
          <div className="flex justify-between items-center pt-2">
            <div className="h-4 bg-gray-100 dark:bg-[#242424] rounded w-20" />
            <div className="h-4 bg-gray-100 dark:bg-[#242424] rounded w-24" />
          </div>
        </div>
      </div>
    ))}
  </div>
)

export default RoomsListSkeleton
