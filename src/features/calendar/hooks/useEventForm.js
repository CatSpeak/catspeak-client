import { useState } from "react";
import { isValidMeetingUrl } from "../utils/onlineEvent";
import { useLocation } from "react-router-dom";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";

dayjs.extend(utc);
dayjs.extend(timezone);
import {
  useCreateEventMutation,
  useUpdateEventMutation,
  useUpdateEventSeriesMutation,
  useUpdateEventOccurrenceMutation,
} from "@/store/api/eventsApi";
import { mapFormToPayload, objectToFormData } from "../utils/mapFormToPayload";
import {
  communityCodeFromValue,
  getDefaultCommunityCode,
} from "../utils/community";
import { useLanguage } from "@/shared/context/LanguageContext";
import { useTimezone } from "@/shared/hooks/useTimezone";
import { TIMEZONE_IDS, getTimezoneOptions } from "@/shared/constants/timezones";
import { useSubmitLock } from "@/shared/hooks/useSubmitLock";

const DEFAULT_TIMEZONE = {
  id: "Asia/Ho_Chi_Minh",
  label: "Hồ Chí Minh",
  offset: "GMT +07:00",
};

const WEEKDAY_CODES = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

const parseOptionalCoordinate = (value, min = -Infinity, max = Infinity) => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return null;
  return parsed;
};

