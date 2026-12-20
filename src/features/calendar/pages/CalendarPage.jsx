import { useCallback, useMemo, useState } from "react"
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { ChevronDown, LayoutGrid, Map, Plus, Ticket } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useAuthModal } from "@/shared/context/AuthModalContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { useAuth } from "@/features/auth/hooks/useAuth"
import { useRoleOverride } from "@/features/courses/components/RoleSwitcher"
import { useGetEventTopicsQuery } from "@/store/api/eventsApi"
import { PillButton } from "@/shared/components/ui/buttons"
import DiscoverySpotlight from "../components/DiscoverySpotlight"
import DiscoveryTopicChips, {
  DiscoveryActiveFilterChips,
} from "../components/DiscoveryTopicChips"
import DiscoveryFilterPanel from "../components/DiscoveryFilterPanel"
import DiscoveryMobileFilterDrawer from "../components/DiscoveryMobileFilterDrawer"
import DiscoveryEventsFeed from "../components/DiscoveryEventsFeed"
import DiscoveryMapPromoCard from "../components/DiscoveryMapPromoCard"
import DiscoveryMapView from "../components/DiscoveryMapView"
import EventDetailModal from "../components/EventDetailModal/index"
import CreateEventPermissionModal from "../components/CreateEventPermissionModal"
import { useDiscoveryCalendarState } from "../hooks/useDiscoveryCalendarState"
import { useDiscoveryFilters } from "../hooks/useDiscoveryFilters"
import { useDiscoveryPagination } from "../hooks/useDiscoveryPagination"
import { useEventBookmarks } from "../hooks/useEventBookmarks"
import { COMMUNITY_CODES } from "../utils/community"
import { formatFullDateHeading } from "../utils/discoveryDateUtils"
import {
  buildActiveFilterChips,
  groupEventsByWeek,
  splitUpcomingAndEnded,
  translateKey,
} from "../utils/discoveryUtils"
import { normalizeTopics } from "../utils/discoveryTopicFacets"
import { eventIdentity, extractTopics, unwrapPayload } from "../utils/discoveryResponse"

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
  const { userTimeZone } = useTimezone()
  const timeZone = userTimeZone || undefined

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
  const [mapSelection, setMapSelection] = useState(null)

  const community = useMemo(() => {
    const routeLang = typeof lang === "string" ? lang.trim().toLowerCase() : ""
    if (COMMUNITY_CODES.includes(routeLang)) return routeLang
    const uiLang =
      typeof language === "string" ? language.trim().toLowerCase() : ""
    if (COMMUNITY_CODES.includes(uiLang)) return uiLang
    return "zh"
  }, [lang, language])
  const displayLang =
    (typeof language === "string" && language.trim().toLowerCase()) ||
    community

  const { data: topicsData } = useGetEventTopicsQuery()
  const topics = useMemo(() => extractTopics(topicsData), [topicsData])

  const {
    selectedDateKey,
    isSavedFeed,
    isRegisteredFeed,
    showSavedSignInPrompt,
    showRegisteredSignInPrompt,
    isGuestRestrictedShow,
    isConcreteDayView,
    dateFilterParams,
    handleDateChange,
    miniCalendarProps,
    dayStripProps,
    emptyDayProps,
  } = useDiscoveryCalendarState({
    filters,
    community,
    displayLang,
    timeZone,
    isAuthenticated,
    setFilter,
    t,
  })

  const {
    currentData,
    allItems,
    total,
    hasMore,
    isLoading,
    isFetching,
    isError,
    isUnauthorizedError,
    isLoadingMore,
    refetch,
    handleLoadMore,
  } = useDiscoveryPagination({
    community,
    filters,
    dateFilterParams,
    isGuestRestrictedShow,
    discovery,
  })
  const handleCloseMobileFilters = () => {
    setMobileFiltersOpen(false)
  }

  const discoverPayload = useMemo(() => unwrapPayload(currentData), [currentData])
  const isMapView = filters.view === "map"
  const onlineCount = Number.isFinite(Number(discoverPayload?.onlineCount))
    ? Number(discoverPayload.onlineCount)
    : 0
  const offlineCount = Number.isFinite(Number(discoverPayload?.offlineCount))
    ? Number(discoverPayload.offlineCount)
    : 0
  const hasSplitCounts =
    discoverPayload?.onlineCount !== undefined &&
    discoverPayload?.onlineCount !== null &&
    discoverPayload?.offlineCount !== undefined &&
    discoverPayload?.offlineCount !== null &&
    Number.isFinite(Number(discoverPayload.onlineCount)) &&
    Number.isFinite(Number(discoverPayload.offlineCount))
  const excludedOnlineCount = Number.isFinite(
    Number(discoverPayload?.excludedOnlineCount),
  )
    ? Number(discoverPayload.excludedOnlineCount)
    : isMapView
      ? onlineCount
      : 0
  const cities = useMemo(
    () => (Array.isArray(discoverPayload?.cities) ? discoverPayload.cities : EMPTY_LIST),
    [discoverPayload],
  )
  const selectedCityName = useMemo(() => {
    if (!filters.cityId) return ""
    const targetId = String(filters.cityId)
    const match = cities.find(
      (c) => String(c.cityId ?? c.id ?? "") === targetId,
    )
    return match?.cityName || match?.name || ""
  }, [cities, filters.cityId])

  const mapSelectionScope = [
    filters.q,
    filters.format,
    filters.cityId,
    filters.topicSlugs.join(","),
    filters.price,
    filters.date,
    filters.show,
  ].join("|")
  const selectedMapEvent =
    isMapView && mapSelection && mapSelection.scopeKey === mapSelectionScope
      ? mapSelection.event
      : null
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

  const { upcoming, ended } = useMemo(
    () => splitUpcomingAndEnded(allItems),
    [allItems],
  )
  const hasEndedGroup = (isSavedFeed || isRegisteredFeed) && !isConcreteDayView
  const endedItems = hasEndedGroup ? ended : EMPTY_LIST
  const weekGroups = useMemo(
    () =>
      isConcreteDayView
        ? EMPTY_LIST
        : groupEventsByWeek(hasEndedGroup ? upcoming : allItems),
    [allItems, hasEndedGroup, isConcreteDayView, upcoming],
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
      setSearchParams(newParams, { replace: true, preventScrollReset: true })
    }
  }, [searchParams, setSearchParams])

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
      if ((value === "saved" || value === "registered") && !isAuthenticated) {
        const params = new URLSearchParams(location.search)
        params.set("show", value)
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
  const handleViewChange = useCallback(
    (nextView) => {
      const normalized = nextView === "map" ? "map" : "list"
      if (normalized !== "map") {
        setMapSelection(null)
      }
      setFilter("view", normalized)
    },
    [setFilter],
  )
  const handleSelectMapPin = useCallback(
    (event) => {
      setMapSelection(
        event ? { event, scopeKey: mapSelectionScope } : null,
      )
    },
    [mapSelectionScope],
  )
  const handleSeeOnMap = useCallback(
    (event) => {
      if (!event) return
      const nextFormat =
        filters.format === "online" ? "all" : filters.format
      const scopeKey = [
        filters.q,
        nextFormat,
        filters.cityId,
        filters.topicSlugs.join(","),
        filters.price,
        filters.date,
        filters.show,
      ].join("|")
      setMapSelection({ event, scopeKey })
      if (filters.format === "online") {
        updateFilters({ view: "map", format: "all" })
      } else {
        setFilter("view", "map")
      }
    },
    [
      filters.cityId,
      filters.date,
      filters.format,
      filters.price,
      filters.q,
      filters.show,
      filters.topicSlugs,
      setFilter,
      updateFilters,
    ],
  )
  const handleOpenMapFromPromo = useCallback(() => {
    setMapSelection(null)
    if (filters.format === "online") {
      updateFilters({ view: "map", format: "all" })
    } else {
      setFilter("view", "map")
    }
  }, [filters.format, setFilter, updateFilters])
  const handleClearAll = useCallback(() => {
    setMapSelection(null)
    clearAllFilters()
  }, [clearAllFilters])

  const activeFilterChips = useMemo(
    () =>
      buildActiveFilterChips({
        filters,
        topics,
        cities,
        lang: community,
        dateLang: displayLang,
        t,
      }),
    [cities, community, displayLang, filters, t, topics],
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

  const title = isRegisteredFeed
    ? discovery.registeredTitle || "Your registered events"
    : discovery.title || cal.schedule || "Discover events"
  const dayHeading = isConcreteDayView
    ? formatFullDateHeading(selectedDateKey, displayLang)
    : ""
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

  const effectiveShowSavedSignIn =
    showSavedSignInPrompt ||
    (filters.show === "saved" && isUnauthorizedError)
  const effectiveShowRegisteredSignIn =
    showRegisteredSignInPrompt ||
    (filters.show === "registered" && isUnauthorizedError)
  const effectiveSignInPrompt =
    effectiveShowSavedSignIn || effectiveShowRegisteredSignIn

  const modalEvent = selectedEvent || urlEvent
  const showInitialLoading =
    (isLoading || isFetching) && allItems.length === 0 && !isError
  const showError = isError && allItems.length === 0 && !effectiveSignInPrompt
  const showEmpty =
    !showInitialLoading &&
    !showError &&
    (hasEndedGroup
      ? upcoming.length === 0 && ended.length === 0
      : allItems.length === 0)

  const showEmptyWeekSections =
    !isConcreteDayView && !isSavedFeed && !isRegisteredFeed && !hasActiveFilters

  const emptyTitle = isSavedFeed
    ? discovery.emptySavedTitle || "No saved events yet"
    : isRegisteredFeed
      ? discovery.emptyRegisteredTitle || "No registered events yet"
      : hasActiveFilters
        ? discovery.emptyFilteredTitle || "No matching events"
        : discovery.emptyTitle || "No events yet"
  const emptySubtitle = isSavedFeed
    ? discovery.emptySavedSubtitle ||
      "Tap the bookmark icon on any event to save it for later."
    : isRegisteredFeed
      ? discovery.emptyRegisteredSubtitle ||
        "Browse upcoming events and register to keep track of your schedule here."
      : hasActiveFilters
        ? discovery.emptyFilteredSubtitle ||
          "Try adjusting your search or clearing some filters."
        : discovery.emptySubtitle || "Try another topic or check back later."

  const activeChipsNode =
    isConcreteDayView && activeFilterChips.length > 0 ? (
      <DiscoveryActiveFilterChips
        chips={activeFilterChips}
        activeFiltersLabel={discovery.activeFilters || "Active filters"}
        removeFilterTemplate={
          discovery.removeFilter || "Remove filter: {{label}}"
        }
        clearAllLabel={discovery.clearAll || "Clear all"}
        onRemoveChip={handleRemoveChip}
        onClearAll={handleClearAll}
      />
    ) : null

  const showMapPromo =
    !isMapView &&
    filters.format !== "online" &&
    offlineCount > 0 &&
    !effectiveSignInPrompt
  const mapPromoNode = showMapPromo ? (
    <DiscoveryMapPromoCard
      offlineCount={offlineCount}
      cityName={selectedCityName}
      onOpenMap={handleOpenMapFromPromo}
      t={t}
      isDayView={isConcreteDayView}
      selectedDateLabel={dayHeading}
      isRegisteredView={isRegisteredFeed}
    />
  ) : null

  const eventCountLabel = translateKey(
    t,
    total === 1
      ? "calendar.discovery.dayEventCountOne"
      : "calendar.discovery.dayEventCountOther",
    { count: total },
    total === 1 ? `${total} event` : `${total} events`,
  )
  const onlineSummaryLabel = (
    discovery.format?.online ||
    translateKey(t, "calendar.discovery.format.online", undefined, "online")
  ).toLowerCase()
  const inPersonSummaryLabel = (
    discovery.format?.inPerson ||
    translateKey(t, "calendar.discovery.format.inPerson", undefined, "in person")
  ).toLowerCase()

  const headerSummary =
    !effectiveSignInPrompt && !showInitialLoading
      ? hasSplitCounts
        ? `${eventCountLabel} · ${onlineCount} ${onlineSummaryLabel}, ${offlineCount} ${inPersonSummaryLabel}`
        : showingLabel
      : ""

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
    miniCalendarProps,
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
            dateLang={displayLang}
            t={t}
            searchQuery={filters.q}
            onSearchSubmit={handleSearchSubmit}
            cityId={filters.cityId}
            cities={cities}
            onCityChange={handleCityChange}
            format={filters.format}
            onFormatChange={handleFormatChange}
            dateValue={filters.date}
            onDateChange={handleDateChange}
            activeFilterChips={isConcreteDayView ? EMPTY_LIST : activeFilterChips}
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
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h2 className="text-lg font-bold tracking-tight text-neutral-900 dark:text-white sm:text-xl">
                  {title}
                </h2>
                {headerSummary && (
                  <p className="mt-0.5 text-sm text-neutral-600 dark:text-neutral-300">
                    {headerSummary}
                  </p>
                )}
              </div>

              {!effectiveSignInPrompt && (
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                    <span>{discovery.sortLabel || "Sort by"}</span>
                    <span className="relative inline-flex items-center">
                      <select
                        aria-label={discovery.sortLabel || "Sort by"}
                        value={filters.sort || "soonest"}
                        onChange={(event) => handleSortChange(event.target.value)}
                        className="h-[44px] min-h-[44px] appearance-none rounded-xl border border-neutral-200 bg-white py-0 pl-3 pr-8 text-sm font-semibold leading-[42px] text-neutral-900 outline-none transition-colors focus:border-[var(--cath-primary,#990011)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] dark:border-neutral-700 dark:bg-[#1a1a1a] dark:text-neutral-100 dark:focus-visible:ring-red-400"
                      >
                        <option value="soonest">
                          {discovery.sort?.soonest || "Soonest first"}
                        </option>
                        <option value="newest">
                          {discovery.sort?.newest || "Newest"}
                        </option>
                      </select>
                      <ChevronDown
                        size={15}
                        aria-hidden="true"
                        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500 dark:text-neutral-400"
                      />
                    </span>
                  </label>

                  <div
                    role="group"
                    aria-label={discovery.viewModeLabel || "View mode"}
                    className="inline-flex items-center rounded-xl border border-neutral-200 bg-white p-1 dark:border-neutral-700 dark:bg-[#1a1a1a]"
                  >
                    <button
                      type="button"
                      aria-pressed={!isMapView}
                      onClick={() => handleViewChange("list")}
                      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:focus-visible:ring-red-400 ${
                        !isMapView
                          ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                          : "text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800"
                      }`}
                    >
                      <LayoutGrid size={15} aria-hidden="true" />
                      <span>{discovery.gridView || "Grid"}</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={isMapView}
                      onClick={() => handleViewChange("map")}
                      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:focus-visible:ring-red-400 ${
                        isMapView
                          ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                          : "text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800"
                      }`}
                    >
                      <Map size={15} aria-hidden="true" />
                      <span>{discovery.mapInPerson || "Map · in person"}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {isMapView && !effectiveSignInPrompt ? (
              showError ? (
                <div
                  role="alert"
                  className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-neutral-200 bg-white px-6 py-12 text-center dark:border-neutral-800 dark:bg-[#1a1a1a]"
                >
                  <h2 className="text-lg font-bold text-neutral-900 dark:text-white">
                    {discovery.errorTitle || "Couldn't load events"}
                  </h2>
                  <PillButton onClick={() => refetch()} variant="secondary">
                    {discovery.retry || "Retry"}
                  </PillButton>
                </div>
              ) : (
                <DiscoveryMapView
                  events={allItems}
                  cities={cities}
                  cityId={filters.cityId}
                  onCityChange={handleCityChange}
                  excludedOnlineCount={excludedOnlineCount}
                  onViewList={() => handleViewChange("list")}
                  selectedIdentity={
                    selectedMapEvent ? eventIdentity(selectedMapEvent) : null
                  }
                  onSelectPin={handleSelectMapPin}
                  onViewDetails={handleSelectEvent}
                  isLoading={showInitialLoading}
                  t={t}
                  lang={community}
                  timeZone={timeZone}
                />
              )
            ) : (
              <DiscoveryEventsFeed
                discovery={discovery}
                items={allItems}
                weekGroups={weekGroups}
                weekGroupLabels={weekGroupLabels}
                title={title}
                showEmptyWeekSections={showEmptyWeekSections}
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
                onSeeOnMap={handleSeeOnMap}
                mapPromoNode={mapPromoNode}
                sort={filters.sort}
                sortLabel={discovery.sortLabel || "Sort by"}
                endedItems={endedItems}
                endedGroupLabel={discovery.endedGroup || "Ended"}
                showSavedSignInPrompt={effectiveShowSavedSignIn}
                savedSignInTitle={
                  discovery.savedSignInTitle || "Sign in to see saved events"
                }
                savedSignInSubtitle={
                  discovery.savedSignInSubtitle ||
                  "Save upcoming events to revisit them anytime."
                }
                showRegisteredSignInPrompt={effectiveShowRegisteredSignIn}
                registeredSignInTitle={
                  discovery.registeredSignInTitle ||
                  "Sign in to see your registered events"
                }
                registeredSignInSubtitle={
                  discovery.registeredSignInSubtitle ||
                  "Your confirmed and waitlisted registrations will appear here once you sign in."
                }
                signInButtonLabel={discovery.signInButton || "Sign in"}
                onSignInClick={handleSignInRedirect}
                emptyTitle={emptyTitle}
                emptySubtitle={emptySubtitle}
                isDayView={isConcreteDayView}
                dayViewEyebrow={discovery.browsingByDate || "Browsing by date"}
                dayTitle={dayHeading}
                dayStripProps={dayStripProps}
                activeChipsNode={activeChipsNode}
                emptyDayProps={emptyDayProps}
                getIsSaved={bookmarkController.getIsSaved}
                isBookmarkPending={bookmarkController.isBookmarkPending}
                onToggleBookmark={bookmarkController.toggleBookmark}
              />
            )}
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
