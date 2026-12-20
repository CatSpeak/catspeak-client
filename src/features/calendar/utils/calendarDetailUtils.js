import { getAddressHref, buildAddressQuery, isUrl } from "@/shared/utils/locationLink"
import { getClassLanguageCode } from "@/shared/utils/navigation"
import { getSafeExternalHttpUrl, hasControlCharacter } from "@/shared/utils/safeUrl"
import { EVENT_TYPE_KEYS } from "../data/calendarConstants"
import { escapeHtml, resolveEventCoordinates, resolveSafeVenueText } from "./discoveryMapUtils"
import { getSafeMeetingUrl } from "./onlineEvent"
import { formatTicketPrice } from "./unifiedEventsList"

const LOCALE_MAP = { vi: "vi-VN", en: "en-US", ja: "ja-JP", zh: "zh-CN" }
const SUPPORTED_MEET_LANGS = new Set(["vi", "en", "ja", "zh"])

const makeTheme = (panelBg, panelBorder, titleText, cardBorder, accentDot, chevronClass, fallbackBg, badgeClass, isDashed = false) => ({
  panelBg: `${panelBg} dark:bg-[#1A1A1A]`,
  panelBorder,
  titleText,
  cardBg: "bg-white/90 dark:bg-[#1A1A1A]",
  cardBorder,
  accentDot,
  isDashed,
  chevronClass,
  fallbackBg,
  badgeClass,
})

const DETAIL_THEMES = {
  [EVENT_TYPE_KEYS.TEACHING_SCHEDULE]: makeTheme("bg-[#EEFCF5]", "border-emerald-200/80 dark:border-emerald-700/70", "text-[#027E47] dark:text-emerald-300", "border-emerald-200 dark:border-emerald-700/60", "bg-[#027E47]", "text-[#027E47] dark:text-emerald-300", "bg-emerald-100/80 dark:bg-emerald-950/50", "bg-emerald-100 text-[#027E47] dark:bg-emerald-950/60 dark:text-emerald-300"),
  [EVENT_TYPE_KEYS.STUDENT_SCHEDULE]: makeTheme("bg-[#EFF6FF]", "border-blue-200/80 dark:border-blue-700/70", "text-[#0E6EEC] dark:text-blue-300", "border-blue-200 dark:border-blue-700/60", "bg-[#0E6EEC]", "text-[#0E6EEC] dark:text-blue-300", "bg-blue-100/80 dark:bg-blue-950/50", "bg-blue-100 text-[#0E6EEC] dark:bg-blue-950/60 dark:text-blue-300"),
  [EVENT_TYPE_KEYS.MY_EVENT]: makeTheme("bg-[#FFEEF0]", "border-rose-200/80 dark:border-[var(--cath-primary)]", "text-[var(--cath-red-accessible)] dark:text-red-300", "border-rose-200 dark:border-[var(--cath-primary)]", "bg-[var(--cath-primary)]", "text-[var(--cath-red-accessible)] dark:text-red-300", "bg-rose-100/80 dark:bg-red-950/40", "bg-red-100 text-[var(--cath-red-accessible)] dark:bg-red-950/50 dark:text-red-300"),
  [EVENT_TYPE_KEYS.REGISTERED_EVENT]: makeTheme("bg-[#FFFBEA]", "border-amber-200/80 dark:border-amber-600/70", "text-[#92400E] dark:text-amber-300", "border-amber-200 dark:border-amber-600/60", "bg-[#EBC52F]", "text-[#92400E] dark:text-amber-300", "bg-amber-100/80 dark:bg-amber-950/40", "bg-amber-100 text-[#92400E] dark:bg-amber-950/60 dark:text-amber-200"),
  [EVENT_TYPE_KEYS.WAITLISTED_EVENT]: makeTheme("bg-[#FFFBEB]", "border-dashed border-[#D97706] dark:border-amber-500", "text-[#B45309] dark:text-amber-300", "border-dashed border-[#D97706] dark:border-amber-500", "bg-[#D97706]", "text-[#B45309] dark:text-amber-300", "bg-amber-100/80 dark:bg-amber-950/40", "bg-amber-100 text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300", true),
  [EVENT_TYPE_KEYS.SAVED_EVENT]: makeTheme("bg-[#EFF6FF]", "border-dashed border-[#2563EB] dark:border-blue-500", "text-[#1D4ED8] dark:text-blue-300", "border-dashed border-[#2563EB] dark:border-blue-500", "bg-[#2563EB]", "text-[#1D4ED8] dark:text-blue-300", "bg-blue-100/80 dark:bg-blue-950/40", "bg-blue-100 text-[#1D4ED8] dark:bg-blue-950/60 dark:text-blue-300", true),
  [EVENT_TYPE_KEYS.OTHER]: makeTheme("bg-[#F3F4F6]", "border-zinc-200 dark:border-zinc-700", "text-zinc-800 dark:text-zinc-100", "border-zinc-200 dark:border-zinc-700", "bg-[#6B7280]", "text-zinc-700 dark:text-zinc-300", "bg-zinc-100 dark:bg-zinc-800", "bg-zinc-200/80 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"),
}

