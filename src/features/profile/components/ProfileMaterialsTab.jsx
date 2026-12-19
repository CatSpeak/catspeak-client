import React, { useState, useMemo, useEffect } from "react"
import { Search, LayoutGrid, TableProperties } from "lucide-react"
import SearchInput from "@/shared/components/ui/inputs/SearchInput"
import { IconButton } from "@/shared/components/ui/buttons"
import ChipFilter from "@/shared/components/ChipFilter"
import ProfileFolderItem from "./ProfileFolderItem"
import ProfileFileItem from "./ProfileFileItem"
import ProfileMaterialsSkeleton from "./ProfileMaterialsSkeleton"
import FluentCard from "@/shared/components/ui/FluentCard"
import { EmptyState } from "@/shared/components/ui/indicators"
import {
  useGetPersonalMaterialsQuery,
  useGetFolderTreeQuery,
  useRecordMaterialDownloadMutation,
  useRecordFolderDownloadMutation,
  useGetMaterialByShareTokenQuery,
  useGetFolderByShareTokenQuery,
  useGetPublicMaterialsByUserIdQuery,
} from "@/store/api/materialApi"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { useNavigate, useSearchParams } from "react-router-dom"
import toast from "react-hot-toast"

import ShareMaterialModal from "../../materials/components/teaching-material/ShareMaterialModal"
import DeleteFolderModal from "../../materials/components/teaching-material/DeleteFolderModal"
import PublicMaterialModal from "../../materials/components/teaching-material/PublicMaterialModal"
import FileDetailModal from "../../materials/components/teaching-material/FileDetailModal"
import MoveMaterialModal from "../../materials/components/teaching-material/MoveMaterialModal"
import RenameMaterialModal from "../../materials/components/teaching-material/RenameMaterialModal"
import BulkActionBar from "../../materials/components/teaching-material/BulkActionBar"
import FilePreviewModal from "@/shared/components/ui/FilePreviewModal"
import SaveSharedMaterialModal from "../../materials/components/teaching-material/SaveSharedMaterialModal"
import { useLanguage } from "@/shared/context/LanguageContext"
import useRoleOverride from "@/features/courses/components/RoleSwitcher"
import { downloadFolderAsZip } from "@/features/materials/utils/zipDownloader"
import {
  formatSize,
  isFolder,
  flattenFolders,
  downloadFile,
} from "../../materials/utils/materialUtils"

/**
 * F8: bulk download applies the same grant as a single download. A visitor
 * (not the owner) may only download items where both `allowDownload` and
 * `downloadAllowed` are not false, matching PublicMaterialModal/FilePreviewModal.
 */
export const selectBulkDownloadItems = (selectedItems, isOwnProfile) => {
  const isDownloadAllowed = (item) =>
    isOwnProfile ||
    (item.allowDownload !== false && item.downloadAllowed !== false)
  return {
    filesToDownload: (selectedItems || []).filter(
      (item) => !isFolder(item) && item.fileUrl && isDownloadAllowed(item),
    ),
    foldersToDownload: (selectedItems || []).filter(
      (item) => isFolder(item) && isDownloadAllowed(item),
    ),
  }
}

