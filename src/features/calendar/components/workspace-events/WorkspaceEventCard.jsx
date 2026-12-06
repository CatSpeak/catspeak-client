import React, { memo, useCallback, useState } from "react";
import { Clock, MapPin, Pencil, Trash2, Users, Calendar as CalendarIcon, Eye } from "lucide-react";
import dayjs from "dayjs";
import { useTimezone } from "@/shared/hooks/useTimezone";
import { formatLocation } from "../../utils/eventFormatters";
import CommunityBadge from "../CommunityBadge";
import LocationLink from "../LocationLink";
import SharePopover from "../EventDetailModal/SharePopover";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { getIsCreator, getWorkspaceOccurrenceId } from "../../utils/eventPermissions";
import { getSafeMediaUrl } from "@/shared/utils/imageUtils";

const WorkspaceEventCard = memo(function WorkspaceEventCard({
  event,
  cal,
  onOpenDetail,
  onEditClick,
  onDeleteClick,
  onViewRegistrations,
}) {
  const [failedThumbnailUrl, setFailedThumbnailUrl] = useState(null);
  const safeThumbnailUrl = getSafeMediaUrl(event.thumbnailUrl);
  const thumbnailError =
    Boolean(safeThumbnailUrl) && failedThumbnailUrl === safeThumbnailUrl;
  const isPast = event.endTime
    ? dayjs(event.endTime).isBefore(dayjs())
    : event.startTime
      ? dayjs(event.startTime).isBefore(dayjs())
      : false;
  const isRecurring = event.isRecurringGroup === true;

  // Which occurrence ID to use for registrations modal
  const occIdForReg = isRecurring
    ? event.subOccurrences?.[0]?.id ?? null
    : event.id ?? null;

  const editEventId = event.eventId ?? event.recurringEventId ?? event.id;

  const { formatDateTime } = useTimezone();
  const { user } = useAuth();
  const isCreator = getIsCreator(user, event);
  const shareOccurrenceId = isRecurring
    ? occIdForReg
    : getWorkspaceOccurrenceId(event);
  const locationEvent = isRecurring
    ? event.subOccurrences?.[0]
    : event;
  const isOnline = Boolean(locationEvent?.isOnline ?? event.isOnline);
  const locationText = isOnline
    ? null
    : formatLocation(
        locationEvent?.location,
        locationEvent?.cityName,
        locationEvent?.countryName,
      ) ||
      locationEvent?.location ||
      null;
  const registeredCount =
    event.registeredCount ?? event.currentParticipants ?? 0;
  const maxParticipants = event.maxParticipants;
  const ticketPrice = Number(event.ticketPrice) || 0;

  // times
  const startDateStr = event.startTime
    ? formatDateTime(event.startTime)
    : null;
  const endDateStr = event.endTime
    ? formatDateTime(event.endTime)
    : null;

  const titleChar = (event.title || "E")[0].toUpperCase();

  const handleEdit = useCallback(
    (e) => {
      e.stopPropagation();
      onEditClick(editEventId, event.title);
    },
    [onEditClick, editEventId, event.title]
  );

  const handleDelete = useCallback(
    (e) => {
      e.stopPropagation();
      onDeleteClick(event);
    },
    [onDeleteClick, event]
  );

  const handleViewReg = useCallback(
    (e) => {
      e.stopPropagation();
      if (occIdForReg) onViewRegistrations(occIdForReg, event.title);
    },
    [onViewRegistrations, occIdForReg, event.title]
  );

  return (
    <div className="bg-white dark:bg-[#1A1A1A] rounded-xl sm:rounded-2xl p-3 sm:p-4 shadow-sm border border-border dark:border-[#3F3F3F] hover:shadow-md hover:border-gray-300 dark:hover:border-neutral-600 transition-all duration-200">
      {/* Card body — match CreateEventPage preview card layout */}
      <div className="flex items-start gap-3">
        {/* Circular thumbnail — matches preview card */}
        <div
          className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl shrink-0 overflow-hidden flex items-center justify-center bg-gray-100 dark:bg-[#272727]"
          style={{ backgroundColor: safeThumbnailUrl && !thumbnailError ? "transparent" : (event.color || "#990011") }}
        >
          {safeThumbnailUrl && !thumbnailError ? (
            <img
              src={safeThumbnailUrl}
              alt={event.title}
              onError={() => setFailedThumbnailUrl(safeThumbnailUrl)}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-white text-xl font-bold">{titleChar}</span>
          )}
        </div>

        {/* Info */}
        <div className="flex flex-col flex-1 min-w-0">
          {/* Title */}
          <button
            type="button"
            onClick={() => onOpenDetail?.(event)}
            className="text-base font-semibold text-black dark:text-white truncate text-left hover:underline"
          >
            {event.title || cal?.noTitle || "No title"}
          </button>

          {/* Badges */}
          <div className="flex items-center gap-2 flex-wrap mt-1">
            <span
              className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0 ${
                isOnline
                  ? "bg-green-100 dark:bg-green-950/40 text-green-700 dark:text-green-400"
                  : "bg-gray-100 dark:bg-[#272727] text-gray-500 dark:text-neutral-400"
              }`}
            >
              {isOnline
                ? cal?.online || "Online"
                : cal?.offline || "Offline"}
            </span>
            {isPast && (
              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-gray-100 dark:bg-[#272727] text-gray-400 dark:text-neutral-400 shrink-0">
                {cal?.workspacePast || "Past"}
              </span>
            )}
            {isRecurring && (
              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-500 dark:text-blue-400 shrink-0">
                {cal?.recurring || "Recurring"}
              </span>
            )}
            <CommunityBadge languageCommunity={event.languageCommunity} />
          </div>

          {/* Start → End time */}
          {(startDateStr || endDateStr) && (
            <div className="flex items-center gap-1.5 text-xs sm:text-sm text-gray-500 dark:text-neutral-400 mt-1">
              <Clock size={13} className="shrink-0" />
              <span className="truncate">
                {startDateStr || "--:--"}
                {endDateStr ? ` - ${endDateStr}` : ""}
              </span>
            </div>
          )}

          {/* Location */}
          <div className="flex items-center gap-1.5 text-xs sm:text-sm text-gray-500 dark:text-neutral-400 mt-0.5">
            <MapPin size={13} className="shrink-0" />
            {isOnline ? (
              <span className="truncate">{cal?.online || "Online"}</span>
            ) : locationText ? (
              <LocationLink
                ev={locationEvent || event}
                className="truncate text-left text-[#990011] dark:text-red-400 hover:underline"
              >
                {locationText}
              </LocationLink>
            ) : (
              <span className="truncate text-gray-400 dark:text-neutral-500 italic">
                {cal?.location || "Location"}
              </span>
            )}
          </div>

          {/* Price */}
          <div className="flex items-center gap-1.5 text-xs sm:text-sm text-gray-500 dark:text-neutral-400 mt-0.5">
            <span className="shrink-0 font-semibold">₫</span>
            <span className="truncate">
              {ticketPrice > 0
                ? `${ticketPrice.toLocaleString()}đ`
                : cal?.free || "Free"}
            </span>
          </div>

          {/* Occurrences count for recurring */}
          {isRecurring && (event.subOccurrences?.length ?? 0) > 0 && (
            <div className="flex items-center gap-1.5 text-xs text-gray-400 dark:text-neutral-500 mt-1">
              <CalendarIcon size={11} />
              <span>
                {event.subOccurrences.length}{" "}
                {cal?.workspaceOccurrences || "occurrences"}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Action buttons row */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 mt-4 pt-3 border-t border-border dark:border-[#3F3F3F]">
        {/* View details */}
        {onOpenDetail && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onOpenDetail(event);
            }}
            className="flex flex-1 py-2 sm:py-2.5 px-4 items-center justify-center gap-1.5 rounded-xl bg-primaryBg dark:bg-[#272727] hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-600 dark:hover:text-blue-400 text-gray-700 dark:text-neutral-200 transition-colors text-xs font-medium"
            title={cal?.workspaceViewDetails || "View details"}
          >
            <Eye size={14} className="shrink-0" />
            <span className="truncate">
              {cal?.workspaceViewDetails || "View details"}
            </span>
          </button>
        )}

        {/* View registrations */}
        {occIdForReg && (
          <button
            onClick={handleViewReg}
            className="flex flex-1 py-2 sm:py-2.5 px-4 items-center justify-center gap-1.5 rounded-xl bg-primaryBg dark:bg-[#272727] hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-600 dark:hover:text-blue-400 text-gray-700 dark:text-neutral-200 transition-colors text-xs font-medium"
            title={cal?.workspaceViewRegistrations || "View registrations"}
          >
            <Users size={14} className="shrink-0" />
            <span className="truncate">
              {maxParticipants
                ? `${registeredCount}/${maxParticipants}`
                : `${registeredCount}`}{" "}
              {cal?.workspaceRegistrants || "Đã đăng ký"}
            </span>
          </button>
        )}

        {/* Share */}
        <SharePopover
          eventId={editEventId}
          occurrenceId={shareOccurrenceId}
          visibilityScope={event.visibilityScope}
          isCreator={isCreator}
          languageCommunity={event.languageCommunity}
          variant="action"
          label={cal?.share || "Chia sẻ"}
        />

        {/* Edit */}
        <button
          onClick={handleEdit}
          disabled={isPast}
          className={`flex flex-1 py-2 sm:py-2.5 px-4 items-center justify-center gap-1.5 rounded-xl text-xs font-medium transition-colors ${
            isPast
              ? "bg-gray-50 dark:bg-[#202020] text-gray-400 dark:text-neutral-500 cursor-not-allowed"
              : "bg-primaryBg dark:bg-[#272727] hover:bg-amber-50 dark:hover:bg-amber-950/40 hover:text-amber-600 dark:hover:text-amber-400 text-gray-700 dark:text-neutral-200"
          }`}
          title={isPast ? "Không thể chỉnh sửa sự kiện đã qua" : (cal?.workspaceEditEvent || "Edit event")}
        >
          <Pencil size={14} className="shrink-0" />
          <span className="truncate">{cal?.edit || "Edit"}</span>
        </button>

        {/* Delete */}
        <button
          onClick={handleDelete}
          className="flex flex-1 py-2 sm:py-2.5 px-4 items-center justify-center gap-1.5 rounded-xl bg-primaryBg dark:bg-[#272727] hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400 text-gray-700 dark:text-neutral-200 transition-colors text-xs font-medium"
          title={cal?.workspaceDeleteEvent || "Delete event"}
        >
          <Trash2 size={14} className="shrink-0" />
          <span className="truncate">{cal?.workspaceDeleteEvent || "Delete"}</span>
        </button>
      </div>
    </div>
  );
});

export default WorkspaceEventCard;
