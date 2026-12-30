import React from "react"
import RoomsListSkeleton from "./RoomsListSkeleton"

/**
 * Full-page loading skeleton for /:lang/community (RoomsPage).
 * Mirrors the two-column top banner (RoomsBannerContent + WorkshopCarousel)
 * above the CommunicateTab room grid so loading doesn't shift or look mismatched.
 */
const RoomsPageSkeleton = ({ count = 12 }) => (
  <div className="w-full flex flex-col" aria-busy="true" aria-label="Loading community">
    {/* Top Banner Section: RoomsBannerContent + WorkshopCarousel */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start p-4 animate-pulse">
      {/* Left Column: Doodle logo, InteractiveScriptWidget, SessionActionButtons */}
      <div className="w-full flex flex-col">
        <div className="h-14 w-52 mb-4 rounded-xl bg-gray-200 dark:bg-[#272727]" />

        <div className="flex flex-col gap-4">
          <div className="rounded-2xl border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] p-4 flex flex-col gap-3">
            <div className="h-7 w-2/3 rounded-lg bg-gray-200 dark:bg-[#272727]" />
            <div className="h-4 w-full rounded bg-gray-100 dark:bg-[#242424]" />
            <div className="h-4 w-5/6 rounded bg-gray-100 dark:bg-[#242424]" />
            <div className="flex items-center gap-2 pt-1">
              <div className="h-8 w-8 rounded-full bg-gray-100 dark:bg-[#242424]" />
              <div className="h-8 w-8 rounded-full bg-gray-100 dark:bg-[#242424]" />
              <div className="h-8 w-24 rounded-full bg-gray-100 dark:bg-[#242424]" />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 mt-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-10 w-full sm:w-[140px] rounded-xl bg-gray-200 dark:bg-[#272727]"
              />
            ))}
          </div>
        </div>
      </div>

      {/* Right Column: WorkshopCarousel */}
      <div className="w-full aspect-video rounded-xl bg-gray-200 dark:bg-[#272727]" />
    </div>

    {/* Bottom Section: CommunicateTab room grid */}
    <div className="px-4 pb-4">
      <RoomsListSkeleton count={count} />
    </div>
  </div>
)

export default RoomsPageSkeleton
