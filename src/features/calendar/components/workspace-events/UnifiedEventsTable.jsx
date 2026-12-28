import React, { memo, useState } from "react"
import { Bookmark, Calendar as CalendarIcon, ChevronDown, Clock, MapPin, Repeat, Video } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"
import { getSafeMeetingUrl } from "../../utils/onlineEvent"
import { formatTicketPrice, getRowAccentType, resolveEventStatus } from "../../utils/unifiedEventsList"
import RowActionsMenu from "./RowActionsMenu"
import {
  DesktopSubRow,
  FOCUS_RING,
  MobileSubRow,
  RegistrationsCell,
  StatusBadge,
} from "./UnifiedEventSubRow"

const LOCALE_MAP = { vi: "vi-VN", en: "en-US", zh: "zh-CN", ja: "ja-JP" }

const ACCENT_CLASSES = {
  owned: "bg-[var(--cath-primary)]",
  registered: "bg-amber-400 dark:bg-amber-500",
  waitlisted: "border-l-2 border-dashed border-amber-500 bg-transparent",
  saved: "bg-blue-600 dark:bg-blue-400",
}

const MONTH_COLORS = {
  owned: "text-[var(--cath-red-accessible)]",
  registered: "text-amber-700 dark:text-amber-400",
  waitlisted: "text-amber-700 dark:text-amber-400",
  saved: "text-blue-700 dark:text-blue-400",
}

const safeFormat = (iso, locale, timeZone, options) => {
  if (!iso) return ""
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  try {
    return new Intl.DateTimeFormat(locale, { ...options, ...(timeZone ? { timeZone } : {}) }).format(d)
  } catch {
    return new Intl.DateTimeFormat(locale, options).format(d)
  }
}

const getRowKey = (item, idx) => `${item?.source || "row"}-${item?.occurrenceId ?? item?.eventId ?? item?.id ?? idx}`

