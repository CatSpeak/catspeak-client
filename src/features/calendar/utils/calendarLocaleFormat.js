import { ensureDate } from "@/shared/utils/dateUtils"

const pad2 = (value) => String(value).padStart(2, "0")

const capitalize = (value) =>
  value ? value.charAt(0).toUpperCase() + value.slice(1) : value

const EN_MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]

const safeIntl = (locale, options) => {
  try {
    return new Intl.DateTimeFormat(locale, options)
  } catch {
    return null
  }
}

export const formatCalendarMonthTitle = (dayjsDate, language, cal = {}) => {
  if (!dayjsDate) return ""
  const month = dayjsDate.month() + 1
  const year = dayjsDate.year()

  switch (language) {
    case "en":
      return `${dayjsDate.locale("en").format("MMMM")} ${year}`
    case "zh":
    case "ja":
      return `${year}年${month}月`
    case "vi":
    default:
      return `Tháng ${month} ${year}`
  }
}

export const formatMonthScheduleHeading = (monthNum, language, cal = {}) => {
  switch (language) {
    case "en":
      return `Event schedule for month ${monthNum}`
    case "zh":
      return `${monthNum}月活动日程`
    case "ja":
      return `${monthNum}月のイベントスケジュール`
    case "vi":
    default:
      return `Lịch trình sự kiện tháng ${monthNum}`
  }
}

export const formatMonthDayRowLabel = (day, language, cal = {}) => {
  switch (language) {
    case "en":
      return `Day ${pad2(day)}`
    case "zh":
    case "ja":
      return `${day}日`
    case "vi":
    default:
      return `Ngày ${pad2(day)}`
  }
}

export const formatDayHeaderLabel = (dayjsDate, language) => {
  if (!dayjsDate) return ""
  const date = dayjsDate.toDate()

  switch (language) {
    case "en": {
      const formatter = safeIntl("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      })
      return formatter ? formatter.format(date) : ""
    }
    case "zh": {
      const weekdayFormatter = safeIntl("zh-CN", { weekday: "short" })
      const weekday = weekdayFormatter ? weekdayFormatter.format(date) : ""
      return `${dayjsDate.month() + 1}月${dayjsDate.date()}日 ${weekday}`
    }
    case "ja": {
      const weekdayFormatter = safeIntl("ja-JP", { weekday: "short" })
      const weekday = weekdayFormatter ? weekdayFormatter.format(date) : ""
      return `${dayjsDate.month() + 1}月${dayjsDate.date()}日(${weekday})`
    }
    case "vi":
    default: {
      const weekdayFormatter = safeIntl("vi-VN", { weekday: "long" })
      const weekday = weekdayFormatter
        ? capitalize(weekdayFormatter.format(date))
        : ""
      return `${weekday}, ${pad2(dayjsDate.date())}/${pad2(dayjsDate.month() + 1)}`
    }
  }
}

export const formatEventDateTimeLocalized = (isoDate, timeZone, language) => {
  if (!isoDate) return ""
  const date = ensureDate(isoDate)
  if (!date) return ""

  const partsOptions = {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }

  const buildParts = (locale, timeZoneOption) => {
    const formatter = safeIntl(locale, {
      ...partsOptions,
      ...(timeZoneOption ? { timeZone: timeZoneOption } : {}),
    })
    if (!formatter) return null
    return formatter.formatToParts(date).reduce((acc, part) => {
      acc[part.type] = part.value
      return acc
    }, {})
  }

  let parts = timeZone ? buildParts("en-US", timeZone) : null
  if (!parts) parts = buildParts("en-US")
  if (!parts) return ""

  const hour = pad2(Number(parts.hour) % 24)
  const minute = pad2(Number(parts.minute))
  const day = pad2(Number(parts.day))
  const month = pad2(Number(parts.month))
  const year = parts.year

  switch (language) {
    case "en": {
      const monthName = EN_MONTHS_SHORT[Number(month) - 1] || ""
      return `${monthName} ${Number(day)}, ${year}, ${hour}:${minute}`
    }
    case "zh":
    case "ja":
      return `${year}年${Number(month)}月${Number(day)}日 ${hour}:${minute}`
    case "vi":
    default:
      return `${day}/${month}/${year}, ${hour}:${minute}`
  }
}

export const formatFilterPrice = (valueVnd, language) => {
  const numericValue = Number(valueVnd)
  if (!Number.isFinite(numericValue) || numericValue === 0) return "0"

  const thousands = numericValue / 1000
  if (language === "vi") {
    return `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(thousands)}k`
  }

  return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(thousands)}k VND`
}
