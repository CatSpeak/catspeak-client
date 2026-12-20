import React, { useCallback, useMemo, useState } from "react"
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom"
import dayjs from "dayjs"
import {
  Calendar,
  CalendarPlus,
  Compass,
  ExternalLink,
  Plus,
  Ticket,
} from "lucide-react"
import { toast } from "react-hot-toast"

import { useLanguage } from "@/shared/context/LanguageContext"
import {
  useDeleteEventMutation,
  useGetEventDraftsQuery,
  useGetMyEventsQuery,
  useGetRegisteredEventsQuery,
  useGetStudentRegisteredEventsQuery,
} from "@/store/api/eventsApi"
import Modal from "@/shared/components/ui/Modal"
import { EmptyState, ErrorMessage } from "@/shared/components/ui/indicators"
import SearchInput from "@/shared/components/ui/inputs/SearchInput"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import TablePagination from "@/features/courses/components/shared/TablePagination"

import StatCard from "./StatCard"
import RegisteredEventCard from "./RegisteredEventCard"
import WorkspaceEventCard from "./WorkspaceEventCard"
import EventFetcher from "./EventFetcher"
import RegistrationsModal from "./RegistrationsModal"
import EventDetailModal from "../EventDetailModal/index"
import CreateEventPermissionModal from "../CreateEventPermissionModal"
import { getEventId } from "../../utils/eventPermissions"

const PAGE_SIZE = 10

const readList = (data) =>
  data?.occurrences ?? data?.events ?? (Array.isArray(data) ? data : [])

const toTimestamp = (value) => {
  if (!value) return null
  const parsed = dayjs(value).valueOf()
  return Number.isFinite(parsed) ? parsed : null
}

const isPastEvent = (event, now) => {
  const end = toTimestamp(event.endTime)
  if (end != null) return end < now
  const start = toTimestamp(event.startTime)
  if (start != null) return start < now
  return false
}

const isUpcomingEvent = (event, now) => {
  const start = toTimestamp(event.startTime)
  return start != null && start >= now
}

const isLiveEvent = (event, now) => {
  const start = toTimestamp(event.startTime)
  const end = toTimestamp(event.endTime)
  return start != null && end != null && start <= now && end >= now
}

const draftTimestamp = (event) =>
  toTimestamp(event.updatedAt) ??
  toTimestamp(event.createdAt) ??
  toTimestamp(event.startTime) ??
  0

const matchesStatus = (event, status, now) => {
  switch (status) {
    case "upcoming":
      return isUpcomingEvent(event, now)
    case "past":
      return isPastEvent(event, now)
    case "waitlisted":
      return event.registrationStatus === "WAITLISTED"
    case "drafts":
      return event.isDraft === true
    default:
      return true
  }
}

const matchesQuery = (event, query) => {
  if (!query) return true
  return [
    event.title,
    event.location,
    event.cityName,
    event.countryName,
    event.creatorName,
  ]
    .filter(Boolean)
    .some((value) => String(value).toLowerCase().includes(query))
}

const compareEvents = (a, b, now) => {
  const aDraft = a.isDraft === true
  const bDraft = b.isDraft === true
  if (aDraft || bDraft) {
    if (aDraft !== bDraft) return aDraft ? -1 : 1
    return draftTimestamp(b) - draftTimestamp(a)
  }

  const aLive = isLiveEvent(a, now)
  const bLive = isLiveEvent(b, now)
  if (aLive !== bLive) return aLive ? -1 : 1

  const aUpcoming = isUpcomingEvent(a, now)
  const bUpcoming = isUpcomingEvent(b, now)
  if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1

  const aStart = toTimestamp(a.startTime) ?? 0
  const bStart = toTimestamp(b.startTime) ?? 0
  return aUpcoming ? aStart - bStart : bStart - aStart
}

/**
 * Shared "My Events" core used by the dedicated /workspace/events page and the
 * embedded My Calendar → Events tab, so both surfaces stay in sync.
 */
