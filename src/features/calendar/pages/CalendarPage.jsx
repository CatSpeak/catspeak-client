import React, { useState, useMemo, useRef, useCallback } from "react"
import { useNavigate, useParams, useSearchParams } from "react-router-dom"
import { useDispatch, useSelector } from "react-redux"
import dayjs from "dayjs"
import { toast } from "react-hot-toast"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGetEventCountsQuery } from "@/store/api/eventsApi"
import Breadcrumb from "@/shared/components/ui/navigation/Breadcrumb"
import FilterModal from "../components/FilterModal"
import DaySchedule from "../components/DaySchedule"
import CalendarFilterChips from "../components/CalendarFilterChips"
import CalendarMonthPanel from "../components/CalendarMonthPanel.jsx"
import EventDetailModal from "../components/EventDetailModal/index"
import MapView from "../components/Mapview"
import MapFocusContext from "../context/MapFocusContext"
import { geocodeAddress } from "@/shared/utils/geocode"
import {
  buildAddressQuery,
  googleMapsSearchUrl,
  isUrl,
  openInNewTab,
} from "@/shared/utils/locationLink"
import {
  CreateRoomModal,
  JoinRoomModal,
  AISessionSettingsModal,
  useRoomsPageLogic,
} from "@/features/rooms"
import { useCreateAISessionMutation } from "@/store/api/roomsApi"
import { leaveCall } from "@/store/slices/videoCallSlice"
import { selectIsAuthenticated } from "@/store/slices/authSlice"
import { useAuthModal } from "@/shared/context/AuthModalContext"
import { useRoleOverride } from "@/features/courses/components/RoleSwitcher"
import SwitchCallModal from "@/features/video-call/components/SwitchCallModal"
import {
  formatCalendarMonthTitle,
  formatFilterPrice,
} from "../utils/calendarLocaleFormat"
import {
  pingActiveCall,
  requestLeaveActiveCall,
} from "@/features/video-call/services/callBroadcastChannel"
import { HeaderImage } from "../assets"
import WorkshopCoverflowCarousel from "@/features/workshops/components/WorkshopCoverflowCarousel"
import CreateEventPermissionModal from "../components/CreateEventPermissionModal"
import PageTitle from "@/shared/components/ui/PageTitle"
import { PillButton } from "@/shared/components/ui/buttons"
import { Plus, SlidersHorizontal, Ticket } from "lucide-react"

