import React, { useState } from "react"
import { SlidersHorizontal } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import SearchInput from "@/shared/components/ui/inputs/SearchInput"
import { PillButton } from "@/shared/components/ui/buttons"
import WorkspaceRoomFilterModal from "./WorkspaceRoomFilterModal"

/**
 * Search, filter, and sort toolbar for workspace room tabs.
 */
const WorkspaceRoomsToolbar = ({
  tab,
  searchInputValue,
  onSearchInputChange,
  onSearch,
  appliedRoomType,
  appliedVisibility,
  appliedActivity,
  appliedLanguage,
  activeFilterCount,
  onApplyFilter,
  appliedSortField,
  appliedSortOrder,
  onApplySort,
  children,
}) => {
  const { t } = useLanguage()
  const [isFilterOpen, setIsFilterOpen] = useState(false)

  const isCustomSort =
    appliedSortField !== "createdAt" || appliedSortOrder !== "desc"
  const totalActiveCount = activeFilterCount + (isCustomSort ? 1 : 0)

  return (
    <>
      <WorkspaceRoomFilterModal
        open={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        activeTab={tab}
        selectedRoomType={appliedRoomType}
        selectedVisibility={appliedVisibility}
        selectedActivity={appliedActivity}
        selectedLanguage={appliedLanguage}
        selectedSortField={appliedSortField}
        selectedSortOrder={appliedSortOrder}
        onApply={onApplyFilter}
        onApplySort={onApplySort}
      />

      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 md:gap-4">
        <div className="w-full md:flex-1 md:max-w-[360px]">
          <SearchInput
            value={searchInputValue}
            onChange={onSearchInputChange}
            onSearch={onSearch}
            placeholder={t.rooms?.searchPlaceholder || "Tìm kiếm phòng"}
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto shrink-0 [&>*]:flex-1 md:[&>*]:flex-initial">
          <PillButton
            variant="secondary"
            startIcon={<SlidersHorizontal />}
            onClick={() => setIsFilterOpen(true)}
          >
            <span>{t.rooms?.filters?.filterTooltip || "Bộ lọc"}</span>
            {totalActiveCount === 1 && (
              <span className="h-1.5 w-1.5 rounded-full bg-cath-red-700" />
            )}
            {totalActiveCount >= 2 && (
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-cath-red-700 text-[10px] font-bold leading-none text-white">
                {totalActiveCount}
              </span>
            )}
          </PillButton>

          {children}
        </div>
      </div>
    </>
  )
}

export default WorkspaceRoomsToolbar
