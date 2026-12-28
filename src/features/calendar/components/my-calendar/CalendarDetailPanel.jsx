import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft, Bookmark, Calendar, Clock, ExternalLink,
  Lock, MapPin, Pencil, Share2, Ticket, Users, Video, X,
} from "lucide-react";
import { isPastSession } from "@/features/courses/components/calendar/sessionModalUtils";
import { getSafeMediaUrl } from "@/shared/utils/imageUtils";
import { hasControlCharacter } from "@/shared/utils/safeUrl";
import { EVENT_TYPE_KEYS } from "../../data/calendarConstants";
import EventVenueMiniMap from "./EventVenueMiniMap";
import {
  formatDetailCapacity, formatDetailDate, formatDetailPrice,
  formatDetailTimeRange, getDetailActions, getDetailAddressHref,
  getDetailTheme, getSafeClassMeetPath, getSafeDetailMeetingUrl,
  getValidVenueCoordinates, isRecurringSingleOccurrence,
} from "../../utils/calendarDetailUtils";

const getSafeClassDetailPath = (event) => {
  if (!event || event.classId == null) return null;
  const raw = String(event.classId).trim();
  if (!raw || hasControlCharacter(raw) || raw.includes("/") || raw.includes("\\")) {
    return null;
  }
  if (event.eventType === EVENT_TYPE_KEYS.TEACHING_SCHEDULE) {
    return `/workspace/courses/class/${encodeURIComponent(raw)}`;
  }
  if (event.eventType === EVENT_TYPE_KEYS.STUDENT_SCHEDULE) {
    return `/workspace/learning/class/${encodeURIComponent(raw)}`;
  }
  return null;
};

const ACTION_BTN_BASE =
  "inline-flex w-full min-h-[44px] lg:min-h-[38px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary)] focus-visible:ring-offset-1";

const SECONDARY_ACTION_CLS = `${ACTION_BTN_BASE} border border-gray-200 bg-white text-gray-800 hover:bg-gray-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800`;

const DESTRUCTIVE_ACTION_CLS = `${ACTION_BTN_BASE} border border-red-300 bg-transparent text-[var(--cath-red-accessible)] hover:bg-red-50 dark:border-red-800/70 dark:text-red-400 dark:hover:bg-red-950/40`;

const HERO_RIGHT_BTN_CLS =
  "inline-flex min-w-[44px] min-h-[44px] lg:min-w-[36px] lg:min-h-[36px] items-center justify-center rounded-full bg-white/90 text-gray-800 shadow-sm backdrop-blur-sm transition hover:bg-white dark:bg-zinc-900/90 dark:text-zinc-100 dark:hover:bg-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary)]";

const buildStatusBadges = (event, actionFlags, isSaved, t) => {
  const badges = [];
  if (event.isCancelled || event.status === "CANCELLED") {
    badges.push({ key: "cancelled", label: t.workspaceDetailCancelledBadge || "Đã hủy", className: "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300" });
  }
  if (actionFlags.isDraft) {
    badges.push({ key: "draft", label: t.workspaceDetailDraftBadge || "Bản nháp", className: "bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200" });
  }
  if (actionFlags.isWaitlisted) {
    badges.push({
      key: "waitlisted",
      label:
        event.waitlistPosition != null
          ? (t.workspaceDetailWaitlistBadge || "Chờ #{{position}}").replace(
              "{{position}}",
              String(event.waitlistPosition),
            )
          : t.workspaceDetailWaitlistNoPos || "Danh sách chờ",
      className: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
    });
  }
  if (isSaved || actionFlags.isSavedOnly) {
    badges.push({ key: "saved", label: t.workspaceDetailSavedBadge || "Đã lưu", className: "bg-rose-100 text-[var(--cath-red-accessible)] dark:bg-rose-950/60 dark:text-rose-300" });
  }
  return badges;
};

/**
 * Inline right-side / sheet detail panel for calendar events and class sessions.
 */
