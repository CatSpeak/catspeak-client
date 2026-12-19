import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { toast } from "react-hot-toast"
import { Plus, Ticket } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useAuthModal } from "@/shared/context/AuthModalContext"
import { useAuth } from "@/features/auth/hooks/useAuth"
import { useRoleOverride } from "@/features/courses/components/RoleSwitcher"
import {
  useDiscoverEventsQuery,
  useGetEventTopicsQuery,
  useLazyDiscoverEventsQuery,
} from "@/store/api/eventsApi"
import { PillButton } from "@/shared/components/ui/buttons"
import DiscoverySpotlight from "../components/DiscoverySpotlight"
import DiscoveryTopicChips from "../components/DiscoveryTopicChips"
import DiscoveryFilterPanel from "../components/DiscoveryFilterPanel"
import DiscoveryMobileFilterDrawer from "../components/DiscoveryMobileFilterDrawer"
import DiscoveryEventsFeed from "../components/DiscoveryEventsFeed"
import EventDetailModal from "../components/EventDetailModal/index"
import CreateEventPermissionModal from "../components/CreateEventPermissionModal"
import { useDiscoveryFilters } from "../hooks/useDiscoveryFilters"
import { useEventBookmarks } from "../hooks/useEventBookmarks"
import { COMMUNITY_CODES } from "../utils/community"
import {
  buildActiveFilterChips,
  groupEventsByWeek,
  splitUpcomingAndEnded,
} from "../utils/discoveryUtils"
import { normalizeTopics } from "../utils/discoveryTopicFacets"
import {
  dedupeEvents,
  extractEvents,
  extractHasMoreFlag,
  extractTopics,
  extractTotal,
  unwrapPayload,
} from "../utils/discoveryResponse"