const pickCal = (t) => t?.calendar ?? t ?? {}
const resolveIntlLocale = (locale) => LOCALE_MAP[locale] || locale || "vi-VN"

const parseValidDate = (value) => {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const parseLocalYmd = (dateStr) => {
  if (typeof dateStr !== "string") return null
  const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return parseValidDate(dateStr)
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return Number.isNaN(date.getTime()) ? null : date
}

const formatClock = (date, intlLocale) => {
  try {
    return new Intl.DateTimeFormat(intlLocale, { hour: "2-digit", minute: "2-digit", hour12: false })
      .format(date)
      .replace(/^24:/, "00:")
  } catch {
    return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
  }
}

export const getDetailTheme = (eventType) =>
  DETAIL_THEMES[eventType] || DETAIL_THEMES[EVENT_TYPE_KEYS.OTHER]

export const getSafeDetailMeetingUrl = (event) => getSafeMeetingUrl(event?.meetingUrl)

export const getSafeClassMeetPath = (event, locale = "en") => {
  if (event?.classId == null) return null
  const raw = String(event.classId).trim()
  if (!raw || hasControlCharacter(raw)) return null
  const mappedClassLang = getClassLanguageCode(event?.classLanguage)
  const normalizedLocale = typeof locale === "string" ? locale.trim().toLowerCase() : ""
  const langCode = mappedClassLang || (SUPPORTED_MEET_LANGS.has(normalizedLocale) ? normalizedLocale : "en")
  return `/${encodeURIComponent(langCode)}/meet/class-${encodeURIComponent(raw)}`
}

export const getValidVenueCoordinates = (event) => {
  if (!event || event.isOnline || !event.eventId) return null
  const coords = resolveEventCoordinates(event)
  if (!coords || (coords.lat === 0 && coords.lng === 0)) return null
  return coords
}

export const getDetailAddressHref = (event) => {
  if (!event || event.isOnline) return null
  const location = typeof event.location === "string" ? event.location.trim() : ""
  if (hasControlCharacter(location) || location.includes("\\") || location.startsWith("//")) {
    return null
  }
  if (!isUrl(location) && !buildAddressQuery(event).trim()) return null
  const href = getAddressHref(event)
  return href ? getSafeExternalHttpUrl(href) : null
}

export const formatDetailTimeRange = (event, locale) => {
  const start = parseValidDate(event?.startTime)
  if (!start) return ""
  const intlLocale = resolveIntlLocale(locale)
  const startStr = formatClock(start, intlLocale)
  const end = parseValidDate(event?.endTime)
  return end ? `${startStr} - ${formatClock(end, intlLocale)}` : startStr
}

export const formatDetailDate = (event, locale) => {
  const start = parseValidDate(event?.startTime)
  if (!start) return ""
  try {
    return new Intl.DateTimeFormat(resolveIntlLocale(locale), {
      weekday: "short", day: "2-digit", month: "2-digit", year: "numeric",
    }).format(start)
  } catch {
    return start.toLocaleDateString()
  }
}

export const formatDetailCapacity = (event, t) => {
  const cal = pickCal(t)
  const rawReg = Number(event?.registeredCount ?? event?.currentParticipants ?? 0)
  const registered = Number.isFinite(rawReg) && rawReg >= 0 ? rawReg : 0
  const rawMax = event?.maxParticipants
  const max = rawMax != null && rawMax !== "" ? Number(rawMax) : NaN
  if (Number.isFinite(max) && max > 0) return { primary: `${registered}/${max}`, secondary: null }
  return {
    primary: String(registered),
    secondary: cal.workspaceDetailUnlimited || cal.workspaceUnlimited || "Không giới hạn",
  }
}

export const formatDetailPrice = (event, t) => formatTicketPrice(event?.ticketPrice, pickCal(t))

export const isRecurringSingleOccurrence = (event) =>
  Boolean(
    event &&
      !event.isRecurringGroup &&
      (event.isRecurring ||
        event.recurringEventId ||
        (Array.isArray(event.subOccurrences) &&
          event.subOccurrences.length > 0 &&
          event.occurrenceId != null)),
  )

export const getDetailActions = (event) => {
  if (!event || typeof event !== "object") {
    return {
      isEvent: false, isOwned: false, isDraft: false, isRegistered: false, isWaitlisted: false,
      isSavedOnly: false, isClassSession: false, canEdit: false, canContinueDraft: false,
      canViewRegistrations: false, canShare: false, canCancelOccurrenceOrDelete: false,
      canCancelRegistration: false, canJoinOnline: false, canToggleBookmark: false,
      canViewFull: false, canEnterRoom: false,
    }
  }
  const { eventType, source } = event
  const isClassSession =
    eventType === EVENT_TYPE_KEYS.TEACHING_SCHEDULE || eventType === EVENT_TYPE_KEYS.STUDENT_SCHEDULE
  const isDraft = Boolean(event.isDraft)
  const isOwned = !isClassSession && (eventType === EVENT_TYPE_KEYS.MY_EVENT || source === "owned")
  const isWaitlisted =
    !isClassSession && !isOwned &&
    (eventType === EVENT_TYPE_KEYS.WAITLISTED_EVENT ||
      source === "waitlisted" ||
      String(event.registrationStatus || "").toUpperCase() === "WAITLISTED")
  const isRegistered =
    !isClassSession && !isOwned && !isWaitlisted &&
    (eventType === EVENT_TYPE_KEYS.REGISTERED_EVENT || source === "registered")
  const isSavedOnly =
    !isClassSession && !isOwned && !isRegistered && !isWaitlisted &&
    (eventType === EVENT_TYPE_KEYS.SAVED_EVENT || source === "saved")
  const isEvent = !isClassSession && (isOwned || isRegistered || isWaitlisted || isSavedOnly || Boolean(event.eventId))
  const occId = event.occurrenceId ?? event.id
  const primaryId = event.eventId ?? occId

  return {
    isEvent, isOwned, isDraft, isRegistered, isWaitlisted, isSavedOnly, isClassSession,
    canEdit: isOwned && !isDraft,
    canContinueDraft: isDraft,
    canViewRegistrations: isOwned && !isDraft && Boolean(occId),
    canShare: isEvent && !isDraft && !event.isCancelled && Boolean(primaryId),
    canCancelOccurrenceOrDelete: isOwned,
    canCancelRegistration: (isRegistered || isWaitlisted) && !event.isCancelled,
    canJoinOnline: Boolean(event.isOnline && getSafeDetailMeetingUrl(event)) && !isDraft && !event.isCancelled,
    canToggleBookmark: isEvent && !isDraft,
    canViewFull: isEvent && !isDraft && Boolean(primaryId),
    canEnterRoom: isClassSession && Boolean(getSafeClassMeetPath(event)),
  }
}

export const buildDayListDateLabel = (dateStr, locale, t) => {
  const date = parseLocalYmd(dateStr)
  if (!date) return ""
  const cal = pickCal(t)
  let formatted = ""
  try {
    formatted = new Intl.DateTimeFormat(resolveIntlLocale(locale), {
      weekday: "short", day: "2-digit", month: "2-digit", year: "numeric",
    }).format(date)
  } catch {
    formatted = date.toLocaleDateString()
  }
  return (cal.workspaceDayListTitle || "Lịch ngày {{date}}").replace(/\{\{?date\}?\}/g, formatted)
}

export const filterEventsForDate = (events, dateStr) => {
  if (!Array.isArray(events) || !dateStr) return []
  const dayStart = parseLocalYmd(dateStr)
  if (!dayStart) return []
  const dayStartMs = new Date(dayStart.getFullYear(), dayStart.getMonth(), dayStart.getDate()).getTime()
  const dayEndMs = new Date(dayStart.getFullYear(), dayStart.getMonth(), dayStart.getDate() + 1).getTime()

  return events
    .filter((ev) => {
      const start = parseValidDate(ev?.startTime)
      if (!start) return false
      const startMs = start.getTime()
      const end = parseValidDate(ev?.endTime)
      if (end && end.getTime() > startMs) return startMs < dayEndMs && end.getTime() > dayStartMs
      return startMs >= dayStartMs && startMs < dayEndMs
    })
    .sort((a, b) => {
      const diff = new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
      return diff !== 0 ? diff : String(a?.title || "").localeCompare(String(b?.title || ""))
    })
}

export const VENUE_PIN_SVG_HTML =
  '<svg width="32" height="40" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
  '<path d="M16 1C8.268 1 2 7.268 2 15c0 10.5 14 23 14 23s14-12.5 14-23C30 7.268 23.732 1 16 1Z" fill="#990011" stroke="#FFFFFF" stroke-width="2"/>' +
  '<circle cx="16" cy="15" r="5" fill="#FFFFFF"/></svg>'

export const formatVenuePopupHtml = (title = "", address = "") =>
  `<div style="min-width:160px;font-family:inherit;">` +
  `<div style="font-weight:700;font-size:13px;color:#111827;">${escapeHtml(title)}</div>` +
  (address ? `<div style="margin-top:4px;font-size:12px;color:#4b5563;">${escapeHtml(address)}</div>` : "") +
  `</div>`

export const buildVenuePopupHtml = (event, fallbackTitle = "") =>
  formatVenuePopupHtml(event?.title || fallbackTitle || "", resolveSafeVenueText(event))

