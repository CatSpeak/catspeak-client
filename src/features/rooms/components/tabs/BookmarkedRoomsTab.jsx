import React from "react"
import { Bookmark } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import EmptyState from "@/shared/components/ui/indicators/EmptyState"
import CommunityRoomCard from "../CommunityRoomCard"
import RoomsListSkeleton from "../RoomsListSkeleton"
import WorkspaceRoomsToolbar from "../WorkspaceRoomsToolbar"
import Pagination from "@/shared/components/ui/navigation/Pagination"
import { useWorkspaceRoomsList } from "../../hooks/useWorkspaceRoomsList"

/**
 * Bookmarked Rooms tab for the user's workspace.
 */
const BookmarkedRoomsTab = () => {
  const { t } = useLanguage()
  const {
    rooms,
    totalPages,
    currentPage,
    setCurrentPage,
    isLoading,
    isError,
    refetch,
    searchInputValue,
    appliedSearch,
    handleSearch,
    handleSearchInputChange,
    appliedRoomType,
    appliedVisibility,
    appliedActivity,
    appliedLanguage,
    handleApplyFilter,
    activeFilterCount,
    appliedSortField,
    appliedSortOrder,
    handleApplySort,
  } = useWorkspaceRoomsList({ tab: "bookmark" })

  const hasActiveQuery = Boolean(appliedSearch || activeFilterCount > 0)

  return (
    <div className="flex flex-col gap-4 min-h-[calc(100vh-180px)]">
      <WorkspaceRoomsToolbar
        tab="bookmark"
        searchInputValue={searchInputValue}
        onSearchInputChange={handleSearchInputChange}
        onSearch={handleSearch}
        appliedRoomType={appliedRoomType}
        appliedVisibility={appliedVisibility}
        appliedActivity={appliedActivity}
        appliedLanguage={appliedLanguage}
        activeFilterCount={activeFilterCount}
        onApplyFilter={handleApplyFilter}
        appliedSortField={appliedSortField}
        appliedSortOrder={appliedSortOrder}
        onApplySort={handleApplySort}
      />

      <div>
        {isLoading ? (
          <RoomsListSkeleton />
        ) : isError ? (
          <div className="flex flex-col items-center justify-center p-10 border border-dashed border-border dark:border-[#3F3F3F] rounded-2xl bg-gray-50/50 dark:bg-[#1A1A1A] my-4">
            <p className="text-sm text-gray-600 dark:text-neutral-300 mb-4">
              {t.rooms?.loadError ||
                "Không thể tải danh sách phòng. Vui lòng thử lại."}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="bg-cath-red-700 text-white px-6 py-2 rounded-lg font-semibold hover:bg-cath-red-600 transition-colors text-sm shadow"
            >
              {t.rooms?.retry || "Thử lại"}
            </button>
          </div>
        ) : rooms.length === 0 ? (
          <EmptyState
            icon={Bookmark}
            title={
              hasActiveQuery
                ? t.rooms?.noSearchResults || "Không tìm thấy kết quả phù hợp"
                : t.rooms?.noBookmarkedRooms || "Chưa có phòng nào được lưu"
            }
            description={
              hasActiveQuery
                ? t.rooms?.noSearchResultsDesc ||
                  "Thử thay đổi từ khóa tìm kiếm hoặc điều chỉnh bộ lọc của bạn."
                : t.rooms?.noBookmarkedRoomsDesc ||
                  "Lưu các phòng yêu thích để truy cập nhanh chóng bất cứ lúc nào!"
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-2 w-full">
              {rooms.map((room) => (
                <CommunityRoomCard key={room.id || room.roomId} room={room} />
              ))}
            </div>

            <Pagination
              page={currentPage}
              totalPages={totalPages}
              onChangePage={setCurrentPage}
            />
          </>
        )}
      </div>
    </div>
  )
}

export default React.memo(BookmarkedRoomsTab)