const PAGE_SIZE = 24
const EMPTY_LIST = []
const CalendarPage = () => {
  const { lang } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { t, language } = useLanguage()
  const cal = t.calendar || {}
  const discovery = cal.discovery || {}
  const { user } = useAuth()
  const isAuthenticated = Boolean(user?.accountId > 0)
  const { isTeacher } = useRoleOverride()
  const { openAuthModal } = useAuthModal()

  const [searchParams, setSearchParams] = useSearchParams()
  const eventIdFromUrl = searchParams.get("eventId")
  const occurrenceIdFromUrl = searchParams.get("occurrenceId")
  const tokenFromUrl = searchParams.get("token")

  const {
    filters,
    setFilter,
    updateFilters,
    toggleTopicSlug,
    clearTopics,
    clearAllFilters,
    hasActiveFilters,
    activeFilterCount,
  } = useDiscoveryFilters()

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const [isPermissionOpen, setIsPermissionOpen] = useState(false)
  const [selectedEvent, setSelectedEvent] = useState(null)
  const [extraPages, setExtraPages] = useState({
    key: "",
    items: [],
    page: 1,
    hasMore: null,
  })
  const [isLoadingMore, setIsLoadingMore] = useState(false)

  const community = useMemo(() => {
    const routeLang = typeof lang === "string" ? lang.trim().toLowerCase() : ""
    if (COMMUNITY_CODES.includes(routeLang)) return routeLang
    const uiLang =
      typeof language === "string" ? language.trim().toLowerCase() : ""
    if (COMMUNITY_CODES.includes(uiLang)) return uiLang
    return "zh"
  }, [lang, language])

  const { data: topicsData } = useGetEventTopicsQuery()
  const topics = useMemo(() => extractTopics(topicsData), [topicsData])

  const showSavedSignInPrompt = filters.show === "saved" && !isAuthenticated

  const discoverRequest = useMemo(
    () => ({
      community,
      q: filters.q || undefined,
      format: filters.format !== "all" ? filters.format : undefined,
      cityId: filters.cityId ? Number(filters.cityId) : undefined,
      topicSlugs: filters.topicSlugs.length ? filters.topicSlugs : undefined,
      price: filters.price !== "all" ? filters.price : undefined,
      date: filters.date || undefined,
      show: filters.show !== "all" ? filters.show : undefined,
      view: filters.view !== "list" ? filters.view : undefined,
      sort: filters.sort || "soonest",
      page: 1,
      pageSize: PAGE_SIZE,
    }),
    [community, filters],
  )

  const {
    currentData,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useDiscoverEventsQuery(discoverRequest, {
    skip: showSavedSignInPrompt,
  })
  const [triggerDiscoverEvents] = useLazyDiscoverEventsQuery()

  const filterKey = [
    community,
    filters.q,
    filters.format,
    filters.cityId,
    filters.topicSlugs.join(","),
    filters.price,
    filters.date,
    filters.show,
    filters.view,
    filters.sort,
  ].join("|")
  const queryKey = filterKey
  const activeQueryKeyRef = useRef(queryKey)
  activeQueryKeyRef.current = queryKey

  useEffect(() => {
    setExtraPages((prev) =>
      prev.key === "" && prev.items.length === 0 && prev.page === 1
        ? prev
        : { key: "", items: [], page: 1, hasMore: null },
    )
    setIsLoadingMore(false)
  }, [queryKey])
  const handleCloseMobileFilters = useCallback(() => {
    setMobileFiltersOpen(false)
  }, [])

  const discoverPayload = useMemo(() => unwrapPayload(currentData), [currentData])
  const cities = useMemo(
    () => (Array.isArray(discoverPayload?.cities) ? discoverPayload.cities : EMPTY_LIST),
    [discoverPayload],
  )
  const topicFacets = useMemo(() => {
    const raw =
      discoverPayload?.topicFacets ??
      discoverPayload?.facets?.topics ??
      discoverPayload?.topicCounts ??
      null
    if (raw) return raw
    return normalizeTopics(topics).reduce((acc, topic) => {
      acc[topic.slug] = { count: 0 }
      return acc
    }, {})
  }, [discoverPayload, topics])

  const baseEvents = useMemo(() => extractEvents(currentData), [currentData])
  const activeExtra = extraPages.key === queryKey ? extraPages : null
  const extraItems = activeExtra?.items || EMPTY_LIST
  const allItems = useMemo(
    () => dedupeEvents([...baseEvents, ...extraItems]),
    [baseEvents, extraItems],
  )

  const baseHasMore = useMemo(() => {
    const flag = extractHasMoreFlag(currentData)
    if (flag !== null) return flag
    const baseTotal = extractTotal(currentData)
    if (baseTotal !== null) return baseEvents.length < baseTotal
    return baseEvents.length >= PAGE_SIZE
  }, [baseEvents.length, currentData])

  const hasMore =
    activeExtra?.hasMore === null || activeExtra?.hasMore === undefined
      ? baseHasMore
      : Boolean(activeExtra.hasMore)

  const responseTotal = extractTotal(currentData)
  const total = responseTotal ?? allItems.length
  const isSavedFeed = filters.show === "saved"
  const { upcoming, ended } = useMemo(
    () => splitUpcomingAndEnded(allItems),
    [allItems],
  )
  const endedItems = isSavedFeed ? ended : EMPTY_LIST
  const weekGroups = useMemo(
    () => groupEventsByWeek(isSavedFeed ? upcoming : allItems),
    [allItems, isSavedFeed, upcoming],
  )

  const handleSelectEvent = useCallback((event) => {
    if (!event) return
    setSelectedEvent({
      eventId: event.eventId ?? event.id,
      occurrenceId: event.occurrenceId,
      token: event.token,
    })
  }, [])

  const urlEvent = useMemo(() => {
    if (!eventIdFromUrl && !occurrenceIdFromUrl && !tokenFromUrl) return null
    return {
      eventId: eventIdFromUrl || undefined,
      occurrenceId: occurrenceIdFromUrl || undefined,
      token: tokenFromUrl || undefined,
    }
  }, [eventIdFromUrl, occurrenceIdFromUrl, tokenFromUrl])

  const closeDetail = useCallback(() => {
    setSelectedEvent(null)
    if (
      searchParams.has("eventId") ||
      searchParams.has("occurrenceId") ||
      searchParams.has("token")
    ) {
      const newParams = new URLSearchParams(searchParams)
      newParams.delete("eventId")
      newParams.delete("occurrenceId")
      newParams.delete("token")
      setSearchParams(newParams, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const handleLoadMore = async () => {
    if (isLoadingMore || !hasMore) return
    const requestKey = queryKey
    const nextPage = (activeExtra?.page ?? 1) + 1
    const loadedBefore = baseEvents.length + (activeExtra?.items?.length ?? 0)
    setIsLoadingMore(true)
    try {
      const response = await triggerDiscoverEvents({
        community,
        q: filters.q || undefined,
        format: filters.format !== "all" ? filters.format : undefined,
        cityId: filters.cityId ? Number(filters.cityId) : undefined,
        topicSlugs: filters.topicSlugs,
        price: filters.price !== "all" ? filters.price : undefined,
        date: filters.date || undefined,
        show: filters.show !== "all" ? filters.show : undefined,
        view: filters.view !== "list" ? filters.view : undefined,
        sort: filters.sort || "soonest",
        page: nextPage,
        pageSize: PAGE_SIZE,
      }).unwrap()
      if (activeQueryKeyRef.current !== requestKey) return
      const pageItems = extractEvents(response)
      const flag = extractHasMoreFlag(response)
      const pageTotal = extractTotal(response)
      const loadedAfter = loadedBefore + pageItems.length
      const resolvedHasMore =
        flag !== null
          ? flag
          : pageTotal !== null
            ? loadedAfter < pageTotal
            : pageItems.length >= PAGE_SIZE
      setExtraPages((prev) => {
        const base =
          prev.key === requestKey
            ? prev
            : { key: requestKey, items: [], page: 1, hasMore: null }
        return {
          key: requestKey,
          items: [...base.items, ...pageItems],
          page: nextPage,
          hasMore: resolvedHasMore,
        }
      })
    } catch (error) {
      if (activeQueryKeyRef.current !== requestKey) return
      if (import.meta.env.DEV) {
        console.error("Failed to load more events", error)
      }
      toast.error(discovery.errorTitle || "Couldn't load events")
    } finally {
      if (activeQueryKeyRef.current === requestKey) {
        setIsLoadingMore(false)
      }
    }
  }

  const redirectToCurrent = useCallback(
    () => `${location.pathname}${location.search}`,
    [location.pathname, location.search],
  )
  const handleSignInRedirect = useCallback(() => {
    openAuthModal("login", redirectToCurrent())
  }, [openAuthModal, redirectToCurrent])

  const bookmarkController = useEventBookmarks({
    events: allItems,
    onAuthRequired: handleSignInRedirect,
    t,
  })

  const handleShowChange = useCallback(
    (nextShow) => {
      const value = typeof nextShow === "string" && nextShow ? nextShow : "all"
      setFilter("show", value)
      if (value === "saved" && !isAuthenticated) {
        const params = new URLSearchParams(location.search)
        params.set("show", "saved")
        openAuthModal("login", `${location.pathname}?${params.toString()}`)
      }
    },
    [
      isAuthenticated,
      location.pathname,
      location.search,
      openAuthModal,
      setFilter,
    ],
  )
  const handleSearchSubmit = useCallback(
    (value) => updateFilters({ q: typeof value === "string" ? value : "" }),
    [updateFilters],
  )
  const handleFormatChange = useCallback(
    (value) => setFilter("format", value),
    [setFilter],
  )
  const handleCityChange = useCallback(
    (value) => setFilter("cityId", value),
    [setFilter],
  )
  const handlePriceChange = useCallback(
    (value) => setFilter("price", value),
    [setFilter],
  )
  const handleSortChange = useCallback(
    (value) => setFilter("sort", value),
    [setFilter],
  )
  const handleClearAll = useCallback(() => clearAllFilters(), [clearAllFilters])

  const activeFilterChips = useMemo(
    () => buildActiveFilterChips({ filters, topics, cities, lang: community, t }),
    [cities, community, filters, t, topics],
  )

  const handleRemoveChip = useCallback(
    (chip) => {
      if (!chip) return
      switch (chip.onRemoveKey || chip.key) {
        case "topic": return toggleTopicSlug(chip.value)
        case "q": return setFilter("q", "")
        case "format": return setFilter("format", "all")
        case "cityId": return setFilter("cityId", "")
        case "price": return setFilter("price", "all")
        case "date": return setFilter("date", "")
        case "show": return setFilter("show", "all")
        default: return undefined
      }
    },
    [setFilter, toggleTopicSlug],
  )

  const basePath = lang ? `/${lang}/cat-speak/calendar` : "/cat-speak/calendar"

  const handleCreateEvent = () => {
    if (!isAuthenticated) {
      openAuthModal("login")
      return
    }
    if (!isTeacher) {
      setIsPermissionOpen(true)
      return
    }
    navigate(`${basePath}/create`, {
      state: { from: basePath, fromCommunityCalendar: true },
    })
  }

  const handleOpenMyEvents = () => {
    if (!isAuthenticated) {
      openAuthModal("login", "/workspace/events")
      return
    }
    navigate("/workspace/events")
  }

  const title = discovery.title || cal.schedule || "Discover events"
  const subtitle = discovery.subtitle || ""
  const myEventsLabel =
    discovery.myEvents || cal.workspaceEventsTitle || "My Events"
  const createEventLabel =
    discovery.createEvent || cal.createEvent || "Create Event"
  const weekGroupLabels = discovery.weekGroups || {}
  const loadMoreLabel = discovery.loadMore || "Load more"
  const loadingMoreLabel = discovery.loadingMore || "Loading more..."
  const closeFiltersLabel = discovery.closeFilters || "Close filters"
  const filterTitleLabel =
    discovery.filterTitle || discovery.topicsHeading || "Filter by topic"
  const showingTemplate =
    discovery.showingCount || "Showing {{shown}} of {{total}} events"
  const showingLabel = showingTemplate
    .replace("{{shown}}", String(allItems.length))
    .replace("{{total}}", String(total))

  const modalEvent = selectedEvent || urlEvent
  const showInitialLoading =
    (isLoading || isFetching) && allItems.length === 0 && !isError
  const showError = isError && allItems.length === 0
  const showEmpty =
    !showInitialLoading &&
    !showError &&
    (isSavedFeed
      ? upcoming.length === 0 && ended.length === 0
      : allItems.length === 0)

  const emptyTitle = isSavedFeed
    ? discovery.emptySavedTitle || "No saved events yet"
    : hasActiveFilters
      ? discovery.emptyFilteredTitle || "No matching events"
      : discovery.emptyTitle || "No events yet"
  const emptySubtitle = isSavedFeed
    ? discovery.emptySavedSubtitle ||
      "Tap the bookmark icon on any event to save it for later."
    : hasActiveFilters
      ? discovery.emptyFilteredSubtitle ||
        "Try adjusting your search or clearing some filters."
      : discovery.emptySubtitle || "Try another topic or check back later."

  const filterPanelProps = {
    topics,
    topicFacets,
    selectedSlugs: filters.topicSlugs,
    onToggleSlug: toggleTopicSlug,
    onClearTopics: clearTopics,
    lang: community,
    t,
    show: filters.show,
    onShowChange: handleShowChange,
    price: filters.price,
    onPriceChange: handlePriceChange,
    onClearAll: handleClearAll,
  }

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[var(--cath-bg)] text-neutral-900 dark:bg-[#0f0f0f] dark:text-neutral-100">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-5 px-4 py-6 sm:px-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-white sm:text-3xl">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-300">
                {subtitle}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            <PillButton
              onClick={handleOpenMyEvents}
              variant="secondary"
              startIcon={<Ticket />}
              aria-label={myEventsLabel}
            >
              {myEventsLabel}
            </PillButton>
            <PillButton
              onClick={handleCreateEvent}
              startIcon={<Plus />}
              aria-label={createEventLabel}
            >
              {createEventLabel}
            </PillButton>
          </div>
        </header>

        <section
          aria-label={discovery.spotlightHeading || "Featured events"}
          className="min-w-0"
        >
          <DiscoverySpotlight />
        </section>

        <div className="min-w-0">
          <DiscoveryTopicChips
            topics={topics}
            topicFacets={topicFacets}
            selectedSlugs={filters.topicSlugs}
            onToggleSlug={toggleTopicSlug}
            onClearTopics={clearTopics}
            onOpenMobileFilters={() => setMobileFiltersOpen(true)}
            activeFilterCount={activeFilterCount}
            lang={community}
            t={t}
            searchQuery={filters.q}
            onSearchSubmit={handleSearchSubmit}
            cityId={filters.cityId}
            cities={cities}
            onCityChange={handleCityChange}
            format={filters.format}
            onFormatChange={handleFormatChange}
            activeFilterChips={activeFilterChips}
            onRemoveChip={handleRemoveChip}
            onClearAll={handleClearAll}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[276px_minmax(0,1fr)] lg:gap-6">
          <aside className="hidden min-w-0 lg:block lg:w-[276px]">
            <div className="sticky top-4">
              <DiscoveryFilterPanel {...filterPanelProps} />
            </div>
          </aside>

          <section aria-label={title} className="flex min-w-0 flex-col gap-5">
            <DiscoveryEventsFeed
              discovery={discovery}
              items={allItems}
              weekGroups={weekGroups}
              weekGroupLabels={weekGroupLabels}
              title={title}
              showingLabel={showingLabel}
              hasMore={hasMore}
              isLoadingMore={isLoadingMore}
              loadingMoreLabel={loadingMoreLabel}
              loadMoreLabel={loadMoreLabel}
              showInitialLoading={showInitialLoading}
              showError={showError}
              showEmpty={showEmpty}
              isFiltered={hasActiveFilters}
              onRetry={refetch}
              onLoadMore={handleLoadMore}
              onClearTopics={clearTopics}
              onClearAll={handleClearAll}
              clearAllLabel={discovery.clearAll || "Clear all"}
              onSelectEvent={handleSelectEvent}
              sort={filters.sort}
              onSortChange={handleSortChange}
              sortLabel={discovery.sortLabel || "Sort by"}
              endedItems={endedItems}
              endedGroupLabel={discovery.endedGroup || "Ended"}
              showSavedSignInPrompt={showSavedSignInPrompt}
              savedSignInTitle={
                discovery.savedSignInTitle || "Sign in to see saved events"
              }
              savedSignInSubtitle={
                discovery.savedSignInSubtitle ||
                "Save upcoming events to revisit them anytime."
              }
              signInButtonLabel={discovery.signInButton || "Sign in"}
              onSignInClick={handleSignInRedirect}
              emptyTitle={emptyTitle}
              emptySubtitle={emptySubtitle}
              getIsSaved={bookmarkController.getIsSaved}
              isBookmarkPending={bookmarkController.isBookmarkPending}
              onToggleBookmark={bookmarkController.toggleBookmark}
            />
          </section>
        </div>
      </div>

      <DiscoveryMobileFilterDrawer
        open={mobileFiltersOpen}
        onClose={handleCloseMobileFilters}
        title={filterTitleLabel}
        closeLabel={closeFiltersLabel}
        filterPanelProps={filterPanelProps}
      />

      <CreateEventPermissionModal
        open={isPermissionOpen}
        onClose={() => setIsPermissionOpen(false)}
      />

      {modalEvent && (
        <EventDetailModal
          event={modalEvent}
          onClose={closeDetail}
          bookmarkController={bookmarkController}
        />
      )}
    </div>
  )
}

export default CalendarPage
