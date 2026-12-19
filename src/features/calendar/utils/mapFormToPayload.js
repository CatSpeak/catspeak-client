import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";

dayjs.extend(utc);
dayjs.extend(timezone);

/** Maps numeric weekday index (0=Mon) → API byWeekDay string */
const WEEKDAY_CODES = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

/**
 * @param {object} form – shape returned from useEventForm
 * @returns {object} – API request body for POST /api/v1/Events
 */
export const mapFormToPayload = ({
  title,
  description,
  eventLocation,
  countryId,
  cityId,
  eventColor,
  isOnline,
  maxParticipants,
  visibility,
  languageCommunity,
  startTime,
  endTime,
  recurrenceOption,
  selectedDays,
  recurrenceEndDate,
  recurrenceEndType,
  occurrenceCount,
  selectedTimezone,
  conditionsInput,
  recurrenceInterval,
  originalStartTime,
  originalEndTime,
  ticketPrice,
  eventTopicId,
  latitude,
  longitude,
  hadInitialCoords = false,
  isDraft,
}) => {
  /** Split "cond1, cond2" → [{ conditionType:'', category:'', title:'cond1', description:'' }, …] */
  const conditions = (conditionsInput || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((title) => ({
      conditionType: "GENERAL",
      category: "",
      title,
      description: "",
    }));
  const isRecurring = recurrenceOption !== "NONE";
  const frequency = recurrenceOption === "CUSTOM" ? "WEEKLY" : recurrenceOption;

  const timezoneId = typeof selectedTimezone === "string" ? selectedTimezone : (selectedTimezone?.id || "Asia/Ho_Chi_Minh");

  const toUtcInTimezone = (dateObj) => {
    if (!dateObj) return null;
    const dateString = dayjs(dateObj).tz(timezoneId).format("YYYY-MM-DDTHH:mm:ss");
    return dayjs.tz(dateString, timezoneId).toISOString();
  };

  const payload = {
    title,
    description,
    location: (eventLocation || "").trim(),
    countryId: isOnline ? null : Number(countryId),
    cityId: isOnline ? null : Number(cityId),
    color: eventColor,
    isOnline: !!isOnline,
    maxParticipants: Number(maxParticipants),
    visibilityScope: visibility,
    languageCommunity: languageCommunity || "",
    timezone: timezoneId,
    isRecurring,
    startTime: toUtcInTimezone(startTime),
    endTime: toUtcInTimezone(endTime),
    originalStartTime: toUtcInTimezone(originalStartTime || startTime),
    originalEndTime: toUtcInTimezone(originalEndTime || endTime),
    conditions,
    ticketPrice: ticketPrice != null ? Number(ticketPrice) : null,
    isDraft: !!isDraft,
  };

  const parsedTopicId = Number(eventTopicId);
  if (
    eventTopicId !== null &&
    eventTopicId !== undefined &&
    eventTopicId !== "" &&
    Number.isInteger(parsedTopicId) &&
    parsedTopicId > 0
  ) {
    payload.eventTopicId = parsedTopicId;
  }

  const parsedLatitude = Number(latitude);
  const parsedLongitude = Number(longitude);
  const hasValidCoords =
    latitude !== null &&
    latitude !== undefined &&
    latitude !== "" &&
    longitude !== null &&
    longitude !== undefined &&
    longitude !== "" &&
    Number.isFinite(parsedLatitude) &&
    Number.isFinite(parsedLongitude) &&
    parsedLatitude >= -90 &&
    parsedLatitude <= 90 &&
    parsedLongitude >= -180 &&
    parsedLongitude <= 180;
  if (hasValidCoords && !isOnline) {
    payload.latitude = parsedLatitude;
    payload.longitude = parsedLongitude;
  } else if (hadInitialCoords && (!hasValidCoords || isOnline)) {
    payload.clearCoordinates = true;
  }

  if (isRecurring && frequency) {
    payload.recurrenceRule = {
      frequency,
      interval: Number(recurrenceInterval) || 1,
      ...(frequency === "WEEKLY"
        ? {
            byWeekDay: JSON.stringify(
              selectedDays.map((d) => WEEKDAY_CODES[d] ?? d),
            ),
          }
        : {}),
      ...(frequency === "MONTHLY" && {
        byMonthDay: dayjs(startTime).date(),
      }),
      // Convert the absolute UTC string into a UTC dayjs object and extract its HH:mm:ss
      startTime: toUtcInTimezone(startTime),
      endTime: toUtcInTimezone(endTime),
      recurrenceStartDate: toUtcInTimezone(startTime),
      recurrenceEndDate:
        recurrenceEndType === "DATE" && recurrenceEndDate
          ? toUtcInTimezone(recurrenceEndDate)
          : null,
      endCondition:
        recurrenceEndType === "COUNT"
          ? "OCCURRENCE_COUNT"
          : recurrenceEndType === "DATE"
            ? "UNTIL_DATE"
            : "NEVER",
      occurrenceCount:
        recurrenceEndType === "COUNT" ? Number(occurrenceCount) : 0,
      timeZone: timezoneId,
    };
  }

  return payload;
};

export const objectToFormData = (
  obj,
  formData = new FormData(),
  parentKey = "",
) => {
  if (obj === null || obj === undefined) {
    // Skip null/undefined — ASP.NET treats missing keys as null/default
    return formData;
  }

  if (obj instanceof Date) {
    formData.append(parentKey, obj.toISOString());
  } else if (obj instanceof File || obj instanceof Blob) {
    formData.append(parentKey, obj);
  } else if (Array.isArray(obj)) {
    if (obj.length === 0) {
      // Signal an empty collection to ASP.NET by appending empty string
      formData.append(parentKey, "");
    } else if (
      typeof obj[0] === "object" &&
      !(obj[0] instanceof File) &&
      !(obj[0] instanceof Blob)
    ) {
      // Array of objects → use indexed notation for ASP.NET complex binding
      obj.forEach((item, index) => {
        objectToFormData(item, formData, `${parentKey}[${index}]`);
      });
    } else {
      // Array of primitives (strings, numbers) → repeat same key (ASP.NET standard)
      obj.forEach((item) => {
        formData.append(
          parentKey,
          item !== null && item !== undefined ? item.toString() : "",
        );
      });
    }
  } else if (typeof obj === "object") {
    Object.keys(obj).forEach((key) => {
      const capitalizedKey = key.charAt(0).toUpperCase() + key.slice(1);
      const formattedKey = parentKey
        ? `${parentKey}.${capitalizedKey}`
        : capitalizedKey;
      objectToFormData(obj[key], formData, formattedKey);
    });
  } else {
    formData.append(parentKey, obj.toString());
  }
  return formData;
};
