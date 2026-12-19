import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, useParams, useSearchParams } from "react-router-dom"
import {
  ChevronRight,
  Clock,
  Eye,
  Flame,
  Globe,
  Heart,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useAuth } from "@/features/auth/hooks/useAuth"
import { useAuthModal } from "@/shared/context/AuthModalContext"
import { useGetPostsQuery } from "@/store/api/social/postsApi"
import { useGetSidebarRecommendationsQuery } from "@/store/api/social/recommendationsApi"
import SearchInput from "@/shared/components/ui/inputs/SearchInput"
import PostFeedList from "@/features/profile/components/PostFeedList"
import CreatePostBox from "@/features/profile/components/CreatePostBox"
import CurrentTrendingWidget from "../components/recommendations/CurrentTrendingWidget"
import RecommendationSidebarWidget from "../components/recommendations/RecommendationSidebarWidget"
import InFeedRecommendationSection from "../components/recommendations/InFeedRecommendationSection"
import DailyVocabWidget from "../components/DailyVocabWidget"
import { PENDING_DAILY_VOCAB_SAVE_KEY } from "../utils/dailyVocabUtils"
import { useSaveDailyVocabMutation } from "@/store/api/dailyVocabApi"
import RecentSearchChips from "../components/RecentSearchChips"
import NewsAdvancedFilterModal from "../components/NewsAdvancedFilterModal"
import {
  getCommunityLanguageId,
  getCommunityName,
  getLocalizedCommunityName,
  isEmptyGhostPost,
  isPostInCommunity,
} from "../utils/newsUtils"

const PAGE_SIZE = 10

