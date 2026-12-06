import React, { useState } from "react"
import {
  FREQUENCY_LABEL,
} from "../../utils/eventFormatters"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { useCancelEventOccurrenceMutation } from "@/store/api/eventsApi"
import { Trash2, ChevronRight, ExternalLink } from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import MediaViewerModal from "@/shared/components/ui/MediaViewerModal"
import { TIMEZONE_IDS, getTimezoneOffset } from "@/shared/constants/timezones"
import { isGoogleMapsUrl, isUrl, buildAddressQuery, googleMapsSearchUrl } from "@/shared/utils/locationLink"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"
import { formatEventDateTimeLocalized } from "../../utils/calendarLocaleFormat"
import LocationLink from "../LocationLink"
import CommunityBadge from "../CommunityBadge"
import EventCreatorRow from "../EventCreatorRow"
import MapView from "../Mapview"

const EventDetailBody = ({
  ev,
  onSelectOccurrence,
}) => {
  const { t, language } = useLanguage()
  const { formatDate, userTimeZone } = useTimezone()
  const [cancelOccurrence, { isLoading: isCancelling }] =
    useCancelEventOccurrenceMutation()
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [isViewerOpen, setIsViewerOpen] = useState(false)
  const [failedThumbnailUrl, setFailedThumbnailUrl] = useState(null)
  const safeThumbnailUrl = getSafeMediaUrl(ev?.thumbnailUrl)
  const thumbnailError =
    Boolean(safeThumbnailUrl) && failedThumbnailUrl === safeThumbnailUrl

  const handleDeleteOccurrence = async () => {
    if (!confirmDeleteId) return
    try {
      await cancelOccurrence({
        eventId: ev.recurringEventId ?? ev.id,
        occurrenceId: confirmDeleteId,
      }).unwrap()
      setConfirmDeleteId(null)
    } catch (error) {
      console.error("Failed to delete occurrence", error)
    }
  }

  const displayTz = userTimeZone || ev.timezone || "Asia/Ho_Chi_Minh"
  const isKnownTz = TIMEZONE_IDS.includes(displayTz)
  const tzOffsetLabel = isKnownTz ? `(${getTimezoneOffset(displayTz)})` : `(${displayTz})`

  return (
    <div className="relative bg-white dark:bg-[#1A1A1A] text-gray-900 dark:text-white text-base  [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#990011] [&::-webkit-scrollbar-thumb]:bg-clip-padding [&::-webkit-scrollbar-thumb]:border-2 [&::-webkit-scrollbar-thumb:hover]:border-0 [&::-webkit-scrollbar-thumb]:border-solid [&::-webkit-scrollbar-thumb]:border-transparent [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar]:w-[6px] [&::-webkit-scrollbar]:h-[6px]">
      {/* Thumbnail banner */}
      {safeThumbnailUrl && !thumbnailError && (
        <button
          type="button"
          onClick={() => setIsViewerOpen(true)}
          className="w-full h-40 overflow-hidden bg-neutral-100 dark:bg-[#242424] cursor-zoom-in"
        >
          <img
            src={safeThumbnailUrl}
            alt={ev.title}
            onError={() => setFailedThumbnailUrl(safeThumbnailUrl)}
            className="w-full h-full object-contain"
          />
        </button>
      )}

      <div className="flex flex-col gap-3 p-6">
        {/* Online / Offline badge */}
        {!ev.isRecurringGroup && ev.isOnline !== undefined && (
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                ev.isOnline
                  ? "bg-green-100 dark:bg-green-950/40 text-green-700 dark:text-green-400"
                  : "bg-gray-100 dark:bg-[#272727] text-gray-600 dark:text-[#AAAAAA]"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  ev.isOnline ? "bg-green-500" : "bg-gray-400"
                }`}
              />
              {ev.isOnline
                ? t.calendar?.online || "Online"
                : t.calendar?.offline || "Offline"}
            </span>
          </div>
        )}

        {/* Community */}
        <div className="flex items-center gap-2">
          <CommunityBadge languageCommunity={ev.languageCommunity} />
        </div>

        {/* Creator */}
        <EventCreatorRow
          creatorId={ev.creatorId}
          creatorName={ev.creatorName}
          creatorAvatarUrl={ev.creatorAvatarUrl}
          label={t.calendar?.postedBy}
          size={26}
        />

        {/* Time */}
        {!ev.isRecurringGroup && (
          <div className="flex items-baseline gap-2">
            <span className="font-bold min-w-max">
              {t.calendar?.timeLabel || "Time"}:
            </span>
            <span className="text-[#606060] dark:text-[#AAAAAA]">
              {formatEventDateTimeLocalized(
                ev.startTime,
                displayTz,
                language,
              )}{" "}
              –{" "}
              {formatEventDateTimeLocalized(
                ev.endTime,
                displayTz,
                language,
              )}{" "}
              {tzOffsetLabel}
            </span>
          </div>
        )}

        {/* Location / City / Country */} 
        {!ev.isRecurringGroup && (
          <div className="flex flex-col gap-3">
            {(() => {
              const locationStr = ev.location?.trim() || "";
              const cityStr = ev.cityName?.trim() || "";
              const countryStr = ev.countryName?.trim() || "";
              const locationIsUrl = isUrl(locationStr);
              const friendlyLocation = isGoogleMapsUrl(locationStr)
                ? t.calendar?.openMaps || "Mở Google Maps"
                : t.calendar?.openThisLink || "Mở liên kết này";

              if (!locationStr && !cityStr && !countryStr) {
                return (
                  <div className="flex items-baseline gap-2">
                    <span className="font-bold min-w-max">
                      {t.calendar?.location || "Location"}:
                    </span>
                    <span className="text-[#606060] dark:text-[#AAAAAA]">
                      {t.calendar?.notAssigned || "Not assigned"}
                    </span>
                  </div>
                );
              }

              const label = (
                <>
                  {locationIsUrl ? (
                    <span className="inline-flex items-center gap-1.5 break-words">
                      {friendlyLocation}
                      <ExternalLink size={14} className="shrink-0" />
                    </span>
                  ) : (
                    locationStr && (
                      <span className="font-medium break-words">{locationStr}</span>
                    )
                  )}
                  {(cityStr || countryStr) && (
                    <span
                      className={`text-sm opacity-80 break-words ${locationStr ? "mt-0.5" : ""}`}
                    >
                      {[cityStr, countryStr].filter(Boolean).join(", ")}
                    </span>
                  )}
                </>
              );

              const linkClass =
                "flex flex-col min-w-0 break-words hover:opacity-80 transition-opacity text-[#990011] dark:text-red-400 text-left";

              return (
                <div className="flex items-start gap-2 min-w-0">
                  <span className="font-bold min-w-max">
                    {t.calendar?.location || "Location"}:
                  </span>
                  <LocationLink ev={ev} className={linkClass}>
                    {label}
                  </LocationLink>
                </div>
              );
            })()}
          </div>
        )}

        {/* Offline map */}
        {!ev.isRecurringGroup &&
          !ev.isOnline &&
          (ev.location || ev.cityName) && (
            <div className="flex flex-col gap-2">
              <MapView compact dayEvents={[ev]} selectedEvent={ev} />
              <a
                href={googleMapsSearchUrl(buildAddressQuery(ev))}
                target="_blank"
                rel="noopener noreferrer"
                className="self-start text-sm font-semibold text-[#990011] dark:text-red-400 hover:underline"
              >
                {t.calendar?.openMaps || "Mở Google Maps"}
              </a>
            </div>
          )}

        {/* Description */}
        {!ev.isRecurringGroup && ev.description && (
          <div className="flex flex-col gap-1">
            <span className="font-bold">
              {t.calendar?.description || "Description"}:
            </span>
            <p className="text-[#606060] dark:text-[#AAAAAA] whitespace-pre-wrap break-words leading-relaxed">
              {ev.description}
            </p>
          </div>
        )}

        {/* Participants */}
        {!ev.isRecurringGroup &&
          (ev.currentParticipants != null || ev.maxParticipants != null) && (
            <div className="flex items-baseline gap-2">
              <span className="font-bold min-w-max">
                {t.calendar?.registeredCount || "Registered amount"}:
              </span>
              <span className="text-[#606060] dark:text-[#AAAAAA]">
                {ev.currentParticipants ?? 0}/{ev.maxParticipants ?? "∞"}
              </span>
            </div>
          )}

        {/* Conditions */}
        {!ev.isRecurringGroup && ev.conditions && ev.conditions.length > 0 && (
          <div className="flex items-baseline gap-2">
            <span className="font-bold min-w-max">
              {t.calendar?.conditions || "Conditions"}:
            </span>
            <div className="flex flex-wrap gap-2">
              {ev.conditions.map((c, index) => (
                <span
                  key={c.id || `cond-${index}`}
                  title={c.description || undefined}
                  className="px-3 py-1 rounded-full text-[#990011] dark:text-red-400 bg-red-50 dark:bg-red-950/30 text-sm flex items-center justify-center"
                >
                  {c.title || c.conditionType || c.category || `#${c.id}`}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Recurrence */}
        {!ev.isRecurringGroup && ev.isRecurring && ev.recurrenceRule && (
          <div className="flex items-baseline gap-2">
            <span className="font-bold min-w-max">
              {t.calendar?.repeatLabel || "Repeat"}:
            </span>
            <div className="text-[#606060] dark:text-[#AAAAAA] flex gap-1">
              <span>
                {ev.recurrenceRule.frequency &&
                t.calendar?.recurrence?.[
                  ev.recurrenceRule.frequency.toLowerCase()
                ]
                  ? t.calendar.recurrence[
                      ev.recurrenceRule.frequency.toLowerCase()
                    ]
                  : (FREQUENCY_LABEL[ev.recurrenceRule.frequency] ??
                    ev.recurrenceRule.frequency)}
                {ev.recurrenceRule.interval > 1
                  ? ` (${t.calendar?.every || "every"} ${ev.recurrenceRule.interval} ${t.calendar?.intervalUnit?.default || "time"})`
                  : ""}
                {ev.recurrenceRule.recurrenceStartDate &&
                ev.recurrenceRule.recurrenceEndDate
                  ? ","
                  : ""}
              </span>
              {ev.recurrenceRule.recurrenceStartDate &&
                ev.recurrenceRule.recurrenceEndDate && (
                  <span className="text-[#606060] dark:text-[#AAAAAA]">
                    {formatDate(ev.recurrenceRule.recurrenceStartDate)}{" "}
                    –{" "}
                    {formatDate(ev.recurrenceRule.recurrenceEndDate)}
                  </span>
                )}
            </div>
          </div>
        )}

        {/* Sub-occurrences */}
        {ev.isRecurringGroup &&
          ev.subOccurrences &&
          ev.subOccurrences.length > 0 && (
            <div className="flex flex-col gap-3">
              <span className="font-bold text-lg text-gray-900 dark:text-white">
                {t.calendar?.occurrencesList || "Các buổi trong chuỗi"}:
              </span>

              <div className="flex flex-col gap-3">
                {ev.subOccurrences.map((sub) => (
                  <button
                    key={sub.id}
                    onClick={() =>
                      onSelectOccurrence && onSelectOccurrence(sub)
                    }
                    className="flex items-center justify-between p-4 rounded-2xl border border-[#F5F5F5] dark:border-[#3F3F3F] bg-[#F5F5F5] dark:bg-[#242424] hover:border-[#990011] dark:hover:border-red-400 text-left"
                  >
                    <div className="flex flex-col">
                      <span className="font-medium text-gray-900 dark:text-white">
                        {sub.title || ev.title}
                      </span>
                      <span className="text-[#606060] dark:text-[#AAAAAA]">
                        {formatEventDateTimeLocalized(
                          sub.startTime,
                          displayTz,
                          language,
                        )}{" "}
                        –{" "}
                        {formatEventDateTimeLocalized(
                          sub.endTime,
                          displayTz,
                          language,
                        )}{" "}
                        ({formatDate(sub.startTime)})
                      </span>
                    </div>
                    <ChevronRight className="text-gray-400" size={20} />
                  </button>
                ))}
              </div>
            </div>
          )}
      </div>

      <Modal
        open={!!confirmDeleteId}
        onClose={() => setConfirmDeleteId(null)}
        title={t.calendar?.confirmDeleteTitle || "Xác nhận xóa"}
        className="max-w-sm"
      >
        <div className="py-2">
          <p className="text-black dark:text-white">
            {t.calendar?.confirmDeleteOccurrence ||
              "Bạn có chắc chắn muốn xóa buổi này?"}
          </p>
        </div>
        <div className="flex justify-end gap-2 mt-6 mb-2">
          <button
            onClick={() => setConfirmDeleteId(null)}
            disabled={isCancelling}
            className="px-4 py-2 text-sm font-medium text-black dark:text-white bg-primaryBg dark:bg-[#272727] rounded-lg hover:bg-[#d9d9d9] dark:hover:bg-[#3D3D3D] transition-colors"
          >
            {t.calendar?.cancel || "Hủy"}
          </button>
          <button
            onClick={handleDeleteOccurrence}
            disabled={isCancelling}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#B81919] rounded-lg hover:bg-red-800 transition-colors disabled:opacity-60 flex items-center min-w-[100px] justify-center"
          >
            {isCancelling
              ? t.calendar?.deleting || "Đang xóa..."
              : t.calendar?.confirm || "Xác nhận"}
          </button>
        </div>
      </Modal>

      {isViewerOpen && safeThumbnailUrl && !thumbnailError && (
        <MediaViewerModal
          media={safeThumbnailUrl}
          onClose={() => setIsViewerOpen(false)}
        />
      )}
    </div>
  );
}

export default EventDetailBody
