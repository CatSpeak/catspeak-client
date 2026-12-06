import React, { useRef, useMemo, useEffect, useState, useCallback } from "react"
import { useDispatch } from "react-redux"
import { Newspaper, ChevronDown } from "lucide-react"
import { useParams, useSearchParams } from "react-router-dom"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  useGetPostsQuery,
  useGetTopicsQuery,
} from "@/store/api/social/postsApi"
import { resetPage, setPage as setPageAction } from "@/store/slices/newsSlice"
import NewsCard from "../components/NewsCard"
import NewsCardSkeleton from "../components/NewsCardSkeleton"
import TopicFilter from "../components/TopicFilter"
import SearchInput from "@/shared/components/ui/inputs/SearchInput"
import Dropdown from "@/shared/components/ui/Dropdown"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import ErrorMessage from "@/shared/components/ui/indicators/ErrorMessage"
import EmptyState from "@/shared/components/ui/indicators/EmptyState"
import useColumnCount from "@/shared/hooks/useColumnCount"
import {
  getCommunityName,
  getCommunityLanguageId,
  isEmptyGhostPost,
  isPostInCommunity,
} from "../utils/newsUtils"
import {
  NEWS_SORT_OPTIONS,
  applyNewsFilter,
  parseNewsFilter,
} from "../utils/newsFilters"

/**
 * Search box is isolated so each keystroke only re-renders the input,
 * not the entire masonry grid below it.
 */
const NewsSearchBox = React.memo(function NewsSearchBox({
  value: externalValue = "",
  onCommit,
  placeholder,
}) {
  const [input, setInput] = useState(externalValue)
  const [prevExternalValue, setPrevExternalValue] = useState(externalValue)

  // Keep the typed value authoritative while editing, but resync when the URL
  // keyword changes externally (back/forward/share links).
  if (externalValue !== prevExternalValue) {
    setPrevExternalValue(externalValue)
    setInput(externalValue)
  }

  return (
    <SearchInput
      value={input}
      onChange={setInput}
      onSearch={() => onCommit(input)}
      onClear={() => {
        setInput("")
        onCommit("")
      }}
      onBlur={() => onCommit(input)}
      placeholder={placeholder}
    />
  )
})

