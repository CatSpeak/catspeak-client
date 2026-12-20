import React from "react"
import { Bookmark, Clock, MapPin, Video } from "lucide-react"
import dayjs from "dayjs"
import { useNavigate } from "react-router-dom"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { getClassLanguageCode } from "@/shared/utils/navigation"
import { EVENT_TYPE_KEYS } from "@/features/calendar/data/calendarConstants"

const TEACHING_KEY = EVENT_TYPE_KEYS?.TEACHING_SCHEDULE || "teaching-schedule"
const STUDENT_KEY = EVENT_TYPE_KEYS?.STUDENT_SCHEDULE || "student-schedule"
const MY_EVENT_KEY = EVENT_TYPE_KEYS?.MY_EVENT || "my-event"
const REGISTERED_KEY = EVENT_TYPE_KEYS?.REGISTERED_EVENT || "registered-event"
const WAITLISTED_KEY = EVENT_TYPE_KEYS?.WAITLISTED_EVENT || "waitlisted-event"
const SAVED_KEY = EVENT_TYPE_KEYS?.SAVED_EVENT || "saved-event"
const OTHER_KEY = EVENT_TYPE_KEYS?.OTHER || "other"

const EVENT_TYPE_STYLES = {
  [TEACHING_KEY]: {
    container:
      "bg-[#EEFCF5] dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/60 border-l-[3.5px] border-l-[#027E47]",
    title: "text-[#027E47] dark:text-emerald-300",
    meta: "text-zinc-700 dark:text-zinc-300",
  },
  [STUDENT_KEY]: {
    container:
      "bg-[#EFF6FF] dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-800/60 border-l-[3.5px] border-l-[#0E6EEC]",
    title: "text-[#0E6EEC] dark:text-blue-300",
    meta: "text-zinc-700 dark:text-zinc-300",
  },
  [MY_EVENT_KEY]: {
    container:
      "bg-[#FFEEF0] dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-800/60 border-l-[3.5px] border-l-[#E7001A]",
    title: "text-[var(--cath-red-accessible)]",
    meta: "text-zinc-700 dark:text-zinc-300",
  },
  [REGISTERED_KEY]: {
    container:
      "bg-[#FFFBEA] dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-800/60 border-l-[3.5px] border-l-[#EBC52F]",
    title: "text-[#92400E] dark:text-amber-200",
    meta: "text-zinc-700 dark:text-zinc-300",
  },
  [WAITLISTED_KEY]: {
    container:
      "bg-[#FFFBEB] dark:bg-amber-950/30 border border-dashed border-[#D97706] dark:border-amber-400",
    title: "text-[#B45309] dark:text-amber-300",
    meta: "text-amber-900/80 dark:text-amber-200/90",
  },
  [SAVED_KEY]: {
    container:
      "bg-[#EFF6FF] dark:bg-blue-950/30 border border-dashed border-[#2563EB] dark:border-blue-400",
    title: "text-[#1D4ED8] dark:text-blue-300",
    meta: "text-blue-900/80 dark:text-blue-200/90",
  },
  [OTHER_KEY]: {
    container:
      "bg-[#F3F4F6] dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 border-l-[3.5px] border-l-[#6B7280]",
    title: "text-zinc-700 dark:text-zinc-200",
    meta: "text-zinc-600 dark:text-zinc-300",
  },
}

const formatWaitlistText = (t, waitlistPosition) => {
  if (waitlistPosition == null) {
    return t?.calendar?.calWaitlistLabel || "Chờ"
  }
  const template = t?.calendar?.calWaitlistShort || "Chờ #{pos}"
  return template.replace(/\{\{?pos\}?\}/g, String(waitlistPosition))
}

