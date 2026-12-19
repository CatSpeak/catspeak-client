import React, { memo, useMemo, useState } from "react"
import dayjs from "dayjs"
import {
  CalendarDays,
  ChevronDown,
  Clock,
  Eye,
  MapPin,
  Ticket,
  Users,
  Video,
  XCircle,
} from "lucide-react"

import { useTimezone } from "@/shared/hooks/useTimezone"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"
import { useAuth } from "@/features/auth/hooks/useAuth"

import CommunityBadge from "../CommunityBadge"
import LocationLink from "../LocationLink"
import SharePopover from "../EventDetailModal/SharePopover"
import CancelRegistrationModal from "./CancelRegistrationModal"
import { formatLocation } from "../../utils/eventFormatters"
import { getIsCreator } from "../../utils/eventPermissions"
import { isValidMeetingUrl } from "../../utils/onlineEvent"

const PILL_BASE =
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border border-transparent"

const RegisteredEventCard = memo(function RegisteredEventCard({
  event,
  cal = {},
  onViewDetails,
}) {
  const { formatDateTime, formatDateMonth } = useTimezone()
  const { user } = useAuth()
  const [expanded, setExpanded] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [failedThumbnailUrl, setFailedThumbnailUrl] = useState(null)
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null)

  const isRecurring =
    Boolean(event.isRecurringGroup) &&
    Array.isArray(event.subOccurrences) &&
    event.subOccurrences.length > 0
  const subOccurrences = isRecurring ? event.subOccurrences : []

  const start = event.startTime ? dayjs(event.startTime) : null
  const end = event.endTime ? dayjs(event.endTime) : null
  const now = dayjs()
  const isPast = end
    ? end.isBefore(now)
    : start
      ? start.isBefore(now)
      : false
  const isLive = Boolean(
    start && end && !start.isAfter(now) && !end.isBefore(now),
  )

  const isWaitlisted = event.registrationStatus === "WAITLISTED"
  const waitlistPosition = event.waitlistPosition

  const safeThumbnailUrl = getSafeMediaUrl(event.thumbnailUrl)
  const thumbnailError =
    Boolean(safeThumbnailUrl) && failedThumbnailUrl === safeThumbnailUrl
  const safeAvatarUrl = getSafeMediaUrl(event.creatorAvatarUrl)
  const avatarError =
    Boolean(safeAvatarUrl) && failedAvatarUrl === safeAvatarUrl

  const isOnline = Boolean(event.isOnline)
  const meetingUrl =
    isOnline && isValidMeetingUrl(event.location)
      ? String(event.location).trim()
      : null

  const locationText = isOnline
    ? null
    : formatLocation(event.location, event.cityName, event.countryName) ||
      event.location ||
      null

  const ticketPrice = Number(event.ticketPrice) || 0
  const startLabel = event.startTime ? formatDateTime(event.startTime) : null
  const endLabel = event.endTime ? formatDateTime(event.endTime) : null
  const dateBadge = event.startTime ? formatDateMonth(event.startTime, "") : ""
  const dayBadge = start ? start.format("DD") : "--"

  const creatorInitial = (event.creatorName || "?").trim().charAt(0).toUpperCase()

  const eventId = event.eventId ?? event.recurringEventId ?? event.id
  const occurrenceId = isRecurring
    ? event.subOccurrences[0]?.id
    : event.occurrenceId ?? event.id
  const isCreator = getIsCreator(user, event)

  const copy = useMemo(
    () => ({
      live: cal.workspaceLive || "Đang diễn ra",
      confirmed: cal.workspaceConfirmed || "Đã xác nhận",
      waitlisted: cal.workspaceStatWaitlisted || "Danh sách chờ",
      online: cal.online || "Trực tuyến",
      offline: cal.offline || "Ngoại tuyến",
      recurring: cal.recurring || "Lặp lại",
      past: cal.workspacePast || "Đã qua",
      viewDetails: cal.workspaceViewDetails || "Xem chi tiết",
      joinOnline: cal.workspaceJoinOnline || "Tham gia trực tuyến",
      viewOccurrences: cal.workspaceViewOccurrences || "Xem {{count}} buổi",
      collapse: cal.workspaceCollapseOccurrences || "Thu gọn",
      cancel: cal.workspaceCancelRegistration || "Hủy đăng ký",
      free: cal.free || "Miễn phí",
      share: cal.share || "Chia sẻ",
      creator: cal.postedBy || "Được tạo bởi",
      time: cal.time || "Thời gian",
      location: cal.location || "Địa điểm",
    }),
    [cal],
  )

  const recurringLabel = (cal.workspaceRecurringBadge || "Lặp lại · {{count}} buổi")
    .replace("{{count}}", String(subOccurrences.length))
  const waitlistLabel = (
    cal.workspaceWaitlistedBadge || "Danh sách chờ #{{position}}"
  ).replace("{{position}}", String(waitlistPosition ?? ""))

  return (
    <article className="flex min-w-0 flex-col rounded-2xl border border-border bg-white p-4 shadow-sm transition-shadow hover:shadow-md motion-reduce:transition-none dark:border-[#3F3F3F] dark:bg-[#1A1A1A] sm:p-5">
      <div className="flex min-w-0 items-start gap-3">
        {/* Date badge / thumbnail */}
        <div
          className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gray-100 dark:bg-[#272727]"
          style={{
            backgroundColor:
              safeThumbnailUrl && !thumbnailError
                ? "transparent"
                : event.color || "#990011",
          }}
        >
          {safeThumbnailUrl && !thumbnailError ? (
            <img
              src={safeThumbnailUrl}
              alt={event.title || ""}
              onError={() => setFailedThumbnailUrl(safeThumbnailUrl)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-white">
              <span className="text-lg font-extrabold leading-none">
                {dayBadge}
              </span>
              {dateBadge ? (
                <span className="mt-0.5 text-[10px] font-semibold uppercase leading-none">
                  {dateBadge}
                </span>
              ) : null}
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <button
            type="button"
            onClick={() => onViewDetails?.(event)}
            className="line-clamp-2 text-left text-base font-semibold text-gray-900 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:text-white dark:focus-visible:ring-[#FF6B6B]"
          >
            {event.title || cal.noTitle || "Sự kiện"}
          </button>

          {/* Status pills */}
          <div className="flex flex-wrap items-center gap-2">
            {isLive && (
              <span
                className={`${PILL_BASE} bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-400`}
              >
                <span
                  className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-green-600 motion-reduce:animate-none dark:bg-green-400"
                  aria-hidden="true"
                />
                {copy.live}
              </span>
            )}

            {isWaitlisted ? (
              <span
                className={`${PILL_BASE} bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300`}
              >
                {waitlistLabel}
              </span>
            ) : (
              <span
                className={`${PILL_BASE} bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300`}
              >
                {copy.confirmed}
              </span>
            )}

            <span
              className={`${PILL_BASE} ${
                isOnline
                  ? "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"
                  : "bg-gray-100 text-gray-600 dark:bg-[#272727] dark:text-neutral-300"
              }`}
            >
              {isOnline ? copy.online : copy.offline}
            </span>

            {isRecurring && (
              <span
                className={`${PILL_BASE} bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-300`}
              >
                {recurringLabel}
              </span>
            )}

            {isPast && (
              <span
                className={`${PILL_BASE} bg-gray-100 text-gray-500 dark:bg-[#272727] dark:text-neutral-400`}
              >
                {copy.past}
              </span>
            )}

            <CommunityBadge languageCommunity={event.languageCommunity} />
          </div>

          {/* Creator */}
          {event.creatorName && (
            <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-gray-500 dark:text-neutral-400">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#990011]/10 text-[10px] font-bold text-[#990011] dark:bg-red-950/40 dark:text-red-300">
                {safeAvatarUrl && !avatarError ? (
                  <img
                    src={safeAvatarUrl}
                    alt=""
                    onError={() => setFailedAvatarUrl(safeAvatarUrl)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  creatorInitial
                )}
              </span>
              <span className="truncate">{event.creatorName}</span>
            </div>
          )}

          {/* Time */}
          {(startLabel || endLabel) && (
            <div className="flex min-w-0 items-center gap-1.5 text-xs text-gray-500 dark:text-neutral-400 sm:text-sm">
              <Clock size={13} className="shrink-0" aria-hidden="true" />
              <span className="truncate">
                {startLabel || "--:--"}
                {endLabel ? ` – ${endLabel}` : ""}
              </span>
            </div>
          )}

          {/* Location */}
          <div className="flex min-w-0 items-center gap-1.5 text-xs text-gray-500 dark:text-neutral-400 sm:text-sm">
            <MapPin size={13} className="shrink-0" aria-hidden="true" />
            {isOnline ? (
              <span className="truncate">{copy.online}</span>
            ) : locationText ? (
              <LocationLink
                ev={event}
                className="truncate text-left text-[#990011] hover:underline dark:text-red-400"
              >
                {locationText}
              </LocationLink>
            ) : (
              <span className="truncate italic text-gray-400 dark:text-neutral-500">
                {copy.location}
              </span>
            )}
          </div>

          {/* Price */}
          <div className="flex min-w-0 items-center gap-1.5 text-xs text-gray-500 dark:text-neutral-400 sm:text-sm">
            <Ticket size={13} className="shrink-0" aria-hidden="true" />
            <span className="truncate">
              {ticketPrice > 0
                ? `${ticketPrice.toLocaleString("vi-VN")}đ`
                : copy.free}
            </span>
          </div>
        </div>
      </div>

      {/* Recurring sub-occurrences */}
      {isRecurring && (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-[#990011] transition-colors hover:bg-red-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:text-[#FF7A8A] dark:hover:bg-red-950/30 dark:focus-visible:ring-[#FF6B6B] sm:min-h-0 sm:py-1"
          >
            <CalendarDays size={14} aria-hidden="true" />
            {expanded
              ? copy.collapse
              : copy.viewOccurrences.replace(
                  "{{count}}",
                  String(subOccurrences.length),
                )}
            <ChevronDown
              size={14}
              aria-hidden="true"
              className={`transition-transform motion-reduce:transition-none ${
                expanded ? "rotate-180" : ""
              }`}
            />
          </button>

          {expanded && (
            <ul className="mt-2 flex flex-col gap-1.5 rounded-xl bg-gray-50 p-2 dark:bg-[#242424]">
              {subOccurrences.map((sub) => (
                <li
                  key={sub.id ?? sub.startTime}
                  className="flex min-w-0 items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs text-gray-600 dark:text-neutral-300"
                >
                  <span className="min-w-0 truncate">
                    {sub.startTime ? formatDateTime(sub.startTime) : ""}
                    {!sub.isOnline && sub.location
                      ? ` · ${sub.location}`
                      : ""}
                  </span>
                  <Users
                    size={13}
                    className="shrink-0 text-gray-400 dark:text-neutral-500"
                    aria-hidden="true"
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3 dark:border-[#3F3F3F]">
        <button
          type="button"
          onClick={() => onViewDetails?.(event)}
          className="inline-flex min-h-[44px] flex-1 basis-40 items-center justify-center gap-1.5 rounded-xl bg-primaryBg px-3 text-xs font-medium text-gray-700 transition-colors hover:text-blue-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:bg-[#272727] dark:text-neutral-200 dark:hover:text-blue-400 dark:focus-visible:ring-[#FF6B6B] motion-reduce:transition-none"
        >
          <Eye size={14} className="shrink-0" aria-hidden="true" />
          <span className="truncate">{copy.viewDetails}</span>
        </button>

        {meetingUrl && (
          <a
            href={meetingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] flex-1 basis-40 items-center justify-center gap-1.5 rounded-xl bg-[#990011] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#80000e] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:bg-[#b20a1c] dark:hover:bg-[#c9182b] dark:focus-visible:ring-[#FF6B6B] motion-reduce:transition-none"
          >
            <Video size={14} className="shrink-0" aria-hidden="true" />
            <span className="truncate">{copy.joinOnline}</span>
          </a>
        )}

        <div className="relative flex min-h-[44px] flex-1 basis-32 [&_button]:min-h-[44px]">
          <SharePopover
            eventId={eventId}
            occurrenceId={occurrenceId}
            visibilityScope={event.visibilityScope}
            isCreator={isCreator}
            languageCommunity={event.languageCommunity}
            variant="action"
            label={copy.share}
          />
        </div>

        {!isPast && (
          <button
            type="button"
            onClick={() => setCancelOpen(true)}
            className="inline-flex min-h-[44px] flex-1 basis-36 items-center justify-center gap-1.5 rounded-xl border border-red-200 px-3 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/30 dark:focus-visible:ring-[#FF6B6B] motion-reduce:transition-none"
          >
            <XCircle size={14} className="shrink-0" aria-hidden="true" />
            <span className="truncate">{copy.cancel}</span>
          </button>
        )}
      </div>

      <CancelRegistrationModal
        open={cancelOpen}
        event={event}
        cal={cal}
        onClose={() => setCancelOpen(false)}
      />
    </article>
  )
})

export default RegisteredEventCard
