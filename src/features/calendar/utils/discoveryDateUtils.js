import { getDateKeyInTz, getDisplayLocale } from "@/shared/utils/dateUtils";

export const DATE_PRESETS = [
  "today",
  "tomorrow",
  "this_weekend",
  "this_week",
  "next_week",
];

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const WEEKDAY_REFERENCE_START = Date.UTC(2024, 0, 1); // Monday

const pad2 = (value) => String(value).padStart(2, "0");

const parseDateKey = (value) => {
  if (typeof value !== "string" || !DATE_KEY_PATTERN.test(value)) return null;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const date = new Date(Date.UTC(2000, 0, 1));
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day, date };
};

const utcDateFromParts = (year, monthIndex, day) => {
  const date = new Date(Date.UTC(2000, 0, 1));
  date.setUTCFullYear(year, monthIndex, day);
  date.setUTCHours(0, 0, 0, 0);
  return date;
};

const toDateKey = (date) =>
  `${String(date.getUTCFullYear()).padStart(4, "0")}-${pad2(
    date.getUTCMonth() + 1,
  )}-${pad2(date.getUTCDate())}`;

const getMondayFirstWeekday = (dateKey) => {
  const parsed = parseDateKey(dateKey);
  if (!parsed) return null;
  return (parsed.date.getUTCDay() + 6) % 7;
};

export const isIsoDateKey = (value) => parseDateKey(value) !== null;

export const isDatePreset = (value) =>
  typeof value === "string" && DATE_PRESETS.includes(value);

export const isValidDateParam = (value) =>
  isDatePreset(value) || isIsoDateKey(value);

export const shiftDateKey = (dateKey, deltaDays) => {
  const parsed = parseDateKey(dateKey);
  if (!parsed) return "";
  const delta = Number(deltaDays);
  if (!Number.isFinite(delta)) return "";
  const shifted = new Date(
    parsed.date.getTime() + Math.trunc(delta) * MS_PER_DAY,
  );
  return toDateKey(shifted);
};

export const resolveDatePresetRange = (
  preset,
  referenceNow = new Date(),
  timeZone,
) => {
  const empty = { dateFrom: "", dateTo: "" };
  if (!isDatePreset(preset)) return empty;

  const tz = timeZone || undefined;
  const referenceKey =
    getDateKeyInTz(referenceNow ?? new Date(), tz) ||
    getDateKeyInTz(new Date(), tz);
  if (!isIsoDateKey(referenceKey)) return empty;

  const weekday = getMondayFirstWeekday(referenceKey);

  switch (preset) {
    case "today":
      return { dateFrom: referenceKey, dateTo: referenceKey };
    case "tomorrow": {
      const tomorrow = shiftDateKey(referenceKey, 1);
      return { dateFrom: tomorrow, dateTo: tomorrow };
    }
    case "this_weekend": {
      if (weekday === 6) {
        return { dateFrom: referenceKey, dateTo: referenceKey };
      }
      if (weekday === 5) {
        return {
          dateFrom: referenceKey,
          dateTo: shiftDateKey(referenceKey, 1),
        };
      }
      return {
        dateFrom: shiftDateKey(referenceKey, 5 - weekday),
        dateTo: shiftDateKey(referenceKey, 6 - weekday),
      };
    }
    case "this_week":
      return {
        dateFrom: referenceKey,
        dateTo: shiftDateKey(referenceKey, 6 - weekday),
      };
    case "next_week":
      return {
        dateFrom: shiftDateKey(referenceKey, 7 - weekday),
        dateTo: shiftDateKey(referenceKey, 13 - weekday),
      };
    default:
      return empty;
  }
};

