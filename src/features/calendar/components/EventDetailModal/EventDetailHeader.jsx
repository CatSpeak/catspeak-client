import React from "react";
import {
  Globe,
  Lock,
  RefreshCw,
  X,
  ChevronLeft,
  Bookmark,
} from "lucide-react";
import { useLanguage } from "@/shared/context/LanguageContext";
import SharePopover from "./SharePopover";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { getIsCreator, getEventId } from "../../utils/eventPermissions";

const EventDetailHeader = ({
  ev,
  onClose,
  onBack,
  isSaved = false,
  isBookmarkPending = false,
  onToggleBookmark,
}) => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const discovery = t.calendar?.discovery || {};
  const eventId = getEventId(ev);
  const showBookmark =
    typeof onToggleBookmark === "function" && !ev?.isDraft && Boolean(eventId);
  const bookmarkLabel = isSaved
    ? discovery.unsaveEvent || "Remove from saved"
    : discovery.saveEvent || "Save event";

  return (
    <header className="bg-[var(--cath-primary)] text-white px-5 py-4 sm:px-6 sm:py-5 shrink-0 relative flex flex-col gap-2.5">
      {/* Top Row: Badges + Inline Actions + In-bounds Close Button */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {ev?.visibilityScope === "PUBLIC" ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium bg-white/20 px-2.5 py-0.5 rounded-full">
              <Globe size={12} aria-hidden="true" />
              <span>{t.calendar?.public || "Công khai"}</span>
            </span>
          ) : ev?.visibilityScope ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium bg-white/20 px-2.5 py-0.5 rounded-full">
              <Lock size={12} aria-hidden="true" />
              <span>{t.calendar?.private || "Riêng tư"}</span>
            </span>
          ) : null}

          {ev?.isRecurring && (
            <span className="inline-flex items-center gap-1 text-xs font-medium bg-white/20 px-2.5 py-0.5 rounded-full">
              <RefreshCw size={12} aria-hidden="true" />
              <span>{t.calendar?.recurring || "Lặp lại"}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <SharePopover
            eventId={eventId}
            occurrenceId={ev?.occurrenceId}
            visibilityScope={ev?.visibilityScope}
            isCreator={getIsCreator(user, ev)}
            languageCommunity={ev?.languageCommunity}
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
              className={`inline-flex min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] shrink-0 items-center justify-center rounded-full border border-white/30 text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#990011] disabled:cursor-wait disabled:opacity-70 ${
                isSaved
                  ? "bg-white/30 hover:bg-white/40"
                  : "bg-white/20 hover:bg-white/30"
              }`}
            >
              <Bookmark
                size={17}
                aria-hidden="true"
                fill={isSaved ? "currentColor" : "none"}
              />
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t.common?.closeDialog || t.calendar?.close || "Đóng"}
              title={t.calendar?.close || "Đóng"}
              className="bg-white/20 hover:bg-white/30 text-white rounded-full min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#990011]"
            >
              <X size={20} strokeWidth={2.5} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Title Row */}
      <div className="flex items-center gap-2.5 min-w-0">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label={t.calendar?.backToSeries || "Quay lại"}
            title={t.calendar?.backToSeries || "Quay lại"}
            className="flex items-center justify-center min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] rounded-full bg-white/20 hover:bg-white/30 transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
        )}
        <h2 className="text-xl sm:text-2xl font-bold leading-snug tracking-tight flex-1 min-w-0 break-words">
          {ev?.title || (
            <span className="opacity-70 italic text-lg sm:text-xl font-medium">
              {t.calendar?.noTitle || "Không có tiêu đề"}
            </span>
          )}
        </h2>
      </div>
    </header>
  );
};

export default EventDetailHeader;