const MyEventsManager = ({
  mode = "page",
  userId,
  isTeacher = false,
  hideCreateButton = false,
}) => {
  const { t } = useLanguage()
  const cal = useMemo(() => t.calendar || {}, [t])
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()

  const isTeacherUser = Boolean(isTeacher)
  const isRolePending = isTeacher === null || isTeacher === undefined
  const isPage = mode === "page"

  const [embeddedTab, setEmbeddedTab] = useState(
    isTeacherUser ? "created" : "registered",
  )
  const tabParam = searchParams.get("tab")
  const activeTab = !isTeacherUser
    ? "registered"
    : isPage
      ? tabParam === "registered"
        ? "registered"
        : "created"
      : embeddedTab

  const isRegisteredTab = activeTab === "registered"

  const createdQuery = useGetMyEventsQuery(undefined, {
    skip: !userId || isRolePending || !isTeacherUser || isRegisteredTab,
  })
  const draftsQuery = useGetEventDraftsQuery(undefined, {
    skip: !userId || isRolePending || !isTeacherUser || isRegisteredTab,
  })
  const teacherRegisteredQuery = useGetRegisteredEventsQuery(
    { includeWaitlisted: true },
    {
      skip: !userId || isRolePending || !isTeacherUser || !isRegisteredTab,
    },
  )
  const studentRegisteredQuery = useGetStudentRegisteredEventsQuery(
    { includeWaitlisted: true },
    { skip: !userId || isRolePending || isTeacherUser },
  )

  const [deleteEvent, { isLoading: isDeleting }] = useDeleteEventMutation()

  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [formatFilter, setFormatFilter] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)
  const [detailTarget, setDetailTarget] = useState(null)
  const [registrationsTarget, setRegistrationsTarget] = useState(null)
  const [editFetch, setEditFetch] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [permissionOpen, setPermissionOpen] = useState(false)

  const createdItems = useMemo(() => {
    const created = readList(createdQuery.data)
    const drafts = readList(draftsQuery.data).map((draft) => ({
      ...draft,
      id: draft.id ?? draft.eventId,
      isDraft: true,
    }))
    return [...drafts, ...created]
  }, [createdQuery.data, draftsQuery.data])

  const registeredItems = useMemo(
    () =>
      isTeacherUser
        ? readList(teacherRegisteredQuery.data)
        : readList(studentRegisteredQuery.data),
    [isTeacherUser, teacherRegisteredQuery.data, studentRegisteredQuery.data],
  )

  const items = isRegisteredTab ? registeredItems : createdItems

  const activeQuery = isRegisteredTab
    ? isTeacherUser
      ? teacherRegisteredQuery
      : studentRegisteredQuery
    : createdQuery

  const isLoading = isRolePending
    ? true
    : isRegisteredTab
      ? Boolean(activeQuery.isLoading)
      : Boolean(createdQuery.isLoading || draftsQuery.isLoading)
  const error = isRegisteredTab
    ? activeQuery.error
    : createdQuery.error || draftsQuery.error

  const refetch = useCallback(() => {
    activeQuery.refetch?.()
    if (!isRegisteredTab && draftsQuery.error) draftsQuery.refetch?.()
  }, [activeQuery, isRegisteredTab, draftsQuery])

  const stats = useMemo(() => {
    // eslint-disable-next-line react-hooks/purity -- read-only "now" snapshot for status counts
    const now = Date.now()
    return {
      total: items.length,
      upcoming: items.filter((item) => isUpcomingEvent(item, now)).length,
      past: items.filter((item) => isPastEvent(item, now)).length,
      waitlisted: items.filter(
        (item) => item.registrationStatus === "WAITLISTED",
      ).length,
      drafts: items.filter((item) => item.isDraft === true).length,
    }
  }, [items])

  const statusOptions = useMemo(() => {
    if (isRegisteredTab) {
      return [
        {
          key: "all",
          cardLabel: cal.workspaceTotalEvents || "Total Events",
          pillLabel: cal.workspaceFilterAll || "All",
          value: stats.total,
        },
        {
          key: "upcoming",
          cardLabel: cal.workspaceUpcoming || "Upcoming",
          pillLabel: cal.workspaceUpcoming || "Upcoming",
          value: stats.upcoming,
        },
        {
          key: "waitlisted",
          cardLabel: cal.workspaceStatWaitlisted || "Danh sách chờ",
          pillLabel: cal.workspaceStatWaitlisted || "Danh sách chờ",
          value: stats.waitlisted,
        },
        {
          key: "past",
          cardLabel: cal.workspacePast || "Past",
          pillLabel: cal.workspacePast || "Past",
          value: stats.past,
        },
      ]
    }

    return [
      {
        key: "all",
        cardLabel: cal.workspaceTotalEvents || "Total Events",
        pillLabel: cal.workspaceFilterAll || "All",
        value: stats.total,
      },
      {
        key: "upcoming",
        cardLabel: cal.workspaceUpcoming || "Upcoming",
        pillLabel: cal.workspaceUpcoming || "Upcoming",
        value: stats.upcoming,
      },
      {
        key: "drafts",
        cardLabel: cal.workspaceStatDrafts || "Bản nháp",
        pillLabel: cal.workspaceStatDrafts || "Bản nháp",
        value: stats.drafts,
      },
      {
        key: "past",
        cardLabel: cal.workspacePast || "Past",
        pillLabel: cal.workspacePast || "Past",
        value: stats.past,
      },
    ]
  }, [cal, isRegisteredTab, stats])

  const formatOptions = useMemo(
    () => [
      { key: "all", label: cal.workspaceFilterAllFormats || "Mọi hình thức" },
      { key: "online", label: cal.workspaceFilterOnline || "Trực tuyến" },
      { key: "offline", label: cal.workspaceFilterOffline || "Ngoại tuyến" },
    ],
    [cal],
  )

  const filteredItems = useMemo(() => {
    // eslint-disable-next-line react-hooks/purity -- read-only "now" snapshot for status filters
    const now = Date.now()
    const query = searchQuery.trim().toLowerCase()

    return items
      .filter((event) => {
        if (!matchesStatus(event, statusFilter, now)) return false
        if (formatFilter === "online" && !event.isOnline) return false
        if (formatFilter === "offline" && event.isOnline) return false
        return matchesQuery(event, query)
      })
      .sort((a, b) => compareEvents(a, b, now))
  }, [items, statusFilter, formatFilter, searchQuery])

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE))
  const pageItems = useMemo(
    () =>
      filteredItems.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE,
      ),
    [filteredItems, currentPage],
  )

  const resetPaging = useCallback(() => {
    setCurrentPage(1)
  }, [])

  const handleTabChange = useCallback(
    (tab) => {
      setStatusFilter("all")
      setFormatFilter("all")
      setSearchQuery("")
      setCurrentPage(1)
      if (isPage) {
        setSearchParams(
          (prev) => {
            const next = new URLSearchParams(prev)
            next.set("tab", tab)
            return next
          },
          { replace: false },
        )
      } else {
        setEmbeddedTab(tab)
      }
    },
    [isPage, setSearchParams],
  )

  const handleStatusToggle = useCallback((key) => {
    setStatusFilter((prev) => (prev === key ? "all" : key))
    setCurrentPage(1)
  }, [])

  const handleClearFilters = useCallback(() => {
    setStatusFilter("all")
    setFormatFilter("all")
    setSearchQuery("")
    setCurrentPage(1)
  }, [])

  const returnPath = `${location.pathname}${location.search}`

  const handleCreateEvent = useCallback(() => {
    navigate("/workspace/events/create", {
      state: { from: returnPath },
    })
  }, [navigate, returnPath])

  const handleExploreEvents = useCallback(() => {
    navigate("/cat-speak/calendar")
  }, [navigate])

  const handleEditClick = useCallback((eventId, title) => {
    setEditFetch({ eventId, title })
  }, [])

  const handleFetchReady = useCallback(
    (fullEvent) => {
      setEditFetch(null)
      navigate("/workspace/events/create", {
        state: { editEvent: fullEvent, from: returnPath },
      })
    },
    [navigate, returnPath],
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
      toast.error(
        err?.data?.message || cal.deleteError || "Failed to delete.",
        { id: toastId },
      )
    }
  }, [deleteEvent, deleteTarget, cal])

  const handleDeleteDraft = useCallback(
    async (draft) => {
      const id = draft?.id ?? draft?.eventId
      if (id == null) return
      const toastId = toast.loading(cal.workspaceDeleting || "Deleting...")
      try {
        await deleteEvent(id).unwrap()
        toast.success(cal.deleteSuccess || "Event deleted!", { id: toastId })
      } catch (err) {
        toast.error(
          err?.data?.message || cal.deleteError || "Failed to delete.",
          { id: toastId },
        )
      }
    },
    [deleteEvent, cal],
  )

  const handleViewRegistrations = useCallback((occurrenceId, title) => {
    setRegistrationsTarget({ occurrenceId, title })
  }, [])

  const handleOpenCreatedDetail = useCallback((event) => {
    setDetailTarget({
      eventId: getEventId(event),
      occurrenceId: event.isRecurringGroup
        ? undefined
        : event.occurrenceId ?? undefined,
    })
  }, [])

  const handleOpenRegisteredDetail = useCallback((event) => {
    setDetailTarget({
      eventId: event.eventId ?? event.recurringEventId ?? event.id,
      occurrenceId: event.isRecurringGroup
        ? undefined
        : event.occurrenceId ?? event.id,
    })
  }, [])

  const hasActiveFilters =
    statusFilter !== "all" || formatFilter !== "all" || searchQuery.trim() !== ""

  const tabs = [
    { key: "created", label: cal.workspaceTabCreated || "Sự kiện tôi tạo" },
    { key: "registered", label: cal.workspaceTabRegistered || "Đã đăng ký" },
  ]

  const showExploreAction = !isTeacherUser || isRegisteredTab

  if (isRolePending) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-gray-200 motion-reduce:animate-none dark:bg-[#272727]" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-20 animate-pulse rounded-xl bg-gray-100 motion-reduce:animate-none dark:bg-[#242424]"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {[1, 2].map((item) => (
            <div
              key={item}
              className="h-40 animate-pulse rounded-2xl bg-gray-100 motion-reduce:animate-none dark:bg-[#242424]"
            />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-w-0 flex-col gap-5 text-gray-800 dark:text-neutral-200">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 sm:items-center">
        <div className="min-w-0">
          {isPage ? (
            <h1 className="whitespace-nowrap text-xl font-bold text-red-900 dark:text-[#FF7A8A] sm:text-2xl">
              {cal.workspaceEventsTitle || "Sự kiện của tôi"}
            </h1>
          ) : (
            <h2 className="whitespace-nowrap text-lg font-bold text-red-900 dark:text-[#FF7A8A] sm:text-xl">
              {cal.workspaceEventsTitle || "Sự kiện của tôi"}
            </h2>
          )}
          {!isPage && (
            <Link
              to="/workspace/events"
              className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-[#990011] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:text-[#FF7A8A] dark:focus-visible:ring-[#FF6B6B] sm:min-h-0"
            >
              <ExternalLink size={13} aria-hidden="true" />
              {cal.workspaceOpenFullPage || "Mở trang Sự kiện của tôi"}
            </Link>
          )}
          {!isTeacherUser && (
            <button
              type="button"
              onClick={() => setPermissionOpen(true)}
              className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 rounded-full text-left text-xs font-semibold text-gray-500 underline-offset-4 transition-colors hover:text-[#990011] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:text-neutral-400 dark:hover:text-[#FF7A8A] dark:focus-visible:ring-[#FF6B6B] sm:min-h-0"
            >
              <Plus size={13} className="shrink-0" aria-hidden="true" />
              <span>
                {cal.workspaceBecomeTeacher ||
                  "Trở thành giảng viên để tổ chức sự kiện"}
              </span>
            </button>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {showExploreAction && (
            <PillButton
              variant="outline"
              startIcon={<Compass />}
              onClick={handleExploreEvents}
              className="shrink-0 whitespace-nowrap"
            >
              {cal.workspaceExploreEvents || "Khám phá sự kiện"}
            </PillButton>
          )}

          {isPage && isTeacherUser && !isRegisteredTab && !hideCreateButton && (
            <PillButton
              onClick={handleCreateEvent}
              startIcon={<CalendarPlus />}
              className="shrink-0 whitespace-nowrap"
            >
              {cal.createEvent || "Tạo sự kiện"}
            </PillButton>
          )}
        </div>
      </div>

      {/* Teacher tabs */}
      {isTeacherUser && (
        <div
          role="tablist"
          aria-label={cal.workspaceEventsTitle || "Sự kiện của tôi"}
          className="flex flex-wrap gap-2 border-b border-border dark:border-[#3F3F3F]"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleTabChange(tab.key)}
                className={`-mb-px inline-flex min-h-[44px] shrink-0 whitespace-nowrap items-center gap-1.5 border-b-2 px-3 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:focus-visible:ring-[#FF6B6B] motion-reduce:transition-none ${
                  active
                    ? "border-[#990011] text-[#990011] dark:border-[#FF6B6B] dark:text-[#FF7A8A]"
                    : "border-transparent text-gray-500 hover:text-gray-800 dark:text-neutral-400 dark:hover:text-white"
                }`}
              >
                <Ticket size={15} aria-hidden="true" />
                {tab.label}
              </button>
            )
          })}
        </div>
      )}

      {/* KPI strip (status filter) */}
      {!isLoading && !error && (
        <div
          role="group"
          aria-label={cal.workspaceFilterStatus || "Trạng thái"}
          className="grid grid-cols-2 gap-3 md:grid-cols-4"
        >
          {statusOptions.map((option) => (
            <StatCard
              key={option.key}
              label={option.cardLabel}
              value={option.value}
              active={statusFilter === option.key}
              onClick={() => handleStatusToggle(option.key)}
            />
          ))}
        </div>
      )}

      {/* Toolbar */}
      {!isLoading && !error && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchInput
            value={searchQuery}
            onChange={(value) => {
              setSearchQuery(value)
              resetPaging()
            }}
            onClear={() => {
              setSearchQuery("")
              resetPaging()
            }}
            placeholder={cal.workspaceSearchEvents || "Search events..."}
            className="min-w-0 flex-1 !min-h-[44px] !h-12"
            inputClassName="!text-sm"
            buttonClassName="!w-9 !h-9"
          />

          <div
            role="group"
            aria-label={cal.workspaceFilterFormat || "Hình thức"}
            className="grid h-12 w-full shrink-0 grid-cols-3 items-center gap-1 rounded-full border border-border bg-gray-50 p-1 dark:border-[#3F3F3F] dark:bg-[#141414] sm:inline-flex sm:w-auto"
          >
            {formatOptions.map((option) => {
              const active = formatFilter === option.key
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => {
                    setFormatFilter(option.key)
                    resetPaging()
                  }}
                  aria-pressed={active}
                  className={`inline-flex h-full min-h-[38px] shrink-0 items-center justify-center whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:focus-visible:ring-[#FF6B6B] motion-reduce:transition-none ${
                    active
                      ? "bg-[#990011] text-white shadow-sm dark:bg-[#b20a1c] dark:text-white"
                      : "text-gray-600 hover:text-gray-900 dark:text-neutral-300 dark:hover:text-white"
                  }`}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Content */}
      <div className="min-w-0">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="animate-pulse rounded-2xl border border-border bg-white p-4 shadow-sm motion-reduce:animate-none dark:border-[#3F3F3F] dark:bg-[#1A1A1A]"
              >
                <div className="flex items-start gap-3">
                  <div className="h-16 w-16 shrink-0 rounded-xl bg-gray-200 dark:bg-[#272727]" />
                  <div className="flex-1 space-y-2 pt-1">
                    <div className="h-4 w-3/4 rounded bg-gray-200 dark:bg-[#272727]" />
                    <div className="h-3 w-1/2 rounded bg-gray-100 dark:bg-[#242424]" />
                    <div className="h-3 w-2/3 rounded bg-gray-100 dark:bg-[#242424]" />
                  </div>
                </div>
                <div className="mt-4 flex gap-2">
                  <div className="h-11 flex-1 rounded-xl bg-gray-100 dark:bg-[#242424]" />
                  <div className="h-11 flex-1 rounded-xl bg-gray-100 dark:bg-[#242424]" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3">
            <ErrorMessage
              message={
                error?.data?.message ||
                cal.fetchError ||
                "Failed to load events. Please try again."
              }
            />
            <PillButton variant="secondary" onClick={refetch}>
              {cal.retry || "Thử lại"}
            </PillButton>
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            className="rounded-2xl border border-border bg-gray-50/50 dark:bg-[#1A1A1A] dark:border-[#3F3F3F]"
            message={
              isRegisteredTab
                ? cal.workspaceNoRegisteredTitle || "Chưa đăng ký sự kiện nào"
                : cal.workspaceNoEvents || "No events created yet"
            }
            description={
              <p className="mt-1 max-w-sm text-center text-sm text-gray-600 dark:text-neutral-400">
                {isRegisteredTab
                  ? cal.workspaceNoRegisteredDesc ||
                    "Khám phá các sự kiện cộng đồng và đăng ký tham gia ngay."
                  : cal.workspaceNoEventsDesc ||
                    "Create your first event to manage it here."}
              </p>
            }
            icon={Calendar}
            variant="detailed"
            iconClassName="w-12 h-12 text-gray-300 dark:text-neutral-600 mb-3"
            action={
              isRegisteredTab ? (
                <PillButton
                  variant="primary"
                  startIcon={<Compass />}
                  onClick={handleExploreEvents}
                  className="mt-4"
                >
                  {cal.workspaceExploreEvents || "Khám phá sự kiện"}
                </PillButton>
              ) : (
                <PillButton
                  variant="primary"
                  startIcon={<Plus />}
                  onClick={handleCreateEvent}
                  className="mt-4"
                >
                  {cal.workspaceCreateFirst || "Create First Event"}
                </PillButton>
              )
            }
          />
        ) : filteredItems.length === 0 ? (
          <EmptyState
            className="rounded-2xl border border-border bg-gray-50/50 dark:bg-[#1A1A1A] dark:border-[#3F3F3F]"
            message={cal.workspaceNoResults || "No events match your filters."}
            variant="detailed"
            icon={Calendar}
            iconClassName="w-12 h-12 text-gray-300 dark:text-neutral-600 mb-3"
            action={
              hasActiveFilters ? (
                <PillButton
                  variant="secondary"
                  onClick={handleClearFilters}
                  className="mt-4"
                >
                  {cal.workspaceClearFilters || "Xóa bộ lọc"}
                </PillButton>
              ) : null
            }
          />
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-xs text-gray-500 dark:text-neutral-400">
              {(cal.workspaceResultsCount || "{{count}} events").replace(
                "{{count}}",
                String(filteredItems.length),
              )}
            </p>
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {pageItems.map((event, index) =>
                isRegisteredTab ? (
                  <RegisteredEventCard
                    key={
                      event.occurrenceId ??
                      event.id ??
                      `${event.eventId}-${index}`
                    }
                    event={event}
                    cal={cal}
                    onViewDetails={handleOpenRegisteredDetail}
                  />
                ) : (
                  <WorkspaceEventCard
                    key={
                      event.recurringEventId ??
                      event.id ??
                      `${event.eventId}-${index}`
                    }
                    event={event}
                    cal={cal}
                    onOpenDetail={handleOpenCreatedDetail}
                    onEditClick={handleEditClick}
                    onDeleteClick={handleDeleteClick}
                    onDeleteDraft={handleDeleteDraft}
                    onViewRegistrations={handleViewRegistrations}
                  />
                ),
              )}
            </div>
            {totalPages > 1 && (
              <TablePagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalCount={filteredItems.length}
                limit={PAGE_SIZE}
                onPageChange={setCurrentPage}
                t={t}
              />
            )}
          </div>
        )}
      </div>

      {/* Fetch full event before editing */}
      {editFetch && (
        <EventFetcher
          eventId={editFetch.eventId}
          onReady={handleFetchReady}
          onError={handleFetchError}
        />
      )}

      {/* Event detail */}
      {detailTarget && (
        <EventDetailModal
          event={detailTarget}
          onClose={() => setDetailTarget(null)}
        />
      )}

      {/* Registrations */}
      {registrationsTarget && (
        <RegistrationsModal
          occurrenceId={registrationsTarget.occurrenceId}
          eventTitle={registrationsTarget.title}
          onClose={() => setRegistrationsTarget(null)}
          cal={cal}
        />
      )}

      {/* Become an instructor prompt */}
      <CreateEventPermissionModal
        open={permissionOpen}
        onClose={() => setPermissionOpen(false)}
      />

      {/* Delete created event */}
      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title={cal.workspaceDeleteConfirmTitle || "Delete this event?"}
        className="w-[90vw] max-w-sm"
        bodyClassName="px-6 py-2 text-sm text-gray-500 dark:text-neutral-400"
        footer={
          <div className="flex justify-end gap-3 pt-4 pb-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              disabled={isDeleting}
              className="min-h-[44px] rounded-lg px-4 text-sm font-semibold text-gray-500 transition-colors hover:bg-gray-100 dark:text-neutral-300 dark:hover:bg-[#272727]"
            >
              {cal.workspaceDeleteCancel || "Cancel"}
            </button>
            <button
              type="button"
              onClick={handleDeleteConfirm}
              disabled={isDeleting}
              className="flex min-h-[44px] items-center gap-1.5 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-red-700"
            >
              {isDeleting && (
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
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
    </div>
  )
}

export default MyEventsManager