const ProfileMaterialsTab = ({ targetAccountId, isOwnProfile }) => {
  const { t } = useLanguage()
  const { isTeacher, isTeacherProfile } = useRoleOverride()
  // ISS-15: only an approved Teacher profile owns personal materials. Students
  // must not call /api/personal-materials (422 TEACHER_PROFILE_REQUIRED).
  const canManageTeacherMaterials = Boolean(isTeacher && isTeacherProfile)
  const canFetchPersonalMaterials = Boolean(
    isOwnProfile && canManageTeacherMaterials,
  )
  const navigate = useNavigate()
  const { formatDate } = useTimezone()
  const [searchParams, setSearchParams] = useSearchParams()
  const [viewLayout, setViewLayout] = useState("grid")
  const [searchQuery, setSearchQuery] = useState("")
  const [activeFilterTab, setActiveFilterTab] = useState("all")

  // Modals state
  const [isShareModalOpen, setIsShareModalOpen] = useState(false)
  const [isDeleteFolderOpen, setIsDeleteFolderOpen] = useState(false)
  const [isFileDetailOpen, setIsFileDetailOpen] = useState(false)
  const [isFilePreviewOpen, setIsFilePreviewOpen] = useState(false)
  const [isPublicMaterialModalOpen, setIsPublicMaterialModalOpen] =
    useState(false)
  const [isMoveModalOpen, setIsMoveModalOpen] = useState(false)
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false)
  const [isSaveSharedModalOpen, setIsSaveSharedModalOpen] = useState(false)

  // Selection state
  const [selectedItem, setSelectedItem] = useState(null)
  const [selectedItems, setSelectedItems] = useState([])
  const [deletingItem, setDeletingItem] = useState({
    id: null,
    name: "",
    count: 0,
    type: "folder",
  })

  const sharedMaterialToken = searchParams.get("sharedMaterialToken")
  const {
    data: sharedMaterialData,
    isError: isMaterialError,
    error: materialError,
    isFetching: isMaterialFetching,
  } = useGetMaterialByShareTokenQuery(sharedMaterialToken, {
    skip: !sharedMaterialToken,
  })
  const {
    data: sharedFolderData,
    isError: isFolderError,
    error: folderError,
    isFetching: isFolderFetching,
  } = useGetFolderByShareTokenQuery(sharedMaterialToken, {
    skip: !sharedMaterialToken,
  })

  useEffect(() => {
    const isFetchingShared = isMaterialFetching || isFolderFetching

    if (
      sharedMaterialToken &&
      !isFetchingShared &&
      isMaterialError &&
      isFolderError
    ) {
      const errorMsg =
        materialError?.data?.message ||
        folderError?.data?.message ||
        t.materials.materialNotFound
      toast.error(errorMsg)
      const nextParams = new URLSearchParams(searchParams)
      nextParams.delete("sharedMaterialToken")
      // R1-2: Students have no personal documents tab, so leaving ?tab=documents
      // behind would trap them on an empty hidden pane with no active tab.
      if (isOwnProfile && !canFetchPersonalMaterials) {
        nextParams.delete("tab")
      }
      setSearchParams(nextParams, { replace: true })
      // ISS-73: /workspace/materials is teacher-only. Students must stay on
      // their profile instead of being pushed into the teacher 404 route.
      if (isTeacher) {
        navigate("/workspace/materials", { replace: true })
      }
      return
    }

    if (sharedMaterialToken && (sharedMaterialData || sharedFolderData)) {
      const data =
        sharedMaterialData?.data ||
        sharedMaterialData ||
        sharedFolderData?.data ||
        sharedFolderData
      const ownerId = data?.owner?.id
      if (ownerId && String(ownerId) !== String(targetAccountId)) {
        navigate(
          `/workspace/profile/${ownerId}?tab=documents&sharedMaterialToken=${encodeURIComponent(sharedMaterialToken)}`,
          { replace: true },
        )
        return
      }
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedItem({
        ...data,
        fileUrl: data.fileUrl || data.previewUrl,
        fileName: data.fileName || data.name,
      })
      setIsPublicMaterialModalOpen(true)

      // Clean up the URL to prevent reopening the modal on tab switch.
      // R1-1: clone the params instead of mutating the router-owned object.
      const nextParams = new URLSearchParams(searchParams)
      nextParams.delete("sharedMaterialToken")
      setSearchParams(nextParams, { replace: true })
    }
  }, [
    sharedMaterialToken,
    sharedMaterialData,
    sharedFolderData,
    isMaterialError,
    isFolderError,
    isMaterialFetching,
    isFolderFetching,
    materialError,
    folderError,
    searchParams,
    setSearchParams,
    navigate,
    isTeacher,
    isOwnProfile,
    canFetchPersonalMaterials,
    targetAccountId,
    t,
  ])

  // Fetch API for owner
  const { data: materialsData, isLoading: isLoadingMaterials } =
    useGetPersonalMaterialsQuery(undefined, {
      skip: !canFetchPersonalMaterials,
    })
  const { data: treeData, isLoading: isLoadingTree } = useGetFolderTreeQuery(
    undefined,
    { skip: !canFetchPersonalMaterials },
  )

  // Fetch API for guest
  const { data: publicMaterialsData, isLoading: isLoadingPublicMaterials } =
    useGetPublicMaterialsByUserIdQuery(
      { targetAccountId },
      { skip: isOwnProfile || !targetAccountId },
    )

  const [recordDownload] = useRecordMaterialDownloadMutation()
  const [recordFolderDownload] = useRecordFolderDownloadMutation()

  const rawFoldersTree = useMemo(
    () => treeData?.data || treeData || [],
    [treeData],
  )
  const responseData = isOwnProfile
    ? materialsData?.data || materialsData || {}
    : publicMaterialsData?.data || publicMaterialsData || {}

  const baseFolders = useMemo(() => {
    if (isOwnProfile) {
      const metaMap = {}
      if (Array.isArray(responseData.folders)) {
        responseData.folders.forEach((f) => {
          metaMap[f.id] = f
        })
      }

      const nodesToProcess = searchQuery.trim()
        ? flattenFolders(rawFoldersTree)
        : rawFoldersTree

      return nodesToProcess.map((node) => {
        const id = node.folderId || node.id
        const meta = metaMap[id] || {}
        return {
          id,
          name: node.folderName || node.name || t.materials.untitledFolder,
          itemsCount:
            (meta.materialCount || node.materialCount || 0) +
            (meta.subFolderCount || node.subFolderCount || 0),
          updatedAt: formatDate(meta.updatedAt || node.updatedAt),
          isPublic: meta.isPublic !== undefined ? meta.isPublic : false,
          publicShareUrl: meta.publicShareUrl || node.publicShareUrl,
          shareToken: meta.shareToken || node.shareToken,
          isBookmarked: meta.isBookmarked || node.isBookmarked || false,
          allowDownload:
            meta.allowDownload !== undefined
              ? meta.allowDownload
              : node.allowDownload !== undefined
                ? node.allowDownload
                : true,
        }
      })
    } else {
      const folders = Array.isArray(responseData.folders)
        ? responseData.folders
        : []
      return folders.map((f) => ({
        id: f.id || f.folderId,
        name: f.name || f.folderName || t.materials.untitledFolder,
        itemsCount:
          (f.materialCount || f.itemsCount || 0) + (f.subFolderCount || 0),
        updatedAt: formatDate(f.updatedAt),
        isPublic: f.isPublic !== undefined ? f.isPublic : false,
        publicShareUrl: f.publicShareUrl,
        shareToken: f.shareToken,
        isBookmarked: f.isBookmarked || false,
        allowDownload: f.allowDownload !== undefined ? f.allowDownload : true,
      }))
    }
  }, [
    responseData.folders,
    rawFoldersTree,
    isOwnProfile,
    t.materials.untitledFolder,
    formatDate,
    searchQuery,
  ])

  const baseFiles = useMemo(() => {
    let rawFiles = Array.isArray(responseData.materials)
      ? responseData.materials.map((file) => ({
          ...file,
          id: file.materialId || file.id,
        }))
      : []

    return rawFiles.map((file) => ({
      id: file.id,
      name: file.fileName || file.name || t.materials.untitledFile,
      size: formatSize(file.fileSize || file.size || file.sizeBytes),
      date: formatDate(file.updatedAt),
      isPublic: file.isPublic !== undefined ? file.isPublic : false,
      allowDownload:
        file.allowDownload !== undefined ? file.allowDownload : true,
      fileUrl: file.fileUrl,
      ...file,
    }))
  }, [responseData.materials, t.materials.untitledFile, formatDate])

  const materials = useMemo(
    () => [...baseFolders, ...baseFiles],
    [baseFolders, baseFiles],
  )

  useEffect(() => {
    if (selectedItem) {
      const selectedIsFolder = isFolder(selectedItem)
      const updatedItem = materials.find(
        (m) => m.id === selectedItem.id && isFolder(m) === selectedIsFolder,
      )
      if (
        updatedItem &&
        (updatedItem.downloadCount !== selectedItem.downloadCount ||
          updatedItem.viewCount !== selectedItem.viewCount ||
          updatedItem.isPublic !== selectedItem.isPublic ||
          updatedItem.allowDownload !== selectedItem.allowDownload)
      ) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSelectedItem({
          ...updatedItem,
          type: selectedItem.type || updatedItem.type,
        })
      }
    }
  }, [materialsData, selectedItem, materials])

  const filterTabs = [
    {
      id: "all",
      label: t.materials.allTab,
    },
    {
      id: "public",
      label: t.materials.publicTab,
    },
    {
      id: "private",
      label: t.materials.privateTab,
    },
  ]

  const filteredFolders = useMemo(() => {
    return baseFolders.filter((folder) => {
      const matchSearch = folder.name
        .toLowerCase()
        .includes(searchQuery.toLowerCase())
      if (!isOwnProfile) return matchSearch
      if (activeFilterTab === "public") return matchSearch && folder.isPublic
      if (activeFilterTab === "private") return matchSearch && !folder.isPublic
      return matchSearch
    })
  }, [baseFolders, searchQuery, activeFilterTab, isOwnProfile])

  const filteredFiles = useMemo(() => {
    return baseFiles.filter((file) => {
      const matchSearch = file.name
        .toLowerCase()
        .includes(searchQuery.toLowerCase())
      if (!isOwnProfile) return matchSearch
      if (activeFilterTab === "public") return matchSearch && file.isPublic
      if (activeFilterTab === "private") return matchSearch && !file.isPublic
      return matchSearch
    })
  }, [baseFiles, searchQuery, activeFilterTab, isOwnProfile])

  const toggleSelection = (item) => {
    setSelectedItems((prev) => {
      const isSelected = prev.some(
        (i) => i.id === item.id && isFolder(i) === isFolder(item),
      )
      if (isSelected) {
        return prev.filter(
          (i) => !(i.id === item.id && isFolder(i) === isFolder(item)),
        )
      } else {
        return [...prev, item]
      }
    })
  }

  if (
    (canFetchPersonalMaterials && (isLoadingMaterials || isLoadingTree)) ||
    (!isOwnProfile && isLoadingPublicMaterials)
  ) {
    return <ProfileMaterialsSkeleton isOwnProfile={isOwnProfile} />
  }

  return (
    <div className="w-full flex flex-col gap-4 min-h-[500px]">
      <div className="flex flex-col gap-4">
        {/* Row 1: Search + View toggle */}
        <div className="flex items-center justify-between gap-4">
          <div className="w-full max-w-[360px]">
            <SearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder={t.materials.searchMaterialsPlaceholder}
            />
          </div>

          <div className="inline-flex shrink-0 items-center gap-2 rounded-full border bg-muted/50">
            <button
              type="button"
              onClick={() => setViewLayout("grid")}
              title="Grid view"
              aria-label="Grid view"
              aria-pressed={viewLayout === "grid"}
              className="group/icon flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors focus:outline-none touch-manipulation"
            >
              <span
                className={`pointer-events-none inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors ${
                  viewLayout === "grid"
                    ? "bg-[#990011] text-white shadow-sm"
                    : "bg-transparent text-muted-foreground hover:bg-neutral-200/80 hover:text-foreground dark:hover:bg-[#3D3D3D]"
                }`}
              >
                <LayoutGrid className="h-6 w-6 pointer-events-none" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => setViewLayout("list")}
              title="List view"
              aria-label="List view"
              aria-pressed={viewLayout === "list"}
              className="group/icon flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors focus:outline-none touch-manipulation"
            >
              <span
                className={`pointer-events-none inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors ${
                  viewLayout === "list"
                    ? "bg-[#990011] text-white shadow-sm"
                    : "bg-transparent text-muted-foreground hover:bg-neutral-200/80 hover:text-foreground dark:hover:bg-[#3D3D3D]"
                }`}
              >
                <TableProperties className="h-6 w-6 pointer-events-none" />
              </span>
            </button>
          </div>
        </div>

        {/* Row 2: Filters (own profile only) */}
        {isOwnProfile && (
          <ChipFilter
            items={filterTabs}
            value={activeFilterTab}
            onChange={setActiveFilterTab}
            wrapDesktop={false}
            className="flex items-center gap-2 overflow-x-auto scrollbar-hidden"
          />
        )}
      </div>

      {filteredFolders.length === 0 && filteredFiles.length === 0 ? (
        <FluentCard className="p-12 flex flex-col items-center justify-center">
          <EmptyState
            message={t.materials.noMaterialsFound}
            description={searchQuery ? t.materials.tryDifferentSearch : ""}
          />
        </FluentCard>
      ) : (
        <div className="flex flex-col gap-6">
          {filteredFolders.length > 0 && (
            <div>
              <h3 className="text-xl font-bold mb-4 text-gray-900 dark:text-white">
                {t.materials.folders}
              </h3>
              <div
                className={`grid gap-2 ${viewLayout === "grid" ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" : "grid-cols-1"}`}
              >
                {filteredFolders.map((folder) => {
                  const isSelected = selectedItems.some(
                    (item) => item.id === folder.id && isFolder(item),
                  )
                  return (
                    <ProfileFolderItem
                      key={folder.id}
                      title={folder.name}
                      totalItems={folder.itemsCount}
                      updatedAt={folder.updatedAt}
                      isPublic={folder.isPublic}
                      isBookmarked={folder.isBookmarked}
                      isOwnProfile={isOwnProfile}
                      allowDownload={folder.allowDownload}
                      isSelected={isSelected}
                      isSelectionMode={selectedItems.length > 0}
                      onToggleSelect={() => toggleSelection(folder)}
                      onClick={() => {
                        if (selectedItems.length > 0) {
                          toggleSelection(folder)
                        } else if (canFetchPersonalMaterials) {
                          navigate(`/workspace/materials/${folder.id}`)
                        }
                      }}
                      onDownload={() => {
                        recordFolderDownload(folder.id)
                        downloadFolderAsZip(
                          folder,
                          !isOwnProfile,
                          targetAccountId,
                          t,
                        )
                      }}
                      onShare={() => {
                        if (isOwnProfile) {
                          setSelectedItem(folder)
                          setIsShareModalOpen(true)
                        } else {
                          if (folder.shareToken) {
                            const link = `${window.location.origin}/shared-material/${folder.shareToken}`
                            navigator.clipboard.writeText(link)
                            toast.success(t.materials.copiedLink)
                          } else {
                            toast.error(t.materials.cannotGetShareLink)
                          }
                        }
                      }}
                      onRename={() => {
                        setSelectedItem(folder)
                        setIsRenameModalOpen(true)
                      }}
                      onDelete={() => {
                        setDeletingItem({
                          id: folder.id,
                          name: folder.name,
                          count: folder.itemsCount,
                          type: "folder",
                        })
                        setIsDeleteFolderOpen(true)
                      }}
                      onMove={() => {
                        setSelectedItem(folder)
                        setIsMoveModalOpen(true)
                      }}
                      onBookmark={
                        canManageTeacherMaterials
                          ? () => {
                              setSelectedItem(folder)
                              setIsSaveSharedModalOpen(true)
                            }
                          : undefined
                      }
                    />
                  )
                })}
              </div>
            </div>
          )}

          {filteredFiles.length > 0 && (
            <div>
              <h3 className="text-xl font-bold mb-4 text-gray-900 dark:text-white">
                {t.materials.files}
              </h3>
              <div
                className={`grid gap-2 ${viewLayout === "grid" ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" : "grid-cols-1"}`}
              >
                {filteredFiles.map((file) => {
                  const isSelected = selectedItems.some(
                    (item) => item.id === file.id && !isFolder(item),
                  )
                  return (
                    <ProfileFileItem
                      key={file.id}
                      title={file.name}
                      size={file.size}
                      date={file.date}
                      isPublic={file.isPublic}
                      fileUrl={file.fileUrl}
                      isOwnProfile={isOwnProfile}
                      allowDownload={file.allowDownload}
                      isList={viewLayout === "list"}
                      isSelected={isSelected}
                      isSelectionMode={selectedItems.length > 0}
                      onToggleSelect={() => toggleSelection(file)}
                      onClick={() => {
                        if (selectedItems.length > 0) {
                          toggleSelection(file)
                        } else {
                          setSelectedItem(file)
                          setIsFilePreviewOpen(true)
                        }
                      }}
                      onShare={() => {
                        if (isOwnProfile) {
                          setSelectedItem(file)
                          setIsShareModalOpen(true)
                        } else {
                          if (file.shareToken) {
                            const link = `${window.location.origin}/shared-material/${file.shareToken}`
                            navigator.clipboard.writeText(link)
                            toast.success(t.materials.copiedLink)
                          } else {
                            toast.error(t.materials.cannotGetShareLink)
                          }
                        }
                      }}
                      onRename={() => {
                        setSelectedItem(file)
                        setIsRenameModalOpen(true)
                      }}
                      onDelete={() => {
                        setDeletingItem({
                          id: file.id,
                          name: file.name,
                          count: 0,
                          type: "file",
                        })
                        setIsDeleteFolderOpen(true)
                      }}
                      onMove={() => {
                        setSelectedItem(file)
                        setIsMoveModalOpen(true)
                      }}
                      onEdit={() => {
                        setSelectedItem(file)
                        setIsFileDetailOpen(true)
                      }}
                      onDownload={() => downloadFile(file, recordDownload)}
                      onBookmark={
                        canManageTeacherMaterials
                          ? () => {
                              setSelectedItem(file)
                              setIsSaveSharedModalOpen(true)
                            }
                          : undefined
                      }
                    />
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {isOwnProfile && (
        <>
          <ShareMaterialModal
            open={isShareModalOpen}
            onClose={() => setIsShareModalOpen(false)}
            item={selectedItem}
          />

          <DeleteFolderModal
            open={isDeleteFolderOpen}
            onClose={() => setIsDeleteFolderOpen(false)}
            item={deletingItem}
            onSuccess={() => {
              setSelectedItems([])
              setIsDeleteFolderOpen(false)
            }}
          />

          <FileDetailModal
            open={isFileDetailOpen}
            onClose={() => setIsFileDetailOpen(false)}
            item={selectedItem}
            onDelete={() => {
              setIsFileDetailOpen(false)
              setDeletingItem({
                id: selectedItem.id,
                name: selectedItem.name,
                count: 0,
                type: "file",
              })
              setIsDeleteFolderOpen(true)
            }}
            onMove={() => {
              setIsFileDetailOpen(false)
              setTimeout(() => {
                setIsMoveModalOpen(true)
              }, 300)
            }}
          />

          <MoveMaterialModal
            open={isMoveModalOpen}
            onClose={() => {
              setIsMoveModalOpen(false)
              setSelectedItem(null)
            }}
            items={
              selectedItems.length > 0 && !selectedItem
                ? selectedItems
                : selectedItem
                  ? [selectedItem]
                  : []
            }
            currentFolderId={null}
            onSuccess={() => {
              setSelectedItems([])
              setIsMoveModalOpen(false)
              setSelectedItem(null)
            }}
          />

          <RenameMaterialModal
            open={isRenameModalOpen}
            onClose={() => setIsRenameModalOpen(false)}
            item={selectedItem}
          />
        </>
      )}

      <FilePreviewModal
        open={isFilePreviewOpen}
        onClose={() => setIsFilePreviewOpen(false)}
        item={selectedItem}
        isOwner={isOwnProfile}
      />

      <BulkActionBar
        selectedCount={selectedItems.length}
        onClearSelection={() => setSelectedItems([])}
        onDelete={
          isOwnProfile
            ? () => {
                if (selectedItems.length === 1) {
                  setDeletingItem({
                    id: selectedItems[0].id,
                    name: selectedItems[0].name,
                    count: 0,
                    type: isFolder(selectedItems[0]) ? "folder" : "file",
                  })
                } else {
                  setDeletingItem({
                    id: "bulk",
                    name: t.materials.selectedItemsCountLabel.replace(
                      "{{count}}",
                      selectedItems.length,
                    ),
                    count: 0,
                    type: "bulk",
                    items: selectedItems,
                  })
                }
                setIsDeleteFolderOpen(true)
              }
            : undefined
        }
        onDownload={() => {
          // F8: bulk download must honour the same view-only grant as a single
          // download. Owners can always download their own material.
          const { filesToDownload, foldersToDownload } =
            selectBulkDownloadItems(selectedItems, isOwnProfile)

          if (filesToDownload.length === 0 && foldersToDownload.length === 0) {
            toast.error(t.materials.noFilesToDownload)
            return
          }

          filesToDownload.forEach((file) => downloadFile(file, recordDownload))
          foldersToDownload.forEach((folder) => {
            recordFolderDownload(folder.id)
            downloadFolderAsZip(folder, !isOwnProfile, targetAccountId, t, true)
          })

          toast.success(
            t.materials.downloadingFiles.replace(
              "{{count}}",
              filesToDownload.length + foldersToDownload.length,
            ),
          )
          setSelectedItems([])
        }}
        onMove={
          isOwnProfile
            ? () => {
                setSelectedItem(null)
                setIsMoveModalOpen(true)
              }
            : undefined
        }
      />

      {canManageTeacherMaterials && (
        <SaveSharedMaterialModal
          open={isSaveSharedModalOpen}
          onClose={() => setIsSaveSharedModalOpen(false)}
          item={selectedItem}
          onSuccess={() => {
            setIsSaveSharedModalOpen(false)
          }}
        />
      )}

      <PublicMaterialModal
        open={isPublicMaterialModalOpen}
        onClose={() => setIsPublicMaterialModalOpen(false)}
        item={selectedItem}
        isOwner={Boolean(
          selectedItem &&
          isOwnProfile &&
          materials.some(
            (m) =>
              String(m.id) === String(selectedItem.id) &&
              isFolder(m) === isFolder(selectedItem),
          ),
        )}
      />
    </div>
  )
}

export default ProfileMaterialsTab