const NewsPage = ({ postType = "1" }) => {
  const { lang } = useParams()
  const { t, language } = useLanguage()
  const dispatch = useDispatch()
  const [searchParams, setSearchParams] = useSearchParams()

  const filters = useMemo(
    () => parseNewsFilter(searchParams.toString()),
    [searchParams],
  )

  const currentCommunity = useMemo(() => {
    return getCommunityName(
      lang || localStorage.getItem("communityLanguage") || language || "en",
    )
  }, [lang, language])

  const currentCommunityId = useMemo(() => {
    return getCommunityLanguageId(lang || currentCommunity)
  }, [lang, currentCommunity])

  // Fetch topics for current community to validate URL topic filters
  const {
    data: topicsData,
    isLoading: isTopicsLoading,
    isError: isTopicsError,
  } = useGetTopicsQuery(
    {
      languageCommunity: currentCommunityId,
      page: 1,
      pageSize: 100,
    },
    { refetchOnFocus: false },
  )

  const validTopicIdSet = useMemo(() => {
    const raw = topicsData?.data ?? topicsData ?? []
    if (!Array.isArray(raw) || raw.length === 0) return null
    return new Set(
      raw
        .filter((topic) => {
          const topicLang = topic.languageCommunity ?? topic.LanguageCommunity
          // Missing language info is the only case we cannot verify; everything
          // else must resolve to this exact community (rejecting 0/All).
          if (topicLang === undefined || topicLang === null) return true
          return getCommunityLanguageId(topicLang) === currentCommunityId
        })
        .map((t) => t.topicId ?? t.TopicId ?? t.id),
    )
  }, [topicsData, currentCommunityId])

  const filterKey = useMemo(() => {
    const topicsKey = (filters.topicIds || [])
      .slice()
      .sort((a, b) => Number(a) - Number(b))
      .join(",")
    return `${postType}_${currentCommunityId}_${filters.searchKeyword}_${filters.sortBy}_${topicsKey}`
  }, [
    postType,
    currentCommunityId,
    filters.searchKeyword,
    filters.sortBy,
    filters.topicIds,
  ])

  const [page, setPage] = useState(1)
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey)

  // Synchronously reset page to 1 during render when filterKey changes,
  // preventing any outdated fetch with (newFilters, oldPage).
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey)
    setPage(1)
  }

  const pageSize = 12

  const queryArgs = useMemo(
    () => ({
      page,
      pageSize,
      postType,
      languageCommunity: currentCommunityId,
      searchKeyword: filters.searchKeyword || undefined,
      sortBy: filters.sortBy,
      topicIds:
        filters.topicIds && filters.topicIds.length > 0
          ? filters.topicIds
          : undefined,
    }),
    [
      page,
      pageSize,
      postType,
      currentCommunityId,
      filters.searchKeyword,
      filters.sortBy,
      filters.topicIds,
    ],
  )

  const shouldSkipPostsQuery =
    filters.topicIds.length > 0 && isTopicsLoading && !isTopicsError

  const { data, error, isLoading, isFetching } = useGetPostsQuery(queryArgs, {
    skip: shouldSkipPostsQuery,
    refetchOnFocus: false,
  })

  // Search input is local state inside NewsSearchBox (for snappy typing); the
  // URL is only updated when the user commits the keyword (Enter or blur).

  // Update URL filters only when actual values have changed
  const updateUrlFilters = useCallback(
    ({ searchKeyword, sortBy, topicIds }, navOptions) => {
      const nextKeyword =
        searchKeyword !== undefined ? searchKeyword : filters.searchKeyword
      const nextSortBy = sortBy !== undefined ? sortBy : filters.sortBy
      const nextTopicIds = topicIds !== undefined ? topicIds : filters.topicIds

      const isSameKeyword = nextKeyword === filters.searchKeyword
      const isSameSort = nextSortBy === filters.sortBy
      const isSameTopics =
        (nextTopicIds || [])
          .slice()
          .sort((a, b) => Number(a) - Number(b))
          .join(",") ===
        (filters.topicIds || [])
          .slice()
          .sort((a, b) => Number(a) - Number(b))
          .join(",")

      if (isSameKeyword && isSameSort && isSameTopics) {
        return
      }

      setSearchParams(
        applyNewsFilter(searchParams, {
          searchKeyword: nextKeyword,
          sortBy: nextSortBy,
          topicIds: nextTopicIds,
        }),
        navOptions,
      )
    },
    [
      filters.searchKeyword,
      filters.sortBy,
      filters.topicIds,
      searchParams,
      setSearchParams,
    ],
  )

  // Sanitize invalid topic IDs from URL when topics finish loading
  useEffect(() => {
    if (!validTopicIdSet || filters.topicIds.length === 0) return

    const sanitizedTopicIds = filters.topicIds.filter((id) =>
      validTopicIdSet.has(id),
    )

    if (sanitizedTopicIds.length !== filters.topicIds.length) {
      updateUrlFilters({ topicIds: sanitizedTopicIds }, { replace: true })
    }
  }, [validTopicIdSet, filters.topicIds, updateUrlFilters])

  // Commit a keyword to the URL. No-op when the value already matches the current filter.
  const commitSearch = useCallback(
    (keyword) => {
      const trimmed = (keyword || "").trim()
      if (trimmed === filters.searchKeyword) return
      updateUrlFilters({ searchKeyword: trimmed })
    },
    [filters.searchKeyword, updateUrlFilters],
  )

  // Whenever the URL filters change, scroll to top only if scrolled down, and reset Redux page.
  const isFirstRender = useRef(true)
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }
    dispatch(resetPage())
    if (
      typeof window !== "undefined" &&
      (window.scrollY > 150 || document.documentElement.scrollTop > 150)
    ) {
      window.scrollTo({ top: 0, behavior: "smooth" })
    }
  }, [filterKey, dispatch])

  // Public posts strictly scoped to the current language community.
  // No "All"/0 leakage: unassigned posts never appear in a specific community.
  const publicPosts = useMemo(() => {
    const rawList = Array.isArray(data?.data)
      ? data.data
      : Array.isArray(data)
        ? data
        : []

    return rawList.filter(
      (post) =>
        post.privacy === "Public" &&
        isPostInCommunity(post, currentCommunityId) &&
        !isEmptyGhostPost(post),
    )
  }, [data, currentCommunityId])

  const columnsCount = useColumnCount()

  // Distribute posts into masonry columns
  const columns = useMemo(() => {
    const colsArray = Array.from({ length: columnsCount }, () => [])
    publicPosts.forEach((post, i) => {
      colsArray[i % columnsCount].push(post)
    })
    return colsArray
  }, [publicPosts, columnsCount])

  // Infinite scroll observer — trigger fetch when the second-to-last post appears
  const secondLastPostElementRef = useRef(null)
  const hasMore = data?.hasMore ?? publicPosts.length >= pageSize

  useEffect(() => {
    if (
      !secondLastPostElementRef.current ||
      isFetching ||
      isLoading ||
      !hasMore
    ) {
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !isFetching && !isLoading && hasMore) {
          setPage((prev) => {
            const next = prev + 1
            dispatch(setPageAction(next))
            return next
          })
        }
      },
      {
        rootMargin: "200px",
      },
    )

    observer.observe(secondLastPostElementRef.current)
    return () => observer.disconnect()
  }, [publicPosts, isFetching, isLoading, hasMore, dispatch])

  const handleSortChange = (sortBy) => {
    if (sortBy === filters.sortBy) return
    updateUrlFilters({ sortBy })
  }

  const handleTopicChange = (topicIds, navOptions) => {
    updateUrlFilters({ topicIds }, navOptions)
  }

  const sortOptions = useMemo(() => {
    const labelMap = {
      createDate: t.news?.filters?.newest || "Newest",
      viewCount: t.news?.filters?.mostViewed || "Most viewed",
      reactionCount: t.news?.filters?.mostReactions || "Most reactions",
    }
    return NEWS_SORT_OPTIONS.map((option) => ({
      value: option,
      label: labelMap[option] || option,
    }))
  }, [t.news?.filters])

  const currentSortLabel = useMemo(() => {
    const found = sortOptions.find((opt) => opt.value === filters.sortBy)
    return found?.label || t.news?.filters?.newest || "Newest"
  }, [sortOptions, filters.sortBy, t.news?.filters])

  const filterBar = (
    <div className="flex flex-col w-full gap-4">
      <div className="flex flex-row w-full items-center gap-2 md:justify-between md:gap-4">
        {/* Search box */}
        <div className="min-w-0 flex-1 md:max-w-[360px]">
          <NewsSearchBox
            value={filters.searchKeyword}
            onCommit={commitSearch}
            placeholder={
              t.news?.filters?.searchPlaceholder || "Search articles..."
            }
          />
        </div>

        {/* Sort Dropdown */}
        <div className="flex shrink-0 items-center justify-end">
          <Dropdown
            options={sortOptions}
            value={filters.sortBy}
            onChange={handleSortChange}
            align="right"
            fitContent
            trigger={(isOpen, selectedOption, toggle) => (
              <PillButton
                onClick={toggle}
                variant="secondary"
                isActive={isOpen}
                endIcon={
                  <ChevronDown
                    className={`transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                }
                aria-label={`Sort by: ${selectedOption?.label || currentSortLabel}`}
              >
                {selectedOption?.label || currentSortLabel}
              </PillButton>
            )}
          />
        </div>
      </div>

      {/* Topic Filter row */}
      <TopicFilter
        languageCommunity={currentCommunityId}
        selectedTopicIds={filters.topicIds}
        onTopicChange={handleTopicChange}
        topicsData={topicsData}
        isLoading={isTopicsLoading}
      />
    </div>
  )

  const isInitialLoading =
    (isLoading || shouldSkipPostsQuery) && publicPosts.length === 0

  const skeletonCols = useMemo(() => {
    const cols = Array.from({ length: columnsCount }, () => [])
    const totalSkeletons = columnsCount * 3
    for (let i = 0; i < totalSkeletons; i++) {
      cols[i % columnsCount].push(i)
    }
    return cols
  }, [columnsCount])

  const renderSkeletons = () => (
    <div className="flex flex-row w-full gap-3 md:gap-4 items-start">
      {skeletonCols.map((col, colIndex) => (
        <div key={colIndex} className="flex flex-col flex-1 gap-3 md:gap-4 min-w-0">
          {col.map((itemIndex) => (
            <NewsCardSkeleton key={itemIndex} index={itemIndex} />
          ))}
        </div>
      ))}
    </div>
  )

  const secondLastPostId =
    publicPosts[publicPosts.length - 2]?.postId ??
    publicPosts[publicPosts.length - 1]?.postId

  // ── Render ────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col w-full gap-4 p-4">
      {filterBar}

      {/* ── 1. Skeleton Loading State (Only on initial load when no posts exist yet) ── */}
      {isInitialLoading ? (
        renderSkeletons()
      ) : error && page === 1 ? (
        /* ── 2. Error State ── */
        <div className="flex flex-col w-full min-h-[50vh] justify-center items-center">
          {error?.status === 404 ? (
            <EmptyState
              message={t.news?.empty?.title || "Chưa có tin tức nào"}
              description={
                t.news?.empty?.description ||
                "Hiện tại chưa có bài đăng tin tức nào. Hãy quay lại sau!"
              }
              icon={Newspaper}
              variant="page"
            />
          ) : error?.status === 401 ? (
            <EmptyState message={t.catSpeak?.newsLoginPrompt} variant="page" />
          ) : (
            <ErrorMessage message="Error loading posts" />
          )}
        </div>
      ) : publicPosts.length === 0 ? (
        /* ── 3. Empty State ── */
        <div className="flex-1 flex flex-col justify-center items-center w-full min-h-[50vh]">
          <EmptyState
            message={t.news?.empty?.title || "Chưa có tin tức nào"}
            description={
              t.news?.empty?.description ||
              "Hiện tại chưa có bài đăng tin tức nào. Hãy quay lại sau!"
            }
            icon={Newspaper}
            variant="page"
          />
        </div>
      ) : (
        /* ── 4. Content Masonry Grid ── */
        <>
          <div className="flex flex-row w-full gap-3 md:gap-4 items-start">
            {columns.map((col, colIndex) => (
              <div
                key={colIndex}
                className="flex flex-col flex-1 gap-3 md:gap-4 min-w-0"
              >
                {col.map((post) => {
                  const isSecondLast = post.postId === secondLastPostId
                  return (
                    <div
                      ref={isSecondLast ? secondLastPostElementRef : null}
                      key={post.postId}
                      className="w-full"
                    >
                      <NewsCard news={post} />
                    </div>
                  )
                })}
              </div>
            ))}
          </div>

          {/* Pagination Fetching Spinner (for infinite scroll page > 1) */}
          {isFetching && page > 1 && (
            <div className="flex justify-center py-4">
              <div className="w-8 h-8 border-2 border-rose-500 border-t-transparent rounded-full animate-spin" />
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default NewsPage