const UnifiedEventsTable = memo(function UnifiedEventsTable({
  items = [],
  cal = {},
  language = "vi",
  isTeacher = false,
  getIsSaved,
  isBookmarkPending,
  onToggleBookmark,
  onOpenDetail,
  onEdit,
  onDeleteEvent,
  onDeleteDraft,
  onCancelOccurrence,
  onCancelRegistration,
  onViewRegistrations,
  onShare,
}) {
  const { language: appLanguage } = useLanguage()
  const { userTimeZone, locale: tzLocale, formatTime } = useTimezone()
  const [expandedKeys, setExpandedKeys] = useState(() => new Set())
  const [failedThumbs, setFailedThumbs] = useState(() => new Set())
  const [now] = useState(() => Date.now())

  const resolvedLocale = LOCALE_MAP[language || appLanguage] || tzLocale || "vi-VN"

  const toggleExpand = (key) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const formatFullDateTime = (startIso, endIso) => {
    const startStr = safeFormat(startIso, resolvedLocale, userTimeZone, {
      weekday: "short", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false,
    })
    if (!startStr) return "—"
    if (!endIso) return startStr
    const endClock = formatTime
      ? formatTime(endIso)
      : safeFormat(endIso, resolvedLocale, userTimeZone, { hour: "2-digit", minute: "2-digit", hour12: false })
    return endClock ? `${startStr} – ${endClock}` : startStr
  }

  const resolveSaved = (item) => (typeof getIsSaved === "function" ? Boolean(getIsSaved(item)) : Boolean(item?.isSaved))
  const resolveBusy = (item) =>
    typeof isBookmarkPending === "function" ? Boolean(isBookmarkPending(item)) : Boolean(isBookmarkPending)

  const renderEventInfo = (item, rowKey, isExpanded) => {
    const accent = getRowAccentType(item)
    const saved = resolveSaved(item)
    const bookmarkBusy = resolveBusy(item)
    const safeThumb = getSafeMediaUrl(item?.thumbnailUrl)
    const showThumb = Boolean(safeThumb) && !failedThumbs.has(safeThumb)
    const monthLabel = safeFormat(item?.startTime, resolvedLocale, userTimeZone, { month: "short" }).toUpperCase()
    const dayLabel = safeFormat(item?.startTime, resolvedLocale, userTimeZone, { day: "2-digit" })
    const subOccs = Array.isArray(item?.subOccurrences) ? item.subOccurrences : []
    const isRecurring = Boolean(item?.isRecurringGroup && subOccs.length > 0)
    const isOnline = Boolean(item?.isOnline ?? subOccs[0]?.isOnline)
    const rawLocation = item?.location ?? subOccs[0]?.location
    const safeMeetingUrl = isOnline ? getSafeMeetingUrl(rawLocation) : null
    const offlineAddress = !isOnline ? [rawLocation, item?.cityName, item?.countryName].filter(Boolean).join(", ") : ""
    const title = item?.title || cal.noTitle || "Chưa có tiêu đề"
    const expandAria = (
      isExpanded ? cal.workspaceCollapseSeriesAria || "Thu gọn chuỗi {{title}}" : cal.workspaceExpandSeriesAria || "Mở rộng chuỗi {{title}}"
    ).replace("{{title}}", title)

    return (
      <div className="flex items-start gap-2.5 sm:gap-3 min-w-0">
        <div className={`w-1 rounded-full self-stretch shrink-0 ${ACCENT_CLASSES[accent] || ACCENT_CLASSES.owned}`} aria-hidden="true" />
        <div className="min-w-[52px] shrink-0 flex flex-col items-center justify-center text-center pt-0.5">
          <span className={`text-[10px] font-bold tracking-wide leading-tight whitespace-nowrap ${MONTH_COLORS[accent] || MONTH_COLORS.owned}`}>
            {monthLabel || "--"}
          </span>
          <span className="text-lg font-extrabold text-zinc-900 dark:text-zinc-50 leading-tight">{dayLabel || "--"}</span>
        </div>

        <div className="hidden sm:flex w-[88px] h-[58px] lg:w-[68px] lg:h-[46px] xl:w-[88px] xl:h-[58px] rounded-lg overflow-hidden shrink-0 bg-zinc-100 dark:bg-zinc-800 items-center justify-center">
          {showThumb ? (
            <img
              src={safeThumb}
              alt={title}
              onError={() =>
                setFailedThumbs((prev) => {
                  if (prev.has(safeThumb)) return prev
                  const next = new Set(prev)
                  next.add(safeThumb)
                  return next
                })
              }
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-red-50 dark:bg-red-950/30">
              <CalendarIcon className="w-5 h-5 text-[var(--cath-red-accessible)]" aria-hidden="true" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 flex flex-col gap-1">
          <div className="flex items-start gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => onOpenDetail?.(item)}
              className={`text-left font-semibold text-sm sm:text-base text-zinc-900 dark:text-zinc-50 hover:text-[var(--cath-red-accessible)] hover:underline rounded line-clamp-2 break-words ${FOCUS_RING}`}
            >
              {title}
            </button>
            {saved && (
              <button
                type="button"
                disabled={bookmarkBusy}
                onClick={() => onToggleBookmark?.(item)}
                aria-label={cal.workspaceBookmarkRemove || "Bỏ lưu sự kiện"}
                className={`min-h-[44px] min-w-[44px] lg:min-h-[32px] lg:min-w-[32px] inline-flex items-center justify-center rounded-lg text-[var(--cath-red-accessible)] hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50 ${FOCUS_RING}`}
              >
                <Bookmark className="w-4 h-4 fill-current" aria-hidden="true" />
              </button>
            )}
            {isRecurring && (
              <button
                type="button"
                aria-expanded={isExpanded}
                aria-label={expandAria}
                onClick={() => toggleExpand(rowKey)}
                className={`min-h-[44px] lg:min-h-[32px] px-2.5 py-0.5 rounded-full inline-flex shrink-0 whitespace-nowrap items-center gap-1 text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 ${FOCUS_RING}`}
              >
                <Repeat className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{(cal.workspaceRecurringBadge || "Lặp lại · {{count}} buổi").replace("{{count}}", String(subOccs.length))}</span>
                <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${isExpanded ? "rotate-180" : ""}`} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-400 min-w-0">
            {isOnline ? <Video className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> : <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
            <span className="shrink-0 font-medium">
              {isOnline ? cal.workspaceFilterOnline || "Trực tuyến" : cal.discovery?.format?.inPerson || "Trực tiếp"}
            </span>
            {isOnline && safeMeetingUrl ? (
              <a
                href={safeMeetingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`truncate text-[var(--cath-red-accessible)] hover:underline rounded ${FOCUS_RING}`}
              >
                {safeMeetingUrl}
              </a>
            ) : !isOnline && offlineAddress ? (
              <span className="truncate">{offlineAddress}</span>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 min-w-0">
            <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{formatFullDateTime(item?.startTime, item?.endTime)}</span>
          </div>
        </div>
      </div>
    )
  }

  const renderMenu = (item) => (
    <RowActionsMenu
      item={item}
      cal={cal}
      isTeacher={isTeacher}
      isSaved={resolveSaved(item)}
      isBookmarkPending={resolveBusy(item)}
      onOpenDetail={onOpenDetail}
      onEdit={onEdit}
      onDeleteEvent={onDeleteEvent}
      onDeleteDraft={onDeleteDraft}
      onCancelOccurrence={onCancelOccurrence}
      onCancelRegistration={onCancelRegistration}
      onViewRegistrations={onViewRegistrations}
      onShare={onShare}
      onToggleBookmark={onToggleBookmark}
    />
  )

  return (
    <div className="bg-white dark:bg-[#1A1A1A] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-sm overflow-hidden">
      <div className="hidden lg:block">
        <table className="table-fixed w-full border-collapse text-left">
          <thead>
            <tr className="bg-[#F6F6F6] dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-xs font-semibold uppercase tracking-wide text-zinc-600 dark:text-zinc-300">
              <th scope="col" className="py-3.5 pl-4 pr-3 w-auto min-w-0">{cal.workspaceColEventName || "Tên sự kiện"}</th>
              <th scope="col" className="py-3.5 px-3 w-[14%] whitespace-nowrap">{cal.workspaceColPrice || "Giá vé"}</th>
              <th scope="col" className="py-3.5 px-3 w-[16%] whitespace-nowrap">{cal.workspaceColRegistrations || "Số người đăng ký"}</th>
              <th scope="col" className="py-3.5 px-3 w-[19%] whitespace-nowrap">{cal.workspaceColStatus || "Trạng thái"}</th>
              <th scope="col" className="py-3.5 pl-1 pr-2 text-right w-[56px]">
                <span className="sr-only">{cal.workspaceColActions || "Thao tác"}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {items.map((item, idx) => {
              const rowKey = getRowKey(item, idx)
              const status = resolveEventStatus(item, now)
              const subOccs = Array.isArray(item?.subOccurrences) ? item.subOccurrences : []
              const isExpanded = Boolean(item?.isRecurringGroup && subOccs.length > 0 && expandedKeys.has(rowKey))

              return (
                <React.Fragment key={rowKey}>
                  <tr className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40 transition-colors">
                    <td className="py-4 pl-4 pr-3 align-top min-w-0">{renderEventInfo(item, rowKey, isExpanded)}</td>
                    <td className="py-4 px-3 align-middle text-sm font-medium text-zinc-800 dark:text-zinc-100 whitespace-nowrap">
                      {formatTicketPrice(item?.ticketPrice, cal)}
                    </td>
                    <td className="py-4 px-3 align-middle"><RegistrationsCell item={item} cal={cal} /></td>
                    <td className="py-4 px-3 align-middle"><StatusBadge status={status} item={item} cal={cal} /></td>
                    <td className="py-4 pl-1 pr-2 align-middle text-right">{renderMenu(item)}</td>
                  </tr>
                  {isExpanded &&
                    subOccs.map((occ, occIdx) => {
                      const occStatus = resolveEventStatus({ ...item, ...occ, isRecurringGroup: false, subOccurrences: [] }, now)
                      return (
                        <DesktopSubRow
                          key={`${rowKey}-occ-${occ?.id ?? occIdx}`}
                          occ={occ}
                          parentItem={item}
                          occStatus={occStatus}
                          cal={cal}
                          formattedDateTime={formatFullDateTime(occ?.startTime, occ?.endTime)}
                          onViewRegistrations={onViewRegistrations}
                          onCancelOccurrence={onCancelOccurrence}
                          onOpenDetail={onOpenDetail}
                        />
                      )
                    })}
                </React.Fragment>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="lg:hidden divide-y divide-zinc-200 dark:divide-zinc-800">
        {items.map((item, idx) => {
          const rowKey = getRowKey(item, idx)
          const status = resolveEventStatus(item, now)
          const subOccs = Array.isArray(item?.subOccurrences) ? item.subOccurrences : []
          const isExpanded = Boolean(item?.isRecurringGroup && subOccs.length > 0 && expandedKeys.has(rowKey))

          return (
            <div key={rowKey} className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">{renderEventInfo(item, rowKey, isExpanded)}</div>
                <div className="shrink-0 -mr-2">{renderMenu(item)}</div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pl-4 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={status} item={item} cal={cal} />
                  <span className="text-sm font-medium text-zinc-800 dark:text-zinc-100 whitespace-nowrap">
                    {formatTicketPrice(item?.ticketPrice, cal)}
                  </span>
                </div>
                <RegistrationsCell item={item} cal={cal} />
              </div>

              {isExpanded && (
                <div className="ml-4 pl-3 border-l-2 border-zinc-200 dark:border-zinc-700 space-y-2.5 pt-1">
                  {subOccs.map((occ, occIdx) => {
                    const occStatus = resolveEventStatus({ ...item, ...occ, isRecurringGroup: false, subOccurrences: [] }, now)
                    return (
                      <MobileSubRow
                        key={`${rowKey}-m-occ-${occ?.id ?? occIdx}`}
                        occ={occ}
                        parentItem={item}
                        occStatus={occStatus}
                        cal={cal}
                        formattedDateTime={formatFullDateTime(occ?.startTime, occ?.endTime)}
                        onViewRegistrations={onViewRegistrations}
                        onCancelOccurrence={onCancelOccurrence}
                        onOpenDetail={onOpenDetail}
                      />
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="border-t border-zinc-200 dark:border-zinc-800 px-4 py-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-zinc-600 dark:text-zinc-300">
        {[
          ...(isTeacher
            ? [{ cls: "rounded-full bg-[var(--cath-primary)]", label: cal.workspaceLegendOwned || "Sự kiện của tôi" }]
            : []),
          { cls: "rounded-full bg-amber-400 dark:bg-amber-500", label: cal.workspaceLegendRegistered || "Sự kiện đã đăng ký" },
          { cls: "rounded-sm border border-dashed border-amber-500", label: cal.workspaceLegendWaitlisted || "Danh sách chờ" },
          { cls: "rounded-full bg-blue-600 dark:bg-blue-400", label: cal.workspaceLegendSaved || "Đã lưu (chưa đăng ký)" },
        ].map((leg) => (
          <span key={leg.label} className="inline-flex items-center gap-2">
            <span className={`w-2.5 h-2.5 ${leg.cls}`} aria-hidden="true" />
            {leg.label}
          </span>
        ))}
      </div>
    </div>
  )
})

export default UnifiedEventsTable