const EventBlock = ({
  event,
  top = 0,
  height = 60,
  width = "96%",
  left = "2%",
  onClick,
}) => {
  const navigate = useNavigate()
  const { t } = useLanguage()
  const { formatTime } = useTimezone()

  if (!event) return null

  const safeHeight = Math.max(Number(height) || 60, 28)
  const eventType = event.eventType || OTHER_KEY
  const styles = EVENT_TYPE_STYLES[eventType] || EVENT_TYPE_STYLES[OTHER_KEY]
  const isWaitlisted = eventType === WAITLISTED_KEY
  const isSavedCategory = eventType === SAVED_KEY
  const showHigherPriorityBookmark = !isSavedCategory && event.isSaved === true

  const startLabel = event.startTime ? formatTime(event.startTime) : ""
  const endLabel = event.endTime ? formatTime(event.endTime) : ""
  const timeRange = startLabel
    ? `${startLabel}${endLabel ? ` - ${endLabel}` : ""}`
    : ""

  const trimmedClassId =
    event?.classId != null ? String(event.classId).trim() : ""
  const safeClassId =
    trimmedClassId !== "" && /^[a-zA-Z0-9_-]+$/.test(trimmedClassId)
      ? encodeURIComponent(trimmedClassId)
      : null

  const isLiveClass =
    (eventType === TEACHING_KEY || eventType === STUDENT_KEY) &&
    Boolean(safeClassId) &&
    Boolean(event.startTime) &&
    Boolean(event.endTime) &&
    dayjs().isAfter(dayjs(event.startTime)) &&
    dayjs().isBefore(dayjs(event.endTime))

  const showTime = safeHeight >= 50 && Boolean(timeRange)
  const showSubtitle = safeHeight >= 72 && Boolean(event.subtitle)
  const showFormat = safeHeight >= 88
  const isCompact = safeHeight < 44
  const formatLabel = event.isOnline
    ? t?.calendar?.online || "Trực tuyến"
    : t?.calendar?.calInPerson || t?.calendar?.offline || "Trực tiếp"

  const cardAriaLabel = `${event.title || t?.calendar?.noTitle || "Không có tiêu đề"}${timeRange ? `, ${timeRange}` : ""}`

  return (
    <div
      className={`absolute rounded-lg flex flex-col z-10 overflow-hidden select-none ${styles.container}`}
      style={{
        top: `${top}px`,
        height: `${safeHeight}px`,
        width,
        left,
      }}
    >
      <button
        type="button"
        onClick={onClick}
        aria-label={cardAriaLabel}
        className={`w-full flex-1 min-h-0 flex flex-col gap-0.5 text-left cursor-pointer transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)] focus-visible:ring-inset rounded-lg ${
          isCompact ? "px-2 py-0.5 justify-center" : "p-2"
        }`}
      >
        <div className="flex items-start justify-between gap-1 min-w-0 w-full">
          <p className={`text-xs font-semibold truncate min-w-0 ${styles.title}`}>
            {event.title || t?.calendar?.noTitle || "Không có tiêu đề"}
          </p>

          <div className="flex items-center gap-1 shrink-0">
            {isWaitlisted && (
              <span className="inline-flex items-center rounded px-1 py-0.5 text-[10px] font-bold leading-none bg-amber-100 text-[#92400E] dark:bg-amber-900/60 dark:text-amber-200">
                {formatWaitlistText(t, event.waitlistPosition)}
              </span>
            )}
            {isSavedCategory && (
              <Bookmark
                className={`w-3 h-3 shrink-0 text-[#1D4ED8] dark:text-blue-300 ${
                  event.isSaved !== false ? "fill-current" : ""
                }`}
                aria-hidden="true"
              />
            )}
            {showHigherPriorityBookmark && (
              <Bookmark
                className="w-3 h-3 shrink-0 text-[#2563EB] dark:text-blue-400 fill-current"
                aria-hidden="true"
              />
            )}
          </div>
        </div>

        {showSubtitle && (
          <p className={`text-[11px] leading-tight truncate w-full ${styles.meta}`}>
            {event.subtitle}
          </p>
        )}

        {showTime && (
          <div className={`flex items-center gap-1 text-[11px] leading-tight w-full ${styles.meta}`}>
            <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{timeRange}</span>
          </div>
        )}

        {showFormat && (
          <div className={`flex items-center gap-1 text-[11px] leading-tight w-full ${styles.meta}`}>
            {event.isOnline ? (
              <Video className="w-3 h-3 shrink-0" aria-hidden="true" />
            ) : (
              <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">{formatLabel}</span>
          </div>
        )}
      </button>

      {isLiveClass && (
        <div className="px-2 pb-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              navigate(
                `/${encodeURIComponent(getClassLanguageCode(event?.classLanguage) || "en")}/meet/class-${safeClassId}`,
              )
            }}
            className="w-full py-1 px-2 bg-white dark:bg-[#1A1A1A] border border-[var(--cath-red-accessible)] text-[var(--cath-red-accessible)] rounded-md text-[11px] font-bold hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"
          >
            {t?.calendar?.enterRoom || "Vào phòng"}
          </button>
        </div>
      )}
    </div>
  )
}

export default EventBlock
