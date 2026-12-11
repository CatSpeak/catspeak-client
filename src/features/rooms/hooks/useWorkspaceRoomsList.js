import { useState, useMemo, useCallback, useEffect } from "react"
import { toast } from "react-hot-toast"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGetMyRoomsQuery } from "@/store/api/roomsApi"

const PAGE_SIZE = 12

/**
 * Manages server-side search, filter, sort, pagination, and visibility-aware
 * polling for a workspace rooms tab ("created" | "bookmark").
 */
export const useWorkspaceRoomsList = ({ tab, fallbackItems = null }) => {
  const { t } = useLanguage()

  const [searchInputValue, setSearchInputValue] = useState("")
  const [appliedSearch, setAppliedSearch] = useState("")

  const [appliedRoomType, setAppliedRoomType] = useState("All")
  const [appliedVisibility, setAppliedVisibility] = useState("All")
  const [appliedActivity, setAppliedActivity] = useState("All")
  const [appliedLanguage, setAppliedLanguage] = useState("All")
  const [appliedSortField, setAppliedSortField] = useState("createdAt")
  const [appliedSortOrder, setAppliedSortOrder] = useState("desc")
  const [currentPage, setCurrentPage] = useState(1)

  const apiSort = useMemo(() => {
    if (appliedSortField === "name") {
      return appliedSortOrder === "asc" ? "name_asc" : "name_desc"
    }
    if (appliedSortField === "currentParticipantCount") {
      return "participants_desc"
    }
    if (appliedSortField === "createdAt") {
      return appliedSortOrder === "asc" ? "oldest" : "newest"
    }
    return "newest"
  }, [appliedSortField, appliedSortOrder])

  const [isTabVisible, setIsTabVisible] = useState(() =>
    typeof document !== "undefined"
      ? document.visibilityState === "visible"
      : true,
  )

  useEffect(() => {
    const onVis = () => setIsTabVisible(document.visibilityState === "visible")
    const onFocus = () => setIsTabVisible(true)
    const onBlur = () => setIsTabVisible(false)

    document.addEventListener("visibilitychange", onVis)
    window.addEventListener("focus", onFocus)
    window.addEventListener("blur", onBlur)
    return () => {
      document.removeEventListener("visibilitychange", onVis)
      window.removeEventListener("focus", onFocus)
      window.removeEventListener("blur", onBlur)
    }
  }, [])

  const queryParams = useMemo(() => {
    const base = {
      tab,
      search: appliedSearch.trim() || undefined,
      sort: apiSort,
      page: currentPage,
      pageSize: PAGE_SIZE,
      activity: appliedActivity !== "All" ? appliedActivity : undefined,
      language: appliedLanguage !== "All" ? appliedLanguage : undefined,
    }

    if (tab === "bookmark") {
      return base
    }

    return {
      ...base,
      roomType: appliedRoomType !== "All" ? appliedRoomType : undefined,
      visibility: appliedVisibility !== "All" ? appliedVisibility : undefined,
    }
  }, [
    tab,
    appliedSearch,
    apiSort,
    currentPage,
    appliedRoomType,
    appliedVisibility,
    appliedActivity,
    appliedLanguage,
  ])

  const {
    data: myRoomsResponse,
    isLoading: isMyRoomsLoading,
    isError,
    error,
    refetch,
  } = useGetMyRoomsQuery(queryParams, {
    pollingInterval: isTabVisible ? 15000 : 0,
    refetchOnFocus: true,
    refetchOnReconnect: true,
  })

  useEffect(() => {
    if (isError) {
      toast.error(
        error?.data?.message ||
          t.rooms?.loadError ||
          "Không thể tải danh sách phòng. Vui lòng thử lại.",
      )
    }
  }, [isError, error, t.rooms?.loadError])

  const rooms = useMemo(() => {
    if (Array.isArray(myRoomsResponse?.data?.items)) {
      return myRoomsResponse.data.items
    }
    if (Array.isArray(myRoomsResponse?.data)) {
      return myRoomsResponse.data
    }
    if (Array.isArray(myRoomsResponse?.items)) {
      return myRoomsResponse.items
    }
    if (Array.isArray(fallbackItems)) {
      return fallbackItems
    }
    return []
  }, [myRoomsResponse, fallbackItems])

  const totalCount =
    myRoomsResponse?.data?.totalCount ??
    myRoomsResponse?.totalCount ??
    rooms.length
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))

  const handleSearch = useCallback(() => {
    setAppliedSearch(searchInputValue)
    setCurrentPage(1)
  }, [searchInputValue])

  const handleSearchInputChange = useCallback((val) => {
    setSearchInputValue(val)
    if (val === "") {
      setAppliedSearch("")
      setCurrentPage(1)
    }
  }, [])

  const handleApplyFilter = useCallback((filters) => {
    if (filters.roomType !== undefined) setAppliedRoomType(filters.roomType)
    if (filters.visibility !== undefined) {
      setAppliedVisibility(filters.visibility)
    }
    if (filters.activity !== undefined) setAppliedActivity(filters.activity)
    if (filters.language !== undefined) setAppliedLanguage(filters.language)
    setCurrentPage(1)
  }, [])

  const handleApplySort = useCallback((field, order) => {
    setAppliedSortField(field)
    setAppliedSortOrder(order)
    setCurrentPage(1)
  }, [])

  const activeFilterCount = useMemo(() => {
    let count = 0
    if (tab === "created") {
      if (appliedRoomType !== "All") count++
      if (appliedVisibility !== "All") count++
    }
    if (appliedActivity !== "All") count++
    if (appliedLanguage !== "All") count++
    return count
  }, [
    tab,
    appliedRoomType,
    appliedVisibility,
    appliedActivity,
    appliedLanguage,
  ])

  return {
    rooms,
    totalCount,
    totalPages,
    currentPage,
    setCurrentPage,
    isLoading: isMyRoomsLoading && !myRoomsResponse,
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
  }
}