export const getCalendarQueryWindow = (year, monthIndex) => {
  const y = Number(year);
  const m = Number(monthIndex);
  if (!Number.isFinite(y) || !Number.isFinite(m)) {
    return { startDate: "", endDate: "" };
  }
  const normalizedYear = Math.trunc(y);
  const normalizedMonth = Math.trunc(m);
  const first = utcDateFromParts(normalizedYear, normalizedMonth, 1);
  const last = utcDateFromParts(normalizedYear, normalizedMonth + 1, 0);
  const start = new Date(first.getTime() - 7 * MS_PER_DAY);
  const end = new Date(last.getTime() + 14 * MS_PER_DAY);
  return { startDate: toDateKey(start), endDate: toDateKey(end) };
};

const toCount = (value) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : 0;
};

export const buildDailyCountsMap = (response) => {
  const map = {};
  const payload =
    response &&
    !Array.isArray(response) &&
    !Array.isArray(response.counts) &&
    response.data
      ? response.data
      : response;
  const counts = Array.isArray(payload?.counts)
    ? payload.counts
    : Array.isArray(payload)
      ? payload
      : [];

  counts.forEach((item) => {
    if (!item || typeof item !== "object") return;
    const rawDate = item.date ?? item.dateKey ?? "";
    if (typeof rawDate !== "string") return;
    const dateKey = rawDate.slice(0, 10);
    if (!isIsoDateKey(dateKey)) return;
    map[dateKey] = {
      totalEvents: toCount(item.totalEvents),
      registeredEvents: toCount(item.registeredEvents),
      waitlistedEvents: toCount(item.waitlistedEvents),
      savedEvents: toCount(item.savedEvents),
    };
  });

  return map;
};

const readCellCounts = (dailyCountsMap, dateKey) => {
  const entry =
    dailyCountsMap && typeof dailyCountsMap === "object"
      ? dailyCountsMap[dateKey]
      : null;
  return {
    totalEvents: toCount(entry?.totalEvents),
    registeredEvents: toCount(entry?.registeredEvents),
    waitlistedEvents: toCount(entry?.waitlistedEvents),
    savedEvents: toCount(entry?.savedEvents),
  };
};

export const buildMonthGridCells = (
  year,
  monthIndex,
  todayKey,
  selectedDateKey,
  dailyCountsMap,
) => {
  const y = Number(year);
  const m = Number(monthIndex);
  if (!Number.isFinite(y) || !Number.isFinite(m)) return [];

  const first = utcDateFromParts(Math.trunc(y), Math.trunc(m), 1);
  const targetYear = first.getUTCFullYear();
  const targetMonth = first.getUTCMonth();
  const firstKey = toDateKey(first);
  const offset = getMondayFirstWeekday(firstKey);
  const gridStart = parseDateKey(shiftDateKey(firstKey, -offset)).date;
  const today = isIsoDateKey(todayKey) ? todayKey : "";
  const selected = typeof selectedDateKey === "string" ? selectedDateKey : "";

  const cells = [];
  for (let index = 0; index < 42; index += 1) {
    const date = new Date(gridStart.getTime() + index * MS_PER_DAY);
    const dateKey = toDateKey(date);
    cells.push({
      dateKey,
      dayNumber: date.getUTCDate(),
      isCurrentMonth:
        date.getUTCFullYear() === targetYear && date.getUTCMonth() === targetMonth,
      isPast: today ? dateKey < today : false,
      isToday: Boolean(today) && dateKey === today,
      isSelected: Boolean(selected) && dateKey === selected,
      ...readCellCounts(dailyCountsMap, dateKey),
    });
  }
  return cells;
};

