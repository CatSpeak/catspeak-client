import React, { useState } from 'react'
import { ChevronLeft, Clock, MapPin, Tag, Share2, Info } from 'lucide-react'
import dayjs from 'dayjs'
import { IconButton, PillButton } from '@/shared/components/ui/buttons'
import { useNavigate } from 'react-router-dom'
import { useLanguage } from '@/shared/context/LanguageContext'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useTimezone } from '@/shared/hooks/useTimezone'
import { getClassLanguageCode, getCommunityLang } from '@/shared/utils/navigation'
import MediaViewerModal from '@/shared/components/ui/MediaViewerModal'
import { getAddressHref, buildAddressQuery, googleMapsSearchUrl } from '@/shared/utils/locationLink'
import SharePopover from '../EventDetailModal/SharePopover'
import CommunityBadge from '../CommunityBadge'
import MapView from '../Mapview'
import { getIsCreator } from '../../utils/eventPermissions'
import { getSafeMediaUrl } from '@/shared/utils/imageUtils'

const EventCardDetail = ({ event, onBack }) => {
  const navigate = useNavigate()
  const { t, language } = useLanguage()
  const { user } = useAuth()
  const { formatDate, formatTime } = useTimezone()
  const [isViewerOpen, setIsViewerOpen] = useState(false)
  const [failedThumbnailUrl, setFailedThumbnailUrl] = useState(null)

  if (!event) return null;

  const safeThumbnailUrl = getSafeMediaUrl(event.thumbnailUrl)
  const thumbnailError =
    Boolean(safeThumbnailUrl) && failedThumbnailUrl === safeThumbnailUrl

  const handleNavigate = (event) => {
    switch (event.eventType) {
      case 'teaching-schedule':
        return navigate(`/workspace/courses/class/${event?.classId}`)
      case 'student-schedule':
        return navigate(`/workspace/learning/class/${event?.classId}`)
      case 'my-event':
        return navigate(`/workspace/events?view=calendar`, { state: { activeTab: 'event' } })
      case 'registered-event':
        return navigate(`/${getCommunityLang(language)}/cat-speak/calendar`)
      case 'other':
        return
    }
  }

  const renderImage = (event) => {
    if (['teaching-schedule', 'student-schedule'].includes(event.eventType)) return null;

    return (
      <div>
        {['registered-event', 'my-event'].includes(event.eventType) && safeThumbnailUrl && !thumbnailError ? (
          <button
            type="button"
            onClick={() => setIsViewerOpen(true)}
            className="w-full h-48 bg-neutral-100 dark:bg-[#242424] rounded-2xl flex items-center justify-center overflow-hidden border border-border dark:border-[#3F3F3F] mt-2 shrink-0 cursor-zoom-in"
          >
            <img
              src={safeThumbnailUrl}
              alt="thumbnail"
              onError={() => setFailedThumbnailUrl(safeThumbnailUrl)}
              className="w-full h-full object-contain"
            />
          </button>
        ) : (
          <div className="w-full h-48 bg-[#F8F9FA] dark:bg-[#242424] text-[#7B7979] dark:text-[#AAAAAA] rounded-2xl flex items-center justify-center overflow-hidden border border-border dark:border-[#3F3F3F] mt-2 shrink-0">
            No Image
          </div>
        )}
      </div>
    )
  }

  const renderFooter = (event) => {
    const isRegister = ["registered-event", "my-event", "teaching-schedule", "student-schedule"].includes(event.eventType);
    if (!isRegister) return null;

    switch (event.eventType) {
      case 'registered-event': case "my-event": {
        const now = dayjs();
        const start = dayjs(event.startTime);
        const end = event.endTime ? dayjs(event.endTime) : start;

        const isPast = now.isAfter(end);
        const isUpcoming = now.isBefore(start);

        let statusLabel = "";
        if (isPast) {
          statusLabel = t.calendar?.ended || "Đã kết thúc";
        } else if (event.eventType === "my-event") {
          statusLabel = isUpcoming ? (t.calendar?.upcoming || "Sắp diễn ra") : (t.calendar?.ongoing || "Đang diễn ra");
        } else {
          statusLabel = t.calendar?.registered || "Đã đăng ký";
        }

        return (
          <div className="p-4 border-t border-border dark:border-[#3F3F3F] flex items-center justify-center gap-3 bg-white dark:bg-[#1A1A1A] shrink-0">
            <PillButton bgColor={isPast ? "#d1d5db" : undefined}>
              {statusLabel}
            </PillButton>
            <SharePopover
              eventId={event.eventId || event.occurrenceId}
              occurrenceId={event.occurrenceId}
              visibilityScope={event.visibilityScope}
              isCreator={getIsCreator(user, event)}
              languageCommunity={event.languageCommunity}
              variant="outline"
              size="sm"
            />
          </div>
        )
      }
      case "teaching-schedule": case "student-schedule":
        return (
          <div className="p-4 border-t border-border dark:border-[#3F3F3F] flex items-center justify-center gap-3 bg-white dark:bg-[#1A1A1A] shrink-0">
            <PillButton
              variant='outline'
              onClick={() => navigate(`/${encodeURIComponent(getClassLanguageCode(event?.classLanguage) || 'en')}/meet/class-${event?.classId}`)}
            >
              {t.calendar?.enterRoom || "Vào phòng"}
            </PillButton>
            <PillButton
              onClick={() => handleNavigate(event)}
            >
              {t.calendar?.viewClass || "Xem lớp học"}
            </PillButton>
          </div>
        )
    }

  }

  const renderLocationMap = (event) => {
    if (event.isOnline || !(event.location || event.cityName)) return null

    return (
      <div className="flex flex-col gap-2">
        <MapView compact dayEvents={[event]} selectedEvent={event} />
        <a
          href={googleMapsSearchUrl(buildAddressQuery(event))}
          target="_blank"
          rel="noopener noreferrer"
          className="self-start text-sm font-medium text-[#990011] dark:text-red-400 hover:underline"
        >
          {t.calendar?.openMaps || 'Mở Google Maps'}
        </a>
      </div>
    )
  }

  return (
    <div className="w-full bg-white dark:bg-[#1A1A1A] rounded-2xl border border-border dark:border-[#3F3F3F] flex flex-col relative shadow-sm h-full max-h-[600px] overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-3 p-4 border-b border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] z-10 shrink-0">
        <IconButton variant="ghost" onClick={onBack} innerClassName="!text-[#990011] dark:!text-red-400 !w-8 !h-8 shrink-0">
          <ChevronLeft size={20} />
        </IconButton>
        <h3 className="font-bold text-[15px] text-[#1A1A1A] dark:text-white line-clamp-1">{event.title || t.calendar?.noTitle || 'Không có tiêu đề'}</h3>
        <CommunityBadge languageCommunity={event.languageCommunity} />
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-5 relative">
        {/* Subtitle */}
        {event.subtitle && (
          <p className="text-[15px] text-[#7B7979] dark:text-[#AAAAAA] font-medium pr-12">{event.subtitle}</p>
        )}

        {event.status && (
          <div className="flex items-start gap-3 text-[#7B7979] dark:text-[#AAAAAA] text-[15px]">
            <Info size={18} className="shrink-0 mt-0.5" />
            <span className="leading-tight">{t.courses?.student?.classStatuses?.[event.status] || event.status}</span>
          </div>
        )}

        {/* Details List */}
        <div className="flex flex-col gap-4 mt-2">
          {/* Time */}
          <div className="flex items-start gap-3 text-[#7B7979] dark:text-[#AAAAAA] text-[15px]">
            <Clock size={18} className="shrink-0 mt-0.5" />
            <span className="leading-tight">
              {event.startTime ? `${formatTime(event.startTime)} (${formatDate(event.startTime)})` : ''}
              {event.endTime ? ` - ${formatTime(event.endTime)} (${formatDate(event.endTime)})` : ''}
            </span>
          </div>

          {/* Location */}
          {event.location && (
            <div className="flex items-start gap-3 text-[#7B7979] dark:text-[#AAAAAA] text-[15px]">
              <MapPin size={18} className="shrink-0 mt-0.5" />
              <a
                href={getAddressHref(event)}
                target="_blank"
                rel="noopener noreferrer"
                className="leading-tight text-[#990011] dark:text-red-400 hover:opacity-80 transition-opacity"
              >
                {event.location || t.calendar?.notAssigned || 'Chưa cập nhật'}
              </a>
            </div>
          )}

          {/* Price */}
          {['registered-event', 'my-event'].includes(event.eventType) && (
            <div className="flex items-center justify-between text-[15px] w-full">
              <div className="flex items-center gap-3 text-[#7B7979] dark:text-[#AAAAAA]">
                <Tag size={18} className="shrink-0" />
                <span>{t.calendar?.ticketPrice || 'Giá vé'}</span>
              </div>
              <span className="font-bold text-[#990011] dark:text-red-400">{event.ticketPrice ? event.ticketPrice + "K" : (t.calendar?.free || 'Miễn phí')}</span>
            </div>
          )}
        </div>

        {/* Image */}
        {renderImage(event)}

        {/* Offline map */}
        {renderLocationMap(event)}
      </div>

      {/* Footer */}
      {renderFooter(event)}

      {isViewerOpen && safeThumbnailUrl && !thumbnailError && (
        <MediaViewerModal
          media={safeThumbnailUrl}
          onClose={() => setIsViewerOpen(false)}
        />
      )}
    </div>
  )
}

export default EventCardDetail