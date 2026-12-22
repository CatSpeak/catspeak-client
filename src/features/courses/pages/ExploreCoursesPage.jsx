import React, { useState, useMemo, useRef, useEffect } from "react"
import { exploreBackState } from "../utils/exploreBackNavigation"
import { useNavigate, useSearchParams, useLocation, useParams } from "react-router-dom"
import { Filter, X } from "lucide-react"

import { useGetExploreCoursesQuery } from "@/store/api/coursesApi"
import { useGetExploreTeachersQuery } from "@/store/api/exploreTeachersApi"
import { useLanguage } from "@/shared/context/LanguageContext"
import ChipFilter from "@/shared/components/ChipFilter"
import { useTabAnimation } from "@/shared/hooks/useTabAnimation"
import PageTitle from "@/shared/components/ui/PageTitle"
import PillButton from "@/shared/components/ui/buttons/PillButton"

import SearchInput from "@/shared/components/ui/inputs/SearchInput"
import ExploreCoursesFilterModal from "../components/ExploreCoursesFilterModal"
import Tabs from "@/shared/components/ui/navigation/Tabs"
import ExploreCatalogResults from "../components/ExploreCatalogResults"
import ExploreTeacherResults from "../components/ExploreTeacherResults"
import ExploreResultsTransition from "../components/ExploreResultsTransition"
import {
  getExploreEnrollmentStatusOptions,
  getExploreLanguageOptions,
} from "../data/exploreFilterOptions"
import { getExploreTeachersTotal } from "../utils/teacherUtils"
import { formatCurrencyVND } from "../utils/courseUtils"
import { formatCountUnit } from "@/shared/utils/pluralize"
import { copyShareLink } from "@/shared/utils/shareUtils"

const PAGE_SIZE = 12
const TEACHER_PAGE_SIZE = 6
const SEARCH_DEBOUNCE_MS = 300
const CATALOG_TYPES = ["courses", "classes", "teachers"]
const DEFAULT_CATEGORY_FILTERS = {
  searchInputValue: "",
  appliedSearchQuery: "",
  selectedStatus: "all",
  sortOrder: "default",
  minPriceInput: "",
  maxPriceInput: "",
}

const formatResultSummary = (count, labels, language) =>
  formatCountUnit(
    count,
    labels.resultCountSingular || "{{count}} result",
    labels.resultCount || "{{count}} kết quả",
    language,
  ).replace("{{count}}", new Intl.NumberFormat(language).format(count))

const normalizeExploreLanguage = (value) => {
  const code = String(value || "")
    .trim()
    .toLowerCase()
  if (code === "zh" || code === "chinese") return "chinese"
  if (code === "en" || code === "english") return "english"
  if (code === "ja" || code === "japanese") return "japanese"
  if (code === "vi" || code === "vn" || code === "vietnamese")
    return "vietnamese"
  return "all"
}

const getStoredCommunityLanguage = () => {
  if (typeof window === "undefined") return "all"
  try {
    return normalizeExploreLanguage(
      window.localStorage.getItem("communityLanguage"),
    )
  } catch {
    return "all"
  }
}

let lastCatalogVisit

