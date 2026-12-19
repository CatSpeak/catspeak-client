import React, { memo, useCallback, useState } from "react"
import { useNavigate } from "react-router-dom"
import dayjs from "dayjs"
import {
  Calendar as CalendarIcon,
  ChevronDown,
  Clock,
  Eye,
  MapPin,
  Pencil,
  Trash2,
  Users,
} from "lucide-react"

import Modal from "@/shared/components/ui/Modal"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { formatLocation } from "../../utils/eventFormatters"
import CommunityBadge from "../CommunityBadge"
import LocationLink from "../LocationLink"
import SharePopover from "../EventDetailModal/SharePopover"
import { useAuth } from "@/features/auth/hooks/useAuth"
import {
  getIsCreator,
  getWorkspaceOccurrenceId,
} from "../../utils/eventPermissions"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"

const ACTION_BASE =
  "inline-flex min-h-[44px] flex-1 basis-36 items-center justify-center gap-1.5 rounded-xl bg-primaryBg px-3 text-xs font-medium text-gray-700 transition-colors hover:text-blue-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:bg-[#272727] dark:text-neutral-200 dark:hover:text-blue-400 dark:focus-visible:ring-[#FF6B6B] motion-reduce:transition-none"

const WorkspaceEventCard = memo(function WorkspaceEventCard({
  event,
  cal = {},
  onOpenDetail,
  onEditClick,
  onDeleteClick,
  onDeleteDraft,
  onViewRegistrations,
}) {
  const navigate = useNavigate()
  const { formatDateTime } = useTimezone()
  const { user } = useAuth()
  const [failedThumbnailUrl, setFailedThumbnailUrl] = useState(null)
  const [expanded, setExpanded] = useState(false)
  const [confirmDeleteDraft, setConfirmDeleteDraft] = useState(false)

  const isDraft = event.isDraft === true
  const safeThumbnailUrl = getSafeMediaUrl(event.thumbnailUrl)
  const thumbnailError =
    Boolean(safeThumbnailUrl) && failedThumbnailUrl === safeThumbnailUrl

  const isPast = event.endTime
    ? dayjs(event.endTime).isBefore(dayjs())
    : event.startTime
      ? dayjs(event.startTime).isBefore(dayjs())
      : false

  const isRecurring = event.isRecurringGroup === true
  const subOccurrences = Array.isArray(event.subOccurrences)
    ? event.subOccurrences
    : []

  const occIdForReg = isRecurring
    ? event.subOccurrences?.[0]?.id ?? null
    : event.id ?? null

  const editEventId = event.eventId ?? event.recurringEventId ?? event.id

  const isCreator = getIsCreator(user, event)
  const shareOccurrenceId = isRecurring
    ? occIdForReg
    : getWorkspaceOccurrenceId(event)

  const locationEvent = isRecurring ? event.subOccurrences?.[0] : event
  const isOnline = Boolean(locationEvent?.isOnline ?? event.isOnline)
  const locationText = isOnline
    ? null
    : formatLocation(
        locationEvent?.location,
        locationEvent?.cityName,
        locationEvent?.countryName,
      ) || locationEvent?.location

  const registeredCount =
    event.registeredCount ?? event.currentParticipants ?? 0
  const maxParticipants = event.maxParticipants
  const ticketPrice = Number(event.ticketPrice) || 0

  const startDateStr = event.startTime ? formatDateTime(event.startTime) : null
  const endDateStr = event.endTime ? formatDateTime(event.endTime) : null
  const titleChar = (event.title || "E")[0].toUpperCase()

  const handleEdit = useCallback(
    (e) => {
      e.stopPropagation()
      onEditClick?.(editEventId, event.title)
    },
    [onEditClick, editEventId, event.title],
  )

  const handleDelete = useCallback(
    (e) => {
      e.stopPropagation()
      onDeleteClick?.(event)
    },
    [onDeleteClick, event],
  )

  const handleViewReg = useCallback(
    (e) => {
      e.stopPropagation()
      if (occIdForReg) onViewRegistrations?.(occIdForReg, event.title)
    },
    [onViewRegistrations, occIdForReg, event.title],
  )

  const handleResumeDraft = useCallback(() => {
    navigate("/workspace/events/create", {
      state: { editEvent: event, from: "/workspace/events" },
    })
  }, [navigate, event])

  const handleConfirmDeleteDraft = useCallback(() => {
    setConfirmDeleteDraft(false)
    onDeleteDraft?.(event)
  }, [onDeleteDraft, event])

  return (
    <article className="flex min-w-0 flex-col rounded-xl border border-border bg-white p-3 shadow-sm transition-shadow hover:border-gray-300 hover:shadow-md motion-reduce:transition-none dark:border-[#3F3F3F] dark:bg-[#1A1A1A] dark:hover:border-neutral-600 sm:rounded-2xl sm:p-4">
      <div className="flex min-w-0 items-start gap-3">
        <div
          className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gray-100 dark:bg-[#272727] sm:h-20 sm:w-20"
          style={{
            backgroundColor:
              safeThumbnailUrl && !thumbnailError
                ? "transparent"
                : event.color || "#990011",
          }}
        >
          {safeThumbnailUrl && !thumbnailError ? (
            <img
              src={safeThumbnailUrl}
              alt={event.title || ""}
              onError={() => setFailedThumbnailUrl(safeThumbnailUrl)}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="text-xl font-bold text-white">{titleChar}</span>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <button
            type="button"
            onClick={() => onOpenDetail?.(event)}
            className="line-clamp-2 text-left text-base font-semibold text-black hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:text-white dark:focus-visible:ring-[#FF6B6B]"
          >
            {event.title || cal.noTitle || "Chưa có tiêu đề"}
          </button>

          <div className="mt-1 flex flex-wrap items-center gap-2">
            {isDraft && (
              <span className="inline-flex shrink-0 items-center rounded-full border border-amber-200 bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
                {cal.workspaceDraftBadge || "Bản nháp"}
              </span>
            )}
            <span
              className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                isOnline
                  ? "bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-400"
                  : "bg-gray-100 text-gray-500 dark:bg-[#272727] dark:text-neutral-400"
              }`}
            >
              {isOnline ? cal.online || "Trực tuyến" : cal.offline || "Ngoại tuyến"}
            </span>
            {!isDraft && isPast && (
              <span className="inline-flex shrink-0 items-center rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold uppercase text-gray-400 dark:bg-[#272727] dark:text-neutral-400">
                {cal.workspacePast || "Đã qua"}
              </span>
            )}
            {isRecurring && (
              <span className="inline-flex shrink-0 items-center rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase text-blue-500 dark:bg-blue-950/40 dark:text-blue-400">
                {cal.recurring || "Lặp lại"}
              </span>
            )}
            <CommunityBadge languageCommunity={event.languageCommunity} />
          </div>

          {(startDateStr || endDateStr) && (
            <div className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-gray-500 dark:text-neutral-400 sm:text-sm">
              <Clock size={13} className="shrink-0" aria-hidden="true" />
              <span className="truncate">
                {startDateStr || "--:--"}
                {endDateStr ? ` – ${endDateStr}` : ""}
              </span>
            </div>
          )}

          <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-gray-500 dark:text-neutral-400 sm:text-sm">
            <MapPin size={13} className="shrink-0" aria-hidden="true" />
            {isOnline ? (
              <span className="truncate">{cal.online || "Trực tuyến"}</span>
            ) : locationText ? (
              <LocationLink
                ev={locationEvent || event}
                className="truncate text-left text-[#990011] hover:underline dark:text-red-400"
              >
                {locationText}
              </LocationLink>
            ) : (
              <span className="truncate italic text-gray-400 dark:text-neutral-500">
                {cal.location || "Địa điểm"}
              </span>
            )}
          </div>

          <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-gray-500 dark:text-neutral-400 sm:text-sm">
            <span className="shrink-0 font-semibold" aria-hidden="true">
              ₫
            </span>
            <span className="truncate">
              {ticketPrice > 0
                ? `${ticketPrice.toLocaleString("vi-VN")}đ`
                : cal.free || "Miễn phí"}
            </span>
          </div>
        </div>
      </div>

      {/* Recurring occurrences */}
      {isRecurring && subOccurrences.length > 0 && (
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-[#990011] transition-colors hover:bg-red-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:text-[#FF7A8A] dark:hover:bg-red-950/30 dark:focus-visible:ring-[#FF6B6B] sm:min-h-0 sm:py-1"
          >
            <CalendarIcon size={13} aria-hidden="true" />
            {expanded
              ? cal.workspaceCollapseOccurrences || "Thu gọn"
              : (cal.workspaceViewOccurrences || "Xem {{count}} buổi").replace(
                  "{{count}}",
                  String(subOccurrences.length),
                )}
            <ChevronDown
              size={13}
              aria-hidden="true"
              className={`transition-transform motion-reduce:transition-none ${
                expanded ? "rotate-180" : ""
              }`}
            />
          </button>

          {expanded && (
            <ul className="mt-1.5 flex flex-col gap-1.5 rounded-xl bg-gray-50 p-2 dark:bg-[#242424]">
              {subOccurrences.map((sub) => (
                <li
                  key={sub.id ?? sub.startTime}
                  className="flex min-w-0 items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs text-gray-600 dark:text-neutral-300"
                >
                  <span className="min-w-0 truncate">
                    {sub.startTime ? formatDateTime(sub.startTime) : ""}
                    {!isOnline && !sub.isOnline && sub.location ? ` · ${sub.location}` : ""}
                  </span>
                  {sub.id != null && onViewRegistrations ? (
                    <button
                      type="button"
                      onClick={() =>
                        onViewRegistrations(sub.id, sub.title || event.title)
                      }
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-full px-2 text-[11px] font-semibold text-blue-600 hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:text-blue-400 dark:hover:bg-blue-950/30 dark:focus-visible:ring-[#FF6B6B] sm:min-h-0 sm:py-1"
                    >
                      <Users size={12} aria-hidden="true" />
                      {cal.workspaceViewRegistrations || "Xem đăng ký"}
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3 dark:border-[#3F3F3F]">
        {isDraft ? (
          <>
            <button
              type="button"
              onClick={handleResumeDraft}
              className={`${ACTION_BASE} basis-44 font-semibold`}
            >
              <Pencil size={14} className="shrink-0" aria-hidden="true" />
              <span className="truncate">
                {cal.workspaceResumeDraft || "Tiếp tục chỉnh sửa"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteDraft(true)}
              className="inline-flex min-h-[44px] flex-1 basis-36 items-center justify-center gap-1.5 rounded-xl border border-red-200 px-3 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/30 dark:focus-visible:ring-[#FF6B6B] motion-reduce:transition-none"
            >
              <Trash2 size={14} className="shrink-0" aria-hidden="true" />
              <span className="truncate">
                {cal.workspaceDeleteDraft || "Xóa bản nháp"}
              </span>
            </button>
          </>
        ) : (
          <>
            {onOpenDetail && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onOpenDetail(event)
                }}
                className={ACTION_BASE}
                title={cal.workspaceViewDetails || "Xem chi tiết"}
              >
                <Eye size={14} className="shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {cal.workspaceViewDetails || "Xem chi tiết"}
                </span>
              </button>
            )}

            {!isRecurring && occIdForReg && (
              <button
                type="button"
                onClick={handleViewReg}
                className={ACTION_BASE}
                title={cal.workspaceViewRegistrations || "Xem đăng ký"}
              >
                <Users size={14} className="shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {maxParticipants
                    ? `${registeredCount}/${maxParticipants}`
                    : `${registeredCount}`}{" "}
                  {cal.workspaceRegistrants || "người đăng ký"}
                </span>
              </button>
            )}

            <div className="relative flex min-h-[44px] flex-1 basis-32 [&_button]:min-h-[44px]">
              <SharePopover
                eventId={editEventId}
                occurrenceId={shareOccurrenceId}
                visibilityScope={event.visibilityScope}
                isCreator={isCreator}
                languageCommunity={event.languageCommunity}
                variant="action"
                label={cal.share || "Chia sẻ"}
              />
            </div>

            <button
              type="button"
              onClick={handleEdit}
              disabled={isPast}
              className={`${ACTION_BASE} ${
                isPast
                  ? "cursor-not-allowed bg-gray-50 text-gray-400 dark:bg-[#202020] dark:text-neutral-500"
                  : ""
              }`}
              title={
                isPast
                  ? "Không thể chỉnh sửa sự kiện đã qua"
                  : cal.workspaceEditEvent || "Chỉnh sửa sự kiện"
              }
            >
              <Pencil size={14} className="shrink-0" aria-hidden="true" />
              <span className="truncate">{cal.edit || "Sửa"}</span>
            </button>

            <button
              type="button"
              onClick={handleDelete}
              className="inline-flex min-h-[44px] flex-1 basis-32 items-center justify-center gap-1.5 rounded-xl bg-primaryBg px-3 text-xs font-medium text-gray-700 transition-colors hover:bg-red-50 hover:text-red-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:bg-[#272727] dark:text-neutral-200 dark:hover:bg-red-950/40 dark:hover:text-red-400 dark:focus-visible:ring-[#FF6B6B] motion-reduce:transition-none"
              title={cal.workspaceDeleteEvent || "Xóa sự kiện"}
            >
              <Trash2 size={14} className="shrink-0" aria-hidden="true" />
              <span className="truncate">
                {cal.workspaceDeleteEvent || "Xóa"}
              </span>
            </button>
          </>
        )}
      </div>

      <Modal
        open={confirmDeleteDraft}
        onClose={() => setConfirmDeleteDraft(false)}
        title={cal.workspaceDeleteDraftTitle || "Xóa bản nháp này?"}
        className="w-[90vw] max-w-sm"
        bodyClassName="px-6 py-2 text-sm text-gray-500 dark:text-neutral-400"
        footer={
          <div className="flex justify-end gap-3 pt-4 pb-2">
            <button
              type="button"
              onClick={() => setConfirmDeleteDraft(false)}
              className="min-h-[44px] rounded-lg px-4 text-sm font-semibold text-gray-500 transition-colors hover:bg-gray-100 dark:text-neutral-300 dark:hover:bg-[#272727]"
            >
              {cal.workspaceDeleteCancel || "Hủy"}
            </button>
            <button
              type="button"
              onClick={handleConfirmDeleteDraft}
              className="min-h-[44px] rounded-lg bg-red-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-red-700"
            >
              {cal.workspaceDeleteDraft || "Xóa bản nháp"}
            </button>
          </div>
        }
      >
        {cal.workspaceDeleteDraftMsg ||
          "Bản nháp sẽ bị xóa vĩnh viễn và không thể khôi phục."}
        {event.title ? (
          <strong className="text-gray-700 dark:text-white">
            {" "}
            &ldquo;{event.title}&rdquo;
          </strong>
        ) : null}
      </Modal>
    </article>
  )
})

export default WorkspaceEventCard
