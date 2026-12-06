import React, { useCallback, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "react-hot-toast"
import { Calendar, Plus } from "lucide-react"

import { useLanguage } from "@/shared/context/LanguageContext"
import { useAuth } from "@/features/auth"
import { useRoleOverride } from "@/features/courses/components/RoleSwitcher"
import Modal from "@/shared/components/ui/Modal"

import {
  useGetMyEventsQuery,
  useDeleteEventMutation,
} from "@/store/api/eventsApi"
import ErrorMessage from "@/shared/components/ui/indicators/ErrorMessage"
import TablePagination from "@/features/courses/components/shared/TablePagination"
import SearchInput from "@/shared/components/ui/inputs/SearchInput"

import RegistrationsModal from "../workspace-events/RegistrationsModal"
import EventFetcher from "../workspace-events/EventFetcher"
import WorkspaceEventCard from "../workspace-events/WorkspaceEventCard"
import StatCard from "../workspace-events/StatCard"
import EventDetailModal from "../EventDetailModal/index"
import { EmptyState } from "@/shared/components/ui/indicators"
import { PillButton } from "@/shared/components/ui/buttons"
import { getEventId } from "../../utils/eventPermissions"

const STATUS_FILTERS = ["all", "upcoming", "past"]

const EventTab = () => {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const cal = useMemo(() => t.calendar || {}, [t])

  const { user } = useAuth()
  const { isTeacher } = useRoleOverride()
  const userId = user?.accountId

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [registrationsTarget, setRegistrationsTarget] = useState(null) // { occurrenceId, title }
  const [editFetch, setEditFetch] = useState(null)
  const [detailTarget, setDetailTarget] = useState(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const pageSize = 10

  const { data, isLoading, error } = useGetMyEventsQuery(undefined, {
    skip: !userId || !isTeacher,
  })
  const [deleteEvent, { isLoading: isDeleting }] = useDeleteEventMutation()

  const events = useMemo(() => data?.occurrences || [], [data])

  // KPI stats — same derivation as WorkspaceEventsPage
  const stats = useMemo(() => {
    const now = new Date()
    return {
      total: events.length,
      upcoming: events.filter(
        (e) => e.startTime && new Date(e.startTime) >= now,
      ).length,
      past: events.filter(
        (e) => e.startTime && new Date(e.startTime) < now,
      ).length,
    }
  }, [events])

  // Search + status filtering
  const filteredEvents = useMemo(() => {
    const now = new Date()
    const query = searchQuery.trim().toLowerCase()

    return events.filter((event) => {
      if (statusFilter !== "all") {
        if (!event.startTime) return false
        const isPast = new Date(event.startTime) < now
        if (statusFilter === "past" && !isPast) return false
        if (statusFilter === "upcoming" && isPast) return false
      }

      if (!query) return true
      return [event.title, event.location, event.cityName, event.countryName]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query))
    })
  }, [events, searchQuery, statusFilter])

  // Pagination logic
  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / pageSize))
  const paginatedEvents = useMemo(() => {
    return filteredEvents.slice(
      (currentPage - 1) * pageSize,
      currentPage * pageSize,
    )
  }, [filteredEvents, currentPage, pageSize])

  const handleSearchChange = useCallback((value) => {
    setSearchQuery(value)
    setCurrentPage(1)
  }, [])

  const handleStatusChange = useCallback((value) => {
    setStatusFilter(value)
    setCurrentPage(1)
  }, [])

  // Handlers
  const handleEditClick = useCallback((eventId, title) => {
    setEditFetch({ eventId, title })
  }, [])

  const handleFetchReady = useCallback(
    (fullEvent) => {
      setEditFetch(null)
      navigate(`/workspace/events/create`, {
        state: { editEvent: fullEvent, from: window.location.pathname },
      })
    },
    [navigate],
  )

  const handleFetchError = useCallback(
    (err) => {
      setEditFetch(null)
      toast.error(
        err?.data?.message || cal.fetchError || "Failed to load event.",
      )
    },
    [cal],
  )

  const handleDeleteClick = useCallback((event) => {
    setDeleteTarget(event)
  }, [])

  const handleDeleteConfirm = useCallback(async () => {
    if (!deleteTarget) return
    const toastId = toast.loading(cal.workspaceDeleting || "Deleting...")
    try {
      const idToDelete =
        deleteTarget.eventId ?? deleteTarget.recurringEventId ?? deleteTarget.id
      await deleteEvent(idToDelete).unwrap()
      toast.success(cal.deleteSuccess || "Event deleted!", { id: toastId })
      setDeleteTarget(null)
    } catch (err) {
      console.error("[WorkspaceEvents] Delete error:", err)
      toast.error(
        err?.data?.message || cal.deleteError || "Failed to delete.",
        { id: toastId },
      )
    }
  }, [deleteEvent, deleteTarget, cal])

  const handleViewRegistrations = useCallback((occurrenceId, title) => {
    setRegistrationsTarget({ occurrenceId, title })
  }, [])

  const handleOpenDetail = useCallback((event) => {
    setDetailTarget({
      eventId: getEventId(event),
      occurrenceId: event.isRecurringGroup
        ? undefined
        : event.occurrenceId ?? undefined,
    })
  }, [])

  const handleCreateEvent = useCallback(() => {
    navigate(`/workspace/events/create`, {
      state: { from: window.location.pathname },
    })
  }, [navigate])

  const statusLabels = {
    all: cal.workspaceFilterAll || "All",
    upcoming: cal.workspaceUpcoming || "Upcoming",
    past: cal.workspacePast || "Past",
  }

  return (
    <div className="w-full bg-white dark:bg-[#1A1A1A] rounded-xl border border-border dark:border-[#3F3F3F] p-4 flex flex-col gap-4 text-gray-800 dark:text-gray-200">
      {/* KPI stats */}
      {!isLoading && !error && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <StatCard
            label={cal.workspaceTotalEvents || "Total Events"}
            value={stats.total}
          />
          <StatCard
            label={cal.workspaceUpcoming || "Upcoming"}
            value={stats.upcoming}
          />
          <StatCard label={cal.workspacePast || "Past"} value={stats.past} />
        </div>
      )}

      {/* Search + status filter */}
      {!isLoading && !error && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <SearchInput
            value={searchQuery}
            onChange={handleSearchChange}
            onClear={() => handleSearchChange("")}
            placeholder={cal.workspaceSearchEvents || "Search events..."}
            className="w-full sm:max-w-xs !h-11"
            inputClassName="!text-sm"
            buttonClassName="!w-8 !h-8"
          />
          <div className="flex flex-wrap items-center gap-2">
            {STATUS_FILTERS.map((filter) => {
              const active = statusFilter === filter
              return (
                <button
                  key={filter}
                  type="button"
                  onClick={() => handleStatusChange(filter)}
                  aria-pressed={active}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                    active
                      ? "bg-[#990011] text-white border-transparent dark:bg-red-600"
                      : "bg-white dark:bg-[#272727] text-gray-600 dark:text-neutral-300 border-border dark:border-[#3F3F3F] hover:bg-gray-50 dark:hover:bg-[#3D3D3D]"
                  }`}
                >
                  {statusLabels[filter]}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Content */}
      <div>
        {isLoading ? (
          /* Loading skeletons */
          <div className="grid grid-cols-1 gap-4">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="bg-white dark:bg-[#1A1A1A] rounded-2xl p-4 border border-border dark:border-[#3F3F3F] shadow-sm animate-pulse"
              >
                <div className="flex items-start gap-3">
                  <div className="w-14 h-14 rounded-full bg-gray-200 dark:bg-[#272727] shrink-0" />
                  <div className="flex-1 space-y-2 pt-1">
                    <div className="h-4 bg-gray-200 dark:bg-[#272727] rounded w-3/4" />
                    <div className="h-3 bg-gray-100 dark:bg-[#242424] rounded w-1/2" />
                    <div className="h-3 bg-gray-100 dark:bg-[#242424] rounded w-2/3" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <ErrorMessage
            message={
              error?.data?.message ||
              cal.fetchError ||
              "Failed to load events. Please try again."
            }
          />
        ) : events.length === 0 ? (
          /* Empty state */
          <EmptyState
            message={cal.workspaceNoEvents || "Chưa có sự kiện nào"}
            description={
              cal.workspaceNoEventsDesc ||
              "Tạo sự kiện đầu tiên của bạn để quản lý tại đây."
            }
            icon={Calendar}
            variant="detailed"
            iconClassName="w-12 h-12 text-gray-300 dark:text-neutral-600 mb-3"
            action={
              <PillButton
                onClick={handleCreateEvent}
                startIcon={<Plus />}
                variant="primary"
                className="mt-4"
              >
                {cal.workspaceCreateFirst || "Tạo sự kiện đầu tiên"}
              </PillButton>
            }
          />
        ) : filteredEvents.length === 0 ? (
          <EmptyState
            message={cal.workspaceNoResults || "No events match your filters."}
            variant="simple"
          />
        ) : (
          /* Event grid */
          <div className="flex flex-col gap-2">
            <p className="text-xs text-[#606060] dark:text-[#AAAAAA]">
              {filteredEvents.length === 1
                ? `1 ${cal.event || "sự kiện"}`
                : `${filteredEvents.length} ${cal.event || "sự kiện"}`}
            </p>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {paginatedEvents.map((event, idx) => (
                <WorkspaceEventCard
                  key={event.recurringEventId ?? event.id ?? idx}
                  event={event}
                  cal={cal}
                  onOpenDetail={handleOpenDetail}
                  onEditClick={handleEditClick}
                  onDeleteClick={handleDeleteClick}
                  onViewRegistrations={handleViewRegistrations}
                />
              ))}
            </div>
            {totalPages > 1 && (
              <TablePagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalCount={filteredEvents.length}
                limit={pageSize}
                onPageChange={setCurrentPage}
                t={t}
              />
            )}
          </div>
        )}
      </div>

      {/* Edit fetch overlay */}
      {editFetch && (
        <EventFetcher
          eventId={editFetch.eventId}
          onReady={handleFetchReady}
          onError={handleFetchError}
        />
      )}

      {/* Event detail modal */}
      {detailTarget && (
        <EventDetailModal
          event={detailTarget}
          onClose={() => setDetailTarget(null)}
        />
      )}

      {/* Delete confirm dialog */}
      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title={cal.workspaceDeleteConfirmTitle || "Delete this event?"}
        className="w-[90vw] max-w-sm"
        bodyClassName="px-6 py-2 text-sm text-gray-500 dark:text-neutral-400"
        footer={
          <div className="flex gap-3 justify-end pt-4 pb-2">
            <button
              onClick={() => setDeleteTarget(null)}
              disabled={isDeleting}
              className="px-4 py-2 text-sm font-semibold rounded-lg hover:bg-gray-100 dark:hover:bg-[#272727] text-gray-500 dark:text-[#AAAAAA] transition-colors"
            >
              {cal.workspaceDeleteCancel || "Cancel"}
            </button>
            <button
              onClick={handleDeleteConfirm}
              disabled={isDeleting}
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors flex items-center gap-1.5"
            >
              {isDeleting && (
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              )}
              <span>
                {isDeleting
                  ? cal.workspaceDeleting || "Deleting..."
                  : cal.workspaceDeleteConfirm || "Delete"}
              </span>
            </button>
          </div>
        }
      >
        {cal.workspaceDeleteConfirmMsg ||
          "This event and all its occurrences will be permanently deleted and cannot be undone."}{" "}
        <strong className="text-gray-700 dark:text-white">
          &ldquo;{deleteTarget?.title}&rdquo;
        </strong>
      </Modal>

      {/* Registrations modal */}
      {registrationsTarget && (
        <RegistrationsModal
          occurrenceId={registrationsTarget.occurrenceId}
          eventTitle={registrationsTarget.title}
          onClose={() => setRegistrationsTarget(null)}
          cal={cal}
        />
      )}
    </div>
  )
}

export default EventTab
