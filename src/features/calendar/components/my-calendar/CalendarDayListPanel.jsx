import React from "react";
import { Bookmark, ChevronRight, Clock, MapPin, Video, X } from "lucide-react";
import {
  buildDayListDateLabel,
  formatDetailTimeRange,
  getDetailTheme,
  getSafeDetailMeetingUrl,
} from "../../utils/calendarDetailUtils";

const CLASS_SESSION_TYPES = new Set(["teaching-schedule", "student-schedule"]);

/**
 * Side panel listing all calendar events/sessions for a selected day in Month view.
 */
const CalendarDayListPanel = ({
  dateStr,
  events = [],
  locale = "vi",
  onClose,
  onSelectEvent,
  t = {},
}) => {
  const dateLabel = buildDayListDateLabel(dateStr, locale, t);
  const closeLabel = t.workspaceDayListClose || "Đóng danh sách ngày";
  const organizerLabel = t.workspaceOrganizerLabel || "Người tổ chức";
  const teacherBadgeLabel = t.workspaceTeacherBadge || "Giảng viên";

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-200 dark:bg-[#1A1A1A] dark:ring-zinc-800">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-gray-100 dark:border-zinc-800">
        <h3 className="text-base font-semibold text-gray-900 dark:text-zinc-100 break-words">
          {dateLabel}
        </h3>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="inline-flex min-h-[44px] min-w-[44px] lg:min-h-[36px] lg:min-w-[36px] shrink-0 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {events.length === 0 ? (
        <div className="py-8 text-center text-sm text-gray-500 dark:text-zinc-400">
          {t.workspaceDayListEmpty || t.noEvents || "Không có sự kiện nào trong ngày"}
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          {events.map((ev, index) => {
            const theme = getDetailTheme(ev.eventType);
            const timeRange = formatDetailTimeRange(ev, locale);
            const safeMeetingUrl = getSafeDetailMeetingUrl(ev);
            const isClassSession = CLASS_SESSION_TYPES.has(ev.eventType);
            const isWaitlisted =
              ev.eventType === "waitlisted-event" || Boolean(ev.isWaitlisted);
            const showBookmark =
              ev.eventType === "saved-event" || Boolean(ev.isSaved);
            const itemTitle = ev.title || t.noTitle || "Không có tiêu đề";
            const waitlistText =
              ev.waitlistPosition != null
                ? (t.workspaceDetailWaitlistBadge || "Chờ #{{position}}").replace(
                    "{{position}}",
                    String(ev.waitlistPosition),
                  )
                : t.workspaceDetailWaitlistNoPos || "Danh sách chờ";
            const itemKey =
              ev.id ??
              ev.occurrenceId ??
              ev.eventId ??
              `${ev.eventType || "item"}-${index}`;

            return (
              <div
                key={itemKey}
                className={`rounded-xl border p-3 transition-shadow hover:shadow-md ${theme.cardBg} ${theme.cardBorder} ${theme.isDashed ? "border-dashed" : "border-solid"}`}
              >
                <button
                  type="button"
                  onClick={() => onSelectEvent?.(ev)}
                  className="block w-full rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4
                      className={`text-sm font-semibold leading-snug break-words ${theme.titleText}`}
                    >
                      {itemTitle}
                    </h4>
                    {(isWaitlisted || showBookmark) && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        {isWaitlisted && (
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${theme.badgeClass || "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"}`}
                          >
                            {waitlistText}
                          </span>
                        )}
                        {showBookmark && (
                          <Bookmark
                            className="h-4 w-4 fill-[var(--cath-primary)] text-[var(--cath-primary)] dark:fill-red-400 dark:text-red-400"
                            aria-label={t.workspaceDetailSavedBadge || "Đã lưu"}
                          />
                        )}
                      </div>
                    )}
                  </div>

                  {isClassSession && ev.subtitle ? (
                    <p className="mt-1 text-xs text-gray-600 dark:text-zinc-400 line-clamp-1">
                      {ev.subtitle}
                    </p>
                  ) : ev.creatorName ? (
                    <p className="mt-1 text-xs text-gray-600 dark:text-zinc-400">
                      {organizerLabel}:{" "}
                      <span className="font-medium text-gray-900 dark:text-zinc-200">
                        {ev.creatorName}
                      </span>
                      {ev.creatorIsTeacher === true && (
                        <span className="ml-1 font-medium text-[var(--cath-red-accessible)] dark:text-red-400">
                          • {teacherBadgeLabel}
                        </span>
                      )}
                    </p>
                  ) : ev.subtitle ? (
                    <p className="mt-1 text-xs text-gray-600 dark:text-zinc-400 line-clamp-1">
                      {ev.subtitle}
                    </p>
                  ) : null}

                  <div className="mt-2 space-y-1 text-xs text-gray-700 dark:text-zinc-300">
                    {timeRange && (
                      <div className="flex items-center gap-1.5">
                        <Clock
                          className="h-3.5 w-3.5 shrink-0 opacity-75"
                          aria-hidden="true"
                        />
                        <span>{timeRange}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1.5">
                      {ev.isOnline ? (
                        <Video
                          className="h-3.5 w-3.5 shrink-0 opacity-75"
                          aria-hidden="true"
                        />
                      ) : (
                        <MapPin
                          className="h-3.5 w-3.5 shrink-0 opacity-75"
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        {ev.isOnline
                          ? t.online || "Trực tuyến"
                          : t.offline || "Trực tiếp"}
                      </span>
                    </div>
                  </div>
                </button>

                <div className="mt-2 flex items-center justify-between gap-2">
                  {safeMeetingUrl ? (
                    <a
                      href={safeMeetingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="min-w-0 truncate rounded text-xs font-medium text-blue-600 underline hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary)]"
                    >
                      {safeMeetingUrl}
                    </a>
                  ) : (
                    <span />
                  )}

                  <button
                    type="button"
                    onClick={() => onSelectEvent?.(ev)}
                    aria-label={(t.workspaceDayListOpenItem || "Xem chi tiết {{title}}").replace("{{title}}", itemTitle)}
                    className={`inline-flex min-h-[44px] min-w-[44px] lg:min-h-[36px] lg:min-w-[36px] shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary)] ${theme.chevronClass || "bg-white/80 text-gray-700 hover:bg-white dark:bg-zinc-800 dark:text-zinc-200"}`}
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default CalendarDayListPanel;