const CalendarDetailPanel = ({
  event,
  isDark = false,
  locale = "vi",
  timeZone,
  showBack = false,
  onBack,
  onClose,
  onExpandMap,
  expandButtonRef,
  bookmarkController,
  actions = {},
  t = {},
}) => {
  const [failedThumbnailUrl, setFailedThumbnailUrl] = useState(null);

  if (!event) return null;

  const theme = getDetailTheme(event.eventType);
  const actionFlags = getDetailActions(event);
  const safeThumbnailUrl = getSafeMediaUrl(event.thumbnailUrl);
  const showThumbnail =
    Boolean(safeThumbnailUrl) && failedThumbnailUrl !== safeThumbnailUrl;

  const safeMeetingUrl = getSafeDetailMeetingUrl(event);
  const classMeetPath = getSafeClassMeetPath(event, locale);
  const classDetailPath = getSafeClassDetailPath(event);
  const isTeachingSchedule = event.eventType === EVENT_TYPE_KEYS.TEACHING_SCHEDULE;
  const venueCoords = getValidVenueCoordinates(event);
  const addressHref = getDetailAddressHref(event);
  const timeRange = formatDetailTimeRange(event, locale);
  const dateLabel = formatDetailDate(event, locale);
  const capacity = formatDetailCapacity(event, t);
  const priceLabel = formatDetailPrice(event, t);

  const eventId = event.eventId ?? event.id;
  const isSaved = bookmarkController?.getIsSaved
    ? bookmarkController.getIsSaved(event)
    : Boolean(event.isSaved);
  const isBookmarkPending =
    bookmarkController?.isBookmarkPending && eventId
      ? bookmarkController.isBookmarkPending(eventId)
      : false;

  const statusBadges = buildStatusBadges(event, actionFlags, isSaved, t);
  const FallbackIcon = event.isOnline ? Video : event.location ? MapPin : Calendar;

  const showPrimaryRoom = Boolean(actionFlags.canEnterRoom && classMeetPath);
  const showViewClass = Boolean(actionFlags.isClassSession && classDetailPath);
  const showManageSession = Boolean(isTeachingSchedule && actions.onManageSession);
  const isSessionPastOrStarted = isTeachingSchedule
    ? isPastSession(event, timeZone)
    : false;
  const isSessionCancelled = Boolean(
    event.isCancelled || String(event.status || "").toUpperCase() === "CANCELLED",
  );
  const isManageSessionLocked = isSessionPastOrStarted || isSessionCancelled;
  const manageSessionLockReason = isSessionCancelled
    ? t.viewOnlyCancelled ||
      (locale === "en"
        ? "This session was cancelled and is view-only."
        : "Buổi học đã hủy nên chỉ có thể xem.")
    : isSessionPastOrStarted
      ? t.viewOnlyPast ||
        (locale === "en"
          ? "This session has already started or ended and cannot be edited."
          : "Buổi học đã bắt đầu hoặc đã qua nên không thể chỉnh sửa.")
      : "";
  const showJoinOnline = Boolean(actionFlags.canJoinOnline && safeMeetingUrl);
  const isCancelOccurrence = isRecurringSingleOccurrence(event) && !actionFlags.isDraft;
  const deleteOrCancelLabel = isCancelOccurrence
    ? t.workspaceCancelOccurrence || "Hủy buổi"
    : actionFlags.isDraft
      ? t.workspaceDeleteDraft || t.workspaceDeleteConfirm || "Xóa bản nháp"
      : t.workspaceDeleteEvent || t.workspaceDeleteConfirm || "Xóa sự kiện";
  const buttonActions = [
    actionFlags.canContinueDraft && actions.onContinueDraft && { key: "continue-draft", label: t.workspaceDetailContinueDraft || "Tiếp tục chỉnh sửa", onClick: actions.onContinueDraft, className: SECONDARY_ACTION_CLS },
    actionFlags.canEdit && actions.onEdit && { key: "edit", label: t.edit || "Chỉnh sửa", onClick: actions.onEdit, className: SECONDARY_ACTION_CLS },
    actionFlags.canViewRegistrations && actions.onViewRegistrations && { key: "registrations", label: t.workspaceViewRegistrations || "Xem danh sách đăng ký", onClick: actions.onViewRegistrations, className: SECONDARY_ACTION_CLS },
    actionFlags.canViewFull && actions.onViewFull && { key: "view-full", label: t.workspaceViewFull || "Xem đầy đủ", onClick: actions.onViewFull, className: SECONDARY_ACTION_CLS },
    actionFlags.canCancelRegistration && actions.onCancelRegistration && { key: "cancel-registration", label: t.cancelRegistration || "Hủy đăng ký", onClick: actions.onCancelRegistration, className: DESTRUCTIVE_ACTION_CLS },
    actionFlags.canCancelOccurrenceOrDelete && actions.onDeleteOrCancel && { key: "delete-or-cancel", label: deleteOrCancelLabel, onClick: actions.onDeleteOrCancel, className: DESTRUCTIVE_ACTION_CLS },
  ].filter(Boolean);

  const hasAnyAction =
    showPrimaryRoom ||
    showViewClass ||
    showManageSession ||
    showJoinOnline ||
    buttonActions.length > 0;

  return (
    <div
      className={`rounded-2xl overflow-hidden border shadow-sm ${theme.panelBg} ${theme.panelBorder} ${theme.isDashed ? "border-dashed" : "border-solid"}`}
    >
      {/* Hero Thumbnail */}
      <div className="relative h-44 w-full overflow-hidden">
        {showThumbnail ? (
          <img
            src={safeThumbnailUrl}
            alt=""
            className="h-full w-full object-cover"
            onError={() => setFailedThumbnailUrl(safeThumbnailUrl)}
          />
        ) : (
          <div className={`flex h-full w-full items-center justify-center ${theme.fallbackBg}`}>
            <FallbackIcon className="h-12 w-12 opacity-40" aria-hidden="true" />
          </div>
        )}

        <button
          type="button"
          onClick={showBack ? onBack : onClose}
          aria-label={
            showBack
              ? t.workspaceDetailBack || "Quay lại"
              : t.workspaceDetailClose || "Đóng chi tiết"
          }
          className="absolute left-3 top-3 z-10 inline-flex min-w-[44px] min-h-[44px] lg:min-w-[36px] lg:min-h-[36px] items-center justify-center rounded-full bg-[var(--cath-primary)] text-white shadow-sm transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--cath-primary)]"
        >
          {showBack ? (
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          ) : (
            <X className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        <div className="absolute right-3 top-3 z-10 flex items-center gap-2">
          {actionFlags.canToggleBookmark && bookmarkController && (
            <button
              type="button"
              onClick={() => bookmarkController.toggleBookmark(event, isSaved)}
              disabled={isBookmarkPending}
              aria-pressed={isSaved}
              aria-label={
                isSaved
                  ? t.workspaceBookmarkRemove || "Bỏ lưu sự kiện"
                  : t.workspaceBookmarkAdd || "Lưu sự kiện"
              }
              className={`${HERO_RIGHT_BTN_CLS} disabled:cursor-wait disabled:opacity-60`}
            >
              <Bookmark
                className={`h-4 w-4 ${isSaved ? "fill-[var(--cath-primary)] text-[var(--cath-primary)] dark:fill-red-400 dark:text-red-400" : ""}`}
                aria-hidden="true"
              />
            </button>
          )}

          {actionFlags.canShare && actions.onShare && (
            <button
              type="button"
              onClick={() => actions.onShare(event)}
              aria-label={t.share || "Chia sẻ"}
              className={HERO_RIGHT_BTN_CLS}
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          {showBack && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t.workspaceDetailClose || "Đóng chi tiết"}
              className={HERO_RIGHT_BTN_CLS}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-4 space-y-3">
        {statusBadges.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {statusBadges.map((badge) => (
              <span
                key={badge.key}
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}
              >
                {badge.label}
              </span>
            ))}
          </div>
        )}

        <h3 className={`text-lg font-semibold leading-snug break-words ${theme.titleText}`}>
          {event.title || t.noTitle || "Không có tiêu đề"}
        </h3>

        {!actionFlags.isClassSession && event.creatorName && (
          <p className="text-sm text-gray-600 dark:text-zinc-400">
            {t.workspaceOrganizerLabel || "Người tổ chức"}:{" "}
            <span className="font-medium text-[var(--cath-red-accessible)] dark:text-red-400">
              {event.creatorName}
            </span>
            {event.creatorIsTeacher === true && (
              <span> • {t.workspaceTeacherBadge || "Giáo viên"}</span>
            )}
          </p>
        )}

        {actionFlags.isClassSession && event.subtitle && (
          <p className="text-sm text-gray-600 dark:text-zinc-400">{event.subtitle}</p>
        )}

        {/* Metadata rows */}
        <div className="space-y-2 text-sm text-gray-700 dark:text-zinc-300">
          {(timeRange || dateLabel) && (
            <div className="flex items-start gap-2">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-gray-500 dark:text-zinc-400" aria-hidden="true" />
              <div>
                {timeRange && (
                  <p className="font-medium text-gray-900 dark:text-zinc-100">{timeRange}</p>
                )}
                {dateLabel && (
                  <p className="text-xs text-gray-500 dark:text-zinc-400">{dateLabel}</p>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            {event.isOnline ? (
              <Video className="h-4 w-4 shrink-0 text-gray-500 dark:text-zinc-400" aria-hidden="true" />
            ) : (
              <MapPin className="h-4 w-4 shrink-0 text-gray-500 dark:text-zinc-400" aria-hidden="true" />
            )}
            <span>
              {event.isOnline ? t.online || "Trực tuyến" : t.offline || "Trực tiếp"}
            </span>
          </div>

          {event.isOnline && (
            <div className="pl-6">
              {safeMeetingUrl ? (
                <a
                  href={safeMeetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 break-all rounded text-sm text-blue-600 underline hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary)]"
                >
                  {safeMeetingUrl}
                </a>
              ) : (
                <p className="text-xs text-gray-500 dark:text-zinc-400">
                  {t.workspaceDetailNoMeetingUrl || "Chưa có liên kết cuộc họp"}
                </p>
              )}
            </div>
          )}

          {!event.isOnline && event.location && (
            <div className="pl-6">
              {addressHref ? (
                <a
                  href={addressHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 break-words rounded text-sm text-[var(--cath-red-accessible)] underline hover:opacity-80 dark:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary)]"
                >
                  <span>{event.location}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
              ) : (
                <p className="break-words text-sm text-gray-700 dark:text-zinc-300">
                  {event.location}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Offline Leaflet Mini-Map */}
        {venueCoords && (
          <EventVenueMiniMap
            event={event}
            isDark={isDark}
            onExpand={onExpandMap}
            expandButtonRef={expandButtonRef}
            t={t}
          />
        )}

        {/* Event info rows */}
        {actionFlags.isEvent && (
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="inline-flex items-center gap-2 text-gray-600 dark:text-zinc-400">
                <Ticket className="h-4 w-4 shrink-0" aria-hidden="true" />
                {t.workspaceDetailPriceLabel || "Phí tham dự"}
              </span>
              <span className="font-semibold text-gray-900 dark:text-zinc-100">
                {priceLabel}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="inline-flex items-center gap-2 text-gray-600 dark:text-zinc-400">
                <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                {t.workspaceDetailRegisteredCount || "Số người đăng ký"}
              </span>
              <span className="text-right">
                <span className="font-semibold text-gray-900 dark:text-zinc-100">
                  {capacity?.primary}
                </span>
                {capacity?.secondary ? (
                  <span className="ml-1 text-gray-500 dark:text-zinc-400">
                    {capacity.secondary}
                  </span>
                ) : null}
              </span>
            </div>
          </div>
        )}

        {/* Description */}
        {event.description && (
          <div className="max-h-40 overflow-y-auto whitespace-pre-line break-words text-sm text-gray-700 dark:text-zinc-300">
            {event.description}
          </div>
        )}

        {/* Contextual actions */}
        {hasAnyAction && (
          <div className="space-y-2 border-t border-black/10 pt-3 dark:border-white/10">
            {showPrimaryRoom && (
              <Link
                to={classMeetPath}
                className={`${ACTION_BTN_BASE} bg-[var(--cath-primary)] text-white hover:opacity-95`}
              >
                {t.enterRoom || "Vào phòng"}
              </Link>
            )}

            {showViewClass && (
              <Link
                to={classDetailPath}
                className={SECONDARY_ACTION_CLS}
              >
                {t.viewClass || (locale === "en" ? "View class" : "Xem lớp học")}
              </Link>
            )}

            {showManageSession && (
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => actions.onManageSession(event)}
                  disabled={isManageSessionLocked}
                  aria-disabled={isManageSessionLocked || undefined}
                  title={manageSessionLockReason || undefined}
                  className={`${SECONDARY_ACTION_CLS} disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  {isManageSessionLocked ? (
                    <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Pencil className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {t.manageSession ||
                      (locale === "en" ? "Manage session" : "Quản lý buổi học")}
                  </span>
                </button>
                {isManageSessionLocked && manageSessionLockReason ? (
                  <p className="text-xs text-gray-500 dark:text-zinc-400">
                    {manageSessionLockReason}
                  </p>
                ) : null}
              </div>
            )}

            {showJoinOnline && (
              <a
                href={safeMeetingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`${ACTION_BTN_BASE} bg-[var(--cath-primary)] text-white hover:opacity-95`}
              >
                {t.workspaceJoinOnline || "Tham gia trực tuyến"}
              </a>
            )}

            {buttonActions.map((act) => (
              <button
                key={act.key}
                type="button"
                onClick={() => act.onClick(event)}
                className={act.className}
              >
                {act.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default CalendarDetailPanel;
