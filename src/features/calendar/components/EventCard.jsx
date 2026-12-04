import { useState } from "react";
import { useLanguage } from "@/shared/context/LanguageContext";
import { useTimezone } from "@/shared/hooks/useTimezone";
import { getSafeMediaUrl } from "@/shared/utils/imageUtils";
import { formatLocation } from "../utils/eventFormatters";
import { formatEventDateTimeLocalized } from "../utils/calendarLocaleFormat";
import {
  Clock,
  Globe,
  MapPin,
  ChevronDown,
  ChevronUp,
  Tag,
} from "lucide-react";
import FluentAnimation from "@/shared/components/ui/animations/FluentAnimation";
import {
  isGoogleMapsUrl,
  isUrl,
  normalizeUrl,
} from "@/shared/utils/locationLink";
import EventCardDetails from "./EventCardDetails";
import CommunityBadge from "./CommunityBadge";
import EventCreatorRow from "./EventCreatorRow";

const DEFAULT_COLOR = "#990011";

const EventCard = ({ event, onClick, isSelected, onActionComplete }) => {
  const { t, language } = useLanguage();
  const { userTimeZone } = useTimezone();
  const [failedThumbnailUrl, setFailedThumbnailUrl] = useState(null);
  const safeThumbnailUrl = getSafeMediaUrl(event.thumbnailUrl);
  const thumbnailError =
    Boolean(safeThumbnailUrl) && failedThumbnailUrl === safeThumbnailUrl;

  const startTime = event.startTime
    ? formatEventDateTimeLocalized(event.startTime, userTimeZone, language)
    : "";
  const endTime = event.endTime
    ? formatEventDateTimeLocalized(event.endTime, userTimeZone, language)
    : "";
  const timeStr =
    startTime && endTime ? `${startTime} - ${endTime}` : startTime;

  const location =
    formatLocation(event.location, event.cityName, event.countryName) ||
    event.address ||
    ""
  const locationIsUrl = isUrl(event.location)
  const normalizedLocationUrl = locationIsUrl
    ? normalizeUrl(event.location)
    : ""
  const locationLabel = locationIsUrl
    ? isGoogleMapsUrl(event.location)
      ? t.calendar?.openMaps || "Mở Google Maps"
      : t.calendar?.openThisLink || "Mở liên kết này"
    : location;

  return (
    <div
      className={`flex flex-col rounded-2xl transition-all border ${
        isSelected
          ? "border-[#990011] bg-white shadow-md shadow-[#990011]/10 dark:border-red-400 dark:bg-[#242424] dark:shadow-none"
          : "border-transparent bg-[#F5F5F5] dark:bg-[#1E1E1E] dark:border-[#3F3F3F] hover:border-[#990011]/40 dark:hover:border-red-400/50"
      }`}
    >
      {/* Shortened card top portion */}
      <div
        onClick={() => onClick(event)}
        className="flex items-center gap-4 px-4 py-3.5 cursor-pointer w-full"
      >
        {/* Avatar / Image */}
        <div
          className="w-12 h-12 md:w-14 md:h-14 rounded-full shrink-0 flex items-center justify-center overflow-hidden"
          style={{ backgroundColor: event.color || DEFAULT_COLOR }}
        >
          {safeThumbnailUrl && !thumbnailError ? (
            <img
              src={safeThumbnailUrl}
              alt={event.title}
              onError={() => setFailedThumbnailUrl(safeThumbnailUrl)}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-white text-sm font-bold uppercase">
              {(event.title || "E")[0]}
            </span>
          )}
        </div>

        {/* Info */}
        <div className="flex flex-col flex-1 min-w-0 gap-2">
          <span className="text-[15px] font-semibold text-black dark:text-white truncate leading-tight">
            {event.title || t.calendar?.event || "Sự kiện"}
          </span>
          <CommunityBadge languageCommunity={event.languageCommunity} />
          <EventCreatorRow
            creatorId={event.creatorId}
            creatorName={event.creatorName}
            creatorAvatarUrl={event.creatorAvatarUrl}
            size={18}
          />
          {timeStr && (
            <div className="flex items-center gap-2 text-sm text-black/75 dark:text-neutral-300">
              <Clock size={14} className="shrink-0 text-black/75 dark:text-neutral-300" />
              <span className="leading-none">{timeStr}</span>
            </div>
          )}
          {(location || event.isOnline) && (
            <div className="flex items-center gap-2 text-sm text-black/75 dark:text-neutral-300">
              {event.isOnline ? (
                <Globe size={14} className="shrink-0 text-black/75 dark:text-neutral-300" />
              ) : (
                <MapPin size={14} className="shrink-0 text-black/75 dark:text-neutral-300" />
              )}
              {event.isOnline ? (
                <span className="truncate leading-none flex-1">
                  {t.calendar?.online || "Online"}
                  {location ? ` - ${location}` : ""}
                </span>
              ) : normalizedLocationUrl ? (
                <a
                  href={normalizedLocationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="truncate leading-none flex-1 text-[#990011] dark:text-red-400 hover:underline"
                >
                  {locationLabel}
                </a>
              ) : (
                <span className="truncate leading-none flex-1">
                  {locationLabel}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Price + Chevron */}
        <div className="shrink-0 flex flex-col items-end gap-1 min-w-[60px]">
          {/* Price display */}
          <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-neutral-400">
            <Tag size={12} className="shrink-0" />
            <span>{t.calendar?.ticketPrice || "Giá cả"}</span>
          </div>
          {event.ticketPrice != null && event.ticketPrice > 0 ? (
            <span className="text-sm font-bold text-[#990011] dark:text-red-400">
              {new Intl.NumberFormat("vi-VN", {
                maximumFractionDigits: 0,
              }).format(event.ticketPrice)}
              k
            </span>
          ) : (
            <span className="text-sm font-bold text-[#990011] dark:text-red-400">
              {t.calendar?.free || "Miễn Phí"}
            </span>
          )}
        </div>

        <div className="shrink-0 self-center">
          {isSelected ? (
            <ChevronUp size={20} className="text-[#990011] dark:text-red-400" />
          ) : (
            <ChevronDown size={20} className="text-gray-400 dark:text-neutral-400" />
          )}
        </div>
      </div>

      {/* Expanded Details section */}
      {isSelected && (
        <FluentAnimation direction="up" distance={10} duration={0.3}>
          <EventCardDetails
            event={event}
            onClose={() => onClick(event)}
            onActionComplete={onActionComplete}
          />
        </FluentAnimation>
      )}
    </div>
  );
};

export default EventCard;
