import React, { useState } from "react";
import { Clock, MapPin, Globe, ChevronLeft, Tag, ExternalLink } from "lucide-react";
import { useNavigate } from "react-router-dom";
import MediaViewerModal from "@/shared/components/ui/MediaViewerModal";
import { formatLocation } from "../../utils/eventFormatters";
import { formatEventDateTimeLocalized } from "../../utils/calendarLocaleFormat";
import { useLanguage } from "@/shared/context/LanguageContext";
import { useTimezone } from "@/shared/hooks/useTimezone";
import LocationLink from "../LocationLink";
import EventDetailFooter from "../EventDetailModal/EventDetailFooter";
import SharePopover from "../EventDetailModal/SharePopover";
import CommunityBadge from "../CommunityBadge";
import EventCreatorRow from "../EventCreatorRow";
import useScrollLock from "@/shared/hooks/useScrollLock";
import useMediaQuery from "@/shared/hooks/useMediaQuery";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { getIsCreator, getEventId } from "../../utils/eventPermissions";
import { isGoogleMapsUrl, isUrl, buildAddressQuery, googleMapsSearchUrl } from "@/shared/utils/locationLink";
import { getSafeMediaUrl } from "@/shared/utils/imageUtils";
import MapView from "../Mapview";

const DayScheduleEventDetail = ({
  selectedEvent,
  fullEvent,
  onClose,
  onActionComplete,
  cal = {},
}) => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const { userTimeZone } = useTimezone();
  const { user } = useAuth();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  useScrollLock(!isDesktop);
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [failedThumbnailUrl, setFailedThumbnailUrl] = useState(null);
  const [expandedDescriptionKey, setExpandedDescriptionKey] = useState(null);
  const ev = fullEvent || selectedEvent || {};

  const safeThumbnailUrl = getSafeMediaUrl(ev.thumbnailUrl);
  const thumbnailError =
    Boolean(safeThumbnailUrl) && failedThumbnailUrl === safeThumbnailUrl;

  const eventKey = ev.occurrenceId ?? ev.eventId ?? ev.id;
  const isDescExpanded = expandedDescriptionKey === eventKey;

  const startTime = ev.startTime
    ? formatEventDateTimeLocalized(ev.startTime, userTimeZone, language)
    : "";
  const endTime = ev.endTime
    ? formatEventDateTimeLocalized(ev.endTime, userTimeZone, language)
    : "";
  const timeStr =
    startTime && endTime ? `${startTime} - ${endTime}` : startTime;

  const location =
    formatLocation(ev.location, ev.cityName, ev.countryName) ||
    ev.address ||
    "";

  const locationIsUrl = isUrl(ev.location);
  const locationLabel = locationIsUrl
    ? isGoogleMapsUrl(ev.location)
      ? cal.openMaps || "Mở Google Maps"
      : cal.openThisLink || "Mở liên kết này"
    : location;

  const description = ev.description || "";
  const isDescriptionLong =
    description.length > 360 || description.split("\n").length > 6;

  const handleEdit = () => {
    navigate(`/workspace/events/create`, { state: { editEvent: ev } });
    onClose && onClose();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/60 lg:hidden"
        onClick={onClose}
      />

      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 lg:z-auto w-[92vw] max-w-[420px] max-h-[85vh] lg:static lg:transform-none lg:w-full lg:max-w-none lg:max-h-none flex flex-col bg-white dark:bg-[#1A1A1A] border border-transparent dark:border-[#3F3F3F] rounded-[32px] lg:rounded-2xl lg:shadow-sm overflow-hidden shadow-2xl lg:h-max">
        <div className="flex-1 overflow-y-auto overscroll-contain p-6 md:p-8 lg:p-6 [&::-webkit-scrollbar]:hidden flex flex-col">
          {/* Header row 1: back + badges/actions */}
          <div className="flex items-center justify-between gap-2 mb-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 text-[#990011] dark:text-red-400 hover:bg-gray-100 dark:hover:bg-[#272727] rounded-full p-1.5 transition-colors"
            >
              <ChevronLeft size={24} />
            </button>
            <div className="flex min-w-0 items-center gap-2">
              <CommunityBadge languageCommunity={ev.languageCommunity} />
              <SharePopover
                eventId={getEventId(ev)}
                occurrenceId={ev.occurrenceId}
                visibilityScope={ev.visibilityScope}
                isCreator={getIsCreator(user, ev, ev.isOwner ?? false)}
                languageCommunity={ev.languageCommunity}
                variant="ghost"
                size="sm"
                placement="bottom"
              />
            </div>
          </div>

          {/* Header row 2: full-width title */}
          <h2 className="text-xl sm:text-2xl font-bold text-black dark:text-white leading-snug break-words mb-3">
            {ev.title || cal.event || "Sự kiện"}
          </h2>

          <EventCreatorRow
            creatorId={ev.creatorId}
            creatorName={ev.creatorName}
            creatorAvatarUrl={ev.creatorAvatarUrl}
            label={cal.postedBy}
            size={28}
            onNavigate={!isDesktop ? onClose : undefined}
            className="mb-6 shrink-0"
          />

          {/* Description */}
          <p
            className={`text-[15px] text-gray-800 dark:text-neutral-200 mb-2 leading-relaxed whitespace-pre-wrap break-words ${
              isDescriptionLong && !isDescExpanded ? "line-clamp-6" : ""
            }`}
          >
            {description ? (
              description
            ) : (
              <span className="italic text-gray-400 dark:text-neutral-500">
                {cal.noDescription || "Sự kiện này không có mô tả."}
              </span>
            )}
          </p>
          {isDescriptionLong && (
            <button
              type="button"
              onClick={() =>
                setExpandedDescriptionKey(isDescExpanded ? null : eventKey)
              }
              className="self-start mb-8 text-sm font-semibold text-[#990011] dark:text-red-400 hover:underline"
            >
              {isDescExpanded
                ? cal.collapse || "Thu gọn"
                : cal.seeMore || "Xem thêm"}
            </button>
          )}
          {!isDescriptionLong && <div className="mb-6" />}

          {/* Meta info */}
          <div className="flex flex-col gap-5 text-[15px] text-black dark:text-neutral-200 mb-8 px-1">
            {/* Time */}
            <div className="flex items-center gap-3">
              <Clock size={18} className="text-gray-800 dark:text-neutral-400 shrink-0" />
              <span>{timeStr}</span>
            </div>

            {/* Location */}
            <div className="flex items-start gap-3 min-w-0">
              {ev.isOnline ? (
                <Globe size={18} className="text-gray-800 dark:text-neutral-400 shrink-0 mt-0.5" />
              ) : (
                <MapPin size={18} className="text-gray-800 dark:text-neutral-400 shrink-0 mt-0.5" />
              )}
              {!ev.isOnline && location ? (
                <LocationLink
                  ev={ev}
                  className="flex-1 min-w-0 text-left break-words hover:opacity-80 transition-opacity text-[#990011] dark:text-red-400"
                >
                  <span className="inline-flex items-center gap-1.5 break-words">
                    {locationLabel}
                    {locationIsUrl && <ExternalLink size={14} className="shrink-0" />}
                  </span>
                </LocationLink>
              ) : (
                <span className="flex-1 min-w-0 break-words">
                  {ev.isOnline ? cal.online || "Online" : ""}
                  {ev.isOnline && location ? ` - ${location}` : location || ""}
                </span>
              )}
            </div>

            {/* Price */}
            <div className="flex items-center justify-between mt-2 pt-2">
              <div className="flex items-center gap-3">
                <Tag size={18} className="text-gray-800 dark:text-neutral-400 shrink-0" />
                <span>{cal.ticketPrice || "Giá cả"}</span>
              </div>
              {ev.ticketPrice != null && ev.ticketPrice > 0 ? (
                <span className="text-[17px] font-bold text-[#990011] dark:text-red-400">
                  {new Intl.NumberFormat("vi-VN", {
                    maximumFractionDigits: 0,
                  }).format(ev.ticketPrice)}
                  k
                </span>
              ) : (
                <span className="text-[17px] font-bold text-[#990011] dark:text-red-400">
                  {cal.free || "Miễn Phí"}
                </span>
              )}
            </div>
          </div>

          {/* Offline map */}
          {!ev.isOnline && (ev.location || ev.cityName) && (
            <div className="flex flex-col gap-2">
              <MapView compact dayEvents={[ev]} selectedEvent={ev} />
              <a
                href={googleMapsSearchUrl(buildAddressQuery(ev))}
                target="_blank"
                rel="noopener noreferrer"
                className="self-start text-sm font-semibold text-[#990011] dark:text-red-400 hover:underline"
              >
                {cal.openMaps || "Mở Google Maps"}
              </a>
            </div>
          )}

          {/* Thumbnail */}
          <div className="mt-auto w-full rounded-[24px] overflow-hidden bg-neutral-100 dark:bg-[#272727] flex-shrink-0">
            {safeThumbnailUrl && !thumbnailError ? (
              <button
                type="button"
                onClick={() => setIsViewerOpen(true)}
                className="w-full cursor-zoom-in"
              >
                <img
                  src={safeThumbnailUrl}
                  alt={ev.title}
                  onError={() => setFailedThumbnailUrl(safeThumbnailUrl)}
                  className="w-full h-auto max-h-[300px] object-contain"
                />
              </button>
            ) : (
              <div className="w-full h-[200px] flex justify-center items-center text-gray-400 dark:text-neutral-500">
                No Image
              </div>
            )}
          </div>
        </div>

        {/* Footer actions */}
        <div className="shrink-0 bg-white dark:bg-[#1A1A1A] lg:rounded-b-2xl border-t border-border dark:border-[#3F3F3F] lg:border-t-0 z-10 shadow-[0_-4px_10px_rgba(0,0,0,0.02)]">
          <EventDetailFooter
            eventId={getEventId(ev)}
            event={ev}
            hideShare={true}
            onClose={onClose}
            onEdit={handleEdit}
            onActionComplete={onActionComplete}
            hideAdminControls={true}
            isCreatorOverride={ev.isOwner ?? false}
          />
        </div>
      </div>

      {isViewerOpen && safeThumbnailUrl && !thumbnailError && (
        <MediaViewerModal
          media={safeThumbnailUrl}
          onClose={() => setIsViewerOpen(false)}
        />
      )}
    </>
  );
};

export default DayScheduleEventDetail;
