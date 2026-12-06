import React, { useState, useMemo, useRef, useEffect } from "react"
import { useNavigate, useSearchParams, useLocation } from "react-router-dom"
import {
  Compass,
  RefreshCw,
  BookOpen,
  GraduationCap,
  ArrowUpDown,
  Filter,
  Users,
  Languages,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react"

import { useGetExploreCoursesQuery } from "@/store/api/coursesApi"
import { useGetExploreTeachersQuery } from "@/store/api/exploreTeachersApi"
import { useLanguage } from "@/shared/context/LanguageContext"
import { LoadingSpinner } from "@/shared/components/ui/indicators"

import CourseSearchInput from "../components/CourseSearchInput"
import CourseSelectFilter from "../components/CourseSelectFilter"
import ViewModeToggle from "../components/shared/ViewModeToggle"
import StudentCourseCard from "../student/components/StudentCourseCard"
import ClassCard from "../components/ClassCard"
import TeacherCard from "../components/TeacherCard"
import CourseTabs from "../components/CourseTabs"
import ExploreCoursesFilterModal from "../components/ExploreCoursesFilterModal"
import { resolveItemLayout } from "../utils/catalogLayout"
import { getExploreTeachersTotal } from "../utils/teacherUtils"
import { formatCurrencyVND } from "../utils/courseUtils"
import { copyShareLink } from "@/shared/utils/shareUtils"

const PAGE_SIZE = 12
const TAB_TYPES = ["all", "courses", "classes", "teachers"]

const PaginationControls = ({ currentPage, totalPages, onChange }) => {
  if (totalPages <= 1) return null

  const navButtonClass = (disabled) =>
    `w-[38px] h-[38px] rounded-full flex items-center justify-center transition-all ${
      disabled
        ? "bg-[#7B7979] dark:bg-[#333333] text-[#E2E2E2] dark:text-gray-400 opacity-35 cursor-not-allowed"
        : "border border-[#990011] dark:border-[#FF6B6B] text-[#990011] dark:text-[#FF6B6B] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
    }`

  return (
    <div className="flex items-center justify-center gap-3 pb-4 select-none flex-wrap">
      <button
        type="button"
        aria-label="First page"
        onClick={() => onChange(1)}
        disabled={currentPage === 1}
        className={navButtonClass(currentPage === 1)}
      >
        <ChevronsLeft size={16} />
      </button>

      <button
        type="button"
        aria-label="Previous page"
        onClick={() => onChange(currentPage - 1)}
        disabled={currentPage === 1}
        className={navButtonClass(currentPage === 1)}
      >
        <ChevronLeft size={16} />
      </button>

      {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
        const isActive = page === currentPage
        return (
          <button
            key={page}
            type="button"
            aria-current={isActive ? "page" : undefined}
            onClick={() => onChange(page)}
            className={`w-[38px] h-[38px] rounded-full font-semibold text-sm flex items-center justify-center transition-all cursor-pointer ${
              isActive
                ? "bg-[#990011] text-white shadow-sm"
                : "border border-[#990011] dark:border-[#FF6B6B] text-[#990011] dark:text-[#FF6B6B] hover:bg-red-50 dark:hover:bg-red-950/30"
            }`}
          >
            {String(page).padStart(2, "0")}
          </button>
        )
      })}

      <button
        type="button"
        aria-label="Next page"
        onClick={() => onChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        className={navButtonClass(currentPage === totalPages)}
      >
        <ChevronRight size={16} />
      </button>

      <button
        type="button"
        aria-label="Last page"
        onClick={() => onChange(totalPages)}
        disabled={currentPage === totalPages}
        className={navButtonClass(currentPage === totalPages)}
      >
        <ChevronsRight size={16} />
      </button>
    </div>
  )
}

const normalizeExploreLanguage = (value) => {
  const code = String(value || "").trim().toLowerCase()
  if (code === "zh" || code === "chinese") return "chinese"
  if (code === "en" || code === "english") return "english"
  if (code === "ja" || code === "japanese") return "japanese"
  if (code === "vi" || code === "vn" || code === "vietnamese") return "vietnamese"
  return "all"
}

