import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronRight,
  Clock,
  ExternalLink,
  Globe,
  MapPin,
  RefreshCw,
  Tag,
  Ticket,
  Users,
} from "lucide-react";
import { FREQUENCY_LABEL } from "../../utils/eventFormatters";
import { useLanguage } from "@/shared/context/LanguageContext";
import { useTimezone } from "@/shared/hooks/useTimezone";
import MediaViewerModal from "@/shared/components/ui/MediaViewerModal";
import { TIMEZONE_IDS, getTimezoneOffset } from "@/shared/constants/timezones";
import {
  buildAddressQuery,
  googleMapsSearchUrl,
  isGoogleMapsUrl,
  isUrl,
  normalizeUrl,
} from "@/shared/utils/locationLink";
import { getSafeMediaUrl } from "@/shared/utils/imageUtils";
import {
  getSafeExternalHttpUrl,
  hasControlCharacter,
} from "@/shared/utils/safeUrl";
import { getValidVenueCoordinates } from "../../utils/calendarDetailUtils";
import { getSafeMeetingUrl } from "../../utils/onlineEvent";
import { formatTicketPrice } from "../../utils/unifiedEventsList";
import { formatEventDateTimeLocalized } from "../../utils/calendarLocaleFormat";
import LocationLink from "../LocationLink";
import CommunityBadge from "../CommunityBadge";
import EventCreatorRow from "../EventCreatorRow";
import EventVenueMiniMap from "../my-calendar/EventVenueMiniMap";
import FullscreenVenueMapModal from "../my-calendar/FullscreenVenueMapModal";

const readIsDark = () =>
  typeof document !== "undefined" && Boolean(document.documentElement?.classList?.contains("dark"));