const GlobalNewsPage = () => {
  const { lang } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const { t, language } = useLanguage()
  const { isAuthenticated } = useAuth()
  const { openAuthModal } = useAuthModal()

  const searchKeyword = searchParams.get("search") || ""
  const trendKeyword = searchParams.get("trend") || ""
  const topPostIdParam = searchParams.get("topPostId") || ""
  const trendTitleParam = searchParams.get("trendTitle") || ""
  const isTrendMode = Boolean(trendKeyword)
  const activeKeyword = trendKeyword || searchKeyword

  const [page, setPage] = useState(1)
  const [sortBy, setSortBy] = useState("createDate")
  const [advancedFilters, setAdvancedFilters] = useState({})
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false)
  const [searchValue, setSearchValue] = useState(searchKeyword)
  const [previousSearchKeyword, setPreviousSearchKeyword] = useState(searchKeyword)

  if (previousSearchKeyword !== searchKeyword) {
    setPreviousSearchKeyword(searchKeyword)
    setSearchValue(searchKeyword)
  }

  const currentCommunity = useMemo(
    () => getCommunityName(lang || language || "en"),
    [lang, language],
  )
  const currentCommunityId = useMemo(
    () => getCommunityLanguageId(lang || currentCommunity),
    [lang, currentCommunity],
  )
  const localizedCommunityName = useMemo(() => {
    return (
      getLocalizedCommunityName(currentCommunity, t) || currentCommunity
    )
  }, [currentCommunity, t])

  const {
    data: sidebarRecommendations,
    isLoading: isSidebarRecommendationsLoading,
  } = useGetSidebarRecommendationsQuery(currentCommunityId)

  // BA-TASK-08 guest flow: resume a save that was queued before login.
  const [saveDailyVocab] = useSaveDailyVocabMutation()
  const pendingDailyVocabSaveHandledRef = useRef(false)
  const dailyVocabLanguage =
    currentCommunityId === 1
      ? "en"
      : currentCommunityId === 2
        ? "zh"
        : currentCommunityId === 3
          ? "ja"
          : ""

  useEffect(() => {
    if (!isAuthenticated) {
      pendingDailyVocabSaveHandledRef.current = false
      return
    }
    if (pendingDailyVocabSaveHandledRef.current) return

    let raw = null
    try {
      raw = sessionStorage.getItem(PENDING_DAILY_VOCAB_SAVE_KEY)
    } catch {
      return
    }
    if (!raw) return

    pendingDailyVocabSaveHandledRef.current = true
    const clearPending = () => {
      try {
        sessionStorage.removeItem(PENDING_DAILY_VOCAB_SAVE_KEY)
      } catch {
        // Storage may be unavailable in private mode; nothing else to do.
      }
    }

    let parsed = null
    try {
      parsed = JSON.parse(raw)
    } catch {
      parsed = null
    }
    const dailyVocabularyId = Number(parsed?.dailyVocabularyId)
    if (!Number.isSafeInteger(dailyVocabularyId) || dailyVocabularyId <= 0) {
      clearPending()
      return
    }

    saveDailyVocab({ dailyVocabularyId })
      .unwrap()
      .catch(() => {})
      .finally(clearPending)
  }, [isAuthenticated, saveDailyVocab])

  // BR-DX-08: render all three slots while loading, then only non-empty types.
  const recommendationCycleTypes = useMemo(() => {
    const allTypes = ["teacher", "group", "user"]
    if (isSidebarRecommendationsLoading || !sidebarRecommendations) {
      return allTypes
    }

    const lists = {
      teacher: sidebarRecommendations.teachers,
      group: sidebarRecommendations.groups,
      user: sidebarRecommendations.users,
    }
    const available = allTypes.filter(
      (type) => Array.isArray(lists[type]) && lists[type].length > 0,
    )
    return available.length > 0 ? available : allTypes
  }, [isSidebarRecommendationsLoading, sidebarRecommendations])

  const renderRecommendationSlot = useCallback(
    (index) => {
      if (isTrendMode || searchKeyword) return null
      if ((index + 1) % 5 !== 0) return null

      const slotNumber = Math.floor(index / 5)
      const slotType =
        recommendationCycleTypes[
          slotNumber % recommendationCycleTypes.length
        ]

      return (
        <InFeedRecommendationSection
          type={slotType}
          languageCommunity={currentCommunityId}
          isAuthenticated={isAuthenticated}
          onRequireAuth={openAuthModal}
        />
      )
    },
    [
      isTrendMode,
      searchKeyword,
      recommendationCycleTypes,
      currentCommunityId,
      isAuthenticated,
      openAuthModal,
    ],
  )

  const sortTabs = useMemo(
    () => [
      {
        id: "createDate",
        label: t.news?.filters?.newest || "Mới nhất",
        icon: Clock,
      },
      {
        id: "viewCount",
        label: t.news?.filters?.mostViewed || "Xem nhiều nhất",
        icon: Eye,
      },
      {
        id: "reactionCount",
        label: t.news?.filters?.mostReactions || "Tương tác nhiều",
        icon: Heart,
      },
    ],
    [t],
  )

  const filterKey = useMemo(() => {
    const mediaTypesKey = (advancedFilters.mediaTypes || [])
      .slice()
      .sort()
      .join(",")
    return [
      currentCommunityId,
      activeKeyword,
      sortBy,
      advancedFilters.fromDate || "",
      advancedFilters.toDate || "",
      advancedFilters.hasComments || "",
      advancedFilters.hasMedia || "",
      mediaTypesKey,
    ].join("_")
  }, [currentCommunityId, activeKeyword, sortBy, advancedFilters])

  const [previousFilterKey, setPreviousFilterKey] = useState(filterKey)
  if (filterKey !== previousFilterKey) {
    setPreviousFilterKey(filterKey)
    setPage(1)
  }

  const queryArgs = useMemo(() => {
    const base = {
      page,
      pageSize: PAGE_SIZE,
      postType: 2,
      languageCommunity: currentCommunityId,
    }

    if (isTrendMode) {
      return {
        ...base,
        searchKeyword: trendKeyword,
        sortBy: "engagement",
        pinPostId: topPostIdParam || undefined,
      }
    }

    return {
      ...base,
      searchKeyword: searchKeyword || undefined,
      sortBy,
      fromDate: advancedFilters.fromDate,
      toDate: advancedFilters.toDate,
      hasComments: advancedFilters.hasComments,
      hasMedia: advancedFilters.hasMedia,
      mediaTypes: advancedFilters.mediaTypes,
    }
  }, [
    page,
    currentCommunityId,
    isTrendMode,
    trendKeyword,
    topPostIdParam,
    searchKeyword,
    sortBy,
    advancedFilters,
  ])

  const {
    data,
    error,
    isLoading,
    isFetching,
    refetch,
  } = useGetPostsQuery(queryArgs)

  const posts = useMemo(() => {
    const rawList = Array.isArray(data?.data)
      ? data.data
      : Array.isArray(data)
        ? data
        : []
    return rawList.filter(
      (post) =>
        (!post.privacy || String(post.privacy).toLowerCase() === "public") &&
        isPostInCommunity(post, currentCommunityId) &&
        !isEmptyGhostPost(post),
    )
  }, [data, currentCommunityId])

  const totalCount = data?.totalCount ?? posts.length

  const lastPostRef = useRef(null)
  useEffect(() => {
    if (!lastPostRef.current || !data?.hasMore || isFetching) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setPage((current) => current + 1)
      },
      { rootMargin: "200px" },
    )
    observer.observe(lastPostRef.current)
    return () => observer.disconnect()
  }, [posts, data?.hasMore, isFetching])

  const updateParams = (mutate, options) => {
    const next = new URLSearchParams(searchParams)
    mutate(next)
    setSearchParams(next, options)
  }

  const clearTrend = () => {
    updateParams((next) => {
      next.delete("trend")
      next.delete("topPostId")
      next.delete("trendTitle")
    })
  }

  const submitSearch = (rawValue) => {
    const trimmed = (rawValue ?? searchValue).trim()
    updateParams((next) => {
      if (trimmed) next.set("search", trimmed)
      else next.delete("search")
      next.delete("trend")
      next.delete("topPostId")
      next.delete("trendTitle")
      next.delete("page")
    })
  }

  const handleClearSearch = () => {
    setSearchValue("")
    submitSearch("")
  }

  const handleSelectKeyword = (keyword) => {
    setSearchValue(keyword)
    submitSearch(keyword)
  }

  const handleHashtagClick = (hashtag) => {
    handleSelectKeyword(hashtag)
  }

  const handleSortChange = (nextSort) => {
    setSortBy(nextSort)
    if (isTrendMode) clearTrend()
  }

  const activeFilterCount = useMemo(() => {
    let count = 0
    if (advancedFilters.fromDate || advancedFilters.toDate) count += 1
    if (advancedFilters.hasComments) count += 1
    if (advancedFilters.hasMedia) count += 1
    if (advancedFilters.mediaTypes?.length > 0) count += 1
    return count
  }, [advancedFilters])

  const trendUnavailable =
    isTrendMode && !isLoading && !isFetching && (Boolean(error) || posts.length === 0)

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-4 xl:gap-6 items-start w-full max-w-6xl mx-auto px-2 sm:px-4 py-4 min-w-0">
      <div className="flex flex-col w-full min-w-0 gap-4">
        {isTrendMode && (
          <nav
            aria-label="Breadcrumb"
            className="flex flex-col gap-2 p-4 rounded-2xl bg-gradient-to-r from-rose-50 to-amber-50 dark:from-neutral-900 dark:to-neutral-800 border border-cath-red-700/20 dark:border-neutral-700"
          >
            <ol className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-neutral-400 flex-wrap">
              <li>
                <Link
                  to={`/${lang || "en"}`}
                  className="hover:underline text-slate-700 dark:text-neutral-300"
                >
                  {t.news?.breadcrumbHome || "Trang chủ"}
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              </li>
              <li>
                <Link
                  to={`/${lang || "en"}/cat-speak/global-news`}
                  className="hover:underline text-slate-700 dark:text-neutral-300"
                >
                  {t.news?.breadcrumbCatSpeak || "Cat Speak"}
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              </li>
              <li>
                <button
                  type="button"
                  onClick={clearTrend}
                  className="hover:underline text-slate-700 dark:text-neutral-300"
                >
                  {localizedCommunityName}
                </button>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              </li>
              <li
                aria-current="page"
                className="font-semibold text-cath-red-700 dark:text-rose-400 flex items-center gap-1 min-w-0"
              >
                <Flame className="w-3.5 h-3.5 fill-current shrink-0" />
                <span className="truncate">
                  {trendTitleParam || trendKeyword}
                </span>
              </li>
            </ol>
            <h1 className="text-xl font-bold text-slate-900 dark:text-neutral-100 break-words">
              {trendTitleParam || trendKeyword}
            </h1>
          </nav>
        )}

        {!isTrendMode && (
          <CreatePostBox defaultCommunity={currentCommunity} />
        )}

        <div className="flex flex-col gap-2">
          <SearchInput
            value={searchValue}
            onChange={setSearchValue}
            onSearch={() => submitSearch(searchValue)}
            onClear={handleClearSearch}
            isLoading={isFetching && !isTrendMode}
            placeholder={
              t.news?.filters?.searchPlaceholder ||
              "Tìm kiếm bài viết, #hashtag..."
            }
          />

          {searchKeyword && (
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-neutral-400 px-1">
              <span>
                {(
                  t.news?.searchResultsFor ||
                  'Khoảng {{count}} kết quả cho "{{keyword}}"'
                )
                  .replace("{{count}}", String(totalCount))
                  .replace("{{keyword}}", searchKeyword)}
              </span>
              <button
                type="button"
                onClick={handleClearSearch}
                className="font-semibold text-cath-red-700 dark:text-rose-400 hover:underline"
              >
                {t.news?.clearSearch || "Xóa tìm kiếm"}
              </button>
            </div>
          )}

          <RecentSearchChips
            onSelectKeyword={handleSelectKeyword}
            activeKeyword={activeKeyword}
          />

          {!isTrendMode && (
            <div className="flex items-center justify-between gap-2 p-1.5 rounded-2xl bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 shadow-xs">
              <div className="flex items-center gap-1 overflow-x-auto scrollbar-hidden min-w-0 flex-1">
                {sortTabs.map((tab) => {
                  const Icon = tab.icon
                  const isActive = sortBy === tab.id
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => handleSortChange(tab.id)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs shrink-0 whitespace-nowrap transition-colors ${
                        isActive
                          ? "bg-cath-red-700 text-white font-semibold shadow-xs dark:bg-cath-red-600 dark:text-white"
                          : "text-slate-600 dark:text-neutral-400 hover:bg-slate-100 dark:hover:bg-neutral-800"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  )
                })}
              </div>

              <button
                type="button"
                onClick={() => setIsFilterModalOpen(true)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border shrink-0 whitespace-nowrap transition-colors ${
                  activeFilterCount > 0
                    ? "bg-rose-50 dark:bg-rose-950/40 border-cath-red-700 text-cath-red-700 font-semibold"
                    : "border-slate-200 dark:border-neutral-700 text-slate-600 dark:text-neutral-400 hover:bg-slate-50 dark:hover:bg-neutral-800"
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{t.news?.filtersButton || "Bộ lọc"}</span>
                {activeFilterCount > 0 && (
                  <span className="w-4 h-4 rounded-full bg-cath-red-700 text-white text-[10px] flex items-center justify-center font-bold">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>
          )}
        </div>

        <div className="lg:hidden">
          <CurrentTrendingWidget
            languageCommunity={currentCommunityId}
            collapsible
          />
        </div>

        {dailyVocabLanguage ? (
          <div className="lg:hidden">
            <DailyVocabWidget language={dailyVocabLanguage} compact />
          </div>
        ) : null}

        <NewsAdvancedFilterModal
          open={isFilterModalOpen}
          onClose={() => setIsFilterModalOpen(false)}
          initialFilters={{ ...advancedFilters, sortBy }}
          onApply={(filters) => {
            const { sortBy: nextSortBy, ...rest } = filters || {}
            if (nextSortBy) setSortBy(nextSortBy)
            setAdvancedFilters(rest)
            if (isTrendMode) clearTrend()
          }}
        />

        {trendUnavailable ? (
          <div className="flex flex-col items-center justify-center gap-3 p-8 rounded-2xl bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 text-center">
            <p className="text-sm text-slate-700 dark:text-neutral-300">
              {t.news?.trendingLoadError ||
                "Không thể tải dữ liệu xu hướng. Vui lòng thử lại."}
            </p>
            <p className="text-xs text-slate-500 dark:text-neutral-400">
              {t.news?.trendEmptyOrDeleted ||
                "Xu hướng này không còn tồn tại hoặc đã bị xóa."}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-cath-red-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`}
              />
              {t.news?.retry || "Thử lại"}
            </button>
          </div>
        ) : (
          <PostFeedList
            posts={posts}
            isLoading={(isLoading || isFetching) && page === 1}
            isFetching={isFetching && page > 1}
            error={Boolean(error) && page === 1}
            errorMessage={t.news?.loadError || "Không thể tải tin tức thế giới"}
            emptyMessage={
              activeKeyword
                ? (
                    t.news?.searchEmptyTitle ||
                    'Không tìm thấy bài viết nào cho "{{keyword}}"'
                  ).replace("{{keyword}}", activeKeyword)
                : t.news?.empty?.title || "Chưa có bài đăng nào"
            }
            emptyIcon={activeKeyword ? Search : Globe}
            emptyDescription={
              activeKeyword
                ? t.news?.searchEmptyDescription ||
                  "Hãy thử tìm kiếm với từ khóa khác hoặc điều chỉnh bộ lọc nâng cao."
                : t.news?.empty?.description ||
                  "Hiện tại chưa có bài đăng nào trong bản tin thế giới. Hãy quay lại sau!"
            }
            emptyVariant="page"
            lastPostRef={lastPostRef}
            className="flex flex-col gap-4 pb-16 w-full flex-1"
            searchKeyword={activeKeyword}
            onHashtagClick={handleHashtagClick}
            renderAfterIndex={renderRecommendationSlot}
          />
        )}
      </div>

      <aside
        data-testid="global-news-sidebar"
        aria-label={t.news?.sidebarAriaLabel || "Xu hướng và gợi ý"}
        className="hidden lg:flex flex-col gap-4 shrink-0 sticky top-[72px] max-h-[calc(100dvh-72px)] overflow-y-auto overflow-x-hidden overscroll-contain scrollbar-hidden pb-16 w-full"
      >
        <CurrentTrendingWidget languageCommunity={currentCommunityId} />
        <RecommendationSidebarWidget languageCommunity={currentCommunityId} />
        {dailyVocabLanguage ? (
          <DailyVocabWidget language={dailyVocabLanguage} />
        ) : null}
      </aside>
    </div>
  )
}

export default GlobalNewsPage
