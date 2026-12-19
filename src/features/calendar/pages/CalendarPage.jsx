import { useCallback, useMemo, useState } from "react"
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { Plus, Ticket } from "lucide-react"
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
} from "../utils/discoveryUtils"
import { normalizeTopics } from "../utils/discoveryTopicFacets"
import { extractTopics, unwrapPayload } from "../utils/discoveryResponse"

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
      setSearchParams(newParams, { replace: true })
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
  const handleClearAll = useCallback(() => clearAllFilters(), [clearAllFilters])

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