const useDocumentDarkMode = () => {
  const [isDark, setIsDark] = useState(readIsDark);
  useEffect(() => {
    if (typeof document === "undefined" || typeof MutationObserver === "undefined") return undefined;
    const root = document.documentElement;
    const observer = new MutationObserver(() => setIsDark(root.classList.contains("dark")));
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  return isDark;
};

const isSafeLocationCandidate = (raw) => {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  return (
    !hasControlCharacter(trimmed) &&
    !trimmed.includes("\\") &&
    !trimmed.startsWith("//")
  );
};

const formatRecurrenceSummary = (rule, cal, formatDate) => {
  if (!rule) return "";
  const freqKey = rule.frequency?.toLowerCase();
  const freqLabel =
    freqKey && cal.recurrence?.[freqKey]
      ? cal.recurrence[freqKey]
      : (FREQUENCY_LABEL[rule.frequency] ?? rule.frequency);
  const intervalText =
    rule.interval > 1
      ? ` (${cal.every || "mỗi"} ${rule.interval} ${cal.intervalUnit?.default || "lần"})`
      : "";
  const rangeText =
    rule.recurrenceStartDate && rule.recurrenceEndDate
      ? `, ${formatDate(rule.recurrenceStartDate)} – ${formatDate(rule.recurrenceEndDate)}`
      : "";
  return `${freqLabel || ""}${intervalText}${rangeText}`.trim();
};

const EventDetailBody = ({ ev, onSelectOccurrence }) => {
  const { t, language } = useLanguage();
  const cal = t.calendar || {};
  const { formatDate, userTimeZone } = useTimezone();
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [failedThumbnailUrl, setFailedThumbnailUrl] = useState(null);
  const [fullscreenMap, setFullscreenMap] = useState({ open: false, event: null, coords: null });
  const mapExpandRef = useRef(null);
  const [renderNow] = useState(() => Date.now());
  const isDark = useDocumentDarkMode();

  const eventForMap = useMemo(
    () => (ev ? { ...ev, eventId: ev.eventId ?? ev.id } : null),
    [ev],
  );
  const venueCoords = useMemo(
    () => (!eventForMap?.isRecurringGroup ? getValidVenueCoordinates(eventForMap) : null),
    [eventForMap],
  );

  const safeThumbnailUrl = getSafeMediaUrl(ev?.thumbnailUrl);
  const thumbnailError =
    Boolean(safeThumbnailUrl) && failedThumbnailUrl === safeThumbnailUrl;

  const displayTz = userTimeZone || ev?.timezone || "Asia/Ho_Chi_Minh";
  const tzOffsetLabel = TIMEZONE_IDS.includes(displayTz)
    ? `(${getTimezoneOffset(displayTz)})`
    : `(${displayTz})`;

  const locationStr = ev?.location?.trim() || "";
  const cityStr = ev?.cityName?.trim() || "";
  const countryStr = ev?.countryName?.trim() || "";
  const locationIsUrl = isSafeLocationCandidate(locationStr) && isUrl(locationStr);
  const normalizedMeetingUrl = locationIsUrl
    ? getSafeMeetingUrl(normalizeUrl(locationStr))
    : null;
  const safeGoogleMapsHref =
    !ev?.isOnline && (locationStr || cityStr || countryStr)
      ? getSafeExternalHttpUrl(googleMapsSearchUrl(buildAddressQuery(ev)))
      : null;

  const currentParticipants = ev?.currentParticipants ?? ev?.registeredCount ?? null;
  const maxParticipants = ev?.maxParticipants ?? null;
  const hasCapacity =
    !ev?.isRecurringGroup && (currentParticipants != null || maxParticipants != null);
  const capacityRatio =
    maxParticipants != null && Number(maxParticipants) > 0
      ? Math.min(100, Math.max(0, Math.round(((Number(currentParticipants) || 0) / Number(maxParticipants)) * 100)))
      : null;

  const hasConditions =
    !ev?.isRecurringGroup && Array.isArray(ev?.conditions) && ev.conditions.length > 0;
  const hasSubOccurrences =
    Boolean(ev?.isRecurringGroup) &&
    Array.isArray(ev?.subOccurrences) &&
    ev.subOccurrences.length > 0;
  const showPriceRow =
    !ev?.isRecurringGroup &&
    (ev?.ticketPrice !== undefined || ev?.startTime != null || ev?.occurrenceId != null);
  const recurrenceText = formatRecurrenceSummary(ev?.recurrenceRule, cal, formatDate);
  const hasSummaryContent =
    Boolean(ev?.creatorName) ||
    Boolean(ev?.languageCommunity) ||
    !ev?.isRecurringGroup ||
    Boolean(ev?.isRecurring && recurrenceText);

  return (
    <div className="flex-1 overflow-y-auto min-h-0 overscroll-contain bg-white dark:bg-[#1A1A1A] text-gray-900 dark:text-white [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#990011] [&::-webkit-scrollbar-thumb]:bg-clip-padding [&::-webkit-scrollbar-thumb]:border-2 [&::-webkit-scrollbar-thumb:hover]:border-0 [&::-webkit-scrollbar-thumb]:border-solid [&::-webkit-scrollbar-thumb]:border-transparent [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar]:w-[6px] [&::-webkit-scrollbar]:h-[6px]">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(280px,0.85fr)] gap-5 p-5 sm:p-6">
        {/* Left Column: Hero Media, Description, Conditions, Sub-occurrences */}
        <div className="flex flex-col gap-5 min-w-0">
          {safeThumbnailUrl && !thumbnailError && (
            <button
              type="button"
              onClick={() => setIsViewerOpen(true)}
              aria-label={cal.eventImage || "Xem ảnh sự kiện"}
              className="group relative aspect-[16/9] max-h-[260px] w-full overflow-hidden rounded-xl bg-gray-100 dark:bg-zinc-800 cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"
            >
              <img
                src={safeThumbnailUrl}
                alt={ev?.title || ""}
                onError={() => setFailedThumbnailUrl(safeThumbnailUrl)}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
            </button>
          )}

          {!ev?.isRecurringGroup && (
            <section className="rounded-2xl border border-gray-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 p-4 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-neutral-400">
                {cal.description || "Mô tả sự kiện"}
              </h3>
              {ev?.description ? (
                <p className="text-sm sm:text-[15px] text-gray-700 dark:text-neutral-300 whitespace-pre-line break-words leading-relaxed">
                  {ev.description}
                </p>
              ) : (
                <p className="text-sm italic text-gray-400 dark:text-neutral-500">
                  {cal.noDescription || "Sự kiện này không có mô tả."}
                </p>
              )}
            </section>
          )}

          {hasConditions && (
            <section className="space-y-2.5">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-neutral-400">
                <Tag size={13} aria-hidden="true" />
                <span>{cal.conditions || "Điều kiện tham gia"}</span>
              </h3>
              <div className="flex flex-wrap gap-2">
                {ev.conditions.map((c, index) => (
                  <span
                    key={c.id || `cond-${index}`}
                    title={c.description || undefined}
                    className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-[var(--cath-primary)]/10 dark:bg-red-950/30 text-[var(--cath-red-accessible)] dark:text-red-400 border border-[var(--cath-primary)]/15 dark:border-red-900/40"
                  >
                    {c.title || c.conditionType || c.category || `#${c.id}`}
                  </span>
                ))}
              </div>
            </section>
          )}

          {hasSubOccurrences && (
            <section className="space-y-3">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                {cal.occurrencesList || "Các buổi trong chuỗi"} ({ev.subOccurrences.length})
              </h3>
              <div className="flex flex-col gap-2.5">
                {ev.subOccurrences.map((sub) => {
                  const subReg = sub.currentParticipants ?? sub.registeredCount ?? null;
                  const subMax = sub.maxParticipants ?? null;
                  const endTimestamp = sub.endTime || sub.startTime;
                  const isPastSub =
                    !sub.isCancelled &&
                    Boolean(endTimestamp) &&
                    new Date(endTimestamp).getTime() < renderNow;

                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => onSelectOccurrence?.(sub)}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-gray-200 dark:border-zinc-800 bg-gray-50/70 dark:bg-zinc-900/50 hover:border-[var(--cath-red-accessible)] dark:hover:border-red-400 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"
                    >
                      <div className="flex flex-col gap-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                            {sub.title || ev.title}
                          </span>
                          {sub.isCancelled ? (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-100 text-[var(--cath-red-accessible)] dark:bg-red-950/50 dark:text-red-400">
                              {cal.cancelled || "Đã hủy"}
                            </span>
                          ) : isPastSub ? (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-gray-200 text-gray-600 dark:bg-zinc-800 dark:text-neutral-400">
                              {cal.workspacePast || "Đã qua"}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                              {cal.workspaceUpcoming || "Sắp diễn ra"}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 dark:text-neutral-400">
                          <span>
                            {formatEventDateTimeLocalized(sub.startTime, displayTz, language)} –{" "}
                            {formatEventDateTimeLocalized(sub.endTime, displayTz, language)} (
                            {formatDate(sub.startTime)})
                          </span>
                          {(subReg != null || subMax != null) && (
                            <span className="inline-flex items-center gap-1 font-medium text-gray-600 dark:text-neutral-300">
                              <Users size={12} aria-hidden="true" />
                              {subReg ?? 0}/{subMax ?? "∞"}
                            </span>
                          )}
                        </div>
                      </div>
                      <ChevronRight className="text-gray-400 shrink-0" size={18} aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Right Column: Sticky Self-contained Summary Card */}
        {hasSummaryContent && (
          <div className="rounded-2xl border border-gray-200 bg-gray-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/60 space-y-3.5 h-fit lg:sticky lg:top-0">
            {(ev?.creatorName || ev?.languageCommunity) && (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-200/80 dark:border-zinc-800">
                {ev?.creatorName && (
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    <EventCreatorRow
                      creatorId={ev.creatorId}
                      creatorName={ev.creatorName}
                      creatorAvatarUrl={ev.creatorAvatarUrl}
                      size={30}
                    />
                    <span className="shrink-0 text-xs font-medium text-[var(--cath-red-accessible)] dark:text-red-400">
                      • {cal.instructor || "Giảng viên"}
                    </span>
                  </div>
                )}
                <CommunityBadge languageCommunity={ev?.languageCommunity} />
              </div>
            )}

            {!ev?.isRecurringGroup && (ev?.startTime || ev?.endTime) && (
              <div className="flex items-start gap-2.5">
                <Clock size={16} className="text-gray-500 dark:text-neutral-400 mt-0.5 shrink-0" aria-hidden="true" />
                <div className="min-w-0 text-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-neutral-400">
                    {cal.timeLabel || "Thời gian"}
                  </p>
                  <p className="text-gray-800 dark:text-neutral-200 font-medium leading-snug mt-0.5">
                    {formatEventDateTimeLocalized(ev.startTime, displayTz, language)} –{" "}
                    {formatEventDateTimeLocalized(ev.endTime, displayTz, language)}{" "}
                    <span className="text-xs text-gray-500 dark:text-neutral-400 font-normal">
                      {tzOffsetLabel}
                    </span>
                  </p>
                </div>
              </div>
            )}

            {!ev?.isRecurringGroup && (
              <div className="flex items-start gap-2.5">
                {ev?.isOnline ? (
                  <Globe size={16} className="text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" aria-hidden="true" />
                ) : (
                  <MapPin size={16} className="text-[var(--cath-red-accessible)] dark:text-red-400 mt-0.5 shrink-0" aria-hidden="true" />
                )}
                <div className="min-w-0 flex-1 text-sm space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-neutral-400">
                      {cal.location || "Địa điểm"}
                    </span>
                    {ev?.isOnline !== undefined && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          ev.isOnline
                            ? "bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400"
                            : "bg-gray-200/80 dark:bg-zinc-800 text-gray-700 dark:text-neutral-300"
                        }`}
                      >
                        {ev.isOnline
                          ? cal.online || "Trực tuyến"
                          : cal.offlineDesc || cal.offline || "Trực tiếp"}
                      </span>
                    )}
                  </div>

                  {!locationStr && !cityStr && !countryStr ? (
                    <p className="text-gray-500 dark:text-neutral-400">
                      {cal.notAssigned || "Chưa cập nhật"}
                    </p>
                  ) : locationIsUrl && ev?.isOnline && normalizedMeetingUrl ? (
                    <a
                      href={normalizedMeetingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-medium text-[var(--cath-red-accessible)] dark:text-red-400 hover:underline break-words"
                    >
                      <span>{cal.openThisLink || "Mở liên kết này"}</span>
                      <ExternalLink size={13} className="shrink-0" />
                    </a>
                  ) : (
                    <LocationLink
                      ev={ev}
                      className="flex flex-col min-w-0 break-words hover:opacity-80 transition-opacity text-[var(--cath-red-accessible)] dark:text-red-400 text-left"
                    >
                      {locationIsUrl ? (
                        <span className="inline-flex items-center gap-1.5 font-medium break-words">
                          {isGoogleMapsUrl(locationStr)
                            ? cal.openMaps || "Mở Google Maps"
                            : cal.openThisLink || "Mở liên kết này"}
                          <ExternalLink size={13} className="shrink-0" />
                        </span>
                      ) : (
                        locationStr && (
                          <span className="font-medium break-words">{locationStr}</span>
                        )
                      )}
                      {(cityStr || countryStr) && (
                        <span className="text-xs text-gray-500 dark:text-neutral-400">
                          {[cityStr, countryStr].filter(Boolean).join(", ")}
                        </span>
                      )}
                    </LocationLink>
                  )}
                </div>
              </div>
            )}

            {hasCapacity && (
              <div className="flex items-start gap-2.5">
                <Users size={16} className="text-gray-500 dark:text-neutral-400 mt-0.5 shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1 space-y-1.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-neutral-400">
                      {cal.registeredCount || "Số người đăng ký"}
                    </span>
                    <span className="font-semibold text-gray-900 dark:text-white tabular-nums">
                      {currentParticipants ?? 0}/{maxParticipants ?? "∞"}
                    </span>
                  </div>
                  {capacityRatio !== null && (
                    <div className="h-1.5 w-full rounded-full bg-gray-200 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--cath-primary)] transition-all duration-300"
                        style={{ width: `${capacityRatio}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {showPriceRow && (
              <div className="flex items-start gap-2.5">
                <Ticket size={16} className="text-gray-500 dark:text-neutral-400 mt-0.5 shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1 flex items-center justify-between gap-2 text-sm">
                  <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-neutral-400">
                    {cal.ticketPrice || "Giá vé"}
                  </span>
                  <span className="font-semibold text-[var(--cath-red-accessible)] dark:text-red-400">
                    {formatTicketPrice(ev?.ticketPrice, cal)}
                  </span>
                </div>
              </div>
            )}

            {ev?.isRecurring && recurrenceText && (
              <div className="flex items-start gap-2.5">
                <RefreshCw size={16} className="text-gray-500 dark:text-neutral-400 mt-0.5 shrink-0" aria-hidden="true" />
                <div className="min-w-0 text-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-neutral-400">
                    {cal.repeatLabel || "Lặp lại"}
                  </p>
                  <p className="text-gray-700 dark:text-neutral-300 mt-0.5">
                    {recurrenceText}
                  </p>
                </div>
              </div>
            )}

            {!ev?.isRecurringGroup && !ev?.isOnline && (venueCoords || safeGoogleMapsHref) && (
              <div className="pt-2 border-t border-gray-200/80 dark:border-zinc-800 space-y-2">
                {venueCoords && (
                  <div className="rounded-xl overflow-hidden border border-gray-200 dark:border-zinc-800">
                    <EventVenueMiniMap
                      event={eventForMap}
                      isDark={isDark}
                      onExpand={(evt, coords) => setFullscreenMap({ open: true, event: evt, coords })}
                      expandButtonRef={mapExpandRef}
                      t={cal}
                    />
                  </div>
                )}
                {safeGoogleMapsHref && (
                  <a
                    href={safeGoogleMapsHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cath-red-accessible)] dark:text-red-400 hover:underline"
                  >
                    <span>{cal.openMaps || "Mở Google Maps"}</span>
                    <ExternalLink size={12} aria-hidden="true" />
                  </a>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {isViewerOpen && safeThumbnailUrl && !thumbnailError && (
        <MediaViewerModal media={safeThumbnailUrl} onClose={() => setIsViewerOpen(false)} />
      )}
      <FullscreenVenueMapModal
        open={fullscreenMap.open}
        event={fullscreenMap.event}
        coords={fullscreenMap.coords}
        isDark={isDark}
        onClose={() => setFullscreenMap({ open: false, event: null, coords: null })}
        returnFocusRef={mapExpandRef}
        t={cal}
      />
    </div>
  );
};

export default EventDetailBody;
