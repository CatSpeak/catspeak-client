import React from "react"
import { Globe, Lock, RefreshCw, X, User, ChevronLeft, Bookmark } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import SharePopover from "./SharePopover"
import { useAuth } from "@/features/auth/hooks/useAuth"
import { getIsCreator, getEventId } from "../../utils/eventPermissions"

const EventDetailHeader = ({
  ev,
  onClose,
  onBack,
  isSaved = false,
  isBookmarkPending = false,
  onToggleBookmark,
}) => {
  const { t } = useLanguage()
  const { user } = useAuth()
  const discovery = t.calendar?.discovery || {}
  const eventId = getEventId(ev)
  const showBookmark =
    typeof onToggleBookmark === "function" && !ev?.isDraft && Boolean(eventId)
  const bookmarkLabel = isSaved
    ? discovery.unsaveEvent || "Remove from saved"
    : discovery.saveEvent || "Save event"

  return (
    <div className="text-white p-6 rounded-none min-[426px]:rounded-t-[24px] z-10 relative flex flex-col bg-[#990011]">
      {/* Mobile Close Button */}
      {onClose && (
        <div className=" justify-end w-full mb-2 max-[425px]:flex hidden -mt-2 -mr-2">
          <button
            type="button"
            onClick={onClose}
            className="text-white hover:bg-white/20 transition-colors rounded-full flex items-center justify-center w-10 h-10"
          >
            <X size={24} />
          </button>
        </div>
      )}
      {/* Visibility & Recurring badges */}
      <div className="flex items-center gap-2 mb-2">
        {ev.visibilityScope === "PUBLIC" ? (
          <span className="flex items-center gap-1 text-xs bg-white/20 px-2 py-0.5 rounded-full">
            <Globe size={12} /> {t.calendar?.public || "Công khai"}
          </span>
        ) : ev.visibilityScope ? (
          <span className="flex items-center gap-1 text-xs bg-white/20 px-2 py-0.5 rounded-full">
            <Lock size={12} /> {t.calendar?.private || "Riêng tư"}
          </span>
        ) : null}

        {ev.isRecurring && (
          <span className="flex items-center gap-1 text-xs bg-white/20 px-2 py-0.5 rounded-full">
            <RefreshCw size={12} /> {t.calendar?.recurring || "Lặp lại"}
          </span>
        )}
      </div>

      {/* Title */}
      <div className="flex items-center gap-3 relative z-10">
        {onBack && (
          <button
            onClick={onBack}
            className="flex items-center justify-center w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 transition-colors shrink-0"
            title={t.calendar?.backToSeries || "Quay lại"}
          >
            <ChevronLeft size={24} />
          </button>
        )}
        <h2 className="text-3xl font-bold flex-1 min-w-0">
          {ev.title || (
            <span className="opacity-60 italic text-xl">
              {t.calendar?.noTitle || "Không có tiêu đề"}
            </span>
          )}
        </h2>
        <SharePopover
          eventId={eventId}
          occurrenceId={ev.occurrenceId}
          visibilityScope={ev.visibilityScope}
          isCreator={getIsCreator(user, ev)}
          languageCommunity={ev.languageCommunity}
          variant="onPrimary"
          size="sm"
          placement="bottom"
        />
        {showBookmark && (
          <button
            type="button"
            onClick={() => onToggleBookmark(ev, isSaved)}
            disabled={isBookmarkPending}
            aria-pressed={isSaved}
            aria-label={bookmarkLabel}
            title={bookmarkLabel}
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/30 text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#990011] disabled:cursor-wait disabled:opacity-70 ${
              isSaved
                ? "bg-white/30 hover:bg-white/40"
                : "bg-white/20 hover:bg-white/30"
            }`}
          >
            <Bookmark
              size={18}
              aria-hidden="true"
              fill={isSaved ? "currentColor" : "none"}
            />
          </button>
        )}
      </div>

      {/* Creator Name */}
      {ev.creatorName && (
        <div className="flex items-center gap-1.5 text-sm font-medium mt-2 text-white/90 relative z-10">
          <User size={15} />
          <span>{ev.creatorName}</span>
        </div>
      )}
    </div>
  );
}

export default EventDetailHeader