const ExploreCoursesPage = () => {
  const { t, language } = useLanguage()
  const { shouldReduceMotion } = useTabAnimation()
  const navigate = useNavigate()
  const { lang } = useParams()
  const { pathname, key: catalogEntryKey } = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const isWorkspace = pathname.startsWith("/workspace")
  const c = t.courses || {}
  const sc = c.student || {}
  const dict = t.nav || {}

  // Filter States
  const requestedType = searchParams.get("type")
  const contentType = CATALOG_TYPES.includes(requestedType)
    ? requestedType
    : "courses"
  const selectedLanguage = normalizeExploreLanguage(
    searchParams.get("language"),
  )
  const [categoryFilters, setCategoryFilters] = useState(() =>
    lastCatalogVisit?.key === catalogEntryKey &&
    lastCatalogVisit.pathname === pathname
      ? lastCatalogVisit.filters
      : {},
  )
  const {
    searchInputValue,
    appliedSearchQuery,
    selectedStatus,
    sortOrder,
    minPriceInput,
    maxPriceInput,
  } = categoryFilters[contentType] || DEFAULT_CATEGORY_FILTERS
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false)
  const pageParam = searchParams.get("page")
  const pageNumber =
    pageParam && /^\d+$/.test(pageParam) ? Number(pageParam) : 1
  const page =
    Number.isSafeInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1
  const pageRef = useRef(null)
  const previousPage = useRef(page)

  useEffect(() => {
    if (previousPage.current === page) return
    previousPage.current = page

    for (
      let ancestor = pageRef.current?.parentElement;
      ancestor;
      ancestor = ancestor.parentElement
    ) {
      if (ancestor.scrollTop !== 0)
        ancestor.scrollTo({ top: 0, behavior: "instant" })
    }
    window.scrollTo({ top: 0, behavior: "instant" })
  }, [page])

  const updateCategory = (changes) => {
    setCategoryFilters((previous) => ({
      ...previous,
      [contentType]: {
        ...(previous[contentType] || DEFAULT_CATEGORY_FILTERS),
        ...changes,
      },
    }))
  }

  // Wait for typing to pause before updating the active query.
  useEffect(() => {
    const search = searchInputValue.trim()
    if (search === appliedSearchQuery) return
    const timer = setTimeout(() => {
      setCategoryFilters((previous) => ({
        ...previous,
        [contentType]: { ...previous[contentType], appliedSearchQuery: search },
      }))
      if (pageParam !== null) {
        const next = new URLSearchParams(searchParams)
        next.delete("page")
        setSearchParams(next, { replace: true })
      }
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [
    searchInputValue,
    appliedSearchQuery,
    contentType,
    pageParam,
    searchParams,
    setSearchParams,
  ])

  // Explore Teachers API Query
  const routeCommunityLanguage = normalizeExploreLanguage(lang)
  const communityLanguage =
    routeCommunityLanguage !== "all"
      ? routeCommunityLanguage
      : getStoredCommunityLanguage()
  const apiLanguage =
    selectedLanguage !== "all"
      ? selectedLanguage
      : communityLanguage !== "all"
        ? communityLanguage
        : undefined

  const teacherParams = {
    page,
    pageSize: TEACHER_PAGE_SIZE,
    search: appliedSearchQuery || undefined,
    language: apiLanguage,
    sort: sortOrder !== "default" ? sortOrder : undefined,
  }
  const liveTeachersQuery = useGetExploreTeachersQuery(teacherParams, {
    skip: contentType !== "teachers",
  })
  const exploreTeachersQuery = {
    ...liveTeachersQuery,
    data: liveTeachersQuery.currentData,
  }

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
        Math.ceil(totalTeachers / TEACHER_PAGE_SIZE) ||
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
    {
      value: "trust_score",
      label: sc.sortTrustScore || "Highest Trust Score",
    },
    { value: "students", label: sc.sortStudents || "Nhiều học viên nhất" },
    { value: "newest", label: sc.sortNewest || "Mới tham gia" },
  ]

  const activeSortOptions =
    contentType === "teachers" ? teacherSortOptions : sortOptions

  const categoryLabels = {
    courses: sc.tabCourses || "Khóa học",
    classes: sc.tabClasses || "Lớp học",
    teachers: sc.tabTeachers || "Giảng viên",
  }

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
  const catalogParams = {
    page,
    pageSize: PAGE_SIZE,
    search: appliedSearchQuery || undefined,
    type:
      contentType !== "all" && contentType !== "teachers"
        ? contentType
        : undefined,
    enrollmentStatus: selectedStatus !== "all" ? selectedStatus : undefined,
    sort: sortOrder !== "default" ? sortOrder : undefined,
    minPrice: minPriceNum,
    maxPrice: maxPriceNum,
    language: apiLanguage,
  }
  const liveCatalogQuery = useGetExploreCoursesQuery(catalogParams, {
    skip: contentType === "teachers",
  })
  const exploreCatalogQuery = {
    ...liveCatalogQuery,
    data: liveCatalogQuery.currentData,
  }

  const isLoading = exploreCatalogQuery.isLoading
  const isFetching = exploreCatalogQuery.isFetching
  const error = exploreCatalogQuery.error
  // Numbered pagination reads one page at a time from the API envelope.
  const catalogItems = useMemo(() => {
    const raw =
      exploreCatalogQuery.data?.data ||
      exploreCatalogQuery.data?.items ||
      exploreCatalogQuery.data?.courses
    return Array.isArray(raw) ? raw : []
  }, [exploreCatalogQuery.data])

  const catalogPagination = exploreCatalogQuery.data?.pagination || {}
  const catalogResultTotal =
    catalogPagination.totalItems ??
    exploreCatalogQuery.data?.total ??
    exploreCatalogQuery.data?.count
  const totalCatalogItems = Math.max(
    0,
    Number(catalogResultTotal ?? catalogItems.length) || 0,
  )
  const catalogTotalPages = Math.max(
    1,
    Number(catalogPagination.totalPages) ||
      Math.ceil(totalCatalogItems / PAGE_SIZE) ||
      1,
  )

  const isTeacherCategory = contentType === "teachers"
  const activeQuery = isTeacherCategory
    ? exploreTeachersQuery
    : exploreCatalogQuery
  const activeTotalPages = isTeacherCategory
    ? teacherTotalPages
    : catalogTotalPages
  const activePagination = isTeacherCategory
    ? teacherPagination
    : catalogPagination
  const activeResultTotal = isTeacherCategory
    ? (teacherPagination.total ?? exploreTeachersQuery.data?.total)
    : catalogResultTotal
  const hasPaginationTotals = [
    activePagination.totalPages,
    activeResultTotal,
  ].some(
    (value) =>
      value != null &&
      value !== "" &&
      Number.isSafeInteger(Number(value)) &&
      Number(value) >= 0,
  )
  const isCorrectingPage = Boolean(
    page > activeTotalPages &&
    hasPaginationTotals &&
    activeQuery.data &&
    !activeQuery.isFetching &&
    !activeQuery.error,
  )

  useEffect(() => {
    if (!isCorrectingPage) return
    const next = new URLSearchParams(searchParams)
    if (activeTotalPages === 1) next.delete("page")
    else next.set("page", String(activeTotalPages))
    setSearchParams(next, { replace: true })
  }, [activeTotalPages, isCorrectingPage, searchParams, setSearchParams])

  const resetPage = () => {
    if (pageParam === null) return
    const next = new URLSearchParams(searchParams)
    next.delete("page")
    setSearchParams(next, { replace: true })
  }

  const handleSearchSubmit = () => {
    const search = searchInputValue.trim()
    if (search === appliedSearchQuery) return
    updateCategory({ appliedSearchQuery: search })
    resetPage()
  }

  const handleApplyModalFilters = ({
    enrollmentStatus,
    language,
    minPrice,
    maxPrice,
    sort,
  }) => {
    handleSelectLanguage(language)
    if (contentType === "teachers") {
      updateCategory({ sortOrder: sort })
      return
    }
    updateCategory({
      sortOrder: sort,
      selectedStatus: enrollmentStatus,
      minPriceInput: minPrice,
      maxPriceInput: maxPrice,
    })
  }

  const exploreBasePath = isWorkspace
    ? "/workspace/explore-courses"
    : lang
      ? `/${lang}/explore-courses`
      : "/explore-courses"

  const handleOpenCourseDetail = (course) => {
    if (!course?.id) return
    const courseId = encodeURIComponent(String(course.id))
    lastCatalogVisit = {
      key: catalogEntryKey,
      pathname,
      filters: categoryFilters,
    }
    navigate(
      `${exploreBasePath}/details/${courseId}`,
      {
        state: exploreBackState,
      },
    )
  }

  const handleOpenClassDetail = (cls) => {
    if (!cls?.id) return
    const classId = encodeURIComponent(String(cls.id))
    if (cls.isEnrolled) {
      navigate(`/workspace/learning/class/${classId}`)
    } else {
      lastCatalogVisit = {
        key: catalogEntryKey,
        pathname,
        filters: categoryFilters,
      }
      navigate(
        `${exploreBasePath}/class/${classId}`,
        { state: exploreBackState },
      )
    }
  }

  const handleSelectLanguage = (value) => {
    const normalized = normalizeExploreLanguage(value)
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete("page")
        if (normalized === "all") next.delete("language")
        else next.set("language", normalized)
        return next
      },
      { replace: true },
    )
  }

  const handleClearPriceFilter = () => {
    updateCategory({ minPriceInput: "", maxPriceInput: "" })
    resetPage()
  }

  const handlePageChange = (newPage) => {
    const nextPage = Math.max(1, Math.min(activeTotalPages, newPage))
    if (nextPage === page) return
    const next = new URLSearchParams(searchParams)
    if (nextPage === 1) next.delete("page")
    else next.set("page", String(nextPage))
    setSearchParams(next)
  }

  const handleClearFilters = () => {
    updateCategory(DEFAULT_CATEGORY_FILTERS)
    handleSelectLanguage("all")
  }

  const handleCopyCourseLink = (item) => {
    const prefix = lang ? `/${lang}` : ""
    const path = `${prefix}/explore-courses/details/${encodeURIComponent(String(item.id || item._id))}`
    return copyShareLink({
      url: path,
      successMessage: c.courseDetail?.linkCopied || "Link copied!",
      errorMessage: c.courseDetail?.linkCopyFailed || "Failed to copy link",
    })
  }

  const handleShareClass = (item) => {
    const prefix = lang ? `/${lang}` : ""
    const shareUrl = `${prefix}/explore-courses/class/${encodeURIComponent(String(item.id || item._id))}`
    return copyShareLink({
      url: shareUrl,
      successMessage: c.courseDetail?.linkCopied || "Link copied!",
      errorMessage: c.courseDetail?.linkCopyFailed || "Failed to copy link",
    })
  }

  const hasPriceFilter = minPriceInput !== "" || maxPriceInput !== ""
  const activeFilterChips = []
  if (selectedLanguage !== "all") {
    activeFilterChips.push({
      key: "language",
      label: getExploreLanguageOptions(sc).find(
        (option) => option.value === selectedLanguage,
      )?.label,
      accessiblePrefix: sc.languagePrefix || "Ngôn ngữ:",
      onRemove: () => handleSelectLanguage("all"),
    })
  }
  if (contentType !== "teachers" && selectedStatus !== "all") {
    activeFilterChips.push({
      key: "status",
      label: getExploreEnrollmentStatusOptions(sc).find(
        (option) => option.value === selectedStatus,
      )?.label,
      accessiblePrefix: sc.enrollmentStatusLabel || "Trạng thái đăng ký",
      onRemove: () => {
        updateCategory({ selectedStatus: "all" })
        resetPage()
      },
    })
  }
  if (contentType !== "teachers" && hasPriceFilter) {
    const minLabel = minPriceNum == null ? "" : formatCurrencyVND(minPriceNum)
    const maxLabel = maxPriceNum == null ? "" : formatCurrencyVND(maxPriceNum)
    activeFilterChips.push({
      key: "price",
      label:
        minLabel && maxLabel
          ? `${minLabel}–${maxLabel}`
          : minLabel
            ? `≥ ${minLabel}`
            : `≤ ${maxLabel}`,
      accessiblePrefix: sc.pricePrefix || "Giá:",
      onRemove: handleClearPriceFilter,
    })
  }
  if (sortOrder !== "default") {
    activeFilterChips.push({
      key: "sort",
      label: activeSortOptions.find((option) => option.value === sortOrder)
        ?.label,
      accessiblePrefix: sc.catalogSortLabel || "Sắp xếp theo",
      onRemove: () => {
        updateCategory({ sortOrder: "default" })
        resetPage()
      },
    })
  }
  const hasActiveModalFilters = activeFilterChips.length > 0
  const hasActiveFilters = appliedSearchQuery !== "" || hasActiveModalFilters

  // Check if we are loading initial page or after filter changes
  const isInitialLoading =
    isCorrectingPage ||
    isLoading ||
    (isFetching && (page === 1 || catalogItems.length === 0))
  const isInitialTeachersLoading =
    isCorrectingPage ||
    isTeachersLoading ||
    (isTeachersFetching && (page === 1 || teachersList.length === 0))

  const searchResultCount =
    contentType === "teachers"
      ? totalTeachers || teachersList.length
      : totalCatalogItems
  const searchResultSummary =
    appliedSearchQuery && activeQuery.data && !activeQuery.error
      ? formatResultSummary(searchResultCount, sc, language)
      : null

  const handleCategoryChange = (type) => {
    if (type === contentType) return
    updateCategory({ language: searchParams.get("language") })
    const nextLanguage = categoryFilters[type]?.language
    setIsFilterModalOpen(false)
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous)
      next.set("type", type)
      next.delete("page")
      if (nextLanguage) next.set("language", nextLanguage)
      else next.delete("language")
      return next
    })
  }

  const pageClassName = `flex flex-col gap-4 p-4 text-[#2e2e2e] dark:text-gray-200 ${isWorkspace ? "" : "pb-24"}`
  const pageTitle = dict.exploreCourses || "Explore Courses"
  const searchPlaceholders = {
    courses: sc.searchCoursesPlaceholder || "Tìm khóa học",
    classes: sc.searchClassesPlaceholder || "Tìm lớp học",
    teachers: sc.searchTeacherPlaceholder || "Tìm giảng viên",
  }
  const searchControl = (
    <div className="min-w-0 flex-1 sm:max-w-[360px]">
      <SearchInput
        value={searchInputValue}
        onChange={(value) => updateCategory({ searchInputValue: value })}
        onSearch={handleSearchSubmit}
        searchLabel={t.search || t.common?.search || "Search"}
        placeholder={searchPlaceholders[contentType]}
        animatePlaceholder={!shouldReduceMotion}
      />
    </div>
  )

  return (
    <div ref={pageRef} className={pageClassName}>
      <PageTitle>{pageTitle}</PageTitle>

      <div className="-mx-4">
        <Tabs
          tabs={CATALOG_TYPES.map((value) => ({
            value,
            label: categoryLabels[value],
          }))}
          activeTab={contentType}
          fullWidth="responsive"
          onChange={handleCategoryChange}
        />
      </div>

      {/* ─── Explore Courses Filter Modal ─── */}
      <ExploreCoursesFilterModal
        open={isFilterModalOpen}
        category={contentType}
        onClose={() => setIsFilterModalOpen(false)}
        initialEnrollmentStatus={selectedStatus}
        initialLanguage={selectedLanguage}
        initialMinPrice={minPriceInput}
        initialMaxPrice={maxPriceInput}
        isTeachers={contentType === "teachers"}
        sortOptions={activeSortOptions}
        initialSort={sortOrder}
        onApply={handleApplyModalFilters}
      />

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 w-full">
        {searchControl}

        <div className="flex items-center shrink-0">
          <PillButton
            variant="secondary"
            onClick={() => setIsFilterModalOpen(true)}
            startIcon={<Filter aria-hidden="true" />}
          >
            <span>{sc.filter || "Bộ lọc"}</span>
            {hasActiveModalFilters && (
              <span className="w-2 h-2 rounded-full bg-cath-red-700 dark:bg-[#FF6B6B]" />
            )}
          </PillButton>
        </div>
      </div>

      <div
        className="flex flex-col gap-2"
        aria-busy={isCorrectingPage || activeQuery.isFetching}
      >
        {searchResultSummary && (
          <p className="text-xs text-secondary" aria-live="polite">
            {searchResultSummary}
          </p>
        )}
        {(activeFilterChips.length > 0 || !shouldReduceMotion) && (
          <ChipFilter
            animateItems={!shouldReduceMotion}
            items={activeFilterChips.map(
              ({ key, label, accessiblePrefix }) => ({
                key,
                label: (
                  <>
                    <span className="sr-only">
                      {sc.clear || "Xóa"} {accessiblePrefix}{" "}
                    </span>
                    {label}
                  </>
                ),
                endIcon: <X aria-hidden="true" />,
              }),
            )}
            onChange={(key) =>
              activeFilterChips.find((chip) => chip.key === key)?.onRemove()
            }
          />
        )}
        <ExploreResultsTransition
          category={contentType}
          categories={CATALOG_TYPES}
        >
          {isTeacherCategory ? (
            <ExploreTeacherResults
              teachers={teachersList}
              page={page}
              totalPages={teacherTotalPages}
              isLoading={isInitialTeachersLoading}
              isFetching={isTeachersFetching}
              error={teachersError}
              hasActiveFilters={hasActiveFilters}
              onRetry={refetchTeachers}
              onClearFilters={handleClearFilters}
              onChangePage={handlePageChange}
            />
          ) : (
            <ExploreCatalogResults
              items={catalogItems}
              page={page}
              totalPages={catalogTotalPages}
              isLoading={isInitialLoading}
              isFetching={isFetching}
              error={error}
              hasActiveFilters={hasActiveFilters}
              onRetry={exploreCatalogQuery.refetch}
              onClearFilters={handleClearFilters}
              onChangePage={handlePageChange}
              onOpenCourse={handleOpenCourseDetail}
              onOpenClass={handleOpenClassDetail}
              onCopyCourseLink={handleCopyCourseLink}
              onShareClass={handleShareClass}
            />
          )}
        </ExploreResultsTransition>
      </div>
    </div>
  )
}

export default ExploreCoursesPage