export const useEventForm = (
  onSuccess,
  editEvent,
  onSubmitInterceptor,
  onError,
  onValidationFail,
) => {
  const { t } = useLanguage();
  const { userTimeZone } = useTimezone();
  const { pathname } = useLocation();
  const [createEvent, { isLoading: isCreating }] = useCreateEventMutation();
  const [updateEvent, { isLoading: isUpdating }] = useUpdateEventMutation();
  const [, { isLoading: isUpdatingSeries }] = useUpdateEventSeriesMutation();
  const [updateEventOccurrence, { isLoading: isUpdatingOccurrence }] =
    useUpdateEventOccurrenceMutation();
  const isLoading =
    isCreating || isUpdating || isUpdatingSeries || isUpdatingOccurrence;
  const { runLocked } = useSubmitLock();

  // Evaluate initial values once
  const initialTitle = editEvent?.title || "";
  const initialDescription = editEvent?.description || "";
  const initialColor = editEvent?.color || "#990011";
  const initialLocation = editEvent?.location || "";
  const initialCountryId = editEvent?.countryId || 0;
  const initialCityId = editEvent?.cityId || 0;
  const initialParticipants = editEvent?.maxParticipants || "";
  const initialVisibility = editEvent?.visibilityScope || "PUBLIC";
  const initialCommunity =
    communityCodeFromValue(editEvent?.languageCommunity) ||
    getDefaultCommunityCode(pathname);
  const initialConditions =
    editEvent?.conditions?.map((c) => c.title).join(", ") || "";
  const initialTicketPrice = editEvent?.ticketPrice ?? null;
  const initialEventTopicId =
    editEvent?.topic?.id ?? editEvent?.eventTopicId ?? "";
  const initialLatitude = parseOptionalCoordinate(
    editEvent?.overriddenLatitude ?? editEvent?.latitude,
    -90,
    90,
  );
  const initialLongitude = parseOptionalCoordinate(
    editEvent?.overriddenLongitude ?? editEvent?.longitude,
    -180,
    180,
  );
  const hadInitialCoords =
    (parseOptionalCoordinate(editEvent?.latitude, -90, 90) !== null &&
      parseOptionalCoordinate(editEvent?.longitude, -180, 180) !== null) ||
    (parseOptionalCoordinate(editEvent?.overriddenLatitude, -90, 90) !== null &&
      parseOptionalCoordinate(editEvent?.overriddenLongitude, -180, 180) !==
        null);
  const isEditMode = Boolean(editEvent);

  const initTzId = userTimeZone || DEFAULT_TIMEZONE.id;

  const initialStartTime = editEvent?.startTime
    ? (editEvent.startTime instanceof Date ? editEvent.startTime : dayjs(editEvent.startTime).toDate())
    : null;
  const initialEndTime = editEvent?.endTime
    ? (editEvent.endTime instanceof Date ? editEvent.endTime : dayjs(editEvent.endTime).toDate())
    : null;

  let initialTimezone = DEFAULT_TIMEZONE;
  const isKnownTz = TIMEZONE_IDS.includes(initTzId);
  if (isKnownTz) {
    // Look up the localized label from the timezone options helper.
    const opts = getTimezoneOptions("vi"); // label resolved at render-time anyway
    const found = opts.find((o) => o.value === initTzId);
    initialTimezone = {
      id: initTzId,
      label: found?.label || initTzId,
      offset: "",
    };
  } else if (initTzId) {
    initialTimezone = { id: initTzId, label: initTzId, offset: "" };
  }

  let initialRecurOption = "NONE";
  let initialRecurInterval = 1;
  let initialSelectedDays = [1, 4]; // default Tuesday, Friday
  let initialRecurEndDate = dayjs().add(1, "month").toDate();
  let initialRecurrenceEndType = "DATE";
  let initialOccurrenceCount = 10;

  if (editEvent?.isRecurring && editEvent?.recurrenceRule) {
    const rr = editEvent.recurrenceRule;
    initialRecurOption = rr.frequency || "CUSTOM";
    initialRecurInterval = rr.interval || 1;
    if (rr.byWeekDay && rr.byWeekDay.length > 0) {
      initialSelectedDays = rr.byWeekDay
        .map((d) => WEEKDAY_CODES.indexOf(d))
        .filter((idx) => idx !== -1);
      if (rr.frequency === "WEEKLY" && initialSelectedDays.length === 0) {
        initialSelectedDays = [1, 4];
      }
    }
    initialRecurEndDate = rr.recurrenceEndDate
      ? dayjs(
          dayjs(rr.recurrenceEndDate)
            .tz(initTzId)
            .format("YYYY-MM-DDTHH:mm:ss"),
        ).toDate()
      : dayjs().add(1, "month").toDate();

    if (rr.endCondition === "OCCURRENCE_COUNT") {
      initialRecurrenceEndType = "COUNT";
      initialOccurrenceCount = rr.occurrenceCount || 10;
    }
  }

  // Basic fields
  const [thumbnailFile, setThumbnailFile] = useState(null);
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [eventColor, setEventColor] = useState(initialColor);
  const [eventLocation, setEventLocation] = useState(initialLocation);
  const [countryId, setCountryId] = useState(initialCountryId);
  const [cityId, setCityId] = useState(initialCityId);
  const [isOnline, setIsOnline] = useState(editEvent?.isOnline ?? null);
  const [maxParticipants, setMaxParticipantsState] =
    useState(initialParticipants);

  const setMaxParticipants = (val) => {
    if (val === "") {
      setMaxParticipantsState("");
      return;
    }

    const num = Number(val);
    if (!Number.isNaN(num) && Number.isFinite(num)) {
      const normalized = Math.trunc(num);
      if (normalized < 1) setMaxParticipantsState(1);
      else if (normalized > 10000) setMaxParticipantsState(10000);
      else setMaxParticipantsState(normalized);
    }
  };

  const [visibility, setVisibility] = useState(initialVisibility);
  const [community, setCommunity] = useState(initialCommunity);
  const [conditionsInput, setConditionsInput] = useState(initialConditions);
  const [ticketPrice, setTicketPrice] = useState(initialTicketPrice);
  const [eventTopicId, setEventTopicId] = useState(initialEventTopicId);
  const [latitude, setLatitude] = useState(initialLatitude);
  const [longitude, setLongitude] = useState(initialLongitude);

  // Date / time
  const [startTime, setStartTimeState] = useState(initialStartTime);
  const [endTime, setEndTime] = useState(initialEndTime);

  const setStartTime = (newStartTime) => {
    const startObj = startTime ? dayjs(startTime) : null;
    const endObj = endTime ? dayjs(endTime) : null;
    const recurEndObj = recurrenceEndDate ? dayjs(recurrenceEndDate) : null;
    const newStartObj = dayjs(newStartTime);

    setStartTimeState(newStartTime);

    if (startObj) {
      const diffMs = newStartObj.diff(startObj);
      if (diffMs !== 0) {
        if (endObj) setEndTime(endObj.add(diffMs, "ms").toDate());
        if (recurEndObj)
          setRecurrenceEndDate(recurEndObj.add(diffMs, "ms").toDate());
      }
    }
  };

  // Recurrence
  const [recurrenceOption, setRecurrenceOption] = useState(initialRecurOption);
  const [recurrenceInterval, setRecurrenceInterval] =
    useState(initialRecurInterval);
  const [selectedDays, setSelectedDays] = useState(initialSelectedDays);
  const [recurrenceEndDate, setRecurrenceEndDate] =
    useState(initialRecurEndDate);
  const [recurrenceEndType, setRecurrenceEndType] = useState(
    initialRecurrenceEndType,
  );

  const [occurrenceCount, setOccurrenceCountState] = useState(
    initialOccurrenceCount,
  );
  const setOccurrenceCount = (val) => {
    if (val === "") {
      setOccurrenceCountState("");
      return;
    }
    const num = Number(val);
    if (!isNaN(num)) {
      if (num > 24) setOccurrenceCountState(24);
      else if (num < 1) setOccurrenceCountState(1);
      else setOccurrenceCountState(num);
    }
  };

  const [selectedTimezone, setSelectedTimezone] = useState(initialTimezone);

  const [errors, setErrors] = useState({});

  const handleSubmit = async (e, isDraft = false) => {
    e?.preventDefault();
    await runLocked(async () => {
      const newErrors = {};

      if (!isDraft) {
        if (!title.trim())
          newErrors.title =
            t.validation?.calendar?.titleRequired || "Thiếu tiêu đề";
        if (!isOnline && !countryId)
          newErrors.countryId =
            t.validation?.calendar?.countryRequired || "Đất nước là bắt buộc";
        if (!isOnline && !cityId)
          newErrors.cityId =
            t.validation?.calendar?.cityRequired || "Thành phố là bắt buộc";
        if (!eventLocation.trim())
          newErrors.eventLocation =
            t.validation?.calendar?.locationRequired || "Địa điểm là bắt buộc";
        if (isOnline && !isValidMeetingUrl(eventLocation))
          newErrors.eventLocation = t.calendar.onlineLinkInvalid;
        if (!isEditMode) {
          const parsedTopicId = Number(eventTopicId);
          if (
            eventTopicId === null ||
            eventTopicId === undefined ||
            eventTopicId === "" ||
            !Number.isInteger(parsedTopicId) ||
            parsedTopicId <= 0
          ) {
            newErrors.eventTopicId =
              t.calendar?.discovery?.topicRequired ||
              "Please select a topic.";
          }
        }
        if (
          !maxParticipants ||
          !Number.isFinite(Number(maxParticipants)) ||
          Number(maxParticipants) <= 0
        ) {
          newErrors.maxParticipants =
            t.validation?.calendar?.maxParticipantsRequired ||
            "Số lượng cần lớn hơn 0";
        }
        if (ticketPrice !== null && ticketPrice !== "") {
          const parsedPrice = Number(ticketPrice);
          if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
            newErrors.ticketPrice =
              t.validation?.calendar?.invalidTicketPrice ||
              "Giá vé không hợp lệ";
          }
        }
        if (recurrenceOption && recurrenceOption !== "NONE") {
          const parsedInterval = Number(recurrenceInterval);
          if (!Number.isFinite(parsedInterval) || parsedInterval < 1) {
            newErrors.recurrenceInterval =
              t.validation?.calendar?.invalidRecurrenceInterval ||
              "Chu kỳ lặp phải lớn hơn 0";
          }
          if (recurrenceEndType === "COUNT") {
            const parsedCount = Number(occurrenceCount);
            if (
              !Number.isFinite(parsedCount) ||
              parsedCount < 1 ||
              parsedCount > 24
            ) {
              newErrors.occurrenceCount =
                t.validation?.calendar?.invalidOccurrenceCount ||
                "Số lần lặp phải từ 1 đến 24";
            }
          }
        }

        if (!startTime)
          newErrors.startTime = "Vui lòng chọn thời gian bắt đầu";
        if (!endTime) newErrors.endTime = "Vui lòng chọn thời gian kết thúc";
      }

      if (startTime && !editEvent) {
        if (dayjs(startTime).isBefore(dayjs())) {
          newErrors.startTime =
            t.validation?.calendar?.startTimeInPast ||
            "Thời gian bắt đầu phải sau hiện tại";
        }
      }

      if (startTime && endTime) {
        if (
          dayjs(endTime).isBefore(dayjs(startTime)) ||
          dayjs(endTime).isSame(dayjs(startTime))
        ) {
          newErrors.endTime =
            t.calendar?.endTimeBeforeStartTime ||
            "Thời gian kết thúc phải sau thời gian bắt đầu";
        }
      }

      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors);
        if (onValidationFail) onValidationFail(newErrors);
        return;
      }
      setErrors({});
      const payload = mapFormToPayload({
        title,
        description,
        eventLocation,
        countryId,
        cityId,
        eventColor,
        isOnline,
        maxParticipants,
        visibility,
        languageCommunity: community,
        startTime,
        endTime,
        recurrenceOption,
        recurrenceInterval,
        selectedDays,
        recurrenceEndDate,
        recurrenceEndType,
        occurrenceCount,
        selectedTimezone,
        conditionsInput,
        ticketPrice,
        eventTopicId,
        latitude,
        longitude,
        hadInitialCoords,
        originalStartTime: editEvent?.startTime,
        originalEndTime: editEvent?.endTime,
        isDraft,
      });

      if (onSubmitInterceptor) {
        onSubmitInterceptor(payload, performSave);
        return;
      }

      await performSave(payload, "series");
    });
  };

  const performSave = async (payload, choice = "series") => {
    try {
      // Prioritize eventId because editEvent.id is often the occurrence ID
      const parentId = editEvent?.eventId || editEvent?.id;

      if (parentId) {
        if (
          editEvent.isRecurring &&
          editEvent.occurrenceId &&
          choice === "occurrence"
        ) {
          const {
            latitude: lat,
            longitude: lng,
            clearCoordinates,
            ...restPayload
          } = payload;
          await updateEventOccurrence({
            eventId: editEvent.eventId || parentId,
            occurrenceId: editEvent.occurrenceId,
            ...restPayload,
            ...(lat !== undefined && lng !== undefined
              ? { overriddenLatitude: lat, overriddenLongitude: lng }
              : {}),
            ...(clearCoordinates ? { clearCoordinates: true } : {}),
          }).unwrap();
        } else {
          const finalFormData = objectToFormData(payload);
          if (thumbnailFile) {
            finalFormData.append("Thumbnail", thumbnailFile);
          }
          await updateEvent({
            eventId: parentId,
            payload: finalFormData,
          }).unwrap();
        }
      } else {
        const finalFormData = objectToFormData(payload);
        if (thumbnailFile) {
          finalFormData.append("Thumbnail", thumbnailFile);
        }
        await createEvent(finalFormData).unwrap();
      }
      onSuccess();
    } catch (err) {
      console.error("Failed to save event:", err);
      if (onError) onError(err);
    }
  };

  return {
    // state
    thumbnailFile,
    setThumbnailFile,
    title,
    setTitle,
    description,
    setDescription,
    eventColor,
    setEventColor,
    eventLocation,
    setEventLocation,
    countryId,
    setCountryId,
    cityId,
    setCityId,
    isOnline,
    setIsOnline,
    maxParticipants,
    setMaxParticipants,
    visibility,
    setVisibility,
    community,
    setCommunity,
    startTime,
    setStartTime,
    endTime,
    setEndTime,
    recurrenceOption,
    setRecurrenceOption,
    recurrenceInterval,
    setRecurrenceInterval,
    selectedDays,
    setSelectedDays,
    recurrenceEndDate,
    setRecurrenceEndDate,
    recurrenceEndType,
    setRecurrenceEndType,
    occurrenceCount,
    setOccurrenceCount,
    selectedTimezone,
    setSelectedTimezone,
    conditionsInput,
    setConditionsInput,
    ticketPrice,
    setTicketPrice,
    eventTopicId,
    setEventTopicId,
    latitude,
    setLatitude,
    longitude,
    setLongitude,
    isEditMode,
    errors,
    setErrors,
    // submission
    handleSubmit,
    isLoading,
  };
};
