import React, { useCallback, useMemo, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { Calendar, Compass, Plus, Search, X } from "lucide-react"
import { toast } from "react-hot-toast"

import { useLanguage } from "@/shared/context/LanguageContext"
import {
  useCancelEventOccurrenceMutation,
  useDeleteEventMutation,
  useGetEventDraftsQuery,
  useGetMyEventsQuery,
  useGetMySavedEventsQuery,
  useGetRegisteredEventsQuery,
  useGetStudentRegisteredEventsQuery,
} from "@/store/api/eventsApi"
import Modal from "@/shared/components/ui/Modal"
import { EmptyState } from "@/shared/components/ui/indicators"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import TablePagination from "@/features/courses/components/shared/TablePagination"

import useEventBookmarks from "../../hooks/useEventBookmarks"
import { getEventId } from "../../utils/eventPermissions"
import {
  EMPTY_LIST_FILTER,
  compareUnifiedEvents,
  countActiveListFilters,
  deduplicateUnifiedEvents,
  filterUnifiedEvents,
  normalizeDraftItem,
  normalizeOwnedItem,
  normalizeRegisteredItem,
  normalizeSavedItem,
  parseListFilter,
  readEventsList,
  serializeListFilter,
} from "../../utils/unifiedEventsList"
import CreateEventPermissionModal from "../CreateEventPermissionModal"
import EventDetailModal from "../EventDetailModal/index"
import CancelRegistrationModal from "./CancelRegistrationModal"
import EventFetcher from "./EventFetcher"
import ListFilterPopover from "./ListFilterPopover"
import RegistrationsModal from "./RegistrationsModal"
import ShareEventModal from "./ShareEventModal"
import UnifiedEventsTable from "./UnifiedEventsTable"

const PAGE_SIZE = 10
const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"

const ConfirmDialog = ({ open, onClose, onConfirm, busy, title, message, itemTitle, cancelLabel, confirmLabel, busyLabel }) => (
  <Modal open={open} onClose={onClose} title={title} className="w-[90vw] max-w-sm" bodyClassName="px-6 py-2 text-sm text-zinc-600 dark:text-zinc-300" footer={
    <div className="flex justify-end gap-3 pt-4 pb-2">
      <button type="button" onClick={onClose} disabled={busy} className={`min-h-[44px] rounded-lg px-4 text-sm font-semibold text-zinc-600 transition-colors hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800 ${FOCUS_RING}`}>
        {cancelLabel}
      </button>
      <button type="button" onClick={onConfirm} disabled={busy} className={`flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--cath-primary)] px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60 ${FOCUS_RING}`}>
        {busy && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />}
        <span>{busy ? busyLabel : confirmLabel}</span>
      </button>
    </div>
  }>
    {message} {itemTitle ? <strong className="text-zinc-900 dark:text-zinc-50">&ldquo;{itemTitle}&rdquo;</strong> : null}
  </Modal>
)

const LoadingSkeleton = () => (
  <div aria-busy="true" className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-[#1A1A1A] sm:p-6">
    <div className="space-y-4">
      {[1, 2, 3, 4].map((row) => (
        <div key={row} className="flex animate-pulse items-center gap-4 motion-reduce:animate-none">
          <div className="h-14 w-[88px] shrink-0 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-2/3 rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-3 w-1/3 rounded bg-zinc-100 dark:bg-zinc-900" />
          </div>
          <div className="hidden h-6 w-20 rounded-full bg-zinc-100 dark:bg-zinc-900 md:block" />
        </div>
      ))}
    </div>
  </div>
)

/**
 * Unified "My Events" List View manager. Fetches owned, draft, registered/waitlisted,
 * and saved events together and renders a single searchable, filterable table.
 */
const UnifiedEventsManager = ({
  userId,
  isTeacher = false,
  filterRaw = "",
  queryRaw = "",
  onFilterChange,
  onQueryChange,
  onClearFilters,
}) => {
  const { t, language } = useLanguage()
  const cal = useMemo(() => t?.calendar || {}, [t])
  const navigate = useNavigate()
  const location = useLocation()

  const isTeacherUser = Boolean(isTeacher)
  const isRolePending = isTeacher === null || isTeacher === undefined

  const ownedQuery = useGetMyEventsQuery(undefined, { skip: !userId || isRolePending || !isTeacherUser })
  const draftsQuery = useGetEventDraftsQuery(undefined, { skip: !userId || isRolePending || !isTeacherUser })
  const teacherRegisteredQuery = useGetRegisteredEventsQuery(
    { includeWaitlisted: true },
    { skip: !userId || isRolePending || !isTeacherUser },
  )
  const studentRegisteredQuery = useGetStudentRegisteredEventsQuery(
    { includeWaitlisted: true },
    { skip: !userId || isRolePending || isTeacherUser },
  )
  const savedQuery = useGetMySavedEventsQuery(undefined, { skip: !userId || isRolePending })

  const [deleteEvent, { isLoading: isDeleting }] = useDeleteEventMutation()
  const [cancelEventOccurrence, { isLoading: isCancellingOcc }] = useCancelEventOccurrenceMutation()

  const [localFilterRaw, setLocalFilterRaw] = useState("")
  const [localQuery, setLocalQuery] = useState("")
  const filterKey = `${filterRaw}\0${queryRaw}`
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey)
  const [currentPage, setCurrentPage] = useState(1)
  if (prevFilterKey !== filterKey) {
    setPrevFilterKey(filterKey)
    setCurrentPage(1)
  }
  const [detailTarget, setDetailTarget] = useState(null)
  const [editFetch, setEditFetch] = useState(null)
  const [registrationsTarget, setRegistrationsTarget] = useState(null)
  const [shareTarget, setShareTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [cancelOccTarget, setCancelOccTarget] = useState(null)
  const [cancelRegTarget, setCancelRegTarget] = useState(null)
  const [permissionOpen, setPermissionOpen] = useState(false)

  const isFilterControlled = typeof onFilterChange === "function"
  const isQueryControlled = typeof onQueryChange === "function"
  const effectiveFilterRaw = isFilterControlled ? filterRaw : localFilterRaw
  const query = isQueryControlled ? queryRaw : localQuery
  const filterState = useMemo(() => parseListFilter(effectiveFilterRaw), [effectiveFilterRaw])

  const ownedData = isTeacherUser ? ownedQuery.data : undefined
  const draftsData = isTeacherUser ? draftsQuery.data : undefined
  const registeredData = isTeacherUser ? teacherRegisteredQuery.data : studentRegisteredQuery.data
  const savedData = savedQuery.data

  const allNormalizedItems = useMemo(() => {
    const owned = readEventsList(ownedData).map(normalizeOwnedItem)
    const drafts = readEventsList(draftsData).map(normalizeDraftItem)
    const registered = readEventsList(registeredData).map(normalizeRegisteredItem)
    const saved = readEventsList(savedData).map(normalizeSavedItem)
    return deduplicateUnifiedEvents({ owned, drafts, registered, saved })
  }, [ownedData, draftsData, registeredData, savedData])

  const filteredItems = useMemo(() => {
    // eslint-disable-next-line react-hooks/purity -- read-only "now" snapshot for unified list sorting/filtering
    const now = Date.now()
    const filtered = filterUnifiedEvents(allNormalizedItems, { filterState, query, now })
    return [...filtered].sort((a, b) => compareUnifiedEvents(a, b, now))
  }, [allNormalizedItems, filterState, query])

  const { getIsSaved, isBookmarkPending, toggleBookmark } = useEventBookmarks({ events: allNormalizedItems, t })
  const bookmarkController = useMemo(
    () => ({ getIsSaved, isBookmarkPending, toggleBookmark }),
    [getIsSaved, isBookmarkPending, toggleBookmark],
  )

  const activeQueries = useMemo(
    () => (isTeacherUser ? [ownedQuery, draftsQuery, teacherRegisteredQuery, savedQuery] : [studentRegisteredQuery, savedQuery]),
    [isTeacherUser, ownedQuery, draftsQuery, teacherRegisteredQuery, studentRegisteredQuery, savedQuery],
  )
  const isLoading = isRolePending || activeQueries.some((q) => q.isLoading)
  const error = activeQueries.find((q) => q.error)?.error || null
  const hasSucceededQuery = activeQueries.some((q) => !q.error && q.data != null)
  const hasFatalError = Boolean(error) && !hasSucceededQuery
  const hasPartialError = Boolean(error) && hasSucceededQuery
  const handleRetry = useCallback(() => activeQueries.forEach((q) => { if (q.error) q.refetch?.() }), [activeQueries])

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE))
  const safePage = Math.min(currentPage, totalPages)
  const pageItems = useMemo(
    () => filteredItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredItems, safePage],
  )

  const handleFilterChange = useCallback((nextFilter) => {
    const serialized = serializeListFilter(nextFilter)
    setCurrentPage(1)
    if (isFilterControlled) onFilterChange(serialized)
    else setLocalFilterRaw(serialized)
  }, [isFilterControlled, onFilterChange])

  const handleQueryInput = useCallback((nextValue) => {
    setCurrentPage(1)
    if (isQueryControlled) onQueryChange(nextValue)
    else setLocalQuery(nextValue)
  }, [isQueryControlled, onQueryChange])

  const handleClearFilters = useCallback(() => {
    setCurrentPage(1)
    if (typeof onClearFilters === "function") {
      onClearFilters()
      return
    }
    if (isFilterControlled) onFilterChange("")
    else setLocalFilterRaw("")
    if (isQueryControlled) onQueryChange("")
    else setLocalQuery("")
  }, [onClearFilters, isFilterControlled, onFilterChange, isQueryControlled, onQueryChange])

  const returnPath = `${location.pathname}${location.search}`

  const handleOpenDetail = useCallback((item) => {
    if (!item) return
    const occurrenceId = item.isRecurringGroup ? undefined : item.occurrenceId ?? undefined
    setDetailTarget({
      eventId: getEventId(item),
      occurrenceId,
      ...(item.isRecurringGroup ? { isRecurringGroup: true, subOccurrences: item.subOccurrences } : {}),
    })
  }, [])

  const handleEdit = useCallback((item) => {
    const eventId = getEventId(item)
    if (eventId != null) setEditFetch({ eventId, title: item?.title || "" })
  }, [])

  const handleFetchReady = useCallback((fullEvent) => {
    setEditFetch(null)
    navigate("/workspace/events/create", { state: { editEvent: fullEvent, from: returnPath } })
  }, [navigate, returnPath])

  const handleFetchError = useCallback((err) => {
    setEditFetch(null)
    toast.error(err?.data?.message || cal.fetchError || "Không thể tải sự kiện.")
  }, [cal])

  const handleViewRegistrations = useCallback((occurrenceId, title) => {
    setRegistrationsTarget({ occurrenceId, title })
  }, [])

  const handleDeleteConfirm = useCallback(async () => {
    const idToDelete = getEventId(deleteTarget)
    if (idToDelete == null) return
    const toastId = toast.loading(cal.workspaceDeleting || "Đang xóa...")
    try {
      await deleteEvent(idToDelete).unwrap()
      toast.success(cal.deleteSuccess || "Đã xóa sự kiện!", { id: toastId })
      setDeleteTarget(null)
    } catch (err) {
      toast.error(err?.data?.message || cal.deleteError || "Xóa sự kiện thất bại", { id: toastId })
    }
  }, [deleteTarget, deleteEvent, cal])

  const handleCancelOccurrenceConfirm = useCallback(async () => {
    if (!cancelOccTarget) return
    const eventId = getEventId(cancelOccTarget)
    const occurrenceId = cancelOccTarget.occurrenceId ?? cancelOccTarget.id
    if (eventId == null || occurrenceId == null) return
    try {
      await cancelEventOccurrence({ eventId, occurrenceId }).unwrap()
      toast.success(cal.workspaceCancelOccurrenceSuccess || "Đã hủy buổi sự kiện.")
      setCancelOccTarget(null)
    } catch (err) {
      toast.error(err?.data?.message || cal.workspaceCancelOccurrenceError || "Không thể hủy buổi sự kiện.")
    }
  }, [cancelOccTarget, cancelEventOccurrence, cal])

  const hasActiveFilters = countActiveListFilters(filterState) > 0 || query.trim() !== ""

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {!isRolePending && !isLoading && !hasFatalError && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex min-h-[44px] min-w-[220px] flex-1 items-center rounded-full bg-[#EDEDED] px-4 transition-shadow focus-within:ring-2 focus-within:ring-[var(--cath-red-accessible)] dark:bg-zinc-900 sm:max-w-md">
            <Search className="mr-2.5 h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => handleQueryInput(e.target.value)}
              placeholder={cal.workspaceSearchEvents || "Tìm kiếm sự kiện..."}
              aria-label={cal.workspaceSearchEvents || "Tìm kiếm sự kiện..."}
              className="w-full min-w-0 bg-transparent text-sm text-zinc-900 placeholder:text-zinc-500 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => handleQueryInput("")}
                aria-label={cal.discovery?.clearSearch || "Xóa tìm kiếm"}
                className={`-mr-2 ml-1 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white ${FOCUS_RING}`}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <ListFilterPopover
            filterState={filterState}
            onChange={handleFilterChange}
            onClear={() => handleFilterChange(EMPTY_LIST_FILTER)}
            isTeacher={isTeacherUser}
            cal={cal}
          />

          {!isTeacherUser && (
            <button
              type="button"
              onClick={() => setPermissionOpen(true)}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-zinc-600 underline-offset-4 transition-colors hover:text-[var(--cath-red-accessible)] hover:underline dark:text-zinc-300 sm:ml-auto sm:text-sm ${FOCUS_RING}`}
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{cal.workspaceBecomeTeacher || "Trở thành giảng viên để tổ chức sự kiện"}</span>
            </button>
          )}
        </div>
      )}

      {!isRolePending && !isLoading && hasPartialError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
        >
          <span>{cal.fetchError || "Không thể tải sự kiện."}</span>
          <button
            type="button"
            onClick={handleRetry}
            className={`min-h-[40px] shrink-0 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100/70 dark:border-red-800/70 dark:bg-red-950/60 dark:text-red-100 dark:hover:bg-red-900/50 ${FOCUS_RING}`}
          >
            {cal.retry || "Thử lại"}
          </button>
        </div>
      )}

      {isLoading ? (
        <LoadingSkeleton />
      ) : hasFatalError ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-[#1A1A1A]">
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-center text-sm font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
          >
            {error?.data?.message || cal.fetchError || "Không thể tải sự kiện."}
          </div>
          <PillButton variant="secondary" onClick={handleRetry}>{cal.retry || "Thử lại"}</PillButton>
        </div>
      ) : allNormalizedItems.length === 0 ? (
        <EmptyState
          className="rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-[#1A1A1A]"
          message={cal.workspaceEmptyAllTitle || "Chưa có sự kiện nào"}
          description={
            <p className="mt-1 max-w-sm text-center text-sm text-zinc-600 dark:text-zinc-400">
              {cal.workspaceEmptyAllDesc || "Sự kiện bạn tạo, đăng ký hoặc đã lưu sẽ hiển thị tại đây."}
            </p>
          }
          icon={Calendar}
          variant="detailed"
          iconClassName="mb-3 h-12 w-12 text-zinc-300 dark:text-zinc-600"
          action={
            <Link
              to="/cat-speak/calendar"
              className={`mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--cath-primary)] px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-opacity hover:opacity-90 ${FOCUS_RING}`}
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>{cal.workspaceExploreEvents || "Khám phá sự kiện"}</span>
            </Link>
          }
        />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          className="rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-[#1A1A1A]"
          message={cal.workspaceNoResults || "Không có sự kiện nào phù hợp với bộ lọc."}
          variant="detailed"
          icon={Calendar}
          iconClassName="mb-3 h-12 w-12 text-zinc-300 dark:text-zinc-600"
          action={
            hasActiveFilters ? (
              <PillButton variant="secondary" onClick={handleClearFilters} className="mt-4">
                {cal.workspaceClearFilters || "Xóa bộ lọc"}
              </PillButton>
            ) : null
          }
        />
      ) : (
        <>
          <UnifiedEventsTable
            items={pageItems}
            cal={cal}
            language={language}
            isTeacher={isTeacherUser}
            getIsSaved={getIsSaved}
            isBookmarkPending={isBookmarkPending}
            onToggleBookmark={toggleBookmark}
            onOpenDetail={handleOpenDetail}
            onEdit={handleEdit}
            onDeleteEvent={setDeleteTarget}
            onDeleteDraft={setDeleteTarget}
            onCancelOccurrence={setCancelOccTarget}
            onCancelRegistration={setCancelRegTarget}
            onViewRegistrations={handleViewRegistrations}
            onShare={setShareTarget}
          />
          {totalPages > 1 && (
            <TablePagination
              currentPage={safePage}
              totalPages={totalPages}
              totalCount={filteredItems.length}
              limit={PAGE_SIZE}
              onPageChange={setCurrentPage}
              t={t}
            />
          )}
        </>
      )}

      {editFetch && <EventFetcher eventId={editFetch.eventId} onReady={handleFetchReady} onError={handleFetchError} />}
      {detailTarget && <EventDetailModal event={detailTarget} onClose={() => setDetailTarget(null)} bookmarkController={bookmarkController} />}
      {registrationsTarget && (
        <RegistrationsModal
          occurrenceId={registrationsTarget.occurrenceId}
          eventTitle={registrationsTarget.title}
          onClose={() => setRegistrationsTarget(null)}
          cal={cal}
        />
      )}
      <ShareEventModal open={Boolean(shareTarget)} item={shareTarget} onClose={() => setShareTarget(null)} cal={cal} />
      <CancelRegistrationModal open={Boolean(cancelRegTarget)} event={cancelRegTarget} cal={cal} onClose={() => setCancelRegTarget(null)} />
      <CreateEventPermissionModal open={permissionOpen} onClose={() => setPermissionOpen(false)} />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        busy={isDeleting}
        title={deleteTarget?.isDraft ? cal.workspaceDeleteDraftTitle || "Xóa bản nháp này?" : cal.workspaceDeleteConfirmTitle || "Xóa sự kiện này?"}
        message={deleteTarget?.isDraft
          ? cal.workspaceDeleteDraftMsg || "Bản nháp sẽ bị xóa vĩnh viễn và không thể khôi phục."
          : cal.workspaceDeleteConfirmMsg || "Sự kiện và tất cả các buổi của nó sẽ bị xóa vĩnh viễn và không thể hoàn tác."}
        itemTitle={deleteTarget?.title}
        cancelLabel={cal.workspaceDeleteCancel || "Hủy"}
        confirmLabel={cal.workspaceDeleteConfirm || "Xóa"}
        busyLabel={cal.workspaceDeleting || "Đang xóa..."}
      />

      <ConfirmDialog
        open={Boolean(cancelOccTarget)}
        onClose={() => setCancelOccTarget(null)}
        onConfirm={handleCancelOccurrenceConfirm}
        busy={isCancellingOcc}
        title={cal.workspaceCancelOccurrenceConfirmTitle || "Hủy buổi sự kiện này?"}
        message={cal.workspaceCancelOccurrenceConfirmMsg || "Buổi này sẽ bị đánh dấu đã hủy đối với người đăng ký."}
        itemTitle={cancelOccTarget?.title}
        cancelLabel={cal.workspaceDeleteCancel || "Hủy"}
        confirmLabel={cal.workspaceCancelOccurrence || "Hủy buổi"}
        busyLabel={cal.workspaceDeleting || "Đang xử lý..."}
      />
    </div>
  )
}

export default UnifiedEventsManager
