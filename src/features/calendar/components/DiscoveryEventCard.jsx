import { useState } from "react";
import { useParams } from "react-router-dom";
import {
  Bookmark,
  Briefcase,
  CalendarDays,
  Check,
  Clock,
  Globe,
  GraduationCap,
  Hourglass,
  Languages,
  Lightbulb,
  MapPin,
  Palette,
  Plane,
  Repeat,
  Users,
} from "lucide-react";

import { useLanguage } from "@/shared/context/LanguageContext";
import { useTimezone } from "@/shared/hooks/useTimezone";
import { getSafeMediaUrl } from "@/shared/utils/imageUtils";
import { formatEventDateTimeLocalized } from "../utils/calendarLocaleFormat";
import { formatLocation } from "../utils/eventFormatters";
import {
  formatEventPrice,
  getTopicColorClasses,
  getTopicColorToken,
  getTopicGradientClasses,
  getTopicLabel,
  getTopicSubtitle,
  isSafeHttpUrl,
  translateKey,
} from "../utils/discoveryUtils";

const TOPIC_ICONS = {
  "exam-prep": GraduationCap,
  "language-exchange": Languages,
  "expert-talk": Lightbulb,
  career: Briefcase,
  culture: Palette,
  community: Users,
  "study-abroad": Plane,
};

const normalizeTopicSlug = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

const resolveTopic = (event = {}) => {
  const candidates = [event.primaryTopic, event.topic];
  if (Array.isArray(event.topics) && event.topics.length) {
    candidates.push(event.topics[0]);
  }
  const first = candidates.find(Boolean);

  let slug = normalizeTopicSlug(
    typeof first === "string"
      ? first
      : first?.slug ||
          first?.topicSlug ||
          event.topicSlug ||
          event.primaryTopicSlug,
  );
  if (!slug && Array.isArray(event.topicSlugs) && event.topicSlugs.length) {
    slug = normalizeTopicSlug(event.topicSlugs[0]);
  }

  const name =
    (first &&
      typeof first === "object" &&
      (first.name || first.label || first.title)) ||
    event.topicName ||
    null;

  const objectColor =
    first && typeof first === "object"
      ? first.color || first.colorToken
      : null;

  const colorToken = getTopicColorToken(
    slug,
    event.topicColor || event.topicColorToken || objectColor || "neutral",
  );

  return { slug: slug || null, name: name || null, colorToken };
};

const resolveSafeThumbnail = (rawUrl) => {
  const resolved = getSafeMediaUrl(rawUrl);
  if (!resolved) return null;
  if (isSafeHttpUrl(resolved)) return resolved;
  if (
    resolved.startsWith("/") &&
    !resolved.startsWith("//") &&
    !resolved.includes("\\")
  ) {
    return resolved;
  }
  return null;
};