export const buildWeekStripCells = (
  anchorDateKey,
  todayKey,
  selectedDateKey,
  dailyCountsMap,
) => {
  const anchorWeekday = getMondayFirstWeekday(anchorDateKey);
  if (anchorWeekday === null) return [];

  const weekStartKey = shiftDateKey(anchorDateKey, -anchorWeekday);
  const weekStart = parseDateKey(weekStartKey).date;
  const today = isIsoDateKey(todayKey) ? todayKey : "";
  const selected = typeof selectedDateKey === "string" ? selectedDateKey : "";

  const cells = [];
  for (let weekdayIndex = 0; weekdayIndex < 7; weekdayIndex += 1) {
    const date = new Date(
      weekStart.getTime() + weekdayIndex * MS_PER_DAY,
    );
    const dateKey = toDateKey(date);
    cells.push({
      dateKey,
      dayNumber: date.getUTCDate(),
      weekdayIndex,
      isPast: today ? dateKey < today : false,
      isToday: Boolean(today) && dateKey === today,
      isSelected: Boolean(selected) && dateKey === selected,
      ...readCellCounts(dailyCountsMap, dateKey),
    });
  }
  return cells;
};

export const findClosestEventDates = (
  selectedDateKey,
  todayKey,
  dailyCountsMap,
) => {
  const map =
    dailyCountsMap && typeof dailyCountsMap === "object" ? dailyCountsMap : {};
  const selected = typeof selectedDateKey === "string" ? selectedDateKey : "";
  const today = isIsoDateKey(todayKey) ? todayKey : "";

  let prevKey = null;
  let nextKey = null;

  Object.keys(map).forEach((dateKey) => {
    if (!isIsoDateKey(dateKey)) return;
    const count = toCount(map[dateKey]?.totalEvents);
    if (count <= 0) return;
    if (today && dateKey < today) return;
    if (selected && dateKey < selected) {
      if (!prevKey || dateKey > prevKey) prevKey = dateKey;
    } else if (!selected || dateKey > selected) {
      if (!nextKey || dateKey < nextKey) nextKey = dateKey;
    }
  });

  return {
    prev: prevKey
      ? { dateKey: prevKey, count: toCount(map[prevKey]?.totalEvents) }
      : null,
    next: nextKey
      ? { dateKey: nextKey, count: toCount(map[nextKey]?.totalEvents) }
      : null,
  };
};

const resolveLocale = (lang) => getDisplayLocale(lang) || "en-US";

const createFormatter = (lang, options) => {
  const safeOptions = { ...options, timeZone: "UTC" };
  try {
    return new Intl.DateTimeFormat(resolveLocale(lang), safeOptions);
  } catch {
    try {
      return new Intl.DateTimeFormat("en-US", safeOptions);
    } catch {
      return null;
    }
  }
};

export const formatDateKeyForLocale = (dateKey, lang, options = {}) => {
  const parsed = parseDateKey(dateKey);
  if (!parsed) return "";
  const formatter = createFormatter(lang, options);
  if (!formatter) return "";
  return formatter.format(parsed.date);
};

export const formatFullDateHeading = (dateKey, lang) =>
  formatDateKeyForLocale(dateKey, lang, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

export const formatShortDateLabel = (dateKey, lang) =>
  formatDateKeyForLocale(dateKey, lang, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

export const formatMonthYearLabel = (year, monthIndex, lang) => {
  const y = Number(year);
  const m = Number(monthIndex);
  if (!Number.isFinite(y) || !Number.isFinite(m)) return "";
  const normalizedLang = String(lang || "").trim().toLowerCase();
  const date = utcDateFromParts(Math.trunc(y), Math.trunc(m), 1);
  if (normalizedLang.startsWith("vi")) {
    return `Thg ${date.getUTCMonth() + 1}, ${date.getUTCFullYear()}`;
  }
  const formatter = createFormatter(lang, { month: "short", year: "numeric" });
  if (!formatter) return "";
  return formatter.format(date);
};

export const getWeekdayShortLabels = (lang) => {
  const normalizedLang = String(lang || "").trim().toLowerCase();
  if (normalizedLang.startsWith("vi")) {
    return ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  }
  const formatter = createFormatter(lang, { weekday: "short" });
  if (!formatter) return ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return Array.from({ length: 7 }, (_, index) =>
    formatter.format(new Date(WEEKDAY_REFERENCE_START + index * MS_PER_DAY)),
  );
};
