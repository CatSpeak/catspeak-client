import React, { useState, useCallback, lazy, Suspense } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { Crown, Plus } from "lucide-react"
import { toast } from "react-hot-toast"
import { useLanguage } from "@/shared/context/LanguageContext"
import { usePlanFeatures } from "@/shared/hooks/usePlanFeatures"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import EmptyState from "@/shared/components/ui/indicators/EmptyState"
import {
  useGetMyCustomRoomsQuery,
  useDeleteCustomRoomMutation,
} from "@/store/api/roomsApi"
const CreateRoomModal = lazy(() => import("../CreateRoomModal"))
const EditRoomModal = lazy(() => import("../EditRoomModal"))
import CustomRoomCard from "../CustomRoomCard"
import RoomsListSkeleton from "../RoomsListSkeleton"
import WorkspaceRoomsToolbar from "../WorkspaceRoomsToolbar"
import Pagination from "@/shared/components/ui/navigation/Pagination"
import { useWorkspaceRoomsList } from "../../hooks/useWorkspaceRoomsList"

/**
 * Created Rooms tab for the user's workspace (custom & temporary rooms).
 */
const CreatedRoomsTab = () => {
  const { t } = useLanguage()
  const { isPro } = usePlanFeatures()
  const { lang } = useParams()
  const navigate = useNavigate()
  const ct = t.rooms?.customRooms || {}

  const supportedLangCode = ["zh", "vi", "en", "ja"].includes(lang)
    ? lang
    : "en"

  const [copiedId, setCopiedId] = useState(null)
  const [editingRoom, setEditingRoom] = useState(null)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)

  const { data: customRoomsData } = useGetMyCustomRoomsQuery()
  const [deleteCustomRoom, { isLoading: isDeleting }] =
    useDeleteCustomRoomMutation()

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
  } = useWorkspaceRoomsList({
    tab: "created",
    fallbackItems: customRoomsData?.customRooms,
  })

  const handleCopyLink = useCallback(
    (roomId) => {
      const link = `${window.location.origin}/${supportedLangCode}/meet/${roomId}`
      navigator.clipboard.writeText(link)
      setCopiedId(roomId)
      toast.success(ct.linkCopied || "Link copied!")
      setTimeout(() => setCopiedId(null), 2000)
    },
    [supportedLangCode, ct.linkCopied],
  )

  const handleJoinRoom = useCallback(
    (roomId) => {
      navigate(`/${supportedLangCode}/meet/${roomId}`)
    },
    [navigate, supportedLangCode],
  )

  const handleEditRoom = useCallback((room) => {
    setEditingRoom(room)
  }, [])

  const handleDelete = useCallback(
    async (roomId) => {
      try {
        await deleteCustomRoom(roomId).unwrap()
        toast.success(ct.deleteSuccess || "Đã xóa phòng thành công")
        refetch()
      } catch (err) {
        console.error("Failed to delete custom room:", err)
        toast.error(err?.data?.message || "Failed to delete room")
      }
    },
    [deleteCustomRoom, ct.deleteSuccess, refetch],
  )

  const hasActiveQuery = Boolean(appliedSearch || activeFilterCount > 0)

  return (
    <div className="flex flex-col gap-4 min-h-[calc(100vh-180px)]">
      {isCreateModalOpen && (
        <Suspense fallback={null}>
          <CreateRoomModal
            open={isCreateModalOpen}
            onCancel={() => setIsCreateModalOpen(false)}
            initialMode="group"
          />
        </Suspense>
      )}

      {editingRoom && (
        <Suspense fallback={null}>
          <EditRoomModal
            open={!!editingRoom}
            room={editingRoom}
            onClose={() => setEditingRoom(null)}
          />
        </Suspense>
      )}

      <WorkspaceRoomsToolbar
        tab="created"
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
      >
        <PillButton
          startIcon={<Plus />}
          onClick={() => setIsCreateModalOpen(true)}
        >
          {ct.create || "Tạo Phòng"}
        </PillButton>
      </WorkspaceRoomsToolbar>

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
            icon={Crown}
            title={
              hasActiveQuery
                ? t.rooms?.noSearchResults || "Không tìm thấy kết quả phù hợp"
                : ct.noRooms || "Bạn chưa có phòng nào"
            }
            description={
              hasActiveQuery
                ? t.rooms?.noSearchResultsDesc ||
                  "Thử thay đổi từ khóa tìm kiếm hoặc điều chỉnh bộ lọc của bạn."
                : isPro
                  ? ct.noRoomsSubtext ||
                    "Tạo phòng vĩnh viễn đầu tiên với tối đa 100 người tham gia!"
                  : ct.noRoomsSubtextFree ||
                    "Tạo phòng Nhóm miễn phí ngay, hoặc nâng cấp Pro để tạo phòng tùy chỉnh vĩnh viễn tối đa 100 người!"
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-2 w-full">
              {rooms.map((room) => (
                <CustomRoomCard
                  key={room.id || room.roomId}
                  room={room}
                  onEdit={handleEditRoom}
                  onDelete={handleDelete}
                  onCopyLink={handleCopyLink}
                  onJoin={handleJoinRoom}
                  copiedId={copiedId}
                  isDeleting={isDeleting}
                  ct={ct}
                />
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

export default React.memo(CreatedRoomsTab)