const ExploreCoursesPage = () => {
  const { t, language } = useLanguage()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const isWorkspace = pathname.startsWith("/workspace")
  const c = t.courses || {}
  const sc = c.student || {}
  const dict = t.nav || {}

  // Filter States
  const [contentType, setContentType] = useState(() =>
    TAB_TYPES.includes(searchParams.get("type"))
      ? searchParams.get("type")
      : "all",
  ) // "all" | "courses" | "classes" | "teachers"
  const [selectedLanguage, setSelectedLanguage] = useState(() =>
    normalizeExploreLanguage(searchParams.get("language")),
  )
  const [selectedStatus, setSelectedStatus] = useState("all") // "all" | "open" | "upcoming" | "closed"
  const [sortOrder, setSortOrder] = useState("default") // "default" | "price_asc" | "relevance"
  const [viewMode, setViewMode] = useState("grid") // "grid" | "list"
  const [minPriceInput, setMinPriceInput] = useState("")
  const [maxPriceInput, setMaxPriceInput] = useState("")
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false)

  // Teacher Filter & Pagination States
  const [teacherPage, setTeacherPage] = useState(1)
  const [teacherSort, setTeacherSort] = useState("default")
  const catalogSectionRef = useRef(null)

  // Search input state (typing) vs applied search query (submitted on Enter / search button)
  const [searchInputValue, setSearchInputValue] = useState("")
  const [appliedSearchQuery, setAppliedSearchQuery] = useState("")
  const [currentPage, setCurrentPage] = useState(1)

  // Debounce search when on teacher tab (300ms)
  useEffect(() => {
    if (contentType !== "teachers") return
    const timer = setTimeout(() => {
      setAppliedSearchQuery(searchInputValue.trim())
      setTeacherPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInputValue, contentType])

  // Explore Teachers API Query
  const apiLanguage = selectedLanguage !== "all" ? selectedLanguage : undefined

  const exploreTeachersQuery = useGetExploreTeachersQuery(
    {
      page: teacherPage,
      pageSize: 6,
      search: appliedSearchQuery || undefined,
      language: apiLanguage,
      sort: teacherSort !== "default" ? teacherSort : undefined,
    },
    { skip: contentType !== "teachers" },
  )

  const isTeachersLoading = exploreTeachersQuery.isLoading
  const isTeachersFetching = exploreTeachersQuery.isFetching
  const teachersError = exploreTeachersQuery.error
  const refetchTeachers = exploreTeachersQuery.refetch

  const teachersList = useMemo(() => {
    const raw = exploreTeachersQuery.data?.data
    return Array.isArray(raw) ? raw : []
  }, [exploreTeachersQuery.data])

  const teacherPagination = exploreTeachersQuery.data?.pagination || {}
  const totalTeachers = getExploreTeachersTotal(exploreTeachersQuery.data)
  const teacherTotalPages = Math.max(
    1,
    Number(
      teacherPagination.totalPages ||
      Math.ceil(totalTeachers / 6) ||
      1,
    ),
  )

  const sortOptions = [
    { value: "default", label: sc.sortDefault || "Mới nhất" },
    { value: "price_asc", label: sc.sortPriceAsc || "Giá thấp đến cao" },
    { value: "relevance", label: sc.sortRelevance || "Độ tương quan" },
  ]

  const teacherSortOptions = [
    {
      value: "default",
      label: sc.sortFeatured || "Nổi bật",
    },
    { value: "rating", label: sc.sortRating || "Đánh giá cao nhất" },
    { value: "students", label: sc.sortStudents || "Nhiều học viên nhất" },
    { value: "newest", label: sc.sortNewest || "Mới tham gia" },
  ]

  const languageFilterOptions = [
    { value: "all", label: sc.allLanguages || "Tất cả ngôn ngữ" },
    { value: "english", label: sc.languages?.English || "English" },
    { value: "chinese", label: sc.languages?.Chinese || "Chinese" },
    { value: "japanese", label: sc.languages?.Japanese || "Japanese" },
    { value: "vietnamese", label: sc.languages?.Vietnamese || "Vietnamese" },
  ]

  const enrollmentStatusOptions = [
    { value: "all", label: sc.enrollmentStatusAll || "Tất cả" },
    { value: "open", label: sc.enrollmentStatusOpen || "Đang mở đăng ký" },
    {
      value: "upcoming",
      label: sc.enrollmentStatusUpcoming || "Chưa mở đăng ký",
    },
    { value: "closed", label: sc.enrollmentStatusClosed || "Đã đóng đăng ký" },
  ]

  const categoryTabs = [
    { value: "all", label: sc.tabAllCatalog || "Tất cả", icon: Compass },
    { value: "courses", label: sc.tabCourses || "Khóa học", icon: BookOpen },
    { value: "classes", label: sc.tabClasses || "Lớp học", icon: GraduationCap },
    { value: "teachers", label: sc.tabTeachers || "Giảng viên", icon: Users },
  ]

  // Parse numeric prices
  const minPriceNum =
    minPriceInput !== "" && !isNaN(Number(minPriceInput))
      ? Number(minPriceInput)
      : undefined
  const maxPriceNum =
    maxPriceInput !== "" && !isNaN(Number(maxPriceInput))
      ? Number(maxPriceInput)
      : undefined

  // Explore Courses/Classes API Query
  const exploreCatalogQuery = useGetExploreCoursesQuery(
    {
      page: currentPage,
      pageSize: PAGE_SIZE,
      search: appliedSearchQuery || undefined,
      type: contentType !== "all" && contentType !== "teachers" ? contentType : undefined,
      enrollmentStatus: selectedStatus !== "all" ? selectedStatus : undefined,
      sort: sortOrder !== "default" ? sortOrder : undefined,
      minPrice: minPriceNum,
      maxPrice: maxPriceNum,
      language: apiLanguage,
    },
    {
      skip: contentType === "teachers",
    },
  )

  const isLoading = exploreCatalogQuery.isLoading
  const isFetching = exploreCatalogQuery.isFetching
  const error = exploreCatalogQuery.error
  // ISS-49: a 400 INVALID_PRICE_RANGE from the API is a filter problem, not a
  // network failure, so the alert must say exactly that.
  const isInvalidPriceError =
    error?.status === 400 ||
    error?.data?.errorCode === "INVALID_PRICE_RANGE" ||
    error?.data?.message === "INVALID_PRICE_RANGE"

  // Numbered pagination reads one page at a time from the API envelope.
  const catalogItems = useMemo(() => {
    const raw =
      exploreCatalogQuery.data?.data ||
      exploreCatalogQuery.data?.items ||
      exploreCatalogQuery.data?.courses
    return Array.isArray(raw) ? raw : []
  }, [exploreCatalogQuery.data])

  const catalogPagination = exploreCatalogQuery.data?.pagination || {}
  const totalCatalogItems = Math.max(
    0,
    Number(
      catalogPagination.totalItems ??
      exploreCatalogQuery.data?.total ??
      exploreCatalogQuery.data?.count ??
      catalogItems.length,
    ) || 0,
  )
  const catalogTotalPages = Math.max(
    1,
    Number(catalogPagination.totalPages) ||
    Math.ceil(totalCatalogItems / PAGE_SIZE) ||
    1,
  )

  const handleSearchSubmit = (val) => {
    setAppliedSearchQuery((val || "").trim())
    setCurrentPage(1)
    setTeacherPage(1)
  }

  const handleSelectStatus = (val) => {
    setSelectedStatus(val)
    setCurrentPage(1)
  }

  const handleApplyModalFilters = ({
    enrollmentStatus,
    language: nextLanguage,
    minPrice,
    maxPrice,
  }) => {
    const normalizedLang = normalizeExploreLanguage(nextLanguage)
    setSelectedStatus(enrollmentStatus)
    setSelectedLanguage(normalizedLang)
    setMinPriceInput(minPrice)
    setMaxPriceInput(maxPrice)
    setCurrentPage(1)
    setTeacherPage(1)
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (normalizedLang === "all") next.delete("language")
        else next.set("language", normalizedLang)
        return next
      },
      { replace: true },
    )
  }

  const handleOpenCourseDetail = (course) => {
    if (!course?.id) return
    const courseId = encodeURIComponent(String(course.id))
    if (isWorkspace) {
      navigate(`/workspace/explore-courses/details/${courseId}`)
    } else {
      navigate(`/explore-courses/details/${courseId}`)
    }
  }

  const handleOpenClassDetail = (cls) => {
    if (!cls?.id) return
    const classId = encodeURIComponent(String(cls.id))
    if (cls.isEnrolled) {
      navigate(`/workspace/learning/class/${classId}`)
    } else {
      navigate(
        `${isWorkspace ? "/workspace" : ""}/explore-courses/class/${classId}`,
      )
    }
  }

  const handleSelectLanguage = (value) => {
    const normalized = normalizeExploreLanguage(value)
    setSelectedLanguage(normalized)
    setCurrentPage(1)
    setTeacherPage(1)
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (normalized === "all") next.delete("language")
        else next.set("language", normalized)
        return next
      },
      { replace: true },
    )
  }

  const handleClearPriceFilter = () => {
    setMinPriceInput("")
    setMaxPriceInput("")
    setCurrentPage(1)
  }

  const handleCatalogPageChange = (newPage) => {
    const validPage = Math.max(1, Math.min(catalogTotalPages, newPage))
    if (validPage === currentPage) return
    setCurrentPage(validPage)
    if (catalogSectionRef.current?.scrollIntoView) {
      catalogSectionRef.current.scrollIntoView({
        behavior: "smooth",
        block: "start",
      })
    } else if (typeof window !== "undefined" && window.scrollTo) {
      window.scrollTo({ top: 0, behavior: "smooth" })
    }
  }

  const handleTeacherPageChange = (newPage) => {
    const validPage = Math.max(1, Math.min(teacherTotalPages, newPage))
    setTeacherPage(validPage)
    if (catalogSectionRef.current?.scrollIntoView) {
      catalogSectionRef.current.scrollIntoView({
        behavior: "smooth",
        block: "start",
      })
    } else if (typeof window !== "undefined" && window.scrollTo) {
      window.scrollTo({ top: 0, behavior: "smooth" })
    }
  }

  const handleClearTeacherFilters = () => {
    setSearchInputValue("")
    setAppliedSearchQuery("")
    setTeacherSort("default")
    setSelectedLanguage("all")
    setTeacherPage(1)
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete("language")
        return next
      },
      { replace: true },
    )
  }

  const handleClearFilters = () => {
    setSearchInputValue("")
    setAppliedSearchQuery("")
    setSelectedStatus("all")
    setSelectedLanguage("all")
    setContentType("all")
    setSortOrder("default")
    setMinPriceInput("")
    setMaxPriceInput("")
    setCurrentPage(1)
    setTeacherPage(1)
    setTeacherSort("default")
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete("language")
        next.delete("type")
        return next
      },
      { replace: true },
    )
  }

  const handleShareCourse = async (item) => {
    const shareUrl = `${window.location.origin}/explore-courses/details/${item.id || item._id}`
    await copyShareLink({
      url: shareUrl,
      successMessage: c.courseDetail?.linkCopied || "Link copied!",
      errorMessage: c.courseDetail?.linkCopyFailed || "Failed to copy link",
    })
  }

  const handleShareClass = async (item) => {
    const shareUrl = `${window.location.origin}/explore-courses/class/${item.id || item._id}`
    await copyShareLink({
      url: shareUrl,
      successMessage: c.classDetail?.linkCopied || "Link copied!",
      errorMessage: c.classDetail?.linkCopyFailed || "Failed to copy link",
    })
  }

  const hasPriceFilter = minPriceInput !== "" || maxPriceInput !== ""
  const selectedLanguageLabel =
    languageFilterOptions.find((option) => option.value === selectedLanguage)
      ?.label || selectedLanguage
  const priceChipText = [minPriceInput, maxPriceInput]
    .filter((value) => value !== "")
    .map((value) => formatCurrencyVND(Number(value)))
    .join(" - ")
  const activeFilterChips = []
  if (selectedLanguage !== "all") {
    activeFilterChips.push({
      key: "language",
      label: `${sc.languagePrefix || "Ngôn ngữ:"} ${selectedLanguageLabel}`,
      onRemove: () => handleSelectLanguage("all"),
    })
  }
  if (hasPriceFilter) {
    activeFilterChips.push({
      key: "price",
      label: `${sc.pricePrefix || "Giá:"} ${priceChipText}`,
      onRemove: handleClearPriceFilter,
    })
  }
  const hasActiveModalFilters =
    hasPriceFilter || selectedStatus !== "all" || selectedLanguage !== "all"
  const hasActiveFilters =
    appliedSearchQuery !== "" ||
    contentType !== "all" ||
    sortOrder !== "default" ||
    selectedStatus !== "all" ||
    selectedLanguage !== "all" ||
    hasPriceFilter ||
    teacherSort !== "default"

  const modalEnrollmentStatus = selectedStatus

  // Check if we are loading initial page or after filter changes
  const isInitialLoading = (isLoading || isFetching) && currentPage === 1
  const isInitialTeachersLoading =
    (isTeachersLoading || isTeachersFetching) && teacherPage === 1

  return (
    <div
      className={`flex flex-col gap-6 text-[#2e2e2e] dark:text-gray-200 ${isWorkspace ? "" : "p-4 sm:p-6 pb-24 sm:pb-24"}`}
    >
      {/* ─── Header & Subtitle ─── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-950 dark:text-white tracking-tight flex items-center gap-2.5">
            <Compass size={28} className="text-[#b20a1c] dark:text-[#FF6B6B]" />
            <span>{dict.exploreCourses || "Explore Courses"}</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-gray-400 font-medium mt-1">
            {sc.exploreCoursesSubtitle ||
              "Discover and enroll in top language courses and standalone classes to start your learning journey."}
          </p>
        </div>
      </div>

      {/* ─── Category Tabs & Filter Button ─── */}
      <div className="flex items-center justify-between border-b border-border/80 dark:border-[#3F3F3F] pb-px">
        <CourseTabs
          tabs={categoryTabs}
          activeTab={contentType}
          onChange={(tab) => {
            setContentType(tab)
            setCurrentPage(1)
            setSearchParams(
              (prev) => {
                const next = new URLSearchParams(prev)
                if (tab === "all") next.delete("type")
                else next.set("type", tab)
                return next
              },
              { replace: true },
            )
          }}
        />

        {/* Filter Modal Trigger Button (>= sm only, courses/classes only) */}
        {contentType !== "teachers" && (
          <button
            type="button"
            onClick={() => setIsFilterModalOpen(true)}
            className="hidden sm:flex items-center gap-1.5 pb-3 text-sm font-bold text-[#b20a1c] dark:text-[#FF6B6B] hover:opacity-85 transition-all cursor-pointer bg-transparent border-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b20a1c] dark:focus-visible:ring-red-400"
          >
            <Filter size={16} className="text-[#b20a1c] dark:text-[#FF6B6B]" />
            <span>{sc.filter || "Bộ lọc"}</span>
            {hasActiveModalFilters && (
              <span className="w-2 h-2 rounded-full bg-[#b20a1c] dark:bg-[#FF6B6B]" />
            )}
          </button>
        )}
      </div>

      {/* ─── Explore Courses Filter Modal ─── */}
      <ExploreCoursesFilterModal
        open={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        initialEnrollmentStatus={modalEnrollmentStatus}
        initialLanguage={selectedLanguage}
        initialMinPrice={minPriceInput}
        initialMaxPrice={maxPriceInput}
        onApply={handleApplyModalFilters}
      />

      {/* ─── Filter Section (2 Rows, No Parent Border/Card) ─── */}
      <div className="flex flex-col gap-4">
        {/* Row 1: Search Input, Sort Selector, View Mode Toggle */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 w-full">
          {/* Left Block: Search Input */}
          <div className="flex items-center gap-2.5 flex-1 min-w-0 max-w-[878px]">
            {/* Search Input (rounded-full, no border, white bg) */}
            <div className="flex-1 min-w-0">
              <CourseSearchInput
                value={searchInputValue}
                onChange={setSearchInputValue}
                onSearch={handleSearchSubmit}
                placeholder={
                  contentType === "teachers"
                    ? sc.searchTeacherPlaceholder ||
                    "Tìm theo tên giảng viên, chuyên môn,..."
                    : sc.searchPlaceholder ||
                    "Tìm kiếm theo tên khóa học, lớp học hoặc giảng viên..."
                }
                className="w-full"
                inputClassName="w-full h-11 pl-5 pr-11 bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] outline-none rounded-full text-sm font-normal text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-gray-500 shadow-sm focus:ring-2 focus:ring-[#b20a1c]/20 transition-all"
              />
            </div>
          </div>

          {/* Right Controls */}
          {contentType === "teachers" ? (
            <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 flex-wrap">
              {/* Language Filter (keeps ?language= visible on the teachers tab) */}
              <CourseSelectFilter
                value={selectedLanguage}
                onChange={handleSelectLanguage}
                options={languageFilterOptions}
                icon={Languages}
                variant="ghost"
              />

              {selectedLanguage !== "all" && (
                <button
                  type="button"
                  onClick={() => handleSelectLanguage("all")}
                  aria-label={sc.clearFilters || "Xóa bộ lọc"}
                  className="h-8 px-3 rounded-full bg-[#FFF0F2] dark:bg-rose-950/40 text-[#b20a1c] dark:text-[#FF6B6B] text-xs font-bold flex items-center gap-1.5 border border-rose-200/60 dark:border-rose-900/50 cursor-pointer hover:opacity-85 transition-all"
                >
                  <span className="truncate max-w-[140px]">
                    {selectedLanguageLabel}
                  </span>
                  <X size={12} />
                </button>
              )}

              {/* Teacher Sort Filter */}
              <CourseSelectFilter
                value={teacherSort}
                onChange={(val) => {
                  setTeacherSort(val)
                  setTeacherPage(1)
                }}
                options={teacherSortOptions}
                icon={ArrowUpDown}
                variant="ghost"
              />

              {/* View Mode Toggle */}
              <ViewModeToggle
                value={viewMode}
                onChange={setViewMode}
                className="flex shrink-0"
              />
            </div>
          ) : (
            <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 flex-wrap">
              {/* Filter Modal Trigger Button (< sm only) */}
              <button
                type="button"
                onClick={() => setIsFilterModalOpen(true)}
                className="sm:hidden h-11 px-4 rounded-full bg-[#b20a1c] hover:bg-[#960817] text-white text-sm font-bold flex items-center gap-1.5 transition-all cursor-pointer border-0 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b20a1c] focus-visible:ring-offset-2 active:scale-95 shrink-0"
              >
                <Filter size={15} className="text-white" />
                <span>{sc.filter || "Bộ lọc"}</span>
                {hasActiveModalFilters && (
                  <span className="w-2 h-2 rounded-full bg-white" />
                )}
              </button>

              {/* Sort Order Selector (ghost variant: no bg, border, font normal) */}
              <CourseSelectFilter
                value={sortOrder}
                onChange={(val) => {
                  setSortOrder(val)
                  setCurrentPage(1)
                }}
                options={sortOptions}
                icon={ArrowUpDown}
                variant="ghost"
              />

              {/* View Mode Toggle (white bg, rounded-full container, circular buttons) */}
              <ViewModeToggle
                value={viewMode}
                onChange={setViewMode}
                className="flex shrink-0"
              />
            </div>
          )}
        </div>

        {/* Row 2: Status single-select list (only for courses/classes, visible on >= sm) */}
        {contentType !== "teachers" && (
          <div className="hidden sm:flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-slate-700 dark:text-gray-300 mr-1">
              {sc.statusLabel || "Trạng thái:"}
            </span>

            {enrollmentStatusOptions.map((opt) => {
              const isSelected = selectedStatus === opt.value

              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectStatus(opt.value)}
                  className={`h-8 px-4 rounded-full text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b20a1c] dark:focus-visible:ring-red-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0F0F0F] ${isSelected
                      ? "bg-[#b20a1c] text-white shadow-sm"
                      : "bg-white dark:bg-[#1A1A1A] text-slate-600 dark:text-gray-300 hover:bg-slate-100 dark:hover:bg-[#2A2A2A] hover:text-slate-900 dark:hover:text-white border border-border dark:border-[#3F3F3F] shadow-sm"
                    }`}
                >
                  <span>{opt.label}</span>
                </button>
              )
            })}
          </div>
        )}

        {/* Row 3: Active modal-filter summary chips (language, price range) */}
        {contentType !== "teachers" && activeFilterChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-slate-700 dark:text-gray-300 mr-1">
              {sc.activeFiltersLabel || "Bộ lọc đang áp dụng:"}
            </span>
            {activeFilterChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onRemove}
                className="h-8 px-3 rounded-full bg-[#FFF0F2] dark:bg-rose-950/40 text-[#b20a1c] dark:text-[#FF6B6B] text-xs font-bold flex items-center gap-1.5 border border-rose-200/60 dark:border-rose-900/50 cursor-pointer hover:opacity-85 transition-all"
                title={`${chip.label} — ${sc.clear || "Xóa"}`}
              >
                <span className="truncate max-w-[200px]">{chip.label}</span>
                <X size={12} />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ─── Catalog Section ─── */}
      <div
        ref={catalogSectionRef}
        aria-busy={contentType === "teachers" ? isTeachersFetching : isFetching}
      >
        {contentType === "teachers" ? (
          /* ─────────────── TEACHERS VIEW ─────────────── */
          isInitialTeachersLoading ? (
            /* Teacher Skeleton Loader */
            viewMode === "list" ? (
              <div className="flex flex-col gap-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="rounded-2xl border border-slate-200 dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] p-4 sm:p-5 shadow-sm flex flex-col md:flex-row items-start md:items-center gap-4 sm:gap-6 animate-pulse"
                  >
                    <div className="flex items-center gap-4 flex-1 min-w-0 w-full">
                      <div className="w-16 h-16 rounded-full bg-slate-200 dark:bg-[#2A2A2A] shrink-0" />
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="h-4 bg-slate-200 dark:bg-[#2A2A2A] rounded-md w-40" />
                        <div className="h-3 bg-slate-100 dark:bg-[#222222] rounded-md w-56" />
                        <div className="h-3 bg-slate-100 dark:bg-[#222222] rounded-md w-28" />
                      </div>
                    </div>
                    <div className="flex items-center gap-4 w-full md:w-auto pt-3 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-[#333333] shrink-0">
                      <div className="h-8 bg-slate-100 dark:bg-[#222222] rounded-xl w-40" />
                      <div className="h-9 bg-slate-200 dark:bg-[#2A2A2A] rounded-xl w-32" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="rounded-2xl border border-slate-200 dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] p-6 shadow-sm flex flex-col items-center gap-3 animate-pulse"
                  >
                    <div className="w-[72px] h-[72px] rounded-full bg-slate-200 dark:bg-[#2A2A2A]" />
                    <div className="h-4 bg-slate-200 dark:bg-[#2A2A2A] rounded-md w-32 mt-2" />
                    <div className="h-3 bg-slate-100 dark:bg-[#222222] rounded-md w-48" />
                    <div className="h-3 bg-slate-100 dark:bg-[#222222] rounded-md w-28" />
                    <div className="h-8 bg-slate-100 dark:bg-[#222222] rounded-xl w-full mt-2" />
                    <div className="h-9 bg-slate-200 dark:bg-[#2A2A2A] rounded-xl w-full mt-2" />
                  </div>
                ))}
              </div>
            )
          ) : teachersError && teachersList.length === 0 ? (
            <div
              role="alert"
              className="flex min-h-[300px] flex-col items-center justify-center gap-3 rounded-3xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/20 p-6 text-center"
            >
              <h3 className="text-lg font-extrabold text-red-800 dark:text-red-300">
                {sc.loadErrorTitle || "Unable to load data"}
              </h3>
              <p className="max-w-sm text-sm font-semibold text-red-700 dark:text-red-400">
                {sc.loadErrorDescription ||
                  "Check your connection and try again."}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => refetchTeachers()}
                  disabled={isTeachersFetching}
                  className="mt-1 flex h-9 items-center gap-1.5 rounded-full border border-red-200 dark:border-red-900/50 bg-white dark:bg-[#1A1A1A] px-5 text-xs font-extrabold text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/40 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RefreshCw size={13} aria-hidden="true" />
                  <span>{isTeachersFetching ? (sc.retrying || "Retrying...") : (sc.retry || "Retry")}</span>
                </button>
                {(appliedSearchQuery || teacherSort !== "default" || selectedLanguage !== "all") && (
                  <button
                    type="button"
                    onClick={handleClearTeacherFilters}
                    className="mt-1 h-9 rounded-full bg-[#b20a1c] hover:bg-[#960817] px-5 text-xs font-extrabold text-white transition-all cursor-pointer active:scale-95"
                  >
                    {sc.clearFilters || "Xóa bộ lọc"}
                  </button>
                )}
              </div>
            </div>
          ) : teachersList.length === 0 ? (
            <div
              role="status"
              className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-3xl border border-border/80 dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] p-8 text-center shadow-sm"
            >
              <Users
                size={52}
                aria-hidden="true"
                className="text-slate-300 dark:text-gray-600 stroke-[1.2]"
              />
              <h3 className="text-lg font-extrabold text-slate-800 dark:text-white">
                {sc.noTeachersFound || "Không tìm thấy giảng viên"}
              </h3>
              <p className="max-w-xs text-sm font-semibold text-slate-500 dark:text-gray-400">
                {sc.noTeachersFoundDesc ||
                  "Thử thay đổi từ khóa tìm kiếm hoặc sắp xếp."}
              </p>
              {(appliedSearchQuery || teacherSort !== "default" || selectedLanguage !== "all") && (
                <button
                  type="button"
                  onClick={handleClearTeacherFilters}
                  className="mt-2 h-9 rounded-full bg-[#b20a1c] hover:bg-[#960817] px-5 text-xs font-extrabold text-white transition-all cursor-pointer active:scale-95"
                >
                  {sc.clearFilters || "Xóa bộ lọc"}
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-8">
              {/* Teachers Grid / List */}
              <div
                className={
                  viewMode === "list"
                    ? "flex flex-col gap-4"
                    : "grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
                }
              >
                {teachersList.map((teacher) => (
                  <TeacherCard
                    key={teacher.id || teacher.slug}
                    teacher={teacher}
                    viewMode={viewMode}
                    language={language}
                    t={sc}
                  />
                ))}
              </div>

              {/* Pagination & Count Summary (Matching Mockup) */}
              <div className="flex flex-col items-center justify-center gap-4 pt-2">
                {/* Text: Hiển thị 6 trên 48 giảng viên */}
                <p className="text-xs text-slate-500 dark:text-gray-400 font-normal text-center">
                  {sc.showingTeachers
                    ? sc.showingTeachers
                      .replace("{{count}}", String(teachersList.length))
                      .replace("{{total}}", String(totalTeachers))
                    : `Hiển thị ${teachersList.length} trên ${totalTeachers} giảng viên`}
                </p>

                <PaginationControls
                  currentPage={teacherPage}
                  totalPages={teacherTotalPages}
                  onChange={handleTeacherPageChange}
                />

              </div>
            </div>
          )
        ) : isInitialLoading ? (
          /* Initial / Filter Change Skeleton Loader */
          viewMode === "grid" ? (
            <div className="grid grid-cols-1 gap-6 auto-rows-fr sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-3xl border border-border/80 dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] p-4 shadow-sm flex flex-col gap-4 animate-pulse"
                >
                  <div className="aspect-[16/10] w-full bg-slate-200 dark:bg-[#2A2A2A] rounded-2xl" />
                  <div className="space-y-2">
                    <div className="h-4 bg-slate-200 dark:bg-[#2A2A2A] rounded-md w-3/4" />
                    <div className="h-3 bg-slate-100 dark:bg-[#222222] rounded-md w-1/2" />
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-[#333333] mt-auto">
                    <div className="h-4 bg-slate-200 dark:bg-[#2A2A2A] rounded-md w-1/3" />
                    <div className="h-8 bg-slate-200 dark:bg-[#2A2A2A] rounded-full w-20" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-3xl border border-border/80 dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] p-5 shadow-sm flex gap-5 animate-pulse items-center"
                >
                  <div className="w-44 h-28 bg-slate-200 dark:bg-[#2A2A2A] rounded-2xl shrink-0" />
                  <div className="flex-1 space-y-3">
                    <div className="h-5 bg-slate-200 dark:bg-[#2A2A2A] rounded-md w-2/3" />
                    <div className="h-3 bg-slate-100 dark:bg-[#222222] rounded-md w-1/3" />
                    <div className="h-4 bg-slate-200 dark:bg-[#2A2A2A] rounded-md w-1/4" />
                  </div>
                </div>
              ))}
            </div>
          )
        ) : error && catalogItems.length === 0 ? (
          <div
            role="alert"
            className="flex min-h-[300px] flex-col items-center justify-center gap-3 rounded-3xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/20 p-6 text-center"
          >
            <h3 className="text-lg font-extrabold text-red-800 dark:text-red-300">
              {isInvalidPriceError
                ? sc.invalidFilterErrorTitle || "Khoảng giá lọc không hợp lệ"
                : sc.loadErrorTitle || "Unable to load data"}
            </h3>
            <p className="max-w-sm text-sm font-semibold text-red-700 dark:text-red-400">
              {isInvalidPriceError
                ? sc.invalidFilterErrorDescription ||
                  "Giá tối thiểu không được lớn hơn giá tối đa. Vui lòng điều chỉnh hoặc xóa bộ lọc."
                : sc.loadErrorDescription ||
                  "Check your connection and try again."}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  exploreCatalogQuery.refetch?.()
                }}
                disabled={isFetching}
                className="mt-1 flex h-9 items-center gap-1.5 rounded-full border border-red-200 dark:border-red-900/50 bg-white dark:bg-[#1A1A1A] px-5 text-xs font-extrabold text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/40 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw size={13} aria-hidden="true" />
                <span>{isFetching ? (sc.retrying || "Retrying...") : (sc.retry || "Retry")}</span>
              </button>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="mt-1 h-9 rounded-full bg-[#b20a1c] hover:bg-[#960817] px-5 text-xs font-extrabold text-white transition-all cursor-pointer active:scale-95"
                >
                  {sc.clearFilters || "Xóa bộ lọc"}
                </button>
              )}
            </div>
          </div>
        ) : catalogItems.length === 0 ? (
          <div
            role="status"
            className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-3xl border border-border/80 dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] p-8 text-center shadow-sm"
          >
            <Compass
              size={52}
              aria-hidden="true"
              className="text-slate-300 dark:text-gray-600 stroke-[1.2]"
            />
            <h3 className="text-lg font-extrabold text-slate-800 dark:text-white">
              {hasActiveFilters
                ? sc.noCoursesFound || "No items found"
                : sc.noAvailableCourses || "No offerings available"}
            </h3>
            <p className="max-w-xs text-sm font-semibold text-slate-500 dark:text-gray-400">
              {hasActiveFilters
                ? sc.noCoursesFoundDesc ||
                "Try clearing your search query or price filter."
                : sc.noAvailableCoursesDesc ||
                "There are no public offerings available right now."}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-2 h-9 rounded-full bg-[#b20a1c] hover:bg-[#960817] px-5 text-xs font-extrabold text-white transition-all cursor-pointer active:scale-95"
              >
                {sc.clearFilters || "Clear filters"}
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {/* Cards Grid / List */}
            <div
              className={
                viewMode === "list"
                  ? "flex flex-col gap-4"
                  : "grid grid-cols-1 auto-rows-fr items-stretch gap-6 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
              }
            >
              {catalogItems.map((item, idx) => {
                if (item.isClassItem) {
                  const classLayout = resolveItemLayout(item, viewMode)
                  return (
                    <div
                      key={`cls-${item.id || idx}`}
                      className="h-full w-full"
                    >
                      <ClassCard
                        cls={item}
                        isStudent={true}
                        courseTitle={item.courseTitle}
                        viewMode={classLayout}
                        onClick={() => handleOpenClassDetail(item)}
                        onEnroll={() => handleOpenClassDetail(item)}
                        onShare={handleShareClass}
                      />
                    </div>
                  )
                }

                return (
                  <div
                    key={`crs-${item.id || idx}`}
                    className="h-full w-full"
                  >
                    <StudentCourseCard
                      course={item}
                      isEnrolled={false}
                      viewMode={viewMode}
                      onViewDetails={() => handleOpenCourseDetail(item)}
                      onJoin={() => handleOpenCourseDetail(item)}
                      onShare={handleShareCourse}
                      t={t}
                      index={idx}
                    />
                  </div>
                )
              })}
            </div>

            {/* Numbered Pagination */}
            <div className="flex flex-col items-center justify-center gap-2 pt-2">
              <p className="text-xs text-slate-500 dark:text-gray-400 font-normal text-center">
                {c.showingResults
                  ? c.showingResults
                    .replace("{{count}}", String(catalogItems.length))
                    .replace("{{total}}", String(totalCatalogItems))
                  : `Hiển thị ${catalogItems.length} trên tổng số ${totalCatalogItems} kết quả`}
              </p>
              <PaginationControls
                currentPage={currentPage}
                totalPages={catalogTotalPages}
                onChange={handleCatalogPageChange}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default ExploreCoursesPage