const DiscoveryEventCard = ({
  event,
  onSelect,
  isSaved = false,
  isBookmarkPending = false,
  onToggleBookmark,
  onSeeOnMap,
}) => {
  const params = useParams();
  const { t, language } = useLanguage();
  const { userTimeZone } = useTimezone();
  const [failedThumbnailUrl, setFailedThumbnailUrl] = useState(null);

  const lang = params?.lang || language || "vi";
  const safeThumbnailUrl = resolveSafeThumbnail(event?.thumbnailUrl);
  const showThumbnail =
    Boolean(safeThumbnailUrl) && failedThumbnailUrl !== safeThumbnailUrl;

  const topic = resolveTopic(event || {});
  const TopicIcon = TOPIC_ICONS[topic.slug] || CalendarDays;

  const eventTitle = event?.title || t?.calendar?.event || "Event";
  const monogram = eventTitle.trim().charAt(0).toUpperCase() || "E";

  const startLabel = event?.startTime
    ? formatEventDateTimeLocalized(event.startTime, userTimeZone, language)
    : "";

  const isOnline = Boolean(event?.isOnline);
  const formatLabel = isOnline
    ? t?.calendar?.discovery?.online || t?.calendar?.online || "Online"
    : t?.calendar?.discovery?.format?.inPerson ||
      t?.calendar?.discovery?.inPerson ||
      "In person";

  const location =
    formatLocation(event?.location, event?.cityName, event?.countryName) ||
    event?.address ||
    "";
  const venueLabel = isOnline ? formatLabel : location;

  const topicChipLabel = topic.slug
    ? getTopicLabel(topic.slug, t)
    : topic.name || "";
  const topicSubtitle = topic.slug
    ? getTopicSubtitle(topic.slug, lang, t)
    : null;

  const numericPrice = Number(event?.ticketPrice);
  const isFree =
    event?.ticketPrice === null ||
    event?.ticketPrice === undefined ||
    !Number.isFinite(numericPrice) ||
    numericPrice <= 0;
  const priceLabel = formatEventPrice(event?.ticketPrice, t);

  const registrationStatus = String(
    event?.registrationStatus || "",
  ).toUpperCase();
  const isWaitlisted =
    registrationStatus === "WAITLISTED" || Boolean(event?.isWaitlisted);
  const isConfirmed =
    !isWaitlisted &&
    (registrationStatus === "CONFIRMED" ||
      (Boolean(event?.isRegistered) &&
        (!registrationStatus || registrationStatus === "CONFIRMED")));
  const rawWaitlistPosition =
    event?.waitlistPosition ??
    event?.waitlistNumber ??
    event?.queuePosition ??
    null;
  const waitlistPosition = Number(rawWaitlistPosition);
  const hasWaitlistPosition =
    rawWaitlistPosition !== null &&
    rawWaitlistPosition !== "" &&
    Number.isFinite(waitlistPosition) &&
    waitlistPosition > 0;
  const discovery = t?.calendar?.discovery || {};
  const registeredLabel = translateKey(
    t,
    "calendar.discovery.registered",
    undefined,
    "Registered",
  );
  const waitlistedLabel = hasWaitlistPosition
    ? translateKey(
        t,
        "calendar.discovery.waitlistedBadge",
        { position: waitlistPosition },
        `Waitlisted (#${waitlistPosition})`,
      )
    : translateKey(
        t,
        "calendar.discovery.waitlistedBadgeNoPos",
        undefined,
        discovery.waitlisted || "Waitlisted",
      );

  const isEnded = Boolean(event?.isEnded);
  const savedState = Boolean(isSaved);
  const endedLabel = discovery.endedBadge || "Ended";
  const savedBadgeLabel = discovery.savedBadge || "Saved";
  const saveLabel = savedState
    ? discovery.unsaveEvent || "Remove from saved"
    : discovery.saveEvent || "Save event";

  return (
    <article className="relative h-full min-w-0">
      <div
        className={`group flex h-full flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--cath-primary,#990011)] hover:shadow-md dark:border-neutral-800 dark:bg-[#1a1a1a] dark:hover:border-red-400 ${
          isEnded ? "opacity-75" : ""
        }`}
      >
        <button
          type="button"
          onClick={() => onSelect?.(event)}
          className="flex min-h-[44px] w-full flex-1 flex-col text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--cath-primary,#990011)] dark:focus-visible:ring-red-400"
        >
        {/* Thumbnail header with themed fallback tile */}
        <div
          className={`relative aspect-[16/9] w-full overflow-hidden ${
            showThumbnail
              ? "bg-neutral-100 dark:bg-neutral-800"
              : getTopicGradientClasses(topic.colorToken)
          }`}
        >
          {showThumbnail ? (
            <img
              src={safeThumbnailUrl}
              alt={eventTitle}
              loading="lazy"
              decoding="async"
              onError={() => setFailedThumbnailUrl(safeThumbnailUrl)}
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <div
              className="relative flex h-full w-full items-center justify-center"
              aria-hidden="true"
            >
              <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10" />
              <div className="absolute -bottom-10 -left-6 h-28 w-28 rounded-full bg-black/10" />
              <div className="relative flex flex-col items-center gap-1.5 text-white">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 ring-1 ring-inset ring-white/30">
                  <TopicIcon size={28} strokeWidth={2} />
                </span>
                <span className="text-2xl font-black leading-none tracking-tight drop-shadow-sm">
                  {monogram}
                </span>
              </div>
            </div>
          )}

          {/* Badge row overlaid top-left, clear of the bookmark button */}
          <div className="pointer-events-none absolute left-3 right-14 top-3 flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none shadow-sm backdrop-blur-sm ${
                isOnline
                  ? "bg-sky-700 text-white"
                  : "border border-neutral-200 bg-white/95 text-neutral-900 dark:border-white/20 dark:bg-[#1a1a1a]/95 dark:text-white"
              }`}
            >
              {isOnline ? (
                <Globe size={12} aria-hidden="true" />
              ) : (
                <MapPin size={12} aria-hidden="true" />
              )}
              {formatLabel}
            </span>

            {isEnded && (
              <span className="inline-flex items-center rounded-full bg-neutral-900/90 px-2.5 py-1 text-[11px] font-semibold leading-none text-white shadow-sm backdrop-blur-sm dark:bg-white/90 dark:text-neutral-900">
                {endedLabel}
              </span>
            )}

            {savedState && (
              <span className="inline-flex items-center rounded-full border border-[#990011]/20 bg-white/95 px-2.5 py-1 text-[11px] font-semibold leading-none text-[#990011] shadow-sm backdrop-blur-sm dark:border-red-400/30 dark:bg-[#1a1a1a]/95 dark:text-[#ff8a8a]">
                {savedBadgeLabel}
              </span>
            )}
          </div>
        </div>

        {/* Body: date/time, title, location */}
        <div className="flex flex-1 flex-col gap-2 p-4">
          {startLabel && (
            <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300">
              <Clock size={14} className="shrink-0" aria-hidden="true" />
              <span className="truncate">{startLabel}</span>
            </div>
          )}

          <span className="block line-clamp-2 text-base font-bold leading-snug text-neutral-900 dark:text-white">
            {eventTitle}
          </span>

          {venueLabel && (
            <div className="flex items-center gap-1.5 text-sm text-neutral-600 dark:text-neutral-300">
              {isOnline ? (
                <Globe size={14} className="shrink-0" aria-hidden="true" />
              ) : (
                <MapPin size={14} className="shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">{venueLabel}</span>
            </div>
          )}
        </div>
        </button>

        {!isOnline && typeof onSeeOnMap === "function" && (
          <div className="px-4 pb-3">
            <button
              type="button"
              onClick={(clickEvent) => {
                clickEvent.stopPropagation();
                onSeeOnMap(event);
              }}
              className="-my-1.5 inline-flex min-h-[44px] items-center gap-1.5 rounded-md text-xs font-semibold text-[#990011] transition-colors hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] focus-visible:ring-offset-2 dark:text-[#ff8a8a] dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-[#1a1a1a]"
            >
              <MapPin size={13} aria-hidden="true" />
              {t?.calendar?.discovery?.seeOnMap || "See on map"}
            </button>
          </div>
        )}

        {/* Bottom meta strip: topic, price, status */}
        <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-neutral-200 px-4 py-3 dark:border-neutral-800">
          {topicChipLabel && (
            <span
              className={`inline-flex min-w-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none ${getTopicColorClasses(
                topic.colorToken,
              )}`}
            >
              <span className="truncate">{topicChipLabel}</span>
              {topicSubtitle && (
                <span className="shrink-0 opacity-80">· {topicSubtitle}</span>
              )}
            </span>
          )}

          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold leading-none ${
              isFree
                ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                : "border-[#990011]/25 bg-[#990011]/5 text-[#990011] dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            }`}
          >
            {priceLabel}
          </span>

          <span className="ml-auto flex flex-wrap items-center gap-1.5">
            {isConfirmed && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-semibold leading-none text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                <Check className="w-3 h-3" strokeWidth={2.5} aria-hidden="true" />
                {registeredLabel}
              </span>
            )}

            {isWaitlisted && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold leading-none text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
                <Hourglass className="w-3 h-3" aria-hidden="true" />
                {waitlistedLabel}
              </span>
            )}

            {event?.isRecurring && (
              <span
                className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-neutral-100 px-2 py-1 text-[11px] font-semibold leading-none text-neutral-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                title={t?.calendar?.discovery?.recurring || "Recurring"}
              >
                <Repeat size={12} aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">
                  {t?.calendar?.discovery?.recurring || "Recurring"}
                </span>
              </span>
            )}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={(clickEvent) => {
          clickEvent.stopPropagation();
          if (isBookmarkPending) return;
          onToggleBookmark?.(event, savedState);
        }}
        disabled={isBookmarkPending}
        aria-pressed={savedState}
        aria-label={saveLabel}
        title={saveLabel}
        className={`absolute right-2.5 top-2.5 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border shadow-md backdrop-blur-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] focus-visible:ring-offset-2 disabled:cursor-wait dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-[#1a1a1a] ${
          savedState
            ? "border-[#990011]/20 bg-white/95 text-[#990011] hover:bg-white dark:border-red-400/30 dark:bg-[#1a1a1a]/95 dark:text-[#ff8a8a] dark:hover:bg-[#1a1a1a]"
            : "border-neutral-200/80 bg-white/90 text-neutral-700 hover:bg-white hover:text-neutral-900 dark:border-neutral-700 dark:bg-[#1a1a1a]/90 dark:text-neutral-200 dark:hover:bg-[#1a1a1a] dark:hover:text-white"
        }`}
      >
        <Bookmark
          size={18}
          aria-hidden="true"
          fill={savedState ? "currentColor" : "none"}
          strokeWidth={2}
        />
      </button>
    </article>
  );
};

export default DiscoveryEventCard;
