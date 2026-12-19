import React from "react"

const SpeakingRoomFilterTabs = ({
  tabs = [],
  selectedFilter,
  onSelectFilter,
}) => {
  return (
    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 py-0.5">
      {tabs.map((tab) => {
        const isActive = selectedFilter === tab.id
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectFilter(tab.id)}
            className={`shrink-0 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs sm:text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
              isActive
                ? "bg-[#990011] text-white font-semibold shadow-xs"
                : "bg-white dark:bg-[#1A1A1A] text-slate-700 dark:text-neutral-200 border border-slate-200 dark:border-[#3F3F3F] hover:bg-slate-50 dark:hover:bg-[#272727]"
            }`}
          >
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}

export default SpeakingRoomFilterTabs
