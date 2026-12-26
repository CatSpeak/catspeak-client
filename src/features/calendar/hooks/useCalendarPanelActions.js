import { useCallback, useMemo, useRef, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { toast } from "react-hot-toast"
import { EVENT_TYPE_KEYS } from "../data/calendarConstants"
import { isRecurringSingleOccurrence } from "../utils/calendarDetailUtils"
import { getEventId } from "../utils/eventPermissions"
import useEventBookmarks from "./useEventBookmarks"
import useEventDelete from "./useEventDelete"

/**
 * Coordinates bookmark state, edit navigation, detail modal, registrations,
 * sharing, cancellation, and deletion actions for the MyCalendarView side panel.
 */
const useCalendarPanelActions = ({
  events = [],
  t = {},
  onAuthRequired,
  onAfterDelete,
  onAfterCancelRegistration,
} = {}) => {
  const cal = useMemo(() => t?.calendar || {}, [t])
  const navigate = useNavigate()
  const location = useLocation()
  const returnPath = `${location.pathname || ""}${location.search || ""}`

  const [detailTarget, setDetailTarget] = useState(null)
  const [editFetch, setEditFetch] = useState(null)
  const [registrationsTarget, setRegistrationsTarget] = useState(null)
  const [shareTarget, setShareTarget] = useState(null)
  const [cancelRegTarget, setCancelRegTarget] = useState(null)
  const [confirmTarget, setConfirmTarget] = useState(null)
  const [activeSessionItem, setActiveSessionItem] = useState(null)
  const pendingConfirmRef = useRef(null)

  const bookmarkableEvents = useMemo(
    () =>
      (Array.isArray(events) ? events : []).filter(
        (ev) =>
          ev &&
          ev.eventType !== EVENT_TYPE_KEYS.TEACHING_SCHEDULE &&
          ev.eventType !== EVENT_TYPE_KEYS.STUDENT_SCHEDULE &&
          ev.eventId != null,
      ),
    [events],
  )

  const { getIsSaved, isBookmarkPending, toggleBookmark } = useEventBookmarks({
    events: bookmarkableEvents,
    onAuthRequired,
    t,
  })

  const bookmarkController = useMemo(
    () => ({ getIsSaved, isBookmarkPending, toggleBookmark }),
    [getIsSaved, isBookmarkPending, toggleBookmark],
  )

  const handleEdit = useCallback((item) => {
    const eventId = getEventId(item)
    if (eventId != null) {
      setEditFetch({ eventId, title: item?.title || "" })
    }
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
      toast.error(err?.data?.message || cal.fetchError || "Không thể tải sự kiện.")
    },
    [cal],
  )

  const handleViewFull = useCallback((item) => {
    const eventId = getEventId(item)
    if (!eventId) return
    const isSeriesGroup = item?.isRecurringGroup === true
    const registrationStatus =
      item?.registrationStatus ??
      (item?.eventType === EVENT_TYPE_KEYS.WAITLISTED_EVENT ||
      item?.source === "waitlisted"
        ? "WAITLISTED"
        : item?.eventType === EVENT_TYPE_KEYS.REGISTERED_EVENT ||
            item?.source === "registered"
          ? "CONFIRMED"
          : null)
    setDetailTarget({
      eventId,
      occurrenceId: isSeriesGroup
        ? undefined
        : item?.occurrenceId ?? undefined,
      source: "workspace",
      isSaved: Boolean(
        item?.isSaved ||
          item?.source === "saved" ||
          item?.eventType === EVENT_TYPE_KEYS.SAVED_EVENT,
      ),
      registrationStatus,
      isRegistered: Boolean(
        item?.isRegistered ||
          item?.source === "registered" ||
          item?.source === "waitlisted" ||
          item?.eventType === EVENT_TYPE_KEYS.REGISTERED_EVENT ||
          item?.eventType === EVENT_TYPE_KEYS.WAITLISTED_EVENT,
      ),
      ...(isSeriesGroup
        ? { isRecurringGroup: true, subOccurrences: item.subOccurrences }
        : {}),
    })
  }, [])

  const handleViewRegistrations = useCallback((item) => {
    const occurrenceId = item?.occurrenceId ?? item?.id
    if (occurrenceId == null) return
    setRegistrationsTarget({ occurrenceId, title: item?.title || "" })
  }, [])

  const handleShare = useCallback((item) => {
    if (!item) return
    if (item.eventType === EVENT_TYPE_KEYS.MY_EVENT && !item.source) {
      setShareTarget({ ...item, source: "owned" })
      return
    }
    setShareTarget(item)
  }, [])

  const handleCancelRegistration = useCallback((item) => {
    if (item) setCancelRegTarget(item)
  }, [])

  const handleCancelledRegistration = useCallback(() => {
    setCancelRegTarget(null)
    onAfterCancelRegistration?.()
  }, [onAfterCancelRegistration])

  const handleDeleteOrCancel = useCallback((item) => {
    if (!item) return
    const occId = item.occurrenceId ?? item.id
    const isCancelOcc = Boolean(
      isRecurringSingleOccurrence(item) && !item.isDraft && occId != null,
    )
    setConfirmTarget({
      mode: isCancelOcc ? "cancel-occurrence" : "delete",
      event: item,
    })
  }, [])

  const handleCloseConfirm = useCallback(() => {
    setConfirmTarget(null)
  }, [])

  const handleDeleteComplete = useCallback(
    (_action, status) => {
      const active = pendingConfirmRef.current
      pendingConfirmRef.current = null
      const isCancelOcc = active?.mode === "cancel-occurrence"
      if (status === "success") {
        toast.success(
          isCancelOcc
            ? cal.workspaceCancelOccurrenceSuccess || "Đã hủy buổi sự kiện."
            : cal.deleteSuccess || "Đã xóa sự kiện!",
        )
        onAfterDelete?.(active?.event, active?.mode)
        return
      }
      toast.error(
        isCancelOcc
          ? cal.workspaceCancelOccurrenceError ||
              "Không thể hủy buổi sự kiện."
          : cal.deleteError || "Xóa sự kiện thất bại",
      )
    },
    [cal, onAfterDelete],
  )

  const targetEvent = confirmTarget?.event ?? null
  const targetEventId = getEventId(targetEvent)
  const targetOccurrenceId =
    confirmTarget?.mode === "cancel-occurrence"
      ? targetEvent?.occurrenceId ?? targetEvent?.id ?? null
      : null

  const { isDeleting, handleDelete } = useEventDelete(
    targetEventId,
    targetOccurrenceId,
    handleCloseConfirm,
    handleDeleteComplete,
  )

  const handleConfirmDeleteOrCancel = useCallback(async () => {
    if (!confirmTarget) return
    pendingConfirmRef.current = confirmTarget
    await handleDelete(
      confirmTarget.mode === "cancel-occurrence" ? "occurrence" : "series",
    )
  }, [confirmTarget, handleDelete])

  const confirmDialogProps = useMemo(() => {
    if (!confirmTarget) return null
    const isCancelOcc = confirmTarget.mode === "cancel-occurrence"
    const isDraft = Boolean(confirmTarget.event?.isDraft)
    return {
      open: true,
      onClose: handleCloseConfirm,
      onConfirm: handleConfirmDeleteOrCancel,
      busy: isDeleting,
      title: isCancelOcc
        ? cal.workspaceCancelOccurrenceConfirmTitle || "Hủy buổi sự kiện này?"
        : isDraft
          ? cal.workspaceDeleteDraftTitle || "Xóa bản nháp này?"
          : cal.workspaceDeleteConfirmTitle || "Xóa sự kiện này?",
      message: isCancelOcc
        ? cal.workspaceCancelOccurrenceConfirmMsg ||
          "Buổi này sẽ bị đánh dấu đã hủy đối với người đăng ký."
        : isDraft
          ? cal.workspaceDeleteDraftMsg ||
            "Bản nháp sẽ bị xóa vĩnh viễn và không thể khôi phục."
          : cal.workspaceDeleteConfirmMsg ||
            "Sự kiện và tất cả các buổi của nó sẽ bị xóa vĩnh viễn và không thể hoàn tác.",
      itemTitle: confirmTarget.event?.title,
      cancelLabel: cal.workspaceDeleteCancel || "Hủy",
      confirmLabel: isCancelOcc
        ? cal.workspaceCancelOccurrence || "Hủy buổi"
        : cal.workspaceDeleteConfirm || "Xóa",
      busyLabel:
        cal.workspaceDeleting ||
        (isCancelOcc ? "Đang xử lý..." : "Đang xóa..."),
    }
  }, [confirmTarget, handleCloseConfirm, handleConfirmDeleteOrCancel, isDeleting, cal])

  const openSessionModal = useCallback((item) => {
    if (!item || item.eventType !== EVENT_TYPE_KEYS.TEACHING_SCHEDULE) return
    setActiveSessionItem(item)
  }, [])

  const closeSessionModal = useCallback(() => {
    setActiveSessionItem(null)
  }, [])

  const panelActions = useMemo(
    () => ({
      onEdit: handleEdit,
      onContinueDraft: handleEdit,
      onViewRegistrations: handleViewRegistrations,
      onViewFull: handleViewFull,
      onShare: handleShare,
      onCancelRegistration: handleCancelRegistration,
      onDeleteOrCancel: handleDeleteOrCancel,
      onManageSession: openSessionModal,
    }),
    [
      handleEdit,
      handleViewRegistrations,
      handleViewFull,
      handleShare,
      handleCancelRegistration,
      handleDeleteOrCancel,
      openSessionModal,
    ],
  )

  return {
    cal,
    bookmarkController,
    panelActions,
    detailTarget,
    closeDetailTarget: useCallback(() => setDetailTarget(null), []),
    editFetch,
    handleFetchReady,
    handleFetchError,
    registrationsTarget,
    closeRegistrationsTarget: useCallback(() => setRegistrationsTarget(null), []),
    shareTarget,
    closeShareTarget: useCallback(() => setShareTarget(null), []),
    cancelRegTarget,
    closeCancelRegTarget: useCallback(() => setCancelRegTarget(null), []),
    handleCancelledRegistration,
    confirmDialogProps,
    activeSessionItem,
    openSessionModal,
    closeSessionModal,
  }
}

export default useCalendarPanelActions