const CalendarPage = () => {
  const { lang } = useParams()
  const navigate = useNavigate()
  const { t, language } = useLanguage()
  const cal = t.calendar || {}
  const dispatch = useDispatch()
  const isAuthenticated = useSelector(selectIsAuthenticated)
  const { isTeacher } = useRoleOverride()
  const { openAuthModal } = useAuthModal()
  const { isInCall } = useSelector((s) => s.videoCall)
  const { state, actions } = useRoomsPageLogic()
  const [createAISession] = useCreateAISessionMutation()
  const [showSwitchModal, setShowSwitchModal] = useState(false)
  const [pendingAction, setPendingAction] = useState(null)

  const [searchParams, setSearchParams] = useSearchParams()
  const eventIdFromUrl = searchParams.get("eventId")
  const occurrenceIdFromUrl = searchParams.get("occurrenceId")
  const tokenFromUrl = searchParams.get("token")

  const [currentDate, setCurrentDate] = useState(dayjs())
  const [selectedDate, setSelectedDate] = useState(null)
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const [isPermissionOpen, setIsPermissionOpen] = useState(false)
  const [activeFilters, setActiveFilters] = useState({})

  const [dayEvents, setDayEvents] = useState([])
  const [selectedEvent, setSelectedEvent] = useState(null)
  const [mapFocusLocation, setMapFocusLocation] = useState(null)
  const mapSectionRef = useRef(null)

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

  const focusEventOnMap = useCallback(
    async (event) => {
      if (!event) return
      const location = (event.location || "").trim()

      // A pasted URL is an external link, not something to geocode.
      if (isUrl(location)) {
        openInNewTab(location)
        return
      }

      const address = buildAddressQuery(event)
      if (!address) return

      let coords = null
      try {
        coords = await geocodeAddress(address)
      } catch (error) {
        console.error("Geocode failed:", error)
      }

      if (!coords) {
        toast.error(
          cal.mapLocationNotFound ||
            "Không tìm thấy địa chỉ trên bản đồ. Đang mở Google Maps.",
        )
        openInNewTab(googleMapsSearchUrl(address))
        return
      }

      // Close the detail popup, then pin + flyTo on the map.
      closeDetail()
      setMapFocusLocation({
        id: event.occurrenceId ?? event.eventId ?? event.id,
        lat: coords.lat,
        lng: coords.lng,
        title: event.title,
        address,
      })
      requestAnimationFrame(() => {
        mapSectionRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        })
      })
    },
    [cal.mapLocationNotFound, closeDetail],
  )

  const handleEventSelect = useCallback((ev) => {
    // A normal selection takes over the map focus, so drop any address focus.
    setMapFocusLocation(null)
    setSelectedEvent(ev)
  }, [])

  // Shared/direct URL (?eventId= / ?occurrenceId=) opens the detail modal; this
  // also pins + focuses the offline event on the map without closing the modal.
  const focusUrlEventOnMap = useCallback(async (ev) => {
    if (!ev || ev.isOnline) return

    const id = ev.occurrenceId ?? ev.eventId ?? ev.id
    const address = buildAddressQuery(ev)

    const directLat = ev.lat != null && ev.lat !== "" ? Number(ev.lat) : NaN
    const directLngSource = ev.lng ?? ev.lon
    const directLng =
      directLngSource != null && directLngSource !== ""
        ? Number(directLngSource)
        : NaN

    let coords =
      Number.isFinite(directLat) && Number.isFinite(directLng)
        ? { lat: directLat, lng: directLng }
        : null

    if (!coords && address) {
      try {
        coords = await geocodeAddress(address)
      } catch (error) {
        console.error("Geocode failed:", error)
      }
    }

    if (!coords) return

    setMapFocusLocation({
      id,
      lat: coords.lat,
      lng: coords.lng,
      title: ev.title,
      address,
    })
  }, [])

  const basePath = lang ? `/${lang}/cat-speak/calendar` : "/cat-speak/calendar"

  const handleNextMonth = () => {
    setCurrentDate((d) => d.add(1, "month"))
    setSelectedDate(null)
    setMapFocusLocation(null)
    closeDetail()
  }

  const handlePrevMonth = () => {
    setCurrentDate((d) => d.subtract(1, "month"))
    setSelectedDate(null)
    setMapFocusLocation(null)
    closeDetail()
  }

  const handleGoToday = () => {
    setCurrentDate(dayjs())
    setSelectedDate(dayjs().date())
    setMapFocusLocation(null)
    closeDetail()
  }

  const {
    data: eventCountsData,
    isError: isCountsError,
    refetch: refetchCounts,
  } = useGetEventCountsQuery({
    startDate: currentDate.startOf("month").toISOString(),
    endDate: currentDate.endOf("month").toISOString(),
    community: lang,
    ...(activeFilters.eventType
      ? { isOnline: activeFilters.eventType === "online" }
      : {}),
    ...(activeFilters.priceMin != null
      ? { minPrice: activeFilters.priceMin / 1000 }
      : {}),
    ...(activeFilters.priceMax != null
      ? { maxPrice: activeFilters.priceMax / 1000 }
      : {}),
    ...(activeFilters.startTime ? { startTime: activeFilters.startTime } : {}),
    ...(activeFilters.endTime ? { endTime: activeFilters.endTime } : {}),
  })

  const eventCountsByDay = useMemo(() => {
    if (!eventCountsData?.counts) return {}

    const displayMonth = currentDate.month() // 0-indexed (0 = January)
    const displayYear = currentDate.year()

    return eventCountsData.counts.reduce((acc, item) => {
      const d = dayjs(item.date) // parse as local "YYYY-MM-DD"
      if (d.month() !== displayMonth || d.year() !== displayYear) return acc

      const day = d.date()
      acc[day] = (acc[day] ?? 0) + item.totalEvents
      return acc
    }, {})
  }, [eventCountsData, currentDate])

  // Active filter chips
  const filterChips = []

  if (activeFilters.eventType) {
    filterChips.push({
      key: "eventType",
      label:
        activeFilters.eventType === "online"
          ? cal.online || "Online"
          : cal.offlineDesc || cal.offline || "Offline",
    })
  }

  if (activeFilters.startTime || activeFilters.endTime) {
    let label = ""

    if (activeFilters.startTime && activeFilters.endTime) {
      label = `${activeFilters.startTime} - ${activeFilters.endTime}`
    } else if (activeFilters.startTime) {
      label = `${cal.from} ${activeFilters.startTime}`
    } else {
      label = `${cal.to} ${activeFilters.endTime}`
    }

    filterChips.push({
      key: "timeRange",
      label,
    })
  }

  if (activeFilters.priceMin != null || activeFilters.priceMax != null) {
    const min = activeFilters.priceMin ?? 0
    const max = activeFilters.priceMax ?? 1000000
    filterChips.push({
      key: "priceRange",
      label: `${cal.filterPrice || "Giá"}: ${formatFilterPrice(min, language)} - ${formatFilterPrice(max, language)}`,
    })
  }

  const removeFilter = (key) => {
    setActiveFilters((prev) => {
      const next = { ...prev }

      if (key === "timeRange") {
        delete next.startTime
        delete next.endTime
      } else if (key === "priceRange") {
        delete next.priceMin
        delete next.priceMax
      } else {
        delete next[key]
      }

      return next
    })
  }

  const localizedMonth = formatCalendarMonthTitle(currentDate, language, cal)

  const checkAndIntercept = async (action) => {
    const remoteActive = await pingActiveCall()
    if (isInCall || remoteActive) {
      setPendingAction(() => action)
      setShowSwitchModal(true)
      return true
    }
    return false
  }

  const handleConfirmSwitch = async () => {
    setShowSwitchModal(false)
    requestLeaveActiveCall()
    if (isInCall) {
      dispatch(leaveCall())
    }

    if (typeof pendingAction === "function") {
      pendingAction()
    }
    setPendingAction(null)
  }

  const handleCancelSwitch = () => {
    setShowSwitchModal(false)
    setPendingAction(null)
  }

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

  const handleCreateAI = async (settings) => {
    actions.closeAISettingsModal()
    const action = () => {
      actions.handleCreateAISession(async () => {
        try {
          const result = await createAISession(settings).unwrap()
          navigate(`/${lang}/meet/${result.roomId}`, {
            state: { fromQueue: true, isAISession: true },
          })
        } catch (err) {
          console.error("Failed to create AI session", err)
        }
      })
    }
    if (await checkAndIntercept(action)) return
    action()
  }

  const mapFocusValue = useMemo(
    () => ({ hasMap: true, focusEventOnMap }),
    [focusEventOnMap],
  )

  const hasOfflineEvent =
    dayEvents.some((ev) => !ev.isOnline) || Boolean(mapFocusLocation)

  return (
    <MapFocusContext.Provider value={mapFocusValue}>
      <div className="w-full flex flex-col gap-4 overflow-hidden bg-primaryBg dark:bg-[#0F0F0F] min-h-screen">
        {/* Page Title */}
        <div className="px-4 pt-4 shrink-0">
          <PageTitle>{cal.schedule || "Sự kiện"}</PageTitle>
        </div>

        <WorkshopCoverflowCarousel />

        <div className="px-4 mb-4">
          <div className="flex items-center gap-2 mb-4 justify-end flex-wrap pr-10 sm:pr-0">
            <PillButton
              onClick={handleOpenMyEvents}
              variant="secondary"
              startIcon={<Ticket />}
            >
              {cal.workspaceEventsTitle || "Sự kiện của tôi"}
            </PillButton>

            <PillButton
              onClick={() => setIsFilterOpen(true)}
              variant="secondary"
              startIcon={<SlidersHorizontal />}
            >
              {cal.filterTitle || "Bộ lọc"}
            </PillButton>

            <PillButton onClick={handleCreateEvent} startIcon={<Plus />}>
              {cal.createEvent || "Tạo sự kiện"}
            </PillButton>
          </div>

          {/* Active filter chips */}
          <CalendarFilterChips chips={filterChips} onRemove={removeFilter} />

          {/* Calendar + Schedule grid */}
          <div className="flex flex-col lg:flex-row gap-4 lg:items-stretch">
            {/* LEFT: Calendar */}
            <div className="w-full lg:w-1/2 flex-shrink-0">
              <CalendarMonthPanel
                currentDate={currentDate}
                selectedDate={selectedDate}
                eventCountsByDay={eventCountsByDay}
                localizedMonth={localizedMonth}
                todayLegend={cal.todayLegend || "Ngày hôm nay"}
                selectedDayLegend={cal.selectedDayLegend || "Ngày được chọn"}
                onPrevMonth={handlePrevMonth}
                onNextMonth={handleNextMonth}
                onGoToday={handleGoToday}
                onSelectDate={(d) => {
                  setSelectedDate(d)
                  setSelectedEvent(null)
                  setMapFocusLocation(null)
                }}
              />
            </div>

            {/* RIGHT: Day Schedule */}
            <div className="w-full lg:w-1/2 flex flex-col min-h-[440px] lg:min-h-[450px]">
              <div className="flex-1 w-full h-full flex flex-col">
                <DaySchedule
                  selectedDate={selectedDate}
                  currentDate={currentDate}
                  activeFilters={activeFilters}
                  selectedEvent={selectedEvent}
                  onEventSelect={handleEventSelect}
                  onEventsUpdate={setDayEvents}
                  eventCountsByDay={eventCountsByDay}
                  totalUniqueEvents={eventCountsData?.totalUniqueEvents || 0}
                  totalUniqueRegisteredEvents={
                    eventCountsData?.totalUniqueRegisteredEvents || 0
                  }
                  isCountsError={isCountsError}
                  onRetryCounts={refetchCounts}
                  onSelectDate={(d) => {
                    setSelectedDate(d)
                    setSelectedEvent(null)
                    setMapFocusLocation(null)
                  }}
                />
              </div>
            </div>
          </div>

          {/* FULL WIDTH MAP */}
          {hasOfflineEvent && (
            <div
              ref={mapSectionRef}
              className="relative z-0 rounded-xl overflow-hidden w-full mt-4"
            >
              <MapView
                dayEvents={dayEvents}
                selectedEvent={selectedEvent}
                focusLocation={mapFocusLocation}
              />
            </div>
          )}
        </div>

        {/* Filter Modal */}
        <FilterModal
          open={isFilterOpen}
          onClose={() => setIsFilterOpen(false)}
          onApply={(filters) => setActiveFilters(filters)}
          initialFilters={activeFilters}
        />

        <CreateEventPermissionModal
          open={isPermissionOpen}
          onClose={() => setIsPermissionOpen(false)}
        />

        <SwitchCallModal
          open={showSwitchModal}
          onCancel={handleCancelSwitch}
          onConfirm={handleConfirmSwitch}
        />
        <CreateRoomModal
          open={state.isCreateRoomModalOpen}
          initialMode={state.createRoomMode}
          onCancel={actions.closeCreateRoomModal}
        />
        <JoinRoomModal
          open={state.isJoinRoomModalOpen}
          onCancel={actions.closeJoinRoomModal}
        />
        <AISessionSettingsModal
          open={state.isSettingsModalOpen}
          urlLang={lang}
          onConfirm={handleCreateAI}
          onCancel={actions.closeAISettingsModal}
        />

        {/* Event Detail Modal (from URL params) */}
        {(eventIdFromUrl || occurrenceIdFromUrl) && (
          <EventDetailModal
            event={{
              eventId: eventIdFromUrl || undefined,
              occurrenceId: occurrenceIdFromUrl || undefined,
              token: tokenFromUrl || undefined,
            }}
            onClose={closeDetail}
            onEventReady={focusUrlEventOnMap}
          />
        )}
      </div>
    </MapFocusContext.Provider>
  )
}

export default CalendarPage
